package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/dzwoniar/platforma-nauki-prawa-jazdy/services/identity-progress-api/internal/progress"
)

type progressStore interface {
	Import(ctx context.Context, accountID string, events []progress.Event) (progress.ImportResult, error)
	List(ctx context.Context, accountID string) ([]progress.Event, error)
	DeleteAll(ctx context.Context, accountID string) (int64, error)
}

// maxImportBody fits MaxImportBatch events with generous headroom per event.
const maxImportBody = 512 << 10

type progressHandlers struct {
	store    progressStore
	verifier tokenVerifier
}

// authorize resolves the caller's account. The account always comes from the verified token,
// never from the request, so one user can never read or change another user's history.
func (h progressHandlers) authorize(w http.ResponseWriter, r *http.Request) (string, bool) {
	if h.store == nil || h.verifier == nil {
		writeError(w, http.StatusServiceUnavailable, "PROGRESS_UNAVAILABLE", "Account progress is not configured")
		return "", false
	}
	token, ok := bearerToken(r)
	if !ok {
		w.Header().Set("WWW-Authenticate", `Bearer`)
		writeError(w, http.StatusUnauthorized, "UNAUTHENTICATED", "Sign in to use account progress")
		return "", false
	}
	accountID, err := h.verifier.Verify(r.Context(), token)
	if err != nil {
		w.Header().Set("WWW-Authenticate", `Bearer error="invalid_token"`)
		writeError(w, http.StatusUnauthorized, "UNAUTHENTICATED", "Sign in to use account progress")
		return "", false
	}
	return accountID, true
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

// importEvents implements DEMO-04: an explicit, idempotent import that never overwrites history.
func (h progressHandlers) importEvents(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Method not allowed")
		return
	}
	accountID, ok := h.authorize(w, r)
	if !ok {
		return
	}
	// Event IDs make the import idempotent on their own; the key is still required by the
	// contract so clients retry with the same request rather than building a new one.
	if key := strings.TrimSpace(r.Header.Get("Idempotency-Key")); len(key) < 16 || len(key) > 128 {
		writeError(w, http.StatusBadRequest, "INVALID_IDEMPOTENCY_KEY", "Idempotency-Key must be 16-128 characters")
		return
	}
	var body struct {
		Events []progress.Event `json:"events"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxImportBody))
	if err := decoder.Decode(&body); err != nil || body.Events == nil {
		writeError(w, http.StatusBadRequest, "INVALID_IMPORT", "Body must be a JSON object with an events array")
		return
	}
	result, err := h.store.Import(r.Context(), accountID, body.Events)
	switch {
	case errors.Is(err, progress.ErrInvalidEvent), errors.Is(err, progress.ErrBatchTooLarge):
		writeError(w, http.StatusBadRequest, "INVALID_IMPORT", err.Error())
	case errors.Is(err, progress.ErrInvalidAccount):
		writeError(w, http.StatusUnauthorized, "UNAUTHENTICATED", "Sign in to use account progress")
	case err != nil:
		logger.Error("progress import failed", "request_id", w.Header().Get("X-Request-ID"), "error", err.Error())
		writeError(w, http.StatusServiceUnavailable, "PROGRESS_UNAVAILABLE", "Progress could not be saved; try again")
	default:
		writeJSON(w, http.StatusOK, result)
	}
}

// events implements DATA-01 for account history: GET exports it, DELETE erases all of it.
func (h progressHandlers) events(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodDelete {
		w.Header().Set("Allow", "GET, DELETE")
		writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Method not allowed")
		return
	}
	accountID, ok := h.authorize(w, r)
	if !ok {
		return
	}
	if r.Method == http.MethodGet {
		events, err := h.store.List(r.Context(), accountID)
		if err != nil {
			logger.Error("progress export failed", "request_id", w.Header().Get("X-Request-ID"), "error", err.Error())
			writeError(w, http.StatusServiceUnavailable, "PROGRESS_UNAVAILABLE", "Progress could not be loaded; try again")
			return
		}
		if events == nil {
			events = []progress.Event{}
		}
		w.Header().Set("Content-Disposition", `attachment; filename="historia-nauki.json"`)
		writeJSON(w, http.StatusOK, map[string]any{"version": 1, "events": events})
		return
	}
	deleted, err := h.store.DeleteAll(r.Context(), accountID)
	if err != nil {
		logger.Error("progress delete failed", "request_id", w.Header().Get("X-Request-ID"), "error", err.Error())
		writeError(w, http.StatusServiceUnavailable, "PROGRESS_UNAVAILABLE", "Progress could not be deleted; try again")
		return
	}
	writeJSON(w, http.StatusOK, map[string]int64{"deleted": deleted})
}
