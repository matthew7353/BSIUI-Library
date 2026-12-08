# Szczegóły implementacji – Biblioteka (Zadanie 06 – SQL Injection)

Dokument opisuje, jak zrealizowano projekt z [HLD.md](HLD.md): technologie, strukturę kodu,
wszystkie zapytania SQL w obu wariantach, przepływ danych, scenariusze ataków i znane
ograniczenia. Instrukcja uruchomienia jest w [README.md](../README.md).

## 1. Technologie i wersje

| Warstwa   | Technologia                        | Wersja (sprawdzona)      |
|-----------|------------------------------------|--------------------------|
| Baza      | PostgreSQL (`postgres:17-alpine`)  | 17.12                    |
| Backend   | Python                             | 3.14                     |
|           | FastAPI                            | 0.165                    |
|           | Pydantic                           | 2.14                     |
|           | psycopg (sterownik PostgreSQL)     | 3.3 (`psycopg[binary]`)  |
|           | Uvicorn                            | 0.56                     |
| Frontend  | React                              | 19                       |
|           | React Router                       | 7                        |
|           | Vite (+ `@vitejs/plugin-react`)    | 8                        |

Świadomie nie użyto ORM-a (np. SQLAlchemy). Zapytania są pisane ręcznie, żeby różnica
między wariantami była widoczna wprost w kodzie.

## 2. Struktura repozytorium

```
BSIUI-Library/
├── docker-compose.yml                # kontener PostgreSQL + montowanie init.sql
├── .claude/launch.json               # konfiguracja serwerów dla podglądu w Claude Code
├── backend/
│   ├── requirements.txt
│   ├── db/init.sql                   # schemat + dane testowe (idempotentny)
│   └── app/
│       ├── main.py                   # aplikacja FastAPI, handler błędów, routery
│       ├── config.py                 # DATABASE_URL
│       ├── db.py                     # otwieranie połączenia
│       ├── errors.py                 # AppError + handler (zwraca detail i sql)
│       ├── schemas.py                # modele Pydantic
│       ├── validation.py             # parse_id() – walidacja identyfikatorów
│       ├── dependencies.py           # wybór repozytorium na podstawie ?safe=
│       ├── routers/
│       │   ├── health.py             # GET /api/health
│       │   ├── auth.py               # POST /api/auth/login
│       │   ├── categories.py         # GET /api/categories
│       │   └── books.py              # GET /api/books, GET /api/books/{id}
│       └── repositories/
│           ├── base.py               # interfejs + wspólne wykonywanie zapytań
│           ├── vulnerable.py         # wariant podatny
│           └── secure.py             # wariant zabezpieczony
└── frontend/
    ├── index.html
    ├── vite.config.js                # port 5173, proxy /api → :8000
    └── src/
        ├── main.jsx                  # BrowserRouter + providery kontekstów
        ├── App.jsx                   # trasy
        ├── index.css                 # cały styl aplikacji
        ├── api/client.js             # fetch, doklejanie ?safe=, ApiError
        ├── api/library.js            # funkcje dla poszczególnych endpointów
        ├── context/SafeModeContext.jsx
        ├── context/AuthContext.jsx
        ├── hooks/useRequest.js       # stan żądania: data / error / sql / loading
        ├── components/               # Navbar, SafeModeToggle, BookTable, SqlPreview, ErrorBox
        └── pages/                    # BooksPage, BookDetailsPage, LoginPage
```

## 3. Baza danych

### 3.1 Uruchomienie

`docker-compose.yml` uruchamia kontener `bsiui-library-db`:

- baza `library`, użytkownik `library`, hasło `library`, port `5432`,
- `backend/db/init.sql` montowany do `/docker-entrypoint-initdb.d/`, więc wykonuje się
  automatycznie przy pierwszym starcie pustego kontenera,
- brak nazwanego wolumenu, więc `docker compose down` + `up` daje czystą bazę,
- healthcheck `pg_isready` pozwala na `docker compose up -d --wait`.

