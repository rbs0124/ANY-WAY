import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import DatabaseError, IntegrityError, transaction
from django.db.models import Count
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status, permissions, serializers
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

import requests

# [모델 & 시리얼라이저 가져오기]
from .models import Post, Participant, Settlement, SettlementParticipant
from .serializers import (
    PostSerializer, 
    PostCreateSerializer,
    ParticipantSerializer,
    SettlementRequestSerializer,
    SettlementListSerializer,
)
from .filters import TaxiPostFilter
from .permissions import IsAuthorOrReadOnly

# [알림 관련 모델 가져오기]
from notifications.services import create_notification

User = get_user_model()

from chatsettlement.models import ChatRoom, ChatParticipant, ChatRoomStatus, ParticipantRole
from chatsettlement.services import (
    publish_system_message,
    broadcast_chat_participants_updated,
    is_chat_settlement_ready_for_post_delete,
    get_user_student_id,
    format_chat_join_message,
    format_chat_leave_message,
    validate_force_kick_cooldown,
)

# =========================================================
# 1. 공고 CRUD (기반: feature/post)
# =========================================================

# --- 1-1. 공고 목록 조회 (List) ---
class PostListView(generics.ListAPIView):
    serializer_class = PostSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_class = TaxiPostFilter
    
    def get_queryset(self):
        # 모집 중 + 미래 시간 + 실제 참가자 1명 이상(방장 이탈 등으로 0명이 된 공고는 제외)
        return (
            Post.objects.filter(boarding_time__gte=timezone.now())
            .annotate(_pcount=Count("participants"))
            .filter(_pcount__gt=0)
            .order_by("boarding_time")
        )

    def list(self, request, *args, **kwargs):
        queryset_filtered = self.filter_queryset(self.get_queryset())
        
        if not queryset_filtered.exists():
            return Response(
                {"message": "등록된 공고가 없습니다. 새로운 공고를 등록해보세요!"}, 
                status=status.HTTP_200_OK
            )

        serializer = self.get_serializer(queryset_filtered, many=True)
        return Response({
            "message": "택시팟 공고 목록입니다.",
            "count": queryset_filtered.count(),
            "results": serializer.data
        }, status=status.HTTP_200_OK)


logger = logging.getLogger(__name__)

def broadcast_room_event(event_name: str, payload: dict) -> None:
    try:
        url = f"{settings.SOCKET_SERVER_URL.rstrip('/')}/events"
        requests.post(url, json={"event": event_name, "payload": payload}, timeout=2)
    except Exception as exc:
        logger.warning("Socket event broadcast failed (%s): %s", event_name, exc)


