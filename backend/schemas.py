from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class InteractionCreate(BaseModel):
    user_id: int = Field(..., ge=1)
    product_id: int = Field(..., ge=1)
    interaction_type: Literal["view", "like", "dislike", "rating", "purchase"]
    rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)


class DemoUserCreate(BaseModel):
    display_name: str = Field(..., min_length=2, max_length=60)
    preferred_categories: List[str] = Field(..., min_length=1, max_length=8)
