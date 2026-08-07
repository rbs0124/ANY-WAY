# -*- coding: utf-8 -*-
"""
users.emails
------------
HTML 이메일(인증코드) 발송 헬퍼.

용도:
- 비밀번호 재설정 인증코드를 예쁜 HTML과 텍스트 멀티파트로 발송합니다.
- Django의 EmailMultiAlternatives를 사용하며, 실패 시 조용히 무시하도록(fail_silently)
  선택할 수 있습니다.

환경설정:
- DEFAULT_FROM_EMAIL, EMAIL_BACKEND 등은 settings.py / .env 로 제어합니다.
- 개발환경 기본은 콘솔 백엔드이므로 콘솔에 메일 본문이 출력됩니다.
- 실제 서비스에서는 SMTP나 트랜잭셔널 메일 서비스로 EMAIL_BACKEND를 전환하세요.

예시(views.py에서 사용):
    from .emails import send_password_reset_code_email

    send_password_reset_code_email(
        to_email=email,
        code=code,
        expiry_minutes=5,
        resend=False,
        fail_silently=True,
    )
"""

from typing import Optional

from django.conf import settings
from django.core.mail import EmailMultiAlternatives, send_mail

from .email_config import ensure_email_send_ready
from .http_email import send_brevo_email, uses_http_email


def _brand_name() -> str:
    """
    메일 제목/본문에서 사용할 브랜드명.
    settings에 SITE_NAME이 있으면 우선 사용하고, 없으면 '안양대'로 표시합니다.
    """
    return getattr(settings, "SITE_NAME", "안양대")


def _brand_accent_color() -> str:
    """
    버튼/코드 배경 등에 사용할 포인트 컬러.
    환경변수/설정으로 확장할 수 있도록 분리해 둡니다.
    """
    return "#4F46E5"  # indigo-600


def _deliver_email(
    *,
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str | None = None,
    from_email: str | None = None,
    fail_silently: bool = True,
    headers: dict | None = None,
) -> int:
    if uses_http_email():
        try:
            return send_brevo_email(
                to_email=to_email,
                subject=subject,
                text_body=text_body,
                html_body=html_body,
            )
        except Exception:
            if fail_silently:
                return 0
            raise

    ensure_email_send_ready()
    if html_body:
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=from_email or settings.DEFAULT_FROM_EMAIL,
            to=[to_email],
            headers=headers,
        )
        msg.attach_alternative(html_body, "text/html")
        return msg.send(fail_silently=fail_silently)

    return send_mail(
        subject,
        text_body,
        from_email or settings.DEFAULT_FROM_EMAIL,
        [to_email],
        fail_silently=fail_silently,
    )


def _subject_for_password_reset(resend: bool = False) -> str:
    base = f"[{_brand_name()}] 비밀번호 재설정 인증코드"
    return f"{base}(재발송)" if resend else base


def _build_password_reset_text(code: str, expiry_minutes: int) -> str:
    return (
        f"{_brand_name()} 비밀번호 재설정 인증코드 안내\n\n"
        f"아래 인증코드를 입력해 비밀번호 재설정을 완료해 주세요.\n\n"
        f"인증코드: {code}\n"
        f"유효시간: {expiry_minutes}분\n\n"
        "본 메일을 요청하지 않으셨다면 이 메일을 무시해 주세요.\n"
        "보안을 위해 이 코드를 타인과 공유하지 마세요.\n"
    )


