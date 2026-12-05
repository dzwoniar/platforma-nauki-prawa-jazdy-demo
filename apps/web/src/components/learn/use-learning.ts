"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  DEMO_STORAGE_KEY,
  DEMO_STORAGE_UNAVAILABLE,
  getServerDemoStorageSnapshot,
  notifyDemoStorageChanged,
  subscribeToDemoStorage,
  type CategoryCode,
} from "@/lib/demo-state";
import {
  FEEDBACK_OUTBOX_KEY,
  enqueue,
  parseOutbox,
  recordFailedAttempt,
  removeEntry,
  sendFeedback as deliverFeedback,
  type FeedbackSignal,
  type Outbox,
  type OutboxEntry,
} from "@/lib/feedback-outbox";
import { STATIC_DEMO, materialsUrl } from "@/lib/static-demo";
import { parseMaterialCatalog, type PublishedMaterial } from "@/lib/material-catalog";
import {
  PROGRESS_STORAGE_KEY,
  appendProgressEvent,
  createProgressEvent,
  mergeProgressLogs,
  parseProgressLog,
  summarizeProgress,
  type ActivityType,
  type MaterialProgress,
  type ProgressEvent,
  type ProgressLog,
} from "@/lib/progress-log";

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return DEMO_STORAGE_UNAVAILABLE;
  }
}

const getProgressSnapshot = () => readStorage(PROGRESS_STORAGE_KEY);
const getOutboxSnapshot = () => {
  const raw = readStorage(FEEDBACK_OUTBOX_KEY);
  return raw === DEMO_STORAGE_UNAVAILABLE ? null : raw;
};

