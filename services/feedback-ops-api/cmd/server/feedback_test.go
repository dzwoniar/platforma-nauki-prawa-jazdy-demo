package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
)

func TestSubmitFeedbackAcceptsAndReusesIdempotencyKey(t *testing.T) {
	handler := routesWithFeedbackReceiver(newFeedbackReceiver())
	body := []byte(`{"materialId":"material-1","signal":"unclear","comment":"Wyjaśnienie wymaga doprecyzowania."}`)
	first := submitFeedbackRequest(handler, body, "feedback-key-0001")
	second := submitFeedbackRequest(handler, body, "feedback-key-0001")

	if first.Code != http.StatusAccepted || second.Code != http.StatusAccepted {
		t.Fatalf("statuses = %d, %d; want 202", first.Code, second.Code)
	}
	var firstReceipt, secondReceipt feedbackReceipt
	if err := json.Unmarshal(first.Body.Bytes(), &firstReceipt); err != nil {
		t.Fatalf("decode first receipt: %v", err)
	}
	if err := json.Unmarshal(second.Body.Bytes(), &secondReceipt); err != nil {
		t.Fatalf("decode second receipt: %v", err)
	}
	if firstReceipt.FeedbackID == "" || firstReceipt != secondReceipt || firstReceipt.Status != "received" {
		t.Fatalf("receipts = %#v and %#v, want matching received receipt", firstReceipt, secondReceipt)
	}
	if !regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`).MatchString(firstReceipt.FeedbackID) {
		t.Fatalf("feedbackId = %q, want UUIDv4", firstReceipt.FeedbackID)
	}
}

func TestSubmitFeedbackRejectsInvalidRequests(t *testing.T) {
	handler := routesWithFeedbackReceiver(newFeedbackReceiver())
	cases := []struct {
		name string
		body string
		key  string
	}{
		{name: "short key", body: `{"materialId":"material-1","signal":"helpful"}`, key: "short"},
		{name: "unknown signal", body: `{"materialId":"material-1","signal":"other"}`, key: "feedback-key-0002"},
		{name: "extra field", body: `{"materialId":"material-1","signal":"helpful","extra":true}`, key: "feedback-key-0003"},
		{name: "multiple JSON objects", body: `{"materialId":"material-1","signal":"helpful"}{}`, key: "feedback-key-0004"},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			recorder := submitFeedbackRequest(handler, []byte(testCase.body), testCase.key)
			if recorder.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400; body=%s", recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestSubmitFeedbackRejectsUnsupportedMethod(t *testing.T) {
	recorder := httptest.NewRecorder()
	routesWithFeedbackReceiver(newFeedbackReceiver()).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/v1/feedback", nil))
	if recorder.Code != http.StatusMethodNotAllowed || recorder.Header().Get("Allow") != http.MethodPost {
		t.Fatalf("status/allow = %d/%q, want 405/POST", recorder.Code, recorder.Header().Get("Allow"))
	}
}

func TestSubmitFeedbackCapsCommentByRunes(t *testing.T) {
	tooLong := strings.Repeat("ą", maxFeedbackCommentLength+1)
	body, err := json.Marshal(feedbackRequest{MaterialID: "material-1", Signal: "helpful", Comment: tooLong})
	if err != nil {
		t.Fatalf("marshal feedback: %v", err)
	}
	recorder := submitFeedbackRequest(routesWithFeedbackReceiver(newFeedbackReceiver()), body, "feedback-key-0005")
	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", recorder.Code)
	}
}

func submitFeedbackRequest(handler http.Handler, body []byte, key string) *httptest.ResponseRecorder {
	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodPost, "/api/v1/feedback", bytes.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Idempotency-Key", key)
	handler.ServeHTTP(recorder, request)
	return recorder
}

func TestSubmitFeedbackRejectsReusedKeyWithDifferentPayload(t *testing.T) {
	handler := routesWithFeedbackReceiver(newFeedbackReceiver())
	first := submitFeedbackRequest(handler, []byte(`{"materialId":"material-1","signal":"helpful"}`), "feedback-key-0006")
	second := submitFeedbackRequest(handler, []byte(`{"materialId":"material-1","signal":"incorrect"}`), "feedback-key-0006")
	if first.Code != http.StatusAccepted || second.Code != http.StatusConflict {
		t.Fatalf("statuses = %d, %d; want 202, 409", first.Code, second.Code)
	}
}

func TestFeedbackStatusReturnsReceiptAndHidesUnknownIDs(t *testing.T) {
	handler := routesWithFeedbackReceiver(newFeedbackReceiver())
	submitted := submitFeedbackRequest(handler, []byte(`{"materialId":"material-1","signal":"helpful"}`), "feedback-key-0007")
	var receipt feedbackReceipt
	if err := json.Unmarshal(submitted.Body.Bytes(), &receipt); err != nil {
		t.Fatalf("decode receipt: %v", err)
	}

	found := httptest.NewRecorder()
	handler.ServeHTTP(found, httptest.NewRequest(http.MethodGet, "/api/v1/feedback/"+receipt.FeedbackID, nil))
	var status feedbackReceipt
	if err := json.Unmarshal(found.Body.Bytes(), &status); err != nil || found.Code != http.StatusOK || status != receipt {
		t.Fatalf("status lookup = %d %s, want 200 with %#v", found.Code, found.Body.String(), receipt)
	}

	missing := httptest.NewRecorder()
	handler.ServeHTTP(missing, httptest.NewRequest(http.MethodGet, "/api/v1/feedback/00000000-0000-4000-8000-000000000000", nil))
	if missing.Code != http.StatusNotFound {
		t.Fatalf("unknown status = %d, want 404", missing.Code)
	}

	wrongMethod := httptest.NewRecorder()
	handler.ServeHTTP(wrongMethod, httptest.NewRequest(http.MethodDelete, "/api/v1/feedback/"+receipt.FeedbackID, nil))
	if wrongMethod.Code != http.StatusMethodNotAllowed || wrongMethod.Header().Get("Allow") != http.MethodGet {
		t.Fatalf("delete status/allow = %d/%q, want 405/GET", wrongMethod.Code, wrongMethod.Header().Get("Allow"))
	}
}

func TestFeedbackReceiverEvictsOldestReceipt(t *testing.T) {
	handler := routesWithFeedbackReceiver(newFeedbackReceiverWithCapacity(2))
	body := []byte(`{"materialId":"material-1","signal":"helpful"}`)
	var firstReceipt feedbackReceipt
	_ = json.Unmarshal(submitFeedbackRequest(handler, body, "feedback-key-0008").Body.Bytes(), &firstReceipt)
	submitFeedbackRequest(handler, body, "feedback-key-0009")
	submitFeedbackRequest(handler, body, "feedback-key-0010")

	lookup := httptest.NewRecorder()
	handler.ServeHTTP(lookup, httptest.NewRequest(http.MethodGet, "/api/v1/feedback/"+firstReceipt.FeedbackID, nil))
	if lookup.Code != http.StatusNotFound {
		t.Fatalf("evicted receipt status = %d, want 404", lookup.Code)
	}
}
