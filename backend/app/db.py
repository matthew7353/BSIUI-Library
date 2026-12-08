from collections.abc import Iterator
from contextlib import contextmanager

import psycopg
from psycopg.rows import dict_row

from app.config import DATABASE_URL


@contextmanager
def get_connection() -> Iterator[psycopg.Connection]:
    """Otwiera nowe połączenie na czas jednego zapytania (wystarczające na potrzeby demo)."""
    with psycopg.connect(DATABASE_URL, autocommit=True, row_factory=dict_row) as conn:
        yield conn
