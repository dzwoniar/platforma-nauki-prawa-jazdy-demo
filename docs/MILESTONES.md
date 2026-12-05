# Milestony realizacji

## M0 — Bootstrap repozytorium

- Prywatne repo GitHub i osobny lokalny checkout.
- PRD i plan zapisane jako dokumentacja projektu.
- CONTRIBUTING, SECURITY, CODEOWNERS, szablony issue/PR, ADR i bazowe CI.
- Przygotowano docelowe zasady ochrony `main`; ich wymuszenie czeka na plan GitHub wspierający prywatne repo.

**Odbiór:** czysty pierwszy commit wypchnięty do `main`, kontrola CI wykonana. Ochrony gałęzi nie udało się wymusić: GitHub zwrócił 403 dla prywatnego repo na obecnym planie. M0 ma tę otwartą blokadę.

## M1 — Szkielet aplikacji i kontraktów

- [x] Potwierdzić wybór implementacyjny web (Next.js/TypeScript), trzech usług Go i PostgreSQL + pgvector w lokalnym szkielecie.
- [x] Dodać strukturę web, trzech usług, OpenAPI v1, request ID, health/readiness i lokalny PostgreSQL.
- [x] Dodać CI dla formatowania, testów/vet usług Go oraz lint/build/typecheck web.
- [x] Uruchomić CI na PR: lint/typecheck/build web; formatowanie, vet i testy Go; walidacja OpenAPI/Compose; build i smoke test trzech API oraz pgvector.
- [x] Udostępnić `GET /api/v1/categories` z kontraktowymi zakresami B, C i praktycznego C+E.
- [x] Skan sekretów w historii Git, podatności binarek Go i zależności npm w CI.
- [x] Ustrukturyzowane logi JSON we wszystkich usługach Go (wzorzec trasy zamiast surowej ścieżki, bez query, nagłówków i treści) oraz zamiana paniki handlera na błąd 500 z `requestId` (ADR-0004).
- [x] Nagłówki bezpieczeństwa web: ścisła CSP z nonce generowanym na każde żądanie (bez `unsafe-inline` i `unsafe-eval` w produkcji), `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` i COOP. Test E2E sprawdza nagłówki i brak naruszeń CSP podczas działania aplikacji (NFR-07). HSTS (`max-age` z `HSTS_MAX_AGE`, bez `includeSubDomains`) jest włączane per wdrożenie; na Render ustawione na rok.
- [x] Bazowe nagłówki API Go na każdej odpowiedzi: `nosniff`, `X-Frame-Options: DENY`, CSP `default-src 'none'`, `Referrer-Policy: no-referrer` i domyślnie `Cache-Control: no-store`.
- [x] Obraz produkcyjny aplikacji web (`Dockerfile.web`, Next standalone, użytkownik bez uprawnień) w lokalnym stacku i smoke testach CI.
- [ ] Powtórzyć pełny stack lokalnie na Windows, gdy dostępny będzie Docker.

**Ograniczenia:** Learning API udostępnia statyczny katalog kategorii; pozostałe API mają tylko health/readiness. Brak migracji i połączeń z bazą. Ready oznacza gotowość procesu, a nie gotowość zależności danych. Nie ma jeszcze tematów ani zweryfikowanych materiałów.

## M2 — UX demo i design system

- [x] Wybór kategorii i informacja o demo bez konta.
- [x] Dobrowolna samoocena celu, pewności startowej, trudnych obszarów, formy i kolejności nauki z możliwością pominięcia.
- [x] Lokalne przywracanie i usuwanie ustawień demo; brak wysyłania ich do serwera.
- [x] Lokalny dziennik postępu demo (zdarzenia zgodne z `ProgressEvent`, idempotentne po `eventId`, limit 500): samoocena odpowiedzi, „rozumiem wyjaśnienie”, „nadal nie rozumiem” i oznaczenie materiału do powtórki.
- [x] Podgląd, pobranie (JSON) i usunięcie lokalnych danych demo (DATA-01 w zakresie demo).
- [x] Nauka i sprawdzenie transferu wiedzy po dodaniu zatwierdzonego zestawu treści.
- [x] Szybki feedback dla opublikowanego materiału: trzy sygnały, opcjonalny komentarz i natychmiastowe potwierdzenie przyjęcia.
- [x] Status zgłoszenia przez `GET /api/v1/feedback/{feedbackId}`; ponowne użycie klucza idempotencji dla innej treści zwraca 409.
- [x] Testy E2E (Playwright) w CI: cała ścieżka demo wyłącznie z klawiatury, przywracanie i usuwanie zapisu, karta materiału (na syntetycznej atrapie tylko w teście), kolejka feedbacku offline oraz automatyczny skan axe (WCAG 2.x A/AA) na każdym kroku (NFR-02). Skan wykrył i naprawiono zbyt niski kontrast tekstów pomocniczych oraz niezgodność etykiety linku z jego treścią.
- [x] Testy E2E na dwóch profilach: desktop i telefon (Pixel 7). Każdy krok mieści się w szerokości ekranu bez poziomego przewijania (NFR-01), a axe i ścieżka klawiatury działają na obu profilach.
- [x] Laboratoryjny budżet wydajności w CI (NFR-03, robocze progi z PRD): LCP ≤ 2,5 s, CLS < 0,1, najwolniejsza interakcja < 200 ms (Event Timing). Pomiar zimnego ładowania; profil mobilny emuluje średni telefon (CPU 4× wolniej, „Slow 4G”). Wynik lokalny: LCP ok. 0,5 s, CLS 0, interakcja ≤ 50 ms. To ochrona przed regresją, a nie pomiar z prawdziwych urządzeń, więc progi trzeba potwierdzić na docelowych urządzeniach.
- [x] Trwałe potwierdzenia feedbacku w PostgreSQL (osobne tabele i migracje, retencja 90 dni, `/readyz` zależne od bazy); komentarz nie jest zapisywany do czasu decyzji o prywatności.
- [x] Feedback wysłany bez sieci (lub przy niedostępnym API) czeka w lokalnej kolejce i jest wysyłany ponownie z tym samym kluczem idempotencji po odzyskaniu połączenia (NFR-04; limit 50 zgłoszeń, 20 prób).

