package domain

import (
	"fmt"
	"math"
)

const (
	degreesPerHalfTurn = 180.0
	degreesPerFullTurn = 360.0
)

type AngleMode string

const (
	AngleModeRAD AngleMode = "RAD"
	AngleModeDEG AngleMode = "DEG"
)

func ParseAngleMode(raw string) (AngleMode, error) {
	switch raw {
	case "", string(AngleModeRAD):
		return AngleModeRAD, nil
	case string(AngleModeDEG):
		return AngleModeDEG, nil
	default:
		return "", fmt.Errorf("invalid angleMode %q: must be DEG or RAD", raw)
	}
}

func (m AngleMode) IsValid() bool {
	return m == AngleModeRAD || m == AngleModeDEG
}

func (m AngleMode) ToRadians(x float64) float64 {
	if m == AngleModeDEG {
		return math.Mod(x, degreesPerFullTurn) * math.Pi / degreesPerHalfTurn
	}
	return x
}

func (m AngleMode) FromRadians(rad float64) float64 {
	if m == AngleModeDEG {
		return rad * degreesPerHalfTurn / math.Pi
	}
	return rad
}