/** Published materials for one category, with a retry for a failed request. */
export function useMaterials(category: CategoryCode) {
  const [state, setState] = useState<{ materials: PublishedMaterial[]; loading: boolean; error: boolean }>({ materials: [], loading: true, error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(materialsUrl(category), { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async (response) => {
        if (!response.ok) throw new Error("Material catalog request failed");
        const materials = parseMaterialCatalog(await response.json());
        if (!materials) throw new Error("Material catalog response is invalid");
        setState({ materials, loading: false, error: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ materials: [], loading: false, error: true });
      });
    return () => controller.abort();
  }, [category, attempt]);
  return {
    ...state,
    retry: () => {
      setState({ materials: [], loading: true, error: false });
      setAttempt((value) => value + 1);
    },
  };
}

/**
 * Learning history: this browser's log merged with the account history (when signed in).
 * New events go to the browser and, when signed in, to the account (idempotent per eventId).
 */
export function useProgress() {
  const raw = useSyncExternalStore(subscribeToDemoStorage, getProgressSnapshot, getServerDemoStorageSnapshot);
  const storageUnavailable = raw === DEMO_STORAGE_UNAVAILABLE;
  const localLog = storageUnavailable ? null : parseProgressLog(raw);
  const corrupted = !storageUnavailable && localLog === null;
  const [accountEvents, setAccountEvents] = useState<ProgressEvent[] | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [accountSyncFailed, setAccountSyncFailed] = useState(false);

  useEffect(() => {
    if (STATIC_DEMO) return;
    const controller = new AbortController();
    fetch("/api/auth/status", { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        if (typeof body === "object" && body !== null && (body as { signedIn?: unknown }).signedIn === true) setSignedIn(true);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const empty: ProgressLog = { version: 1, events: [] };
  const learningLog = mergeProgressLogs(localLog ?? empty, accountEvents ?? []);
  const summary = summarizeProgress(learningLog);
  const progressById = new Map<string, MaterialProgress>(summary.map((item) => [item.materialId, item]));

  async function saveToAccount(event: ProgressEvent) {
    try {
      const response = await fetch("/api/account/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": event.eventId },
        body: JSON.stringify({ events: [event] }),
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Account save failed");
      setAccountEvents((current) => (current === null ? current : [...current, event]));
      setAccountSyncFailed(false);
    } catch {
      setAccountSyncFailed(true);
    }
  }

  function record(activityType: ActivityType, materialId: string, correct?: boolean) {
    const event = createProgressEvent(activityType, materialId, { correct });
    if (signedIn || accountEvents !== null) void saveToAccount(event);
    try {
      const current = parseProgressLog(window.localStorage.getItem(PROGRESS_STORAGE_KEY));
      if (!current) throw new Error("Local progress is unreadable");
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(appendProgressEvent(current, event)));
      setSaveFailed(false);
      notifyDemoStorageChanged();
    } catch {
      setSaveFailed(true);
    }
  }

  function clearLocalHistory(): boolean {
    try {
      window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
      setSaveFailed(false);
      notifyDemoStorageChanged();
      return true;
    } catch {
      setSaveFailed(true);
      return false;
    }
  }

  function clearAllLocalData(): boolean {
    try {
      for (const key of [DEMO_STORAGE_KEY, PROGRESS_STORAGE_KEY, FEEDBACK_OUTBOX_KEY]) window.localStorage.removeItem(key);
      notifyDemoStorageChanged();
      return true;
    } catch {
      return false;
    }
  }

  return {
    localLog,
    learningLog,
    progressById,
    storageUnavailable,
    corrupted,
    saveFailed,
    accountSyncFailed,
    setAccountEvents,
    record,
    clearLocalHistory,
    clearAllLocalData,
  };
}

function writeOutbox(outbox: Outbox): boolean {
  try {
    if (outbox.entries.length === 0) window.localStorage.removeItem(FEEDBACK_OUTBOX_KEY);
    else window.localStorage.setItem(FEEDBACK_OUTBOX_KEY, JSON.stringify(outbox));
    notifyDemoStorageChanged();
    return true;
  } catch {
    return false;
  }
}

/** NFR-04: feedback sent offline waits in a local queue and is resent with the same idempotency key. */
export function useFeedbackOutbox() {
  const raw = useSyncExternalStore(subscribeToDemoStorage, getOutboxSnapshot, () => null);
  const pending = parseOutbox(raw).entries;
  const [deliveredLater, setDeliveredLater] = useState<Record<string, boolean>>({});
  const flushing = useRef(false);

  useEffect(() => {
    async function flush() {
      if (STATIC_DEMO || flushing.current) return;
      flushing.current = true;
      try {
        for (const entry of parseOutbox(getOutboxSnapshot()).entries) {
          const result = await deliverFeedback(entry);
          if (result.kind === "retry") {
            writeOutbox(recordFailedAttempt(parseOutbox(getOutboxSnapshot()), entry.idempotencyKey));
            break;
          }
          writeOutbox(removeEntry(parseOutbox(getOutboxSnapshot()), entry.idempotencyKey));
          if (result.kind === "sent") setDeliveredLater((current) => ({ ...current, [entry.materialId]: true }));
        }
      } finally {
        flushing.current = false;
      }
    }
    void flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, []);

  return { pending, deliveredLater };
}

export type FeedbackOutcome = "sent" | "queued" | "rejected" | "queue-failed" | "demo";

/** One feedback form: the same signal and comment reuse one idempotency key, so retries never duplicate. */
export function useFeedbackSender(materialId: string) {
  const keys = useRef(new Map<string, string>());
  return async function send(signal: FeedbackSignal, comment: string): Promise<FeedbackOutcome> {
    if (STATIC_DEMO) return "demo";
    const trimmed = comment.trim();
    const signature = JSON.stringify({ materialId, signal, comment: trimmed });
    const idempotencyKey = keys.current.get(signature)
      ?? globalThis.crypto?.randomUUID?.()
      ?? `feedback-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    keys.current.set(signature, idempotencyKey);
    const entry: OutboxEntry = { idempotencyKey, materialId, signal, ...(trimmed ? { comment: trimmed } : {}), queuedAt: new Date().toISOString(), attempts: 0 };
    const result = await deliverFeedback(entry);
    if (result.kind === "sent") return "sent";
    if (result.kind === "retry") return writeOutbox(enqueue(parseOutbox(getOutboxSnapshot()), entry)) ? "queued" : "queue-failed";
    return "rejected";
  };
}