**Ograniczenia:** brak zatwierdzonych lekcji; interfejs nie pokazuje fikcyjnych pytań. Feedback jest dostępny dopiero przy opublikowanym materiale. Z `DATABASE_URL` API zapisuje w PostgreSQL potwierdzenie, odcisk treści, identyfikator materiału i sygnał (bez komentarza), więc statusy i idempotencja przetrwają restart; wpisy starsze niż 90 dni są usuwane. Bez bazy działa jak wcześniej, w pamięci procesu. Zapis komentarzy i asynchroniczna analiza wymagają decyzji o retencji oraz backlogu.

## M2.1 — Przebudowa wyglądu (przyjazny, kolorowy styl)

- [x] Nowy design system: duże, „wciskane” przyciski, zaokrąglone karty, jasne kolory z kontrastem WCAG AA, bez zewnętrznych fontów (CSP); animacje wyłączane przy `prefers-reduced-motion`.
- [x] Strona główna: krótko, co to jest, „Jak to działa” w trzech krokach i kafelki kategorii B / C / C+E.
- [x] Panel kategorii `/nauka/[kategoria]`: seria dni, punkty, „umiesz X/Y”, duży przycisk „Ucz się dalej” (najpierw powtórki, potem nowe lekcje), tematy z paskiem postępu i statusem każdej lekcji, uczciwy pusty stan oraz zwijana sekcja „Twoje konto i dane” (pobranie, usunięcie historii, konto).
- [x] Ekran lekcji `/nauka/[kategoria]/[lekcja]` w 4 krokach: Sytuacja (rysunek + zasada), Jak to zrobić (kroki i ostrzeżenia, przepis do rozwinięcia), Sprawdź się (nowa sytuacja z natychmiastową odpowiedzią lub samoocena), Gotowe (punkty, feedback, następna lekcja).
- [x] Rysunki sytuacji (SVG z góry) dla 7 lekcji; „Ty” to zawsze zielone auto, a gwiazdka oznacza tego, kto jedzie/idzie pierwszy. Treść wybiera rysunek polem `illustration`, tytuł lekcji polem `title`.
- [x] Usunięto ekran samooceny (cel, pewność, trudne obszary) — nie był używany do dopasowania nauki. Stary zapis ustawień nadal jest eksportowany i usuwany.
- [x] Nowe testy E2E: pełna lekcja z klawiatury, powtórka po błędzie, eksport i usunięcie danych, kolejka feedbacku offline, axe na każdym ekranie, układ bez poziomego przewijania i budżet wydajności na obu profilach.

## M3 — Katalog i pipeline treści

