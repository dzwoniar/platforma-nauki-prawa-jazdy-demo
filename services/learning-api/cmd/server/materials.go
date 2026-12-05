package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

type materialSource struct {
	Label     string `json:"label"`
	Version   string `json:"version"`
	URL       string `json:"url"`
	CheckedAt string `json:"checkedAt"`
}

type materialRightsReview struct {
	Status    string `json:"status"`
	Basis     string `json:"basis"`
	Reviewer  string `json:"reviewer"`
	CheckedAt string `json:"checkedAt"`
}

type materialPackage struct {
	ID              string                `json:"id"`
	Category        string                `json:"category"`
	LearningMode    string                `json:"learningMode"`
	TopicID         string                `json:"topicId"`
	Status          string                `json:"status"`
	ReviewStatus    string                `json:"reviewStatus"`
	Source          *materialSource       `json:"source"`
	Title           string                `json:"title"`
	Illustration    string                `json:"illustration"`
	OfficialContent string                `json:"officialContent"`
	OfficialAnswer  string                `json:"officialAnswer"`
	Explanation     string                `json:"explanation"`
	TransferCheck   *transferCheck        `json:"transferCheck"`
	Reviewer        string                `json:"reviewer"`
	ReviewedAt      string                `json:"reviewedAt"`
	RightsReview    *materialRightsReview `json:"rightsReview"`
}

type materialItem struct {
	ID              string         `json:"id"`
	Category        string         `json:"category"`
	LearningMode    string         `json:"learningMode"`
	TopicID         string         `json:"topicId"`
	Source          materialSource `json:"source"`
	Title           string         `json:"title,omitempty"`
	Illustration    string         `json:"illustration,omitempty"`
	OfficialContent string         `json:"officialContent"`
	OfficialAnswer  string         `json:"officialAnswer"`
	Explanation     string         `json:"explanation"`
	TransferCheck   *transferCheck `json:"transferCheck,omitempty"`
}

// transferCheck asks the learner to apply the rule in a new situation; exactly one option is correct.
type transferCheck struct {
	Scenario string                `json:"scenario"`
	Question string                `json:"question"`
	Options  []transferCheckOption `json:"options"`
}

type transferCheckOption struct {
	ID       string `json:"id"`
	Text     string `json:"text"`
	Correct  bool   `json:"correct"`
	Feedback string `json:"feedback"`
}

func (check *transferCheck) validate() error {
	if check == nil {
		return nil
	}
	if strings.TrimSpace(check.Scenario) == "" || strings.TrimSpace(check.Question) == "" {
		return errors.New("transfer check needs a scenario and a question")
	}
	if len(check.Options) < 2 || len(check.Options) > 4 {
		return errors.New("transfer check needs 2 to 4 options")
	}
	correct := 0
	seen := make(map[string]struct{}, len(check.Options))
	for _, option := range check.Options {
		if strings.TrimSpace(option.ID) == "" || strings.TrimSpace(option.Text) == "" || strings.TrimSpace(option.Feedback) == "" {
			return errors.New("transfer check options need id, text, and feedback")
		}
		if _, exists := seen[option.ID]; exists {
			return errors.New("transfer check option ids must be unique")
		}
		seen[option.ID] = struct{}{}
		if option.Correct {
			correct++
		}
	}
	if correct != 1 {
		return errors.New("transfer check needs exactly one correct option")
	}
	return nil
}

type materialListResponse struct {
	Items []materialItem `json:"items"`
}

func contentPackagesDirectory() string {
	if directory := strings.TrimSpace(os.Getenv("CONTENT_PACKAGES_DIR")); directory != "" {
		return directory
	}
	return filepath.Join("content", "packages")
}

func materialsHandler(directory string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", http.MethodGet)
			writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Method not allowed")
			return
		}

		query := r.URL.Query()["category"]
		if len(query) > 1 || (len(query) == 1 && !isCategory(query[0])) {
			writeError(w, http.StatusBadRequest, "INVALID_CATEGORY", "Unsupported category")
			return
		}
		categoryFilter := ""
		if len(query) == 1 {
			categoryFilter = query[0]
		}

		items, err := listPublishedMaterials(directory, categoryFilter)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "CONTENT_CATALOG_UNAVAILABLE", "Content catalog unavailable")
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		_ = json.NewEncoder(w).Encode(materialListResponse{Items: items})
	}
}

