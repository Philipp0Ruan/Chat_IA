import json
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.sql import func

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user_email
from app.models.conversation import Conversation, Message
from app.schemas.chat import (
    AskInConversationResponse,
    ConversationDetail,
    ConversationSummary,
    FeedbackRequest,
    ModelsResponse,
    QuestionRequest,
)
from app.services.ai_service import AIService

router = APIRouter()
ai_service = AIService()

ALLOWED_REASONS = {"incorreto", "lento", "com_vies", "nao_foi_pedido", "alucinou", "incompleto"}
MAX_QUESTION_LEN = 8000
MAX_FEEDBACK_COMMENT_LEN = 2000


def _make_title(text: str) -> str:
    text = (text or "").strip()
    if not text:
        return "Nova conversa"
    return text[:60] + ("…" if len(text) > 60 else "")


def _active_conversation(db: Session, conversation_id: int, user_email: str) -> Conversation:
    conv = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_email == user_email,
            Conversation.status == "active",
        )
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversa não encontrada")
    return conv


@router.get("/models", response_model=ModelsResponse)
def list_models(_: str = Depends(get_current_user_email)):
    return ModelsResponse(default=None, models=settings.AI_MODELS_LIST)


@router.get("/conversations", response_model=List[ConversationSummary])
def list_conversations(
    db: Session = Depends(get_db),
    user_email: str = Depends(get_current_user_email),
):
    return (
        db.query(Conversation)
        .filter(Conversation.user_email == user_email, Conversation.status == "active")
        .order_by(Conversation.updated_at.desc())
        .all()
    )


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    user_email: str = Depends(get_current_user_email),
):
    return _active_conversation(db, conversation_id, user_email)


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    user_email: str = Depends(get_current_user_email),
):
    conv = _active_conversation(db, conversation_id, user_email)
    conv.status = "deleted"
    db.commit()


@router.post("/ask", response_model=AskInConversationResponse)
def ask(
    request: QuestionRequest,
    conversation_id: int | None = None,
    db: Session = Depends(get_db),
    user_email: str = Depends(get_current_user_email),
):
    question = (request.question or "").strip()
    if not question:
        raise HTTPException(status_code=400, detail="A pergunta não pode estar vazia.")
    if len(question) > MAX_QUESTION_LEN:
        raise HTTPException(
            status_code=400,
            detail=f"Pergunta muito longa (máx {MAX_QUESTION_LEN} caracteres).",
        )

    if conversation_id is None:
        conv = Conversation(user_email=user_email, title=_make_title(question))
        db.add(conv)
        db.flush()
        history = []
    else:
        conv = _active_conversation(db, conversation_id, user_email)
        prior = (
            db.query(Message)
            .filter(Message.conversation_id == conv.id)
            .order_by(Message.id)
            .all()
        )
        history = [
            {"role": "user" if m.acao == "P" else "assistant", "content": m.content}
            for m in prior
        ]

    user_msg = Message(conversation_id=conv.id, role="user", acao="P", content=question)
    db.add(user_msg)
    db.flush()

    provider, model_name = ai_service.parse_model_id(request.model)
    answer = ai_service.get_response(
        question,
        history=history,
        provider=provider,
        model=model_name,
    )
    assistant_msg = Message(conversation_id=conv.id, role="assistant", acao="R", content=answer)
    db.add(assistant_msg)
    conv.updated_at = func.now()

    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    db.refresh(conv)

    return AskInConversationResponse(
        conversation_id=conv.id,
        title=conv.title,
        user_message=user_msg,
        assistant_message=assistant_msg,
    )


@router.post("/messages/{message_id}/feedback")
def set_feedback(
    message_id: int,
    payload: FeedbackRequest,
    db: Session = Depends(get_db),
    user_email: str = Depends(get_current_user_email),
):
    if payload.feedback not in (1, -1, 0):
        raise HTTPException(status_code=400, detail="Feedback deve ser 1, -1 ou 0.")

    msg = (
        db.query(Message)
        .join(Conversation, Conversation.id == Message.conversation_id)
        .filter(
            Message.id == message_id,
            Conversation.user_email == user_email,
            Conversation.status == "active",
        )
        .first()
    )
    if not msg:
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")
    if msg.acao != "R":
        raise HTTPException(status_code=400, detail="Feedback só é permitido em respostas da IA.")

    reasons = [r for r in (payload.reasons or []) if r in ALLOWED_REASONS]
    comment = (payload.comment or "").strip() or None
    if comment and len(comment) > MAX_FEEDBACK_COMMENT_LEN:
        raise HTTPException(
            status_code=400,
            detail=f"Comentário muito longo (máx {MAX_FEEDBACK_COMMENT_LEN} caracteres).",
        )

    if payload.feedback == 0:
        msg.feedback = None
        msg.feedback_reasons = None
        msg.feedback_comment = None
    else:
        msg.feedback = payload.feedback
        msg.feedback_reasons = json.dumps(reasons) if reasons else None
        msg.feedback_comment = comment

    db.commit()
    db.refresh(msg)
    return {
        "id": msg.id,
        "feedback": msg.feedback,
        "reasons": reasons,
        "comment": msg.feedback_comment,
    }
