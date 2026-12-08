from fastapi import APIRouter

from app.dependencies import Repository
from app.schemas import Category

router = APIRouter(prefix="/api/categories", tags=["categories"])


@router.get("", response_model=list[Category])
def list_categories(repo: Repository) -> list[Category]:
    return repo.list_categories().data
