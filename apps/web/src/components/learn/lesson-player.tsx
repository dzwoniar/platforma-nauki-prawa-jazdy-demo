"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Illustration, IllustrationLegend } from "@/components/learn/illustrations";
import { useFeedbackOutbox, useFeedbackSender, useMaterials, useProgress, type FeedbackOutcome } from "@/components/learn/use-learning";
import type { CategoryCode } from "@/lib/demo-state";
import type { FeedbackSignal } from "@/lib/feedback-outbox";
import { explanationBlocks, lessonAfter } from "@/lib/learning-stats";
import { lessonTitle, slugForCategory, type PublishedMaterial, type TransferCheck } from "@/lib/material-catalog";

const stepNames = ["Sytuacja", "Jak to zrobić", "Sprawdź się", "Gotowe"] as const;

export function LessonPlayer({ category, lessonId }: { category: CategoryCode; lessonId: string }) {
  const catalog = useMaterials(category);
  const dashboard = `/nauka/${slugForCategory(category)}`;
  const material = catalog.materials.find((candidate) => candidate.id === lessonId) ?? null;

  if (catalog.loading) {
    return (
      <Shell dashboard={dashboard} step={-1}>
        <div aria-live="polite" className="py-16 text-center">
          <p aria-hidden="true" className="bounce text-6xl">🚗</p>
          <p className="mt-4 text-xl font-extrabold">Ładuję lekcję…</p>
          <p className="mt-1 text-slate-600">Za pierwszym razem może to potrwać do minuty.</p>
        </div>
      </Shell>
    );
  }
  if (catalog.error || !material) {
    return (
      <Shell dashboard={dashboard} step={-1}>
        <div role="alert" className="py-16 text-center">
          <p aria-hidden="true" className="text-6xl">{catalog.error ? "🔌" : "🔍"}</p>
          <h1 className="mt-4 text-2xl font-extrabold">{catalog.error ? "Nie udało się wczytać lekcji." : "Nie ma takiej lekcji."}</h1>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {catalog.error && <button className="btn btn-blue" onClick={catalog.retry} type="button">Spróbuj ponownie</button>}
            <Link className="btn btn-white" href={dashboard}>Wróć do lekcji</Link>
          </div>
        </div>
      </Shell>
    );
  }
  return <Lesson key={material.id} dashboard={dashboard} material={material} next={lessonAfter(catalog.materials, material.id)} />;
}

function Shell({ children, dashboard, step }: { children: React.ReactNode; dashboard: string; step: number }) {
  const percent = step < 0 ? 0 : Math.round(((step + 1) / stepNames.length) * 100);
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 pb-10 sm:px-6">
      <div className="sticky top-0 z-30 flex items-center gap-4 bg-white py-4">
        <Link aria-label="Zamknij lekcję" className="grid h-11 w-11 flex-none place-items-center rounded-xl text-2xl font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-900" href={dashboard}>✕</Link>
        <div aria-label={step < 0 ? "Postęp lekcji" : `Krok ${step + 1} z ${stepNames.length}: ${stepNames[step]}`} aria-valuemax={stepNames.length} aria-valuemin={0} aria-valuenow={Math.max(step + 1, 0)} className="progress-track flex-1" role="progressbar">
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
      </div>
      {children}
    </div>
  );
}

