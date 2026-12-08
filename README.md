# Biblioteka – demo SQL Injection

Prosty serwis biblioteczny (React + FastAPI + PostgreSQL) do Zadania 06.
Przełącznik **Tryb bezpieczny** w navbarze przełącza backend między zapytaniami
sklejanymi ze stringów (podatne) a parametryzowanymi (zabezpieczone).
Projekt opisuje [docs/HLD.md](docs/HLD.md), a szczegóły implementacji
[docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md).

## Wymagania

- Docker (z Docker Compose)
- Python 3.12+
- Node.js 20+

## Uruchomienie

```bash
# 1. Baza danych (schemat i dane z backend/db/init.sql)
docker compose up -d --wait

# 2. Backend – http://localhost:8000 (dokumentacja API: /docs)
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload

# 3. Frontend – http://localhost:5173
cd frontend
npm install
npm run dev
```

Reset bazy do stanu początkowego:

```bash
docker exec -i bsiui-library-db psql -U library -d library < backend/db/init.sql
```

## Konta testowe

| Login        | Hasło             | Rola      |
|--------------|-------------------|-----------|
| admin        | `Sup3rTajne!2025` | admin     |
| bibliotekarz | `ksiazki123`      | librarian |
| jan          | `jan123`          | reader    |
| anna         | `anna456`         | reader    |

## Scenariusze demonstracyjne

Każdy scenariusz najpierw w trybie **OFF** (podatny), potem **ON** (bezpieczny).
Pod każdym widokiem widać faktycznie wykonane zapytanie SQL.

| # | Gdzie                  | Payload                                                           | OFF                                  | ON                      |
|---|------------------------|-------------------------------------------------------------------|--------------------------------------|-------------------------|
| 1 | Logowanie – login      | `admin' --` (hasło dowolne)                                       | zalogowano jako admin                | 401                     |
| 2 | Logowanie – login      | `' OR 1=1 --`                                                     | zalogowano jako pierwszy użytkownik  | 401                     |
| 3 | Katalog – szukaj       | `%') OR 1=1 --`                                                   | widać ukryte „Zbiory specjalne”      | brak wyników            |
| 4 | Katalog – szukaj       | `x') UNION SELECT id, username, password, 0, role FROM users --`  | loginy i hasła w tabeli książek      | brak wyników            |
| 5 | Katalog – ID / URL     | `13 --` (lub `/books/13%20--`)                                    | szczegóły ukrytej książki            | 422 (walidacja typu)    |
| 6 | Katalog – szukaj       | `Baskerville'ów` (zwykły apostrof)                                | błąd składni SQL ujawniony klientowi | poprawny wynik          |

## Gdzie jest kod „przed” i „po”

- [backend/app/repositories/vulnerable.py](backend/app/repositories/vulnerable.py) – f-stringi, pełne błędy bazy
- [backend/app/repositories/secure.py](backend/app/repositories/secure.py) – placeholdery `%s`, walidacja ID, ogólne błędy
- [backend/app/dependencies.py](backend/app/dependencies.py) – wybór wariantu na podstawie parametru `?safe=`
