// Local, browser-only learning history for the demo. Events follow the Identity & Progress
// ProgressEvent contract so a later, explicitly confirmed import can replay them idempotently.

export const PROGRESS_STORAGE_KEY = "platforma.demo.progress.v1";
export const MAX_PROGRESS_EVENTS = 500;

export const activityTypes = ["answer", "did-not-understand", "explanation-check", "scenario-check"] as const;
export type ActivityType = (typeof activityTypes)[number];

export type ProgressEvent = {
  eventId: string;
  occurredAt: string;
  activityType: ActivityType;
  materialId: string;
  correct?: boolean;
};

export type ProgressLog = {
  version: 1;
  events: ProgressEvent[];
};

export type MaterialProgress = {
  materialId: string;
  answers: number;
  correctAnswers: number;
  notUnderstood: number;
  checksPassed: number;
  needsReview: boolean;
  lastActivityAt: string;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function emptyProgressLog(): ProgressLog {
  return { version: 1, events: [] };
}

/** Returns null for unreadable or tampered storage so callers can offer a reset instead of guessing. */
export function parseProgressLog(raw: string | null): ProgressLog | null {
  if (!raw) return emptyProgressLog();
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.events)) return null;
    const events: ProgressEvent[] = [];
    for (const item of value.events) {
      const event = parseProgressEvent(item);
      if (!event) return null;
      events.push(event);
    }
    return { version: 1, events };
  } catch {
    return null;
  }
}

export function parseProgressEvent(value: unknown): ProgressEvent | null {
  if (!isRecord(value)) return null;
  const { eventId, occurredAt, activityType, materialId, correct } = value;
  if (typeof eventId !== "string" || !uuidPattern.test(eventId)) return null;
  if (typeof occurredAt !== "string" || Number.isNaN(Date.parse(occurredAt))) return null;
  if (!activityTypes.some((type) => type === activityType)) return null;
  if (typeof materialId !== "string" || materialId.trim() === "" || materialId.length > 200) return null;
  if (correct !== undefined && typeof correct !== "boolean") return null;
  if (activityType === "answer" && correct === undefined) return null;
  if (correct !== undefined && activityType !== "answer" && activityType !== "scenario-check") return null;
  return {
    eventId,
    occurredAt,
    activityType: activityType as ActivityType,
    materialId,
    ...(correct === undefined ? {} : { correct }),
  };
}

/** Adds an event once (by eventId), keeps chronological order and bounds browser storage. */
export function appendProgressEvent(log: ProgressLog, event: ProgressEvent): ProgressLog {
  if (log.events.some((existing) => existing.eventId === event.eventId)) return log;
  const events = [...log.events, event].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
  return { version: 1, events: events.slice(-MAX_PROGRESS_EVENTS) };
}

/**
 * NFR-05: one view of history from this browser and the account. Events are immutable and keyed
 * by eventId, so the union never double counts an event that exists in both places.
 */
export function mergeProgressLogs(local: ProgressLog, account: readonly ProgressEvent[]): ProgressLog {
  const byId = new Map<string, ProgressEvent>();
  for (const event of [...account, ...local.events]) if (!byId.has(event.eventId)) byId.set(event.eventId, event);
  const events = [...byId.values()].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt) || a.eventId.localeCompare(b.eventId));
  return { version: 1, events };
}

/** Reads the account export ({version, events}); events without a material are not shown in the demo. */
export function parseAccountEvents(value: unknown): ProgressEvent[] | null {
  if (!isRecord(value) || !Array.isArray(value.events)) return null;
  return value.events.flatMap((item) => {
    const event = parseProgressEvent(item);
    return event ? [event] : [];
  });
}

export function createProgressEvent(
  activityType: ActivityType,
  materialId: string,
  options: { correct?: boolean; now?: Date; eventId?: string } = {},
): ProgressEvent {
  const event = {
    eventId: options.eventId ?? randomUuid(),
    occurredAt: (options.now ?? new Date()).toISOString(),
    activityType,
    materialId,
    ...(options.correct === undefined ? {} : { correct: options.correct }),
  };
  const parsed = parseProgressEvent(event);
  if (!parsed) throw new Error("Invalid progress event");
  return parsed;
}

/**
 * A material needs review when its most recent signal was an incorrect answer, a failed
 * "sprawdź się w nowej sytuacji" or "nadal nie rozumiem". A later correct one clears it.
 */
export function summarizeProgress(log: ProgressLog): MaterialProgress[] {
  const byMaterial = new Map<string, MaterialProgress>();
  for (const event of log.events) {
    const current = byMaterial.get(event.materialId) ?? {
      materialId: event.materialId,
      answers: 0,
      correctAnswers: 0,
      notUnderstood: 0,
      checksPassed: 0,
      needsReview: false,
      lastActivityAt: event.occurredAt,
    };
    current.lastActivityAt = event.occurredAt;
    if (event.activityType === "answer") {
      current.answers += 1;
      if (event.correct) current.correctAnswers += 1;
      current.needsReview = !event.correct;
    } else if (event.activityType === "scenario-check" && event.correct !== undefined) {
      if (event.correct) current.checksPassed += 1;
      current.needsReview = !event.correct;
    } else if (event.activityType === "did-not-understand") {
      current.notUnderstood += 1;
      current.needsReview = true;
    }
    byMaterial.set(event.materialId, current);
  }
  return [...byMaterial.values()];
}

/**
 * Review session: materials whose latest signal says "repeat", oldest activity first so the
 * longest-waiting rule comes back first. Materials without progress are not included.
 */
export function reviewQueue(materialIds: readonly string[], progress: readonly MaterialProgress[]): string[] {
  const known = new Set(materialIds);
  return progress
    .filter((item) => item.needsReview && known.has(item.materialId))
    .sort((a, b) => Date.parse(a.lastActivityAt) - Date.parse(b.lastActivityAt) || a.materialId.localeCompare(b.materialId))
    .map((item) => item.materialId);
}

export function buildLocalDataExport(settingsRaw: string | null, log: ProgressLog, now = new Date()) {
  let settings: unknown = null;
  try {
    settings = settingsRaw ? JSON.parse(settingsRaw) : null;
  } catch {
    settings = null;
  }
  return {
    exportedAt: now.toISOString(),
    scope: "Dane demo zapisane wyłącznie w tej przeglądarce",
    settings,
    progress: log,
  };
}

function randomUuid(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