function Lesson({ dashboard, material, next }: { dashboard: string; material: PublishedMaterial; next: PublishedMaterial | null }) {
  const progress = useProgress();
  const [step, setStep] = useState(0);
  const [confused, setConfused] = useState(false);
  const [pointsEarned, setPointsEarned] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  function goTo(nextStep: number) {
    setStep(nextStep);
  }

  const title = lessonTitle(material);

  return (
    <Shell dashboard={dashboard} step={step}>
      <p className="eyebrow mt-2 text-[#1971c2]">{stepNames[step]} · krok {step + 1} z {stepNames.length}</p>

      {step === 0 && (
        <section className="pop-in">
          <h1 className="focus-heading mt-1 text-3xl font-extrabold tracking-tight" ref={heading} tabIndex={-1}>{title}</h1>
          <div className="mt-5 rounded-3xl border-2 border-slate-200 p-2"><Illustration name={material.illustration} /></div>
          <IllustrationLegend />
          <div className="mt-6 rounded-3xl bg-[#e3f0fc] p-5">
            <p className="eyebrow text-[#145fa3]">Zasada</p>
            <p className="mt-2 text-xl font-extrabold leading-8 text-[#0f3b66]">{material.officialAnswer}</p>
          </div>
          <BottomBar><button className="btn btn-green btn-big btn-block" onClick={() => goTo(1)} type="button">Dalej</button></BottomBar>
        </section>
      )}

      {step === 1 && (
        <section className="pop-in">
          <h1 className="focus-heading mt-1 text-3xl font-extrabold tracking-tight" ref={heading} tabIndex={-1}>Jak to zrobić</h1>
          <Explanation text={material.explanation} />
          <details className="mt-6 rounded-2xl border-2 border-slate-200 p-4">
            <summary className="cursor-pointer font-extrabold text-slate-800">📜 Zobacz przepis (oryginalny tekst)</summary>
            <p className="mt-3 whitespace-pre-wrap leading-7 text-slate-700">{material.officialContent}</p>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Źródło: <a className="font-bold underline underline-offset-2" href={material.source.url} rel="noreferrer" target="_blank">{material.source.label}</a>
              {" · "}{material.source.version}{" · sprawdzono "}{material.source.checkedAt}
            </p>
          </details>
          {confused && (
            <div aria-live="polite" className="banner banner-info mt-5">
              <p className="font-extrabold">Nic nie szkodzi!</p>
              <p className="mt-1">Przeczytaj jeszcze raz, powoli. Ta lekcja wróci też w powtórce.</p>
            </div>
          )}
          <BottomBar>
            <button className="btn btn-green btn-big flex-1" onClick={() => { progress.record("explanation-check", material.id); setPointsEarned((value) => value + 5); goTo(2); }} type="button">Rozumiem</button>
            {!confused && <button className="btn btn-white btn-big flex-1" onClick={() => { progress.record("did-not-understand", material.id); setConfused(true); }} type="button">Nadal nie rozumiem</button>}
          </BottomBar>
        </section>
      )}

      {step === 2 && (
        <section className="pop-in">
          {material.transferCheck ? (
            <Check check={material.transferCheck} heading={heading} onAnswer={(correct) => { progress.record("scenario-check", material.id, correct); if (correct) setPointsEarned((value) => value + 10); }} onDone={() => goTo(3)} />
          ) : (
            <SelfCheck heading={heading} onAnswer={(correct) => { progress.record("answer", material.id, correct); if (correct) setPointsEarned((value) => value + 10); goTo(3); }} rule={material.officialAnswer} />
          )}
        </section>
      )}

      {step === 3 && (
        <section className="pop-in text-center">
          <p aria-hidden="true" className="mt-8 text-7xl">🎉</p>
          <h1 className="focus-heading mt-3 text-3xl font-extrabold tracking-tight" ref={heading} tabIndex={-1}>Lekcja zrobiona!</h1>
          <p className="mt-2 text-lg text-slate-700">{title}</p>
          <p className="chip mx-auto mt-5 text-lg"><span aria-hidden="true">⭐</span> +{pointsEarned} pkt</p>
          {progress.saveFailed && <p className="mt-4 font-bold text-amber-900" role="alert">Nie udało się zapisać postępu w tej przeglądarce.</p>}
          <FeedbackBox materialId={material.id} />
          <BottomBar>
            {next ? (
              <Link className="btn btn-green btn-big flex-1" href={`${dashboard}/${next.id}`}>Następna lekcja <span aria-hidden="true">→</span></Link>
            ) : null}
            <Link className={`btn btn-big flex-1 ${next ? "btn-white" : "btn-green"}`} href={dashboard}>Wróć do lekcji</Link>
          </BottomBar>
        </section>
      )}
    </Shell>
  );
}

