# Uruchomienie wersji testowej za darmo (Render + Neon)

Wszystko poniżej robi właściciel na swoich kontach; nikt nie podaje haseł ani kluczy w czacie.
Koszt: 0 zł (plany Free). Ograniczenia: patrz [ADR-0006](adr/0006-free-tier-hosting.md).

## 1. Baza danych (Neon)

1. Załóż konto na neon.tech (logowanie przez GitHub jest najprostsze).
2. Utwórz projekt, region **AWS Europe Central (Frankfurt)**, PostgreSQL 16 lub nowszy.
3. Skopiuj **connection string** (zaczyna się od `postgresql://`, kończy `sslmode=require`). Zachowaj go dla siebie — wkleisz go tylko w Render.

## 2. Aplikacja (Render)

1. Załóż konto na render.com przez GitHub i daj dostęp do repozytorium `platforma-nauki-prawa-jazdy`.
2. **New → Blueprint**, wybierz repozytorium. Render odczyta `render.yaml` i pokaże 4 usługi.
3. Uzupełnij pola, o które poprosi:
   - `DATABASE_URL` — connection string z Neon,
   - pola `*_BASE_URL`, `OIDC_REDIRECT_URI`, `CONTENT_*` zostaw na razie puste (lub wpisz `x`), uzupełnisz je w kroku 4.
4. Kliknij **Apply**. Po kilku minutach każda usługa ma adres `https://…onrender.com`.

## 3. Połączenie usług

W usłudze **platforma-web → Environment** ustaw:

| Zmienna | Wartość |
| --- | --- |
| `LEARNING_API_BASE_URL` | adres usługi `platforma-learning-api` |
| `PROGRESS_API_BASE_URL` | adres usługi `platforma-identity-progress-api` |
| `FEEDBACK_OPS_API_BASE_URL` | adres usługi `platforma-feedback-ops-api` |
| `OIDC_REDIRECT_URI` | `<adres platforma-web>/api/auth/callback/zitadel` |

Zapisz (Render wdroży ponownie). Strona działa pod adresem `platforma-web`.

Po wdrożeniu web ma adres `https://<nazwa>.onrender.com`, a każde API własny adres `https://<nazwa-usługi>.onrender.com`. `platforma-feedback-ops-api` przejmuje `DATABASE_URL` z usługi postępu automatycznie (`fromService` w `render.yaml`), nie trzeba go wpisywać drugi raz.

## 4. Logowanie (ZITADEL)

W aplikacji ZITADEL (projekt `platforma-nauki-app`) dodaj do **Redirect URIs** ten sam adres co `OIDC_REDIRECT_URI`, a do **Post Logout URIs** adres strony. Bez tego logowanie się nie uda; reszta aplikacji działa.

## 5. (Opcjonalnie) Podgląd szkiców dla recenzenta

1. `CONTENT_PREVIEW_TOKEN` generuje Render (Blueprint) w `platforma-learning-api`, a `platforma-web` dostaje tę samą wartość przez `fromService` — nic nie trzeba wpisywać.
2. W ZITADEL skopiuj **User ID** konta recenzenta i wpisz jako `CONTENT_REVIEWER_SUBS` w `platforma-web` (kilka kont po przecinku).
3. Recenzent loguje się i otwiera `<adres strony>/podglad`.

## Sprawdzenie

Najprościej: GitHub → **Actions → Smoke test deployment → Run workflow** (domyślnie sprawdza wersję na Render: gotowość trzech API razem z bazą, nagłówki bezpieczeństwa, katalog kategorii i włączone logowanie). Ręcznie:

- `<adres platforma-web>/api/auth/status` zwraca `{"enabled":true,…}` po kroku 3.
- Pierwsze wejście po przerwie może trwać do minuty (usługi się budzą) — to normalne na planie Free. Strona od razu po załadowaniu budzi API w tle (`/api/warmup`).
- Logi startu usług Go: `database migrations applied` i `OIDC verification enabled` (postęp) oraz `database migrations applied` (feedback).

## Jak trafiają zmiany

- Blueprint synchronizuje się sam po każdym scaleniu do `main`: zmiana w `render.yaml` wdraża dotknięte usługi automatycznie.
- Zmiana samego kodu (bez `render.yaml`) **nie** wdraża się sama (`autoDeploy: false`) — trzeba kliknąć **Manual Deploy → Deploy latest commit** w danej usłudze.

## Gdy coś nie działa

| Objaw w logach | Przyczyna i rozwiązanie |
| --- | --- |
| `x509: certificate signed by unknown authority` | Obraz bez certyfikatów CA; naprawione w `Dockerfile.go-service` (kopiuje `ca-certificates.crt`). |
| `database migrations failed` | Zły `DATABASE_URL` albo baza Neon uśpiona/niedostępna — sprawdź connection string w Render. |
| Logowanie wraca na stronę z komunikatem o błędzie | Brak adresu w **Redirect URIs** w ZITADEL albo literówka w `OIDC_REDIRECT_URI`. |
| Logowanie bez pytania o hasło | Masz aktywną sesję ZITADEL (np. z konsoli) — to poprawne; okno prywatne pokaże pełny formularz. |
