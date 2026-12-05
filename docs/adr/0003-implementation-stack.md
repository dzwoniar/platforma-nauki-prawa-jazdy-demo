# ADR-0003: Stos implementacyjny dla pierwszego szkieletu

- Status: przyjęty dla prototypu; może zostać zmieniony po pomiarach
- Data: 2026-11-30
- Źródło: preferencje w PRD, plan budowy i lokalny sprawdzian narzędzi

## Decyzja

- Web: Next.js App Router, React, TypeScript, Tailwind CSS. Wersje są przypięte w `apps/web/package.json` i lockfile.
- API: trzy samodzielne moduły Go ze standardową biblioteką HTTP. Unikamy frameworka i zewnętrznych bibliotek, dopóki kontrakty i wymagania ich nie uzasadnią.
- Dane lokalne: PostgreSQL 18 z pgvector 0.8.7. Obecny szkielet nie łączy jeszcze usług z bazą.
- Hostingu, regionu, auth providera ani transportu kolejki nie wybieramy na tym etapie.

## Uzasadnienie

To odpowiada kierunkowi wskazanemu w PRD i planie. Go daje małe, samodzielne binaria dla trzech granic usług; Next.js pokrywa aplikację przeglądarkową i preferowany stos UI. Standardowe `net/http` ogranicza zależności, gdy API dopiero stabilizuje kontrakty.

## Konsekwencje i ograniczenia

- Wersje Node, Go, Next.js i pgvector/PostgreSQL wymagają regularnego przeglądu aktualizacji.
- Początkowa strona web jest szkieletem UX i nie prowadzi jeszcze zapisu postępu.
- Health/readiness raportują stan procesu, nie gotowość bazy ani kolejki.
- Docker Compose jest przygotowany, lecz lokalne środowisko Windows nie ma Docker CLI; jego uruchomienie wymaga weryfikacji na maszynie z Dockerem.
