"""Tests for wishlist endpoints."""

import uuid

from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    ITEM_NAME_ALREADY_EXISTS_ERROR,
    LIST_NOT_FOUND_ERROR,
    WISH_ALREADY_EXISTS_ERROR,
    WISH_NOT_FOUND_ERROR,
)
from app.db.models import Item as ItemModel, List as ListModel, Wish as WishModel


async def _post_wish(
    client: AsyncClient, list_id: uuid.UUID, headers: dict, **body: object
):
    return await client.post(f"/api/lists/{list_id}/wishes", json=body, headers=headers)


class TestCreateWish:
    async def test_create_then_list(
        self, client: AsyncClient, test_list: ListModel, auth_headers: dict
    ):
        res = await _post_wish(
            client, test_list.list_id, auth_headers, name="Dune", icon="📚"
        )
        assert res.status_code == 200
        wish = res.json()
        assert wish["name"] == "Dune"
        assert wish["icon"] == "📚"
        assert wish["description"] is None
        listed = await client.get(
            f"/api/lists/{test_list.list_id}/wishes", headers=auth_headers
        )
        assert listed.status_code == 200
        assert listed.json() == [wish]

    async def test_retry_with_same_wish_id_is_idempotent(
        self,
        client: AsyncClient,
        test_list: ListModel,
        auth_headers: dict,
        test_db: AsyncSession,
    ):
        wish_id = str(uuid.uuid4())
        for _ in range(2):
            res = await _post_wish(
                client, test_list.list_id, auth_headers, wish_id=wish_id, name="Dune"
            )
            assert res.status_code == 200
            assert res.json()["wish_id"] == wish_id
        count = await test_db.scalar(select(func.count()).select_from(WishModel))
        assert count == 1

    async def test_name_matching_ranked_item_is_rejected(
        self,
        client: AsyncClient,
        test_list: ListModel,
        test_item: ItemModel,
        auth_headers: dict,
    ):
        res = await _post_wish(
            client, test_list.list_id, auth_headers, name=test_item.name.upper()
        )
        assert res.status_code == 409
        assert res.json()["detail"] == ITEM_NAME_ALREADY_EXISTS_ERROR

    async def test_duplicate_wish_name_is_rejected(
        self, client: AsyncClient, test_list: ListModel, auth_headers: dict
    ):
        assert (
            await _post_wish(client, test_list.list_id, auth_headers, name="Dune")
        ).status_code == 200
        res = await _post_wish(client, test_list.list_id, auth_headers, name="dune")
        assert res.status_code == 409
        assert res.json()["detail"] == WISH_ALREADY_EXISTS_ERROR

    async def test_another_users_list_is_not_found(
        self, client: AsyncClient, test_list: ListModel, auth_headers_user2: dict
    ):
        res = await _post_wish(
            client, test_list.list_id, auth_headers_user2, name="Dune"
        )
        assert res.status_code == 404
        assert res.json()["detail"] == LIST_NOT_FOUND_ERROR


class TestReadAndDeleteWish:
    async def test_another_users_list_is_not_found(
        self,
        client: AsyncClient,
        test_list: ListModel,
        auth_headers: dict,
        auth_headers_user2: dict,
    ):
        wish = (
            await _post_wish(client, test_list.list_id, auth_headers, name="Dune")
        ).json()
        url = f"/api/lists/{test_list.list_id}/wishes"
        assert (await client.get(url, headers=auth_headers_user2)).status_code == 404
        assert (
            await client.delete(f"{url}/{wish['wish_id']}", headers=auth_headers_user2)
        ).status_code == 404
        assert (await client.get(url, headers=auth_headers)).json() == [wish]

    async def test_delete_is_idempotent(
        self, client: AsyncClient, test_list: ListModel, auth_headers: dict
    ):
        wish = (
            await _post_wish(client, test_list.list_id, auth_headers, name="Dune")
        ).json()
        url = f"/api/lists/{test_list.list_id}/wishes/{wish['wish_id']}"
        assert (await client.delete(url, headers=auth_headers)).status_code == 204
        assert (await client.delete(url, headers=auth_headers)).status_code == 204
        listed = await client.get(
            f"/api/lists/{test_list.list_id}/wishes", headers=auth_headers
        )
        assert listed.json() == []


class TestUpdateWish:
    async def test_sets_then_clears_icon(
        self, client: AsyncClient, test_list: ListModel, auth_headers: dict
    ):
        wish = (
            await _post_wish(client, test_list.list_id, auth_headers, name="Dune")
        ).json()
        url = f"/api/lists/{test_list.list_id}/wishes"

        res = await client.put(
            f"{url}/{wish['wish_id']}", json={"icon": "📚"}, headers=auth_headers
        )
        assert res.status_code == 200
        assert (await client.get(url, headers=auth_headers)).json()[0]["icon"] == "📚"

        res = await client.put(
            f"{url}/{wish['wish_id']}", json={"icon": None}, headers=auth_headers
        )
        assert res.status_code == 200
        assert res.json()["icon"] is None
        assert (await client.get(url, headers=auth_headers)).json()[0]["icon"] is None

    async def test_missing_icon_is_rejected(
        self, client: AsyncClient, test_list: ListModel, auth_headers: dict
    ):
        wish = (
            await _post_wish(client, test_list.list_id, auth_headers, name="Dune")
        ).json()
        res = await client.put(
            f"/api/lists/{test_list.list_id}/wishes/{wish['wish_id']}",
            json={},
            headers=auth_headers,
        )
        assert res.status_code == 422

    async def test_unknown_wish_is_not_found(
        self, client: AsyncClient, test_list: ListModel, auth_headers: dict
    ):
        res = await client.put(
            f"/api/lists/{test_list.list_id}/wishes/{uuid.uuid4()}",
            json={"icon": "📚"},
            headers=auth_headers,
        )
        assert res.status_code == 404
        assert res.json()["detail"] == WISH_NOT_FOUND_ERROR

    async def test_another_users_list_is_not_found(
        self,
        client: AsyncClient,
        test_list: ListModel,
        auth_headers: dict,
        auth_headers_user2: dict,
    ):
        wish = (
            await _post_wish(client, test_list.list_id, auth_headers, name="Dune")
        ).json()
        res = await client.put(
            f"/api/lists/{test_list.list_id}/wishes/{wish['wish_id']}",
            json={"icon": "📚"},
            headers=auth_headers_user2,
        )
        assert res.status_code == 404
        assert res.json()["detail"] == LIST_NOT_FOUND_ERROR


class TestWishLifecycle:
    async def test_ranking_item_with_wish_name_removes_wish(
        self, client: AsyncClient, test_list: ListModel, auth_headers: dict
    ):
        await _post_wish(client, test_list.list_id, auth_headers, name="Dune")
        created = await client.post(
            "/api/items/",
            params={"list_id": str(test_list.list_id)},
            json={"name": "DUNE"},
            headers=auth_headers,
        )
        assert created.status_code == 200
        listed = await client.get(
            f"/api/lists/{test_list.list_id}/wishes", headers=auth_headers
        )
        assert listed.json() == []

    async def test_deleting_list_removes_wishes(
        self,
        client: AsyncClient,
        test_list: ListModel,
        auth_headers: dict,
        test_db: AsyncSession,
    ):
        await _post_wish(client, test_list.list_id, auth_headers, name="Dune")
        res = await client.delete(
            f"/api/lists/{test_list.list_id}", headers=auth_headers
        )
        assert res.status_code == 204
        count = await test_db.scalar(select(func.count()).select_from(WishModel))
        assert count == 0
