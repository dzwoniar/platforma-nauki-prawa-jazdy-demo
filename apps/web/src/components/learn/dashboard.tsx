"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountPanel } from "@/components/account-panel";
import { useMaterials, useProgress } from "@/components/learn/use-learning";
import { DEMO_STORAGE_KEY, DEMO_STORAGE_UNAVAILABLE, type CategoryCode } from "@/lib/demo-state";
import { learningPoints, lessonStatus, nextLesson, streakDays, type LessonStatus } from "@/lib/learning-stats";
import { groupByTopic, lessonTitle, slugForCategory } from "@/lib/material-catalog";
import { buildLocalDataExport } from "@/lib/progress-log";

const topicEmoji: Record<string, string> = {
  "pierwszenstwo-skrzyzowanie-rownorzedne": "🚦",
  "piesi-przejscie": "🚶",
  rowerzysci: "🚲",
};

const statusView: Record<LessonStatus, { icon: string; text: string; className: string }> = {
  new: { icon: "★", text: "Nowa", className: "status-new" },
  started: { icon: "…", text: "Zaczęta", className: "status-started" },
  review: { icon: "↻", text: "Do powtórki", className: "status-review" },
  mastered: { icon: "✓", text: "Umiesz", className: "status-mastered" },
};

const categoryNames: Record<CategoryCode, string> = { B: "Samochód osobowy", C: "Ciężarówka", "C+E": "Ciężarówka z przyczepą" };

