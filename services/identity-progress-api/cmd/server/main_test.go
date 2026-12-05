package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHealthEndpoints(t *testing.T) {
	for _, path := range []string{"/healthz", "/readyz"} {
		t.Run(path, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			request := httptest.NewRequest(http.MethodGet, path, nil)
			routes(dependencies{}).ServeHTTP(recorder, request)
			if recorder.Code != http.StatusOK {
				t.Fatalf("status = %d, want %d", recorder.Code, http.StatusOK)
			}
			if recorder.Header().Get("X-Request-ID") == "" {
				t.Fatal("expected generated request id")
			}
			var body healthResponse
			if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
				t.Fatalf("decode response: %v", err)
			}
			if body.Service != "identity-progress-api" {
				t.Fatalf("service = %q, want identity-progress-api", body.Service)
			}
		})
	}
}

func TestHealthRejectsMethod(t *testing.T) {
	recorder := httptest.NewRecorder()
	routes(dependencies{}).ServeHTTP(recorder, httptest.NewRequest(http.MethodPost, "/healthz", nil))
	if recorder.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusMethodNotAllowed)
	}
	if got := recorder.Header().Get("Content-Type"); got != "application/json; charset=utf-8" {
		t.Fatalf("content type = %q, want JSON", got)
	}
}

func TestHealthPreservesValidRequestID(t *testing.T) {
	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	request.Header.Set("X-Request-ID", "client.request-123")
	routes(dependencies{}).ServeHTTP(recorder, request)
	if got := recorder.Header().Get("X-Request-ID"); got != "client.request-123" {
		t.Fatalf("request id = %q, want client.request-123", got)
	}
}

func TestUnknownRouteUsesStandardError(t *testing.T) {
	recorder := httptest.NewRecorder()
	routes(dependencies{}).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/missing", nil))
	if recorder.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusNotFound)
	}
	if got := recorder.Header().Get("Content-Type"); got != "application/json; charset=utf-8" {
		t.Fatalf("content type = %q, want JSON", got)
	}
}

func TestReadyzFollowsDependencyCheck(t *testing.T) {
	failing := func(context.Context) error { return errors.New("database down") }
	recorder := httptest.NewRecorder()
	routes(dependencies{ready: failing}).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/readyz", nil))
	if recorder.Code != http.StatusServiceUnavailable {
		t.Fatalf("readyz status = %d, want 503", recorder.Code)
	}
	recorder = httptest.NewRecorder()
	routes(dependencies{ready: failing}).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/healthz", nil))
	if recorder.Code != http.StatusOK {
		t.Fatalf("healthz status = %d, want 200 (liveness ignores dependencies)", recorder.Code)
	}
}
