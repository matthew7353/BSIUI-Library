from typing import Annotated

from fastapi import APIRouter, Query

from app.dependencies import Repository
from app.errors import AppError
from app.schemas import BookResponse, BooksResponse

router = APIRouter(prefix="/api/books", tags=["books"])


@router.get("", response_model=BooksResponse)
def search_books(
    repo: Repository,
    q: Annotated[str, Query(max_length=200)] = "",
    category_id: Annotated[str | None, Query(max_length=50)] = None,
) -> BooksResponse:
    # category_id i book_id są celowo przyjmowane jako tekst – w trybie podatnym
    # trafiają do SQL bez zmian, w trybie bezpiecznym są walidowane jako liczby.
    result = repo.search_books(q, category_id)
    return BooksResponse(items=result.data, sql=result.sql)


@router.get("/{book_id}", response_model=BookResponse)
def get_book(book_id: str, repo: Repository) -> BookResponse:
    result = repo.get_book(book_id)
    if result.data is None:
        raise AppError(404, "Nie znaleziono książki", result.sql)
    return BookResponse(book=result.data, sql=result.sql)
