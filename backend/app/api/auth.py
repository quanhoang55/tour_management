from dataclasses import dataclass
import base64
import hashlib
import hmac
import secrets
from typing import Any

import httpx
import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db import get_session
from app.models.entities import SupabaseIdentity, User


@dataclass(frozen=True)
class AuthenticatedUser:
    subject: str
    email: str
    claims: dict[str, Any]


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 310_000)
    return f"pbkdf2_sha256$310000${base64.urlsafe_b64encode(salt).decode()}${base64.urlsafe_b64encode(digest).decode()}"


def verify_password(password: str, stored: str | None) -> bool:
    if not stored or not stored.startswith("pbkdf2_sha256$"):
        return False
    try:
        _, rounds, salt_value, digest_value = stored.split("$", 3)
        salt = base64.urlsafe_b64decode(salt_value.encode())
        expected = base64.urlsafe_b64decode(digest_value.encode())
        actual = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, int(rounds))
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> AuthenticatedUser:
    # Keep request-state integration available for another auth provider, but
    # verify Supabase bearer tokens at this application boundary.
    principal = getattr(request.state, "authenticated_user", None)
    if isinstance(principal, AuthenticatedUser):
        return principal
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(401, "Authentication required")
    try:
        local_claims = jwt.decode(credentials.credentials, settings.ADMIN_JWT_SECRET, algorithms=["HS256"], audience="admin") if settings.ADMIN_JWT_SECRET else None
        if local_claims and local_claims.get("kind") == "admin":
            return AuthenticatedUser(subject=str(local_claims["sub"]), email=str(local_claims["email"]).lower(), claims=local_claims)
    except jwt.PyJWTError:
        pass
    if not settings.SUPABASE_JWT_SECRET and not settings.SUPABASE_URL:
        raise HTTPException(503, "Supabase token verification is not configured")
    try:
        header = jwt.get_unverified_header(credentials.credentials)
        algorithm = header.get("alg")
        verification_key: Any = settings.SUPABASE_JWT_SECRET
        if algorithm != "HS256":
            if not settings.SUPABASE_URL:
                raise HTTPException(
                    503, "Supabase URL is not configured for token verification"
                )
            async with httpx.AsyncClient(timeout=5) as client:
                response = await client.get(
                    f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/.well-known/jwks.json"
                )
            response.raise_for_status()
            keys = response.json().get("keys", [])
            jwk = next(
                (item for item in keys if item.get("kid") == header.get("kid")), None
            )
            if jwk is None:
                raise HTTPException(401, "Unknown Supabase token signing key")
            verification_key = jwt.PyJWK.from_dict(jwk).key
        claims = jwt.decode(
            credentials.credentials,
            verification_key,
            algorithms=[algorithm] if isinstance(algorithm, str) else ["HS256"],
            audience=settings.SUPABASE_JWT_AUDIENCE or None,
            options={"verify_aud": bool(settings.SUPABASE_JWT_AUDIENCE)},
        )
    except HTTPException:
        raise
    except (jwt.PyJWTError, httpx.HTTPError, ValueError) as exc:
        raise HTTPException(401, "Invalid or expired access token") from exc
    subject = claims.get("sub")
    email = claims.get("email")
    if (
        not isinstance(subject, str)
        or not subject
        or not isinstance(email, str)
        or not email
    ):
        raise HTTPException(401, "Access token has no user identity")
    return AuthenticatedUser(subject=subject, email=email.lower(), claims=claims)


async def get_current_customer(
    principal: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> User:
    identity = await session.scalar(
        select(SupabaseIdentity).where(
            SupabaseIdentity.auth_user_id == principal.subject
        )
    )
    customer = await session.get(User, identity.ma_nd) if identity else None
    if customer is None:
        customer = await session.scalar(
            select(User).where(User.email == principal.email)
        )
    if customer is None:
        metadata = principal.claims.get("user_metadata") or {}
        name = str(metadata.get("full_name") or principal.email.split("@", 1)[0])
        username = f"google_{principal.subject.replace('-', '')[:90]}"
        customer = User(
            ten_dang_nhap=username,
            mat_khau_hash=None,
            vai_tro="Khách hàng",
            ho_ten=name[:200],
            email=principal.email,
            so_dien_thoai=None,
        )
        session.add(customer)
        try:
            await session.flush()
        except IntegrityError as exc:
            await session.rollback()
            customer = await session.scalar(
                select(User).where(User.email == principal.email)
            )
            if customer is None:
                raise HTTPException(
                    409, "Customer identity could not be created"
                ) from exc
    if customer.vai_tro != "Khách hàng":
        raise HTTPException(403, "Customer role required")
    if identity is None:
        session.add(
            SupabaseIdentity(
                auth_user_id=principal.subject,
                ma_nd=customer.ma_nd,
                email=principal.email,
            )
        )
        await session.flush()
    return customer


async def get_current_local_user(
    principal: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> User:
    """Resolve an authenticated identity for read-only, ownership-scoped views."""
    identity = await session.scalar(
        select(SupabaseIdentity).where(SupabaseIdentity.auth_user_id == principal.subject)
    )
    user = await session.get(User, identity.ma_nd) if identity else None
    if user is None:
        user = await session.scalar(select(User).where(User.email == principal.email))
    if user is None:
        raise HTTPException(404, "Local user profile not found")
    return user


def require_roles(*roles: str):
    async def dependency(
        principal: AuthenticatedUser = Depends(get_current_user),
        session: AsyncSession = Depends(get_session),
    ) -> User:
        user = await session.scalar(select(User).where(User.email == principal.email))
        if user is None and principal.subject.startswith("admin:"):
            user = await session.get(User, int(principal.subject.split(":", 1)[1]))
        if user is None:
            raise HTTPException(404, "Local user profile not found")
        if user.vai_tro not in roles:
            raise HTTPException(403, "Insufficient role")
        return user

    return dependency