def _build_password_reset_html(code: str, expiry_minutes: int) -> str:
    """
    간단한 인라인 스타일의 반응형 HTML을 생성합니다.
    외부 리소스 없이 대부분의 메일 클라이언트에서 잘 보이도록 구성합니다.
    """
    brand = _brand_name()
    accent = _brand_accent_color()
    safe_code = str(code).strip()

    return f"""\
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content=" width=device-width, initial-scale=1.0" />
  <title>{brand} 인증코드</title>
  <style>
    /* 기본 리셋 */
    body,table,td,a {{ -ms-text-size-adjust: 100%; -webkit-text-size-adjust: 100%; }}
    table,td {{ mso-table-lspace: 0pt; mso-table-rspace: 0pt; }}
    img {{ -ms-interpolation-mode: bicubic; }}
    body {{ margin:0; padding:0; width:100% !important; height:100% !important; background:#f6f7fb; color:#0f172a; }}
    a {{ color:{accent}; text-decoration:none; }}
    /* 컨테이너 */
    .container {{
      max-width: 560px;
      margin: 24px auto;
      background: #ffffff;
      border-radius: 12px;
      border: 1px solid #e5e7eb;
      overflow: hidden;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
    }}
    .header {{
      padding: 16px 20px;
      background: #ffffff;
      border-bottom: 1px solid #e5e7eb;
      display:flex;
      align-items:center;
      gap:12px;
    }}
    .brand-dot {{
      width: 10px; height: 10px; border-radius: 50%; background:{accent}; display:inline-block;
    }}
    .title {{
      font-size: 16px; font-weight: 700; color:#0f172a; margin:0;
    }}
    .body {{
      padding: 24px 20px;
      background: linear-gradient(180deg, #ffffff 0%, #fcfcff 100%);
    }}
    .h1 {{
      font-size: 20px; font-weight: 800; margin: 0 0 8px 0; color:#0f172a;
    }}
    .desc {{
      font-size: 14px; line-height: 1.6; color:#334155; margin: 0 0 20px 0;
    }}
    .code-box {{
      margin: 16px 0 18px 0;
      padding: 18px 20px;
      background: {accent};
      color: #ffffff;
      border-radius: 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      font-size: 22px;
      letter-spacing: 2px;
      font-weight: 800;
      text-align: center;
    }}
    .meta {{
      font-size: 12px; color:#475569; margin: 0 0 8px 0;
    }}
    .footnote {{
      font-size: 12px; color:#64748b; line-height:1.6; margin-top: 6px;
    }}
    .footer {{
      padding: 14px 20px;
      background: #fff;
      border-top: 1px solid #e5e7eb;
      text-align:center;
      color:#94a3b8;
      font-size: 12px;
    }}
    @media (max-width: 600px) {{
      .container {{ margin: 12px; }}
      .code-box {{ font-size: 20px; }}
      .h1 {{ font-size: 18px; }}
    }}
  </style>
</head>
<body>
  <div class="container" role="article" aria-roledescription="email">
    <div class="header">
      <span class="brand-dot" aria-hidden="true"></span>
      <h1 class="title">{brand}</h1>
    </div>
    <div class="body">
      <h2 class="h1">비밀번호 재설정 인증코드</h2>
      <p class="desc">
        아래 인증코드를 입력해 비밀번호 재설정을 완료해 주세요.
        보안을 위해 이 코드를 타인과 절대 공유하지 마세요.
      </p>

      <div class="code-box" aria-label="인증코드">{safe_code}</div>

      <p class="meta">유효시간: {expiry_minutes}분</p>
      <p class="footnote">
        본 메일을 요청하지 않으셨다면 이 메일을 무시하셔도 됩니다.
        이 메일은 발신 전용으로 회신이 수신되지 않을 수 있습니다.
      </p>
    </div>
    <div class="footer">
      © {brand}. All rights reserved.
    </div>
  </div>
</body>
</html>
"""


def _build_signup_verification_text(code: str, expiry_minutes: int) -> str:
    return (
        f"{_brand_name()} 회원가입 이메일 인증코드 안내\n\n"
        "회원가입을 완료하려면 아래 인증코드를 입력해 주세요.\n\n"
        f"인증코드: {code}\n"
        f"유효시간: {expiry_minutes}분\n\n"
        "본 메일을 요청하지 않으셨다면 이 메일을 무시해 주세요.\n"
        "보안을 위해 이 코드를 타인과 공유하지 마세요.\n"
    )


