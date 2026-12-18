package route

import (
	"log/slog"
	"net/http"

	"sezzle-calculator/internal/handler"
	"sezzle-calculator/internal/middleware"
	"sezzle-calculator/internal/ports"
)

func New(evaluator ports.Evaluator, allowedOrigin string, logger *slog.Logger) http.Handler {
	healthHandler := handler.NewHealthHandler()
	calcHandler := handler.NewCalculatorHandler(evaluator)

	mux := http.NewServeMux()
	mux.HandleFunc("/health", healthHandler.Handle)
	mux.HandleFunc("/api/v1/evaluate", calcHandler.HandleEvaluate)

	h := middleware.CORS(allowedOrigin, mux)
	h = middleware.Recovery(logger, h)
	h = middleware.AccessLog(logger, h)
	h = middleware.RequestID(h)
	return h
}
