# ADR-0001: Monorepo i trzy granice usług

- Status: zaakceptowane jako kierunek bazowy
- Data: 2026-11-30
- Źródło: PRD 0.1 i plan budowy 0.1

## Kontekst

Produkt wymaga wspólnych kontraktów oraz trzech odrębnych obszarów odpowiedzialności. Na starcie osobne repozytoria zwiększyłyby koszt zmian przekrojowych; jedna aplikacja backendowa bez granic utrudniałaby niezależny build i wdrożenia usług.

## Decyzja

Używamy prywatnego monorepo. Zachowujemy trzy grube granice: Learning, Identity & Progress oraz Feedback & Product Ops. Każda usługa jest właścicielem swoich danych i kontraktów; inny serwis nie zapisuje bezpośrednio do jej bazy. WebApp i wspólne kontrakty są w tym samym repo. Każda usługa ma być budowana i wdrażana osobno.

Frontend Next.js/React z TypeScript i PostgreSQL + pgvector pozostają preferowanymi kierunkami z PRD, do potwierdzenia w odpowiednich implementacyjnych ADR-ach przed dodaniem stosu.

## Konsekwencje

- Zmiany kontraktów i konsumentów można przeglądać razem.
- CI musi jasno określać kontrolę dla każdego komponentu.
- Wspólny Git nie oznacza wspólnego runtime ani bezpośredniego dostępu do danych usług.
- Nie dodajemy kolejnych mikroserwisów bez wykazanej potrzeby.
