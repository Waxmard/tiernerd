import asyncio
import logging
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    AI_NOT_CONFIGURED_ERROR,
    AI_UNAVAILABLE_ERROR,
    LIST_NOT_FOUND_ERROR,
)
from app.crud import item as item_crud, list as list_crud, wish as wish_crud
from app.db.database import get_db
from app.schemas.ai import (
    EmojiFillResult,
    EmojiSuggestionRequest,
    EmojiSuggestions,
    ItemSuggestion,
    ListAnswer,
    ListQuestionRequest,
    ListSuggestion,
    SuggestionRequest,
)
from app.schemas.user import User
from app.services.auth import get_current_user
from app.services.emoji_suggestion import suggest_emojis
from app.services.item_suggestion import suggest_next_item, suggest_next_list
from app.services.list_question import answer_list_question
from app.services.list_service import get_items_best_first
from app.settings import get_settings


def require_ai() -> None:
    if not get_settings().AI_PROJECT:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=AI_NOT_CONFIGURED_ERROR,
        )


router = APIRouter(dependencies=[Depends(get_current_user), Depends(require_ai)])
logger = logging.getLogger(__name__)

EMOJI_FILL_BATCH = 40
EMOJI_FILL_DEADLINE = 7
_fill_executor = ThreadPoolExecutor(max_workers=8, thread_name_prefix="emoji-fill")


def _pick_item_emoji(name: str, description: str, list_title: str) -> str:
    return suggest_emojis(name.casefold(), "item", description, list_title)[0]


@router.post("/emoji", response_model=EmojiSuggestions)
async def suggest_emoji_for_name(payload: EmojiSuggestionRequest) -> Any:
    """
    Suggest up to three emoji for a list or item name.
    """
    try:
        emojis = await asyncio.to_thread(
            suggest_emojis,
            payload.name.casefold(),
            payload.kind,
            payload.description,
            payload.list_title,
        )
    except Exception:
        logger.warning("Emoji suggestion failed", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=AI_UNAVAILABLE_ERROR,
        ) from None

    return {"emojis": list(emojis)}


@router.post("/lists/{list_id}/item-emojis", response_model=EmojiFillResult)
async def fill_item_emojis(
    list_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Give an AI-picked emoji to up to forty items and wishlist entries in a list
    that have none.
    """
    list_obj = await list_crud.get_by_id_and_user(db, list_id, current_user.user_id)
    if list_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=LIST_NOT_FOUND_ERROR
        )
    list_title = list_obj.title.strip()
    missing = [
        (item.item_id, item.name, (item.description or "")[:500].strip())
        for item in await item_crud.get_by_list_id(db, list_id)
        if item.icon is None
    ]
    missing += [
        (wish.wish_id, wish.name, (wish.description or "")[:500].strip())
        for wish in await wish_crud.get_by_list_id(db, list_id)
        if wish.icon is None
    ]
    await db.commit()
    batch = missing[:EMOJI_FILL_BATCH]
    if not batch:
        return {"updated": 0, "remaining": 0}

    loop = asyncio.get_running_loop()
    futures = [
        loop.run_in_executor(
            _fill_executor, _pick_item_emoji, name, description, list_title
        )
        for _, name, description in batch
    ]
    done, pending = await asyncio.wait(futures, timeout=EMOJI_FILL_DEADLINE)
    for future in pending:
        future.cancel()
    picks = {
        item_id: future.result()
        for (item_id, _, _), future in zip(batch, futures, strict=True)
        if future in done and future.exception() is None
    }
    if len(picks) < len(batch):
        error = next((f.exception() for f in done if f.exception()), None)
        logger.warning(
            "Emoji fill skipped %d of %d items",
            len(batch) - len(picks),
            len(batch),
            exc_info=error,
        )

    updated = 0
    if picks:
        locked = await list_crud.get_by_id_and_user(
            db, list_id, current_user.user_id, for_update=True
        )
        if locked is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail=LIST_NOT_FOUND_ERROR
            )
        now = datetime.now(UTC)
        for item in await item_crud.get_by_list_id(db, list_id):
            emoji = picks.get(item.item_id)
            if emoji is not None and item.icon is None:
                item.icon = emoji
                item.updated_at = now
                updated += 1
        if updated:
            locked.updated_at = now
        for wish in await wish_crud.get_by_list_id(db, list_id):
            emoji = picks.get(wish.wish_id)
            if emoji is not None and wish.icon is None:
                wish.icon = emoji
                updated += 1
    return {"updated": updated, "remaining": len(missing) - updated}


@router.post("/lists/{list_id}/next-item", response_model=ItemSuggestion)
async def suggest_next_list_item(
    list_id: uuid.UUID,
    payload: SuggestionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Suggest one new item name for a list.
    """
    list_obj = await list_crud.get_by_id_and_user(db, list_id, current_user.user_id)
    if list_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=LIST_NOT_FOUND_ERROR
        )
    title = list_obj.title.strip()
    description = (list_obj.description or "")[:500].strip()
    ranked = [
        item.name
        for item in get_items_best_first(await item_crud.get_by_list_id(db, list_id))
    ]
    avoid = [
        wish.name for wish in await wish_crud.get_by_list_id(db, list_id)
    ] + payload.exclude
    await db.commit()

    try:
        name = await asyncio.to_thread(
            suggest_next_item, title, description, ranked, avoid
        )
    except Exception:
        logger.warning("Item suggestion failed", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=AI_UNAVAILABLE_ERROR,
        ) from None

    return {"name": name}


@router.post("/lists/{list_id}/answer", response_model=ListAnswer)
async def ask_list_question(
    list_id: uuid.UUID,
    payload: ListQuestionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Answer a question about one list from its ranked items and wishlist.
    """
    list_obj = await list_crud.get_by_id_and_user(db, list_id, current_user.user_id)
    if list_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=LIST_NOT_FOUND_ERROR
        )
    title = list_obj.title.strip()
    description = (list_obj.description or "")[:500].strip()
    scored = list_obj.ranking_mode == "score"
    ranked = [
        (item.name, item.rating if scored else None, item.description or "")
        for item in get_items_best_first(await item_crud.get_by_list_id(db, list_id))
    ]
    wishlist = [
        (wish.name, wish.description or "")
        for wish in await wish_crud.get_by_list_id(db, list_id)
    ]
    history = [(turn.question, turn.answer) for turn in payload.history]
    await db.commit()

    try:
        answer = await asyncio.to_thread(
            answer_list_question,
            title,
            description,
            ranked,
            wishlist,
            history,
            payload.question,
        )
    except Exception:
        logger.warning("List answer failed", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=AI_UNAVAILABLE_ERROR,
        ) from None

    return {"answer": answer}


@router.post("/next-list", response_model=ListSuggestion)
async def suggest_next_list_title(
    payload: SuggestionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Suggest one new list title for the current user.
    """
    existing = [
        row[0].title
        for row in await list_crud.get_by_user_with_stats(db, current_user.user_id)
    ] + payload.exclude
    await db.commit()

    try:
        title = await asyncio.to_thread(suggest_next_list, existing)
    except Exception:
        logger.warning("List suggestion failed", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=AI_UNAVAILABLE_ERROR,
        ) from None

    return {"title": title}
