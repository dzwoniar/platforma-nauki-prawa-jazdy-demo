# Plan budowy — Platforma Nauki Prawa Jazdy

| Pole | Wartość |
|---|---|
| Powiązany PRD | [PRD-PlatformaNaukiPrawaJazdy.md](./PRD-PlatformaNaukiPrawaJazdy.md) |
| Wersja planu | 0.1 |
| Data | 2026-11-30 |
| Status | Plan roboczy — przed rozpoczęciem implementacji |

## Cel planu

Doprowadzić od pustego repozytorium GitHub do bezpiecznej, mierzalnej wersji produkcyjnej WebApp, która obsługuje kat. B i C oraz praktyczne przygotowanie do C+E. Wersja v1 ma działać online w przeglądarce, być wygodna na komputerze i telefonie, pozwalać na demo bez logowania, prowadzić kursanta przez mały zweryfikowany zestaw treści oraz przetwarzać feedback w kontrolowanym procesie zakończonym propozycją zmiany wymagającą akceptacji właściciela produktu.

Plan zakłada trzy grube granice mikroserwisów, ale repozytorium monorepo dla kontraktów i wspólnych standardów. Każdy serwis ma być budowany i wdrażany osobno. Nie tworzymy dodatkowych usług ani nie dodajemy C do systemu bez wykazanej potrzeby i pomiarów.

## Decyzje i ograniczenia bazowe

