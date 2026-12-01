import logging
from functools import lru_cache
from urllib.parse import urlsplit

import jwt
from typing import Optional
from fastapi import Header, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from api.core import database
from api.core.config import settings

logger = logging.getLogger(__name__)


def _rate_limit_key(request: Request) -> str:
    uid = getattr(request.state, "user_id", None)
    return uid if uid else get_remote_address(request)


limiter = Limiter(key_func=_rate_limit_key)


@lru_cache(maxsize=4)
def _neon_jwks(url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(url, timeout=5)


def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict:
    if settings.is_desktop:
        return {"user_id": "local-user", "token": "desktop"}

    unauthorized = HTTPException(
        status_code=401,
        detail="A valid bearer token is required.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token or any(char.isspace() for char in token):
        raise unauthorized

    if settings.DATABASE_URL:
        base_url = settings.NEON_AUTH_BASE_URL.rstrip("/")
        parsed = urlsplit(base_url)
        if parsed.scheme != "https" or not parsed.hostname:
            raise HTTPException(status_code=503, detail="Neon Auth is not configured.")

        issuer = f"{parsed.scheme}://{parsed.netloc}"
        jwks_url = settings.NEON_AUTH_JWKS_URL or f"{base_url}/.well-known/jwks.json"
        try:
            key = _neon_jwks(jwks_url).get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                key.key,
                algorithms=["EdDSA"],
                issuer=issuer,
                audience=issuer,
                options={"require": ["sub", "exp", "iss", "aud"]},
            )
        except jwt.PyJWKClientConnectionError:
            raise HTTPException(status_code=503, detail="Neon Auth keys are unavailable.")
        except jwt.PyJWTError:
            raise unauthorized

        if not claims["sub"] or claims.get("role") != "authenticated" or claims.get("banned"):
            raise unauthorized
        return {"user_id": claims["sub"], "token": token}

    if not database.supa_admin:
        raise HTTPException(status_code=503, detail="Auth service is not configured.")
    try:
        user = database.supa_admin.auth.get_user(token).user
    except Exception:
        logger.debug("Legacy auth provider rejected token.")
        raise unauthorized
    if not user:
        raise unauthorized
    return {"user_id": user.id, "token": token}
