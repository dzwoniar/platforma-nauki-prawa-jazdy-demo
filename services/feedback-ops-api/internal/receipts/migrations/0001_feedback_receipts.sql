-- Feedback receipts: enough to keep idempotency and status lookups across restarts.
-- The free-text comment is deliberately NOT stored until retention and privacy are approved;
-- material_id and signal carry no personal data and allow per-material counts.
CREATE TABLE feedback_receipts (
    idempotency_key text        PRIMARY KEY CHECK (char_length(idempotency_key) BETWEEN 16 AND 128),
    feedback_id     uuid        NOT NULL UNIQUE,
    fingerprint     bytea       NOT NULL CHECK (octet_length(fingerprint) = 32),
    material_id     text        NOT NULL CHECK (char_length(material_id) BETWEEN 1 AND 200),
    signal          text        NOT NULL CHECK (signal IN ('helpful', 'unclear', 'incorrect')),
    status          text        NOT NULL DEFAULT 'received',
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX feedback_receipts_created_at ON feedback_receipts (created_at);
