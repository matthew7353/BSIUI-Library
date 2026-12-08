from typing import Annotated

from fastapi import Depends, Query

from app.repositories import LibraryRepository, SecureRepository, VulnerableRepository

_secure = SecureRepository()
_vulnerable = VulnerableRepository()


def get_repository(
    safe: Annotated[bool, Query(description="true = tryb bezpieczny, false = tryb podatny")] = True,
) -> LibraryRepository:
    return _secure if safe else _vulnerable


Repository = Annotated[LibraryRepository, Depends(get_repository)]
