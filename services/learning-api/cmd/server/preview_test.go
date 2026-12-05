package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

const testPreviewToken = "preview-token-for-tests-0123456789abcdef"

func writePackage(t *testing.T, directory, name, body string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(directory, name), []byte(body), 0o600); err != nil {
		t.Fatal(err)
	}
}

func TestReviewPreviewIsAbsentWithoutToken(t *testing.T) {
	recorder := httptest.NewRecorder()
	routesWithContentDirectory(t.TempDir()).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/v1/review/materials", nil))
	if recorder.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404 when preview is not configured", recorder.Code)
	}
	t.Setenv("CONTENT_PREVIEW_TOKEN", "too-short")
	if previewToken() != "" {
		t.Fatal("short token must not enable preview")
	}
}

func TestReviewPreviewRequiresTokenAndListsOnlyUnpublished(t *testing.T) {
	directory := t.TempDir()
	writePackage(t, directory, "draft.json", `{"id":"d-1","category":"B","learningMode":"theory","topicId":"t","status":"draft","reviewStatus":"unverified","officialContent":"x"}`)
	writePackage(t, directory, "review.json", `{"id":"r-1","category":"B","learningMode":"theory","topicId":"t","status":"review","reviewStatus":"unverified"}`)
	writePackage(t, directory, "withdrawn.json", `{"id":"w-1","category":"B","learningMode":"theory","topicId":"t","status":"withdrawn","reviewStatus":"rejected"}`)
	handler := routesWithOptions(directory, testPreviewToken)

	for name, header := range map[string]string{"missing": "", "wrong": "Bearer wrong", "no scheme": testPreviewToken} {
		request := httptest.NewRequest(http.MethodGet, "/api/v1/review/materials", nil)
		if header != "" {
			request.Header.Set("Authorization", header)
		}
		recorder := httptest.NewRecorder()
		handler.ServeHTTP(recorder, request)
		if recorder.Code != http.StatusUnauthorized {
			t.Errorf("%s token: status = %d, want 401", name, recorder.Code)
		}
	}

	request := httptest.NewRequest(http.MethodGet, "/api/v1/review/materials", nil)
	request.Header.Set("Authorization", "Bearer "+testPreviewToken)
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, request)
	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d, body %s", recorder.Code, recorder.Body.String())
	}
	var body struct {
		Items []previewItem `json:"items"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Items) != 2 || body.Items[0].ID != "d-1" || body.Items[0].Status != "draft" || body.Items[1].ID != "r-1" {
		t.Fatalf("items = %+v, want draft and review only", body.Items)
	}

	public := httptest.NewRecorder()
	handler.ServeHTTP(public, httptest.NewRequest(http.MethodGet, "/api/v1/materials", nil))
	if public.Body.String() != "{\"items\":[]}\n" {
		t.Fatalf("public catalogue leaked drafts: %s", public.Body.String())
	}
}
