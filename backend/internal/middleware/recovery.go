package middleware

import (
	"log/slog"
	"net/http"
	"runtime/debug"

	"sezzle-calculator/internal/respond"
)

func Recovery(logger *slog.Logger, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				logger.Error("panic recovered",
					"method", r.Method,
					"path", r.URL.Path,
					"request_id", RequestIDFromContext(r.Context()),
					"panic", rec,
					"stack", string(debug.Stack()),
				)
				respond.Error(w, http.StatusInternalServerError, respond.CodeInternalError, "an unexpected internal error occurred", nil)
			}
		}()
		next.ServeHTTP(w, r)
	})
}
