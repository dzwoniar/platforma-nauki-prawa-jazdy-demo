package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"

	"github.com/dzwoniar/platforma-nauki-prawa-jazdy/services/feedback-ops-api/internal/receipts"
)

const (
	maxFeedbackCommentLength = 2000
	// maxRetainedReceipts bounds process memory when no database is configured.
	maxRetainedReceipts = 10000
)

type feedbackRequest struct {
	MaterialID string `json:"materialId"`
	Signal     string `json:"signal"`
	Comment    string `json:"comment"`
}

type feedbackReceipt struct {
	FeedbackID string `json:"feedbackId"`
	Status     string `json:"status"`
}

// receiptStore keeps one receipt per idempotency key. Claim returns whatever is stored for the key
// after trying to store candidate, so a retry gets the original receipt back.
type receiptStore interface {
	Claim(ctx context.Context, key string, candidate receipts.Receipt, submission receipts.Submission) (receipts.Receipt, error)
	ByID(ctx context.Context, feedbackID string) (receipts.Receipt, bool, error)
}

type feedbackReceiver struct {
	store receiptStore
}

func newFeedbackReceiver() *feedbackReceiver {
	return newFeedbackReceiverWithCapacity(maxRetainedReceipts)
}

func newFeedbackReceiverWithCapacity(capacity int) *feedbackReceiver {
	return &feedbackReceiver{store: newMemoryReceiptStore(capacity)}
}

// memoryReceiptStore is used without DATABASE_URL: receipts live only until the process restarts.
type memoryReceiptStore struct {
	mu       sync.Mutex
	capacity int
	byKey    map[string]receipts.Receipt
	byID     map[string]string
	order    []string
}

func newMemoryReceiptStore(capacity int) *memoryReceiptStore {
	return &memoryReceiptStore{capacity: capacity, byKey: make(map[string]receipts.Receipt), byID: make(map[string]string)}
}

func (store *memoryReceiptStore) Claim(_ context.Context, key string, candidate receipts.Receipt, _ receipts.Submission) (receipts.Receipt, error) {
	store.mu.Lock()
	defer store.mu.Unlock()
	if existing, exists := store.byKey[key]; exists {
		return existing, nil
	}
	if len(store.order) >= store.capacity {
		oldest := store.order[0]
		store.order = store.order[1:]
		delete(store.byID, store.byKey[oldest].FeedbackID)
		delete(store.byKey, oldest)
	}
	store.byKey[key] = candidate
	store.byID[candidate.FeedbackID] = key
	store.order = append(store.order, key)
	return candidate, nil
}

func (store *memoryReceiptStore) ByID(_ context.Context, feedbackID string) (receipts.Receipt, bool, error) {
	store.mu.Lock()
	defer store.mu.Unlock()
	key, exists := store.byID[feedbackID]
	if !exists {
		return receipts.Receipt{}, false, nil
	}
	return store.byKey[key], true, nil
}

func (receiver *feedbackReceiver) submit(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Method not allowed")
		return
	}

	idempotencyKey := strings.TrimSpace(r.Header.Get("Idempotency-Key"))
	if len(idempotencyKey) < 16 || len(idempotencyKey) > 128 {
		writeError(w, http.StatusBadRequest, "INVALID_IDEMPOTENCY_KEY", "Idempotency-Key must be between 16 and 128 characters")
		return
	}

	var feedback feedbackRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&feedback); err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_FEEDBACK", "Feedback body is invalid")
		return
	}
	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		writeError(w, http.StatusBadRequest, "INVALID_FEEDBACK", "Feedback body is invalid")
		return
	}
	if !validFeedback(feedback) {
		writeError(w, http.StatusBadRequest, "INVALID_FEEDBACK", "Feedback fields are invalid")
		return
	}

	id, err := feedbackID()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "FEEDBACK_UNAVAILABLE", "Feedback is temporarily unavailable")
		return
	}
	candidate := receipts.Receipt{FeedbackID: id, Status: "received", Fingerprint: feedbackFingerprint(feedback)}
	// The free-text comment is never stored: only the receipt, a payload fingerprint, the material
	// and the signal. Raw comments wait for an approved retention and privacy design.
	stored, err := receiver.store.Claim(r.Context(), idempotencyKey, candidate, receipts.Submission{MaterialID: feedback.MaterialID, Signal: feedback.Signal})
	if err != nil {
		logger.Error("feedback receipt not stored", "error", err.Error())
		writeError(w, http.StatusServiceUnavailable, "FEEDBACK_UNAVAILABLE", "Feedback is temporarily unavailable")
		return
	}
	if stored.Fingerprint != candidate.Fingerprint {
		writeError(w, http.StatusConflict, "IDEMPOTENCY_CONFLICT", "Idempotency-Key was already used for different feedback")
		return
	}
	writeFeedbackReceipt(w, feedbackReceipt{FeedbackID: stored.FeedbackID, Status: stored.Status})
}

func (receiver *feedbackReceiver) status(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		w.Header().Set("Allow", http.MethodGet)
		writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Method not allowed")
		return
	}
	id := r.PathValue("feedbackId")
	stored, exists, err := receiver.store.ByID(r.Context(), id)
	if err != nil {
		logger.Error("feedback receipt lookup failed", "error", err.Error())
		writeError(w, http.StatusServiceUnavailable, "FEEDBACK_UNAVAILABLE", "Feedback is temporarily unavailable")
		return
	}
	if !exists {
		writeError(w, http.StatusNotFound, "FEEDBACK_NOT_FOUND", "Feedback receipt was not found or has expired")
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(feedbackReceipt{FeedbackID: stored.FeedbackID, Status: stored.Status})
}

func feedbackFingerprint(feedback feedbackRequest) [sha256.Size]byte {
	encoded, _ := json.Marshal(feedback)
	return sha256.Sum256(encoded)
}

func validFeedback(feedback feedbackRequest) bool {
	return strings.TrimSpace(feedback.MaterialID) != "" &&
		(feedback.Signal == "helpful" || feedback.Signal == "unclear" || feedback.Signal == "incorrect") &&
		len([]rune(feedback.Comment)) <= maxFeedbackCommentLength
}

func feedbackID() (string, error) {
	bytes := make([]byte, 16)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	bytes[6] = (bytes[6] & 0x0f) | 0x40
	bytes[8] = (bytes[8] & 0x3f) | 0x80
	return fmt.Sprintf("%08x-%04x-%04x-%04x-%012x", bytes[0:4], bytes[4:6], bytes[6:8], bytes[8:10], bytes[10:16]), nil
}

func writeFeedbackReceipt(w http.ResponseWriter, receipt feedbackReceipt) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusAccepted)
	_ = json.NewEncoder(w).Encode(receipt)
}
