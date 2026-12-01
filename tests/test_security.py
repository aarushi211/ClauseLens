import json
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi import HTTPException

from api.core import security


@pytest.fixture
def neon_token(monkeypatch):
    issuer = "https://auth.example.test"
    base_url = f"{issuer}/neondb/auth"
    private_key = Ed25519PrivateKey.generate()
    public_jwk = json.loads(jwt.algorithms.OKPAlgorithm.to_jwk(private_key.public_key()))
    public_jwk.update(kid="test-key", alg="EdDSA")

    monkeypatch.setattr(security.settings, "RUNTIME_MODE", "server")
    monkeypatch.setattr(security.settings, "DATABASE_URL", "configured-for-test")
    monkeypatch.setattr(security.settings, "NEON_AUTH_BASE_URL", base_url)
    monkeypatch.setattr(security.settings, "NEON_AUTH_JWKS_URL", "")
    jwks = jwt.PyJWKClient(f"{base_url}/.well-known/jwks.json")
    monkeypatch.setattr(jwks, "fetch_data", lambda: {"keys": [public_jwk]})
    monkeypatch.setattr(security, "_neon_jwks", lambda url: jwks)

    def issue(**overrides):
        claims = {
            "sub": "user-1",
            "iss": issuer,
            "aud": issuer,
            "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
            "role": "authenticated",
        }
        claims.update(overrides)
        return jwt.encode(claims, private_key, algorithm="EdDSA", headers={"kid": "test-key"})

    return issue


def test_accepts_verified_neon_identity(neon_token):
    token = neon_token()
    assert security.get_current_user(f"Bearer {token}") == {"user_id": "user-1", "token": token}


@pytest.mark.parametrize("authorization", [None, "Bearer invalid", "Basic credentials"])
def test_requires_valid_bearer_token(neon_token, authorization):
    with pytest.raises(HTTPException) as rejected:
        security.get_current_user(authorization)
    assert rejected.value.status_code == 401


@pytest.mark.parametrize("claims", [
    {"aud": "https://different.example.test"},
    {"iss": "https://different.example.test"},
    {"exp": 1},
    {"sub": ""},
    {"role": "anonymous"},
    {"banned": True},
])
def test_rejects_ineligible_session(neon_token, claims):
    with pytest.raises(HTTPException) as rejected:
        security.get_current_user(f"Bearer {neon_token(**claims)}")
    assert rejected.value.status_code == 401


def test_preserves_desktop_identity(monkeypatch):
    monkeypatch.setattr(security.settings, "RUNTIME_MODE", "desktop")
    assert security.get_current_user(None) == {"user_id": "local-user", "token": "desktop"}
