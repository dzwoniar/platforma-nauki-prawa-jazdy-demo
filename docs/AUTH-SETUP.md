# Logowanie w aplikacji web (ZITADEL, PKCE)

Logowanie jest opcjonalne (ADR-0005). Bez poniższych zmiennych aplikacja działa jako demo bez kont,
a panel „Konto” się nie pokazuje.

## Skonfigurowana instancja (dev)

- Issuer: `https://<twoja-instancja>.zitadel.cloud`
- Projekt `platforma-nauki-app`, Project ID `<project-id>` (audience API)
- Aplikacja web (Authentication Method **NONE** = klient publiczny, PKCE), Client ID `<client-id>`
- Gotowe wartości: `apps/web/.env.example`; dla API skopiuj komentarz z `infra/local/.env.example` (domyślnie puste, by lokalny stack i CI działały offline)

## Aplikacja w ZITADEL

- Typ: **Web**, metoda uwierzytelniania **PKCE** (w kreatorze „Other” nazywa się **NONE**) (bez sekretu klienta — sekretu nie tworzymy i nie przekazujemy).
- Redirect URI: `http://localhost:3000/api/auth/callback/zitadel` (lokalnie, wymaga Dev Mode) oraz docelowy adres `https://…/api/auth/callback/zitadel`.
- W ustawieniach tokenów aplikacji: **Auth Token Type = JWT** (Identity & Progress API weryfikuje podpis JWT).

## Zmienne aplikacji web (`apps/web`)

| Zmienna | Znaczenie |
| --- | --- |
| `OIDC_ISSUER` | Adres instancji, np. `https://<instancja>.zitadel.cloud` |
| `OIDC_CLIENT_ID` | Client ID aplikacji PKCE (nie jest tajny) |
| `OIDC_REDIRECT_URI` | Dokładnie ten sam adres co w ZITADEL |
| `OIDC_SCOPE` | `openid urn:zitadel:iam:org:project:id:<PROJECT_ID>:aud` — dodaje projekt do audience tokenu |
| `SESSION_SECRET` | Losowe ≥ 32 znaki (`openssl rand -base64 48`); trzymany w sekretach środowiska, nigdy w repo |
| `PROGRESS_API_BASE_URL` | Adres Identity & Progress API (domyślnie `http://127.0.0.1:8082`) |

Identity & Progress API: `OIDC_ISSUER` jak wyżej i `OIDC_AUDIENCE=<PROJECT_ID>`.

## Bezpieczeństwo

- Kod autoryzacyjny wymieniany jest po stronie serwera Next.js z weryfikatorem PKCE (S256); `state` sprawdzany w czasie stałym.
- Token dostępu leży w ciasteczku httpOnly, `SameSite=Lax`, zaszyfrowanym AES-256-GCM; JavaScript przeglądarki go nie widzi.
- Żądania zmieniające dane (import, usunięcie, wylogowanie) wymagają nagłówka `Origin` z tej samej domeny.
- Postęp demo trafia na konto tylko po kliknięciu „Przenieś postęp demo na konto”; import jest idempotentny.
