package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestListPublishedMaterials(t *testing.T) {
	directory := t.TempDir()
	writeMaterialPackage(t, directory, "b.json", publishedMaterial("b-one", "B", "theory"))
	draft := publishedMaterial("c-draft", "C", "practice")
	draft.Status = "draft"
	writeMaterialPackage(t, directory, "c-draft.json", draft)
	writeMaterialPackage(t, directory, "ce.json", publishedMaterial("ce-one", "C+E", "practical-preparation"))

	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/api/v1/materials?category=C%2BE", nil)
	routesWithContentDirectory(directory).ServeHTTP(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d; body=%s", recorder.Code, http.StatusOK, recorder.Body.String())
	}
	var response materialListResponse
	if err := json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if len(response.Items) != 1 || response.Items[0].ID != "ce-one" {
		t.Fatalf("items = %#v, want only the published C+E material", response.Items)
	}
	if response.Items[0].LearningMode != "practical-preparation" {
		t.Fatalf("C+E learning mode = %q, want practical-preparation", response.Items[0].LearningMode)
	}
	if strings.Contains(recorder.Body.String(), "rightsReview") || strings.Contains(recorder.Body.String(), "reviewer") {
		t.Fatalf("internal review metadata leaked in response: %s", recorder.Body.String())
	}
}

func TestListPublishedMaterialsRejectsInvalidCategory(t *testing.T) {
	recorder := httptest.NewRecorder()
	routesWithContentDirectory(t.TempDir()).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/v1/materials?category=D", nil))
	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusBadRequest)
	}
}

func TestListPublishedMaterialsReturnsEmptyArray(t *testing.T) {
	recorder := httptest.NewRecorder()
	routesWithContentDirectory(t.TempDir()).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/v1/materials?category=B", nil))
	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusOK)
	}
	if got := strings.TrimSpace(recorder.Body.String()); got != `{"items":[]}` {
		t.Fatalf("body = %q, want empty materials array", got)
	}
}

func TestListPublishedMaterialsRejectsMethod(t *testing.T) {
	recorder := httptest.NewRecorder()
	routesWithContentDirectory(t.TempDir()).ServeHTTP(recorder, httptest.NewRequest(http.MethodPost, "/api/v1/materials", nil))
	if recorder.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusMethodNotAllowed)
	}
}

func TestListPublishedMaterialsFailsClosedOnInvalidPublishedPackage(t *testing.T) {
	directory := t.TempDir()
	invalid := publishedMaterial("invalid", "C+E", "theory")
	writeMaterialPackage(t, directory, "invalid.json", invalid)

	recorder := httptest.NewRecorder()
	routesWithContentDirectory(directory).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/v1/materials", nil))
	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusInternalServerError)
	}
	if strings.Contains(recorder.Body.String(), "invalid published package") {
		t.Fatalf("internal validation details leaked: %s", recorder.Body.String())
	}
}

func TestListPublishedMaterialsRejectsDuplicatePublishedIDs(t *testing.T) {
	directory := t.TempDir()
	writeMaterialPackage(t, directory, "one.json", publishedMaterial("same-id", "B", "theory"))
	writeMaterialPackage(t, directory, "two.json", publishedMaterial("same-id", "C", "practice"))
	if _, err := listPublishedMaterials(directory, ""); err == nil {
		t.Fatal("expected duplicate published IDs to fail closed")
	}
}

func publishedMaterial(id, category, learningMode string) materialPackage {
	return materialPackage{
		ID: id, Category: category, LearningMode: learningMode, TopicID: "test-topic",
		Status: "published", ReviewStatus: "verified",
		Source:          &materialSource{Label: "Test-only placeholder", Version: "test", URL: "https://example.invalid/material", CheckedAt: "2026-01-01"},
		OfficialContent: "Test-only placeholder question", OfficialAnswer: "Test-only placeholder answer",
		Explanation: "Test-only placeholder explanation", Reviewer: "Test reviewer", ReviewedAt: "2026-01-01",
		RightsReview: &materialRightsReview{Status: "cleared", Basis: "Test-only placeholder", Reviewer: "Test reviewer", CheckedAt: "2026-01-01"},
	}
}

func writeMaterialPackage(t *testing.T, directory, name string, content materialPackage) {
	t.Helper()
	data, err := json.Marshal(content)
	if err != nil {
		t.Fatalf("marshal package: %v", err)
	}
	path := filepath.Join(directory, name)
	if err := os.WriteFile(path, data, 0o600); err != nil {
		t.Fatalf("write package: %v", err)
	}
}

func testTransferCheck() *transferCheck {
	return &transferCheck{
		Scenario: "Test-only scenario", Question: "Test-only question?",
		Options: []transferCheckOption{
			{ID: "a", Text: "Right", Correct: true, Feedback: "Because."},
			{ID: "b", Text: "Wrong", Correct: false, Feedback: "Because not."},
		},
	}
}

func TestListPublishedMaterialsServesTransferCheck(t *testing.T) {
	directory := t.TempDir()
	material := publishedMaterial("with-check", "B", "theory")
	material.TransferCheck = testTransferCheck()
	writeMaterialPackage(t, directory, "one.json", material)
	items, err := listPublishedMaterials(directory, "")
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if len(items) != 1 || items[0].TransferCheck == nil || len(items[0].TransferCheck.Options) != 2 {
		t.Fatalf("transfer check not served: %+v", items)
	}
}

func TestListPublishedMaterialsRejectsInvalidTransferCheck(t *testing.T) {
	cases := map[string]func(*transferCheck){
		"no correct":       func(c *transferCheck) { c.Options[0].Correct = false },
		"two correct":      func(c *transferCheck) { c.Options[1].Correct = true },
		"one option":       func(c *transferCheck) { c.Options = c.Options[:1] },
		"missing feedback": func(c *transferCheck) { c.Options[1].Feedback = " " },
		"duplicate id":     func(c *transferCheck) { c.Options[1].ID = "a" },
		"no question":      func(c *transferCheck) { c.Question = "" },
	}
	for name, mutate := range cases {
		t.Run(name, func(t *testing.T) {
			directory := t.TempDir()
			material := publishedMaterial("bad-check", "B", "theory")
			material.TransferCheck = testTransferCheck()
			mutate(material.TransferCheck)
			writeMaterialPackage(t, directory, "one.json", material)
			if _, err := listPublishedMaterials(directory, ""); err == nil {
				t.Fatal("expected invalid transfer check to fail closed")
			}
		})
	}
}

func TestListPublishedMaterialsServesTitleAndIllustration(t *testing.T) {
	directory := t.TempDir()
	material := publishedMaterial("with-meta", "B", "theory")
	material.Title = "Test-only title"
	material.Illustration = "test-scene"
	writeMaterialPackage(t, directory, "one.json", material)
	items, err := listPublishedMaterials(directory, "")
	if err != nil || len(items) != 1 || items[0].Title != "Test-only title" || items[0].Illustration != "test-scene" {
		t.Fatalf("title/illustration not served: %+v %v", items, err)
	}
	bad := publishedMaterial("bad-meta", "B", "theory")
	bad.Illustration = "Not A Key"
	writeMaterialPackage(t, directory, "two.json", bad)
	if _, err := listPublishedMaterials(directory, ""); err == nil {
		t.Fatal("expected invalid illustration key to fail closed")
	}
}
