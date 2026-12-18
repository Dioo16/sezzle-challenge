package engine

type Expr interface {
	Pos() int
	exprNode()
}

type NumberExpr struct {
	Value    float64
	Position int
}

func (e *NumberExpr) Pos() int  { return e.Position }
func (e *NumberExpr) exprNode() {}

type ConstantExpr struct {
	Name     string
	Position int
}

func (e *ConstantExpr) Pos() int  { return e.Position }
func (e *ConstantExpr) exprNode() {}

type UnaryExpr struct {
	Op       TokenType
	Right    Expr
	Position int
}

func (e *UnaryExpr) Pos() int  { return e.Position }
func (e *UnaryExpr) exprNode() {}

type BinaryExpr struct {
	Op       TokenType
	Left     Expr
	Right    Expr
	Position int
}

func (e *BinaryExpr) Pos() int  { return e.Position }
func (e *BinaryExpr) exprNode() {}

type PostfixExpr struct {
	Op       TokenType
	Left     Expr
	Position int
}

func (e *PostfixExpr) Pos() int  { return e.Position }
func (e *PostfixExpr) exprNode() {}

type CallExpr struct {
	Name     string
	Args     []Expr
	Position int
}

func (e *CallExpr) Pos() int  { return e.Position }
func (e *CallExpr) exprNode() {}
