package engine

import (
	"errors"
	"strings"
	"testing"

	"sezzle-calculator/internal/domain"
)

func TestTokenizeValidExpressions(t *testing.T) {
	tests := []struct {
		name      string
		input     string
		wantTypes []TokenType
		wantLits  []string
	}{
		{
			name:      "basic arithmetic",
			input:     "1 + 2 * 3 - 4 / 5",
			wantTypes: []TokenType{TokenNumber, TokenPlus, TokenNumber, TokenStar, TokenNumber, TokenMinus, TokenNumber, TokenSlash, TokenNumber, TokenEOF},
			wantLits:  []string{"1", "+", "2", "*", "3", "-", "4", "/", "5", ""},
		},
		{
			name:      "scientific notation and decimals",
			input:     ".5 + 1.25e-3 + 2E+10 + 3e4",
			wantTypes: []TokenType{TokenNumber, TokenPlus, TokenNumber, TokenPlus, TokenNumber, TokenPlus, TokenNumber, TokenEOF},
			wantLits:  []string{".5", "+", "1.25e-3", "+", "2E+10", "+", "3e4", ""},
		},
		{
			name:  "functions constants postfix",
			input: "sin(pi/2) + log2(8) + nthroot(27, 3) + 5! + 50%",
			wantTypes: []TokenType{
				TokenIdent, TokenLParen, TokenIdent, TokenSlash, TokenNumber, TokenRParen,
				TokenPlus, TokenIdent, TokenLParen, TokenNumber, TokenRParen,
				TokenPlus, TokenIdent, TokenLParen, TokenNumber, TokenComma, TokenNumber, TokenRParen,
				TokenPlus, TokenNumber, TokenBang,
				TokenPlus, TokenNumber, TokenPercent,
				TokenEOF,
			},
		},
		{
			name:      "comma decimal outside a function",
			input:     "3,14 + 1,5",
			wantTypes: []TokenType{TokenNumber, TokenPlus, TokenNumber, TokenEOF},
			wantLits:  []string{"3.14", "+", "1.5", ""},
		},
		{
			name:      "comma stays the argument separator inside nthroot",
			input:     "nthroot(8, 3)",
			wantTypes: []TokenType{TokenIdent, TokenLParen, TokenNumber, TokenComma, TokenNumber, TokenRParen, TokenEOF},
			wantLits:  []string{"nthroot", "(", "8", ",", "3", ")", ""},
		},
		{
			name:      "whitespace only",
			input:     "   \t\r\n  ",
			wantTypes: []TokenType{TokenEOF},
			wantLits:  []string{""},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			tokens, err := Tokenize(tc.input)
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if len(tokens) != len(tc.wantTypes) {
				t.Fatalf("got %d tokens, want %d: %+v", len(tokens), len(tc.wantTypes), tokens)
			}
			for i, wt := range tc.wantTypes {
				if tokens[i].Type != wt {
					t.Errorf("token[%d] type = %v, want %v", i, tokens[i].Type, wt)
				}
				if tc.wantLits != nil && tokens[i].Literal != tc.wantLits[i] {
					t.Errorf("token[%d] literal = %q, want %q", i, tokens[i].Literal, tc.wantLits[i])
				}
			}
		})
	}
}

func TestTokenizeErrors(t *testing.T) {
	tests := []struct {
		name     string
		input    string
		wantCode domain.ErrorCode
		wantPos  int
	}{
		{name: "lone dot", input: ".", wantCode: domain.CodeSyntax, wantPos: 0},
		{name: "multiple dots", input: "1.2.3", wantCode: domain.CodeSyntax, wantPos: 3},
		{name: "malformed exponent no digits", input: "1e", wantCode: domain.CodeSyntax, wantPos: 1},
		{name: "malformed exponent sign only", input: "1e+", wantCode: domain.CodeSyntax, wantPos: 1},
		{name: "unsupported char", input: "2 + $3", wantCode: domain.CodeSyntax, wantPos: 4},
		{name: "semicolon injection", input: "1;2", wantCode: domain.CodeSyntax, wantPos: 1},
		{name: "exceeds max length", input: strings.Repeat("1", domain.MaxExpressionLength+1), wantCode: domain.CodeLimitExceeded, wantPos: -1},
		{name: "exceeds max tokens", input: strings.Repeat("1+", MaxTokenCount/2+1) + "1", wantCode: domain.CodeLimitExceeded, wantPos: -1},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			_, err := Tokenize(tc.input)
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
			if tc.wantPos >= 0 && domErr.Pos != tc.wantPos {
				t.Errorf("pos = %d, want %d", domErr.Pos, tc.wantPos)
			}
		})
	}
}
