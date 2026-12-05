package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func TestMain(m *testing.M) {
	logger = newLogger(io.Discard, serviceName)
	os.Exit(m.Run())
}

func captureLogs(t *testing.T) *bytes.Buffer {
	t.Helper()
	var buffer bytes.Buffer
	previous := logger
	logger = newLogger(&buffer, serviceName)
	t.Cleanup(func() { logger = previous })
	return &buffer
}

func logLines(t *testing.T, buffer *bytes.Buffer) []map[string]any {
	t.Helper()
	var lines []map[string]any
	for _, line := range strings.Split(strings.TrimSpace(buffer.String()), "\n") {
		if line == "" {
			continue
		}
		var entry map[string]any
		if err := json.Unmarshal([]byte(line), &entry); err != nil {
			t.Fatalf("log line is not JSON: %q", line)
		}
		lines = append(lines, entry)
	}
	return lines
}

func TestRequestLogUsesRoutePatternAndOmitsPrivateParts(t *testing.T) {
	buffer := captureLogs(t)
	mux := http.NewServeMux()
	mux.HandleFunc("/items/{id}", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusAccepted) })
	request := httptest.NewRequest(http.MethodGet, "/items/private-id-123?email=someone@example.org", nil)
	request.Header.Set("X-Request-ID", "req-1")
	request.Header.Set("Authorization", "Bearer secret-token")
	requestID(observe(mux)).ServeHTTP(httptest.NewRecorder(), request)

	raw := buffer.String()
	for _, private := range []string{"private-id-123", "someone@example.org", "secret-token"} {
		if strings.Contains(raw, private) {
			t.Fatalf("log contains %q: %s", private, raw)
		}
	}
	lines := logLines(t, buffer)
	if len(lines) != 1 {
		t.Fatalf("want 1 log line, got %d: %s", len(lines), raw)
	}
	entry := lines[0]
	if entry["route"] != "GET /items/{id}" && entry["route"] != "/items/{id}" || entry["status"] != float64(http.StatusAccepted) || entry["request_id"] != "req-1" || entry["service"] != serviceName {
		t.Fatalf("unexpected log entry: %v", entry)
	}
}

func TestPanicBecomesStandardErrorAndIsLogged(t *testing.T) {
	buffer := captureLogs(t)
	mux := http.NewServeMux()
	mux.HandleFunc("/boom", func(http.ResponseWriter, *http.Request) { panic("unexpected state") })
	recorder := httptest.NewRecorder()
	requestID(observe(mux)).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/boom", nil))

	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", recorder.Code)
	}
	var body errorResponse
	if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil || body.Error.Code != "INTERNAL" || body.Error.RequestID == "" {
		t.Fatalf("body = %s, err %v", recorder.Body.String(), err)
	}
	if strings.Contains(recorder.Body.String(), "unexpected state") {
		t.Fatal("panic detail leaked to the client")
	}
	lines := logLines(t, buffer)
	if len(lines) != 2 || lines[0]["msg"] != "handler panic" || lines[1]["level"] != "ERROR" || lines[1]["status"] != float64(500) {
		t.Fatalf("unexpected logs: %v", lines)
	}
}

func TestHealthProbesAreNotLoggedAtInfo(t *testing.T) {
	buffer := captureLogs(t)
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {})
	observe(mux).ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/healthz", nil))
	if buffer.Len() != 0 {
		t.Fatalf("health probe logged at info: %s", buffer.String())
	}
}

func TestAPISecurityHeadersOnEveryResponse(t *testing.T) {
	for _, path := range []string{"/healthz", "/missing"} {
		recorder := httptest.NewRecorder()
		routes(dependencies{}).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, path, nil))
		for header, want := range map[string]string{
			"X-Content-Type-Options":  "nosniff",
			"X-Frame-Options":         "DENY",
			"Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
			"Referrer-Policy":         "no-referrer",
			"Cache-Control":           "no-store",
		} {
			if got := recorder.Header().Get(header); got != want {
				t.Errorf("%s %s = %q, want %q", path, header, got, want)
			}
		}
	}
}
