# ADR-0004: Ustrukturyzowane logi usług i prywatność

- Status: zaakceptowane
- Data: 2026-12-02

## Kontekst

Staging i produkcja (kroki 9–10 planu) wymagają logów i monitoringu, a dostawca hostingu nie jest jeszcze wybrany. PRD wymaga ochrony prywatności (NFR-06) i izolacji danych kont (NFR-07).

## Decyzja

- Każda usługa Go pisze logi JSON (`log/slog`) na stdout. Format ten zbiera kolektor logów każdego dostawcy, bez zależności od SDK.
- Jedna linia na żądanie zawiera: `service`, `request_id`, metodę, **wzorzec trasy** (np. `/api/v1/feedback/{feedbackId}`), status, rozmiar odpowiedzi i czas.
- **Nigdy nie logujemy** surowej ścieżki (identyfikatory w segmentach), query stringów, nagłówków (w tym `Authorization`) ani treści żądań i odpowiedzi, w tym komentarzy feedbacku.
- Sondy `/healthz` i `/readyz` są logowane na poziomie debug (`LOG_LEVEL=debug`), żeby nie zagłuszać logów.
- Panika w handlerze kończy się standardowym błędem 500 `INTERNAL` z `requestId`. Szczegóły i stos trafiają wyłącznie do logu, a proces działa dalej.
- Middleware jest powielone w każdej usłudze, a nie współdzielone, zgodnie z granicami z ADR-0001. Testy w każdej usłudze pilnują braku danych prywatnych w logach.

## Konsekwencje

- `request_id` łączy log usługi z odpowiedzią widzianą przez użytkownika i ze zgłoszeniem błędu.
- Retencja logów, alerty i metryki zostaną ustalone razem z wyborem hostingu.
