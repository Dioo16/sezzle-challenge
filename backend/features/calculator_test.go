package features_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"math"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/cucumber/godog"
	"sezzle-calculator/cmd/api/route"
	"sezzle-calculator/internal/handler"
	"sezzle-calculator/internal/respond"
	"sezzle-calculator/internal/service/engine"
)

type apiContext struct {
	router    http.Handler
	angleMode string
	response  *httptest.ResponseRecorder
}

func (a *apiContext) reset() {
	a.router = route.New(engine.New(), "*", slog.New(slog.NewTextHandler(io.Discard, nil)))
	a.angleMode = "RAD"
	a.response = nil
}

func (a *apiContext) theAngleModeIs(mode string) error {
	a.angleMode = mode
	return nil
}

func (a *apiContext) iSendAGETRequestTo(path string) error {
	req := httptest.NewRequest(http.MethodGet, path, nil)
	rec := httptest.NewRecorder()
	a.router.ServeHTTP(rec, req)
	a.response = rec
	return nil
}

func (a *apiContext) iEvaluateTheExpression(expr string) error {
	payload, err := json.Marshal(handler.EvaluateRequest{
		Expression: expr,
		AngleMode:  a.angleMode,
	})
	if err != nil {
		return err
	}

	req := httptest.NewRequest(http.MethodPost, "/api/v1/evaluate", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	a.router.ServeHTTP(rec, req)
	a.response = rec
	return nil
}

func (a *apiContext) theResponseStatusCodeShouldBe(expected int) error {
	if a.response.Code != expected {
		return fmt.Errorf("expected status %d, got %d (body: %s)", expected, a.response.Code, a.response.Body.String())
	}
	return nil
}

func (a *apiContext) theHealthStatusShouldBe(expected string) error {
	var body handler.HealthResponse
	if err := json.Unmarshal(a.response.Body.Bytes(), &body); err != nil {
		return fmt.Errorf("failed to decode health response: %w", err)
	}
	if body.Status != expected {
		return fmt.Errorf("expected health status %q, got %q", expected, body.Status)
	}
	return nil
}

func (a *apiContext) theResultShouldBe(expected float64) error {
	var body handler.EvaluateResponse
	if err := json.Unmarshal(a.response.Body.Bytes(), &body); err != nil {
		return fmt.Errorf("failed to decode evaluate response: %w", err)
	}
	diff := math.Abs(body.Result - expected)
	scale := math.Max(1.0, math.Max(math.Abs(body.Result), math.Abs(expected)))
	if diff > 1e-12*scale {
		return fmt.Errorf("expected result %.12g, got %.12g", expected, body.Result)
	}
	return nil
}

func (a *apiContext) theErrorCodeShouldBe(expected string) error {
	var body respond.ErrorResponse
	if err := json.Unmarshal(a.response.Body.Bytes(), &body); err != nil {
		return fmt.Errorf("failed to decode error response: %w", err)
	}
	if body.Error.Code != expected {
		return fmt.Errorf("expected error code %q, got %q (message: %q)", expected, body.Error.Code, body.Error.Message)
	}
	return nil
}

func TestFeatures(t *testing.T) {
	suite := godog.TestSuite{
		ScenarioInitializer: func(sc *godog.ScenarioContext) {
			ctx := &apiContext{}
			ctx.reset()

			sc.Step(`^the angle mode is "([^"]*)"$`, ctx.theAngleModeIs)
			sc.Step(`^I send a GET request to "([^"]*)"$`, ctx.iSendAGETRequestTo)
			sc.Step(`^I evaluate the expression "([^"]*)"$`, ctx.iEvaluateTheExpression)
			sc.Step(`^the response status code should be (\d+)$`, ctx.theResponseStatusCodeShouldBe)
			sc.Step(`^the health status should be "([^"]*)"$`, ctx.theHealthStatusShouldBe)
			sc.Step(`^the result should be (-?\d+(?:\.\d+)?)$`, ctx.theResultShouldBe)
			sc.Step(`^the error code should be "([^"]*)"$`, ctx.theErrorCodeShouldBe)
		},
		Options: &godog.Options{
			Format:   "pretty",
			Paths:    []string{"calculator.feature"},
			TestingT: t,
		},
	}

	if suite.Run() != 0 {
		t.Fatal("non-zero status returned, failed to run feature tests")
	}
}
