package respond

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestJSONAndError(t *testing.T) {
	t.Run("JSON writes status, header, and body", func(t *testing.T) {
		rec := httptest.NewRecorder()
		JSON(rec, http.StatusCreated, map[string]string{"status": "ok"})

		if rec.Code != http.StatusCreated {
			t.Fatalf("status = %d, want 201", rec.Code)
		}
		if ct := rec.Header().Get("Content-Type"); ct != "application/json; charset=utf-8" {
			t.Errorf("Content-Type = %q", ct)
		}
	})

	t.Run("Error writes structured error envelope with optional position", func(t *testing.T) {
		pos := 5
		rec := httptest.NewRecorder()
		Error(rec, http.StatusBadRequest, CodeInvalidRequest, "bad input", &pos)

		if rec.Code != http.StatusBadRequest {
			t.Fatalf("status = %d, want 400", rec.Code)
		}
		var body ErrorResponse
		if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
			t.Fatalf("decode error: %v", err)
		}
		if body.Error.Code != CodeInvalidRequest || body.Error.Message != "bad input" {
			t.Errorf("unexpected error detail: %+v", body.Error)
		}
		if body.Error.Position == nil || *body.Error.Position != 5 {
			t.Errorf("position = %v, want 5", body.Error.Position)
		}
	})
}
