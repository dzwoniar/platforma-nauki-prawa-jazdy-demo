package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// minPreviewTokenLength keeps the reviewer preview off unless a strong shared secret is configured.
const minPreviewTokenLength = 32

// previewItem is a not-yet-published material shown only to content reviewers, with its status so
// the UI can label it as an unverified draft.
type previewItem struct {
	ID              string          `json:"id"`
	Category        string          `json:"category"`
	LearningMode    string          `json:"learningMode"`
	TopicID         string          `json:"topicId"`
	Status          string          `json:"status"`
	ReviewStatus    string          `json:"reviewStatus"`
	Source          *materialSource `json:"source"`
	Title           string          `json:"title,omitempty"`
	OfficialContent string          `json:"officialContent"`
	OfficialAnswer  string          `json:"officialAnswer"`
	Explanation     string          `json:"explanation"`
	TransferCheck   *transferCheck  `json:"transferCheck,omitempty"`
}

func previewToken() string {
	token := strings.TrimSpace(os.Getenv("CONTENT_PREVIEW_TOKEN"))
	if len(token) < minPreviewTokenLength {
		return ""
	}
	return token
}

// previewHandler serves draft and in-review materials to the web app's reviewer page. It exists
// only when CONTENT_PREVIEW_TOKEN is set and requires that token as a bearer credential.
func previewHandler(directory, token string) http.HandlerFunc {
	expected := sha256.Sum256([]byte(token))
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", http.MethodGet)
			writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Method not allowed")
			return
		}
		provided := sha256.Sum256([]byte(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")))
		if !strings.HasPrefix(r.Header.Get("Authorization"), "Bearer ") || subtle.ConstantTimeCompare(provided[:], expected[:]) != 1 {
			writeError(w, http.StatusUnauthorized, "UNAUTHENTICATED", "Preview token required")
			return
		}
		items, err := listUnpublishedMaterials(directory)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "CONTENT_CATALOG_UNAVAILABLE", "Content catalog unavailable")
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		_ = json.NewEncoder(w).Encode(struct {
			Items []previewItem `json:"items"`
		}{items})
	}
}

func listUnpublishedMaterials(directory string) ([]previewItem, error) {
	items := make([]previewItem, 0)
	err := filepath.WalkDir(directory, func(path string, entry os.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if entry.IsDir() || !strings.EqualFold(filepath.Ext(entry.Name()), ".json") {
			return nil
		}
		data, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		var content materialPackage
		if err := json.Unmarshal(data, &content); err != nil {
			return err
		}
		if content.Status != "draft" && content.Status != "review" {
			return nil
		}
		items = append(items, previewItem{
			ID: content.ID, Category: content.Category, LearningMode: content.LearningMode, TopicID: content.TopicID,
			Status: content.Status, ReviewStatus: content.ReviewStatus, Source: content.Source, Title: content.Title,
			OfficialContent: content.OfficialContent, OfficialAnswer: content.OfficialAnswer, Explanation: content.Explanation,
			TransferCheck: content.TransferCheck,
		})
		return nil
	})
	if err != nil {
		return nil, err
	}
	sort.Slice(items, func(i, j int) bool { return items[i].ID < items[j].ID })
	return items, nil
}
