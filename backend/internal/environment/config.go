package environment

import "os"

type Config struct {
	Port              string
	CORSAllowedOrigin string
	LogLevel          string
}

func Load() Config {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	allowedOrigin := os.Getenv("CORS_ALLOWED_ORIGIN")
	if allowedOrigin == "" {
		allowedOrigin = "*"
	}

	logLevel := os.Getenv("LOG_LEVEL")
	if logLevel == "" {
		logLevel = "info"
	}

	return Config{
		Port:              port,
		CORSAllowedOrigin: allowedOrigin,
		LogLevel:          logLevel,
	}
}