def _build_signup_verification_html(code: str, expiry_minutes: int) -> str:
    brand = _brand_name()
    accent = _brand_accent_color()
    safe_code = str(code).strip()

    return f"""\
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content=" width=device-width, initial-scale=1.0" />
  <title>{brand} 인증코드</title>
  <style>
    body,table,td,a {{ -ms-text-size-adjust: 100%; -webkit-text-size-adjust: 100%; }}
    table,td {{ mso-table-lspace: 0pt; mso-table-rspace: 0pt; }}
    img {{ -ms-interpolation-mode: bicubic; }}
    body {{ margin:0; padding:0; width:100% !important; height:100% !important; background:#f6f7fb; color:#0f172a; }}
    a {{ color:{accent}; text-decoration:none; }}
    .container {{
      max-width: 560px;
      margin: 24px auto;
      background: #ffffff;
      border-radius: 12px;
      border: 1px solid #e5e7eb;
      overflow: hidden;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
    }}
    .header {{
      padding: 16px 20px;
      background: #ffffff;
      border-bottom: 1px solid #e5e7eb;
      display:flex;
      align-items:center;
      gap:12px;
    }}
    .brand-dot {{
      width: 10px; height: 10px; border-radius: 50%; background:{accent}; display:inline-block;
    }}
    .title {{
      font-size: 16px; font-weight: 700; color:#0f172a; margin:0;
    }}
    .body {{
      padding: 24px 20px;
      background: linear-gradient(180deg, #ffffff 0%, #fcfcff 100%);
    }}
    .h1 {{
      font-size: 20px; font-weight: 800; margin: 0 0 8px 0; color:#0f172a;
    }}
    .desc {{
      font-size: 14px; line-height: 1.6; color:#334155; margin: 0 0 20px 0;
    }}
    .code-box {{
      margin: 16px 0 18px 0;
      padding: 18px 20px;
      background: {accent};
      color: #ffffff;
      border-radius: 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      font-size: 22px;
      letter-spacing: 2px;
      font-weight: 800;
      text-align: center;
    }}
    .meta {{
      font-size: 12px; color:#475569; margin: 0 0 8px 0;
    }}
    .footnote {{
      font-size: 12px; color:#64748b; line-height:1.6; margin-top: 6px;
    }}
    .footer {{
      padding: 14px 20px;
      background: #fff;
      border-top: 1px solid #e5e7eb;
      text-align:center;
      color:#94a3b8;
      font-size: 12px;
    }}
    @media (max-width: 600px) {{
      .container {{ margin: 12px; }}
      .code-box {{ font-size: 20px; }}
      .h1 {{ font-size: 18px; }}
    }}
  </style>
</head>
<body>
  <div class="container" role="article" aria-roledescription="email">
    <div class="header">
      <span class="brand-dot" aria-hidden="true"></span>
      <h1 class="title">{brand}</h1>
    </div>
    <div class="body">
      <h2 class="h1">회원가입 이메일 인증코드</h2>
      <p class="desc">
        회원가입을 완료하려면 아래 인증코드를 입력해 주세요.
        보안을 위해 이 코드를 타인과 절대 공유하지 마세요.
      </p>

      <div class="code-box" aria-label="인증코드">{safe_code}</div>

      <p class="meta">유효시간: {expiry_minutes}분</p>
      <p class="footnote">
        본 메일을 요청하지 않으셨다면 이 메일을 무시하셔도 됩니다.
        이 메일은 발신 전용으로 회신이 수신되지 않을 수 있습니다.
      </p>
    </div>
    <div class="footer">
      © {brand}. All rights reserved.
    </div>
  </div>
</body>
</html>
"""


def send_password_reset_code_email(
    to_email: str,
    code: str,
    *,
    expiry_minutes: int = 5,
    resend: bool = False,
    subject: Optional[str] = None,
    from_email: Optional[str] = None,
    fail_silently: bool = True,
    headers: Optional[dict] = None,
) -> int:
    """
    비밀번호 재설정 인증코드 이메일(멀티파트: 텍스트/HTML)을 발송합니다.

    반환값:
        성공적으로 전달된 메시지 수(int). 일반적으로 1(성공) 또는 0(실패).

    주의:
        - 개발환경에서 콘솔 백엔드이면 콘솔에 본문이 출력됩니다.
        - 운영환경에서는 EMAIL_BACKEND를 실제 SMTP/서비스로 바꾸고, .env에
          호스트/포트/계정/보안 옵션을 설정하세요.

    예:
        sent = send_password_reset_code_email("user@example.com", "123456", expiry_minutes=5)
        if sent:
            print("OK")
    """
    clean_code = str(code).strip()
    subject_text = subject or _subject_for_password_reset(resend=resend)
    text_body = _build_password_reset_text(clean_code, expiry_minutes)
    html_body = _build_password_reset_html(clean_code, expiry_minutes)
    return _deliver_email(
        to_email=to_email,
        subject=subject_text,
        text_body=text_body,
        html_body=html_body,
        from_email=from_email,
        fail_silently=fail_silently,
        headers=headers,
    )


def send_signup_verification_email(
    to_email: str,
    code: str,
    *,
    expiry_minutes: int = 5,
    subject: Optional[str] = None,
    from_email: Optional[str] = None,
    fail_silently: bool = True,
    headers: Optional[dict] = None,
) -> int:
    """
    회원가입 이메일 인증코드 메일을 발송합니다.
    Render 무료 플랜 SMTP 차단 시 Brevo HTTP API를 사용합니다.
    """
    signup_subject = subject or f"[{_brand_name()}] 회원가입 이메일 인증코드"
    clean_code = str(code).strip()
    text_body = _build_signup_verification_text(clean_code, expiry_minutes)
    html_body = _build_signup_verification_html(clean_code, expiry_minutes)
    return _deliver_email(
        to_email=to_email,
        subject=signup_subject,
        text_body=text_body,
        html_body=html_body,
        from_email=from_email,
        fail_silently=fail_silently,
        headers=headers,
    )
