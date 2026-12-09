from typing import Any

import httpx

from app.core.config import settings


async def select_rows(table: str, *, select: str = "*", params: dict[str, str] | None = None) -> list[dict[str, Any]]:
    if not settings.SUPABASE_URL or not settings.SUPABASE_SECRET_KEY:
        raise RuntimeError("Supabase Data API is not configured")
    headers = {
        "apikey": settings.SUPABASE_SECRET_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SECRET_KEY}",
    }
    query = {"select": select, **(params or {})}
    async with httpx.AsyncClient(base_url=settings.SUPABASE_URL, headers=headers, timeout=20) as client:
        response = await client.get(f"/rest/v1/{table}", params=query)
        response.raise_for_status()
        return response.json()
