import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-20">
      <p aria-hidden="true" className="text-6xl">🚧</p>
      <p className="eyebrow mt-4">Błąd 404</p>
      <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-900">Nie ma takiej strony.</h1>
      <p className="mt-4 text-lg leading-8 text-slate-600">Adres mógł się zmienić albo zawiera literówkę. Twoje dane nauki w tej przeglądarce są bezpieczne.</p>
      <Link className="btn btn-green mt-8 self-start" href="/">Wróć na stronę główną <span aria-hidden="true">→</span></Link>
    </main>
  );
}
