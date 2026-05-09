import json
import secrets as _secrets
from typing import List

from pydantic_settings import BaseSettings

_INSECURE_SECRET_KEYS = {
    "",
    "your-secret-key-here",
    "your-super-secret-key-change-this-in-production",
    "change-me",
    "changeme",
}


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./qa_ai.db"

    SECRET_KEY: str = ""
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    ALLOWED_ORIGINS: str = "http://localhost:3000"

    AI_PROVIDER: str = "mock"
    AI_SYSTEM_PROMPT: str = "Você é um assistente útil. Responda em português."
    AI_MAX_TOKENS: int = 1024
    AI_TEMPERATURE: float = 0.7
    AI_TIMEOUT_SECONDS: int = 60
    AI_MODELS: str = (
        "openai:gpt-4o-mini|GPT-4o mini,"
        "openai:gpt-4o|GPT-4o,"
        "anthropic:claude-haiku-4-5-20251001|Claude Haiku 4.5,"
        "anthropic:claude-sonnet-4-6|Claude Sonnet 4.6,"
        "anthropic:claude-opus-4-7|Claude Opus 4.7,"
        "google:gemini-1.5-flash|Gemini 1.5 Flash,"
        "google:gemini-1.5-pro|Gemini 1.5 Pro,"
        "mock:mock|Mock (dev)"
    )

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"

    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-haiku-4-5-20251001"
    ANTHROPIC_BASE_URL: str = "https://api.anthropic.com/v1"

    GOOGLE_API_KEY: str = ""
    GOOGLE_MODEL: str = "gemini-1.5-flash"
    GOOGLE_BASE_URL: str = "https://generativelanguage.googleapis.com/v1beta"

    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""

    FRONTEND_URL: str = "http://localhost:3000"
    RESET_TOKEN_EXPIRE_MINUTES: int = 60

    @property
    def AI_MODELS_LIST(self) -> List[dict]:
        provider_labels = {
            "openai": "OpenAI",
            "anthropic": "Anthropic",
            "google": "Google",
            "gemini": "Google",
            "mock": "Dev",
        }
        result: List[dict] = []
        for raw in (self.AI_MODELS or "").split(","):
            entry = raw.strip()
            if not entry:
                continue
            id_part, _, label_part = entry.partition("|")
            id_part = id_part.strip()
            if not id_part or ":" not in id_part:
                continue
            provider_key, _, model_name = id_part.partition(":")
            provider_key = provider_key.strip().lower()
            label = label_part.strip() or model_name.strip()
            result.append({
                "id": id_part,
                "label": label,
                "provider": provider_labels.get(provider_key, provider_key.title()),
            })
        return result

    @property
    def ALLOWED_ORIGINS_LIST(self) -> List[str]:
        raw = (self.ALLOWED_ORIGINS or "").strip()
        if not raw:
            return []
        if raw.startswith("[") and raw.endswith("]"):
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    return [str(item).strip() for item in parsed if str(item).strip()]
            except ValueError:
                pass
        return [origin.strip() for origin in raw.split(",") if origin.strip()]

    class Config:
        env_file = ".env"


settings = Settings()


def _validate_secret_key() -> None:
    raw = (settings.SECRET_KEY or "").strip()
    if raw.lower() in _INSECURE_SECRET_KEYS or len(raw) < 32:
        suggestion = _secrets.token_hex(32)
        raise RuntimeError(
            "SECRET_KEY ausente, fraca ou padrão. Defina uma chave forte (>=32 chars) "
            "no .env. Exemplo gerado para você: SECRET_KEY="
            + suggestion
        )


_validate_secret_key()