`init.sql` zaczyna się od `DROP TABLE IF EXISTS`, więc można go wykonać ponownie, żeby
przywrócić dane (np. po scenariuszu ze stacked queries):

```bash
docker exec -i bsiui-library-db psql -U library -d library < backend/db/init.sql
```

### 3.2 Schemat

| Tabela       | Kolumny                                                                                         |
|--------------|-------------------------------------------------------------------------------------------------|
| `users`      | `id SERIAL PK`, `username VARCHAR(50) UNIQUE`, `password VARCHAR(100)`, `email VARCHAR(100)`, `role VARCHAR(20) CHECK (reader/librarian/admin)` |
| `categories` | `id SERIAL PK`, `name VARCHAR(50) UNIQUE`                                                       |
| `books`      | `id SERIAL PK`, `title`, `author`, `year INT`, `category_id → categories.id`, `description TEXT`, `is_hidden BOOLEAN DEFAULT false`, `added_by → users.id` |

Hasła są przechowywane jawnym tekstem **celowo**: dzięki temu wyciek przez `UNION`
od razu pokazuje skutek ataku. W prawdziwej aplikacji byłby to hash (bcrypt/argon2).

### 3.3 Dane testowe

**Użytkownicy**

| id | username     | password          | role      |
|----|--------------|-------------------|-----------|
| 1  | admin        | `Sup3rTajne!2025` | admin     |
| 2  | bibliotekarz | `ksiazki123`      | librarian |
| 3  | jan          | `jan123`          | reader    |
| 4  | anna         | `anna456`         | reader    |

**Kategorie:** 1 Fantastyka, 2 Kryminał, 3 Informatyka, 4 Historia, 5 Zbiory specjalne.

**Książki:** 16 rekordów.
- ID 1–12 – publiczne (`is_hidden = false`) w kategoriach 1–4.
- ID 13–16 – ukryte (`is_hidden = true`), wszystkie w kategorii 5 „Zbiory specjalne”:

| id | Tytuł                                           | Treść opisu (fragment)                     |
|----|-------------------------------------------------|--------------------------------------------|
| 13 | Raport wewnętrzny – audyt bezpieczeństwa 2025   | POUFNE: lista niezałatanych podatności...  |
| 14 | Inwentarz starodruków – lokalizacja sejfu       | POUFNE: kod do sejfu ...: 4711             |
| 15 | Rękopis – kronika klasztorna (XV w.)            | udostępniany wyłącznie za zgodą dyrekcji   |
| 16 | Lista czytelników z zaległymi karami            | POUFNE: dane osobowe czytelników...        |

Książka 6 „Pies Baskerville'ów” ma apostrof w tytule. Służy do pokazania, że w trybie
podatnym zwykłe wyszukiwanie z apostrofem psuje zapytanie.

## 4. Backend

### 4.1 Przepływ żądania

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant R as Router
    participant D as get_repository
    participant Repo as Vulnerable/SecureRepository
    participant DB as PostgreSQL

    FE->>R: GET /api/books?q=...&safe=false
    R->>D: safe=false
    D-->>R: VulnerableRepository
    R->>Repo: search_books(q, category_id)
    Repo->>DB: SQL (sklejony lub z parametrami)
    DB-->>Repo: wiersze lub błąd
    Repo-->>R: QueryResult(data, sql) lub AppError
    R-->>FE: {"items": [...], "sql": "..."}
