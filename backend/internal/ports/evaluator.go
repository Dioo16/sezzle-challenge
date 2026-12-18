package ports

import "sezzle-calculator/internal/domain"

type Evaluator interface {
	Evaluate(expression domain.Expression, mode domain.AngleMode) (float64, error)
}
