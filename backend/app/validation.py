import re

from app.errors import AppError

MAX_ID = 2_147_483_647  # zakres typu INTEGER w PostgreSQL
_DIGITS = re.compile(r"[0-9]{1,10}")


def parse_id(value: str, field: str) -> int:
    """Walidacja typu: identyfikator musi być dodatnią liczbą całkowitą."""
    if not _DIGITS.fullmatch(value) or not 0 < int(value) <= MAX_ID:
        raise AppError(422, f"Pole '{field}' musi być dodatnią liczbą całkowitą")
    return int(value)
