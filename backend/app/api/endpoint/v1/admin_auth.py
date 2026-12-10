from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import verify_password
from app.core.config import settings
from app.db import get_session
from app.models.entities import User
from pydantic import BaseModel, Field

router = APIRouter(prefix="/admin/auth", tags=["Admin Authentication"])


class AdminLogin(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)


class AdminLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_name: str
    role: str


@router.post("/login", response_model=AdminLoginResponse)
async def admin_login(body: AdminLogin, session: AsyncSession = Depends(get_session)):
    user = await session.scalar(select(User).where(User.ten_dang_nhap == body.username))
    if user is None or user.vai_tro not in ("Điều hành", "Hướng dẫn viên", "HDV", "Quản lý") or not verify_password(body.password, user.mat_khau_hash):
        raise HTTPException(401, "Invalid admin credentials")
    if not settings.ADMIN_JWT_SECRET:
        raise HTTPException(503, "ADMIN_JWT_SECRET is not configured")
    now = datetime.now(timezone.utc)
    token = jwt.encode({"sub": f"admin:{user.ma_nd}", "email": user.email, "kind": "admin", "role": user.vai_tro, "aud": "admin", "iat": now, "exp": now + timedelta(hours=8)}, settings.ADMIN_JWT_SECRET, algorithm="HS256")
    return AdminLoginResponse(access_token=token, user_name=user.ho_ten, role=user.vai_tro)
