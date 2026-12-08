# HLD – BSIUI Library (Zadanie 06 – SQL Injection)

Prosty serwis biblioteczny do demonstracji podatności **SQL Injection** i jej usunięcia.
Użytkownik może się zalogować oraz przeglądać i wyszukiwać książki. W navbarze jest
przełącznik **Tryb bezpieczny**, który przełącza backend między wariantem podatnym
(sklejanie stringów) a zabezpieczonym (zapytania parametryzowane + walidacja).

## 1. Zakres

| Wymaganie z zadania                    | Realizacja                                                        |
|----------------------------------------|-------------------------------------------------------------------|
| 2–3 powiązane tabele + dane testowe    | `users`, `categories`, `books` (część książek ukryta)              |
| Skrypt SQL inicjalizujący bazę         | `backend/db/init.sql` (schemat + seed)                            |
| Moduł logowania                        | widok `/login`, `POST /api/auth/login`                            |
| Moduł wyszukiwania zasobów             | widok `/books` (fraza + kategoria), `/books/:id` (szczegóły po ID) |
| Porównanie wariantu podatnego i bezp.  | przełącznik w navbarze → parametr `safe` w każdym żądaniu         |

Poza zakresem: rejestracja, wypożyczenia, JWT/sesje, panel admina, hashowanie haseł
(hasła są celowo trzymane jawnym tekstem, żeby wyciek przez UNION był czytelny na demo).

## 2. Architektura

```mermaid
flowchart LR
    U[Przeglądarka] --> FE["Frontend<br/>React + Vite<br/>:5173"]
    FE -- "REST /api/*?safe=true|false" --> BE["Backend<br/>FastAPI<br/>:8000"]
    BE -- "psycopg" --> DB[("PostgreSQL<br/>:5432")]
```

Backend ma dwie implementacje repozytorium z tym samym interfejsem. Router na podstawie
parametru `safe` wybiera, której użyć:

```mermaid
flowchart LR
    R["routers/*.py"] -->|safe=false| V["repositories/vulnerable.py<br/>f-string → SQL"]
    R -->|safe=true| S["repositories/secure.py<br/>%s + parametry"]
    V --> DB[(PostgreSQL)]
    S --> DB
```

Dzięki temu w sprawozdaniu łatwo zestawić kod „przed” i „po” – to dwa sąsiednie pliki.

### Struktura mono-repo

```
BSIUI-Library/
├── docker-compose.yml          # PostgreSQL (+ init.sql)
├── backend/
│   ├── app/
│   │   ├── main.py             # FastAPI, CORS, rejestracja routerów
│   │   ├── config.py           # ustawienia (DATABASE_URL)
│   │   ├── db.py               # połączenie z bazą
│   │   ├── schemas.py          # modele Pydantic (request/response)
│   │   ├── routers/
│   │   │   ├── auth.py
│   │   │   ├── books.py
│   │   │   └── categories.py
│   │   └── repositories/
│   │       ├── vulnerable.py   # zapytania sklejane ze stringów
│   │       └── secure.py       # zapytania parametryzowane
│   ├── db/init.sql
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── api/client.js       # fetch + doklejanie ?safe=
│       ├── context/SafeModeContext.jsx
│       ├── components/         # Navbar, SafeModeToggle, BookTable, SqlPreview
│       └── pages/              # LoginPage, BooksPage, BookDetailsPage
└── docs/
```

## 3. Model danych (ERD)

```mermaid
erDiagram
    USERS {
        int id PK
        varchar username UK
        varchar password "jawny tekst – celowo"
        varchar email
        varchar role "reader | librarian | admin"
    }
    CATEGORIES {
        int id PK
        varchar name UK
    }
    BOOKS {
        int id PK
        varchar title
        varchar author
        int year
        int category_id FK
        text description
        boolean is_hidden "true = zbiory zastrzeżone"
        int added_by FK
    }
    CATEGORIES ||--o{ BOOKS : "zawiera"
    USERS ||--o{ BOOKS : "dodał"
```

Dane testowe (seed):

