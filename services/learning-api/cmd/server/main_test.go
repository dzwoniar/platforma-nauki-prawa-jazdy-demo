package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHealthEndpoints(t *testing.T) {
	for _, path := range []string{"/healthz", "/readyz"} {
		t.Run(path, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			request := httptest.NewRequest(http.MethodGet, path, nil)
			routes().ServeHTTP(recorder, request)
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
			if body.Service != "learning-api" {
				t.Fatalf("service = %q, want learning-api", body.Service)
			}
		})
	}
}

func TestHealthRejectsMethod(t *testing.T) {
	recorder := httptest.NewRecorder()
	routes().ServeHTTP(recorder, httptest.NewRequest(http.MethodPost, "/healthz", nil))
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
	routes().ServeHTTP(recorder, request)
	if got := recorder.Header().Get("X-Request-ID"); got != "client.request-123" {
		t.Fatalf("request id = %q, want client.request-123", got)
	}
}

func TestUnknownRouteUsesStandardError(t *testing.T) {
	recorder := httptest.NewRecorder()
	routes().ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/missing", nil))
	if recorder.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusNotFound)
	}
	if got := recorder.Header().Get("Content-Type"); got != "application/json; charset=utf-8" {
		t.Fatalf("content type = %q, want JSON", got)
	}
}

func TestListCategories(t *testing.T) {
	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/api/v1/categories", nil)
	routes().ServeHTTP(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusOK)
	}
	if got := recorder.Header().Get("Content-Type"); got != "application/json; charset=utf-8" {
		t.Fatalf("content type = %q, want JSON", got)
	}
	if recorder.Header().Get("X-Request-ID") == "" {
		t.Fatal("expected generated request id")
	}
	var response categoryListResponse
	if err := json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	want := []category{
		{Code: "B", Name: "Samochód osobowy", Scope: "theory-and-practice"},
		{Code: "C", Name: "Samochód ciężarowy", Scope: "theory-and-practice"},
		{Code: "C+E", Name: "Zespół pojazdów", Scope: "practical-preparation"},
	}
	if len(response.Items) != len(want) {
		t.Fatalf("got %d categories, want %d", len(response.Items), len(want))
	}
	for i := range want {
		if response.Items[i] != want[i] {
			t.Errorf("category[%d] = %#v, want %#v", i, response.Items[i], want[i])
		}
	}
}

func TestListCategoriesRejectsOtherMethods(t *testing.T) {
	recorder := httptest.NewRecorder()
	routes().ServeHTTP(recorder, httptest.NewRequest(http.MethodPost, "/api/v1/categories", nil))
	if recorder.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusMethodNotAllowed)
	}
	if got := recorder.Header().Get("Allow"); got != http.MethodGet {
		t.Fatalf("Allow = %q, want %q", got, http.MethodGet)
	}
}
