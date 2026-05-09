import json
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, field_validator


class QuestionRequest(BaseModel):
    question: str
    model: str | None = None


class ChatResponse(BaseModel):
    response: str


class MessageOut(BaseModel):
    id: int
    acao: str
    content: str
    feedback: Optional[int] = None
    feedback_reasons: List[str] = []
    feedback_comment: Optional[str] = None
    created_at: datetime

    @field_validator("feedback_reasons", mode="before")
    @classmethod
    def _parse_reasons(cls, v):
        if v is None or v == "":
            return []
        if isinstance(v, list):
            return v
        try:
            parsed = json.loads(v)
            return parsed if isinstance(parsed, list) else []
        except (TypeError, ValueError):
            return []

    class Config:
        from_attributes = True


class ConversationSummary(BaseModel):
    id: int
    title: str
    updated_at: datetime

    class Config:
        from_attributes = True


class ConversationDetail(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime
    messages: List[MessageOut]

    class Config:
        from_attributes = True


class AskInConversationResponse(BaseModel):
    conversation_id: int
    title: str
    user_message: MessageOut
    assistant_message: MessageOut


class ModelOption(BaseModel):
    id: str
    label: str
    provider: str


class ModelsResponse(BaseModel):
    default: str | None
    models: List[ModelOption]


class FeedbackRequest(BaseModel):
    feedback: int
    reasons: List[str] = []
    comment: Optional[str] = None
