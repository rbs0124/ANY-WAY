# chatsettlement/tests.py
# chatsettlement 앱의 단위 테스트를 작성하기 위한 파일입니다.

from django.test import TestCase  # Django 테스트 케이스 기본 클래스
from django.contrib.auth import get_user_model  # 사용자 모델 접근 함수
from django.utils import timezone
from rest_framework.test import APIClient

from .models import ChatRoom, ChatParticipant  # 도메인 모델들

User = get_user_model()


class SimpleChatRoomTestCase(TestCase):
    """
    기본적인 채팅방 생성 동작을 확인하는 간단한 테스트 케이스입니다.
    """

    def test_create_chat_room(self):
        """
        채팅방과 참여자를 생성하고 정상적으로 저장되는지 테스트합니다.
        """
        # user는 테스트용 사용자 객체입니다.
        user = User.objects.create_user(username="testuser", password="testpass123")
        # chat_room은 생성된 채팅방 객체입니다.
        chat_room = ChatRoom.objects.create(
            ride_post_id=1,
            created_by=user,
            departure_time="2030-01-01T10:00:00Z",
        )
        # participant는 채팅방에 속한 참여자 객체입니다.
        participant = ChatParticipant.objects.create(
            chat_room=chat_room,
            user=user,
            nickname="테스트유저",
        )
        # assert 구문은 생성된 객체 수가 1개인지 확인하는 테스트입니다.
        self.assertEqual(ChatRoom.objects.count(), 1)
        self.assertEqual(ChatParticipant.objects.count(), 1)


class ChatFlowApiTestCase(TestCase):
    """
    플로우차트(채팅/정산) 핵심 API가 연결되어 동작하는지 확인하는 테스트입니다.
    """

    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(username="owner", password="pass12345")
        self.member = User.objects.create_user(username="member", password="pass12345")

    def test_basic_chat_and_settlement_flow(self):
        # 1) 방 생성(OWNER 자동 참여)
        self.client.force_authenticate(self.owner)
        resp = self.client.post(
            "/api/chat/rooms/",
            {
                "ride_post_id": 123,
                "departure_time": (timezone.now() + timezone.timedelta(hours=1)).isoformat(),
                "creator_nickname": "방장닉",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        room_id = resp.data["id"]

        # 2) 멤버 입장
        self.client.force_authenticate(self.member)
        resp = self.client.post(
            f"/api/chat/rooms/{room_id}/join/",
            {"nickname": "멤버닉"},
            format="json",
        )
        self.assertIn(resp.status_code, [200, 201])

        # 3) 메시지 전송/조회
        resp = self.client.post(
            f"/api/chat/rooms/{room_id}/messages/",
            {"content": "hello"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        resp = self.client.get(f"/api/chat/rooms/{room_id}/messages/")
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(len(resp.data) >= 1)

        # 4) 정산 시작(OWNER만)
        owner_participant_id = ChatParticipant.objects.get(chat_room_id=room_id, user=self.owner, left_at__isnull=True).id
        member_participant_id = ChatParticipant.objects.get(chat_room_id=room_id, user=self.member, left_at__isnull=True).id

        self.client.force_authenticate(self.owner)
        resp = self.client.post(
            f"/api/chat/rooms/{room_id}/settlement/start/",
            {
                "total_amount": 10000,
                "participant_ids": [owner_participant_id, member_participant_id],
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)

        # 5) 정산 상세 조회(미확인 사용자 목록 포함)
        resp = self.client.get(f"/api/chat/rooms/{room_id}/settlement/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("shares", resp.data)
        self.assertIn("unconfirmed_participants", resp.data)
