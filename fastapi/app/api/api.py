from fastapi import APIRouter

from app.api.endpoints import ai, items, lists, users, wishes

api_router = APIRouter()

api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(lists.router, prefix="/lists", tags=["lists"])
api_router.include_router(items.router, prefix="/items", tags=["items"])
api_router.include_router(ai.router, prefix="/ai", tags=["ai"])
api_router.include_router(wishes.router, prefix="/lists", tags=["wishes"])
