package engine

import "math"

const (
	MaxTokenCount   = 500
	MaxNestingDepth = 64

	trigZeroEpsilon    = 1e-12
	maxFactorialInput  = 170
	degreesPerHalfTurn = 180.0
	rightAngleDegrees  = 90.0
	percentDivisor     = 100.0
)

func defaultConstants() map[string]float64 {
	return map[string]float64{
		"pi":  math.Pi,
		"e":   math.E,
		"tau": 2 * math.Pi,
	}
}