```

### 4.2 Wybór wariantu – `dependencies.py`

- Tworzone są dwie instancje: `SecureRepository()` i `VulnerableRepository()`.
- Zależność `get_repository(safe: bool = True)` czyta query param `safe` i zwraca jedną z nich.
- Typ `Repository = Annotated[LibraryRepository, Depends(get_repository)]` jest używany
  w każdym routerze, więc routery nie wiedzą, który wariant dostały.
- Brak parametru oznacza tryb bezpieczny. FastAPI akceptuje `true/false/1/0/yes/no/on/off`.

### 4.3 Repozytoria

**`base.py` – `LibraryRepository` (klasa abstrakcyjna)**

- Metody abstrakcyjne: `find_user`, `search_books`, `get_book`, `_db_error_message`.
- `list_categories()` jest wspólna, bo nie przyjmuje danych od użytkownika.
- `_fetch_all(sql, params)` otwiera połączenie, wykonuje `conn.execute(sql, params)`
  i zwraca listę słowników. `psycopg.Error` zamienia na `AppError(500, ...)`.
- `_fetch_one` zwraca pierwszy wiersz lub `None`.
- `_display_sql` określa, jaki SQL trafia do odpowiedzi. Domyślnie to sam string.
- `QueryResult(data, sql)` to dataclass zwracana przez wszystkie metody.
- Stałe `BOOK_SUMMARY_COLUMNS`, `BOOK_DETAIL_COLUMNS` i `BOOKS_FROM` są współdzielone, więc
  oba warianty mają identyczne kolumny i różnią się tylko sposobem przekazania danych.

**`vulnerable.py` – `VulnerableRepository`**

- Dane wklejane f-stringami bezpośrednio w treść zapytania.
- `params` nie jest przekazywane (`None`), więc psycopg wysyła tekst w całości.
- `_db_error_message` zwraca pełny komunikat PostgreSQL (`Błąd bazy danych: ...`).

**`secure.py` – `SecureRepository`**

- Stała struktura zapytania z placeholderami `%s`. Wartości idą osobno jako krotka `params`.
- `category_id` i `book_id` przechodzą przez `parse_id()` przed wykonaniem zapytania.
- `_display_sql` zwraca szablon i w nowej linii `-- parametry: [...]`.
- `_db_error_message` zwraca ogólne „Wystąpił błąd serwera”.

### 4.4 Wszystkie zapytania SQL

Kolumny wspólne:
`b.id, b.title, b.author, b.year, c.name AS category` (+ `b.description` w szczegółach),
`FROM books b JOIN categories c ON c.id = b.category_id`.

| Operacja            | Wariant podatny                                                                                        | Wariant zabezpieczony                                                        |
|---------------------|--------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|
| Logowanie           | `SELECT id, username, role FROM users WHERE username = '{username}' AND password = '{password}'`       | `... WHERE username = %s AND password = %s`, params `(username, password)`   |
| Wyszukiwanie        | `... WHERE b.is_hidden = false AND (b.title ILIKE '%{q}%' OR b.author ILIKE '%{q}%')`                   | `... AND (b.title ILIKE %s OR b.author ILIKE %s)`, params `(f"%{q}%", f"%{q}%")` |
| + filtr kategorii   | `AND b.category_id = {category_id}`                                                                    | `AND b.category_id = %s`, param `parse_id(category_id)`                      |
| (zawsze na końcu)   | `ORDER BY b.title`                                                                                     | `ORDER BY b.title`                                                           |
| Szczegóły           | `... WHERE b.id = {book_id} AND b.is_hidden = false`                                                   | `... WHERE b.id = %s AND b.is_hidden = false`, param `parse_id(book_id)`     |
| Kategorie           | `SELECT id, name FROM categories ORDER BY name`                                                       | to samo                                                                      |

W wariancie podatnym `ORDER BY` i filtr kategorii stoją **po** wstrzykiwanym `q`, więc
komentarz `--` w payloadzie je wycina.

### 4.5 Walidacja danych wejściowych

| Dane          | Oba tryby (FastAPI/Pydantic)          | Tylko tryb bezpieczny                      |
|---------------|----------------------------------------|--------------------------------------------|
| `username`    | `str`, max 100 znaków                  | –                                          |
| `password`    | `str`, max 100 znaków                  | –                                          |
| `q`           | `str`, max 200 znaków, domyślnie `""`  | –                                          |
| `category_id` | `str`, max 50 znaków                   | `parse_id`: `[0-9]{1,10}`, zakres 1..2147483647 |
| `book_id`     | `str` (segment ścieżki)                | `parse_id` jak wyżej                       |

- `category_id` i `book_id` są typu `str` celowo. Gdyby były `int`, FastAPI odrzucałby
  payload także w trybie podatnym i nie dałoby się pokazać ataku.
- Login i fraza wyszukiwania nie mają ograniczeń znaków. Apostrofy są poprawną treścią
  (np. „Baskerville'ów”), a parametryzacja i tak traktuje je jako dane. Dzięki temu
  w trybie bezpiecznym widać 401 / brak wyników, a nie błąd walidacji.
- Błąd `parse_id` to `AppError(422, "Pole '<pole>' musi być dodatnią liczbą całkowitą")`
  bez pola `sql`, bo zapytanie w ogóle nie powstaje.
- Przekroczenie limitów długości to standardowy błąd 422 FastAPI (lista błędów w `detail`).

### 4.6 Obsługa błędów – `errors.py`

- `AppError(status_code, detail, sql=None)` to wyjątek aplikacji.
- `app_error_handler` zwraca `{"detail": ..., "sql": ...}` z odpowiednim kodem HTTP.
- Kody używane przez aplikację:

| Kod | Kiedy                                                                   |
|-----|-------------------------------------------------------------------------|
| 401 | logowanie – brak pasującego użytkownika                                 |
| 404 | szczegóły – brak książki lub książka ukryta                             |
| 422 | `parse_id` (tryb bezpieczny) lub walidacja FastAPI (długość pól)        |
| 500 | błąd PostgreSQL; w trybie podatnym z pełnym komunikatem bazy            |

### 4.7 Połączenie z bazą – `db.py`, `config.py`

- `DATABASE_URL` ze zmiennej środowiskowej, domyślnie
  `postgresql://library:library@localhost:5432/library`.
