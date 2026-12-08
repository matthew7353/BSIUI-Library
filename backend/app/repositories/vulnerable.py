"""
WARIANT PODATNY – NIE UŻYWAĆ W PRAWDZIWYCH APLIKACJACH.

Dane od użytkownika są wklejane bezpośrednio do treści zapytania (f-stringi),
więc mogą zmienić jego strukturę (SQL Injection). Dodatkowo błędy bazy są
zwracane klientowi w całości, co ułatwia atakującemu dobranie payloadu.
"""

import psycopg

from app.repositories.base import (
    BOOK_DETAIL_COLUMNS,
    BOOK_SUMMARY_COLUMNS,
    BOOKS_FROM,
    LibraryRepository,
    QueryResult,
)


class VulnerableRepository(LibraryRepository):
    def find_user(self, username: str, password: str) -> QueryResult[dict | None]:
        sql = (
            "SELECT id, username, role FROM users "
            f"WHERE username = '{username}' AND password = '{password}'"
        )
        return QueryResult(self._fetch_one(sql), sql)

    def search_books(self, q: str, category_id: str | None) -> QueryResult[list[dict]]:
        sql = (
            f"SELECT {BOOK_SUMMARY_COLUMNS} {BOOKS_FROM} "
            "WHERE b.is_hidden = false "
            f"AND (b.title ILIKE '%{q}%' OR b.author ILIKE '%{q}%')"
        )
        if category_id:
            sql += f" AND b.category_id = {category_id}"
        sql += " ORDER BY b.title"
        return QueryResult(self._fetch_all(sql), sql)

    def get_book(self, book_id: str) -> QueryResult[dict | None]:
        sql = (
            f"SELECT {BOOK_DETAIL_COLUMNS} {BOOKS_FROM} "
            f"WHERE b.id = {book_id} AND b.is_hidden = false"
        )
        return QueryResult(self._fetch_one(sql), sql)

    def _db_error_message(self, exc: psycopg.Error) -> str:
        return f"Błąd bazy danych: {exc}"
