from datetime import UTC

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.endpoints import users as users_endpoint
from app.core.constants import (
    GOOGLE_AUTH_NOT_CONFIGURED_ERROR,
    INVALID_GOOGLE_TOKEN_ERROR,
)
from app.db.models import List as ListModel, User
from app.services.auth import create_access_token
from app.settings import get_settings


class TestReadCurrentUser:
    async def test_read_current_user_success(
        self, client: AsyncClient, test_user: User, auth_headers: dict
    ):
        response = await client.get("/api/users/me", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == test_user.email
        assert data["username"] == test_user.username
        assert str(data["user_id"]) == str(test_user.user_id)

    @pytest.mark.parametrize(
        "authorization",
        [
            None,
            "Bearer invalid_token",
            "Basic {token}",
        ],
    )
    async def test_read_current_user_rejects_invalid_authorization(
        self, client: AsyncClient, auth_headers: dict, authorization: str | None
    ):
        token = auth_headers["Authorization"].removeprefix("Bearer ")
        headers = (
            {}
            if authorization is None
            else {"Authorization": authorization.replace("{token}", token)}
        )
        response = await client.get("/api/users/me", headers=headers)
        assert response.status_code == 401
        assert response.headers["WWW-Authenticate"] == "Bearer"

    async def test_read_current_user_token_missing_subject(self, client: AsyncClient):
        from datetime import datetime, timedelta

        from jose import jwt

        from app.settings import get_settings

        expire = datetime.now(UTC) + timedelta(minutes=30)
        to_encode = {"exp": expire}
        malformed_token = jwt.encode(
            to_encode, get_settings().SECRET_KEY, algorithm=get_settings().ALGORITHM
        )

        response = await client.get(
            "/api/users/me", headers={"Authorization": f"Bearer {malformed_token}"}
        )
        assert response.status_code == 401
        assert response.headers["WWW-Authenticate"] == "Bearer"

    async def test_read_current_user_token_with_non_uuid_subject(
        self, client: AsyncClient
    ):
        token = create_access_token(subject="not-a-uuid")
        response = await client.get(
            "/api/users/me", headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 401
        assert response.headers["WWW-Authenticate"] == "Bearer"

    async def test_read_current_user_after_user_deleted(
        self,
        client: AsyncClient,
        test_db: AsyncSession,
        test_user: User,
        auth_headers: dict,
    ):
        await test_db.delete(test_user)
        await test_db.commit()
        response = await client.get("/api/users/me", headers=auth_headers)
        assert response.status_code == 401


class TestGoogleLogin:
    @staticmethod
    def _patch_verifier(monkeypatch, claims):
        monkeypatch.setattr(get_settings(), "GOOGLE_CLIENT_ID", "test-client-id")

        def fake_verify(_token: str) -> dict:
            if isinstance(claims, Exception):
                raise claims
            return claims

        monkeypatch.setattr(users_endpoint, "verify_google_id_token", fake_verify)

    async def test_google_login_creates_user_with_picture(
        self, client: AsyncClient, monkeypatch
    ):
        picture = "https://images.example.com/fresh.png"
        self._patch_verifier(
            monkeypatch,
            {
                "email": "fresh.google@example.com",
                "email_verified": True,
                "picture": picture,
            },
        )

        response = await client.post(
            "/api/users/google", json={"id_token": "google-id-token"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["token_type"] == "bearer"
        assert data["access_token"]

        me = await client.get(
            "/api/users/me",
            headers={"Authorization": f"Bearer {data['access_token']}"},
        )
        assert me.status_code == 200
        assert me.json()["email"] == "fresh.google@example.com"
        assert me.json()["username"] is None
        assert me.json()["photo_url"] == picture

    async def test_google_login_reuses_account_list_and_replaces_picture(
        self,
        client: AsyncClient,
        test_db: AsyncSession,
        test_user: User,
        test_list: ListModel,
        monkeypatch,
    ):
        user_id = str(test_user.user_id)
        username = test_user.username
        claims = {
            "email": test_user.email,
            "email_verified": True,
            "picture": "https://images.example.com/first.png",
        }
        self._patch_verifier(monkeypatch, claims)

        first = await client.post(
            "/api/users/google", json={"id_token": "google-id-token"}
        )
        assert first.status_code == 200
        first_me = await client.get(
            "/api/users/me",
            headers={"Authorization": f"Bearer {first.json()['access_token']}"},
        )
        assert first_me.status_code == 200
        assert first_me.json()["user_id"] == user_id
        assert first_me.json()["username"] == username
        assert first_me.json()["photo_url"] == claims["picture"]

        claims["picture"] = "https://images.example.com/replacement.png"
        second = await client.post(
            "/api/users/google", json={"id_token": "google-id-token"}
        )
        assert second.status_code == 200
        headers = {"Authorization": f"Bearer {second.json()['access_token']}"}
        me = await client.get("/api/users/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["user_id"] == user_id
        assert me.json()["username"] == username
        assert me.json()["photo_url"] == claims["picture"]

        lists = await client.get("/api/lists/", headers=headers)
        assert lists.status_code == 200
        assert [item["list_id"] for item in lists.json()] == [str(test_list.list_id)]
        result = await test_db.execute(
            select(User).where(User.email == claims["email"])
        )
        assert len(result.scalars().all()) == 1

    @pytest.mark.parametrize(
        "picture_claim",
        [
            pytest.param({}, id="missing"),
            pytest.param({"picture": ""}, id="empty"),
            pytest.param({"picture": 123}, id="non-string"),
            pytest.param({"picture": "not a url"}, id="malformed"),
            pytest.param({"picture": "https:///image.png"}, id="missing-host"),
            pytest.param({"picture": "https://[bad"}, id="malformed-ipv6"),
            pytest.param(
                {"picture": "https://exa mple.com/image.png"}, id="invalid-host"
            ),
            pytest.param(
                {"picture": "https://example.com/a\nb.png"}, id="embedded-newline"
            ),
            pytest.param(
                {"picture": "https://example.com:not-a-port/image.png"},
                id="non-numeric-port",
            ),
            pytest.param(
                {"picture": "https://example.com:99999/image.png"},
                id="out-of-range-port",
            ),
            pytest.param({"picture": "http://example.com/image.png"}, id="http"),
            pytest.param(
                {"picture": "https://user:pass@example.com/image.png"},
                id="credentials",
            ),
            pytest.param(
                {"picture": "https://user@example.com/image.png"}, id="username"
            ),
        ],
    )
    async def test_google_login_discards_invalid_picture(
        self,
        client: AsyncClient,
        monkeypatch,
        picture_claim: dict,
    ):
        email = "fresh.google@example.com"
        self._patch_verifier(
            monkeypatch,
            {"email": email, "email_verified": True} | picture_claim,
        )
        response = await client.post(
            "/api/users/google", json={"id_token": "google-id-token"}
        )
        assert response.status_code == 200
        me = await client.get(
            "/api/users/me",
            headers={"Authorization": f"Bearer {response.json()['access_token']}"},
        )
        assert me.status_code == 200
        assert me.json()["email"] == email
        assert me.json()["photo_url"] is None

    async def test_google_login_invalid_picture_clears_existing_photo(
        self,
        client: AsyncClient,
        test_db: AsyncSession,
        test_user: User,
        monkeypatch,
    ):
        test_user.photo_url = "https://images.example.com/original.png"
        await test_db.commit()
        self._patch_verifier(
            monkeypatch,
            {"email": test_user.email, "email_verified": True, "picture": "not a url"},
        )
        response = await client.post(
            "/api/users/google", json={"id_token": "google-id-token"}
        )
        assert response.status_code == 200
        me = await client.get(
            "/api/users/me",
            headers={"Authorization": f"Bearer {response.json()['access_token']}"},
        )
        assert me.json()["photo_url"] is None

    async def test_google_login_unverified_email_rejected(
        self, client: AsyncClient, monkeypatch
    ):
        """An unverified Google email claim is refused."""
        self._patch_verifier(
            monkeypatch,
            {"email": "unverified@example.com", "email_verified": False},
        )

        response = await client.post(
            "/api/users/google", json={"id_token": "google-id-token"}
        )

        assert response.status_code == 401
        assert response.json()["detail"] == INVALID_GOOGLE_TOKEN_ERROR

    async def test_google_login_missing_email_rejected(
        self, client: AsyncClient, monkeypatch
    ):
        """A token without an email claim is refused."""
        self._patch_verifier(monkeypatch, {"email_verified": True})

        response = await client.post(
            "/api/users/google", json={"id_token": "google-id-token"}
        )

        assert response.status_code == 401
        assert response.json()["detail"] == INVALID_GOOGLE_TOKEN_ERROR

    async def test_google_login_invalid_token_rejected(
        self, client: AsyncClient, monkeypatch
    ):
        """A token google-auth rejects yields 401, not 500."""
        self._patch_verifier(monkeypatch, ValueError("Token has wrong audience"))

        response = await client.post(
            "/api/users/google", json={"id_token": "google-id-token"}
        )

        assert response.status_code == 401
        assert response.json()["detail"] == INVALID_GOOGLE_TOKEN_ERROR

    async def test_google_login_unconfigured_client_id(
        self, client: AsyncClient, monkeypatch
    ):
        """Without a configured client ID the endpoint refuses to verify."""
        monkeypatch.setattr(get_settings(), "GOOGLE_CLIENT_ID", "")

        response = await client.post(
            "/api/users/google", json={"id_token": "google-id-token"}
        )

        assert response.status_code == 503
        assert response.json()["detail"] == GOOGLE_AUTH_NOT_CONFIGURED_ERROR


class TestListSort:
    async def test_default_and_update(self, client: AsyncClient, auth_headers: dict):
        me = await client.get("/api/users/me", headers=auth_headers)
        assert me.json()["list_sort"] == "modified"

        response = await client.put(
            "/api/users/me/list-sort",
            json={"list_sort": "manual"},
            headers=auth_headers,
        )
        assert response.status_code == 200
        assert response.json()["list_sort"] == "manual"
        me = await client.get("/api/users/me", headers=auth_headers)
        assert me.json()["list_sort"] == "manual"

    async def test_rejects_unknown_sort(self, client: AsyncClient, auth_headers: dict):
        response = await client.put(
            "/api/users/me/list-sort",
            json={"list_sort": "random"},
            headers=auth_headers,
        )
        assert response.status_code == 422
