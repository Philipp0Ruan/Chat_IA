import logging
from typing import Dict, List, Optional

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

Message = Dict[str, str]

GENERIC_AI_ERROR = (
    "Desculpe, não consegui obter uma resposta agora. Tente novamente em instantes."
)


class AIService:
    def get_response(
        self,
        question: str,
        history: Optional[List[Message]] = None,
        provider: Optional[str] = None,
        model: Optional[str] = None,
    ) -> str:
        provider = (provider or settings.AI_PROVIDER or "mock").strip().lower()
        history = history or []

        try:
            if provider == "openai":
                return self._openai(question, history, model)
            if provider == "anthropic":
                return self._anthropic(question, history, model)
            if provider in ("google", "gemini"):
                return self._google(question, history, model)
            return self._mock(question)
        except httpx.HTTPStatusError as e:
            logger.error(
                "AI provider %s returned HTTP %s: %s",
                provider,
                e.response.status_code,
                e.response.text[:500],
            )
            return GENERIC_AI_ERROR
        except httpx.HTTPError:
            logger.exception("AI provider %s network error", provider)
            return GENERIC_AI_ERROR
        except Exception:  # noqa: BLE001
            logger.exception("AI provider %s unexpected error", provider)
            return GENERIC_AI_ERROR

    @staticmethod
    def parse_model_id(model_id: Optional[str]) -> tuple[Optional[str], Optional[str]]:
        if not model_id:
            return None, None
        if ":" not in model_id:
            return model_id.strip().lower() or None, None
        provider, _, model = model_id.partition(":")
        return provider.strip().lower() or None, model.strip() or None

    def _mock(self, question: str) -> str:
        return (
            f"[modo mock] Resposta simulada para: \"{question}\".\n"
            "Defina AI_PROVIDER=openai|anthropic|google no .env e a chave de API correspondente "
            "para receber respostas reais."
        )

    def _openai(self, question: str, history: List[Message], model: Optional[str] = None) -> str:
        if not settings.OPENAI_API_KEY:
            logger.warning("OPENAI_API_KEY não configurada")
            return GENERIC_AI_ERROR

        messages: List[Message] = []
        if settings.AI_SYSTEM_PROMPT:
            messages.append({"role": "system", "content": settings.AI_SYSTEM_PROMPT})
        for m in history:
            if m.get("role") in ("user", "assistant"):
                messages.append({"role": m["role"], "content": m["content"]})
        messages.append({"role": "user", "content": question})

        with httpx.Client(timeout=settings.AI_TIMEOUT_SECONDS) as client:
            resp = client.post(
                f"{settings.OPENAI_BASE_URL.rstrip('/')}/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model or settings.OPENAI_MODEL,
                    "messages": messages,
                    "max_tokens": settings.AI_MAX_TOKENS,
                    "temperature": settings.AI_TEMPERATURE,
                },
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"].strip()

    def _anthropic(self, question: str, history: List[Message], model: Optional[str] = None) -> str:
        if not settings.ANTHROPIC_API_KEY:
            logger.warning("ANTHROPIC_API_KEY não configurada")
            return GENERIC_AI_ERROR

        messages: List[Message] = []
        for m in history:
            if m.get("role") in ("user", "assistant"):
                messages.append({"role": m["role"], "content": m["content"]})
        messages.append({"role": "user", "content": question})

        body = {
            "model": model or settings.ANTHROPIC_MODEL,
            "max_tokens": settings.AI_MAX_TOKENS,
            "temperature": settings.AI_TEMPERATURE,
            "messages": messages,
        }
        if settings.AI_SYSTEM_PROMPT:
            body["system"] = settings.AI_SYSTEM_PROMPT

        with httpx.Client(timeout=settings.AI_TIMEOUT_SECONDS) as client:
            resp = client.post(
                f"{settings.ANTHROPIC_BASE_URL.rstrip('/')}/messages",
                headers={
                    "x-api-key": settings.ANTHROPIC_API_KEY,
                    "anthropic-version": "2023-06-01",
                    "Content-Type": "application/json",
                },
                json=body,
            )
            resp.raise_for_status()
            blocks = resp.json().get("content", [])
            return "".join(b.get("text", "") for b in blocks if b.get("type") == "text").strip()

    def _google(self, question: str, history: List[Message], model: Optional[str] = None) -> str:
        if not settings.GOOGLE_API_KEY:
            logger.warning("GOOGLE_API_KEY não configurada")
            return GENERIC_AI_ERROR

        contents = []
        for m in history:
            role = "user" if m.get("role") == "user" else "model"
            contents.append({"role": role, "parts": [{"text": m.get("content", "")}]})
        contents.append({"role": "user", "parts": [{"text": question}]})

        body = {
            "contents": contents,
            "generationConfig": {
                "maxOutputTokens": settings.AI_MAX_TOKENS,
                "temperature": settings.AI_TEMPERATURE,
            },
        }
        if settings.AI_SYSTEM_PROMPT:
            body["systemInstruction"] = {"parts": [{"text": settings.AI_SYSTEM_PROMPT}]}

        url = (
            f"{settings.GOOGLE_BASE_URL.rstrip('/')}"
            f"/models/{model or settings.GOOGLE_MODEL}:generateContent"
        )
        with httpx.Client(timeout=settings.AI_TIMEOUT_SECONDS) as client:
            resp = client.post(
                url,
                headers={
                    "x-goog-api-key": settings.GOOGLE_API_KEY,
                    "Content-Type": "application/json",
                },
                json=body,
            )
            resp.raise_for_status()
            candidates = resp.json().get("candidates") or []
            if not candidates:
                logger.warning("Resposta vazia do Google")
                return GENERIC_AI_ERROR
            parts = candidates[0].get("content", {}).get("parts", [])
            return "".join(p.get("text", "") for p in parts).strip()
