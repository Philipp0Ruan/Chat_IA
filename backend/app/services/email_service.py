import smtplib
import ssl
from email.message import EmailMessage
from app.core.config import settings


def _is_smtp_configured() -> bool:
    return bool(settings.SMTP_USER and settings.SMTP_PASSWORD)


def send_password_reset_email(to_email: str, token: str) -> None:
    reset_link = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={token}"

    if not _is_smtp_configured():
        print("=" * 70)
        print("[EMAIL DEV] SMTP não configurado. Não enviei email de verdade.")
        print(f"[EMAIL DEV] Para: {to_email}")
        print(f"[EMAIL DEV] Link de reset: {reset_link}")
        print("=" * 70)
        return

    sender = settings.SMTP_FROM or settings.SMTP_USER

    message = EmailMessage()
    message["Subject"] = "Recuperação de senha"
    message["From"] = sender
    message["To"] = to_email
    message.set_content(
        f"Você solicitou a redefinição de senha.\n\n"
        f"Clique no link abaixo para criar uma nova senha (válido por "
        f"{settings.RESET_TOKEN_EXPIRE_MINUTES} minutos):\n\n"
        f"{reset_link}\n\n"
        f"Se você não solicitou esta recuperação, ignore este email."
    )
    message.add_alternative(
        f"""\
<html>
  <body style="font-family: Arial, sans-serif; color: #1f2937;">
    <h2>Recuperação de senha</h2>
    <p>Você solicitou a redefinição da sua senha.</p>
    <p>Clique no botão abaixo para criar uma nova senha
       (válido por {settings.RESET_TOKEN_EXPIRE_MINUTES} minutos):</p>
    <p>
      <a href="{reset_link}"
         style="display:inline-block;padding:12px 24px;background:linear-gradient(135deg,#4f8bff,#1f3bd6);
                color:#fff;text-decoration:none;border-radius:999px;font-weight:bold;">
        Redefinir senha
      </a>
    </p>
    <p>Ou copie e cole este link no navegador:</p>
    <p><a href="{reset_link}">{reset_link}</a></p>
    <hr/>
    <p style="font-size:12px;color:#6b7280;">
      Se você não solicitou esta recuperação, ignore este email.
    </p>
  </body>
</html>
""",
        subtype="html",
    )

    context = ssl.create_default_context()
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
        server.starttls(context=context)
        server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(message)
