import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User


async def get_user_by_email(db: AsyncSession, email: str) -> User | None:
    result = await db.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


async def get_user_by_id(db: AsyncSession, user_id: uuid.UUID) -> User | None:
    result = await db.execute(select(User).where(User.user_id == user_id))
    return result.scalar_one_or_none()


async def create_user(
    db: AsyncSession,
    *,
    email: str,
    username: str | None = None,
    photo_url: str | None = None,
) -> User:
    db_obj = User(
        user_id=uuid.uuid4(),
        email=email,
        username=username,
        photo_url=photo_url,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )
    db.add(db_obj)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def set_background_photo(
    db: AsyncSession, db_obj: User, photo_id: uuid.UUID | None
) -> User:
    db_obj.background_photo_id = photo_id
    db.add(db_obj)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def set_list_sort(db: AsyncSession, db_obj: User, list_sort: str) -> User:
    db_obj.list_sort = list_sort
    db.add(db_obj)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj
