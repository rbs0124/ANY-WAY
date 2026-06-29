from rest_framework.throttling import SimpleRateThrottle


class LoginRateThrottle(SimpleRateThrottle):
    """
    로그인(토큰 발급) 전용 쓰로틀.

    - 우선적으로 요청 본문의 `email` 값을 식별자로 사용하여 이메일 단위로 제한합니다.
    - 이메일이 없으면 클라이언트 IP를 식별자로 사용합니다.
    - `scope`는 'login'으로 설정되며, 실제 속도는 settings.py의
      REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']['login']에서 제어합니다.
    """

    scope = "login"

    def get_cache_key(self, request, view):
        # POST 바디에서 이메일을 추출하여 이메일 단위로 제한
        if request.method == "POST":
            try:
                data = request.data
                email = data.get("email") if isinstance(data, dict) else None
            except Exception:
                email = None

            if email:
                # 소문자화하여 동일 이메일에 대해 일관되게 적용
                ident = str(email).strip().lower()
                return self.cache_format % {"scope": self.scope, "ident": ident}

        # 이메일이 없으면 IP 기반 제한
        ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}