- **users** – 4 konta: `admin` (admin), `bibliotekarz` (librarian), `jan`, `anna` (reader).
- **categories** – np. Fantastyka, Kryminał, Informatyka, Historia, Zbiory specjalne.
- **books** – ok. 15 rekordów, z czego 3–4 mają `is_hidden = true`
  (np. „Raport wewnętrzny – audyt bezpieczeństwa 2025”). Ukryte książki nigdy nie
  powinny pojawić się w wyszukiwarce.

## 4. API

Wspólne zasady:

- Prefiks: `/api`.
- Każdy endpoint korzystający z bazy przyjmuje query param `safe` (`true` | `false`, domyślnie `true`).
- Odpowiedzi zawierają pole `sql` – treść wykonanego zapytania (tylko na potrzeby demo,
  wyświetlane we froncie w panelu „Wykonane zapytanie”).
- Błąd bazy w trybie podatnym zwracany jest jako `500` z komunikatem błędu SQL
  (pomaga pokazać injection); w trybie bezpiecznym – ogólny komunikat.

| Metoda | Ścieżka                | Opis                                   | Parametry                         |
|--------|------------------------|----------------------------------------|-----------------------------------|
| GET    | `/api/health`          | Healthcheck                            | –                                 |
| POST   | `/api/auth/login`      | Logowanie                              | body: `username`, `password`      |
| GET    | `/api/categories`      | Lista kategorii (do filtra)            | –                                 |
| GET    | `/api/books`           | Wyszukiwanie publicznych książek       | `q` (fraza), `category_id`        |
| GET    | `/api/books/{book_id}` | Szczegóły książki                      | `book_id`                         |

### `POST /api/auth/login?safe=false`

Request:
```json
{ "username": "jan", "password": "jan123" }
```
Response `200`:
```json
{ "user": { "id": 3, "username": "jan", "role": "reader" }, "sql": "SELECT ..." }
```
Response `401`: `{ "detail": "Nieprawidłowy login lub hasło", "sql": "SELECT ..." }`

| Tryb      | Zapytanie                                                                                       |
|-----------|-------------------------------------------------------------------------------------------------|
| podatny   | `f"SELECT id, username, role FROM users WHERE username = '{username}' AND password = '{password}'"` |
| bezpieczny| `"SELECT id, username, role FROM users WHERE username = %s AND password = %s"`, `(username, password)` + walidacja długości/znaków w Pydantic |

### `GET /api/books?q=tolkien&category_id=1&safe=false`

Response `200`:
```json
{
  "items": [
    { "id": 1, "title": "Hobbit", "author": "J.R.R. Tolkien", "year": 1937, "category": "Fantastyka" }
  ],
  "sql": "SELECT ..."
}
```

| Tryb      | Zapytanie                                                                                       |
|-----------|-------------------------------------------------------------------------------------------------|
| podatny   | `... WHERE b.is_hidden = false AND (b.title ILIKE '%{q}%' OR b.author ILIKE '%{q}%')` + `AND b.category_id = {category_id}` |
| bezpieczny| to samo z `%s`, parametry `(f"%{q}%", f"%{q}%", category_id)`; `category_id: int | None` walidowane przez FastAPI |

### `GET /api/books/{book_id}?safe=false`

Response `200`:
```json
{
  "book": { "id": 1, "title": "Hobbit", "author": "J.R.R. Tolkien", "year": 1937,
            "category": "Fantastyka", "description": "..." },
  "sql": "SELECT ..."
}
```
Response `404` gdy brak lub książka ukryta.

- podatny: `book_id: str`, wklejane do `WHERE b.id = {book_id} AND b.is_hidden = false`
- bezpieczny: `book_id: int` (FastAPI zwróci `422` dla `1 OR 1=1`), zapytanie parametryzowane.

## 5. Scenariusze demonstracyjne

| # | Moduł        | Payload                                                                 | Tryb podatny                         | Tryb bezpieczny             |
|---|--------------|-------------------------------------------------------------------------|--------------------------------------|-----------------------------|
| 1 | Logowanie    | login: `admin' --`, hasło: dowolne                                      | zalogowano jako admin                | 401                         |
| 2 | Logowanie    | login: `' OR 1=1 --`                                                    | zalogowano jako pierwszy użytkownik  | 401                         |
| 3 | Wyszukiwarka | `%') OR 1=1 --`                                                         | widoczne ukryte książki              | 0 wyników                   |
| 4 | Wyszukiwarka | `x') UNION SELECT id, username, password, 0, role FROM users --`        | lista loginów i haseł w tabeli książek | 0 wyników                 |
| 5 | Szczegóły    | `/books/13 --` (13 = id ukrytej książki, komentarz ucina `is_hidden`)    | szczegóły ukrytej książki            | 422 (walidacja typu)        |

