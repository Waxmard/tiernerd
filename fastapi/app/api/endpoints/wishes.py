import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    ITEM_NAME_ALREADY_EXISTS_ERROR,
    LIST_NOT_FOUND_ERROR,
    WISH_ALREADY_EXISTS_ERROR,
    WISH_NOT_FOUND_ERROR,
)
from app.crud import item as item_crud, list as list_crud, wish as wish_crud
from app.db.database import get_db
from app.db.models import User as UserModel, Wish as WishModel
from app.schemas.item import Wish, WishCreate, WishUpdate
from app.services.auth import get_current_user

router = APIRouter()


@router.get("/{list_id}/wishes", response_model=list[Wish])
async def read_wishes(
    list_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
) -> list[Wish]:
    if await list_crud.get_by_id_and_user(db, list_id, current_user.user_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=LIST_NOT_FOUND_ERROR
        )
    return [
        Wish.model_validate(wish)
        for wish in await wish_crud.get_by_list_id(db, list_id)
    ]


@router.post("/{list_id}/wishes", response_model=Wish)
async def create_wish(
    list_id: uuid.UUID,
    wish_in: WishCreate,
    db: AsyncSession = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
) -> Wish:
    list_obj = await list_crud.get_by_id_and_user(
        db, list_id, current_user.user_id, for_update=True
    )
    if list_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=LIST_NOT_FOUND_ERROR
        )

    if wish_in.wish_id is not None:
        existing = await wish_crud.get_by_id(db, wish_in.wish_id)
        if existing is not None:
            if existing.list_id == list_obj.list_id:
                return Wish.model_validate(existing)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Wish ID already in use",
            )

    name_key = wish_in.name.casefold()
    if await item_crud.get_by_name_key(db, list_obj.list_id, name_key):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=ITEM_NAME_ALREADY_EXISTS_ERROR,
        )
    if await wish_crud.get_by_name_key(db, list_obj.list_id, name_key):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=WISH_ALREADY_EXISTS_ERROR,
        )

    wish_obj = WishModel(
        wish_id=wish_in.wish_id or uuid.uuid4(),
        list_id=list_obj.list_id,
        name=wish_in.name,
        description=wish_in.description,
        icon=wish_in.icon,
        created_at=datetime.now(UTC),
    )
    db.add(wish_obj)
    await db.flush()
    await db.commit()
    await db.refresh(wish_obj)
    return Wish.model_validate(wish_obj)


@router.put("/{list_id}/wishes/{wish_id}", response_model=Wish)
async def update_wish(
    list_id: uuid.UUID,
    wish_id: uuid.UUID,
    wish_in: WishUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
) -> Wish:
    list_obj = await list_crud.get_by_id_and_user(
        db, list_id, current_user.user_id, for_update=True
    )
    if list_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=LIST_NOT_FOUND_ERROR
        )
    wish_obj = await wish_crud.get_by_id(db, wish_id)
    if wish_obj is None or wish_obj.list_id != list_obj.list_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=WISH_NOT_FOUND_ERROR
        )
    wish_obj.icon = wish_in.icon
    await db.commit()
    await db.refresh(wish_obj)
    return Wish.model_validate(wish_obj)


@router.delete("/{list_id}/wishes/{wish_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_wish(
    list_id: uuid.UUID,
    wish_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
) -> None:
    if await list_crud.get_by_id_and_user(db, list_id, current_user.user_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=LIST_NOT_FOUND_ERROR
        )
    await wish_crud.delete_by_id(db, list_id, wish_id)
    await db.commit()
