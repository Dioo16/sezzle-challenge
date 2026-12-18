package engine

import (
	"errors"
	"fmt"
	"strings"
	"testing"

	"sezzle-calculator/internal/domain"
)

func formatAST(e Expr) string {
	switch n := e.(type) {
	case *NumberExpr:
		return fmt.Sprintf("%g", n.Value)
	case *ConstantExpr:
		return n.Name
	case *UnaryExpr:
		return fmt.Sprintf("(%s%s)", n.Op, formatAST(n.Right))
	case *BinaryExpr:
		return fmt.Sprintf("(%s %s %s)", formatAST(n.Left), n.Op, formatAST(n.Right))
	case *PostfixExpr:
		return fmt.Sprintf("(%s%s)", formatAST(n.Left), n.Op)
	case *CallExpr:
		args := make([]string, len(n.Args))
		for i, a := range n.Args {
			args[i] = formatAST(a)
		}
		return fmt.Sprintf("%s(%s)", n.Name, strings.Join(args, ", "))
	default:
		return "?"
	}
}

func TestParsePrecedenceAndAssociativity(t *testing.T) {
	tests := []struct {
		input string
		want  string
	}{
		{"1 + 2 * 3", "(1 + (2 * 3))"},
		{"(1 + 2) * 3", "((1 + 2) * 3)"},
		{"10 - 3 - 2", "((10 - 3) - 2)"},
		{"2 ^ 3 ^ 2", "(2 ^ (3 ^ 2))"},
		{"-2 ^ 2", "(-(2 ^ 2))"},
		{"(-2) ^ 2", "((-2) ^ 2)"},
		{"2 ^ -3", "(2 ^ (-3))"},
		{"2 ^ -3 * 4", "((2 ^ (-3)) * 4)"},
		{"-3!", "(-(3!))"},
		{"2 ^ 3!", "(2 ^ (3!))"},
		{"(2 ^ 3)!", "((2 ^ 3)!)"},
		{"3!!", "((3!)!)"},
		{"50% + 25%", "((50%) + (25%))"},
		{"--5", "(-(-5))"},
		{"+5", "(+5)"},
		{"SIN(PI / 2)", "sin((pi / 2))"},
		{"nthroot(27, 3)", "nthroot(27, 3)"},
	}

	for _, tc := range tests {
		t.Run(tc.input, func(t *testing.T) {
			tokens, err := Tokenize(tc.input)
			if err != nil {
				t.Fatalf("tokenize error: %v", err)
			}
			ast, err := Parse(tokens)
			if err != nil {
				t.Fatalf("parse error: %v", err)
			}
			got := formatAST(ast)
			if got != tc.want {
				t.Errorf("AST = %s, want %s", got, tc.want)
			}
		})
	}
}

func TestParseErrors(t *testing.T) {
	tests := []struct {
		name     string
		input    string
		wantCode domain.ErrorCode
	}{
		{name: "empty", input: "", wantCode: domain.CodeSyntax},
		{name: "whitespace", input: "   ", wantCode: domain.CodeSyntax},
		{name: "missing rhs", input: "1 +", wantCode: domain.CodeSyntax},
		{name: "missing lhs", input: "* 2", wantCode: domain.CodeSyntax},
		{name: "double operator", input: "1 * / 2", wantCode: domain.CodeSyntax},
		{name: "unclosed paren", input: "(1 + 2", wantCode: domain.CodeSyntax},
		{name: "unmatched closing paren", input: "1 + 2)", wantCode: domain.CodeSyntax},
		{name: "empty parens", input: "()", wantCode: domain.CodeSyntax},
		{name: "implicit multiplication number ident", input: "2pi", wantCode: domain.CodeSyntax},
		{name: "implicit multiplication number paren", input: "2(3+4)", wantCode: domain.CodeSyntax},
		{name: "implicit multiplication paren paren", input: "(2)(3)", wantCode: domain.CodeSyntax},
		{name: "empty function args", input: "sin()", wantCode: domain.CodeInvalidArity},
		{name: "trailing comma in args", input: "nthroot(8, )", wantCode: domain.CodeSyntax},
		{name: "missing closing paren in call", input: "sin(30", wantCode: domain.CodeSyntax},
		{name: "literal float overflow", input: "1e500", wantCode: domain.CodeOverflow},
		{name: "exceeds max nesting depth parens", input: strings.Repeat("(", MaxNestingDepth+5) + "1" + strings.Repeat(")", MaxNestingDepth+5), wantCode: domain.CodeLimitExceeded},
		{name: "exceeds max nesting depth unary", input: strings.Repeat("-", MaxNestingDepth+5) + "1", wantCode: domain.CodeLimitExceeded},
		{name: "exceeds max nesting depth power", input: strings.Repeat("2^", MaxNestingDepth+5) + "1", wantCode: domain.CodeLimitExceeded},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			tokens, err := Tokenize(tc.input)
			if err != nil {
				t.Fatalf("unexpected tokenize error: %v", err)
			}
			_, err = Parse(tokens)
			if err == nil {
				t.Fatalf("expected error %s, got nil", tc.wantCode)
			}
			var domErr *domain.Error
			if !errors.As(err, &domErr) {
				t.Fatalf("expected *domain.Error, got %T", err)
			}
			if domErr.Code != tc.wantCode {
				t.Errorf("code = %s, want %s (err: %v)", domErr.Code, tc.wantCode, err)
			}
		})
	}
}