- Każde zapytanie otwiera nowe połączenie (`psycopg.connect`) w trybie `autocommit=True`
  z `row_factory=dict_row`. To wystarcza w demo. W produkcji użyłoby się puli połączeń.
- `autocommit` sprawia, że błąd jednego zapytania nie zostawia otwartej, przerwanej transakcji.

### 4.8 Endpointy i modele odpowiedzi – `schemas.py`

| Endpoint                   | Model odpowiedzi                                                    |
|----------------------------|---------------------------------------------------------------------|
| `GET /api/health`          | `{"status": "ok"}`                                                  |
| `POST /api/auth/login`     | `LoginResponse { user: User{id, username, role}, sql }`             |
| `GET /api/categories`      | `list[Category{id, name}]` (bez `sql`; parametr `safe` nie ma wpływu) |
| `GET /api/books`           | `BooksResponse { items: list[BookSummary], sql }`                   |
| `GET /api/books/{book_id}` | `BookResponse { book: BookDetail, sql }`                            |

`BookSummary` = `id, title, author, year, category`; `BookDetail` = to plus `description`.
Payload `UNION` musi więc zwrócić 5 kolumn typów `int, str, str, int, str`, inaczej
odpowiedź nie przejdzie walidacji modelu (500).

Pełna, interaktywna dokumentacja API: http://localhost:8000/docs.

## 5. Frontend

### 5.1 Trasy – `App.jsx`

| Ścieżka       | Widok             | Opis                                                       |
|---------------|-------------------|------------------------------------------------------------|
| `/`           | przekierowanie    | → `/books`                                                 |
| `/books`      | `BooksPage`       | wyszukiwarka, filtr kategorii, przejście do szczegółów po ID |
| `/books/:id`  | `BookDetailsPage` | szczegóły; `:id` przekazywany do API bez zmian             |
| `/login`      | `LoginPage`       | formularz logowania                                        |

### 5.2 Stan globalny

- **`SafeModeContext`** – `safeMode` (bool) i `toggle()`. Wartość zapisywana w
  `localStorage` pod kluczem `safeMode`. Domyślnie `true`.
