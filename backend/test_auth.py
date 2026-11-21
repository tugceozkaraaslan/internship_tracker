import base64
import json
import time
import unittest
from unittest.mock import patch
from uuid import uuid4

import httpx

from .config import Settings
from .main import create_app
from .test_api import PAYLOAD

PROJECT = "https://test.invalid"
USER_A, USER_B = str(uuid4()), str(uuid4())


def token_for(user, algorithm="HS256", **overrides):
    def encode(value):
        return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")

    now = int(time.time())
    payload = {
        "sub": user, "session_id": str(uuid4()), "iss": PROJECT + "/auth/v1",
        "aud": "authenticated", "role": "authenticated", "exp": now + 120, "iat": now,
        **overrides,
    }
    return f"{encode({'alg': algorithm})}.{encode(payload)}.test-signature"


class AuthApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        app = create_app(Settings(supabase_url=PROJECT, supabase_publishable_key="sb_publishable_fake"))
        real_client = httpx.AsyncClient
        self.client = await self.enterAsyncContext(real_client(
            transport=httpx.ASGITransport(app=app), base_url="http://testserver",
        ))
        self.accepted_tokens = {}

        def auth_server(request):
            self.assertEqual(str(request.url), PROJECT + "/auth/v1/user")
            self.assertEqual(request.headers["apikey"], "sb_publishable_fake")
            user = self.accepted_tokens.get(request.headers["authorization"])
            return httpx.Response(200, json={"id": user}) if user else httpx.Response(401)

        self.enterContext(patch("backend.auth.httpx.AsyncClient", side_effect=lambda **kw: real_client(
            transport=httpx.MockTransport(auth_server), **kw,
        )))

    def accepted(self, user, algorithm="HS256", **claims):
        header = {"Authorization": f"Bearer {token_for(user, algorithm, **claims)}"}
        self.accepted_tokens[header["Authorization"]] = user
        return header

    async def test_missing_and_remotely_rejected_tokens_return_401(self):
        for headers in ({}, {"Authorization": f"Bearer {token_for(USER_A)}"}):
            response = await self.client.get("/applications", headers=headers)
            self.assertEqual(response.status_code, 401)
            self.assertEqual(response.headers["WWW-Authenticate"], "Bearer")

    async def test_checks_claims_even_after_auth_server_accepts_signature(self):
        for claims in (
            {"aud": "wrong"}, {"iss": "https://other.invalid/auth/v1"},
            {"exp": 0}, {"role": "service_role"}, {"session_id": "invalid"},
            {"is_anonymous": True}, {"nbf": int(time.time()) + 600},
        ):
            with self.subTest(claims=claims):
                response = await self.client.get("/applications", headers=self.accepted(USER_A, **claims))
                self.assertEqual(response.status_code, 401)
        header = self.accepted(USER_A)
        self.accepted_tokens[header["Authorization"]] = USER_B
        self.assertEqual((await self.client.get("/applications", headers=header)).status_code, 401)

    async def test_two_accounts_are_isolated_on_all_crud_routes(self):
        a = self.accepted(USER_A, "ES256")
        b = self.accepted(USER_B, "HS256")
        invalid = await self.client.post("/applications", headers=a, json={**PAYLOAD, "user_id": USER_B})
        self.assertEqual(invalid.status_code, 422)
        created = await self.client.post("/applications", headers=a, json=PAYLOAD)
        self.assertEqual(created.status_code, 201)
        record = created.json()
        self.assertNotIn("user_id", record)
        path = "/applications/" + record["id"]
        self.assertEqual((await self.client.get("/applications", headers=a)).json(), [record])
        self.assertEqual((await self.client.get("/applications", headers=b)).json(), [])
        self.assertEqual((await self.client.get(path, headers=b)).status_code, 404)
        self.assertEqual((await self.client.patch(path, headers=b, json={"status": "Ret"})).status_code, 404)
        self.assertEqual((await self.client.delete(path, headers=b)).status_code, 404)
        self.assertEqual((await self.client.get(path, headers=a)).json(), record)
