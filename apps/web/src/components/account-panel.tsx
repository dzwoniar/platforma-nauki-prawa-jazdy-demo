"use client";

import { useEffect, useState } from "react";
import { STATIC_DEMO } from "@/lib/static-demo";
import { parseAccountEvents, type ProgressEvent } from "@/lib/progress-log";

type AuthStatus = { enabled: boolean; signedIn: boolean };
type Busy = null | "import" | "export" | "delete" | "logout";

// DEMO-04 / DATA-01: account login is optional. Demo history moves to the account only after an
// explicit click, and the import is idempotent, so repeating it never duplicates or overwrites.
// NFR-05: while signed in, the account history is loaded and reported upwards (null = no account).
export function AccountPanel({ events, onAccountEvents }: { events: ProgressEvent[]; onAccountEvents: (events: ProgressEvent[] | null) => void }) {
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  // Outcome of the login redirect; the panel renders nothing until status arrives, so SSR output matches.
  const [message, setMessage] = useState<string | null>(() => loginOutcomeMessage());
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (STATIC_DEMO) return;
    const controller = new AbortController();
    fetch("/api/auth/status", { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then(async (body: unknown) => {
        if (!isStatus(body)) return;
        setStatus(body);
        if (body.signedIn) onAccountEvents(await loadAccountHistory(controller.signal));
      })
      .catch(() => undefined);
    return () => controller.abort();
    // Runs once on mount; onAccountEvents is a state setter wrapper from the parent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!status?.enabled) return null;

  async function call(kind: Exclude<Busy, null>, init: RequestInit & { url: string }) {
    setBusy(kind);
    setMessage(null);
    try {
      const response = await fetch(init.url, { ...init, cache: "no-store" });
      if (response.status === 401) {
        setStatus({ enabled: true, signedIn: false });
        onAccountEvents(null);
        setMessage("Sesja wygasła. Zaloguj się ponownie.");
        return null;
      }
      if (!response.ok) {
        setMessage("Konto jest chwilowo niedostępne. Dane w tej przeglądarce pozostały bez zmian.");
        return null;
      }
      return response.status === 204 ? {} : ((await response.json()) as unknown);
    } catch {
      setMessage("Brak połączenia. Dane w tej przeglądarce pozostały bez zmian.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function importDemo() {
    const result = await call("import", {
      url: "/api/account/progress",
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ events }),
    });
    if (isRecord(result) && typeof result.imported === "number" && typeof result.skipped === "number") {
      setMessage(`Przeniesiono na konto: ${result.imported}, już tam były: ${result.skipped}. Historia w tej przeglądarce została bez zmian.`);
      onAccountEvents(await loadAccountHistory());
    }
  }

  async function exportAccount() {
    const result = await call("export", { url: "/api/account/progress", method: "GET" });
    if (!isRecord(result)) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `dane-konta-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Pobrano historię nauki zapisaną na koncie.");
  }

  async function deleteAccountHistory() {
    setConfirmDelete(false);
    const result = await call("delete", { url: "/api/account/progress", method: "DELETE" });
    if (isRecord(result) && typeof result.deleted === "number") {
      setMessage(`Usunięto z konta wpisów: ${result.deleted}.`);
      onAccountEvents([]);
    }
  }

  async function logout() {
    const result = await call("logout", { url: "/api/auth/logout", method: "POST" });
    if (result) {
      setStatus({ enabled: true, signedIn: false });
      onAccountEvents(null);
      setMessage("Wylogowano z aplikacji.");
    }
  }

  return (
    <section aria-labelledby="account-title" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
      <h3 className="font-semibold text-slate-950" id="account-title">Konto (opcjonalne)</h3>
      {!status.signedIn ? (
        <>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Zaloguj się, jeśli chcesz zachować postęp na innych urządzeniach. Bez konta demo działa dalej tylko w tej przeglądarce.</p>
          <a className="journey-secondary mt-4 inline-flex" href="/api/auth/login">Zaloguj się</a>
        </>
      ) : (
        <>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Jesteś zalogowany. Nowe odpowiedzi zapisują się też na koncie, a wcześniejszy postęp demo trafi tam dopiero po kliknięciu przycisku poniżej.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="journey-primary" disabled={busy !== null || events.length === 0} onClick={importDemo} type="button">Przenieś postęp demo na konto</button>
            <button className="journey-secondary" disabled={busy !== null} onClick={exportAccount} type="button">Pobierz dane z konta (JSON)</button>
            {!confirmDelete
              ? <button className="journey-secondary" disabled={busy !== null} onClick={() => setConfirmDelete(true)} type="button">Usuń historię z konta</button>
              : <button className="journey-secondary" disabled={busy !== null} onClick={deleteAccountHistory} type="button">Potwierdź usunięcie z konta</button>}
            <button className="journey-secondary" disabled={busy !== null} onClick={logout} type="button">Wyloguj</button>
          </div>
        </>
      )}
      <p aria-live="polite" className="mt-3 text-sm text-slate-700">{busy ? "Trwa operacja…" : message}</p>
    </section>
  );
}

async function loadAccountHistory(signal?: AbortSignal): Promise<ProgressEvent[] | null> {
  try {
    const response = await fetch("/api/account/progress", { cache: "no-store", signal });
    return response.ok ? (parseAccountEvents(await response.json()) ?? []) : null;
  } catch {
    return null;
  }
}

function loginOutcomeMessage(): string | null {
  if (typeof window === "undefined") return null;
  const outcome = new URLSearchParams(window.location.search).get("konto");
  if (outcome === "zalogowano") return "Zalogowano. Możesz przenieść postęp demo na konto.";
  if (outcome === "blad") return "Nie udało się zalogować. Spróbuj ponownie później.";
  return null;
}

function isStatus(value: unknown): value is AuthStatus {
  return isRecord(value) && typeof value.enabled === "boolean" && typeof value.signedIn === "boolean";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