- **Repozytorium:** jedno prywatne repo GitHub typu monorepo; nazwa robocza `platforma-nauki-prawa-jazdy`.
- **Web:** Next.js/React z TypeScript, Tailwind CSS i shadcn/ui jako proponowany zestaw. Trasy nauki mają ładować interaktywne i ciężkie części na żądanie.
- **API i usługi:** Go tam, gdzie jest dobrym dopasowaniem. Python tylko dla komponentu AI/RAG/analityki, jeżeli biblioteki i integracje dają mierzalną przewagę. C tylko po profilowaniu, benchmarku i ocenie kosztu utrzymania.
- **Architektura logiczna:** Learning; Identity & Progress; Feedback & Product Ops. Brak bezpośredniego zapisu jednego serwisu do danych drugiego.
- **Dane:** PostgreSQL + pgvector jako domyślny wybór. Wyszukiwanie wektorowe i pełnotekstowe w tym samym systemie; osobny silnik dopiero po wykazaniu ograniczeń pomiarami.
- **Media:** metadane w PostgreSQL, duże multimedia w magazynie obiektowym z CDN i kompresją.
- **AI:** feedback i analiza asynchroniczne. Agenci mogą tworzyć backlog i propozycje kodu/treści, ale nie mogą samodzielnie scalać zmian ani publikować wiedzy.
- **Demo:** postęp gościa lokalnie w przeglądarce. Przeniesienie do konta jest opcjonalne, jawne, bez nadpisywania i bez duplikatów.
- **Treści:** oficjalne pytanie pozostaje wierne źródłu, a adaptacyjne opracowanie jest oddzielne. Żadna nieweryfikowana odpowiedź AI nie jest przedstawiana jako potwierdzona reguła.
- **Prawo i egzamin:** WORD Warszawa wskazuje, że dla C+E egzamin teoretyczny nie obowiązuje; moduł tej kategorii budujemy wokół przygotowania praktycznego. Aktualne kryteria oraz różnice regionalne weryfikuje ekspert/źródło urzędowe przed publikacją. [WORD Warszawa — C+E](https://word.waw.pl/egzaminy/egzamin-na-prawo-jazdy/kategorie-prawa-jazdy/kat-ce)

## Etapy budowy

| Etap | Zakres i prace | Wynik / warunek przejścia |
|---|---|---|
| 0. Ustalenie bramek produktu | Potwierdzić właściciela i nazwę roboczą, mały zakres demo, pierwszy zestaw treści, właściciela weryfikacji, warunki licencyjne materiałów MI, podstawowy cel pomiaru nauki oraz przykłady produktów inspiracyjnych. Rozdzielić fakty, hipotezy i decyzje. | Nie rozpoczynać komercyjnej dystrybucji pytań/mediów przed potwierdzeniem praw do użycia. Uzgodniony pakiet treści i osoba odpowiedzialna za review. |
| 1. Repozytorium GitHub | Utworzyć prywatne repo, README, licencję adekwatną do planowanej dystrybucji kodu, `.gitignore`, szablony issue i PR, CODEOWNERS, CONTRIBUTING, SECURITY oraz katalog ADR. Włączyć ochronę `main`: zmiany wyłącznie przez PR, wymagane kontrole CI, zakaz force-push/delete. | Repo ma jeden udokumentowany sposób uruchomienia i pierwszą pustą, chronioną gałąź główną. Sekrety i dane użytkowników nie trafiają do Git. |
| 2. Kontrakty i szkielet monorepo | Utworzyć strukturę aplikacji, serwisów, workerów, kontraktów API, migracji, infrastruktury i dokumentacji. Opisać granice usług w ADR. Zdefiniować OpenAPI dla API i wersjonowanie ścieżek. Dodać correlation/request ID, health/readiness endpoints i standard błędów. | Lokalnie uruchamia się szkielet frontendu, usług i PostgreSQL; CI buduje wszystkie komponenty. Przykładowe kontrakty nie mają zależności od implementacji jednej usługi. |
| 3. Środowisko developerskie i CI | Dodać Docker Compose dla lokalnych zależności, migracje bazy, seed danych fikcyjnych, formatowanie, lint, sprawdzanie typów, unit/integration tests, build, skan zależności i sekretów. Ustawić minimalne uprawnienia GITHUB_TOKEN i przypinać zewnętrzne GitHub Actions do pełnych SHA. | Pull request pokazuje czytelny status każdej wymaganej kontroli; deweloper nie potrzebuje produkcyjnych sekretów do uruchomienia lokalnego środowiska. |
| 4. UX i design system | Zbudować prototyp kluczowych ekranów: demo, diagnoza z możliwością pominięcia, wybór kategorii/tematu, pytanie, opracowanie, quiz transferu wiedzy, szybki feedback, status zgłoszenia i panel właściciela do backlogu. Obsłużyć klawiaturę, tekstowe alternatywy i stany ładowania/błędu. | Przepływy są przejrzyste bez logowania; użytkownik odróżnia oficjalne pytanie od adaptacyjnego wyjaśnienia. Ciężkie audio/animacje nie blokują tekstowej nauki. |
| 5. Pionowy wycinek nauki i treści | Przygotować schemat treści z kategorią, tematem, tekstem oryginalnym, źródłem, wersją, poprawną odpowiedzią, opracowaniem, formami mediów, statusem review i właścicielem. Zbudować import/wersjonowanie materiałów oraz ograniczony, ekspercko zweryfikowany zestaw startowy. | Pełna ścieżka dla co najmniej jednego zatwierdzonego materiału: źródło → pytanie → wyjaśnienie → nowa sytuacja → wynik. Treści oficjalne mają potwierdzone prawa i źródło. |
| 6. Demo, konto i postęp | Wdrożyć lokalny zapis dla gościa, konta przez e-mail/hasło i Google, synchronizację historii, import lokalnego postępu tylko na życzenie, operację idempotentną i obsługę błędu bez kasowania źródłowych danych. Dodać widok/pobranie/usunięcie danych użytkownika. | Gość może ukończyć demo bez logowania. Po rejestracji może importować, pominąć lub odrzucić import. Ponowienie importu nie gubi ani nie dubluje historii. |
| 7. Personalizacja i sprawdzanie zrozumienia | Dodać dobrowolny quiz diagnostyczny, ręczny wybór kategorii i tematów, rekomendację celu, ćwiczenia „własnymi słowami” i „nowa sytuacja”, oznaczenie „nadal nie rozumiem”, zapis poprawności i proste ponawianie trudnych reguł. Początkowo tylko jawne sygnały; bez nieprzejrzystego profilowania. | Na koncie rekomendacje zmieniają się na podstawie celu i wyników, użytkownik może wybrać inaczej. Tryb odpowiedź-first i wyjaśnienie-first można porównać w pilotażu. |
| 8. Pętla feedbacku i backlogu AI | Przyjmować krótką reakcję bez formularza, komentarz opcjonalny; potwierdzić i pokazać status. W tle: klasyfikacja → wyszukiwanie w kontrolowanym RAG → propozycja backlogu z endpointem, serwisem, dowodami, hipotezą, brakami i kryteriami akceptacji. Dla kodu: odizolowana gałąź/PR, CI, brak uprawnień do `main`/produkcji. | Niepewny wynik trafia do backlogu jako niezweryfikowany. Agent nie ma sekretów produkcyjnych i nie może sam zatwierdzić, scalić ani wdrożyć. Właściciel zatwierdza propozycję przed zmianą produkcyjną. |
| 9. Staging i walidacja | Wybrać hosting/region UE i usługę uwierzytelniania; wdrożyć staging z syntetycznymi danymi. Sprawdzić ścieżki end-to-end, logowanie, import, feedback, dostępność, bezpieczeństwo, wydajność oraz odtwarzanie kopii zapasowej. Zaprosić małą grupę kursantów/instruktora po zamknięciu praw i review. | Kryteria odbioru z PRD spełnione; brak otwartych błędów krytycznych; wyjaśnienia mają źródła i review; metryki transferu i czasu są zbierane bez mylenia ich z samą aktywnością. |
| 10. Produkcja i iteracje | Skonfigurować produkcyjne domeny/TLS, bazę i kopie zapasowe, CDN, limity, alerty, logi, procedury rollbacku i kontakt/odpowiedzialność za incydenty. Promować wydanie staging → production po ręcznej akceptacji. Stopniowo rozszerzać zestaw treści na podstawie wyników. | Wersja produkcyjna ma odtworzone wdrożenie, sprawdzony rollback i działający monitoring. Każde rozszerzenie treści przechodzi ten sam review i bramkę jakości. |

## Proponowana struktura repozytorium

```text
/apps
  /web                         # Next.js / React / TypeScript
/services
  /learning-api                # Go: kategorie, materiały, sesje, rekomendacje
  /identity-progress-api       # Go: profil, konto, zapis/przenoszenie postępu
  /feedback-ops-api            # Go: feedback, backlog, statusy i akceptacje
/workers
  /feedback-agent              # Python tylko jeśli POC potwierdzi przewagę bibliotek
/contracts
  /openapi                     # wersjonowane kontrakty HTTP
  /events                      # schematy zdarzeń i zadania asynchroniczne
/content
  /schemas                     # walidacja i wersjonowanie pakietów treści
  /seed                        # wyłącznie fikcyjne/zaakceptowane dane, bez PII
/infra
  /local                       # Docker Compose i lokalne zależności
  /deploy                      # IaC i konfiguracje środowisk, sekrety poza Git
/docs
  /adr                         # decyzje architektoniczne
  /runbooks                    # deploy, rollback, backup/restore, incydenty
  PRD-PlatformaNaukiPrawaJazdy.md
  PLAN-Budowy-PlatformaNaukiPrawaJazdy.md
.github
  /ISSUE_TEMPLATE
  /PULL_REQUEST_TEMPLATE.md
  /workflows
```

Struktura jest propozycją. Usługi mają odrębne obrazy i pipeline wdrożeniowy, ale wspólne kontrakty oraz standardy w jednym repo. Duże media nie są wersjonowane jako pliki w repo; repo przechowuje ich metadane i identyfikatory.

## Plan CI/CD i przepływ GitHub → produkcja

1. **Praca:** branch roboczy z jednego issue, mały pull request, opis zmiany, wpływu na API/dane/treści, ryzyka i planu rollbacku.
2. **PR checks:** formatowanie i lint, typy, unit/integration tests, walidacja OpenAPI i schematów treści, build obrazów, skan zależności/sekretów oraz sprawdzenie migracji.
3. **Review:** właściciel zatwierdza każdy PR; wymagane kontrole przechodzą przed scaleniem. Agent AI może przygotować PR, ale nie może zatwierdzić własnej zmiany ani ominąć reguł.
4. **Merge:** chroniona gałąź `main` przyjmuje wyłącznie PR z zielonymi wymaganymi checkami. GitHub dokumentuje ochronę gałęzi przez wymagane review i status checks. [GitHub — protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
5. **Staging:** merge buduje wersjonowane obrazy, publikuje je do registry i wdraża na staging. Po wdrożeniu uruchamiane są smoke checks i kontrola migracji.
6. **Production:** ręczna aprobata właściciela przed jobem produkcyjnym. GitHub Environments wspiera wstrzymanie joba do zatwierdzenia; dostępność wymaganych reviewerów zależy od widoczności repo i planu GitHub, więc trzeba to sprawdzić przed konfiguracją prywatnego repo. [GitHub — reviewing deployments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments)
7. **Dostęp do chmury:** użyć krótkotrwałego poświadczenia OIDC zamiast stałych kluczy w repo, gdy wybrany dostawca to obsługuje. Nadać workflow minimalne uprawnienia i przypinać akcje do SHA; GitHub zaleca jawne minimalne permissions i pinowanie akcji. [GitHub — workflow hardening](https://docs.github.com/en/code-security/tutorials/secure-your-organization/protect-against-threats) · [GitHub — OIDC](https://docs.github.com/en/actions/reference/security/oidc)
8. **Rollback:** każde wdrożenie wskazuje wersję obrazów; poprzednia stabilna wersja jest możliwa do przywrócenia. Zmiany schematu bazy stosują strategię expand → migrate → contract, aby rollback aplikacji nie wymagał utraty danych.

## Kryteria przed produkcyjnym uruchomieniem

- Prawa do wykorzystanych oficjalnych pytań i materiałów są potwierdzone; niejasne multimedia nie są redystrybuowane ani modyfikowane.
- Każdy materiał oficjalny ma źródło, wersję, status weryfikacji i odpowiedzialnego recenzenta.
- Gość, konto, wybór diagnozy, nauka, transfer postępu i wycofanie importu/błąd importu mają obsłużone ścieżki.
- Feedback otrzymuje potwierdzenie/status; agent tworzy precyzyjny wpis backlogu i nie może samodzielnie wdrożyć zmiany.
- Działają eksport i usunięcie danych użytkownika oraz rezygnacja z użycia w agregacji.
- Dostępność tekstowych alternatyw i klawiatury sprawdzono na głównych przepływach.
- Kopię bazy można odtworzyć, a wydanie produkcyjne cofnąć.
- Główna metryka pilotażu to samodzielne wyjaśnienie problemu i poprawne rozwiązanie nowej sytuacji. Próg ustala się po pomiarze bazowym; czas mierzy się tylko razem z poprawnością i bezpieczeństwem.

## Ryzyka i działania ograniczające

| Ryzyko | Działanie |
|---|---|
| Brak praw do komercyjnego użycia lub modyfikacji oficjalnych grafik/wideo | Bramka prawna przed importem treści; użyć autorskich schematów, jeśli licencja nie pozwala na adaptację. |
| Nieaktualna lub błędna reguła | Źródło i wersja, recenzja człowieka, data przeglądu, wycofanie treści i ślad audytowy. |
| Zbyt szeroki zakres trzech kategorii i agentów AI | Ograniczony, wartościowy pakiet startowy i feature flags; rozwój kolejnych treści po walidacji. |
| Przedwczesne rozdrobnienie na mikroserwisy | Tylko trzy grube granice, wspólny monorepo/kontrakty, brak dodatkowego serwisu bez odrębnej odpowiedzialności lub wymagań skalowania. |
| Utrata lub duplikacja postępu przy imporcie | Stabilne identyfikatory zdarzeń, idempotentny endpoint, transakcja, lokalne dane usuwane dopiero po potwierdzeniu. |
| Agent błędnie interpretuje feedback lub prompt injection | Traktować feedback jako niezaufane dane, ograniczyć uprawnienia i sekrety, wymagać źródeł, testów i akceptacji człowieka. |
| Wysoki koszt i opóźnienie mediów/AI | Asynchroniczne zadania, cache zweryfikowanych wyjaśnień, lazy loading, limity kosztów i fallback tekstowy. |
| Koszty hostingu/kolejki/auth nieznane | Porównać 2–3 dostawców po wymaganiach regionu, Postgresa/pgvector, object storage, logów, backupów i ceny staging+production przed wyborem. |

## Decyzje wymagane przed startem implementacji

1. Kto jest pierwszym ekspertem/recenzentem treści i jaka jest dostępność kursantów do pilotażu?
2. Jak mały jest pierwszy pakiet treści i które tematy wchodzą dla B, C i C+E?
3. Jakie warunki licencyjne obejmują bazę i media Ministerstwa Infrastruktury?
4. Który region UE i dostawca obsłużą frontend, API, PostgreSQL + pgvector, object storage/CDN, kolejkę, logowanie i backupy?
5. Czy prywatny plan GitHub wspiera wymagane approvals środowiska produkcyjnego; jeżeli nie, jaka bramka deploymentu zapewni ręczną akceptację?
6. Jakie repozytorium backlogu będzie kanoniczne: prywatny panel produktu, GitHub Issues/Projects czy synchronizacja obu? Do GitHuba nie należy kopiować nieoczyszczonych zgłoszeń zawierających dane osobowe.
7. Jaki budżet czasu i pieniędzy przeznaczyć na MVP, review prawne, eksperta, media, hosting i modele AI?

## Źródła techniczne i operacyjne

- [GitHub — protected branches i wymagane kontrole](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [GitHub — zatwierdzanie wdrożeń](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments)
- [GitHub — hardening workflowów Actions](https://docs.github.com/en/code-security/tutorials/secure-your-organization/protect-against-threats)
- [GitHub — OpenID Connect](https://docs.github.com/en/actions/reference/security/oidc)
- [Next.js — komponenty serwerowe/klienckie i ograniczanie JavaScriptu](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [pgvector — wyszukiwanie wektorowe w PostgreSQL](https://github.com/pgvector/pgvector)
- [WORD Warszawa — egzamin kat. C+E](https://word.waw.pl/egzaminy/egzamin-na-prawo-jazdy/kategorie-prawa-jazdy/kat-ce)
