package engine

import (
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"

	"sezzle-calculator/internal/domain"
)

const (
	precLowest  = 0
	precSum     = 10
	precProduct = 20
	precPrefix  = 30
	precPower   = 40
	precPostfix = 50
)

type parser struct {
	tokens []Token
	pos    int
	depth  int
}

func Parse(tokens []Token) (Expr, error) {
	if len(tokens) == 0 || tokens[0].Type == TokenEOF {
		return nil, domain.NewError(domain.CodeSyntax, "expression cannot be empty", 0)
	}

	p := &parser{tokens: tokens}
	expr, err := p.parseExpr(precLowest)
	if err != nil {
		return nil, err
	}

	if tok := p.current(); tok.Type != TokenEOF {
		return nil, unexpectedTrailingTokenError(tok)
	}

	return expr, nil
}

func (p *parser) current() Token {
	if p.pos >= len(p.tokens) {
		return Token{Type: TokenEOF}
	}
	return p.tokens[p.pos]
}

func (p *parser) advance() Token {
	tok := p.current()
	if p.pos < len(p.tokens) {
		p.pos++
	}
	return tok
}

func (p *parser) parseExpr(minPrec int) (Expr, error) {
	p.depth++
	if p.depth > MaxNestingDepth {
		return nil, domain.NewError(
			domain.CodeLimitExceeded,
			fmt.Sprintf("expression exceeds maximum nesting depth of %d", MaxNestingDepth),
			p.current().Pos,
		)
	}
	defer func() { p.depth-- }()

	left, err := p.parsePrefix()
	if err != nil {
		return nil, err
	}

	for {
		tok := p.current()
		prec := infixPrecedence(tok.Type)
		if prec == precLowest || prec <= minPrec {
			break
		}

		p.advance()

		if tok.Type == TokenBang || tok.Type == TokenPercent {
			left = &PostfixExpr{
				Op:       tok.Type,
				Left:     left,
				Position: tok.Pos,
			}
			continue
		}

		nextMinPrec := prec
		if tok.Type == TokenCaret {
			nextMinPrec = prec - 1
		}

		right, err := p.parseExpr(nextMinPrec)
		if err != nil {
			return nil, err
		}

		left = &BinaryExpr{
			Op:       tok.Type,
			Left:     left,
			Right:    right,
			Position: tok.Pos,
		}
	}

	return left, nil
}

func (p *parser) parsePrefix() (Expr, error) {
	tok := p.current()

	switch tok.Type {
	case TokenNumber:
		p.advance()
		val, err := strconv.ParseFloat(tok.Literal, 64)
		if err != nil {
			if errors.Is(err, strconv.ErrRange) {
				return nil, domain.NewError(domain.CodeOverflow, fmt.Sprintf("number %q overflows float64", tok.Literal), tok.Pos)
			}
			return nil, domain.NewError(domain.CodeSyntax, fmt.Sprintf("invalid number %q", tok.Literal), tok.Pos)
		}
		if math.IsInf(val, 0) || math.IsNaN(val) {
			return nil, domain.NewError(domain.CodeOverflow, fmt.Sprintf("number %q is not finite", tok.Literal), tok.Pos)
		}
		return &NumberExpr{Value: val, Position: tok.Pos}, nil

	case TokenIdent:
		p.advance()
		name := strings.ToLower(tok.Literal)
		if p.current().Type == TokenLParen {
			return p.parseCall(name, tok.Pos)
		}
		return &ConstantExpr{Name: name, Position: tok.Pos}, nil

	case TokenPlus, TokenMinus:
		p.advance()
		right, err := p.parseExpr(precPrefix)
		if err != nil {
			return nil, err
		}
		return &UnaryExpr{Op: tok.Type, Right: right, Position: tok.Pos}, nil

	case TokenLParen:
		openTok := p.advance()
		if p.current().Type == TokenRParen {
			return nil, domain.NewError(domain.CodeSyntax, "empty parentheses", openTok.Pos)
		}
		inner, err := p.parseExpr(precLowest)
		if err != nil {
			return nil, err
		}
		if p.current().Type != TokenRParen {
			return nil, domain.NewError(domain.CodeSyntax, "missing closing parenthesis ')'", p.current().Pos)
		}
		p.advance()
		return inner, nil

	case TokenEOF:
		return nil, domain.NewError(domain.CodeSyntax, "unexpected end of expression", tok.Pos)

	default:
		return nil, domain.NewError(domain.CodeSyntax, fmt.Sprintf("unexpected token %q", tok.Literal), tok.Pos)
	}
}

func (p *parser) parseCall(name string, pos int) (Expr, error) {
	p.advance()

	if p.current().Type == TokenRParen {
		return nil, domain.NewError(domain.CodeInvalidArity, fmt.Sprintf("function %q requires at least one argument", name), pos)
	}

	args := make([]Expr, 0, 2)
	for {
		arg, err := p.parseExpr(precLowest)
		if err != nil {
			return nil, err
		}
		args = append(args, arg)

		if p.current().Type == TokenComma {
			p.advance()
			if p.current().Type == TokenRParen {
				return nil, domain.NewError(domain.CodeSyntax, "trailing comma in function arguments", p.current().Pos)
			}
			continue
		}
		break
	}

	if p.current().Type != TokenRParen {
		return nil, domain.NewError(domain.CodeSyntax, fmt.Sprintf("expected ')' after arguments to %q", name), p.current().Pos)
	}
	p.advance()

	return &CallExpr{
		Name:     name,
		Args:     args,
		Position: pos,
	}, nil
}

func infixPrecedence(tt TokenType) int {
	switch tt {
	case TokenPlus, TokenMinus:
		return precSum
	case TokenStar, TokenSlash:
		return precProduct
	case TokenCaret:
		return precPower
	case TokenBang, TokenPercent:
		return precPostfix
	default:
		return precLowest
	}
}

func unexpectedTrailingTokenError(tok Token) *domain.Error {
	switch tok.Type {
	case TokenLParen, TokenIdent, TokenNumber:
		return domain.NewError(
			domain.CodeSyntax,
			fmt.Sprintf("unexpected token %q; explicit '*' operator required for multiplication", tok.Literal),
			tok.Pos,
		)
	case TokenRParen:
		return domain.NewError(domain.CodeSyntax, "unmatched closing parenthesis ')'", tok.Pos)
	default:
		return domain.NewError(domain.CodeSyntax, fmt.Sprintf("unexpected token %q", tok.Literal), tok.Pos)
	}
}
