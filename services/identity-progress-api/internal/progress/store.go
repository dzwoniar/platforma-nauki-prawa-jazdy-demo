// Package progress stores account learning history. It never overwrites existing events:
// importing the same events again is a no-op, which is what DEMO-04 requires.
package progress

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// MaxImportBatch bounds a single import so one request cannot hold a long transaction.
const MaxImportBatch = 500

var (
	ErrInvalidAccount = errors.New("invalid account id")
	ErrInvalidEvent   = errors.New("invalid progress event")
	ErrBatchTooLarge  = errors.New("import batch too large")

	uuidPattern   = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)
	activityTypes = map[string]bool{"answer": true, "did-not-understand": true, "explanation-check": true, "scenario-check": true}
	maxFutureSkew = 5 * time.Minute
)

type Event struct {
	EventID      string    `json:"eventId"`
	OccurredAt   time.Time `json:"occurredAt"`
	ActivityType string    `json:"activityType"`
	MaterialID   *string   `json:"materialId,omitempty"`
	Correct      *bool     `json:"correct,omitempty"`
}

type ImportResult struct {
	Received int `json:"received"`
	Imported int `json:"imported"`
	Skipped  int `json:"skipped"`
}

type Store struct {
	pool *pgxpool.Pool
	now  func() time.Time
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool, now: time.Now}
}

// Validate checks one event against the ProgressEvent contract before anything is written.
func Validate(event Event, now time.Time) error {
	if !uuidPattern.MatchString(event.EventID) {
		return fmt.Errorf("%w: eventId must be a UUID", ErrInvalidEvent)
	}
	if event.OccurredAt.IsZero() || event.OccurredAt.After(now.Add(maxFutureSkew)) {
		return fmt.Errorf("%w: occurredAt is missing or in the future", ErrInvalidEvent)
	}
	if !activityTypes[event.ActivityType] {
		return fmt.Errorf("%w: unknown activityType", ErrInvalidEvent)
	}
	if event.MaterialID != nil && (*event.MaterialID == "" || utf8.RuneCountInString(*event.MaterialID) > 200) {
		return fmt.Errorf("%w: materialId length", ErrInvalidEvent)
	}
	if event.ActivityType == "answer" && event.Correct == nil {
		return fmt.Errorf("%w: answer requires correct", ErrInvalidEvent)
	}
	// scenario-check (transfer check) carries correct too; it stays optional so older events replay.
	if event.ActivityType != "answer" && event.ActivityType != "scenario-check" && event.Correct != nil {
		return fmt.Errorf("%w: correct is only allowed for answer and scenario-check", ErrInvalidEvent)
	}
	return nil
}

func validAccount(accountID string) bool {
	length := utf8.RuneCountInString(accountID)
	return length >= 1 && length <= 128
}

// Import adds events the account does not have yet, all-or-nothing. Existing events win, so a
// retried or repeated import never changes or duplicates history.
func (store *Store) Import(ctx context.Context, accountID string, events []Event) (ImportResult, error) {
	if !validAccount(accountID) {
		return ImportResult{}, ErrInvalidAccount
	}
	if len(events) > MaxImportBatch {
		return ImportResult{}, ErrBatchTooLarge
	}
	now := store.now()
	for _, event := range events {
		if err := Validate(event, now); err != nil {
			return ImportResult{}, err
		}
	}

	result := ImportResult{Received: len(events)}
	err := pgx.BeginFunc(ctx, store.pool, func(tx pgx.Tx) error {
		for _, event := range events {
			tag, err := tx.Exec(ctx, `INSERT INTO progress_events (account_id, event_id, occurred_at, activity_type, material_id, correct)
				VALUES ($1, $2, $3, $4, $5, $6)
				ON CONFLICT (account_id, event_id) DO NOTHING`,
				accountID, event.EventID, event.OccurredAt, event.ActivityType, event.MaterialID, event.Correct)
			if err != nil {
				return err
			}
			result.Imported += int(tag.RowsAffected())
		}
		return nil
	})
	if err != nil {
		return ImportResult{}, fmt.Errorf("import progress events: %w", err)
	}
	result.Skipped = result.Received - result.Imported
	return result, nil
}

// List returns the account's history in chronological order (DATA-01 view/export).
func (store *Store) List(ctx context.Context, accountID string) ([]Event, error) {
	if !validAccount(accountID) {
		return nil, ErrInvalidAccount
	}
	rows, err := store.pool.Query(ctx, `SELECT event_id::text, occurred_at, activity_type, material_id, correct
		FROM progress_events WHERE account_id = $1 ORDER BY occurred_at, event_id`, accountID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Event, error) {
		var event Event
		err := row.Scan(&event.EventID, &event.OccurredAt, &event.ActivityType, &event.MaterialID, &event.Correct)
		event.OccurredAt = event.OccurredAt.UTC()
		return event, err
	})
}

// DeleteAll removes the account's entire learning history (DATA-01 delete) and reports how much.
func (store *Store) DeleteAll(ctx context.Context, accountID string) (int64, error) {
	if !validAccount(accountID) {
		return 0, ErrInvalidAccount
	}
	tag, err := store.pool.Exec(ctx, "DELETE FROM progress_events WHERE account_id = $1", accountID)
	if err != nil {
		return 0, err
	}
	return tag.RowsAffected(), nil
}
