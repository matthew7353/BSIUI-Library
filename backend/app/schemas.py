from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(max_length=100)
    password: str = Field(max_length=100)


class User(BaseModel):
    id: int
    username: str
    role: str


class LoginResponse(BaseModel):
    user: User
    sql: str


class Category(BaseModel):
    id: int
    name: str


class BookSummary(BaseModel):
    id: int
    title: str
    author: str
    year: int
    category: str


class BookDetail(BookSummary):
    description: str


class BooksResponse(BaseModel):
    items: list[BookSummary]
    sql: str


class BookResponse(BaseModel):
    book: BookDetail
    sql: str
