package handler

import (
	"bytes"
	"encoding/json"
	"errors"
	"math"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"sezzle-calculator/internal/domain"
	"sezzle-calculator/internal/respond"
	"sezzle-calculator/internal/service/engine"
)

type stubEvaluator struct {
	result float64
	err    error
}

func (s stubEvaluator) Evaluate(_ domain.Expression, _ domain.AngleMode) (float64, error) {
	return s.result, s.err
}

func TestHealthHandler(t *testing.T) {
	h := NewHealthHandler()

	t.Run("GET returns 200 ok", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/health", nil)
		rec := httptest.NewRecorder()
		h.Handle(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		var body HealthResponse
		if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
			t.Fatalf("decode error: %v", err)
		}
		if body.Status != "ok" {
			t.Errorf("status = %q, want ok", body.Status)
		}
	})

	t.Run("POST returns 405", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/health", nil)
		rec := httptest.NewRecorder()
		h.Handle(rec, req)

		if rec.Code != http.StatusMethodNotAllowed {
			t.Fatalf("status = %d, want 405", rec.Code)
		}
	})
}

func TestCalculatorHandlerSuccess(t *testing.T) {
	h := NewCalculatorHandler(engine.New())

	tests := []struct {
		name     string
		payload  string
		want     float64
		wantMode string
	}{
		{
			name:     "DEG expression",
			payload:  `{"expression":"sin(30) + sqrt(25) * 2","angleMode":"DEG"}`,
			want:     10.5,
			wantMode: "DEG",
		},
		{
			name:     "default RAD mode",
			payload:  `{"expression":"cos(pi)"}`,
			want:     -1,
			wantMode: "RAD",
		},
		{
			name:     "complex scientific expression",
			payload:  `{"expression":"log2(64) + 5! / 10 + 50%","angleMode":"RAD"}`,
			want:     27,
			wantMode: "RAD",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/v1/evaluate", strings.NewReader(tc.payload))
			req.Header.Set("Content-Type", "application/json")
			rec := httptest.NewRecorder()
			h.HandleEvaluate(rec, req)

			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d, want 200; body = %s", rec.Code, rec.Body.String())
			}

			var resp EvaluateResponse
			if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
				t.Fatalf("decode error: %v", err)
			}
			if math.Abs(resp.Result-tc.want) > 1e-12 {
				t.Errorf("result = %v, want %v", resp.Result, tc.want)
			}
			if resp.AngleMode != tc.wantMode {
				t.Errorf("angleMode = %q, want %q", resp.AngleMode, tc.wantMode)
			}
		})
	}
}

func TestCalculatorHandlerErrors(t *testing.T) {
	h := NewCalculatorHandler(engine.New())

	tests := []struct {
		name        string
		method      string
		contentType string
		body        string
		wantStatus  int
		wantCode    string
		wantPos     bool
	}{
		{
			name:       "wrong HTTP method",
			method:     http.MethodGet,
			wantStatus: http.StatusMethodNotAllowed,
			wantCode:   respond.CodeMethodNotAllowed,
		},
		{
			name:        "unsupported content type",
			method:      http.MethodPost,
			contentType: "text/plain",
			body:        `{"expression":"1+1"}`,
			wantStatus:  http.StatusUnsupportedMediaType,
			wantCode:    respond.CodeUnsupportedMediaType,
		},
		{
			name:        "malformed json",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    respond.CodeInvalidRequest,
		},
		{
			name:        "unknown json field",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"1+1","extra":true}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    respond.CodeInvalidRequest,
		},
		{
			name:        "trailing json payload",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"1+1"}{"expression":"2+2"}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    respond.CodeInvalidRequest,
		},
		{
			name:        "empty expression",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"   "}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    respond.CodeInvalidRequest,
		},
		{
			name:        "invalid angle mode",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"sin(30)","angleMode":"GRAD"}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    respond.CodeInvalidRequest,
		},
		{
			name:        "syntax error with position",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"1 + * 2"}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    string(domain.CodeSyntax),
			wantPos:     true,
		},
		{
			name:        "unknown function",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"exec(1)"}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    string(domain.CodeUnknownFunction),
			wantPos:     true,
		},
		{
			name:        "division by zero 422",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"10 / 0"}`,
			wantStatus:  http.StatusUnprocessableEntity,
			wantCode:    string(domain.CodeDivisionByZero),
			wantPos:     true,
		},
		{
			name:        "domain error 422",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"sqrt(-9)"}`,
			wantStatus:  http.StatusUnprocessableEntity,
			wantCode:    string(domain.CodeDomain),
			wantPos:     true,
		},
		{
			name:        "trig singularity 422",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"tan(90)","angleMode":"DEG"}`,
			wantStatus:  http.StatusUnprocessableEntity,
			wantCode:    string(domain.CodeTrigSingularity),
			wantPos:     true,
		},
		{
			name:        "overflow 422",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"171!"}`,
			wantStatus:  http.StatusUnprocessableEntity,
			wantCode:    string(domain.CodeOverflow),
			wantPos:     true,
		},
		{
			name:        "expression exceeds max length 400",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"` + strings.Repeat("1", domain.MaxExpressionLength+1) + `"}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    string(domain.CodeLimitExceeded),
			wantPos:     false,
		},
		{
			name:        "payload too large 413",
			method:      http.MethodPost,
			contentType: "application/json",
			body:        `{"expression":"` + strings.Repeat("1", MaxBodyBytes+100) + `"}`,
			wantStatus:  http.StatusRequestEntityTooLarge,
			wantCode:    respond.CodePayloadTooLarge,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(tc.method, "/api/v1/evaluate", bytes.NewBufferString(tc.body))
			if tc.contentType != "" {
				req.Header.Set("Content-Type", tc.contentType)
			}
			rec := httptest.NewRecorder()
			h.HandleEvaluate(rec, req)

			if rec.Code != tc.wantStatus {
				t.Fatalf("status = %d, want %d; body = %s", rec.Code, tc.wantStatus, rec.Body.String())
			}

			var errResp respond.ErrorResponse
			if err := json.NewDecoder(rec.Body).Decode(&errResp); err != nil {
				t.Fatalf("decode error: %v", err)
			}
			if errResp.Error.Code != tc.wantCode {
				t.Errorf("code = %q, want %q", errResp.Error.Code, tc.wantCode)
			}
			if errResp.Error.Message == "" {
				t.Errorf("expected non-empty error message")
			}
			if tc.wantPos && errResp.Error.Position == nil {
				t.Errorf("expected position to be set, got nil")
			}
			if !tc.wantPos && errResp.Error.Position != nil {
				t.Errorf("expected position to be nil, got %d", *errResp.Error.Position)
			}
		})
	}
}

func TestCalculatorHandlerWithStubEvaluator(t *testing.T) {
	h := NewCalculatorHandler(stubEvaluator{err: errors.New("unexpected engine failure")})
	req := httptest.NewRequest(http.MethodPost, "/api/v1/evaluate", strings.NewReader(`{"expression":"1+1"}`))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	h.HandleEvaluate(rec, req)

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", rec.Code)
	}
	var errResp respond.ErrorResponse
	if err := json.NewDecoder(rec.Body).Decode(&errResp); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	if errResp.Error.Code != respond.CodeInternalError {
		t.Errorf("code = %q, want %q", errResp.Error.Code, respond.CodeInternalError)
	}
}