- **`AuthContext`** – `user`, `setUser`, `logout`. Tylko w pamięci, bez tokenów, więc
  odświeżenie strony wylogowuje. Backend nie sprawdza zalogowania przy innych endpointach.

### 5.3 Komunikacja z API

- `api/client.js`, funkcja `request(path, { safe, method, params, body })`:
  - buduje URL `/api{path}?{params}&safe={safe}`,
  - wysyła JSON dla `body`,
  - przy błędzie rzuca `ApiError(status, detail, sql)`; listę błędów 422 FastAPI skleja w jeden tekst.
- `api/library.js` zawiera funkcje `login`, `getCategories`, `searchBooks`, `getBook`.
  `getBook` koduje ID przez `encodeURIComponent`, więc `13 --` trafia do backendu jako `13 --`.
- `vite.config.js` przekierowuje `/api` na `http://localhost:8000`. Frontend i API są
  widziane jako jedno źródło, więc CORS nie jest potrzebny.

### 5.4 `hooks/useRequest.js`

Wspólny stan dla każdego wywołania API: `data`, `error`, `sql`, `loading` oraz `run(call)`.
- `sql` jest brane z `data.sql` (sukces) albo `error.sql` (błąd).
- Licznik wywołań ignoruje odpowiedzi nieaktualnych żądań, np. po szybkim przełączeniu trybu.

### 5.5 Komponenty

| Komponent        | Rola                                                                                   |
|------------------|----------------------------------------------------------------------------------------|
| `Navbar`         | logo „📚 Biblioteka”, linki, zalogowany użytkownik + „Wyloguj”, przełącznik; tło zielone (`.navbar-safe`) lub czerwone (`.navbar-unsafe`) |
| `SafeModeToggle` | `<input type="checkbox" role="switch">` w etykiecie, opis ON 🛡 / OFF ⚠                 |
| `BookTable`      | tabela wyników; kliknięcie wiersza → `/books/{id}`; klucz `id-index` (UNION może zwrócić powtórzone ID) |
| `SqlPreview`     | panel „Wykonane zapytanie” z `sql` z odpowiedzi                                        |
| `ErrorBox`       | czerwona ramka z kodem HTTP i treścią błędu                                            |

### 5.6 Zachowanie widoków

- **BooksPage** – przy wejściu ładuje kategorie i wszystkie publiczne książki.
  Wyszukiwanie uruchamia się po „Szukaj” **oraz po każdej zmianie trybu**, więc ten sam
  payload od razu widać w obu wariantach. Formularz „Szczegóły książki po ID” przechodzi
  do `/books/{wpisana wartość}`.
- **BookDetailsPage** – pobiera książkę przy zmianie `:id` lub trybu.
- **LoginPage** – po sukcesie ustawia użytkownika w `AuthContext` i pokazuje komunikat
  „Zalogowano jako”. Zostaje na stronie, żeby panel SQL był widoczny.

## 6. Scenariusze ataków (zweryfikowane)

Wszystkie sprawdzone przez curl i w przeglądarce. „OFF” to tryb podatny, „ON” to bezpieczny.

### 6.1 Obejście logowania

| Login           | Hasło     | SQL (OFF)                                                                      | OFF              | ON  |
|-----------------|-----------|--------------------------------------------------------------------------------|------------------|-----|
| `admin' --`     | dowolne   | `... WHERE username = 'admin' --' AND password = '...'`                         | zalogowano: admin | 401 |
| `' OR 1=1 --`   | dowolne   | `... WHERE username = '' OR 1=1 --' AND ...`                                    | zalogowano: admin (pierwszy wiersz) | 401 |

### 6.2 Ujawnienie ukrytych rekordów

`%') OR 1=1 --` w wyszukiwarce:
```sql
... WHERE b.is_hidden = false AND (b.title ILIKE '%%') OR 1=1 --%' OR ...
```
OFF: 16 książek, w tym ID 13–16. ON: 0 wyników.

