from datetime import datetime, timedelta
from typing import ClassVar, cast

from django.contrib.auth import get_user_model
from django.db import models
from django.utils import timezone


class PasswordResetCode(models.Model):
    """비밀번호 재설정을 위한 일회성 인증코드 모델.

    설명:
    - 인증코드는 발급 시 생성되고 `created_at`으로 발급시간을 기록합니다.
    - 기본 만료 시간은 5분이며, `is_expired`로 만료 여부를 판단합니다.
    - 코드 형식은 6자리 숫자(문자열)입니다.
    - `verified`는 사용자가 올바른 코드를 입력해 인증이 완료되었는지 표시합니다.
    - `used`는 해당 코드로 비밀번호가 재설정되어 이미 사용되었는지 표시합니다.
    """

    objects: ClassVar[models.Manager] = models.Manager()

    # 사용자와 연동된 외래키

    user = models.ForeignKey(get_user_model(), on_delete=models.CASCADE)
    # 6자리 인증코드
    code = models.CharField(max_length=6)
    # 발급 시각(자동 기록)
    created_at = models.DateTimeField(auto_now_add=True)
    # 사용자가 코드를 입력해 검증이 완료되었는지 여부
    verified = models.BooleanField(default=False)  # pyright: ignore[reportArgumentType]
    # 해당 코드로 비밀번호 재설정이 완료되어 사용된 여부
    used = models.BooleanField(default=False)  # pyright: ignore[reportArgumentType]
    # 잘못된 인증코드 입력 시 카운트(무차별 대입 방지용)
    attempts = models.IntegerField(default=0)  # pyright: ignore[reportArgumentType]

    class Meta:
        # 조회 성능을 위해 인덱스 추가
        indexes = [models.Index(fields=["user", "created_at"])]

    def is_expired(self, expiry_minutes: int = 5) -> bool:
        """주어진 분(expiry_minutes) 기준으로 만료 여부 반환."""

        created = cast(datetime, self.created_at)
        created = cast(datetime, self.created_at)
        return timezone.now() > created + timedelta(minutes=expiry_minutes)

    def __str__(self) -> str:
        # 관리자 화면 등에서 보기 쉬운 문자열 표현
        return f"PasswordResetCode(user={self.user}, code={self.code}, created_at={self.created_at})"
