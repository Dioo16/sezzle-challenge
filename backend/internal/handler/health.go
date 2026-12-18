package handler

import (
	"net/http"

	"sezzle-calculator/internal/respond"
)

type HealthHandler struct{}

func NewHealthHandler() *HealthHandler {
	return &HealthHandler{}
}

func (h *HealthHandler) Handle(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		respond.Error(w, http.StatusMethodNotAllowed, respond.CodeMethodNotAllowed, "method not allowed; use GET", nil)
		return
	}
	respond.JSON(w, http.StatusOK, HealthResponse{Status: "ok"})
}
