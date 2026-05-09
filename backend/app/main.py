from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.core.config import settings
from app.core.database import Base, engine
from app.models import user as user_model  # noqa: F401
from app.models import conversation as conversation_model  # noqa: F401
from app.routes import auth, chat

Base.metadata.create_all(bind=engine)


def _run_migrations():
    insp = inspect(engine)
    tables = set(insp.get_table_names())
    statements = []
    backfills = []

    if "users" in tables:
        cols = {c["name"] for c in insp.get_columns("users")}
        if "reset_token_hash" not in cols:
            statements.append("ALTER TABLE users ADD COLUMN reset_token_hash VARCHAR")
            if "reset_token" in cols:
                # Invalida tokens em texto plano migrando-os para nulos —
                # usuários precisam solicitar nova recuperação após o upgrade.
                backfills.append("UPDATE users SET reset_token_hash = NULL")
                backfills.append("UPDATE users SET reset_token = NULL")
        if "reset_token_expires_at" not in cols:
            statements.append("ALTER TABLE users ADD COLUMN reset_token_expires_at DATETIME")
        if "password_changed_at" not in cols:
            statements.append("ALTER TABLE users ADD COLUMN password_changed_at DATETIME")
        if "bg_type" not in cols:
            statements.append("ALTER TABLE users ADD COLUMN bg_type VARCHAR")
        if "bg_value" not in cols:
            statements.append("ALTER TABLE users ADD COLUMN bg_value VARCHAR")

    if "conversations" in tables:
        cols = {c["name"] for c in insp.get_columns("conversations")}
        if "status" not in cols:
            statements.append("ALTER TABLE conversations ADD COLUMN status VARCHAR DEFAULT 'active'")
            backfills.append("UPDATE conversations SET status = 'active' WHERE status IS NULL")

    if "messages" in tables:
        cols = {c["name"] for c in insp.get_columns("messages")}
        if "acao" not in cols:
            statements.append("ALTER TABLE messages ADD COLUMN acao VARCHAR")
            backfills.append(
                "UPDATE messages SET acao = CASE "
                "WHEN role = 'user' THEN 'P' "
                "WHEN role = 'assistant' THEN 'R' "
                "ELSE COALESCE(role, 'R') END"
            )
        if "feedback" not in cols:
            statements.append("ALTER TABLE messages ADD COLUMN feedback INTEGER")
        if "feedback_reasons" not in cols:
            statements.append("ALTER TABLE messages ADD COLUMN feedback_reasons TEXT")
        if "feedback_comment" not in cols:
            statements.append("ALTER TABLE messages ADD COLUMN feedback_comment TEXT")

    if statements or backfills:
        with engine.begin() as conn:
            for stmt in statements:
                conn.execute(text(stmt))
            for stmt in backfills:
                conn.execute(text(stmt))


_run_migrations()

app = FastAPI(
    title="Q&A AI System",
    description="Sistema de Perguntas e Respostas com IA",
    version="1.0.0",
)

_allowed_origins = settings.ALLOWED_ORIGINS_LIST or ["http://localhost:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=[],
    max_age=600,
)


@app.middleware("http")
async def _security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    response.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
    return response


app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(chat.router, prefix="/chat", tags=["chat"])


@app.get("/")
async def root():
    return {"message": "Q&A AI System API"}
