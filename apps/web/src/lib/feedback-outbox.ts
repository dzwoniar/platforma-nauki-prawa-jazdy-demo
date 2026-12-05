// Feedback that could not be delivered (offline or API unavailable) waits in browser storage
// and is resent with the same Idempotency-Key, so a retry never creates a duplicate report.

export const FEEDBACK_OUTBOX_KEY = "platforma.demo.feedback-outbox.v1";
export const MAX_OUTBOX_ENTRIES = 50;
export const MAX_SEND_ATTEMPTS = 20;

export const feedbackSignals = ["helpful", "unclear", "incorrect"] as const;
export type FeedbackSignal = (typeof feedbackSignals)[number];

export type OutboxEntry = {
  idempotencyKey: string;
  materialId: string;
  signal: FeedbackSignal;
  comment?: string;
  queuedAt: string;
  attempts: number;
};

export type Outbox = { version: 1; entries: OutboxEntry[] };

export type SendResult =
  | { kind: "sent"; feedbackId: string }
  | { kind: "rejected" }
  | { kind: "retry" };

export function emptyOutbox(): Outbox {
  return { version: 1, entries: [] };
}

/** Unreadable storage is treated as empty: a broken queue must never block new feedback. */
export function parseOutbox(raw: string | null): Outbox {
  if (!raw) return emptyOutbox();
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.entries)) return emptyOutbox();
    return { version: 1, entries: value.entries.flatMap((entry) => (isEntry(entry) ? [entry] : [])) };
  } catch {
    return emptyOutbox();
  }
}

export function enqueue(outbox: Outbox, entry: OutboxEntry): Outbox {
  if (outbox.entries.some((existing) => existing.idempotencyKey === entry.idempotencyKey)) return outbox;
  return { version: 1, entries: [...outbox.entries, entry].slice(-MAX_OUTBOX_ENTRIES) };
}

export function removeEntry(outbox: Outbox, idempotencyKey: string): Outbox {
  return { version: 1, entries: outbox.entries.filter((entry) => entry.idempotencyKey !== idempotencyKey) };
}

export function recordFailedAttempt(outbox: Outbox, idempotencyKey: string): Outbox {
  return {
    version: 1,
    entries: outbox.entries
      .map((entry) => (entry.idempotencyKey === idempotencyKey ? { ...entry, attempts: entry.attempts + 1 } : entry))
      .filter((entry) => entry.attempts < MAX_SEND_ATTEMPTS),
  };
}

/**
 * Network errors, timeouts and 5xx/429 are worth retrying. Other 4xx responses mean the
 * report itself is invalid (or its key conflicts), so resending it would never succeed.
 */
export async function sendFeedback(entry: OutboxEntry, fetchImpl: typeof fetch = fetch): Promise<SendResult> {
  let response: Response;
  try {
    response = await fetchImpl("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": entry.idempotencyKey },
      body: JSON.stringify({ materialId: entry.materialId, signal: entry.signal, ...(entry.comment ? { comment: entry.comment } : {}) }),
    });
  } catch {
    return { kind: "retry" };
  }
  if (response.status === 429 || response.status >= 500) return { kind: "retry" };
  const body: unknown = await response.json().catch(() => null);
  if (response.ok && isRecord(body) && typeof body.feedbackId === "string" && body.status === "received") {
    return { kind: "sent", feedbackId: body.feedbackId };
  }
  return response.ok ? { kind: "retry" } : { kind: "rejected" };
}

function isEntry(value: unknown): value is OutboxEntry {
  if (!isRecord(value)) return false;
  return typeof value.idempotencyKey === "string" && value.idempotencyKey.length >= 16 && value.idempotencyKey.length <= 128
    && typeof value.materialId === "string" && value.materialId.trim() !== ""
    && feedbackSignals.some((signal) => signal === value.signal)
    && (value.comment === undefined || (typeof value.comment === "string" && [...value.comment].length <= 2000))
    && typeof value.queuedAt === "string" && !Number.isNaN(Date.parse(value.queuedAt))
    && typeof value.attempts === "number" && Number.isInteger(value.attempts) && value.attempts >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
