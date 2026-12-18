package handler

import (
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"

	"sezzle-calculator/internal/domain"
	"sezzle-calculator/internal/ports"
	"sezzle-calculator/internal/respond"
)

const MaxBodyBytes = 4096

type CalculatorHandler struct {
	evaluator ports.Evaluator
}

func NewCalculatorHandler(evaluator ports.Evaluator) *CalculatorHandler {
	return &CalculatorHandler{evaluator: evaluator}
}

func (h *CalculatorHandler) HandleEvaluate(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		respond.Error(w, http.StatusMethodNotAllowed, respond.CodeMethodNotAllowed, "method not allowed; use POST", nil)
		return
	}

	if ct := r.Header.Get("Content-Type"); ct != "" {
		mediaType, _, err := mime.ParseMediaType(ct)
		if err != nil || mediaType != "application/json" {
			respond.Error(w, http.StatusUnsupportedMediaType, respond.CodeUnsupportedMediaType, "Content-Type must be application/json", nil)
			return
		}
	}

	r.Body = http.MaxBytesReader(w, r.Body, MaxBodyBytes)
	defer r.Body.Close()

	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()

	var req EvaluateRequest
	if err := dec.Decode(&req); err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			respond.Error(w, http.StatusRequestEntityTooLarge, respond.CodePayloadTooLarge, "request body exceeds 4096 bytes", nil)
			return
		}
		respond.Error(w, http.StatusBadRequest, respond.CodeInvalidRequest, "invalid JSON request body", nil)
		return
	}

	var extra struct{}
	if err := dec.Decode(&extra); !errors.Is(err, io.EOF) {
		respond.Error(w, http.StatusBadRequest, respond.CodeInvalidRequest, "request body must contain a single JSON object", nil)
		return
	}

	expr, err := domain.NewExpression(req.Expression)
	if err != nil {
		if errors.Is(err, domain.ErrEmptyExpression) {
			respond.Error(w, http.StatusBadRequest, respond.CodeInvalidRequest, err.Error(), nil)
			return
		}
		writeDomainError(w, err)
		return
	}

	mode, err := domain.ParseAngleMode(req.AngleMode)
	if err != nil {
		respond.Error(w, http.StatusBadRequest, respond.CodeInvalidRequest, err.Error(), nil)
		return
	}

	result, err := h.evaluator.Evaluate(expr, mode)
	if err != nil {
		writeDomainError(w, err)
		return
	}

	respond.JSON(w, http.StatusOK, EvaluateResponse{
		Expression: expr.Raw(),
		Result:     result,
		AngleMode:  string(mode),
	})
}

func writeDomainError(w http.ResponseWriter, err error) {
	var domErr *domain.Error
	if !errors.As(err, &domErr) {
		respond.Error(w, http.StatusInternalServerError, respond.CodeInternalError, "evaluation failed unexpectedly", nil)
		return
	}

	status := http.StatusBadRequest
	switch domErr.Code {
	case domain.CodeDivisionByZero, domain.CodeDomain, domain.CodeTrigSingularity, domain.CodeOverflow:
		status = http.StatusUnprocessableEntity
	}

	var pos *int
	if domErr.Pos >= 0 {
		p := domErr.Pos
		pos = &p
	}

	respond.Error(w, status, string(domErr.Code), domErr.Message, pos)
}
