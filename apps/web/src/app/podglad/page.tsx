import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { authConfigOrNull, currentSession } from "@/lib/auth-server";
import { readReviewerSubjects, subjectFromAccessToken } from "@/lib/oidc";
import { upstreamTimeoutMs } from "@/lib/upstream";

export const metadata: Metadata = { title: "Podgląd szkiców · recenzja", robots: { index: false, follow: false } };

type PreviewMaterial = {
  id: string;
  category: string;
  topicId: string;
  status: string;
  reviewStatus: string;
  source: { label?: string; version?: string; url?: string } | null;
  officialContent?: string;
  officialAnswer?: string;
  explanation?: string;
  transferCheck?: { scenario?: string; question?: string; options?: { id: string; text: string; correct: boolean; feedback: string }[] } | null;
};

// Reviewer-only view of unpublished drafts (CONTENT-WORKFLOW step 3). Exists only when the preview
// token and a reviewer allowlist are configured; learners never reach it.
export default async function ReviewPreviewPage() {
  const config = authConfigOrNull();
  const previewToken = process.env.CONTENT_PREVIEW_TOKEN ?? "";
  const reviewers = readReviewerSubjects(process.env.CONTENT_REVIEWER_SUBS);
  if (!config || previewToken.length < 32 || reviewers.size === 0) notFound();

  const session = await currentSession(config);
  if (!session) {
    return (
      <PreviewShell>
        <p className="mt-4 text-slate-700">Ta strona jest tylko dla recenzentów treści.</p>
        <a className="journey-primary mt-6 inline-flex" href="/api/auth/login">Zaloguj się</a>
      </PreviewShell>
    );
  }
  const subject = subjectFromAccessToken(session.accessToken);
  if (!subject || !reviewers.has(subject)) notFound();

  const items = await loadDrafts(previewToken);
  return (
    <PreviewShell>
      {items === null && <p className="mt-6 text-amber-900" role="alert">Nie udało się pobrać szkiców. Spróbuj ponownie później.</p>}
      {items?.length === 0 && <p className="mt-6 text-slate-700">Brak szkiców do recenzji.</p>}
      {items?.map((item) => (
        <article className="mt-8 rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 p-5 md:p-6" key={item.id}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-900">Szkic · {item.status} · {item.reviewStatus} · kategoria {item.category}</p>
          <h2 className="mt-2 font-mono text-sm text-slate-800">{item.id} <span className="text-slate-600">({item.topicId})</span></h2>
          <dl className="mt-4 space-y-4 text-sm leading-6 text-slate-900">
            <div><dt className="font-semibold">Źródło</dt><dd>{item.source?.label ?? "brak"}{item.source?.version ? ` — ${item.source.version}` : ""}{item.source?.url && <> · <a className="underline" href={item.source.url} rel="noreferrer" target="_blank">otwórz</a></>}</dd></div>
            <div><dt className="font-semibold">Treść źródłowa</dt><dd className="whitespace-pre-line">{item.officialContent || "—"}</dd></div>
            <div><dt className="font-semibold">Odpowiedź</dt><dd className="whitespace-pre-line">{item.officialAnswer || "—"}</dd></div>
            <div><dt className="font-semibold">Wyjaśnienie</dt><dd className="whitespace-pre-line">{item.explanation || "—"}</dd></div>
            {item.transferCheck && (
              <div>
                <dt className="font-semibold">Sprawdź się w nowej sytuacji</dt>
                <dd className="whitespace-pre-line">{item.transferCheck.scenario}</dd>
                <dd className="mt-1 font-medium">{item.transferCheck.question}</dd>
                <dd>
                  <ul className="mt-1 list-disc pl-5">
                    {(item.transferCheck.options ?? []).map((option) => (
                      <li key={option.id}>{option.correct ? "✓ " : ""}{option.text} — <span className="text-slate-600">{option.feedback}</span></li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
          </dl>
        </article>
      ))}
    </PreviewShell>
  );
}

function PreviewShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <Link className="text-sm font-medium text-slate-600 underline-offset-4 hover:underline" href="/">← Strona główna</Link>
      <p className="eyebrow mt-10">RECENZJA TREŚCI</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.055em] text-slate-950">Podgląd szkiców</h1>
      <p className="mt-3 rounded-xl bg-amber-100 px-4 py-3 text-sm font-medium text-amber-950">Niezweryfikowane materiały robocze. Nie są pokazywane kursantom i nie mogą być traktowane jako obowiązujące zasady.</p>
      {children}
    </main>
  );
}

async function loadDrafts(token: string): Promise<PreviewMaterial[] | null> {
  const apiBaseUrl = (process.env.LEARNING_API_BASE_URL ?? "http://127.0.0.1:8081").replace(/\/$/, "");
  try {
    const response = await fetch(`${apiBaseUrl}/api/v1/review/materials`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(upstreamTimeoutMs(5_000)),
    });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !Array.isArray((body as { items?: unknown }).items)) return null;
    return (body as { items: PreviewMaterial[] }).items.filter((item) => typeof item?.id === "string");
  } catch {
    return null;
  }
}
