package progress

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func ptr[T any](value T) *T { return &value }

func TestValidateRejectsContractViolations(t *testing.T) {
	now := time.Date(2026, 12, 2, 12, 0, 0, 0, time.UTC)
	valid := Event{EventID: "11111111-1111-4111-8111-111111111111", OccurredAt: now.Add(-time.Hour), ActivityType: "answer", MaterialID: ptr("m-1"), Correct: ptr(true)}
	if err := Validate(valid, now); err != nil {
		t.Fatalf("valid event rejected: %v", err)
	}
	for _, scenario := range []Event{
		{EventID: valid.EventID, OccurredAt: valid.OccurredAt, ActivityType: "scenario-check", MaterialID: ptr("m-1"), Correct: ptr(false)},
		{EventID: valid.EventID, OccurredAt: valid.OccurredAt, ActivityType: "scenario-check", MaterialID: ptr("m-1")},
	} {
		if err := Validate(scenario, now); err != nil {
			t.Fatalf("scenario-check rejected: %v", err)
		}
	}
	cases := map[string]Event{
		"bad uuid":             {EventID: "nope", OccurredAt: valid.OccurredAt, ActivityType: "answer", Correct: ptr(true)},
		"future":               {EventID: valid.EventID, OccurredAt: now.Add(time.Hour), ActivityType: "answer", Correct: ptr(true)},
		"unknown activity":     {EventID: valid.EventID, OccurredAt: valid.OccurredAt, ActivityType: "click"},
		"answer without score": {EventID: valid.EventID, OccurredAt: valid.OccurredAt, ActivityType: "answer"},
		"score on non-answer":  {EventID: valid.EventID, OccurredAt: valid.OccurredAt, ActivityType: "did-not-understand", Correct: ptr(false)},
		"empty material":       {EventID: valid.EventID, OccurredAt: valid.OccurredAt, ActivityType: "did-not-understand", MaterialID: ptr("")},
	}
	for name, event := range cases {
		if err := Validate(event, now); !errors.Is(err, ErrInvalidEvent) {
			t.Errorf("%s: err = %v, want ErrInvalidEvent", name, err)
		}
	}
}

// Integration tests run against a real PostgreSQL when TEST_DATABASE_URL is set (CI provides one).
func testStore(t *testing.T) *Store {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set; skipping PostgreSQL integration test")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(pool.Close)
	if _, err := Migrate(ctx, pool); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	applied, err := Migrate(ctx, pool)
	if err != nil || len(applied) != 0 {
		t.Fatalf("second migrate applied %v, err %v; want no-op", applied, err)
	}
	return NewStore(pool)
}

func randomAccount(t *testing.T) string {
	buffer := make([]byte, 8)
	if _, err := rand.Read(buffer); err != nil {
		t.Fatal(err)
	}
	return "test-account-" + hex.EncodeToString(buffer)
}

func randomUUID(t *testing.T) string {
	buffer := make([]byte, 16)
	if _, err := rand.Read(buffer); err != nil {
		t.Fatal(err)
	}
	buffer[6] = (buffer[6] & 0x0f) | 0x40
	buffer[8] = (buffer[8] & 0x3f) | 0x80
	h := hex.EncodeToString(buffer)
	return h[0:8] + "-" + h[8:12] + "-" + h[12:16] + "-" + h[16:20] + "-" + h[20:32]
}

func TestImportIsIdempotentAndNeverOverwrites(t *testing.T) {
	store := testStore(t)
	ctx := context.Background()
	account := randomAccount(t)
	occurred := time.Now().UTC().Add(-time.Hour).Truncate(time.Microsecond)
	first := Event{EventID: randomUUID(t), OccurredAt: occurred, ActivityType: "answer", MaterialID: ptr("m-1"), Correct: ptr(false)}
	second := Event{EventID: randomUUID(t), OccurredAt: occurred.Add(time.Minute), ActivityType: "did-not-understand", MaterialID: ptr("m-1")}

	result, err := store.Import(ctx, account, []Event{first, second})
	if err != nil || result != (ImportResult{Received: 2, Imported: 2}) {
		t.Fatalf("first import = %+v, %v", result, err)
	}

	changed := first
	changed.Correct = ptr(true)
	result, err = store.Import(ctx, account, []Event{changed, second})
	if err != nil || result != (ImportResult{Received: 2, Imported: 0, Skipped: 2}) {
		t.Fatalf("repeated import = %+v, %v", result, err)
	}

	events, err := store.List(ctx, account)
	if err != nil || len(events) != 2 || *events[0].Correct != false {
		t.Fatalf("history = %+v, %v; want original 2 events unchanged", events, err)
	}

	otherAccount := randomAccount(t)
	if result, err := store.Import(ctx, otherAccount, []Event{first}); err != nil || result.Imported != 1 {
		t.Fatalf("same event id for another account = %+v, %v; want isolated import", result, err)
	}
}

func TestImportIsAllOrNothingAndDeleteRemovesHistory(t *testing.T) {
	store := testStore(t)
	ctx := context.Background()
	account := randomAccount(t)
	good := Event{EventID: randomUUID(t), OccurredAt: time.Now().Add(-time.Minute), ActivityType: "explanation-check"}
	bad := Event{EventID: "not-a-uuid", OccurredAt: time.Now(), ActivityType: "explanation-check"}
	if _, err := store.Import(ctx, account, []Event{good, bad}); !errors.Is(err, ErrInvalidEvent) {
		t.Fatalf("err = %v, want ErrInvalidEvent", err)
	}
	if events, _ := store.List(ctx, account); len(events) != 0 {
		t.Fatalf("partial import stored %d events", len(events))
	}
	if _, err := store.Import(ctx, account, []Event{good}); err != nil {
		t.Fatal(err)
	}
	deleted, err := store.DeleteAll(ctx, account)
	if err != nil || deleted != 1 {
		t.Fatalf("delete = %d, %v", deleted, err)
	}
	if events, _ := store.List(ctx, account); len(events) != 0 {
		t.Fatalf("history not deleted: %d events", len(events))
	}
	if _, err := store.Import(ctx, "", nil); !errors.Is(err, ErrInvalidAccount) {
		t.Fatalf("empty account err = %v", err)
	}
	if _, err := store.Import(ctx, account, make([]Event, MaxImportBatch+1)); !errors.Is(err, ErrBatchTooLarge) {
		t.Fatalf("oversized batch err = %v", err)
	}
}