## 6. Frontend – mocki

Stan `safeMode` trzymany w React Context i zapisywany w `localStorage`. Klient API dokleja
`?safe=true|false` do każdego żądania. Zalogowany użytkownik trzymany w stanie aplikacji
(bez tokenów – to demo).

### Navbar (wspólny dla wszystkich widoków)

Tryb podatny – navbar podświetlony na czerwono, tryb bezpieczny – na zielono.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ 📚 BSIUI Library     Katalog   Logowanie        Tryb bezpieczny [■■□ OFF] ⚠ │
└──────────────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────────────┐
│ 📚 BSIUI Library     Katalog          jan (reader) [Wyloguj]   [□■■ ON ] 🛡 │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Widok logowania – `/login`

```
┌──────────────────────────── Navbar ─────────────────────────────────────────┐
│                                                                              │
│                     ┌──────────── Logowanie ────────────┐                    │
│                     │ Login                              │                    │
│                     │ [ admin' --                     ]  │                    │
│                     │ Hasło                              │                    │
│                     │ [ ••••                          ]  │                    │
│                     │                                    │                    │
│                     │            [ Zaloguj ]             │                    │
│                     │                                    │                    │
│                     │ ✔ Zalogowano jako: admin (admin)   │                    │
│                     └────────────────────────────────────┘                    │
│                                                                              │
│ ┌─ Wykonane zapytanie ─────────────────────────────────────────────────────┐ │
│ │ SELECT id, username, role FROM users                                     │ │
│ │ WHERE username = 'admin' --' AND password = 'xxxx'                       │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Katalog / wyszukiwarka – `/books`

```
┌──────────────────────────── Navbar ─────────────────────────────────────────┐
│                                                                              │
│  Szukaj: [ tolkien                         ]  Kategoria: [ Wszystkie ▼ ]     │
│                                                            [ Szukaj ]        │
│                                                                              │
│  ┌────┬──────────────────────────┬──────────────────┬──────┬─────────────┐   │
│  │ ID │ Tytuł                    │ Autor            │ Rok  │ Kategoria   │   │
│  ├────┼──────────────────────────┼──────────────────┼──────┼─────────────┤   │
│  │ 1  │ Hobbit                   │ J.R.R. Tolkien   │ 1937 │ Fantastyka  │   │
│  │ 2  │ Władca Pierścieni        │ J.R.R. Tolkien   │ 1954 │ Fantastyka  │   │
│  └────┴──────────────────────────┴──────────────────┴──────┴─────────────┘   │
│  Kliknięcie w wiersz → szczegóły                                             │
│                                                                              │
│ ┌─ Wykonane zapytanie ─────────────────────────────────────────────────────┐ │
│ │ SELECT b.id, b.title, b.author, b.year, c.name FROM books b JOIN ...     │ │
│ │ WHERE b.is_hidden = false AND (b.title ILIKE '%tolkien%' OR ...)         │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Szczegóły książki – `/books/:id`

```
┌──────────────────────────── Navbar ─────────────────────────────────────────┐
│  ← Wróć do katalogu                                                          │
│                                                                              │
│  Hobbit, czyli tam i z powrotem                                              │
│  J.R.R. Tolkien · 1937 · Fantastyka                                          │
│  ──────────────────────────────────────────────────────────                  │
│  Opis: Bilbo Baggins wyrusza w podróż z kompanią krasnoludów...              │
│                                                                              │
│ ┌─ Wykonane zapytanie ─────────────────────────────────────────────────────┐ │
│ │ SELECT ... FROM books b ... WHERE b.id = 1 AND b.is_hidden = false       │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

Komunikaty błędów (np. `422`, `500` z treścią błędu SQL) wyświetlane są w czerwonej ramce
nad panelem „Wykonane zapytanie”.

## 7. Uruchomienie (docelowo)

```bash
docker compose up -d                      # PostgreSQL + init.sql
cd backend && uvicorn app.main:app --reload
cd frontend && npm install && npm run dev
```
