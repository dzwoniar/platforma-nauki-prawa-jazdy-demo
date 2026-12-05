"use client";

import { useEffect, useState } from "react";
import { STATIC_DEMO } from "@/lib/static-demo";

type Status = { enabled: boolean; signedIn: boolean };

/** Sign-in state in the sticky header, so the account entry point is always visible. */
export function HeaderAccount() {
  const [status, setStatus] = useState<Status | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (STATIC_DEMO) return;
    const controller = new AbortController();
    fetch("/api/auth/status", { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        if (!isStatus(body)) return;
        setStatus(body);
        setOutcome(loginOutcome(new URLSearchParams(window.location.search).get("konto")));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function logout() {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
      if (response.ok) {
        // Full reload so every panel drops its signed-in state.
        window.history.replaceState(null, "", "/");
        window.location.reload();
      }
    } finally {
      setBusy(false);
    }
  }

  if (!status?.enabled) return null;

  return (
    <div className="flex items-center gap-3">
      {outcome && <p aria-live="polite" className="hidden text-sm text-slate-600 lg:block">{outcome}</p>}
      {status.signedIn ? (
        <>
          <span className="hidden text-sm font-bold text-emerald-800 sm:inline">Zalogowano</span>
          <button className="feedback-button disabled:opacity-60" disabled={busy} onClick={logout} type="button">
            Wyloguj
          </button>
        </>
      ) : (
        <a className="btn btn-blue min-h-11 px-4 py-2 text-[15px]" href="/api/auth/login">
          Zaloguj się
        </a>
      )}
    </div>
  );
}

function loginOutcome(result: string | null): string | null {
  if (result === "zalogowano") return "Zalogowano. Postęp zapisuje się teraz także na koncie.";
  if (result === "blad") return "Nie udało się zalogować. Spróbuj ponownie za chwilę.";
  return null;
}

function isStatus(value: unknown): value is Status {
  return typeof value === "object" && value !== null && typeof (value as Status).enabled === "boolean" && typeof (value as Status).signedIn === "boolean";
}
