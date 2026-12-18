package engine

import (
	"errors"
	"math"
	"testing"

	"sezzle-calculator/internal/domain"
)

func almostEqual(a, b, tol float64) bool {
	if a == b {
		return true
	}
	diff := math.Abs(a - b)
	scale := math.Max(1.0, math.Max(math.Abs(a), math.Abs(b)))
	return diff <= tol*scale
}

func TestEvaluateValidExpressions(t *testing.T) {
	eng := New()

	tests := []struct {
		name string
		expr string
		mode domain.AngleMode
		want float64
		tol  float64
	}{
		{name: "addition", expr: "12.5 + 7.5", mode: domain.AngleModeRAD, want: 20, tol: 1e-12},
		{name: "subtraction", expr: "10 - 3 - 2", mode: domain.AngleModeRAD, want: 5, tol: 1e-12},
		{name: "multiplication", expr: "6 * 7", mode: domain.AngleModeRAD, want: 42, tol: 1e-12},
		{name: "division", expr: "15 / 4", mode: domain.AngleModeRAD, want: 3.75, tol: 1e-12},
		{name: "precedence", expr: "2 + 3 * 4 - 6 / 2", mode: domain.AngleModeRAD, want: 11, tol: 1e-12},
		{name: "parentheses", expr: "(2 + 3) * (4 - 1)", mode: domain.AngleModeRAD, want: 15, tol: 1e-12},
		{name: "percentage standalone", expr: "50%", mode: domain.AngleModeRAD, want: 0.5, tol: 1e-12},
		{name: "percentage in product", expr: "200 * 15%", mode: domain.AngleModeRAD, want: 30, tol: 1e-12},
		{name: "percentage in addition", expr: "100 + 50%", mode: domain.AngleModeRAD, want: 150, tol: 1e-12},
		{name: "percentage in subtraction", expr: "100 - 10%", mode: domain.AngleModeRAD, want: 90, tol: 1e-12},
		{name: "unary minus", expr: "-5 + 2", mode: domain.AngleModeRAD, want: -3, tol: 1e-12},
		{name: "double unary minus", expr: "--7", mode: domain.AngleModeRAD, want: 7, tol: 1e-12},
		{name: "unary plus", expr: "+9.5", mode: domain.AngleModeRAD, want: 9.5, tol: 1e-12},
		{name: "scientific notation", expr: "1.5e-3 * 2e3", mode: domain.AngleModeRAD, want: 3, tol: 1e-12},
		{name: "small non-trig number preserved", expr: "1e-15", mode: domain.AngleModeRAD, want: 1e-15, tol: 1e-12},
		{name: "power right associative", expr: "2^3^2", mode: domain.AngleModeRAD, want: 512, tol: 1e-12},
		{name: "unary minus lower than power", expr: "-2^2", mode: domain.AngleModeRAD, want: -4, tol: 1e-12},
		{name: "negative base parenthesized", expr: "(-2)^2", mode: domain.AngleModeRAD, want: 4, tol: 1e-12},
		{name: "negative base odd integer power", expr: "(-2)^3", mode: domain.AngleModeRAD, want: -8, tol: 1e-12},
		{name: "negative exponent", expr: "2^-3", mode: domain.AngleModeRAD, want: 0.125, tol: 1e-12},
		{name: "zero to zero", expr: "0^0", mode: domain.AngleModeRAD, want: 1, tol: 1e-12},
		{name: "reciprocal", expr: "1 / 4", mode: domain.AngleModeRAD, want: 0.25, tol: 1e-12},
		{name: "sqrt", expr: "sqrt(25)", mode: domain.AngleModeRAD, want: 5, tol: 1e-12},
		{name: "sqrt zero", expr: "sqrt(0)", mode: domain.AngleModeRAD, want: 0, tol: 1e-12},
		{name: "cbrt positive", expr: "cbrt(27)", mode: domain.AngleModeRAD, want: 3, tol: 1e-12},
		{name: "cbrt negative", expr: "cbrt(-8)", mode: domain.AngleModeRAD, want: -2, tol: 1e-12},
		{name: "nthroot positive", expr: "nthroot(81, 4)", mode: domain.AngleModeRAD, want: 3, tol: 1e-12},
		{name: "nthroot negative odd", expr: "nthroot(-32, 5)", mode: domain.AngleModeRAD, want: -2, tol: 1e-12},
		{name: "nthroot zero positive degree", expr: "nthroot(0, 3)", mode: domain.AngleModeRAD, want: 0, tol: 1e-12},
		{name: "nthroot negative degree", expr: "nthroot(16, -2)", mode: domain.AngleModeRAD, want: 0.25, tol: 1e-12},
		{name: "sin 30 deg", expr: "sin(30)", mode: domain.AngleModeDEG, want: 0.5, tol: 1e-12},
		{name: "sin 180 deg snapped zero", expr: "sin(180)", mode: domain.AngleModeDEG, want: 0, tol: 0},
		{name: "sin large angle deg", expr: "sin(360000 + 30)", mode: domain.AngleModeDEG, want: 0.5, tol: 1e-12},
		{name: "cos 60 deg", expr: "cos(60)", mode: domain.AngleModeDEG, want: 0.5, tol: 1e-12},
		{name: "cos 90 deg snapped zero", expr: "cos(90)", mode: domain.AngleModeDEG, want: 0, tol: 0},
		{name: "tan 45 deg", expr: "tan(45)", mode: domain.AngleModeDEG, want: 1, tol: 1e-12},
		{name: "tan 180 deg snapped zero", expr: "tan(180)", mode: domain.AngleModeDEG, want: 0, tol: 0},
		{name: "asin 0.5 deg", expr: "asin(0.5)", mode: domain.AngleModeDEG, want: 30, tol: 1e-12},
		{name: "acos 0.5 deg", expr: "acos(0.5)", mode: domain.AngleModeDEG, want: 60, tol: 1e-12},
		{name: "atan 1 deg", expr: "atan(1)", mode: domain.AngleModeDEG, want: 45, tol: 1e-12},
		{name: "prompt example DEG", expr: "sin(30) + sqrt(25) * 2", mode: domain.AngleModeDEG, want: 10.5, tol: 1e-12},
		{name: "sin pi/2 uses radians even in degrees", expr: "sin(pi/2)", mode: domain.AngleModeDEG, want: 1, tol: 1e-12},
		{name: "cos pi uses radians even in degrees", expr: "cos(pi)", mode: domain.AngleModeDEG, want: -1, tol: 1e-12},
		{name: "sin 30 stays degrees beside a pi call", expr: "sin(pi/2)+sin(30)", mode: domain.AngleModeDEG, want: 1.5, tol: 1e-12},
		{name: "sin pi/6 rad", expr: "sin(pi / 6)", mode: domain.AngleModeRAD, want: 0.5, tol: 1e-12},
		{name: "sin pi rad snapped zero", expr: "sin(pi)", mode: domain.AngleModeRAD, want: 0, tol: 0},
		{name: "cos pi/2 rad snapped zero", expr: "cos(pi / 2)", mode: domain.AngleModeRAD, want: 0, tol: 0},
		{name: "tan pi/4 rad", expr: "tan(pi / 4)", mode: domain.AngleModeRAD, want: 1, tol: 1e-12},
		{name: "asin 1 rad", expr: "asin(1)", mode: domain.AngleModeRAD, want: math.Pi / 2, tol: 1e-12},
		{name: "acos -1 rad", expr: "acos(-1)", mode: domain.AngleModeRAD, want: math.Pi, tol: 1e-12},
		{name: "atan 1 rad", expr: "atan(1)", mode: domain.AngleModeRAD, want: math.Pi / 4, tol: 1e-12},
		{name: "log10", expr: "log(1000)", mode: domain.AngleModeRAD, want: 3, tol: 1e-12},
		{name: "ln e", expr: "ln(e)", mode: domain.AngleModeRAD, want: 1, tol: 1e-12},
		{name: "log2", expr: "log2(1024)", mode: domain.AngleModeRAD, want: 10, tol: 1e-12},
		{name: "factorial 0", expr: "0!", mode: domain.AngleModeRAD, want: 1, tol: 0},
		{name: "factorial 5", expr: "5!", mode: domain.AngleModeRAD, want: 120, tol: 0},
		{name: "factorial func", expr: "fact(6)", mode: domain.AngleModeRAD, want: 720, tol: 0},
		{name: "factorial precedence", expr: "-3!", mode: domain.AngleModeRAD, want: -6, tol: 0},
		{name: "factorial in exponent", expr: "2^3!", mode: domain.AngleModeRAD, want: 64, tol: 0},
		{name: "double factorial postfix", expr: "3!!", mode: domain.AngleModeRAD, want: 720, tol: 0},
		{name: "factorial max 170", expr: "170!", mode: domain.AngleModeRAD, want: 7.257415615307994e306, tol: 1e-12},
		{name: "abs negative", expr: "abs(-42.5)", mode: domain.AngleModeRAD, want: 42.5, tol: 1e-12},
		{name: "exp", expr: "exp(2)", mode: domain.AngleModeRAD, want: math.Exp(2), tol: 1e-12},
		{name: "tau constant", expr: "tau / pi", mode: domain.AngleModeRAD, want: 2, tol: 1e-12},
		{name: "nested functions", expr: "sqrt(abs(-16)) + log(10^2) + sin(asin(0.5))", mode: domain.AngleModeDEG, want: 6.5, tol: 1e-12},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			expr, err := domain.NewExpression(tc.expr)
			if err != nil {
				t.Fatalf("NewExpression(%q) returned error: %v", tc.expr, err)
			}
			got, err := eng.Evaluate(expr, tc.mode)
			if err != nil {
				t.Fatalf("Evaluate(%q, %s) returned error: %v", tc.expr, tc.mode, err)
			}
			if !almostEqual(got, tc.want, tc.tol) {
				t.Errorf("Evaluate(%q, %s) = %.17g, want %.17g", tc.expr, tc.mode, got, tc.want)
			}
		})
	}
}

