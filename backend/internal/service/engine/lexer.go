package engine

import (
	"fmt"
	"strings"

	"sezzle-calculator/internal/domain"
)

func Tokenize(input string) ([]Token, error) {
	if len(input) > domain.MaxExpressionLength {
		return nil, domain.NewEvalError(
			domain.CodeLimitExceeded,
			fmt.Sprintf("expression exceeds maximum length of %d characters", domain.MaxExpressionLength),
		)
	}

	tokens := make([]Token, 0, 16)
	calls := make([]string, 0, 4)
	lastIdent := ""
	i := 0
	n := len(input)

	for i < n {
		ch := input[i]

		if ch == ' ' || ch == '\t' || ch == '\n' || ch == '\r' {
			i++
			continue
		}

		if len(tokens) >= MaxTokenCount {
			return nil, domain.NewError(
				domain.CodeLimitExceeded,
				fmt.Sprintf("expression exceeds maximum token limit of %d", MaxTokenCount),
				i,
			)
		}

		if isDigit(ch) || ch == '.' {
			commaAsDecimal := len(calls) == 0 || calls[len(calls)-1] != "nthroot"
			tok, next, err := scanNumber(input, i, commaAsDecimal)
			if err != nil {
				return nil, err
			}
			tokens = append(tokens, tok)
			lastIdent = ""
			i = next
			continue
		}

		if isASCIIAlpha(ch) {
			start := i
			i++
			for i < n && (isASCIIAlpha(input[i]) || isDigit(input[i])) {
				i++
			}
			lastIdent = strings.ToLower(input[start:i])
			tokens = append(tokens, Token{
				Type:    TokenIdent,
				Literal: input[start:i],
				Pos:     start,
			})
			continue
		}

		var tokType TokenType
		switch ch {
		case '+':
			tokType = TokenPlus
		case '-':
			tokType = TokenMinus
		case '*':
			tokType = TokenStar
		case '/':
			tokType = TokenSlash
		case '^':
			tokType = TokenCaret
		case '!':
			tokType = TokenBang
		case '%':
			tokType = TokenPercent
		case '(':
			tokType = TokenLParen
			if lastIdent != "" {
				calls = append(calls, lastIdent)
			} else {
				calls = append(calls, "")
			}
		case ')':
			tokType = TokenRParen
			if len(calls) > 0 {
				calls = calls[:len(calls)-1]
			}
		case ',':
			tokType = TokenComma
		default:
			return nil, domain.NewError(
				domain.CodeSyntax,
				fmt.Sprintf("unsupported character %q", ch),
				i,
			)
		}

		tokens = append(tokens, Token{
			Type:    tokType,
			Literal: input[i : i+1],
			Pos:     i,
		})
		lastIdent = ""
		i++
	}

	tokens = append(tokens, Token{
		Type:    TokenEOF,
		Literal: "",
		Pos:     n,
	})

	return tokens, nil
}

func scanNumber(input string, start int, commaAsDecimal bool) (Token, int, error) {
	i := start
	n := len(input)
	hasDigits := false
	decimalAt := -1

	for i < n && isDigit(input[i]) {
		hasDigits = true
		i++
	}

	if i < n && input[i] == '.' {
		decimalAt = i
		i++
		for i < n && isDigit(input[i]) {
			hasDigits = true
			i++
		}
	} else if commaAsDecimal && i < n && input[i] == ',' && i+1 < n && isDigit(input[i+1]) {
		decimalAt = i
		i++
		for i < n && isDigit(input[i]) {
			hasDigits = true
			i++
		}
	}

	if !hasDigits {
		return Token{}, 0, domain.NewError(domain.CodeSyntax, "invalid number literal '.'", start)
	}

	if i < n && input[i] == '.' {
		return Token{}, 0, domain.NewError(domain.CodeSyntax, "unexpected decimal point in number", i)
	}

	if i < n && (input[i] == 'e' || input[i] == 'E') {
		expPos := i
		i++
		if i < n && (input[i] == '+' || input[i] == '-') {
			i++
		}
		expDigits := 0
		for i < n && isDigit(input[i]) {
			expDigits++
			i++
		}
		if expDigits == 0 {
			return Token{}, 0, domain.NewError(domain.CodeSyntax, "invalid scientific notation exponent", expPos)
		}
	}

	literal := input[start:i]
	if decimalAt >= start && input[decimalAt] == ',' {
		literal = input[start:decimalAt] + "." + input[decimalAt+1:i]
	}

	return Token{
		Type:    TokenNumber,
		Literal: literal,
		Pos:     start,
	}, i, nil
}

func isDigit(b byte) bool {
	return b >= '0' && b <= '9'
}

func isASCIIAlpha(b byte) bool {
	return (b >= 'a' && b <= 'z') || (b >= 'A' && b <= 'Z')
}
