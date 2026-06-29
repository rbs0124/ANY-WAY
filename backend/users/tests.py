import json
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.utils import timezone

from users import views as user_views

from .models import PasswordResetCode


class PasswordResetFlowTests(TestCase):
    """비밀번호 재설정 플로우에 대한 기본 동작 테스트.

    포함 테스트:
    - 잘못된 도메인 이메일 요청 시 에러 반환
    - 전체 플로우(요청 -> 검증 -> 비밀번호 변경) 및 비밀번호 길이 제한 검사
    """

    def setUp(self):
        # 테스트용 클라이언트 및 사용자 생성
        self.client = Client()
        self.User = get_user_model()
        self.user = self.User.objects.create_user(
            username="tester", email="user@gs.anyang.ac.kr", password="oldpass"
        )

    def test_request_with_invalid_email_domain(self):
        # 학교 도메인이 아닌 이메일 요청 시 400 반환
        resp = self.client.post(
            "/api/users/password/request/",
            json.dumps({"email": "foo@example.com"}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn("학교 이메일", resp.json().get("detail", ""))

    def test_full_flow_and_password_length(self):
        # 인증코드 요청
        resp = self.client.post(
            "/api/users/password/request/",
            json.dumps({"email": self.user.email}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)

        # 발급된 최신 코드 가져오기
        prc = (
            PasswordResetCode.objects.filter(user=self.user)
            .order_by("-created_at")
            .first()
        )
        self.assertIsNotNone(prc)

        # 코드 검증
        resp = self.client.post(
            "/api/users/password/verify/",
            json.dumps({"email": self.user.email, "code": prc.code}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)

        # 짧은 비밀번호로 변경 시도 -> 400
        resp = self.client.post(
            "/api/users/password/confirm/",
            json.dumps({"email": self.user.email, "new_password": "123"}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 400)

        # 올바른 비밀번호로 변경
        resp = self.client.post(
            "/api/users/password/confirm/",
            json.dumps({"email": self.user.email, "new_password": "newpass1"}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)

        # 사용자 정보 갱신 후 비밀번호가 변경되었는지 확인
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("newpass1"))

    def test_verify_attempt_limit_and_expiry_and_resend_cooldown(self):
        # 요청
        resp = self.client.post(
            "/api/users/password/request/",
            json.dumps({"email": self.user.email}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)

        prc = (
            PasswordResetCode.objects.filter(user=self.user)
            .order_by("-created_at")
            .first()
        )
        self.assertIsNotNone(prc)

        # 잘못된 코드로 MAX_ATTEMPTS 번 시도하면 코드가 무효화되어 이후 인증 실패
        for i in range(user_views.MAX_ATTEMPTS):
            resp = self.client.post(
                "/api/users/password/verify/",
                json.dumps({"email": self.user.email, "code": "000000"}),
                content_type="application/json",
            )
            self.assertEqual(resp.status_code, 400)

        prc.refresh_from_db()
        self.assertTrue(prc.used)

        # 만료 테스트: 새 코드 발급 후 생성일을 과거로 변경
        resp = self.client.post(
            "/api/users/password/request/",
            json.dumps({"email": self.user.email}),
            content_type="application/json",
        )
        prc2 = (
            PasswordResetCode.objects.filter(user=self.user)
            .order_by("-created_at")
            .first()
        )
        # 인위적으로 생성시간을 과거로 설정하여 만료시킴
        prc2.created_at = timezone.now() - timedelta(minutes=10)
        prc2.save()

        resp = self.client.post(
            "/api/users/password/verify/",
            json.dumps({"email": self.user.email, "code": prc2.code}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 400)

        # 재발송 쿨다운 테스트: 재발송 즉시 시도하면 400
        resp = self.client.post(
            "/api/users/password/resend/",
            json.dumps({"email": self.user.email}),
            content_type="application/json",
        )
        # 첫 재발송은 성공(서버는 존재 여부에 관계없이 200 반환)
        # 바로 재발송하면 쿨다운 때문에 400
        resp2 = self.client.post(
            "/api/users/password/resend/",
            json.dumps({"email": self.user.email}),
            content_type="application/json",
        )
        self.assertEqual(resp2.status_code, 400)
