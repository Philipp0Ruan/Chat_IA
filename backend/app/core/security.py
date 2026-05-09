import hashlib
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")

PASSWORD_MIN_LEN = 8
PASSWORD_MAX_LEN = 24
_PASSWORD_RULES = (
    (re.compile(r"[A-Z]"), "Senha deve conter pelo menos uma letra maiúscula."),
    (re.compile(r"[a-z]"), "Senha deve conter pelo menos uma letra minúscula."),
    (re.compile(r"[0-9]"), "Senha deve conter pelo menos um número."),
    (re.compile(r"[^A-Za-z0-9]"), "Senha deve conter pelo menos um caractere especial."),
)


def validate_password_strength(password: str) -> Optional[str]:
    if not isinstance(password, str):
        return "Senha inválida."
    if len(password) < PASSWORD_MIN_LEN or len(password) > PASSWORD_MAX_LEN:
        return f"Senha deve ter entre {PASSWORD_MIN_LEN} e {PASSWORD_MAX_LEN} caracteres."
    for pattern, message in _PASSWORD_RULES:
        if not pattern.search(password):
            return message
    return None


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def hash_reset_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def constant_time_equals(a: str, b: str) -> bool:
    return secrets.compare_digest(a or "", b or "")


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=15))
    to_encode.update({"exp": expire, "iat": now})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def _decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return None


def verify_token(token: str) -> Optional[str]:
    payload = _decode_token(token)
    if not payload:
        return None
    email = payload.get("sub")
    return email if isinstance(email, str) else None


def get_current_user_email(token: str = Depends(oauth2_scheme)) -> str:
    from app.core.database import SessionLocal
    from app.models.user import User

    payload = _decode_token(token)
    if not payload or not isinstance(payload.get("sub"), str):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido ou expirado",
            headers={"WWW-Authenticate": "Bearer"},
        )

    email: str = payload["sub"]
    iat_raw = payload.get("iat")

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token inválido ou expirado",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if user.password_changed_at and isinstance(iat_raw, (int, float)):
            issued_at = datetime.fromtimestamp(int(iat_raw), tz=timezone.utc)
            changed_at = user.password_changed_at
            if changed_at.tzinfo is None:
                changed_at = changed_at.replace(tzinfo=timezone.utc)
            if issued_at < changed_at:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Sessão expirada após alteração de senha. Faça login novamente.",
                    headers={"WWW-Authenticate": "Bearer"},
                )
    finally:
        db.close()

    return email
