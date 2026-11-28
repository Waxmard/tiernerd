from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

ListSort = Literal["modified", "manual", "title", "created"]


class UserBase(BaseModel):
    email: EmailStr
    username: str | None = Field(None, min_length=3, max_length=50)


class GoogleLogin(BaseModel):
    id_token: str


class ListSortUpdate(BaseModel):
    list_sort: ListSort

    model_config = ConfigDict(extra="forbid")


class User(UserBase):
    user_id: UUID
    created_at: datetime
    updated_at: datetime
    is_admin: bool
    photo_url: str | None = None
    background_photo_id: UUID | None = None
    list_sort: ListSort = "modified"

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenPayload(BaseModel):
    sub: str | None = None
