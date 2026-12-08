from fastapi import Request
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Błąd zwracany klientowi razem z treścią wykonanego zapytania SQL."""

    def __init__(self, status_code: int, detail: str, sql: str | None = None):
        self.status_code = status_code
        self.detail = detail
        self.sql = sql


async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "sql": exc.sql},
    )
