# Proces przygotowania materiału

Materiał trafia do kursanta wyłącznie jako `published`. Learning API nie serwuje innych statusów, a walidacja w CI odrzuca opublikowany materiał bez źródła, recenzji i potwierdzonych praw.

## Styl: jak dla 5-latka (KISS)

Decyzja właściciela: uczymy prostym językiem, nie urzędowym. Dotyczy odpowiedzi, wyjaśnień i ćwiczeń (treść przepisu cytujemy dosłownie).

- Krótkie zdania, jedno zdanie = jedna myśl.
- Słowa z życia: „prosto”, nie „na wprost”; „auto”, nie „pojazd silnikowy”; „przepuść”, nie „ustąp pierwszeństwa” (termin można podać raz, w nawiasie).
- Najpierw zasada w jednym zdaniu, potem „co robisz” w krokach 1–2–3.
- Precyzja bez żargonu: zawsze napisz, kiedy zasada działa, a kiedy nie (wyjątki).
- Informacja zwrotna: „Dobrze.” / „Nie.” i jedno, dwa zdania dlaczego.

## Kroki

1. **Szkic.** Z katalogu `tools/content` uruchom:

   ```bash
   npm run new -- --id b-temat-01 --category B --topic temat --mode theory
   ```

   Polecenie tworzy `content/packages/<b|c|c-e>/<id>.json` ze statusem `draft` i pustymi polami źródła, recenzji i praw. Nigdy nie nadpisuje istniejącego pliku. Dla C+E tryb jest zawsze `practical-preparation`.

2. **Treść i źródło.** Autor uzupełnia `source` (nazwa, wersja, adres, data sprawdzenia), wierną treść źródłową (`officialContent`), zatwierdzoną odpowiedź (`officialAnswer`) i wyjaśnienie (`explanation`). Treść źródłową przepisujemy wiernie, bez parafrazy. Wyjaśnienie jest naszym opracowaniem. Opcjonalnie dodaje `transferCheck` — nową sytuację (`scenario`), pytanie (`question`) i 2–4 opcje `{id, text, correct, feedback}` z dokładnie jedną poprawną; to także nasze opracowanie, sprawdzane przez recenzenta razem z wyjaśnieniem. Opcjonalnie `title` (krótki tytuł lekcji, do 80 znaków, prostym językiem) i `illustration` (klucz rysunku sytuacji z `apps/web/src/components/learn/illustrations.tsx`; nieznany klucz pokazuje zwykłe skrzyżowanie). W wyjaśnieniu kroki zapisujemy jako „1. …”, a ostrzeżenia jako akapit „Uwaga: …” / „Wyjątek: …” / „Najczęstszy błąd: …” — ekran lekcji pokazuje je jako ponumerowane kroki i żółte ramki.

3. **Review merytoryczne.** Recenzent czyta szkice na stronie `/podglad` (tylko po zalogowaniu i tylko konta z listy `CONTENT_REVIEWER_SUBS`; wymaga `CONTENT_PREVIEW_TOKEN` ≥ 32 znaki w Learning API i web — bez tego strona nie istnieje). Recenzent zmienia status na `review`, sprawdza zgodność ze źródłem i ustawia `reviewStatus: verified` (albo `rejected`), `reviewer` i `reviewedAt`.

4. **Prawa.** Osoba odpowiedzialna za prawa uzupełnia `rightsReview` (`status: cleared`, podstawa, kto i kiedy). Bez `cleared` publikacja jest niemożliwa.

5. **Publikacja.** Właściciel produktu zmienia `status` na `published` w PR. CI uruchamia `npm run validate`, a dopiero merge publikuje materiał.

6. **Wycofanie.** Status `withdrawn` usuwa materiał z API bez kasowania historii w Git.

## Kontrola postępu

```bash
npm run readiness
```

Raport pokazuje każdy materiał, jego status i listę braków do publikacji. Niczego nie zmienia ani nie publikuje.

`npm run validate`, uruchamiane też w CI, sprawdza schemat, unikalność `id` i zgodność nazwy pliku z `id`.

## Bramki przed pierwszym materiałem

Zanim powstanie pierwszy prawdziwy szkic, właściciel musi zatwierdzić zakres tematów, recenzenta merytorycznego oraz podstawę prawną korzystania ze źródeł (np. licencję na materiały MI). Materiały C+E przygotowujemy samodzielnie albo na licencji.
