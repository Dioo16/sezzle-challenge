package handler

type EvaluateRequest struct {
	Expression string `json:"expression"`
	AngleMode  string `json:"angleMode,omitempty"`
}

type EvaluateResponse struct {
	Expression string  `json:"expression"`
	Result     float64 `json:"result"`
	AngleMode  string  `json:"angleMode"`
}

type HealthResponse struct {
	Status string `json:"status"`
}