- [x] Udostępnić katalog kategorii przez Learning API i pobierać go w demo.
- [x] Dodać walidację statusu publikacji, źródła, merytorycznego review, praw i trybu przygotowania C+E.
- [x] Uruchamiać testy schematu oraz walidację paczek w CI.
- [x] Udostępnić z Learning API tylko opublikowane paczki, filtrowane po kategorii; w demo rozdzielić treść źródłową, odpowiedź i opracowanie.
- [x] Narzędzia autorskie: `npm run new` (szkic `draft` bez źródła i recenzji, bez nadpisywania), `npm run readiness` (lista braków do publikacji) oraz walidacja unikalności `id` i nazw plików w CI. Proces opisuje `docs/CONTENT-WORKFLOW.md`.
- [x] Pierwsze dwa szkice (B, pierwszeństwo na skrzyżowaniu równorzędnym, art. 25 ust. 1 PoRD) jako `draft/unverified` — nie są serwowane kursantom.
- [x] „Sprawdź się w nowej sytuacji” (`transferCheck`): schemat, walidacja w narzędziach i Learning API, karta materiału z informacją zwrotną dla każdej opcji, zapis `scenario-check` z `correct` (błąd oznacza materiał do powtórki), podgląd recenzenta; testy na danych syntetycznych.
- [x] Tryb powtórki: przycisk „Powtórz trudne materiały” pokazuje tylko materiały oznaczone do powtórki (najdłużej czekające najpierw); lista jest zamrożona na czas sesji, więc karta nie znika po poprawnej odpowiedzi.
- [x] Oba szkice art. 25 mają szkicowe ćwiczenia „w nowej sytuacji” (rowerzysta z prawej; pojazd z przeciwka skręcający w prawo) — nadal `draft/unverified`, czekają na recenzenta.
- [x] Brzmienie art. 25 ust. 1 w szkicach porównane z tekstem jednolitym Dz.U. 2024 poz. 1251 (API ELI Sejmu, 2026-12-03): zgodne. Dodano wyjątek z ust. 2 (pierwszeństwo pojazdu szynowego). Recenzja merytoryczna i prawa nadal czekają.
- [x] Pierwsze dwa zatwierdzone materiały (B, art. 25 PoRD: zasada prawej ręki, skręt w lewo), prosty język, recenzja właściciela jako tymczasowego recenzenta (2026-12-03).
- [x] Trzy materiały o pieszych (art. 26 ust. 1, 2, 3 PoRD) w prostym języku, z ćwiczeniami — zatwierdzone przez właściciela i opublikowane (2026-12-03).

**Ograniczenia:** walidacja pilnuje wymaganych pól i statusów, ale nie zastępuje eksperckiej ani prawnej oceny. Katalog paczek jest pusty; nie ma opublikowanych lekcji.

## M4 — Trwały postęp konta (fundament)

- [x] Identity & Progress API: wbudowane migracje PostgreSQL (blokada doradcza, `schema_migrations`, każda migracja w transakcji) uruchamiane przy starcie, gdy ustawiono `DATABASE_URL`.
- [x] Tabela `progress_events` z kluczem `(account_id, event_id)`: import jest idempotentny, wszystko albo nic (limit 500 zdarzeń), nigdy nie nadpisuje historii; ten sam `eventId` na innym koncie jest izolowany.
- [x] Podgląd i usunięcie całej historii konta w warstwie danych (fundament DATA-01).
- [x] `/readyz` zwraca 503, gdy baza jest niedostępna; `/healthz` pozostaje niezależne.
- [x] Testy integracyjne na prawdziwym PostgreSQL w CI; lokalny stack łączy usługę z bazą.
- [x] API konta z weryfikacją tokenów OIDC (podpis JWKS, issuer, audience, ważność; konto = `sub`, nigdy z treści żądania): `POST /api/v1/progress-events/import` (DEMO-04), `GET` i `DELETE /api/v1/progress-events` (DATA-01). Bez `OIDC_ISSUER`/`OIDC_AUDIENCE` lub bazy endpointy zwracają 503.
- [x] Logowanie w aplikacji web (OIDC PKCE, sesja w zaszyfrowanym ciasteczku httpOnly) i panel konta: „Przenieś postęp demo na konto”, pobranie i usunięcie historii konta, wylogowanie (`docs/AUTH-SETUP.md`).
- [x] Aplikacja PKCE w ZITADEL utworzona (dev); wartości w `apps/web/.env.example` i `docs/AUTH-SETUP.md`.
- [x] Synchronizacja po zalogowaniu (NFR-05): historia z konta łączona z lokalną bez podwójnego liczenia, nowe aktywności zapisywane też na koncie (idempotentnie po `eventId`), błąd zapisu zostawia kopię lokalną.
- [x] Logowanie end-to-end na wersji testowej (Render + ZITADEL) potwierdzone przez właściciela; przycisk logowania w przyklejonym nagłówku.

**Ograniczenia:** endpointy działają po skonfigurowaniu ZITADEL (ADR-0005); `account_id` to `sub` z tokenu. Retencja i backupy czekają na decyzję o hostingu.

## Bramki wymagające decyzji przed treścią lub usługami zewnętrznymi

- Zweryfikowany temat i recenzent dla B/C/C+E oraz prawa do źródeł i mediów.
- Hosting: wersja testowa za darmo na Render + Neon (ADR-0006, `render.yaml`, `docs/DEPLOY-FREE.md`) — konta zakłada właściciel. Wcześniej: ADR-0005; szkic OpenTofu w `infra/scaleway/` (zastosowanie wymaga zgody właściciela i konta Scaleway).
- Miejsce backlogu i załączniki feedbacku.
