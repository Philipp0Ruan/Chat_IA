import logging
import secrets
import time
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    constant_time_equals,
    create_access_token,
    get_current_user_email,
    get_password_hash,
    hash_reset_token,
    validate_password_strength,
    verify_password,
)
from app.models.user import User
from app.schemas.user import (
    BackgroundUpdate,
    ForgotPasswordRequest,
    MessageResponse,
    ResetPasswordRequest,
    Token,
    UserCreate,
    UserResponse,
)
from app.services.email_service import send_password_reset_email

logger = logging.getLogger(__name__)
router = APIRouter()

GENERIC_FORGOT_MESSAGE = (
    "Se este email estiver cadastrado, enviaremos um link de recuperação."
)


def _normalize_email(value: Optional[str]) -> str:
    return (value or "").strip().lower()


@router.post("/register", response_model=UserResponse)
def register(user: UserCreate, db: Session = Depends(get_db)):
    pwd_error = validate_password_strength(user.password)
    if pwd_error:
        raise HTTPException(status_code=400, detail=pwd_error)

    email = _normalize_email(user.email)
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="Email já cadastrado.")

    db_user = User(
        email=email,
        hashed_password=get_password_hash(user.password),
        first_name=user.first_name,
        last_name=user.last_name,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


@router.post("/login", response_model=Token)
async def login(request: Request, db: Session = Depends(get_db)):
    content_type = request.headers.get("content-type", "")
    username: Optional[str] = None
    password: Optional[str] = None

    if content_type.startswith("application/json"):
        try:
            data = await request.json()
        except Exception:
            data = {}
        username = data.get("username") or data.get("email")
        password = data.get("password")
    else:
        form_data = await request.form()
        username = form_data.get("username") or form_data.get("email")
        password = form_data.get("password")

    if not username or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username/email e senha são obrigatórios.",
        )

    email = _normalize_email(username)
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.is_active or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou senha incorretos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", response_model=UserResponse)
def get_me(
    db: Session = Depends(get_db),
    user_email: str = Depends(get_current_user_email),
):
    user = db.query(User).filter(User.email == user_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    return user


@router.patch("/me/background", response_model=UserResponse)
def update_background(
    payload: BackgroundUpdate,
    db: Session = Depends(get_db),
    user_email: str = Depends(get_current_user_email),
):
    user = db.query(User).filter(User.email == user_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    user.bg_type = payload.bg_type
    user.bg_value = payload.bg_value
    db.commit()
    db.refresh(user)
    return user


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    started = time.perf_counter()
    email = _normalize_email(payload.email)
    user = db.query(User).filter(User.email == email).first()

    if user:
        token = secrets.token_urlsafe(48)
        user.reset_token_hash = hash_reset_token(token)
        user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=settings.RESET_TOKEN_EXPIRE_MINUTES
        )
        db.commit()
        try:
            background_tasks.add_task(send_password_reset_email, user.email, token)
        except Exception:  # noqa: BLE001
            logger.exception("Falha ao agendar envio de email de reset")

    # Tempo mínimo constante para reduzir enumeração de emails por timing.
    elapsed = time.perf_counter() - started
    if elapsed < 0.25:
        time.sleep(0.25 - elapsed)

    return {"message": GENERIC_FORGOT_MESSAGE}


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    pwd_error = validate_password_strength(payload.new_password)
    if pwd_error:
        raise HTTPException(status_code=400, detail=pwd_error)

    token_hash = hash_reset_token(payload.token)
    user = (
        db.query(User)
        .filter(User.reset_token_hash.isnot(None))
        .filter(User.reset_token_hash == token_hash)
        .first()
    )

    invalid = HTTPException(status_code=400, detail="Token inválido ou expirado.")
    if not user or not user.reset_token_hash or not user.reset_token_expires_at:
        raise invalid
    if not constant_time_equals(user.reset_token_hash, token_hash):
        raise invalid

    expires_at = user.reset_token_expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise invalid

    user.hashed_password = get_password_hash(payload.new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    user.password_changed_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Senha redefinida com sucesso."}
