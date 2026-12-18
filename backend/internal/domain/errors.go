package domain

import "fmt"

type ErrorCode string

const (
	CodeSyntax            ErrorCode = "SYNTAX_ERROR"
	CodeUnknownFunction   ErrorCode = "UNKNOWN_FUNCTION"
	CodeUnknownIdentifier ErrorCode = "UNKNOWN_IDENTIFIER"
	CodeInvalidArity      ErrorCode = "INVALID_ARITY"
	CodeLimitExceeded     ErrorCode = "LIMIT_EXCEEDED"
	CodeDivisionByZero    ErrorCode = "DIVISION_BY_ZERO"
	CodeDomain            ErrorCode = "DOMAIN_ERROR"
	CodeTrigSingularity   ErrorCode = "TRIG_SINGULARITY"
	CodeOverflow          ErrorCode = "OVERFLOW"
)

type Error struct {
	Code    ErrorCode
	Message string
	Pos     int
}

func (e *Error) Error() string {
	if e.Pos >= 0 {
		return fmt.Sprintf("%s (at position %d): %s", e.Code, e.Pos, e.Message)
	}
	return fmt.Sprintf("%s: %s", e.Code, e.Message)
}

func NewError(code ErrorCode, message string, pos int) *Error {
	return &Error{
		Code:    code,
		Message: message,
		Pos:     pos,
	}
}

func NewEvalError(code ErrorCode, message string) *Error {
	return &Error{
		Code:    code,
		Message: message,
		Pos:     -1,
	}
}
