package domain

import (
	"errors"
	"fmt"
	"strings"
)

const MaxExpressionLength = 1000

var ErrEmptyExpression = errors.New("expression must not be empty")

type Expression struct {
	raw string
}

func NewExpression(raw string) (Expression, error) {
	if strings.TrimSpace(raw) == "" {
		return Expression{}, ErrEmptyExpression
	}
	if len(raw) > MaxExpressionLength {
		return Expression{}, NewEvalError(
			CodeLimitExceeded,
			fmt.Sprintf("expression exceeds maximum length of %d characters", MaxExpressionLength),
		)
	}
	return Expression{raw: raw}, nil
}

func (e Expression) Raw() string {
	return e.raw
}
