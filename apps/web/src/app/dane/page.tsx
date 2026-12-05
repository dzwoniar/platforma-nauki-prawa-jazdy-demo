import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Jak przechowujemy dane · Platforma Nauki Prawa Jazdy" };

// Factual description of how the current build handles data (DATA-01, NFR-06). Not a legal privacy
// policy: that text needs the owner's and a lawyer's approval before public launch.
const sections: { title: string; points: string[] }[] = [
  {
    title: "Bez konta (demo)",
    points: [
      "Wybrana kategoria, ustawienia diagnozy i historia nauki są zapisywane tylko w pamięci tej przeglądarki (localStorage).",
      "Możesz je pobrać jako plik JSON lub usunąć przyciskami w sekcji „Twoje dane w tej przeglądarce”.",
      "Wyczyszczenie danych przeglądarki usuwa je bez możliwości odzyskania.",
    ],
  },
  {
    title: "Feedback do materiałów",
    points: [
      "Oznaczenie „pomocne / niejasne / błędne” i opcjonalny komentarz są wysyłane do serwera, który potwierdza przyjęcie numerem zgłoszenia.",
      "Na tym etapie serwer nie zapisuje treści zgłoszeń trwale — przechowuje tylko potwierdzenie, a nie komentarz.",
      "Gdy nie ma połączenia, zgłoszenie czeka w przeglądarce i jest wysyłane później; usuwasz je razem z lokalnym zapisem demo.",
    ],
  },
  {
    title: "Z kontem (opcjonalnie)",
    points: [
      "Logowanie obsługuje ZITADEL (region UE). Aplikacja nie zna Twojego hasła.",
      "Historia nauki jest przypisana do identyfikatora konta. Postęp demo trafia na konto tylko po kliknięciu „Przenieś postęp demo na konto”.",
      "Historię konta możesz pobrać (JSON) i usunąć w sekcji „Konto”.",
      "Sesja to zaszyfrowane ciasteczko dostępne tylko dla serwera aplikacji.",
    ],
  },
  {
    title: "Logi techniczne",
    points: [
      "Serwery zapisują metodę, wzorzec adresu, kod odpowiedzi i czas — bez treści żądań, parametrów zapytań i nagłówków.",
    ],
  },
];

export default function DataPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 lg:py-24">
      <Link className="text-sm font-medium text-slate-600 underline-offset-4 hover:underline" href="/">← Strona główna</Link>
      <p className="eyebrow mt-10">TWOJE DANE</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.055em] text-slate-950">Jak przechowujemy dane</h1>
      <p className="mt-4 text-lg leading-8 text-slate-600">Opis działania obecnej wersji aplikacji. To nie jest jeszcze polityka prywatności — ta zostanie opublikowana przed udostępnieniem aplikacji publicznie.</p>
      {sections.map((section, index) => (
        <section aria-labelledby={`dane-${index}`} className="mt-10" key={section.title}>
          <h2 className="text-xl font-semibold tracking-[-0.04em] text-slate-950" id={`dane-${index}`}>{section.title}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-7 text-slate-700">
            {section.points.map((point) => <li key={point}>{point}</li>)}
          </ul>
        </section>
      ))}
    </main>
  );
}
