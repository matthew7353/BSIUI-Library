from fastapi import FastAPI

from app.errors import AppError, app_error_handler
from app.routers import auth, books, categories, health

app = FastAPI(title="BSIUI Library API", description="Demo podatności SQL Injection")

app.add_exception_handler(AppError, app_error_handler)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(categories.router)
app.include_router(books.router)
