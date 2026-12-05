# ADR-0005: Hosting w UE (Scaleway) i logowanie (ZITADEL)

- Status: zaakceptowane przez właściciela
- Data: 2026-12-02
- Porównanie: [hosting-auth-options](../decisions/hosting-auth-options.md)

## Decyzja

- Hosting: **Scaleway** w regionie UE (Paryż, Amsterdam lub Warszawa). Zarządzany PostgreSQL z pgvector i backupami, a web i usługi Go jako kontenery.
- Logowanie: **ZITADEL Cloud** z regionem danych w UE. Obsługuje e-mail/hasło i Google przez OIDC.
- Budżet pilotażu (staging + produkcja): **do ok. 30 €/mies.** Wybieramy najmniejsze instancje, a staging uruchamiamy tylko na czas testów.

## Konsekwencje

- Usługi weryfikują tokeny OIDC standardowo (issuer, audience, JWKS), bez SDK dostawcy. Zmiana dostawcy logowania wymaga tylko zmiany konfiguracji.
- `account_id` w danych postępu to `sub` z tokenu ZITADEL.
- Założenie kont, płatności i wdrożenie produkcyjne wykonuje albo zatwierdza właściciel. Agent przygotowuje konfigurację i instrukcje.
- Ceny trzeba potwierdzić przed zakupem. Jeśli koszt przekroczy budżet, wracamy do decyzji.
