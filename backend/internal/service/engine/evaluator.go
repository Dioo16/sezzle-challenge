package engine

import (
	"errors"
	"fmt"
	"math"

	"sezzle-calculator/internal/domain"
)

func (e *Engine) evaluateAST(node Expr, mode domain.AngleMode) (float64, error) {
	switch n := node.(type) {
	case *NumberExpr:
		return ensureFinite(n.Value, n.Pos())

	case *ConstantExpr:
		val, ok := e.constants[n.Name]
		if !ok {
			return 0, domain.NewError(domain.CodeUnknownIdentifier, fmt.Sprintf("unknown identifier %q", n.Name), n.Pos())
		}
		return val, nil

	case *UnaryExpr:
		val, err := e.evaluateAST(n.Right, mode)
		if err != nil {
			return 0, err
		}
		switch n.Op {
		case TokenPlus:
			return ensureFinite(val, n.Pos())
		case TokenMinus:
			return ensureFinite(-val, n.Pos())
		default:
			return 0, domain.NewError(domain.CodeSyntax, fmt.Sprintf("unsupported unary operator %q", n.Op), n.Pos())
		}

	case *PostfixExpr:
		val, err := e.evaluateAST(n.Left, mode)
		if err != nil {
			return 0, err
		}
		switch n.Op {
		case TokenBang:
			res, err := factorial(val)
			if err != nil {
				return 0, attachPos(err, n.Pos())
			}
			return ensureFinite(res, n.Pos())
		case TokenPercent:
			return ensureFinite(val/percentDivisor, n.Pos())
		default:
			return 0, domain.NewError(domain.CodeSyntax, fmt.Sprintf("unsupported postfix operator %q", n.Op), n.Pos())
		}

	case *BinaryExpr:
		if n.Op == TokenPlus || n.Op == TokenMinus {
			if pct, ok := n.Right.(*PostfixExpr); ok && pct.Op == TokenPercent {
				base, err := e.evaluateAST(n.Left, mode)
				if err != nil {
					return 0, err
				}
				part, err := e.evaluateAST(pct.Left, mode)
				if err != nil {
					return 0, err
				}
				delta := base * (part / percentDivisor)
				if n.Op == TokenPlus {
					return ensureFinite(base+delta, n.Pos())
				}
				return ensureFinite(base-delta, n.Pos())
			}
		}

		left, err := e.evaluateAST(n.Left, mode)
		if err != nil {
			return 0, err
		}
		right, err := e.evaluateAST(n.Right, mode)
		if err != nil {
			return 0, err
		}

		switch n.Op {
		case TokenPlus:
			return ensureFinite(left+right, n.Pos())
		case TokenMinus:
			return ensureFinite(left-right, n.Pos())
		case TokenStar:
			return ensureFinite(left*right, n.Pos())
		case TokenSlash:
			if right == 0 {
				return 0, domain.NewError(domain.CodeDivisionByZero, "division by zero", n.Pos())
			}
			return ensureFinite(left/right, n.Pos())
		case TokenCaret:
			if left == 0 && right < 0 {
				return 0, domain.NewError(domain.CodeDivisionByZero, "zero cannot be raised to a negative power", n.Pos())
			}
			if left < 0 && math.Trunc(right) != right {
				return 0, domain.NewError(domain.CodeDomain, "negative base cannot be raised to a non-integer exponent", n.Pos())
			}
			return ensureFinite(math.Pow(left, right), n.Pos())
		default:
			return 0, domain.NewError(domain.CodeSyntax, fmt.Sprintf("unsupported binary operator %q", n.Op), n.Pos())
		}

	case *CallExpr:
		spec, ok := e.functions[n.Name]
		if !ok {
			return 0, domain.NewError(domain.CodeUnknownFunction, fmt.Sprintf("unknown function %q", n.Name), n.Pos())
		}
		if len(n.Args) != spec.arity {
			return 0, domain.NewError(
				domain.CodeInvalidArity,
				fmt.Sprintf("function %q expects %d argument(s), got %d", n.Name, spec.arity, len(n.Args)),
				n.Pos(),
			)
		}

		args := make([]float64, len(n.Args))
		for i, argExpr := range n.Args {
			val, err := e.evaluateAST(argExpr, mode)
			if err != nil {
				return 0, err
			}
			args[i] = val
		}

		callMode := mode
		if isAngleInput(n.Name) && len(n.Args) == 1 && usesCircleConstant(n.Args[0]) {
			callMode = domain.AngleModeRAD
		}
		res, err := spec.fn(args, callMode)
		if err != nil {
			return 0, attachPos(err, n.Pos())
		}
		return ensureFinite(res, n.Pos())

	default:
		return 0, domain.NewEvalError(domain.CodeSyntax, "unknown AST node")
	}
}

func ensureFinite(v float64, pos int) (float64, error) {
	if math.IsNaN(v) {
		return 0, domain.NewError(domain.CodeDomain, "result is undefined (NaN)", pos)
	}
	if math.IsInf(v, 0) {
		return 0, domain.NewError(domain.CodeOverflow, "result overflows finite floating-point range", pos)
	}
	if v == 0 {
		return 0, nil
	}
	return v, nil
}

func isAngleInput(name string) bool {
	switch name {
	case "sin", "cos", "tan":
		return true
	default:
		return false
	}
}

func usesCircleConstant(node Expr) bool {
	switch n := node.(type) {
	case *ConstantExpr:
		return n.Name == "pi" || n.Name == "tau"
	case *UnaryExpr:
		return usesCircleConstant(n.Right)
	case *BinaryExpr:
		return usesCircleConstant(n.Left) || usesCircleConstant(n.Right)
	case *PostfixExpr:
		return usesCircleConstant(n.Left)
	case *CallExpr:
		for _, arg := range n.Args {
			if usesCircleConstant(arg) {
				return true
			}
		}
		return false
	default:
		return false
	}
}

func attachPos(err error, pos int) error {
	var domErr *domain.Error
	if errors.As(err, &domErr) && domErr.Pos < 0 {
		return domain.NewError(domErr.Code, domErr.Message, pos)
	}
	return err
}
