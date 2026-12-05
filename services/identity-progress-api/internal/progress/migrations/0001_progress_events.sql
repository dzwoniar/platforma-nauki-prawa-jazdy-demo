-- Learning history owned by Identity & Progress. account_id is the opaque subject issued by the
-- (not yet chosen) auth provider. The composite key makes demo imports idempotent per account.
CREATE TABLE progress_events (
    account_id    text        NOT NULL CHECK (char_length(account_id) BETWEEN 1 AND 128),
    event_id      uuid        NOT NULL,
    occurred_at   timestamptz NOT NULL,
    activity_type text        NOT NULL CHECK (activity_type IN ('answer', 'did-not-understand', 'explanation-check', 'scenario-check')),
    material_id   text        CHECK (material_id IS NULL OR char_length(material_id) BETWEEN 1 AND 200),
    correct       boolean,
    recorded_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, event_id),
    CHECK (activity_type <> 'answer' OR correct IS NOT NULL)
);

CREATE INDEX progress_events_account_occurred_idx ON progress_events (account_id, occurred_at);
