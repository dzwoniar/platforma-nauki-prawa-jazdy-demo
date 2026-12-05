"use client";

import Link from "next/link";

// Shown when rendering fails unexpectedly. No error details reach the screen (they may hold private data).
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-20">
      <p className="eyebrow">COŚ POSZŁO NIE TAK</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.055em] text-slate-950">Nie udało się wyświetlić strony.</h1>
      <p className="mt-4 text-lg leading-8 text-slate-600">Spróbuj ponownie za chwilę. Postęp zapisany w tej przeglądarce nie został usunięty.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button className="journey-primary" onClick={reset} type="button">Spróbuj ponownie</button>
        <Link className="journey-secondary" href="/">Strona główna</Link>
      </div>
    </main>
  );
}
