from django.shortcuts import render
from django.core.mail import send_mail
from django.utils.crypto import get_random_string
from django.core.cache import cache

from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, generics, permissions
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User, Announcement, Participant
from .serializers import (
    UserSerializer, UserDetailSerializer, UserLoginSerializer,
    UserRegistrationSerializer, UserUpdateSerializer,
    AnnouncementSerializer, AnnouncementDetailSerializer,
    ParticipantSerializer, EmailVerificationSerializer,
    EmailVerificationConfirmSerializer
)

# ================================
# Authentication Views
# ================================

class LoginView(APIView):
    """로그인 API"""
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = UserLoginSerializer(data=request.data)
        
        if serializer.is_valid():
            user = serializer.validated_data['user']
            
            # JWT 토큰 발급
            refresh = RefreshToken.for_user(user)
            
            return Response({
                "message": "로그인 성공",
                "access_token": str(refresh.access_token),
                "refresh_token": str(refresh),
                "user": {
                    "uid": user.uid,
                    "email": user.email,
                    "nickname": user.nickname,
                    "auth": user.auth
                }
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class SignupEmailSendView(APIView):
    """회원가입 1단계: 이메일 인증코드 발송"""
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = EmailVerificationSerializer(data=request.data)
        
        if serializer.is_valid():
            email = serializer.validated_data['email']
            
            # 인증 코드 생성 (6자리)
            auth_code = get_random_string(length=6, allowed_chars='0123456789')
            
            # Redis/Cache에 10분간 저장 (key: email, value: auth_code)
            cache.set(f'auth_code_{email}', auth_code, timeout=300)
            
            # [개발 환경] 터미널에 인증코드 출력
            print("=" * 50)
            print(f"📧 이메일 인증 코드 발송")
            print(f"To: {email}")
            print(f"Auth Code: {auth_code}")
            print(f"유효 시간: 5분")
            print("=" * 50)
            
            # [프로덕션] 실제 이메일 발송
            # try:
            #     send_mail(
            #         subject='[ANY-WAY] 회원가입 인증 코드입니다.',
            #         message=f'인증코드는 [{auth_code}] 입니다. 10분 이내에 입력해주세요.',
            #         from_email='noreply@anyway.com',
            #         recipient_list=[email],
            #         fail_silently=False,
            #     )
            # except Exception as e:
            #     return Response(
            #         {"error": "이메일 발송에 실패했습니다."},
            #         status=status.HTTP_500_INTERNAL_SERVER_ERROR
            #     )
            
            return Response({
                "message": "인증코드가 발송되었습니다.",
                "email": email,
                "dev_auth_code": auth_code  # 개발 환경에서만 반환
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class SignupEmailVerifyView(APIView):
    """회원가입 2단계: 이메일 인증코드 확인"""
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = EmailVerificationConfirmSerializer(data=request.data)
        
        if serializer.is_valid():
            email = serializer.validated_data['email']
            auth_code = serializer.validated_data['auth_code']
            
            # Cache에서 인증 코드 조회
            saved_code = cache.get(f'auth_code_{email}')
            
            if not saved_code:
                return Response({
                    "error": "인증 코드가 만료되었습니다. 다시 발송해주세요."
                }, status=status.HTTP_400_BAD_REQUEST)
            
            if saved_code != auth_code:
                return Response({
                    "error": "인증 코드가 일치하지 않습니다."
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # 인증 성공 - 인증 완료 플래그 저장 (30분)
            cache.set(f'email_verified_{email}', True, timeout=1800)
            
            return Response({
                "message": "이메일 인증이 완료되었습니다.",
                "email": email
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class SignupView(APIView):
    """회원가입 3단계: 최종 회원가입"""
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        email = request.data.get('email')
        
        # 이메일 인증 완료 여부 확인
        if not cache.get(f'email_verified_{email}'):
            return Response({
                "error": "이메일 인증이 완료되지 않았습니다."
            }, status=status.HTTP_400_BAD_REQUEST)
        
        serializer = UserRegistrationSerializer(data=request.data)
        
        if serializer.is_valid():
            user = serializer.save()
            
            # 인증 캐시 삭제
            cache.delete(f'auth_code_{email}')
            cache.delete(f'email_verified_{email}')
            
            return Response({
                "message": "회원가입이 완료되었습니다.",
                "user": {
                    "uid": user.uid,
                    "email": user.email,
                    "nickname": user.nickname
                }
            }, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LogoutView(APIView):
    """로그아웃 API"""
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        try:
            refresh_token = request.data.get("refresh_token")
            token = RefreshToken(refresh_token)
            token.blacklist()
            
            return Response({
                "message": "로그아웃되었습니다."
            }, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({
                "error": "로그아웃에 실패했습니다."
            }, status=status.HTTP_400_BAD_REQUEST)


# ================================
# User Management Views
# ================================

class UserProfileView(generics.RetrieveUpdateAPIView):
    """사용자 프로필 조회/수정"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserDetailSerializer
    
    def get_object(self):
        return self.request.user
    
    def get_serializer_class(self):
        if self.request.method == 'PUT' or self.request.method == 'PATCH':
            return UserUpdateSerializer
        return UserDetailSerializer


class UserDetailView(generics.RetrieveAPIView):
    """다른 사용자 프로필 조회"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserSerializer
    queryset = User.objects.all()
    lookup_field = 'uid'


# ================================
# Announcement Views
# ================================

class AnnouncementListView(generics.ListCreateAPIView):
    """공지사항 목록 조회 / 생성"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = AnnouncementSerializer

    def get_queryset(self):
        # 모집중인 공지사항만 조회 (status=1: OPEN)
        queryset = Announcement.objects.filter(status=1).order_by('-created_at')

        # 필터링 옵션
        destination = self.request.query_params.get('destination', None)
        if destination:
            queryset = queryset.filter(destination__icontains=destination)

        return queryset

    def perform_create(self, serializer):
        # 공지사항 생성 시 작성자 설정 및 호스트로 자동 등록
        announcement = serializer.save(
            author=self.request.user,
            current_members=1,
            status=1  # OPEN
        )

        Participant.objects.create(
            user=self.request.user,
            announcement=announcement,
            is_host=True
        )


class AnnouncementDetailView(generics.RetrieveUpdateDestroyAPIView):
    """공지사항 상세 조회 / 수정 / 삭제"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = AnnouncementDetailSerializer
    queryset = Announcement.objects.all()
    lookup_field = 'announcement_id'

    def perform_destroy(self, instance):
        # 실제 삭제 대신 status를 0(CLOSED)로 변경
        instance.status = 0  # CLOSED
        instance.save()


class MyAnnouncementsView(generics.ListAPIView):
    """내가 참가한 공지사항 목록"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = AnnouncementSerializer
    
    def get_queryset(self):
        user = self.request.user
        return Announcement.objects.filter(
            participants__user=user
        ).order_by('-created_at')


class MyHostedAnnouncementsView(generics.ListAPIView):
    """내가 호스트인 공지사항 목록"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = AnnouncementSerializer
    
    def get_queryset(self):
        user = self.request.user
        return Announcement.objects.filter(
            participants__user=user,
            participants__is_host=True
        ).order_by('-created_at')


# ================================
# Participant Views
# ================================

class ParticipantJoinView(APIView):
    """공지사항 참가 신청"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, announcement_id):
        try:
            announcement = Announcement.objects.get(announcement_id=announcement_id)
        except Announcement.DoesNotExist:
            return Response({
                "error": "존재하지 않는 공지사항입니다."
            }, status=status.HTTP_404_NOT_FOUND)

        # 이미 참가 중인지 확인
        if Participant.objects.filter(user=request.user, announcement=announcement).exists():
            return Response({
                "error": "이미 참가 신청한 공지사항입니다."
            }, status=status.HTTP_400_BAD_REQUEST)

        # 정원 확인
        if announcement.participants.count() >= announcement.max_members:
            return Response({
                "error": "정원이 마감되었습니다."
            }, status=status.HTTP_400_BAD_REQUEST)

        # 활성 상태 확인 (status=1: OPEN)
        if announcement.status != 1:
            return Response({
                "error": "마감된 공지사항입니다."
            }, status=status.HTTP_400_BAD_REQUEST)

        # 참가 신청
        participant = Participant.objects.create(
            user=request.user,
            announcement=announcement,
            is_host=False
        )

        # 현재 인원 업데이트
        announcement.current_members += 1

        # 정원이 찬 경우 상태를 FULL로 변경
        if announcement.current_members >= announcement.max_members:
            announcement.status = 2  # FULL

        announcement.save()

        return Response({
            "message": "참가 신청이 완료되었습니다.",
            "participant_id": participant.participant_id,
            "current_members": announcement.current_members,
            "status": announcement.status
        }, status=status.HTTP_201_CREATED)


class ParticipantLeaveView(APIView):
    """공지사항 참가 취소"""
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, announcement_id):
        try:
            participant = Participant.objects.get(
                user=request.user,
                announcement_id=announcement_id
            )
        except Participant.DoesNotExist:
            return Response({
                "error": "참가 내역이 없습니다."
            }, status=status.HTTP_404_NOT_FOUND)

        # 호스트는 취소 불가
        if participant.is_host:
            return Response({
                "error": "호스트는 참가를 취소할 수 없습니다. 공지사항을 삭제해주세요."
            }, status=status.HTTP_400_BAD_REQUEST)

        announcement = participant.announcement
        participant.delete()

        # 현재 인원 업데이트
        announcement.current_members -= 1

        # FULL 상태였다면 OPEN으로 변경
        if announcement.status == 2:  # FULL
            announcement.status = 1  # OPEN

        announcement.save()

        return Response({
            "message": "참가가 취소되었습니다.",
            "current_members": announcement.current_members,
            "status": announcement.status
        }, status=status.HTTP_200_OK)


class ParticipantListView(generics.ListAPIView):
    """특정 공지사항의 참가자 목록"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ParticipantSerializer
    
    def get_queryset(self):
        announcement_id = self.kwargs.get('announcement_id')
        return Participant.objects.filter(
            announcement_id=announcement_id
        ).select_related('user', 'announcement')


# 테스트를 위한 임시 View
class UserNotificationSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # 유저의 알림 설정값을 반환하는 로직
        user = request.user
        return Response({
            "push_enabled": getattr(user, 'push_enabled', True), # 모델에 필드가 없다면 임시값
        }, status=status.HTTP_200_OK)

    def post(self, request):
        # 유저의 알림 설정값을 수정하는 로직
        return Response({"message": "Settings updated"}, status=status.HTTP_200_OK)