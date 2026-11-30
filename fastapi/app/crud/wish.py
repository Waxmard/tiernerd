import uuid

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Wish as WishModel


async def get_by_list_id(db: AsyncSession, list_id: uuid.UUID) -> list[WishModel]:
    query = (
        select(WishModel)
        .where(WishModel.list_id == list_id)
        .order_by(WishModel.created_at.desc(), WishModel.wish_id)
    )
    result = await db.execute(query.execution_options(populate_existing=True))
    return list(result.scalars().all())


async def get_by_id(db: AsyncSession, wish_id: uuid.UUID) -> WishModel | None:
    query = select(WishModel).where(WishModel.wish_id == wish_id)
    result = await db.execute(query.execution_options(populate_existing=True))
    return result.scalar_one_or_none()


async def get_by_name_key(
    db: AsyncSession, list_id: uuid.UUID, name_key: str
) -> WishModel | None:
    query = select(WishModel).where(
        WishModel.list_id == list_id, WishModel.name_key == name_key
    )
    result = await db.execute(query.execution_options(populate_existing=True))
    return result.scalar_one_or_none()


async def delete_by_name_key(
    db: AsyncSession, list_id: uuid.UUID, name_key: str
) -> None:
    await db.execute(
        delete(WishModel).where(
            WishModel.list_id == list_id, WishModel.name_key == name_key
        )
    )


async def delete_by_id(
    db: AsyncSession, list_id: uuid.UUID, wish_id: uuid.UUID
) -> None:
    await db.execute(
        delete(WishModel).where(
            WishModel.list_id == list_id, WishModel.wish_id == wish_id
        )
    )