export function Dashboard({ category }: { category: CategoryCode }) {
  const slug = slugForCategory(category);
  const catalog = useMaterials(category);
  const progress = useProgress();
  const { materials } = catalog;
  const statuses = new Map(materials.map((material) => [material.id, lessonStatus(progress.progressById.get(material.id))]));
  const mastered = materials.filter((material) => statuses.get(material.id) === "mastered").length;
  const reviews = materials.filter((material) => statuses.get(material.id) === "review");
  const next = nextLesson(materials, progress.progressById);
  const started = materials.some((material) => statuses.get(material.id) !== "new");
  const groups = groupByTopic(materials, new Set(materials.filter((material) => statuses.get(material.id) !== "new").map((material) => material.id)));
  const lessonHref = (id: string) => `/nauka/${slug}/${id}`;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-8 sm:px-6">
      <Link className="text-sm font-bold text-slate-600 hover:text-slate-900" href="/#kategorie">← Zmień kategorię</Link>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Kategoria {category}</h1>
      <p className="mt-1 text-lg text-slate-600">{categoryNames[category]}</p>

      <ul aria-label="Twoje wyniki" className="mt-5 flex flex-wrap gap-2">
        <li className="chip"><span aria-hidden="true">🔥</span> Seria: {streakDays(progress.learningLog)} {plural(streakDays(progress.learningLog), "dzień", "dni", "dni")}</li>
        <li className="chip"><span aria-hidden="true">⭐</span> Punkty: {learningPoints(progress.learningLog)}</li>
        <li className="chip"><span aria-hidden="true">✅</span> Umiesz: {mastered}/{materials.length}</li>
      </ul>

      {catalog.loading ? (
        <div aria-live="polite" className="card card-pad mt-6 text-center">
          <p className="bounce text-5xl" aria-hidden="true">🚗</p>
          <p className="mt-3 text-lg font-extrabold">Ładuję lekcje…</p>
          <p className="mt-1 text-slate-600">Za pierwszym razem może to potrwać do minuty.</p>
        </div>
      ) : catalog.error ? (
        <div role="alert" className="card card-pad mt-6 text-center">
          <p className="text-5xl" aria-hidden="true">🔌</p>
          <p className="mt-3 text-lg font-extrabold">Nie udało się wczytać lekcji.</p>
          <p className="mt-1 text-slate-600">Sprawdź internet i spróbuj jeszcze raz.</p>
          <button className="btn btn-blue mt-5" onClick={catalog.retry} type="button">Spróbuj ponownie</button>
        </div>
      ) : materials.length === 0 ? (
        <div className="card card-pad mt-6 text-center">
          <p className="text-5xl" aria-hidden="true">🚧</p>
          <h2 className="mt-3 text-xl font-extrabold">Lekcje w drodze</h2>
          <p className="mx-auto mt-2 max-w-md text-slate-600">Każdą lekcję sprawdza człowiek, zanim ją pokażemy. Dla kategorii {category} jeszcze żadnej nie zatwierdziliśmy.</p>
          {category !== "B" && <Link className="btn btn-green mt-5" href="/nauka/b">Zobacz lekcje kategorii B</Link>}
        </div>
      ) : (
        <>
          <section aria-labelledby="next-title" className="mt-6 rounded-3xl bg-[#15803d] p-5 text-white shadow-[0_6px_0_#0f5e2c] sm:p-6">
            {next ? (
              <>
                <p className="text-sm font-extrabold uppercase tracking-wider text-white">{statuses.get(next.id) === "review" ? "Powtórka" : started ? "Następna lekcja" : "Pierwsza lekcja"}</p>
                <h2 className="mt-1 text-2xl font-extrabold" id="next-title">{lessonTitle(next)}</h2>
                <Link className="btn btn-white btn-big mt-4 w-full text-[#0f5e2c] sm:w-auto" href={lessonHref(next.id)}>{started ? "Ucz się dalej" : "Zaczynamy"} <span aria-hidden="true">→</span></Link>
              </>
            ) : (
              <>
                <p className="text-4xl" aria-hidden="true">🏆</p>
                <h2 className="mt-1 text-2xl font-extrabold" id="next-title">Umiesz wszystkie lekcje!</h2>
                <p className="mt-1 text-white/90">Wróć, gdy dodamy nowe. Możesz też powtórzyć dowolną lekcję poniżej.</p>
              </>
            )}
          </section>

          {reviews.length > 0 && (
            <p className="mt-4 rounded-2xl bg-[#fff1db] px-4 py-3 font-bold text-[#7a4500]">↻ Do powtórki: {reviews.length} {plural(reviews.length, "lekcja", "lekcje", "lekcji")}. Zaczynamy od nich.</p>
          )}

          <h2 className="mt-10 text-2xl font-extrabold tracking-tight">Tematy</h2>
          <div className="mt-4 grid gap-5">
            {groups.map((group) => {
              const done = group.materials.filter((material) => statuses.get(material.id) === "mastered").length;
              return (
                <section aria-labelledby={`topic-${group.topicId}`} className="card card-pad" key={group.topicId}>
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="text-4xl">{topicEmoji[group.topicId] ?? "📘"}</span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xl font-extrabold" id={`topic-${group.topicId}`}>{group.label}</h3>
                      <p className="text-sm font-bold text-slate-600">Umiesz {done} z {group.materials.length}</p>
                    </div>
                  </div>
                  <div aria-hidden="true" className="progress-track mt-4"><div className="progress-fill" style={{ width: `${Math.round((done / group.materials.length) * 100)}%` }} /></div>
                  <ul className="mt-4 grid gap-3">
                    {group.materials.map((material) => {
                      const view = statusView[statuses.get(material.id) ?? "new"];
                      return (
                        <li key={material.id}>
                          <Link className="lesson-row" href={lessonHref(material.id)}>
                            <span aria-hidden="true" className={`status-dot ${view.className}`}>{view.icon}</span>
                            <span className="min-w-0 flex-1 text-[17px] font-extrabold">{lessonTitle(material)}</span>
                            <span className="text-sm font-bold text-slate-600">{view.text}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}

      <DataSection progress={progress} />
    </div>
  );
}

function DataSection({ progress }: { progress: ReturnType<typeof useProgress> }) {
  const [cleared, setCleared] = useState(false);
  const events = progress.localLog?.events ?? [];

  function download() {
    let settings: string | null = null;
    try {
      settings = window.localStorage.getItem(DEMO_STORAGE_KEY);
    } catch {
      settings = DEMO_STORAGE_UNAVAILABLE;
    }
    const payload = buildLocalDataExport(settings === DEMO_STORAGE_UNAVAILABLE ? null : settings, progress.localLog ?? { version: 1, events: [] });
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `dane-nauki-${payload.exportedAt.slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <details className="card mt-10 overflow-hidden" id="dane">
      <summary className="cursor-pointer list-none px-5 py-4 text-lg font-extrabold">⚙️ Twoje konto i dane</summary>
      <div className="border-t-2 border-slate-100 px-5 pb-5 pt-4">
        <p className="text-slate-700">Bez konta postęp zapisuje się tylko w tej przeglądarce. Po zalogowaniu możesz go przenieść na konto.</p>
        {progress.storageUnavailable && <p className="mt-3 font-bold text-amber-900" role="alert">Ta przeglądarka nie pozwala zapisywać postępu. Lekcje działają, ale nic nie zapamiętamy.</p>}
        {progress.corrupted && <p className="mt-3 font-bold text-amber-900" role="alert">Zapisanej historii nie da się odczytać. Usuń ją, aby zacząć zapisywać od nowa.</p>}
        {progress.saveFailed && <p className="mt-3 font-bold text-amber-900" role="alert">Nie udało się zapisać postępu w przeglądarce.</p>}
        {progress.accountSyncFailed && <p className="mt-3 font-bold text-amber-900" role="alert">Nie udało się zapisać postępu na koncie. Spróbujemy przy następnej aktywności.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="feedback-button" disabled={progress.storageUnavailable} onClick={download} type="button">Pobierz moje dane (JSON)</button>
          <button className="feedback-button" disabled={progress.storageUnavailable || (events.length === 0 && !progress.corrupted)} onClick={() => setCleared(progress.clearLocalHistory())} type="button">Usuń historię nauki</button>
        </div>
        {cleared && <p aria-live="polite" className="mt-3 font-bold text-emerald-800">Historia nauki usunięta z tej przeglądarki.</p>}
        <AccountPanel events={events} onAccountEvents={progress.setAccountEvents} />
        <p className="mt-4 text-sm text-slate-600"><Link className="font-bold underline underline-offset-4" href="/dane">Jak przechowujemy dane</Link></p>
      </div>
    </details>
  );
}

function plural(count: number, one: string, few: string, many: string): string {
  if (count === 1) return one;
  const lastTwo = count % 100;
  const last = count % 10;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}
