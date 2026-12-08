from fastapi import APIRouter

from app.dependencies import Repository
from app.errors import AppError
from app.schemas import LoginRequest, LoginResponse

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, repo: Repository) -> LoginResponse:
    result = repo.find_user(body.username, body.password)
    if result.data is None:
        raise AppError(401, "Nieprawidłowy login lub hasło", result.sql)
    return LoginResponse(user=result.data, sql=result.sql)