# --- 1-2. 공고 등록 (Create) ---
class PostCreateView(generics.CreateAPIView):
    queryset = Post.objects.all()
    serializer_class = PostCreateSerializer
    permission_classes = [permissions.IsAuthenticated] # 로그인 필수

    @transaction.atomic
    def perform_create(self, serializer):
        user = self.request.user
        
        post = serializer.save(author=user)

        chatroom = ChatRoom.objects.create(
            ride_post_id=post.id,
            created_by=user,
            departure_time=post.boarding_time
        )
        
        # post에 chatroom 연결
        post.chatroom = chatroom
        post.save()
        
        Participant.objects.create(post=post, user=user)

        nickname = getattr(user, 'nickname', '') or getattr(user, 'email', '') or '방장'
        ChatParticipant.objects.create(
            chat_room=chatroom,
            user=user,
            nickname=nickname,
            role=ParticipantRole.OWNER
        )

        return post, chatroom

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # 중복 공고 방지: "모집 중"은 실제 참가자가 1명 이상일 때만 해당
        # (방장이 leave로 빠져 참가자 0명인 Post는 DB에 남을 수 있으나 신규 작성을 막지 않음)
        existing_open_post = (
            Post.objects.filter(
                author=request.user,
                boarding_time__gte=timezone.now(),
            )
            .annotate(_pcount=Count("participants"))
            .filter(_pcount__gt=0)
            .exists()
        )
        if existing_open_post:
            raise ValidationError(
                {"non_field_errors": ["이미 모집 중인 공고가 있습니다."]}
            )

        try:
            post, chatroom = self.perform_create(serializer)
        except IntegrityError as exc:
            logger.exception("Post create IntegrityError: %s", exc)
            return Response(
                {
                    "detail": (
                        "저장 시 데이터 충돌이 발생했습니다. "
                        "DB 마이그레이션(특히 Post.chatroom → chatsettlement.ChatRoom) 적용 여부와 "
                        "동일 공고·채팅방 중복 여부를 확인하세요."
                    ),
                    "error_type": "integrity_error",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        except DatabaseError as exc:
            logger.exception("Post create DatabaseError: %s", exc)
            return Response(
                {
                    "detail": "데이터베이스 오류로 공고를 저장하지 못했습니다. 서버 로그를 확인하세요.",
                    "error_type": "database_error",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        except Exception as exc:
            logger.exception("Post create unexpected error: %s", exc)
            return Response(
                {
                    "detail": "공고 등록 처리 중 오류가 발생했습니다. 서버 로그를 확인하세요.",
                    "error_type": "unexpected_error",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        res_data = dict(serializer.data)
        res_data["id"] = post.id
        res_data["chatroom_id"] = chatroom.id

        broadcast_room_event(
            "room.created",
            {
                "post_id": post.id,
                "chatroom_id": chatroom.id,
                "author_id": request.user.id,
            },
        )

        return Response(
            {"message": "공고가 등록되었습니다.", "data": res_data},
            status=status.HTTP_201_CREATED,
        )


# --- 1-3. 공고 상세/수정/삭제 (Detail/Update/Delete) ---
class PostDetailUpdateDeleteView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Post.objects.all()
    permission_classes = [permissions.IsAuthenticated, IsAuthorOrReadOnly]
    lookup_field = 'pk'

    def get_serializer_class(self):
        if self.request.method == 'GET':
            return PostSerializer
        return PostCreateSerializer

    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        return Response({"message": "공고가 수정되었습니다.", "data": response.data}, status=status.HTTP_200_OK)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        now = timezone.now()
        settlement_ended = False
        if instance.chatroom_id:
            chat_room = ChatRoom.objects.filter(pk=instance.chatroom_id).first()
            if chat_room is not None:
                settlement_ended = is_chat_settlement_ready_for_post_delete(chat_room)

        # 탑승 시간이 지난 공고는 기본 삭제 불가. 예외: 채팅 정산이 끝난 상태면 공고·채팅방 정리 허용
        if instance.boarding_time < now and not settlement_ended:
            return Response(
                {"message": "마감된 공고는 삭제할 수 없습니다."},
                status=status.HTTP_403_FORBIDDEN,
            )

        post_id = instance.id
        chatroom_id = instance.chatroom_id

        if chatroom_id:
            chat_room = ChatRoom.objects.filter(pk=chatroom_id).first()
            if chat_room is not None:
                from notifications.constants import NOTIFICATION_TYPE_ROOM_CLOSED
                from notifications.helpers import notify_chat_room_members

                notify_chat_room_members(
                    chat_room,
                    message="공고가 삭제되어 채팅방이 종료되었습니다.",
                    notification_type=NOTIFICATION_TYPE_ROOM_CLOSED,
                    kind="joins_leaves",
                )

        self.perform_destroy(instance)

        if chatroom_id:
            ChatRoom.objects.filter(pk=chatroom_id).delete()

        broadcast_room_event(
            "room.deleted",
            {
                "post_id": post_id,
                "chatroom_id": chatroom_id,
                "author_id": request.user.id,
            },
        )

        return Response({"message": "공고가 삭제되었습니다."}, status=status.HTTP_200_OK)


# =========================================================
# 2. 참여 및 정산
# =========================================================

# --- 2-1. 공고 참여 (Join) ---
class PostJoinView(generics.CreateAPIView):
    serializer_class = ParticipantSerializer
    permission_classes = [permissions.IsAuthenticated] # 로그인 필수

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        user = request.user # 현재 로그인한 사람
        post_id = self.kwargs.get('pk')
        
        try:
            post = Post.objects.get(id=post_id)
        except Post.DoesNotExist:
            return Response({"error": "공고를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND)

        if post.chatroom:
            try:
                validate_force_kick_cooldown(post.chatroom, user)
            except DjangoValidationError as exc:
                message = (
                    exc.messages[0]
                    if getattr(exc, "messages", None)
                    else str(exc)
                )
                return Response({"error": message}, status=status.HTTP_400_BAD_REQUEST)

        # 1. 중복 참여 체크
        if Participant.objects.filter(post=post, user=user).exists():
            if post.chatroom:
                nickname = getattr(user, 'nickname', '') or getattr(user, 'email', '') or '사용자'
                participant, created = ChatParticipant.objects.get_or_create(
                    chat_room=post.chatroom,
                    user=user,
                    defaults={
                        'nickname': nickname,
                        'role': ParticipantRole.MEMBER,
                        'left_at': None,
                    },
                )
                announce_join = False
                if created:
                    announce_join = True
                elif participant.left_at is not None:
                    participant.left_at = None
                    participant.was_force_kicked = False
                    participant.save(update_fields=["left_at", "was_force_kicked"])
                    announce_join = True

                if announce_join:
                    post.current_members = post.participants.count()
                    post.save(update_fields=["current_members"])
                    student_id = get_user_student_id(user)
                    join_message = format_chat_join_message(
                        student_id,
                        post.current_members,
                        post.max_members,
                    )
                    publish_system_message(post.chatroom, join_message)
                    broadcast_chat_participants_updated(post.chatroom)

                print(
                    f"DEBUG: Existing post participant {user.id} synced to chat room {post.chatroom.id}, created={created}"
                )
                return Response(
                    {
                        "message": "이미 참여한 공고입니다. 채팅방 참여를 동기화했습니다.",
                        "chatroom_id": post.chatroom.id,
                    },
                    status=status.HTTP_200_OK,
                )
            return Response({"error": "이미 참여한 공고입니다."}, status=status.HTTP_400_BAD_REQUEST)

        # 2. 정원 체크 (max_members 사용)
        if post.participants.count() >= post.max_members:
            return Response({"error": "정원이 마감되었습니다."}, status=status.HTTP_400_BAD_REQUEST)

        # 3. 참여 처리
        Participant.objects.create(post=post, user=user)

        announce_join = False

        # 채팅방 참여(MEMBER) 자동 등록 로직 병합
        if post.chatroom:
            print(f"DEBUG: Post {post.id} has chatroom {post.chatroom.id}")
            nickname = getattr(user, 'nickname', '') or getattr(user, 'email', '') or '사용자'
            participant, created = ChatParticipant.objects.get_or_create(
                chat_room=post.chatroom,
                user=user,
                defaults={
                    'nickname': nickname,
                    'role': ParticipantRole.MEMBER,
                    'left_at': None  # 참여 중으로 설정
                }
            )
            announce_join = False
            if created:
                announce_join = True
            elif participant.left_at is not None:
                participant.left_at = None
                participant.was_force_kicked = False
                participant.save(update_fields=["left_at", "was_force_kicked"])
                announce_join = True

            print(f"DEBUG: User {user.id} joined chat room {post.chatroom.id}, created={created}")
        else:
            print(f"DEBUG: Post {post.id} has no chatroom")

        # 4. 현재 인원 업데이트 (DB 필드도 갱신)
        post.current_members = post.participants.count()
        if post.current_members >= post.max_members:
            post.status = 'FULL'
        post.save()

        if post.chatroom and announce_join:
            student_id = get_user_student_id(user)
            join_message = format_chat_join_message(
                student_id,
                post.current_members,
                post.max_members,
            )
            publish_system_message(post.chatroom, join_message)
            broadcast_chat_participants_updated(post.chatroom)

        # 5. 알림 전송 (나를 제외한 기존 멤버들에게)
        members_to_notify = [p.user for p in post.participants.all() if p.user != user]
        student_id = get_user_student_id(user)
        message = format_chat_join_message(
            student_id,
            post.current_members,
            post.max_members,
        )
        
        for member in members_to_notify:
            create_notification(
                user=member,
                message=message,
                notification_type="chat",
                target_id=post.chatroom.id if post.chatroom else None,
                kind="joins_leaves",
            )

        return Response({"message": "공고에 성공적으로 참여했습니다!"}, status=status.HTTP_201_CREATED)


# --- 2-2. 공고 이탈 (Leave) ---
class PostLeaveView(generics.CreateAPIView):
    serializer_class = ParticipantSerializer
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        user = request.user
        post_id = self.kwargs.get('pk')

        try:
            post = Post.objects.get(id=post_id)
            participant = Participant.objects.get(post=post, user=user)
        except (Post.DoesNotExist, Participant.DoesNotExist):
            return Response({"error": "참여 중인 공고가 아닙니다."}, status=status.HTTP_400_BAD_REQUEST)

        # 1. 삭제 (이탈)
        participant.delete()

        # 채팅방에서도 이탈 로직 병합
        if post.chatroom:
            try:
                chat_participant = ChatParticipant.objects.get(
                    chat_room=post.chatroom,
                    user=user,
                    left_at__isnull=True
                )
                # 정산 중 나갈 수 없는 로직은 프론트엔드에서 1차 차단하거나 여기서 예외 처리
                chat_participant.left_at = timezone.now()
                chat_participant.save(update_fields=['left_at'])
            except ChatParticipant.DoesNotExist:
                pass

        # 2. 인원 업데이트
        post.current_members = post.participants.count()
        post.status = 'OPEN' # 한 명 나갔으니 다시 오픈
        post.save()

        if post.chatroom:
            student_id = get_user_student_id(user)
            leave_message = format_chat_leave_message(
                student_id,
                post.current_members,
                post.max_members,
            )
            publish_system_message(post.chatroom, leave_message)
            broadcast_chat_participants_updated(post.chatroom)

        remaining = post.participants.count()

        # 출발 시각 경과 후 남은 참가자가 0명이면 공고·채팅방 자동 폐쇄 (단독 잔류 시 자동 이탈 등)
        if remaining == 0 and post.boarding_time <= timezone.now():
            chatroom_id = post.chatroom_id
            post_pk = post.id
            author_id = post.author_id
            post.delete()
            if chatroom_id:
                ChatRoom.objects.filter(pk=chatroom_id).delete()
            broadcast_room_event(
                "room.deleted",
                {
                    "post_id": post_pk,
                    "chatroom_id": chatroom_id,
                    "author_id": author_id,
                },
            )
            return Response({"message": "공고에서 이탈했습니다."}, status=status.HTTP_200_OK)

        # 3. 알림 전송
        # 남은 참여자들을 일단 명단에 넣고 (set을 써서 중복 방지)
        members_to_notify = set([p.user for p in post.participants.all()])
        
        # 방장(author)을 강제로 명단에 추가
        members_to_notify.add(post.author)

        # 혹시라도 나가는 사람(user)이 명단에 있으면 제거 (자기한테 알림 안 가게)
        if user in members_to_notify:
            members_to_notify.remove(user)
        student_id = get_user_student_id(user)
        message = format_chat_leave_message(
            student_id,
            post.current_members,
            post.max_members,
        )

        for member in members_to_notify:
            create_notification(
                user=member,
                message=message,
                notification_type="chat",
                target_id=post.chatroom.id if post.chatroom else None,
                kind="joins_leaves",
            )

        return Response({"message": "공고에서 이탈했습니다."}, status=status.HTTP_200_OK)


# --- 2-3. 정산 요청 (Payment Request) ---
class PostRequestPaymentView(generics.CreateAPIView):
    serializer_class = SettlementRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        user = request.user
        post_id = self.kwargs.get('pk')
        
        try:
            post = Post.objects.get(id=post_id)
        except Post.DoesNotExist:
            return Response({"error": "공고가 없습니다."}, status=status.HTTP_404_NOT_FOUND)

        # 1. 방장 체크
        if post.author != user:
            return Response({"error": "방장만 정산을 요청할 수 있습니다."}, status=status.HTTP_403_FORBIDDEN)

        # 2. 중복 요청 체크
        if hasattr(post, 'settlement'):
            return Response({"error": "이미 정산 요청을 보냈습니다."}, status=status.HTTP_400_BAD_REQUEST)

        # 3. 총 금액 입력받기
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        total_amount = serializer.validated_data['total_amount']

        # 4. 1/N 계산
        count = post.participants.count()
        if count == 0:
            return Response({"error": "참여자가 없습니다."}, status=status.HTTP_400_BAD_REQUEST)
        amount_per_person = total_amount // count # 정수 나눗셈

        # 5. 정산 데이터 생성
        settlement = Settlement.objects.create(
            post=post,
            total_amount=total_amount,
            amount_per_person=amount_per_person
        )

        # 6. 참여자별 납부 현황 생성 및 알림 전송
        participants = post.participants.all()
        message = f"정산 요청: 1인당 {amount_per_person}원 입금 부탁드립니다."

        for p in participants:
            # 납부 현황 생성
            SettlementParticipant.objects.create(settlement=settlement, user=p.user)
            
            # 방장 빼고 알림 보내기
            if p.user != user:
                create_notification(
                    user=p.user,
                    message=message,
                    notification_type="payment",
                    target_id=post.chatroom.id if post.chatroom else None,
                    kind="payment",
                )

        return Response({
            "message": f"총 {total_amount}원 (1인당 {amount_per_person}원) 정산 요청 완료!"
        }, status=status.HTTP_201_CREATED)


def _format_settlement_route(departure: str, destination: str) -> str:
    departure = (departure or "").strip()
    destination = (destination or "").strip()
    if departure and destination:
        return f"{departure} → {destination}"
    if departure:
        return departure
    if destination:
        return destination
    return ""


def _resolve_history_route(history, post=None) -> str:
    if post is not None:
        route = _format_settlement_route(post.departure, post.destination)
        if route:
            return route

    route = _format_settlement_route(
        getattr(history, "departure_snapshot", ""),
        getattr(history, "destination_snapshot", ""),
    )
    if route:
        return route

    return f"택시팟 정산 (결제자: {history.payer_nickname})"


# --- 2-4. [추가] 내 정산 내역 조회 (Settlement List) ---
# (feature/settlements 브랜치에서 가져온 기능)
class SettlementListView(generics.ListAPIView):
    serializer_class = SettlementListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        
        # 내가 '참여'한 정산 내역만 가져오기 (SettlementParticipant 테이블 조회)
        # (내가 돈 낼 사람으로 등록된 건들)
        return (
            SettlementParticipant.objects.filter(user=user)
            .select_related(
                "settlement",
                "settlement__post",
                "user",
            )
            .prefetch_related(
                "settlement__participants",
                "settlement__participants__user",
            )
            .order_by("-settlement__created_at", "-id")
        )

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        results = list(serializer.data)

        from chatsettlement.models import SettlementHistory

        histories = (
            SettlementHistory.objects.filter(user=request.user)
            .order_by("-created_at", "-id")
        )

        covered_post_ids = set()
        for participant in queryset:
            post_id = participant.settlement.post_id
            if post_id:
                covered_post_ids.add(post_id)

        for history in histories:
            if history.ride_post_id_snapshot in covered_post_ids:
                continue

            post = None
            try:
                post = Post.objects.get(id=history.ride_post_id_snapshot)
            except Post.DoesNotExist:
                post = None

            if post and not (
                history.departure_snapshot and history.destination_snapshot
            ):
                history.departure_snapshot = post.departure or ""
                history.destination_snapshot = post.destination or ""
                history.save(
                    update_fields=["departure_snapshot", "destination_snapshot"]
                )

            route = _resolve_history_route(history, post)
            if post:
                start_local = timezone.localtime(post.boarding_time)
                start_time = start_local.strftime("%H:%M")
            else:
                start_time = timezone.localtime(history.created_at).strftime("%H:%M")

            end_time = timezone.localtime(history.created_at).strftime("%H:%M")
            date_str = timezone.localtime(history.created_at).strftime("%Y.%m.%d")

            if history.per_user_amount > 0:
                passengers_count = max(
                    1, history.total_amount // history.per_user_amount
                )
            else:
                passengers_count = 1

            results.append(
                {
                    "id": f"history-{history.id}",
                    "total_amount": history.total_amount,
                    "amount_per_person": history.per_user_amount,
                    "has_paid": history.is_confirmed,
                    "date": date_str,
                    "route": route,
                    "start_time": start_time,
                    "end_time": end_time,
                    "passengers_count": passengers_count,
                    "passengers_list": [
                        {
                            "name": history.payer_nickname,
                            "id": history.payer_nickname,
                        }
                    ],
                }
            )

        results.sort(
            key=lambda item: (
                str(item.get("date", "")),
                str(item.get("start_time", "")),
            ),
            reverse=True,
        )

        return Response(results)