function BottomBar({ children }: { children: React.ReactNode }) {
  return <div className="mt-8 flex flex-col gap-3 sm:flex-row">{children}</div>;
}

function Explanation({ text }: { text: string }) {
  return (
    <div className="mt-4 grid gap-4 text-lg leading-8 text-slate-800">
      {explanationBlocks(text).map((block, index) => {
        if (block.kind === "steps") {
          return (
            <ol className="grid gap-3" key={index}>
              {block.items.map((item, itemIndex) => (
                <li className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3" key={itemIndex}>
                  <span aria-hidden="true" className="step-badge">{itemIndex + 1}</span>
                  <span className="pt-0.5">{item}</span>
                </li>
              ))}
            </ol>
          );
        }
        if (block.kind === "callout") {
          return <p className="callout" key={index}><strong>⚠️ {block.label}:</strong> {block.text}</p>;
        }
        return <p key={index}>{block.text}</p>;
      })}
    </div>
  );
}

const optionKeys = ["A", "B", "C", "D"];

function Check({ check, heading, onAnswer, onDone }: { check: TransferCheck; heading: React.RefObject<HTMLHeadingElement | null>; onAnswer: (correct: boolean) => void; onDone: () => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [checkedId, setCheckedId] = useState<string | null>(null);
  const checked = check.options.find((option) => option.id === checkedId) ?? null;

  function submit() {
    const option = check.options.find((candidate) => candidate.id === selected);
    if (!option) return;
    setCheckedId(option.id);
    onAnswer(option.correct);
  }

  return (
    <>
      <h1 className="focus-heading mt-1 text-3xl font-extrabold tracking-tight" ref={heading} tabIndex={-1}>Sprawdź się</h1>
      <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-lg leading-8 text-slate-800">{check.scenario}</p>
      <h2 className="mt-5 text-xl font-extrabold" id="check-question">{check.question}</h2>
      <div aria-labelledby="check-question" className="mt-3 grid gap-3" role="group">
        {check.options.map((option, index) => {
          const state = checked ? (option.correct ? " option-right" : option.id === checked.id ? " option-wrong" : "") : "";
          return (
            <button aria-pressed={selected === option.id} className={`option${state}`} disabled={checked !== null} key={option.id} onClick={() => setSelected(option.id)} type="button">
              <span aria-hidden="true" className="option-key">{optionKeys[index]}</span>
              <span>{option.text}</span>
            </button>
          );
        })}
      </div>
      {checked ? (
        <div aria-live="polite" className={`banner pop-in mt-6 ${checked.correct ? "banner-good" : "banner-bad"}`}>
          <p className="text-xl font-extrabold">{checked.correct ? "🎉 Brawo, dobrze!" : "Jeszcze nie."}</p>
          <p className="mt-1 text-lg leading-7">{checked.feedback}</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {!checked.correct && <button className="btn btn-white btn-big flex-1" onClick={() => { setCheckedId(null); setSelected(null); }} type="button">Spróbuj jeszcze raz</button>}
            <button className={`btn btn-big flex-1 ${checked.correct ? "btn-green" : "btn-white"}`} onClick={onDone} type="button">{checked.correct ? "Dalej" : "Pomiń"}</button>
          </div>
        </div>
      ) : (
        <BottomBar><button className="btn btn-green btn-big btn-block" disabled={selected === null} onClick={submit} type="button">Sprawdź</button></BottomBar>
      )}
    </>
  );
}

function SelfCheck({ heading, onAnswer, rule }: { heading: React.RefObject<HTMLHeadingElement | null>; onAnswer: (correct: boolean) => void; rule: string }) {
  return (
    <>
      <h1 className="focus-heading mt-1 text-3xl font-extrabold tracking-tight" ref={heading} tabIndex={-1}>Sprawdź się</h1>
      <p className="mt-4 text-lg leading-8 text-slate-800">Powiedz sobie tę zasadę własnymi słowami, bez patrzenia. Potem porównaj:</p>
      <details className="mt-4 rounded-2xl border-2 border-slate-200 p-4">
        <summary className="cursor-pointer font-extrabold">Pokaż zasadę</summary>
        <p className="mt-3 text-lg font-bold leading-8">{rule}</p>
      </details>
      <h2 className="mt-6 text-xl font-extrabold">Udało się?</h2>
      <BottomBar>
        <button className="btn btn-green btn-big flex-1" onClick={() => onAnswer(true)} type="button">Tak, umiem</button>
        <button className="btn btn-white btn-big flex-1" onClick={() => onAnswer(false)} type="button">Jeszcze nie</button>
      </BottomBar>
    </>
  );
}

const feedbackOptions: { signal: FeedbackSignal; label: string }[] = [
  { signal: "helpful", label: "👍 Pomocne" },
  { signal: "unclear", label: "🤔 Niejasne" },
  { signal: "incorrect", label: "⚠️ Jest błąd" },
];

function FeedbackBox({ materialId }: { materialId: string }) {
  const send = useFeedbackSender(materialId);
  const outbox = useFeedbackOutbox();
  const [signal, setSignal] = useState<FeedbackSignal | null>(null);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<FeedbackOutcome | null>(null);
  const pending = outbox.pending.filter((entry) => entry.materialId === materialId).length;

  async function submit() {
    if (!signal) return;
    setSending(true);
    setOutcome(await send(signal, comment));
    setSending(false);
  }

  return (
    <div className="card card-pad mt-8 text-left">
      <h2 className="text-lg font-extrabold" id="feedback-title">Jak Ci się podobała ta lekcja?</h2>
      <div aria-labelledby="feedback-title" className="mt-3 flex flex-wrap gap-2" role="group">
        {feedbackOptions.map((option) => (
          <button aria-pressed={signal === option.signal} className="feedback-button" disabled={sending} key={option.signal} onClick={() => { setSignal(option.signal); setOutcome(null); }} type="button">{option.label}</button>
        ))}
      </div>
      {signal && (
        <>
          <label className="form-field mt-4" htmlFor={`feedback-${materialId}`}>
            <span className="text-sm font-bold text-slate-700">Komentarz (opcjonalnie)</span>
            <textarea className="form-control min-h-20 resize-y" id={`feedback-${materialId}`} maxLength={2000} onChange={(event) => setComment(event.target.value)} placeholder="Co poprawić? Nie wpisuj danych osobowych." value={comment} />
            <span className="text-right text-xs text-slate-600">{[...comment].length}/2000</span>
          </label>
          <button className="btn btn-blue mt-3" disabled={sending} onClick={submit} type="button">Wyślij</button>
        </>
      )}
      {(outcome === "sent" || outbox.deliveredLater[materialId]) && <p aria-live="polite" className="mt-3 font-bold text-emerald-800">Dziękujemy! Zgłoszenie przyjęte.</p>}
      {(outcome === "queued" || pending > 0) && outcome !== "sent" && <p aria-live="polite" className="mt-3 text-slate-700">Brak internetu — wyślemy zgłoszenie automatycznie, gdy wróci sieć.</p>}
      {outcome === "demo" && <p aria-live="polite" className="mt-3 text-slate-700">Makieta: w pełnej wersji zgłoszenie trafia do serwera. Tutaj niczego nie wysłano.</p>}
      {outcome === "rejected" && <p aria-live="assertive" className="mt-3 font-bold text-amber-900">Nie udało się przyjąć zgłoszenia. Sprawdź komentarz i spróbuj ponownie.</p>}
      {outcome === "queue-failed" && <p aria-live="assertive" className="mt-3 font-bold text-amber-900">Brak internetu, a przeglądarka nie pozwala zapisać zgłoszenia. Spróbuj później.</p>}
    </div>
  );
}
