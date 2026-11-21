import base64
import binascii
import json
import re
import time
from urllib.parse import urlsplit
from uuid import UUID

import httpx
from fastapi import HTTPException, Request, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

bearer = HTTPBearer(auto_error=False)
JWT_FORMAT = re.compile(r"[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+")


def unauthorized():
    return HTTPException(
        status_code=401, detail="Geçerli bir oturum gerekli.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def unavailable(message: str):
    return HTTPException(503, {"code": "AUTH_UNAVAILABLE", "message": message})


def decode_segment(segment: str) -> dict:
    raw = base64.urlsafe_b64decode(segment + "=" * (-len(segment) % 4))
    value = json.loads(raw)
    if not isinstance(value, dict):
        raise ValueError
    return value


class SupabaseAuth:
    def __init__(self, url: str, publishable_key: str):
        self.url = url.rstrip("/")
        self.publishable_key = publishable_key

    async def __call__(self, credentials: HTTPAuthorizationCredentials | None) -> UUID:
        if credentials is None:
            raise unauthorized()
        token = credentials.credentials
        if len(token) > 8192 or not JWT_FORMAT.fullmatch(token):
            raise unauthorized()

        try:
            parsed = urlsplit(self.url)
            configured = (
                parsed.scheme == "https" and parsed.hostname
                and self.url == f"https://{parsed.netloc}" and parsed.username is None
                and self.publishable_key.startswith("sb_publishable_")
                and self.publishable_key != "sb_publishable_..."
            )
        except ValueError:
            configured = False
        if not configured:
            raise unavailable("Supabase Auth ayarları eksik veya geçersiz.")

        # The project Auth service verifies the signature for both legacy
        # shared secrets and asymmetric signing keys before we trust claims.
        issuer = f"{self.url}/auth/v1"
        try:
            async with httpx.AsyncClient(timeout=5, follow_redirects=False) as client:
                response = await client.get(
                    f"{issuer}/user",
                    headers={"apikey": self.publishable_key, "Authorization": f"Bearer {token}"},
                )
        except httpx.HTTPError:
            raise unavailable("Oturum doğrulama servisine ulaşılamadı.") from None
        if response.status_code in {400, 401, 403, 404, 422}:
            raise unauthorized()
        if response.status_code != 200:
            raise unavailable("Oturum doğrulama servisi kullanılamıyor.")

        try:
            header, payload, _ = token.split(".")
            if decode_segment(header).get("alg") not in {"HS256", "RS256", "ES256"}:
                raise ValueError
            claims = decode_segment(payload)
            user_id = UUID(claims["sub"])
            session_id = UUID(claims["session_id"])
            audience = claims["aud"]
            exp, iat = claims["exp"], claims["iat"]
            nbf = claims.get("nbf", iat)
            now = time.time()
            if (
                claims["iss"] != issuer or claims["role"] != "authenticated"
                or claims.get("is_anonymous") is True
                or not (audience == "authenticated" or isinstance(audience, list) and "authenticated" in audience)
                or any(type(value) is not int for value in (exp, iat, nbf))
                or exp <= now or iat > now + 30 or nbf > now + 30 or iat >= exp
                or not session_id.int or not user_id.int
                or UUID(response.json()["id"]) != user_id
            ):
                raise ValueError
            return user_id
        except (ValueError, TypeError, AttributeError, KeyError, binascii.Error):
            raise unauthorized() from None


async def require_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Security(bearer),
) -> UUID:
    return await request.app.state.auth(credentials)
