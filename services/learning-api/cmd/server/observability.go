package main

import (
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"runtime/debug"
	"strings"
	"time"
)

// Structured JSON logs on stdout work with any hosting provider's log collector.
//
// Privacy: request logs carry only the method, the registered route pattern (never the raw
// path, so IDs in path segments stay out), status, size, duration and request ID. Query
// strings, headers and bodies are never logged.

// logger is replaced in tests; LOG_LEVEL=debug also logs health and readiness probes.
var logger = newLogger(os.Stdout, serviceName)

func newLogger(w io.Writer, service string) *slog.Logger {
	level := slog.LevelInfo
	if strings.EqualFold(os.Getenv("LOG_LEVEL"), "debug") {
		level = slog.LevelDebug
	}
	return slog.New(slog.NewJSONHandler(w, &slog.HandlerOptions{Level: level})).With("service", service)
}

type statusRecorder struct {
	http.ResponseWriter
	status      int
	bytes       int
	wroteHeader bool
}

func (recorder *statusRecorder) WriteHeader(status int) {
	if !recorder.wroteHeader {
		recorder.status = status
		recorder.wroteHeader = true
	}
	recorder.ResponseWriter.WriteHeader(status)
}

func (recorder *statusRecorder) Write(body []byte) (int, error) {
	if !recorder.wroteHeader {
		recorder.WriteHeader(http.StatusOK)
	}
	written, err := recorder.ResponseWriter.Write(body)
	recorder.bytes += written
	return written, err
}

func (recorder *statusRecorder) Unwrap() http.ResponseWriter { return recorder.ResponseWriter }

// observe logs one line per request and turns a handler panic into a standard 500 error,
// so one faulty request never takes the process down or leaks a stack trace to the client.
func observe(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		recorder := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		requestID := w.Header().Get("X-Request-ID")
		setAPISecurityHeaders(w.Header())
		defer func() {
			if recovered := recover(); recovered != nil {
				if recovered == http.ErrAbortHandler {
					panic(recovered)
				}
				logger.Error("handler panic", "request_id", requestID, "route", routeOf(r), "panic", fmt.Sprint(recovered), "stack", string(debug.Stack()))
				if recorder.wroteHeader {
					recorder.status = http.StatusInternalServerError
				} else {
					writeError(recorder, http.StatusInternalServerError, "INTERNAL", "Internal server error")
				}
			}
			level := slog.LevelInfo
			switch {
			case recorder.status >= 500:
				level = slog.LevelError
			case r.URL.Path == "/healthz" || r.URL.Path == "/readyz":
				level = slog.LevelDebug
			}
			logger.LogAttrs(r.Context(), level, "request",
				slog.String("request_id", requestID),
				slog.String("method", r.Method),
				slog.String("route", routeOf(r)),
				slog.Int("status", recorder.status),
				slog.Int("bytes", recorder.bytes),
				slog.Float64("duration_ms", float64(time.Since(start).Microseconds())/1000),
			)
		}()
		next.ServeHTTP(recorder, r)
	})
}

// setAPISecurityHeaders applies defaults for JSON-only APIs: no sniffing, no framing, no
// active content, no referrer and no caching. A handler may still override Cache-Control.
func setAPISecurityHeaders(header http.Header) {
	header.Set("X-Content-Type-Options", "nosniff")
	header.Set("X-Frame-Options", "DENY")
	header.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
	header.Set("Referrer-Policy", "no-referrer")
	header.Set("Cache-Control", "no-store")
}

func routeOf(r *http.Request) string {
	if r.Pattern == "" {
		return "unmatched"
	}
	return r.Pattern
}
