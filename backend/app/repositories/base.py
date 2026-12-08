from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Generic, TypeVar

import psycopg

from app.db import get_connection
from app.errors import AppError

T = TypeVar("T")

BOOK_SUMMARY_COLUMNS = "b.id, b.title, b.author, b.year, c.name AS category"
BOOK_DETAIL_COLUMNS = f"{BOOK_SUMMARY_COLUMNS}, b.description"
BOOKS_FROM = "FROM books b JOIN categories c ON c.id = b.category_id"


@dataclass
class QueryResult(Generic[T]):
    """Wynik zapytania wraz z SQL-em, który faktycznie trafił do bazy (do podglądu we froncie)."""

    data: T
    sql: str


class LibraryRepository(ABC):
    """Wspólny interfejs dla wariantu podatnego i zabezpieczonego."""

    @abstractmethod
    def find_user(self, username: str, password: str) -> QueryResult[dict | None]: ...

    @abstractmethod
    def search_books(self, q: str, category_id: str | None) -> QueryResult[list[dict]]: ...

    @abstractmethod
    def get_book(self, book_id: str) -> QueryResult[dict | None]: ...

    def list_categories(self) -> QueryResult[list[dict]]:
        # Brak danych od użytkownika – zapytanie jest takie samo w obu wariantach.
        sql = "SELECT id, name FROM categories ORDER BY name"
        return QueryResult(self._fetch_all(sql), sql)

    # --- wykonywanie zapytań -------------------------------------------------

    def _fetch_all(self, sql: str, params: tuple[Any, ...] | None = None) -> list[dict]:
        try:
            with get_connection() as conn:
                return conn.execute(sql, params).fetchall()
        except psycopg.Error as exc:
            raise AppError(500, self._db_error_message(exc), self._display_sql(sql, params)) from exc

    def _fetch_one(self, sql: str, params: tuple[Any, ...] | None = None) -> dict | None:
        rows = self._fetch_all(sql, params)
        return rows[0] if rows else None

    def _display_sql(self, sql: str, params: tuple[Any, ...] | None) -> str:
        return sql

    @abstractmethod
    def _db_error_message(self, exc: psycopg.Error) -> str: ...