func listPublishedMaterials(directory, categoryFilter string) ([]materialItem, error) {
	items := make([]materialItem, 0)
	seenIDs := make(map[string]struct{})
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
			return fmt.Errorf("decode %s: %w", path, err)
		}
		if content.Status != "published" {
			return nil
		}
		if err := content.validateForPublication(); err != nil {
			return fmt.Errorf("invalid published package %s: %w", path, err)
		}
		if _, exists := seenIDs[content.ID]; exists {
			return fmt.Errorf("duplicate published material id %q", content.ID)
		}
		seenIDs[content.ID] = struct{}{}
		if categoryFilter != "" && content.Category != categoryFilter {
			return nil
		}
		items = append(items, materialItem{
			ID: content.ID, Category: content.Category, LearningMode: content.LearningMode,
			TopicID: content.TopicID, Source: *content.Source, Title: content.Title, Illustration: content.Illustration, OfficialContent: content.OfficialContent,
			OfficialAnswer: content.OfficialAnswer, Explanation: content.Explanation, TransferCheck: content.TransferCheck,
		})
		return nil
	})
	if err != nil {
		return nil, err
	}
	sort.Slice(items, func(i, j int) bool { return items[i].ID < items[j].ID })
	return items, nil
}

func (content materialPackage) validateForPublication() error {
	if strings.TrimSpace(content.ID) == "" || strings.TrimSpace(content.TopicID) == "" {
		return errors.New("id and topicId are required")
	}
	if !isCategory(content.Category) {
		return errors.New("unsupported category")
	}
	if content.Category == "C+E" {
		if content.LearningMode != "practical-preparation" {
			return errors.New("C+E content must use practical-preparation mode")
		}
	} else if content.LearningMode != "theory" && content.LearningMode != "practice" {
		return errors.New("B/C content must use theory or practice mode")
	}
	if content.ReviewStatus != "verified" || strings.TrimSpace(content.Reviewer) == "" {
		return errors.New("verified content review is required")
	}
	if _, err := time.Parse("2006-01-02", content.ReviewedAt); err != nil {
		return errors.New("a valid reviewedAt date is required")
	}
	if strings.TrimSpace(content.OfficialContent) == "" || strings.TrimSpace(content.OfficialAnswer) == "" || strings.TrimSpace(content.Explanation) == "" {
		return errors.New("official content, answer, and explanation are required")
	}
	if content.Source == nil || strings.TrimSpace(content.Source.Label) == "" || strings.TrimSpace(content.Source.Version) == "" {
		return errors.New("source label and version are required")
	}
	parsedURL, err := url.ParseRequestURI(content.Source.URL)
	if err != nil || (parsedURL.Scheme != "https" && parsedURL.Scheme != "http") || parsedURL.Host == "" {
		return errors.New("source URL must be an absolute HTTP(S) URL")
	}
	if _, err := time.Parse("2006-01-02", content.Source.CheckedAt); err != nil {
		return errors.New("a valid source checkedAt date is required")
	}
	if content.RightsReview == nil || content.RightsReview.Status != "cleared" || strings.TrimSpace(content.RightsReview.Basis) == "" || strings.TrimSpace(content.RightsReview.Reviewer) == "" {
		return errors.New("documented rights review is required")
	}
	if _, err := time.Parse("2006-01-02", content.RightsReview.CheckedAt); err != nil {
		return errors.New("a valid rights review checkedAt date is required")
	}
	if utf8.RuneCountInString(content.Title) > 80 || !illustrationKey.MatchString(content.Illustration) {
		return errors.New("title must be at most 80 characters and illustration a lowercase key")
	}
	return content.TransferCheck.validate()
}

var illustrationKey = regexp.MustCompile(`^([a-z0-9-]{1,40})?$`)

func isCategory(value string) bool {
	return value == "B" || value == "C" || value == "C+E"
}
