from collections.abc import AsyncIterator

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings


def _async_database_url(value: str) -> str:
    """Accept Supabase's copied postgres URL and select asyncpg explicitly."""
    value = value.strip()
    if value.startswith("postgres://"):
        return "postgresql+asyncpg://" + value.removeprefix("postgres://")
    if value.startswith("postgresql://"):
        return "postgresql+asyncpg://" + value.removeprefix("postgresql://")
    return value


database_url = _async_database_url(settings.DATABASE_URL) if settings.DATABASE_URL else ""
_connect_args = {"ssl": "require"} if database_url.startswith("postgresql+asyncpg://") else {}
engine = create_async_engine(database_url, pool_pre_ping=True, connect_args=_connect_args) if database_url else None
SessionFactory = async_sessionmaker(engine, expire_on_commit=False) if engine else None


async def get_session() -> AsyncIterator[AsyncSession]:
    if SessionFactory is None:
        raise HTTPException(
            status_code=503, detail="Relational database is not configured"
        )
    async with SessionFactory() as session:
        yield session
