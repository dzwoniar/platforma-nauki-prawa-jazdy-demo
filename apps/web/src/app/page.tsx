import Link from "next/link";
import { Illustration } from "@/components/learn/illustrations";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { WarmUp } from "@/components/warm-up";

const categories = [
  { slug: "b", code: "B", name: "Samochód osobowy", emoji: "🚗", color: "bg-[#e3f7ea] border-[#9fdcb6]", ready: true },
  { slug: "c", code: "C", name: "Ciężarówka", emoji: "🚚", color: "bg-[#e3f0fc] border-[#a5cdf3]", ready: false },
  { slug: "ce", code: "C+E", name: "Ciężarówka z przyczepą", emoji: "🚛", color: "bg-[#fff1db] border-[#ffd08a]", ready: false },
];

const steps = [
  { emoji: "👀", title: "Zobacz", text: "Rysunek pokazuje, co się dzieje na drodze." },
  { emoji: "💡", title: "Zrozum", text: "Krótko i prosto: kto jedzie pierwszy i dlaczego." },
  { emoji: "✅", title: "Sprawdź", text: "Jedno pytanie o nową sytuację. Od razu wiesz, czy umiesz." },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-x-clip">
      <WarmUp />
      <SiteHeader />

      <section id="start" className="mx-auto grid w-full max-w-5xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 md:grid-cols-[1.1fr_0.9fr] md:pt-16">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-[#fff3bf] px-3 py-1.5 text-sm font-extrabold text-[#7a5300]">⭐ Za darmo · bez konta</p>
          <h1 className="mt-5 text-[clamp(2.4rem,6vw,4rem)] font-extrabold leading-[1.02] tracking-tight text-slate-900">
            Prawo jazdy.<br /><span className="text-[#15803d]">Prosto i po ludzku.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-8 text-slate-700">
            Jedna zasada na raz. Rysunek, proste wyjaśnienie i szybkie pytanie. Bez wkuwania i bez urzędowego języka.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link className="btn btn-green btn-big" href="/nauka/b">Zacznij naukę <span aria-hidden="true">→</span></Link>
            <a className="btn btn-white" href="#kategorie">Wybierz kategorię</a>
          </div>
        </div>
        <div className="card overflow-hidden p-3 shadow-[0_6px_0_#e5e7eb]">
          <Illustration name="prawa-reka" />
          <p className="px-2 pb-1 pt-3 text-center text-base font-extrabold text-slate-800">Kto jedzie pierwszy? Ten z prawej ⭐</p>
        </div>
      </section>

      <section aria-labelledby="jak-dziala-title" id="jak-dziala" className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <h2 className="text-2xl font-extrabold tracking-tight" id="jak-dziala-title">Jak to działa</h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li className="card card-pad flex items-start gap-4" key={step.title}>
              <span aria-hidden="true" className="text-4xl">{step.emoji}</span>
              <div>
                <p className="eyebrow">Krok {index + 1}</p>
                <h3 className="mt-1 text-lg font-extrabold">{step.title}</h3>
                <p className="mt-1 text-base leading-7 text-slate-700">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="kategorie-title" id="kategorie" className="mx-auto mt-14 w-full max-w-5xl px-4 sm:px-6">
        <h2 className="text-2xl font-extrabold tracking-tight" id="kategorie-title">Na jakie prawo jazdy się uczysz?</h2>
        <ul className="mt-5 grid gap-4 md:grid-cols-3">
          {categories.map((category) => (
            <li key={category.slug}>
              <Link className={`flex h-full flex-col rounded-3xl border-2 p-5 shadow-[0_4px_0_#e5e7eb] transition active:translate-y-0.5 ${category.color}`} href={`/nauka/${category.slug}`}>
                <span aria-hidden="true" className="text-5xl">{category.emoji}</span>
                <span className="mt-4 text-2xl font-extrabold">Kategoria {category.code}</span>
                <span className="mt-1 text-base text-slate-700">{category.name}</span>
                <span className="mt-4 text-sm font-extrabold text-slate-800">{category.ready ? "Lekcje gotowe →" : "Lekcje wkrótce →"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <SiteFooter />
    </main>
  );
}
