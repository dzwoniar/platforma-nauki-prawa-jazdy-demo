# Platforma Nauki Prawa Jazdy — Product Requirements Document

| Field | Value |
|---|---|
| Project | Platforma Nauki Prawa Jazdy (nazwa robocza) |
| Version | 0.1 |
| Date | 2026-11-30 |
| Author | Właściciel produktu / Founder (do uzupełnienia) |
| Status | Draft |

## 1. Overview / Problem Statement

Kandydaci na kierowców często uczą się z pytań i materiałów, które słabo wyjaśniają, jaki problem trzeba rozwiązać i dlaczego dana odpowiedź jest poprawna. W efekcie zapamiętują konkretne pytania zamiast rozumieć reguły i stosować je w nowych sytuacjach drogowych. Produkt ma być wydajną WebAppą, która łączy wierną prezentację oficjalnego pytania z oddzielnym, prostym opracowaniem tekstowym i — tam, gdzie pomaga — wizualnym, animowanym lub audio. Pierwszy zakres treści obejmuje kat. B i C oraz praktyczne przygotowanie do C+E; diagnoza rynku i wybór przyszłego segmentu pozostają otwarte.

Zakres C+E wymaga odrębnego modelu od teorii: WORD Warszawa podaje, że dla C+E egzamin teoretyczny nie obowiązuje, a państwowy egzamin obejmuje część praktyczną. Materiały C+E będą więc przygotowywać do praktycznych zadań i bezpiecznego zastosowania zasad, nie symulować nieistniejącego testu teoretycznego. Szczegóły egzaminu i materiały trzeba okresowo weryfikować u właściwych źródeł. [WORD Warszawa — egzamin kat. C+E](https://word.waw.pl/egzaminy/egzamin-na-prawo-jazdy/kategorie-prawa-jazdy/kat-ce)

## 2. Goals and Non-Goals

**Goals:**

- Pomóc kursantowi rozpoznać problem w pytaniu, wyjaśnić regułę własnymi słowami i zastosować ją w nowej sytuacji bez podpowiedzi.
- Udostępnić mały, wartościowy zestaw materiałów dla kat. B, C i praktycznego C+E oraz rozwijać go iteracyjnie na podstawie użycia i feedbacku.
- Umożliwić bezpłatne rozpoczęcie nauki bez konta, lokalny zapis postępu i opcjonalne przeniesienie go do konta.
- Pozwolić użytkownikowi wybrać kategorię i temat, a jednocześnie pokazywać rekomendacje oparte na celu, wynikach indywidualnych i statystykach zbiorczych.
- Utworzyć kontrolowaną pętlę feedbacku: szybkie zgłoszenie → analiza → precyzyjna pozycja backlogu → propozycja zmiany → akceptacja właściciela produktu.
- Utrzymać wydajność i responsywność jako priorytet doświadczenia użytkownika; efektywność nauki i bezpieczeństwo są ważniejsze niż sama liczba sesji lub kliknięć.

**Non-Goals (v1):**

- Aplikacje natywne w App Store lub Sklepie Play.
- Nauka w pełni offline w pierwszej wersji.
- Pełna baza pytań dla wszystkich kategorii prawa jazdy; zaczynamy od ograniczonego zestawu dla B, C i C+E.
- Automatyczne publikowanie przez AI zmian w oficjalnych treściach, bazie wiedzy lub kodzie produkcyjnym.
- SEO jako główne kryterium sukcesu pierwszej wersji.
- Ustalony model płatności, konkretne ceny lub komercyjny program nagród.

## 3. Target Users

**Użytkownik prototypu / Customer Zero:** Właściciel produktu, który ma doświadczenie z nauką na kat. B i obecnie uczy się C/C+E. Korzysta z istniejącej bazy podczas samodzielnych sesji, zauważa jej niejasne pytania i może dostarczać bieżące przykłady frustracji oraz oceniać alternatywne opracowania. To perspektywa założyciela i punkt startowy do prototypu, nie dowód na potrzeby całego rynku.

**Przyszli kursanci:** Osoby uczące się do kat. B i C oraz osoby przygotowujące się praktycznie do C+E. Segment startowy, poziom komfortu technologicznego, skala użycia i priorytet między rynkiem masowym a zawodowym wymagają walidacji.

**Właściciel produktu / administrator:** Osoba przeglądająca zgłoszenia i backlog, weryfikująca źródła, zatwierdzająca lub odrzucająca propozycje zmian oraz monitorująca skutki wdrożeń.

## 4. Jobs to Be Done

| ID | Job | Priority |
|---|---|---|
| JTBD-01 | Kiedy napotykam niejasne pytanie lub regułę, chcę zrozumieć problem i uzasadnienie odpowiedzi, żebym umiał wyjaśnić je własnymi słowami i zastosować w podobnej sytuacji. | P0 |
| JTBD-02 | Kiedy reguła jest opisana abstrakcyjnie, chcę zobaczyć lub usłyszeć konkretną sytuację drogową, żebym powiązał ją z działaniem za kierownicą. | P0 |
| JTBD-03 | Kiedy pytanie lub wyjaśnienie mnie frustruje, chcę szybko zgłosić, co jest niejasne, i ocenić nowe opracowanie, żebym mógł sprawdzić, czy pomaga mi zrozumieć regułę. | P0 |
| JTBD-04 | Kiedy wydaje mi się, że rozumiem regułę, chcę sprawdzić ją na nowym przykładzie, żebym wiedział, czy umiem zastosować ją bez podpowiedzi. | P0 |
| JTBD-05 | Kiedy mam ograniczony czas na naukę, chcę wiedzieć, które reguły nadal sprawiają mi trudność, żebym skupił się na tym, czego jeszcze nie rozumiem. | P1 |

## 5. Functional Requirements

### Konto, demo i postęp

- **AUTH-01:** Użytkownik może utworzyć konto i zalogować się przez e-mail z hasłem lub Google.
- **DEMO-01:** Użytkownik może bezpłatnie rozpocząć demo i naukę bez logowania.
- **DEMO-02:** Postęp w trybie demo jest zapisywany lokalnie w przeglądarce.
- **DEMO-03:** Po zalogowaniu użytkownik może dobrowolnie przenieść lokalny postęp do konta, pominąć import i wrócić do niego później albo z niego zrezygnować. Import nie jest warunkiem korzystania z konta.
- **DEMO-04:** Import nie nadpisuje historii konta. Zdarzenia nauki są scalane i import można bezpiecznie ponowić bez tworzenia duplikatów. Dane lokalne pozostają do czasu potwierdzenia udanego importu.
- **DATA-01:** Użytkownik może podejrzeć, pobrać i usunąć historię nauki oraz swój feedback.

### Kategorie, diagnoza i rekomendacje

- **CAT-01:** Użytkownik wybiera kategorię B, C lub C+E, a następnie temat i materiał. C+E oznacza praktyczne przygotowanie, nie oficjalny egzamin teoretyczny.
- **DIAG-01:** Aplikacja proponuje dobrowolny quiz diagnostyczny, wyjaśniając jego wartość dla skuteczności nauki i oszczędzania czasu. Quiz pomaga ustalić kategorię, cel/termin, obszary do opanowania, poziom startowy oraz preferowane formy nauki.
- **DIAG-02:** Użytkownik może pominąć diagnozę i rozpocząć naukę; pominięcie nie blokuje wyboru kategorii ani tematu.
- **REC-01:** Aplikacja pokazuje rekomendowane tematy i formę kolejnego ćwiczenia na podstawie celu, wyników tej osoby oraz statystyk zbiorczych. Użytkownik może wybrać inny temat lub formę.
- **REC-02:** Użytkownik może wyłączyć udział swoich danych w ulepszaniu rekomendacji zbiorczych; jego własna historia pozostaje przypisana do konta i służy personalizacji dla niego.

### Materiały i nauka

- **CONT-01:** Oficjalne pytanie, źródło i wersja są oddzielone od adaptacyjnego opracowania edukacyjnego. Oryginał jest prezentowany w formie wiernej źródłu; warstwa objaśniająca nie zmienia po cichu pytania ani zatwierdzonej odpowiedzi.
- **CONT-02:** Każdy materiał oznaczony jako oficjalny ma źródło i wersję. Nowe objaśnienie wymaga merytorycznej weryfikacji przed udostępnieniem jako potwierdzonej wiedzy.
- **LEARN-01:** Prototyp umożliwia porównanie trybu „najpierw spróbuj odpowiedzieć” z trybem „najpierw zobacz wyjaśnienie”; ostateczna domyślna kolejność zależy od wyników testów.
- **LEARN-02:** Użytkownik może uczyć się przez dostępne formy wyjaśnienia: tekst, obraz/schemat, animację lub audio. Kluczowa wiedza nie jest dostępna wyłącznie w jednym medium.
- **LEARN-03:** Po nauce użytkownik może wybrać sprawdzenie rozumienia przez nowe pytanie/sytuację albo własne wyjaśnienie. Aplikacja może wskazać rekomendowaną formę, ale użytkownik zachowuje wybór.
- **LEARN-04:** Wynik odpowiedzi i oznaczenie „nadal nie rozumiem” wpływają na powrót do trudnych reguł i rekomendacje kolejnych ćwiczeń.
- **LEARN-05:** Quizy mogą porównywać formy prezentacji oraz sposób sprawdzania wiedzy, aby dopasować rekomendacje do danej osoby i oceniać ich skuteczność ogółem.

### Feedback i zaplecze produktu

- **FEED-01:** Użytkownik może szybko oznaczyć materiał jako pomocny, niejasny lub błędny bez obowiązkowego formularza. Komentarz i dodatkowe szczegóły są opcjonalne. Dokładne formaty załączników pozostają do ustalenia.
- **FEED-02:** Aplikacja od razu potwierdza przyjęcie zgłoszenia i udostępnia jego status.
- **FEED-03:** Aplikacja dziękuje za feedback. Punkty, ochrona serii, kody rabatowe i darmowy miesiąc dla znajomego są hipotezami do testu, nie zatwierdzonymi elementami pierwszej wersji.
- **OPS-01:** API szybko przyjmuje feedback; analiza przez agentów działa asynchronicznie w tle.
- **OPS-02:** Agent wyszukuje powiązane materiały i źródła w kontrolowanej bazie wiedzy/RAG, a następnie tworzy konkretną pozycję backlogu: ścieżka API/endpoint, serwis lub komponent, objaw, dowody/źródła, hipoteza przyczyny z poziomem pewności, rekomendacja, priorytet, kryteria akceptacji i brakujące informacje.
- **OPS-03:** Agent może przygotować propozycję zmiany treści, procesu lub kodu. Propozycja kodu jest izolowana od produkcji i zawiera wyniki testów. Właściciel produktu zatwierdza zmianę przed scaleniem lub publikacją; system zapisuje audyt i umożliwia wycofanie.
- **OPS-04:** Jeśli źródła lub testy są niewystarczające, agent uzupełnia backlog o brakujące dowody i nie publikuje zmiany.

## 6. Non-Functional Requirements

- **NFR-01 Responsywność:** WebApp działa w przeglądarce na komputerze i telefonie. Projekt jest desktop-first; układ mobilny w przeglądarce pozostaje obsługiwany. Aplikacje natywne są poza v1.
- **NFR-02 Dostępność:** Użytkownik wybiera formę odbioru treści. Audio i animacje mają tekstową alternatywę, a kluczowe ścieżki są dostępne z klawiatury. Ruchome elementy nie mogą być jedynym nośnikiem informacji.
- **NFR-03 Wydajność:** Priorytetem jest szybki dostęp do pytania i responsywność interfejsu. Ciężkie audio/obrazy/animacje są kompresowane i ładowane na żądanie. Lekki wskaźnik ładowania, postępu i błędu nie może sprawiać wrażenia zawieszenia. Robocze progi 2 s dla ekranu nauki i 200 ms dla widocznej reakcji pozostają do potwierdzenia na urządzeniach i sieci docelowej. Jako zewnętrzne punkty odniesienia do oceny wydajności można użyć Core Web Vitals: LCP ≤2,5 s, INP <200 ms, CLS <0,1; nie są one celem SEO v1. [Google Search Central — Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals)
- **NFR-04 Sieć:** Pierwsza wersja wymaga połączenia z internetem; pełna nauka offline jest odroczona. Odpowiedź wysłana podczas krótkiej utraty sieci jest zachowana lokalnie, oznaczona jako oczekująca na synchronizację i wysyłana ponownie.
- **NFR-05 Trwałość danych:** Historia zalogowanego użytkownika jest przypisana do konta i synchronizowana. Historia demo jest lokalna dla przeglądarki; komunikat demo wyjaśnia, że wyczyszczenie danych przeglądarki lub zmiana urządzenia może uniemożliwić jej odzyskanie.
- **NFR-06 Prywatność:** Dane do rekomendacji ogólnych są wykorzystywane jako statystyki zagregowane bez ujawniania historii konkretnych osób; użytkownik może wyłączyć taki udział. Dostęp do własnych danych, pobranie i usunięcie powinny być dostępne w produkcie.
- **NFR-07 Bezpieczeństwo:** Dane kont i sesji są izolowane. Zmiany treści/kodu przez agentów wymagają zatwierdzenia, są audytowalne i odwracalne. Szczegóły modelu autoryzacji serwis-serwis wymagają projektu technicznego.
- **NFR-08 Wiarygodność:** Gdy brak zweryfikowanego źródła, wyjaśnienie jest oznaczone jako wymagające weryfikacji i nie jest prezentowane jako potwierdzona reguła.

## 7. User Flows

### Flow 1 — Nauka w demo lub na koncie

1. Użytkownik otwiera bezpłatne demo bez logowania albo loguje się na konto.
2. Aplikacja proponuje quiz diagnostyczny i informuje o korzyści; użytkownik przechodzi go albo pomija.
3. Użytkownik wybiera kategorię i temat; aplikacja wyświetla również rekomendację zgodną z jego celem i wynikami.
4. Użytkownik wybiera kolejność pracy: próba odpowiedzi lub najpierw opracowanie (porównanie zachowania w prototypie).
5. Oryginalne pytanie pozostaje wierne źródłu. Użytkownik korzysta z dostępnego tekstu, schematu, animacji lub audio.
6. Użytkownik sprawdza zrozumienie nową sytuacją lub własnym wyjaśnieniem.
7. Aplikacja zapisuje wynik, oznaczenie niezrozumienia i aktualizuje rekomendację.
8. Błąd sieci zachowuje odpowiedź lokalnie i wyświetla status synchronizacji.

### Flow 2 — Dobrowolne przeniesienie postępu demo

1. Użytkownik zakłada konto lub loguje się.
2. Aplikacja pokazuje krótkie podsumowanie lokalnego postępu i opcje: przenieś teraz, pomiń i wróć później, nie przenoś.
3. Jeśli użytkownik wybierze import, serwer dodaje brakujące zdarzenia bez nadpisywania historii konta.
4. Jeśli import się powiedzie, aplikacja potwierdza liczbę przeniesionych wpisów; jeśli wystąpi błąd, zachowuje lokalne dane i pozwala bezpiecznie ponowić import.
5. Przy pominięciu lub rezygnacji konto działa normalnie, a lokalny postęp pozostaje w przeglądarce.

### Flow 3 — Feedback do zaakceptowanej zmiany

1. Użytkownik jednym działaniem oznacza materiał lub dopisuje opcjonalny komentarz.
2. API potwierdza przyjęcie; status zgłoszenia jest widoczny, analiza trwa w tle.
3. Agent wyszukuje źródła i tworzy precyzyjny wpis backlogu z endpointem, komponentem, dowodami, hipotezą i kryteriami akceptacji.
4. Właściciel produktu przegląda propozycję i jej uzasadnienie. Zmiana kodu jest testowana w izolacji.
5. Po akceptacji zmiana może zostać scalona/publikowana, a status zgłoszenia aktualizuje się. Brak dowodów lub nieudane testy pozostawiają zmianę niewdrożoną i wymagają uzupełnienia backlogu.

## 8. Design and Technical Constraints

- **Produkt:** WebApp, desktop-first, responsywna przeglądarka mobilna; online w pierwszej wersji. Brak natywnych aplikacji i pełnego trybu offline.
- **Frontend:** proponowany Next.js/React z TypeScript. Interaktywne komponenty powinny być dołączane tylko tam, gdzie są potrzebne; dokumentacja Next.js opisuje serwerowe i klienckie komponenty oraz ładowanie części UI po stronie serwera. [Next.js — Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- **Design system:** proponowane Tailwind CSS + shadcn/ui. shadcn/ui dostarcza otwarty kod komponentów, który można dostosować do własnego systemu. Konkretne kolory, typografia i inspiracje wizualne pozostają TBD. [shadcn/ui — Introduction](https://ui.shadcn.com/docs)
- **Backend i języki:** preferencja dla Go tam, gdzie daje lepszy efekt dla danego serwisu. Python tylko w komponentach (np. AI/RAG/analityka), w których biblioteki lub integracje zapewniają wykazaną przewagę. C nie jest warstwą domyślnego zarządzania pamięcią; dopuszczalny wyłącznie po profilowaniu i porównaniu korzyści z kosztem utrzymania. Go już zarządza pamięcią przez runtime; interoperacyjność C/cgo wprowadza dodatkowe ograniczenia. [Go — GC guide](https://go.dev/doc/gc-guide) · [Go FAQ — cgo](https://go.dev/doc/faq)
- **Architektura usług:** preferowane mikroserwisy o trzech początkowych granicach: Learning; Identity & Progress; Feedback & Product Ops. Każda usługa ma własne, opisane API i odpowiedzialność za swoje dane. Ścieżki API muszą być na tyle jawne, aby agent mógł wskazać endpoint i komponent w backlogu.
- **Dane i wyszukiwanie:** PostgreSQL + pgvector jako domyślna baza relacyjna i wektorowa; osobna baza wektorowa dopiero po pomiarach. pgvector obsługuje dokładne i przybliżone wyszukiwanie najbliższych wektorów; PostgreSQL ma też wyszukiwanie pełnotekstowe. [pgvector](https://github.com/pgvector/pgvector) · [PostgreSQL Full Text Search](https://www.postgresql.org/docs/current/textsearch-intro.html)
- **Pliki multimedialne:** większe pliki w magazynie obiektowym, dystrybuowane przez CDN i ładowane na żądanie. Dostawca TBD.
- **Przepływ agentów:** API szybko potwierdza feedback; analiza pracuje asynchronicznie w tle. Technologia kolejki/zadań TBD. Zmiany kodu nie są publikowane przez agenta bez akceptacji.
- **Hosting:** dostawca i dokładny region TBD. Preferowany region UE z uwagi na konta, historię nauki i feedback; wybór oraz lokalizacje kopii zapasowych należy ustalić przed testami z użytkownikami.
- **Źródła oficjalne:** zanim pytania lub multimedia Ministerstwa Infrastruktury zostaną wykorzystane komercyjnie albo zmodyfikowane, należy zweryfikować warunki licencji i redystrybucji. Wątpliwość wskazano w załączonym raporcie i pozostaje otwarta.

## 9. Edge Cases and Error Handling

| Scenario | Expected Behavior |
|---|---|
| Sieć znika przy wysyłaniu odpowiedzi | Zachować odpowiedź lokalnie, pokazać oczekiwanie na synchronizację i ponowić wysłanie po odzyskaniu połączenia. |
| Audio lub animacja nie ładuje się | Decyzja otwarta; rekomendacja: tekstowa alternatywa pozostaje dostępna, komunikat o stanie i możliwość ponowienia. |
| Wybrany temat nie ma materiałów | Poinformować o braku treści, przyjąć prośbę o opracowanie i podsunąć dostępny temat. |
| AI nie może potwierdzić wyjaśnienia źródłem | Oznaczyć wyjaśnienie jako wymagające weryfikacji; dodać wpis do backlogu; nie pokazywać jako potwierdzonej reguły. |
| Agent nie potrafi znaleźć przyczyny lub testy zmiany nie przechodzą | Wpisać endpoint/komponent, dowody, hipotezę i brakujące informacje do backlogu; nie wdrażać zmiany. |
| Użytkownik importuje postęp do konta z istniejącą historią | Import wyłącznie po wyborze użytkownika; scalić historię bez nadpisywania; identyfikatory zdarzeń zapobiegają duplikatom przy ponowieniu. |
| Użytkownik pomija albo odrzuca import | Konto działa bez importu; lokalne dane nie są usuwane przez tę decyzję. |
| Brak historii lub diagnoza pominięta | Pozwolić wybrać temat ręcznie; rekomendacje mogą być ograniczone do dostępnych sygnałów i pozostają opcjonalne. |
| Materiał nie ma źródła lub wersji | Nie publikować jako potwierdzonej oficjalnej wiedzy; utworzyć zadanie do weryfikacji. |

## 10. Success Metrics

| Metric | Definition / Initial Benchmark |
|---|---|
| Transfer wiedzy — metryka główna | Odsetek uczestników, którzy po nauce własnymi słowami opisują problem i poprawnie rozwiązują nową sytuację bez podpowiedzi. Próg sukcesu ustalić po pomiarze bazowym. |
| Czas do zastosowania reguły | Mediana czasu do poprawnego rozwiązania nowej sytuacji, porównana z obecną metodą/bazą użytkownika. Liczy się tylko razem z poprawnością i bezpieczeństwem; cel liczbowy po baseline. |
| Weryfikacja treści | 100% materiałów przedstawianych jako oficjalne ma źródło i wersję; nowe objaśnienia przechodzą review przed publikacją. |
| Potwierdzanie feedbacku | 100% poprawnie przyjętych zgłoszeń otrzymuje potwierdzenie i identyfikowalny status. |
| Wydajność WebApp | Monitorować LCP, INP, CLS na trasach nauki oraz czas odpowiedzi kluczowych interakcji. Początkowe cele techniczne są robocze i wymagają pomiaru na docelowych urządzeniach/sieciach. Google podaje dobre progi Core Web Vitals: LCP ≤2,5 s, INP <200 ms i CLS <0,1. [Google Search Central](https://developers.google.com/search/docs/appearance/core-web-vitals) |
| Personalizacja | Sprawdzać, czy rekomendowana kategoria/forma pomaga szybciej osiągnąć poprawne zastosowanie reguły; porównywać wybór rekomendacji z ręcznym wyborem. Progi i okres obserwacji TBD. |

## 11. Open Questions

1. Jaka nazwa produktu zastąpi nazwę roboczą Platforma Nauki Prawa Jazdy?
2. Który segment poza Customer Zero jest najlepszy do walidacji rynkowej: B, C/C+E czy zawodowy profil łączony?
3. Jaka jest liczba i zawartość pierwszego małego zestawu pytań oraz kolejność kategorii B, C i C+E?
4. Jakie są dokładne warunki komercyjnego wykorzystania, redystrybucji i modyfikacji pytań, zdjęć i filmów Ministerstwa Infrastruktury?
5. Kto zweryfikuje prawnie i merytorycznie materiały, w szczególności praktyczne treści C+E i aktualne kryteria WORD?
6. Który hosting i region UE zostaną wybrane? Gdzie będą przechowywane kopie zapasowe?
7. Jaki dostawca obsłuży e-mail/hasło i Google login; jakie będą szczegóły autoryzacji między usługami?
8. Jaka kolejka/asynchroniczny system zadań obsłuży analizę feedbacku i propozycje zmian?
9. Jakie docelowe urządzenia i warunki sieci będą podstawą testowania progów wydajności?
10. Jaki tekstowy fallback będzie używany, gdy audio lub animacja nie zadziała?
11. Czy feedback w v1 obsłuży tylko szybką reakcję i komentarz, czy także załączniki/obraz/audio?
12. Które nagrody feedbackowe warto testować: punkty, odznaki, ochrona serii, rabat lub darmowy dostęp dla znajomego? Model płatności i ceny są nierozstrzygnięte.
13. Jakie produkty i interfejsy będą referencją dla stylu? Founder zapowiedział dostarczenie przykładów później.
14. Jaki benchmark transferu wiedzy ustalić po pomiarze bazowym i ilu uczestników zaangażować w pierwszą walidację?
15. Które dane i sygnały zachowania są niezbędne do personalizacji, jak długo są przechowywane i jak dokładnie działa ustawienie wyłączenia agregacji?
16. Kiedy rozpocząć prace nad trybem offline i które materiały mają być dostępne offline jako pierwsze?
