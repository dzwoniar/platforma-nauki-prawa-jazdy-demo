# Scaleway (OpenTofu) — szkic, NIE zastosowany

> Wersja testowa działa na darmowym wariancie (Render + Neon, [ADR-0006](../../docs/adr/0006-free-tier-hosting.md), [instrukcja](../../docs/DEPLOY-FREE.md)). Ten szkic zostaje jako płatna opcja na później.

Infrastruktura z ADR-0005: rejestr obrazów, Serverless Containers (web + 3 API, skalowanie do zera),
zarządzany PostgreSQL 16 (DB-DEV-S, szyfrowanie, kopie dzienne 7 dni), sekrety jako
`secret_environment_variables`. Region tylko UE.

**`tofu apply` tworzy płatne zasoby — wymaga zgody właściciela.** CI uruchamia wyłącznie
`fmt -check` i `validate` (bez poświadczeń i bez stanu).

## Wdrożenie przez GitHub Actions (po zgodzie)

Workflow `Deploy (Scaleway)` uruchamia się tylko ręcznie (`workflow_dispatch`) i w środowisku GitHub
`staging`/`production` — ustaw w nim wymaganego recenzenta. Sekrety środowiska: `SCW_ACCESS_KEY`,
`SCW_SECRET_KEY`, `SCW_DEFAULT_PROJECT_ID`, `TF_STATE_BUCKET` (bucket Object Storage na stan),
`TF_STATE_PASSPHRASE` (≥ 16 znaków, szyfrowanie stanu po stronie klienta). Kroki: rejestr →
obrazy z tagiem SHA → `tofu apply` → smoke test `/api/auth/status`. Lokalnie to samo robi
`./tofu.sh` z tymi samymi zmiennymi.

## Uruchomienie ręczne (po zgodzie)

1. Konto Scaleway, projekt, klucz API w zmiennych `SCW_ACCESS_KEY`, `SCW_SECRET_KEY`, `SCW_DEFAULT_PROJECT_ID` (nigdy w repo).
2. Zdalny, szyfrowany stan (np. Object Storage z `encrypt`) — stan zawiera hasło bazy i `SESSION_SECRET`.
3. Obrazy: `Dockerfile.go-service` (`SERVICE=...`) i `Dockerfile.web`, tag = SHA commita, push do `registry_endpoint`.
4. `tofu init`, `tofu plan -var-file=staging.tfvars`, przegląd kosztu, `tofu apply`.
5. W ZITADEL dodać redirect `https://<web>/api/auth/callback/zitadel` i wyłączyć Dev Mode dla produkcji.

## Otwarte decyzje

- Dostęp do bazy: publiczny endpoint z TLS (`sslmode=require`) vs Private Network dla kontenerów; ACL do zawężenia.
- `feedback-ops-api` trzyma potwierdzenia w pamięci (skalowanie do zera je czyści) do czasu decyzji o retencji.
- Własna domena i certyfikat.
