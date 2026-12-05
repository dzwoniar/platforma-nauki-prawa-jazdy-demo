# ADR-0002: Bazowe zabezpieczenia repozytorium

- Status: zaakceptowane
- Data: 2026-11-30

## Decyzja

- Repozytorium GitHub jest prywatne.
- Docelowa konfiguracja `main`: zmiany przez pull request, bez force-push/usuwania i z wymaganym CI. Próba ustawienia tej ochrony przez GitHub API zwróciła 403: konto wymaga GitHub Pro albo repo publicznego. Repo pozostaje prywatne, więc do czasu zmiany planu zasada PR jest procesowa, nie wymuszona przez GitHub.
- Actions dostaje tylko `contents: read`, dopóki zadanie nie wymaga dodatkowego uprawnienia.
- Akcje zewnętrzne są przypinane do pełnych commit SHA; checkout nie zachowuje poświadczeń.
- Sekrety i dane użytkowników nie trafiają do repo. Wdrożenia i ich uprawnienia nie są jeszcze skonfigurowane.
- CI skanuje całą historię Git pod kątem sekretów (gitleaks), binarki usług Go pod kątem znanych podatności (govulncheck w trybie binarnym, bo analiza źródeł nie obsługuje jeszcze Go 1.27) oraz zależności npm (`npm audit`, próg moderate). Wersje skanerów są przypięte.
- Właściciel przegląda i akceptuje zmiany; agenci nie scalają ani nie publikują.

## Ograniczenia

CODEOWNERS wskazuje `@dzwoniar`. Po odblokowaniu branch protection można wymagać PR i kontroli CI; wymóg drugiego review warto włączyć po dodaniu współpracowników. Funkcje approvals środowiska produkcyjnego sprawdzimy dopiero przy wyborze planu i dostawcy.

## Uzupełnienie 2026-12-02: nagłówki aplikacji web

- Strony mają ścisłą CSP z nonce na każde żądanie (`src/proxy.ts`). Z tego powodu layout jest renderowany dynamicznie.
- Wszystkie odpowiedzi web, także `/api/*`, mają `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` i `Cross-Origin-Opener-Policy`.
- HSTS i przekierowanie na HTTPS ustawimy na poziomie hostingu po jego wyborze.