func TestNegativeZeroNormalized(t *testing.T) {
	eng := New()
	expr, err := domain.NewExpression("-0")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	got, err := eng.Evaluate(expr, domain.AngleModeRAD)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if math.Signbit(got) {
		t.Errorf("expected +0.0, got -0.0")
	}
}

func TestEvaluateErrors(t *testing.T) {
	eng := New()

	tests := []struct {
		name     string
		expr     string
		mode     domain.AngleMode
		wantCode domain.ErrorCode
	}{
		{name: "division by zero", expr: "10 / 0", mode: domain.AngleModeRAD, wantCode: domain.CodeDivisionByZero},
		{name: "division by evaluated zero", expr: "5 / (2 - 2)", mode: domain.AngleModeRAD, wantCode: domain.CodeDivisionByZero},
		{name: "zero to negative power", expr: "0 ^ -2", mode: domain.AngleModeRAD, wantCode: domain.CodeDivisionByZero},
		{name: "negative base fractional exponent", expr: "(-4) ^ 0.5", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "sqrt negative", expr: "sqrt(-1)", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "nthroot zero degree", expr: "nthroot(8, 0)", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "nthroot zero negative degree", expr: "nthroot(0, -3)", mode: domain.AngleModeRAD, wantCode: domain.CodeDivisionByZero},
		{name: "nthroot negative even degree", expr: "nthroot(-16, 4)", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "nthroot negative fractional degree", expr: "nthroot(-8, 1.5)", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "log zero", expr: "log(0)", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "log negative", expr: "log(-10)", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "ln zero", expr: "ln(0)", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "log2 negative", expr: "log2(-4)", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "asin out of domain high", expr: "asin(1.1)", mode: domain.AngleModeDEG, wantCode: domain.CodeDomain},
		{name: "asin out of domain low", expr: "asin(-1.01)", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "acos out of domain", expr: "acos(2)", mode: domain.AngleModeDEG, wantCode: domain.CodeDomain},
		{name: "tan 90 deg singularity", expr: "tan(90)", mode: domain.AngleModeDEG, wantCode: domain.CodeTrigSingularity},
		{name: "tan 270 deg singularity", expr: "tan(270)", mode: domain.AngleModeDEG, wantCode: domain.CodeTrigSingularity},
		{name: "tan -90 deg singularity", expr: "tan(-90)", mode: domain.AngleModeDEG, wantCode: domain.CodeTrigSingularity},
		{name: "tan pi/2 rad singularity", expr: "tan(pi / 2)", mode: domain.AngleModeRAD, wantCode: domain.CodeTrigSingularity},
		{name: "factorial negative", expr: "(-1)!", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "factorial non-integer", expr: "2.5!", mode: domain.AngleModeRAD, wantCode: domain.CodeDomain},
		{name: "factorial overflow", expr: "171!", mode: domain.AngleModeRAD, wantCode: domain.CodeOverflow},
		{name: "exp overflow", expr: "exp(1000)", mode: domain.AngleModeRAD, wantCode: domain.CodeOverflow},
		{name: "power overflow", expr: "10^400", mode: domain.AngleModeRAD, wantCode: domain.CodeOverflow},
		{name: "multiply overflow", expr: "1e308 * 10", mode: domain.AngleModeRAD, wantCode: domain.CodeOverflow},
		{name: "unknown function", expr: "eval(1)", mode: domain.AngleModeRAD, wantCode: domain.CodeUnknownFunction},
		{name: "unknown constant", expr: "foo + 1", mode: domain.AngleModeRAD, wantCode: domain.CodeUnknownIdentifier},
		{name: "invalid arity too many", expr: "sin(1, 2)", mode: domain.AngleModeRAD, wantCode: domain.CodeInvalidArity},
		{name: "invalid arity too few", expr: "nthroot(8)", mode: domain.AngleModeRAD, wantCode: domain.CodeInvalidArity},
		{name: "invalid angle mode", expr: "1 + 1", mode: domain.AngleMode("GRAD"), wantCode: domain.CodeSyntax},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			expr, err := domain.NewExpression(tc.expr)
			if err != nil {
				t.Fatalf("NewExpression(%q) returned error: %v", tc.expr, err)
			}
			_, err = eng.Evaluate(expr, tc.mode)
			if err == nil {
				t.Fatalf("expected error %s for %q, got nil", tc.wantCode, tc.expr)
			}
			var domErr *domain.Error
			if !errors.As(err, &domErr) {
				t.Fatalf("expected *domain.Error, got %T: %v", err, err)
			}
			if domErr.Code != tc.wantCode {
				t.Errorf("code = %s, want %s (err: %v)", domErr.Code, tc.wantCode, err)
			}
		})
	}
}
