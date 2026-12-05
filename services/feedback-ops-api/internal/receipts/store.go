// Package receipts persists feedback receipts so idempotency and status survive restarts.
package receipts

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Retention keeps receipts long enough for client retries and status checks, then drops them.
const Retention = 90 * 24 * time.Hour

// Receipt is what the service keeps per idempotency key.
type Receipt struct {
	FeedbackID  string
	Status      string
	Fingerprint [32]byte
}

// Submission is the non-personal part of a feedback request that is stored.
type Submission struct {
	MaterialID string
	Signal     string
}

type Store struct {
	pool *pgxpool.Pool
}

func NewStore(pool *pgxpool.Pool) *Store { return &Store{pool: pool} }

// Claim stores candidate under key unless the key already exists, and returns whatever is stored
// for the key afterwards. Callers compare fingerprints to detect a reused key with other content.
func (store *Store) Claim(ctx context.Context, key string, candidate Receipt, submission Submission) (Receipt, error) {
	if _, err := store.pool.Exec(ctx, `INSERT INTO feedback_receipts
		(idempotency_key, feedback_id, fingerprint, material_id, signal, status)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (idempotency_key) DO NOTHING`,
		key, candidate.FeedbackID, candidate.Fingerprint[:], submission.MaterialID, submission.Signal, candidate.Status); err != nil {
		return Receipt{}, fmt.Errorf("insert receipt: %w", err)
	}
	var stored Receipt
	var fingerprint []byte
	if err := store.pool.QueryRow(ctx, `SELECT feedback_id::text, status, fingerprint FROM feedback_receipts WHERE idempotency_key = $1`, key).
		Scan(&stored.FeedbackID, &stored.Status, &fingerprint); err != nil {
		return Receipt{}, fmt.Errorf("read receipt: %w", err)
	}
	if len(fingerprint) != len(stored.Fingerprint) {
		return Receipt{}, errors.New("stored fingerprint has unexpected length")
	}
	copy(stored.Fingerprint[:], fingerprint)
	return stored, nil
}

// ByID returns the receipt with feedbackID, or found=false.
func (store *Store) ByID(ctx context.Context, feedbackID string) (receipt Receipt, found bool, err error) {
	err = store.pool.QueryRow(ctx, `SELECT feedback_id::text, status FROM feedback_receipts WHERE feedback_id::text = $1`, feedbackID).
		Scan(&receipt.FeedbackID, &receipt.Status)
	if errors.Is(err, pgx.ErrNoRows) {
		return Receipt{}, false, nil
	}
	if err != nil {
		return Receipt{}, false, fmt.Errorf("read receipt: %w", err)
	}
	return receipt, true, nil
}

// Prune deletes receipts older than Retention and reports how many were removed.
func (store *Store) Prune(ctx context.Context, now time.Time) (int64, error) {
	tag, err := store.pool.Exec(ctx, `DELETE FROM feedback_receipts WHERE created_at < $1`, now.Add(-Retention))
	if err != nil {
		return 0, fmt.Errorf("prune receipts: %w", err)
	}
	return tag.RowsAffected(), nil
}

// Ping reports whether the database is reachable.
func (store *Store) Ping(ctx context.Context) error { return store.pool.Ping(ctx) }
