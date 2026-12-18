package domain

import (
	"errors"
	"math"
	"strings"
	"testing"
)

func TestAngleMode(t *testing.T) {
	mode, err := ParseAngleMode("")
	if err != nil || mode != AngleModeRAD || !mode.IsValid() {
		t.Fatalf("empty mode = (%q, %v), want (RAD, nil)", mode, err)
	}

	mode, err = ParseAngleMode("DEG")
	if err != nil || mode != AngleModeDEG || !mode.IsValid() {
		t.Fatalf("DEG mode = (%q, %v), want (DEG, nil)", mode, err)
	}

	mode, err = ParseAngleMode("RAD")
	if err != nil || mode != AngleModeRAD || !mode.IsValid() {
		t.Fatalf("RAD mode = (%q, %v), want (RAD, nil)", mode, err)
	}

	if _, err := ParseAngleMode("GRAD"); err == nil {
		t.Fatalf("expected error for GRAD")
	}

	if AngleMode("GRAD").IsValid() {
		t.Errorf("expected GRAD to be invalid")
	}

	if got := AngleModeDEG.ToRadians(180); math.Abs(got-math.Pi) > 1e-12 {
		t.Errorf("DEG ToRadians(180) = %v, want pi", got)
	}
	if got := AngleModeDEG.ToRadians(360000 + 90); math.Abs(got-math.Pi/2) > 1e-12 {
		t.Errorf("DEG ToRadians(360090) = %v, want pi/2", got)
	}
	if got := AngleModeRAD.ToRadians(math.Pi); got != math.Pi {
		t.Errorf("RAD ToRadians(pi) = %v, want pi", got)
	}

	if got := AngleModeDEG.FromRadians(math.Pi / 2); math.Abs(got-90) > 1e-12 {
		t.Errorf("DEG FromRadians(pi/2) = %v, want 90", got)
	}
	if got := AngleModeRAD.FromRadians(1.23); got != 1.23 {
		t.Errorf("RAD FromRadians(1.23) = %v, want 1.23", got)
	}
}

func TestNewExpression(t *testing.T) {
	expr, err := NewExpression("2 + 3")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if expr.Raw() != "2 + 3" {
		t.Errorf("Raw() = %q, want %q", expr.Raw(), "2 + 3")
	}

	if _, err := NewExpression("   "); !errors.Is(err, ErrEmptyExpression) {
		t.Errorf("empty expr error = %v, want ErrEmptyExpression", err)
	}

	_, err = NewExpression(strings.Repeat("1", MaxExpressionLength+1))
	var domErr *Error
	if !errors.As(err, &domErr) || domErr.Code != CodeLimitExceeded {
		t.Errorf("oversized expr error = %v, want CodeLimitExceeded", err)
	}
}

func TestDomainErrorFormatting(t *testing.T) {
	withPos := NewError(CodeSyntax, "bad token", 3)
	if !strings.Contains(withPos.Error(), "position 3") {
		t.Errorf("Error() = %q, expected position 3", withPos.Error())
	}

	noPos := NewEvalError(CodeDomain, "negative sqrt")
	if strings.Contains(noPos.Error(), "position") {
		t.Errorf("Error() = %q, did not expect position", noPos.Error())
	}
}
