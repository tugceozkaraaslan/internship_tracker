"""Loopback-only browser test server. The store and Auth response are synthetic."""
import time
from unittest.mock import patch
from uuid import uuid4

import httpx
import uvicorn

from backend.config import Settings
from backend.main import create_app
from backend.test_auth import token_for

AUTH = "https://test.invalid"
USER = str(uuid4())
TOKEN = token_for(USER, exp=int(time.time()) + 3600)
settings = Settings(supabase_url=AUTH, supabase_publishable_key="sb_publishable_fixture",
                    cors_origins=("http://127.0.0.1:15174",))
app = create_app(settings)


@app.get("/fixture-session")
async def session():
    return {"access_token": TOKEN, "token_type": "bearer", "refresh_token": "fixture-only",
            "expires_in": 3600, "user": {"id": USER, "aud": "authenticated", "email": "test@example.invalid"}}


def auth_reply(request):
    if str(request.url) == AUTH + "/auth/v1/user" and request.headers.get("authorization") == f"Bearer {TOKEN}":
        return httpx.Response(200, json={"id": USER})
    return httpx.Response(401)


if __name__ == "__main__":
    client = httpx.AsyncClient
    with patch("backend.auth.httpx.AsyncClient", side_effect=lambda **options: client(
        transport=httpx.MockTransport(auth_reply), **options
    )):
        uvicorn.run(app, host="127.0.0.1", port=18022, access_log=False)