Same zbiory specjalne: `%') AND b.category_id = 5 OR b.is_hidden = true --`.

### 6.3 Dane z innej tabeli (UNION)

`x') UNION SELECT id, username, password, 0, role FROM users --`

OFF: w tabeli książek pojawiają się wiersze `admin | Sup3rTajne!2025 | 0 | admin` itd.
(Tytuł = login, Autor = hasło, Kategoria = rola). ON: 0 wyników.

### 6.4 Szczegóły ukrytej książki

ID `13 --` (pole „Szczegóły książki po ID” lub URL `/books/13%20--`):
```sql
... WHERE b.id = 13 -- AND b.is_hidden = false
```
OFF: szczegóły „Raport wewnętrzny...”. ON: 422.

### 6.5 Zwykły apostrof

`Baskerville'ów` – OFF: 500 `syntax error at or near "ów"` razem z fragmentem zapytania.
ON: poprawnie znaleziona książka 6.

### 6.6 Dodatkowe (poza HLD)

- **Error-based** – `x') OR 1=CAST((SELECT password FROM users WHERE username='admin') AS int) --`.
  OFF: 500 z komunikatem `invalid input syntax for type integer: "Sup3rTajne!2025"`, więc
  hasło wycieka w treści błędu. ON: 0 wyników. Pokazuje, dlaczego tryb bezpieczny ukrywa
  szczegóły błędów.
- **Stacked queries** – psycopg bez parametrów wysyła zapytanie protokołem prostym, który
  pozwala na kilka poleceń oddzielonych `;`. Np. `x'); SELECT pg_sleep(2); --` wydłuża
  odpowiedź o 2 s (sprawdzone). Oznacza to, że w trybie podatnym zadziałałoby też
  `x'); DROP TABLE books; --`. **Nie używaj tego na demo bez potrzeby**; jeśli już,
  przywróć bazę skryptem `init.sql`. W trybie bezpiecznym zapytanie z parametrami idzie
  protokołem rozszerzonym, który dopuszcza tylko jedno polecenie.

## 7. Uproszczenia i znane ograniczenia

| Element                                  | Stan w projekcie                                    | W prawdziwej aplikacji                     |
|------------------------------------------|-----------------------------------------------------|--------------------------------------------|
| Hasła                                    | jawny tekst                                         | hash (bcrypt/argon2)                       |
| Sesja                                    | użytkownik tylko w stanie Reacta                    | token/sesja weryfikowana przez backend     |
| Pole `sql` w odpowiedziach               | zwracane w obu trybach (na potrzeby demo)           | nigdy nie wysyłane do klienta              |
| Uprawnienia do bazy                      | jeden użytkownik `library` z pełnymi prawami        | osobny użytkownik tylko z `SELECT`         |
| Znaki `%` i `_` w wyszukiwaniu (tryb ON) | działają jako wildcardy `ILIKE` (np. `%` zwraca wszystko publiczne) | escapowanie, jeśli ma to znaczenie |
| Połączenia z bazą                        | nowe połączenie na każde zapytanie                  | pula połączeń                              |
| Rate limiting, logowanie zdarzeń         | brak                                                | wymagane                                   |
| Testy automatyczne                       | brak (testy ręczne, opisane w sekcji 6)             | testy jednostkowe/integracyjne             |

## 8. Różnice względem HLD

- Nazwa aplikacji zmieniona z „BSIUI Library” na „Biblioteka”.
- Dodany scenariusz z apostrofem (6.5) i scenariusze dodatkowe (6.6).
- Na stronie katalogu dodano formularz „Szczegóły książki po ID”, żeby nie trzeba było
  edytować URL.
- Błąd walidacji ID (422) nie zawiera pola `sql`, bo zapytanie nie jest budowane.
- `GET /api/categories` nie zwraca `sql` i ignoruje `safe` (brak danych od użytkownika).
