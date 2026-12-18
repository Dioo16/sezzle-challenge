package engine

import (
	"fmt"
	"math"

	"sezzle-calculator/internal/domain"
)

type funcSpec struct {
	arity int
	fn    func(args []float64, mode domain.AngleMode) (float64, error)
}

func defaultFunctions() map[string]funcSpec {
	return map[string]funcSpec{
		"sin":     {arity: 1, fn: evalSin},
		"cos":     {arity: 1, fn: evalCos},
		"tan":     {arity: 1, fn: evalTan},
		"asin":    {arity: 1, fn: evalAsin},
		"acos":    {arity: 1, fn: evalAcos},
		"atan":    {arity: 1, fn: evalAtan},
		"sqrt":    {arity: 1, fn: evalSqrt},
		"cbrt":    {arity: 1, fn: evalCbrt},
		"nthroot": {arity: 2, fn: evalNthRoot},
		"log":     {arity: 1, fn: evalLog10},
		"ln":      {arity: 1, fn: evalLn},
		"log2":    {arity: 1, fn: evalLog2},
		"abs":     {arity: 1, fn: evalAbs},
		"exp":     {arity: 1, fn: evalExp},
		"fact":    {arity: 1, fn: evalFact},
	}
}

func snapTrigZero(v float64) float64 {
	if math.Abs(v) < trigZeroEpsilon {
		return 0
	}
	return v
}

func evalSin(args []float64, mode domain.AngleMode) (float64, error) {
	return snapTrigZero(math.Sin(mode.ToRadians(args[0]))), nil
}

func evalCos(args []float64, mode domain.AngleMode) (float64, error) {
	return snapTrigZero(math.Cos(mode.ToRadians(args[0]))), nil
}

func evalTan(args []float64, mode domain.AngleMode) (float64, error) {
	x := args[0]
	if mode == domain.AngleModeDEG {
		rem := math.Mod(x, degreesPerHalfTurn)
		if math.Abs(math.Abs(rem)-rightAngleDegrees) < trigZeroEpsilon {
			return 0, domain.NewEvalError(domain.CodeTrigSingularity, fmt.Sprintf("tan(%g deg) is undefined (asymptote)", x))
		}
		return snapTrigZero(math.Tan(mode.ToRadians(rem))), nil
	}
	if math.Abs(math.Cos(x)) < trigZeroEpsilon {
		return 0, domain.NewEvalError(domain.CodeTrigSingularity, "tan is undefined at odd multiples of pi/2")
	}
	return snapTrigZero(math.Tan(x)), nil
}

func evalAsin(args []float64, mode domain.AngleMode) (float64, error) {
	x := args[0]
	if x < -1 || x > 1 {
		return 0, domain.NewEvalError(domain.CodeDomain, "asin input must be in [-1, 1]")
	}
	return mode.FromRadians(math.Asin(x)), nil
}

func evalAcos(args []float64, mode domain.AngleMode) (float64, error) {
	x := args[0]
	if x < -1 || x > 1 {
		return 0, domain.NewEvalError(domain.CodeDomain, "acos input must be in [-1, 1]")
	}
	return mode.FromRadians(math.Acos(x)), nil
}

func evalAtan(args []float64, mode domain.AngleMode) (float64, error) {
	return mode.FromRadians(math.Atan(args[0])), nil
}

func evalSqrt(args []float64, _ domain.AngleMode) (float64, error) {
	x := args[0]
	if x < 0 {
		return 0, domain.NewEvalError(domain.CodeDomain, "square root of a negative number is undefined in real numbers")
	}
	return math.Sqrt(x), nil
}

func evalCbrt(args []float64, _ domain.AngleMode) (float64, error) {
	return math.Cbrt(args[0]), nil
}

func evalNthRoot(args []float64, _ domain.AngleMode) (float64, error) {
	x := args[0]
	n := args[1]

	if n == 0 {
		return 0, domain.NewEvalError(domain.CodeDomain, "nthroot degree cannot be zero")
	}
	if x == 0 {
		if n < 0 {
			return 0, domain.NewEvalError(domain.CodeDivisionByZero, "zero cannot be raised to a negative root")
		}
		return 0, nil
	}
	if x < 0 {
		if math.Trunc(n) != n || math.Mod(math.Abs(n), 2) != 1 {
			return 0, domain.NewEvalError(domain.CodeDomain, "negative radicand requires an odd integer root degree")
		}
		return -math.Pow(-x, 1.0/n), nil
	}
	return math.Pow(x, 1.0/n), nil
}

func evalLog10(args []float64, _ domain.AngleMode) (float64, error) {
	if args[0] <= 0 {
		return 0, domain.NewEvalError(domain.CodeDomain, "logarithm input must be strictly positive")
	}
	return math.Log10(args[0]), nil
}

func evalLn(args []float64, _ domain.AngleMode) (float64, error) {
	if args[0] <= 0 {
		return 0, domain.NewEvalError(domain.CodeDomain, "natural logarithm input must be strictly positive")
	}
	return math.Log(args[0]), nil
}

func evalLog2(args []float64, _ domain.AngleMode) (float64, error) {
	if args[0] <= 0 {
		return 0, domain.NewEvalError(domain.CodeDomain, "base-2 logarithm input must be strictly positive")
	}
	return math.Log2(args[0]), nil
}

func evalAbs(args []float64, _ domain.AngleMode) (float64, error) {
	return math.Abs(args[0]), nil
}

func evalExp(args []float64, _ domain.AngleMode) (float64, error) {
	return math.Exp(args[0]), nil
}

func evalFact(args []float64, _ domain.AngleMode) (float64, error) {
	return factorial(args[0])
}

func factorial(x float64) (float64, error) {
	if x < 0 || math.Trunc(x) != x {
		return 0, domain.NewEvalError(domain.CodeDomain, "factorial requires a non-negative integer")
	}
	if x > maxFactorialInput {
		return 0, domain.NewEvalError(domain.CodeOverflow, fmt.Sprintf("factorial input exceeds maximum supported value of %d", maxFactorialInput))
	}

	result := 1.0
	limit := int(x)
	for i := 2; i <= limit; i++ {
		result *= float64(i)
	}
	return result, nil
}
