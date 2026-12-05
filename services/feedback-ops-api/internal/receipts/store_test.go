package receipts

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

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
	if applied, err := Migrate(ctx, pool); err != nil || len(applied) != 0 {
		t.Fatalf("second migrate applied %v, err %v; want no-op", applied, err)
	}
	return NewStore(pool)
}

func uuid(t *testing.T) string {
	t.Helper()
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		t.Fatal(err)
	}
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	h := hex.EncodeToString(b)
	return h[0:8] + "-" + h[8:12] + "-" + h[12:16] + "-" + h[16:20] + "-" + h[20:32]
}

func TestClaimKeepsFirstReceiptPerKey(t *testing.T) {
	store := testStore(t)
	ctx := context.Background()
	key := "key-" + uuid(t)
	first := Receipt{FeedbackID: uuid(t), Status: "received", Fingerprint: sha256.Sum256([]byte("a"))}
	got, err := store.Claim(ctx, key, first, Submission{MaterialID: "m-1", Signal: "helpful"})
	if err != nil || got != first {
		t.Fatalf("first claim = %+v, %v; want %+v", got, err, first)
	}
	second := Receipt{FeedbackID: uuid(t), Status: "received", Fingerprint: sha256.Sum256([]byte("b"))}
	got, err = store.Claim(ctx, key, second, Submission{MaterialID: "m-1", Signal: "unclear"})
	if err != nil || got != first {
		t.Fatalf("second claim = %+v, %v; want the first receipt", got, err)
	}
	byID, found, err := store.ByID(ctx, first.FeedbackID)
	if err != nil || !found || byID.FeedbackID != first.FeedbackID || byID.Status != "received" {
		t.Fatalf("ByID = %+v, %v, %v", byID, found, err)
	}
	if _, found, err := store.ByID(ctx, second.FeedbackID); err != nil || found {
		t.Fatalf("losing candidate must not be stored: found=%v err=%v", found, err)
	}
	if _, found, err := store.ByID(ctx, "not-a-uuid"); err != nil || found {
		t.Fatalf("malformed id: found=%v err=%v", found, err)
	}
}

func TestPruneDropsOnlyExpiredReceipts(t *testing.T) {
	store := testStore(t)
	ctx := context.Background()
	fresh := Receipt{FeedbackID: uuid(t), Status: "received", Fingerprint: sha256.Sum256([]byte("fresh"))}
	if _, err := store.Claim(ctx, "key-"+uuid(t), fresh, Submission{MaterialID: "m-2", Signal: "incorrect"}); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Prune(ctx, time.Now().Add(Retention+time.Hour)); err != nil {
		t.Fatal(err)
	}
	if _, found, _ := store.ByID(ctx, fresh.FeedbackID); found {
		t.Fatal("receipt older than retention should be pruned")
	}
	kept := Receipt{FeedbackID: uuid(t), Status: "received", Fingerprint: sha256.Sum256([]byte("kept"))}
	if _, err := store.Claim(ctx, "key-"+uuid(t), kept, Submission{MaterialID: "m-2", Signal: "helpful"}); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Prune(ctx, time.Now()); err != nil {
		t.Fatal(err)
	}
	if _, found, _ := store.ByID(ctx, kept.FeedbackID); !found {
		t.Fatal("receipt within retention must be kept")
	}
}
