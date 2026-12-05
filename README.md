# Platforma Nauki Prawa Jazdy

Monorepo responsywnej WebApp do nauki przepisów i przygotowania do egzaminów kat. B, C oraz praktycznego C+E. Głównym wynikiem produktu jest poprawne wyjaśnienie problemu i zastosowanie reguły w nowej sytuacji, nie sama aktywność w aplikacji.

**[▶ Makieta do przeklikania](https://dzwoniar.github.io/platforma-nauki-prawa-jazdy-demo/)**: ten sam frontend zbudowany jako statyczny eksport (`npm run build:static-demo` w `apps/web`). Lekcje pochodzą z `content/packages`, postęp zapisuje się w przeglądarce, a logowanie i serwery API są w makiecie wyłączone.

> Publiczna kopia prototypu, bez historii gita. Identyfikatory instancji ZITADEL i adresy wdrożeń zastąpiono placeholderami, a workflowy wdrożeniowe usunięto.

## Status

Repo zawiera:
- demo z dobrowolną diagnozą i lokalnym dziennikiem postępu (z możliwością pobrania i usunięcia);
- katalogi Learning API;
- szybki feedback z kolejką offline;
- trwały magazyn postępu w Identity & Progress API (PostgreSQL, migracje);
- narzędzia autorskie treści;
- ochronę jakości w CI: testy E2E klawiatury i dostępności (axe) na desktopie i telefonie, budżet wydajności, ścisłą CSP i ustrukturyzowane logi.

Katalog ma 5 opublikowanych lekcji kat. B (pierwszeństwo i piesi), reszta to szkice do recenzji. Logowanie: ZITADEL (ADR-0005); wersja testowa może działać za darmo na Render + Neon ([instrukcja](docs/DEPLOY-FREE.md), ADR-0006). Postęp prac opisuje [MILESTONES](docs/MILESTONES.md).

## Struktura

- `apps/web` — aplikacja webowa Next.js/React/TypeScript
- `services/learning-api` — materiały, sesje i rekomendacje
- `services/identity-progress-api` — tożsamość i postęp
- `services/feedback-ops-api` — feedback, status i operacje produktu
- `contracts` — wersjonowane kontrakty HTTP i zdarzeń
- `content` — schematy oraz wyłącznie fikcyjne/zaakceptowane paczki treści
- `infra` — lokalne zależności i późniejsza konfiguracja wdrożeń
- `docs/adr` — decyzje architektoniczne

Każda z trzech usług ma własną odpowiedzialność za dane i jest budowana osobno. Granice oraz preferencje są opisane w [ADR-0001](docs/adr/0001-monorepo-service-boundaries.md), a decyzje stosu w [ADR-0003](docs/adr/0003-implementation-stack.md). Kontrakty OpenAPI znajdują się w `contracts/openapi`.

## Uruchomienie

### Lokalnie

Wymagane: Node.js 24+, npm, Go 1.27.4+ oraz Docker Compose.

```powershell
Copy-Item infra/local/.env.example infra/local/.env
# Zmień lokalne hasło w infra/local/.env przed uruchomieniem
docker compose --env-file infra/local/.env -f infra/local/compose.yaml up --build
```

Compose uruchamia też produkcyjny obraz web (`Dockerfile.web`) na `http://localhost:3000`; do pracy nad UI zatrzymaj usługę `web` i uruchom `npm --prefix apps/web run dev`. Healthchecki usług na portach 8081–8083 (`/healthz`, `/readyz`). Katalog kategorii działa pod `http://localhost:8081/api/v1/categories`, zatwierdzone materiały pod `http://localhost:8081/api/v1/materials?category=B`, a szybki feedback pod `http://localhost:8083/api/v1/feedback` (status: `/api/v1/feedback/{feedbackId}`). Demo zapisuje lokalnie kategorię, dobrowolne ustawienia diagnozy i historię nauki (do pobrania lub usunięcia); nic z tego nie trafia na serwer.

W Compose Identity & Progress API łączy się z PostgreSQL przez `DATABASE_URL` i przy starcie uruchamia migracje. Bez tej zmiennej działa bezstanowo. Usługi logują JSON na stdout, a `LOG_LEVEL=debug` dodaje logi sond zdrowia.

### Testy

| Obszar | Polecenie |
| --- | --- |
| Usługi Go | `go test ./...` w katalogu usługi; testy integracyjne bazy wymagają `TEST_DATABASE_URL=postgres://…` |
| Web (jednostkowe) | `npm --prefix apps/web test` |
| Web (E2E, dostępność, wydajność) | `npm --prefix apps/web run build`, potem `npm --prefix apps/web run e2e` (raz: `npx --prefix apps/web playwright install chromium`) |
| Treści | `npm --prefix tools/content test` i `npm --prefix tools/content run validate` |

### Treści

Szkic materiału utworzysz poleceniem `npm --prefix tools/content run new -- --id b-temat-01 --category B --topic temat`, a braki do publikacji pokaże `npm --prefix tools/content run readiness`. Proces opisuje [CONTENT-WORKFLOW](docs/CONTENT-WORKFLOW.md).

## Decyzje otwarte

- Pierwszy zweryfikowany zestaw treści dla B, C i C+E, prawa do pytań i mediów oraz recenzent.
- Hosting i region UE, auth provider, kolejka, backupy oraz budżet.
- Segment rynku poza Customer Zero, urządzenia/sieć do pomiarów i benchmark transferu wiedzy.
- Kanoniczne miejsce backlogu.

Zobacz [PRD](docs/PRD-PlatformaNaukiPrawaJazdy.md) i [plan budowy](docs/PLAN-Budowy-PlatformaNaukiPrawaJazdy.md).

## Zasady bezpieczeństwa

- Nie commituj sekretów, danych osobowych, surowych zgłoszeń feedbacku ani niezatwierdzonych pytań/mediów.
- CI działa z minimalnym `GITHUB_TOKEN` (`contents: read`); uprawnienia do deployu nie są skonfigurowane.
- Workflow wymaga CI na pull requestach; wymuszona ochrona `main` czeka na plan GitHub wspierający branch protection dla prywatnego repo.
- AI może przygotować propozycję. Właściciel zatwierdza publikację treści, wydatki i wdrożenia produkcyjne. Dla zmian kodu właściciel upoważnił agenta do scalania PR po zielonym CI.
- Zgłoś podatność prywatnie zgodnie z [SECURITY.md](SECURITY.md).
