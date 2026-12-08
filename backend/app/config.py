import os

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://library:library@localhost:5432/library",
)
