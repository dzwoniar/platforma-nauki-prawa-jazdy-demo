# ADR-0006: Darmowy hosting wersji testowej (Render + Neon)

- Status: zaakceptowane przez właściciela (2026-12-03: „przerób na darmowy wariant”)
- Zastępuje: część hostingową [ADR-0005](0005-hosting-and-authentication.md) (logowanie ZITADEL bez zmian)

## Kontekst

Właściciel nie ma budżetu na płatny hosting. Wersja testowa ma służyć recenzji treści i testom, nie ruchowi produkcyjnemu.

## Decyzja

- **Render, plan Free, region Frankfurt:** cztery usługi Docker (web + 3 API) z `render.yaml` (Blueprint). Wdrożenie ręczne (`autoDeploy: false`).
- **Neon, plan Free, region AWS Frankfurt:** PostgreSQL dla historii postępu (`DATABASE_URL`, `sslmode=require`).
- **ZITADEL Cloud (plan darmowy, UE):** jak w ADR-0005.
- Szkic Scaleway (`infra/scaleway/`, workflow „Deploy (Scaleway)”) zostaje jako płatna opcja na później; niczego nie uruchamia sam.

## Konsekwencje i ograniczenia

- Usługi Free usypiają po ok. 15 min bezczynności; pierwsze wejście trwa do minuty. Web czeka na API do `UPSTREAM_TIMEOUT_MS` (60 s na Render, lokalnie domyślnie 3–10 s).
- Godziny darmowych instancji są wspólne dla konta Render (ok. 750 h/mies.); uśpione usługi ich nie zużywają, więc wystarcza to przy małym ruchu.
- Darmowe usługi nie korzystają z sieci prywatnej — web łączy się z API przez publiczne adresy `https://…onrender.com`.
- Neon Free: 512 MB i usypianie bazy; bez gwarancji kopii zapasowych na poziomie produkcyjnym — nie przechowujemy tam niczego, czego utrata byłaby krytyczna, dopóki nie zapadnie decyzja o produkcji.
- `feedback-ops-api` zapisuje potwierdzenia w tej samej bazie Neon (`DATABASE_URL` przejęte z usługi postępu), więc uśpienie ich nie czyści; komentarze nie są zapisywane (patrz MILESTONES).
- Darmowe limity i warunki trzeba potwierdzić na stronach dostawców przed założeniem kont; zmiana warunków = powrót do decyzji.
