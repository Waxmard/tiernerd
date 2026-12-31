import pytest
from httpx import AsyncClient

from app import main


class _Unreachable:
    def connect(self) -> None:
        raise RuntimeError("secret-db-host")


async def test_health_hides_database_errors(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(main, "engine", _Unreachable())

    response = await client.get("/health")

    assert response.status_code == 503
    assert "secret-db-host" not in response.text
