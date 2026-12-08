"""
WARIANT ZABEZPIECZONY.

- Struktura zapytania jest stała, a dane przekazywane są osobno jako parametry
  (placeholdery %s) – baza zawsze traktuje je jako wartości, nigdy jako kod SQL.
- Identyfikatory są walidowane jako liczby całkowite przed wykonaniem zapytania.
- Klient dostaje ogólny komunikat błędu, bez szczegółów z bazy.
"""

from typing import Any

import psycopg

from app.repositories.base import (
    BOOK_DETAIL_COLUMNS,
    BOOK_SUMMARY_COLUMNS,
    BOOKS_FROM,
    LibraryRepository,
    QueryResult,
)
from app.validation import parse_id


class SecureRepository(LibraryRepository):
    def find_user(self, username: str, password: str) -> QueryResult[dict | None]:
        sql = "SELECT id, username, role FROM users WHERE username = %s AND password = %s"
        params = (username, password)
        return QueryResult(self._fetch_one(sql, params), self._display_sql(sql, params))

    def search_books(self, q: str, category_id: str | None) -> QueryResult[list[dict]]:
        pattern = f"%{q}%"
        sql = (
            f"SELECT {BOOK_SUMMARY_COLUMNS} {BOOKS_FROM} "
            "WHERE b.is_hidden = false "
            "AND (b.title ILIKE %s OR b.author ILIKE %s)"
        )
        params: tuple[Any, ...] = (pattern, pattern)
        if category_id:
            sql += " AND b.category_id = %s"
            params += (parse_id(category_id, "category_id"),)
        sql += " ORDER BY b.title"
        return QueryResult(self._fetch_all(sql, params), self._display_sql(sql, params))

    def get_book(self, book_id: str) -> QueryResult[dict | None]:
        params = (parse_id(book_id, "book_id"),)
        sql = f"SELECT {BOOK_DETAIL_COLUMNS} {BOOKS_FROM} WHERE b.id = %s AND b.is_hidden = false"
        return QueryResult(self._fetch_one(sql, params), self._display_sql(sql, params))

    def _display_sql(self, sql: str, params: tuple[Any, ...] | None) -> str:
        # Pokazujemy szablon zapytania i osobno parametry – tak jak trafiają do bazy.
        return f"{sql}\n-- parametry: {list(params or ())!r}"

    def _db_error_message(self, exc: psycopg.Error) -> str:
        return "Wystąpił błąd serwera"
