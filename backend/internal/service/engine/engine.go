package engine

import (
	"fmt"

	"sezzle-calculator/internal/domain"
)

type Engine struct {
	functions map[string]funcSpec
	constants map[string]float64
}

func New() *Engine {
	return &Engine{
		functions: defaultFunctions(),
		constants: defaultConstants(),
	}
}

func (e *Engine) Evaluate(expression domain.Expression, mode domain.AngleMode) (float64, error) {
	if !mode.IsValid() {
		return 0, domain.NewEvalError(domain.CodeSyntax, fmt.Sprintf("invalid angle mode %q", mode))
	}

	tokens, err := Tokenize(expression.Raw())
	if err != nil {
		return 0, err
	}

	ast, err := Parse(tokens)
	if err != nil {
		return 0, err
	}

	return e.evaluateAST(ast, mode)
}
