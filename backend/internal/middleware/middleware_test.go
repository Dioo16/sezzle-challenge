package middleware

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"sezzle-calculator/internal/respond"
)

func discardLogger() *slog.Logger {
	return slog.New(slog.NewTextHandler(io.Discard, nil))
}

func TestCORS(t *testing.T) {
	inner := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	t.Run("preflight OPTIONS returns 204", func(t *testing.T) {
		h := CORS("http://localhost:5173", inner)
		req := httptest.NewRequest(http.MethodOptions, "/api/v1/evaluate", nil)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)

		if rec.Code != http.StatusNoContent {
			t.Fatalf("status = %d, want 204", rec.Code)
		}
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:5173" {
			t.Errorf("origin = %q, want http://localhost:5173", got)
		}
	})

	t.Run("empty origin defaults to wildcard", func(t *testing.T) {
		h := CORS("", inner)
		req := httptest.NewRequest(http.MethodGet, "/health", nil)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "*" {
			t.Errorf("origin = %q, want *", got)
		}
	})
}

func TestRecovery(t *testing.T) {
	panicking := http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	})

	h := Recovery(discardLogger(), panicking)
	req := httptest.NewRequest(http.MethodGet, "/panic", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", rec.Code)
	}

	var payload respond.ErrorResponse
	if err := json.NewDecoder(rec.Body).Decode(&payload); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	if payload.Error.Code != respond.CodeInternalError {
		t.Errorf("code = %q, want %q", payload.Error.Code, respond.CodeInternalError)
	}
}

func TestRequestID(t *testing.T) {
	t.Run("generates and echoes an id when none provided", func(t *testing.T) {
		var seen string
		inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			seen = RequestIDFromContext(r.Context())
			w.WriteHeader(http.StatusOK)
		})

		h := RequestID(inner)
		req := httptest.NewRequest(http.MethodGet, "/health", nil)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)

		if seen == "" {
			t.Fatal("expected a request id in context")
		}
		if got := rec.Header().Get(RequestIDHeader); got != seen {
			t.Errorf("header id = %q, want %q", got, seen)
		}
	})

	t.Run("preserves incoming request id", func(t *testing.T) {
		var seen string
		inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			seen = RequestIDFromContext(r.Context())
			w.WriteHeader(http.StatusOK)
		})

		h := RequestID(inner)
		req := httptest.NewRequest(http.MethodGet, "/health", nil)
		req.Header.Set(RequestIDHeader, "fixed-id")
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)

		if seen != "fixed-id" {
			t.Errorf("context id = %q, want fixed-id", seen)
		}
		if got := rec.Header().Get(RequestIDHeader); got != "fixed-id" {
			t.Errorf("header id = %q, want fixed-id", got)
		}
	})
}

func TestRequestIDFromContextEmpty(t *testing.T) {
	if got := RequestIDFromContext(context.Background()); got != "" {
		t.Errorf("id = %q, want empty", got)
	}
}

func TestAccessLog(t *testing.T) {
	t.Run("logs non-health request with captured status", func(t *testing.T) {
		var buf strings.Builder
		logger := slog.New(slog.NewTextHandler(&buf, nil))

		inner := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusTeapot)
			_, _ = w.Write([]byte("hi"))
		})

		h := AccessLog(logger, inner)
		req := httptest.NewRequest(http.MethodPost, "/api/v1/evaluate", nil)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)

		out := buf.String()
		if out == "" {
			t.Fatal("expected a log line")
		}
		if !strings.Contains(out, "status=418") {
			t.Errorf("log missing captured status: %q", out)
		}
		if rec.Code != http.StatusTeapot {
			t.Errorf("downstream status = %d, want 418", rec.Code)
		}
	})

	t.Run("skips logging for /health", func(t *testing.T) {
		var buf strings.Builder
		logger := slog.New(slog.NewTextHandler(&buf, nil))

		inner := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusOK)
		})

		h := AccessLog(logger, inner)
		req := httptest.NewRequest(http.MethodGet, "/health", nil)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)

		if buf.String() != "" {
			t.Errorf("expected no log for /health, got %q", buf.String())
		}
	})
}
