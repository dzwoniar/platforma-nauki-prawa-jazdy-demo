# Hosting w UE i logowanie: opcje do decyzji

- Status: **zdecydowane 2026-12-02: opcja A (ADR-0005)**
- Data: 2026-12-02
- Źródło wymagań: PRD (e-mail/hasło i Google, dane w UE, NFR-05..07), plan (Postgres + pgvector, backupy, staging i produkcja, porównanie 2–3 dostawców).

Ceny pochodzą z publicznych stron z grudnia 2026 i serwisów porównawczych. **Przed zakupem trzeba je potwierdzić na stronie dostawcy.** Agent niczego nie kupuje ani nie zakłada kont.

## Co musimy hostować

- web (Next.js);
- 3 usługi Go (kontenery z `Dockerfile.go-service`);
- PostgreSQL 16+ z `pgvector`;
- codzienne backupy;
- osobne środowiska staging i produkcja;
- logowanie OIDC (e-mail/hasło i Google).

Usługi są bezstanowe i logują JSON na stdout (ADR-0004), więc pasują do każdego hostingu kontenerów.

## Opcje

| | A. Scaleway + ZITADEL Cloud | B. Supabase (+ hosting kontenerów) | C. Hetzner VPS (samodzielnie) |
| --- | --- | --- | --- |
| Siedziba / region danych | Francja; Paryż, Amsterdam, Warszawa | firma z USA; region UE (Frankfurt, infrastruktura AWS) | Niemcy / Finlandia |
| Postgres + pgvector | zarządzany, pgvector wspierany | zarządzany, pgvector wspierany | samodzielna instalacja |
| Logowanie | ZITADEL (OIDC, wybór regionu danych UE) | Supabase Auth w pakiecie | samodzielny Keycloak |
| Backupy | w usłudze | w usłudze | do zbudowania |
| Orientacyjny koszt pilota | DB od ok. 0,01 €/h; ZITADEL Free do 100 aktywnych użytkowników dziennie; kontenery wg zużycia | Pro od 25 $/mies. + compute; 100 tys. MAU w cenie | najtańszy sprzęt, najwięcej pracy |
| Praca operacyjna | niska | najniższa dla DB i auth, kontenery osobno | wysoka (aktualizacje, backupy, monitoring) |
| Ryzyko | dwóch dostawców | US CLOUD Act; mocniejsze uzależnienie (Auth + DB) | jedna osoba odpowiada za bezpieczeństwo serwera |

## Rekomendacja agenta

**A (Scaleway + ZITADEL)** daje dane i firmy w UE, zarządzaną bazę z pgvector i backupami oraz standardowe OIDC, które pozwala w przyszłości zmienić dostawcę logowania bez przepisywania usług. **B** jest najszybsza do uruchomienia, jeśli suwerenność danych w UE nie musi obejmować firmy dostawcy. **C** odradzam przy jednoosobowym zespole.

## Co odblokuje decyzja

- DEMO-04 i DATA-01 przez API: endpointy importu, eksportu i usuwania historii z weryfikacją tokenu OIDC. Magazyn danych jest już gotowy (M4).
- Staging z syntetycznymi danymi, budżet wydajności na prawdziwej sieci, HSTS, retencja logów i backupów.

## Źródła

- [Scaleway — Managed Databases](https://www.scaleway.com/en/database/), [cennik](https://www.scaleway.com/en/pricing/managed-databases/)
- [ZITADEL — cennik](https://zitadel.com/pricing), [ZITADEL Cloud](https://zitadel.com/zitadel-cloud)
- [Supabase — cennik](https://supabase.com/pricing)
- [Porównanie Clerk/Auth0 (rezydencja danych w UE)](https://www.highcircl.com/en/blog/clerk-vs-auth0)
