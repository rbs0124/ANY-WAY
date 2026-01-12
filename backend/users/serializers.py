"""
Django REST Framework Serializers

API 요청/응답 데이터를 JSON으로 변환하고 검증하는 역할
"""

from rest_framework import serializers
from .models import User, Announcement, Participant
from django.contrib.auth import authenticate


# ================================
# User Serializers
# ================================

class UserSerializer(serializers.ModelSerializer):
    """사용자 정보 직렬화 (기본)"""
    
    class Meta:
        model = User
        fields = [
            'uid', 'email', 'nickname', 'auth', 
            'bell_bool', 'bank_account', 'created_at'
        ]
        read_only_fields = ['uid', 'created_at']


class UserDetailSerializer(serializers.ModelSerializer):
    """사용자 상세 정보 (프로필용)"""
    
    # 참가 중인 공지사항 개수
    participation_count = serializers.SerializerMethodField()
    
    # 호스트로 등록한 공지사항 개수
    host_count = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = [
            'uid', 'email', 'nickname', 'auth', 
            'bell_bool', 'bank_account', 'created_at',
            'participation_count', 'host_count'
        ]
        read_only_fields = ['uid', 'email', 'created_at']
    
    def get_participation_count(self, obj):
        """참가 중인 공지사항 개수"""
        return obj.participations.count()
    
    def get_host_count(self, obj):
        """호스트로 등록한 공지사항 개수"""
        return obj.participations.filter(is_host=True).count()


class UserRegistrationSerializer(serializers.ModelSerializer):
    """회원가입용 Serializer"""
    
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    
    class Meta:
        model = User
        fields = ['email', 'password', 'password_confirm', 'nickname']
    
    def validate_email(self, value):
        """이메일 도메인 검증"""
        if not value.endswith('@gs.anyang.ac.kr'):
            raise serializers.ValidationError(
                "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."
            )
        return value
    
    def validate(self, data):
        """비밀번호 일치 확인"""
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError({
                "password": "비밀번호가 일치하지 않습니다."
            })
        return data
    
    def create(self, validated_data):
        """
        User 생성 로직.

        입력: validated_data dict
        출력: 생성된 User 인스턴스

        보안/주의:
        - 이메일을 username으로 설정합니다(프로젝트 기존 관례에 따름).
        - 비밀번호는 create_user()를 사용하여 해싱 저장됩니다.
        """
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
        )
        return user


class UserLoginSerializer(serializers.Serializer):
    """로그인용 Serializer"""
    
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    
    def validate(self, data):
        """인증 확인"""
        email = data.get('email')
        password = data.get('password')
        
        if not email or not password:
            raise serializers.ValidationError(
                "이메일과 비밀번호를 모두 입력해주세요."
            )
        
        # 이메일 도메인 확인
        if not email.endswith('@gs.anyang.ac.kr'):
            raise serializers.ValidationError(
                "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."
            )
        
        # 인증 확인
        user = authenticate(username=email, password=password)
        
        if not user:
            raise serializers.ValidationError(
                "아이디/비밀번호가 올바르지 않습니다."
            )
        
        data['user'] = user
        return data


class UserUpdateSerializer(serializers.ModelSerializer):
    """사용자 정보 수정용 Serializer"""
    
    class Meta:
        model = User
        fields = ['nickname', 'bell_bool', 'bank_account']
    
    def validate_nickname(self, value):
        """닉네임 중복 확인"""
        user = self.instance
        if User.objects.exclude(uid=user.uid).filter(nickname=value).exists():
            raise serializers.ValidationError("이미 사용 중인 닉네임입니다.")
        return value


# ================================
# Announcement Serializers
# ================================

class AnnouncementSerializer(serializers.ModelSerializer):
    """공지사항 기본 직렬화"""

    # 작성자 닉네임
    author_nickname = serializers.CharField(source='author.nickname', read_only=True)

    # 참가자 수
    participant_count = serializers.SerializerMethodField()

    # 남은 자리
    available_seats = serializers.SerializerMethodField()

    # 상태 표시
    status_display = serializers.SerializerMethodField()

    class Meta:
        model = Announcement
        fields = [
            'announcement_id', 'author', 'author_nickname', 'title',
            'departure', 'destination', 'departure_time',
            'content', 'status', 'status_display',
            'current_members', 'max_members', 'created_at',
            'participant_count', 'available_seats'
        ]
        read_only_fields = ['announcement_id', 'author', 'current_members', 'created_at']

    def get_participant_count(self, obj):
        """현재 참가자 수"""
        return obj.participants.count()

    def get_available_seats(self, obj):
        """남은 자리"""
        return obj.max_members - obj.participants.count()

    def get_status_display(self, obj):
        """상태 텍스트"""
        status_map = {0: '마감', 1: '모집중', 2: '인원마감'}
        return status_map.get(obj.status, '알수없음')


class AnnouncementDetailSerializer(serializers.ModelSerializer):
    """공지사항 상세 정보"""

    # 작성자 닉네임
    author_nickname = serializers.CharField(source='author.nickname', read_only=True)

    # 참가자 목록
    participants = serializers.SerializerMethodField()

    # 호스트 정보
    host = serializers.SerializerMethodField()

    # 통계
    participant_count = serializers.SerializerMethodField()
    available_seats = serializers.SerializerMethodField()

    # 상태 표시
    status_display = serializers.SerializerMethodField()

    class Meta:
        model = Announcement
        fields = [
            'announcement_id', 'author', 'author_nickname', 'title',
            'departure', 'destination', 'departure_time',
            'content', 'status', 'status_display',
            'current_members', 'max_members', 'created_at',
            'participants', 'host', 'participant_count', 'available_seats'
        ]
        read_only_fields = ['announcement_id', 'author', 'current_members', 'created_at']

    def get_participants(self, obj):
        """참가자 목록"""
        participants = obj.participants.select_related('user').all()
        return [{
            'uid': p.user.uid,
            'nickname': p.user.nickname,
            'is_host': p.is_host
        } for p in participants]

    def get_host(self, obj):
        """호스트 정보"""
        host_participant = obj.participants.filter(is_host=True).select_related('user').first()
        if host_participant:
            return {
                'uid': host_participant.user.uid,
                'nickname': host_participant.user.nickname,
                'email': host_participant.user.email
            }
        return None

    def get_participant_count(self, obj):
        return obj.participants.count()

    def get_available_seats(self, obj):
        return obj.max_members - obj.participants.count()

    def get_status_display(self, obj):
        """상태 텍스트"""
        status_map = {0: '마감', 1: '모집중', 2: '인원마감'}
        return status_map.get(obj.status, '알수없음')


class AnnouncementCreateSerializer(serializers.ModelSerializer):
    """공지사항 생성용 Serializer"""

    class Meta:
        model = Announcement
        fields = [
            'title', 'departure', 'destination',
            'departure_time', 'content', 'max_members'
        ]

    def validate_max_members(self, value):
        """정원 검증"""
        if value < 1:
            raise serializers.ValidationError("정원은 1명 이상이어야 합니다.")
        if value > 100:
            raise serializers.ValidationError("정원은 100명을 초과할 수 없습니다.")
        return value

    def validate_departure_time(self, value):
        """출발 시간 검증"""
        from django.utils import timezone
        if value < timezone.now():
            raise serializers.ValidationError("과거 시간으로 공고를 생성할 수 없습니다.")
        return value


# ================================
# Participant Serializers
# ================================

class ParticipantSerializer(serializers.ModelSerializer):
    """참가자 기본 직렬화"""
    
    user_nickname = serializers.CharField(source='user.nickname', read_only=True)
    announcement_destination = serializers.CharField(source='announcement.destination', read_only=True)
    
    class Meta:
        model = Participant
        fields = [
            'participant_id', 'user', 'announcement', 
            'is_host', 'user_nickname', 'announcement_destination'
        ]
        read_only_fields = ['participant_id']


class ParticipantCreateSerializer(serializers.ModelSerializer):
    """참가 신청용 Serializer"""
    
    class Meta:
        model = Participant
        fields = ['announcement']
    
    def validate(self, data):
        """참가 신청 검증"""
        user = self.context['request'].user
        announcement = data['announcement']

        # 이미 참가 중인지 확인
        if Participant.objects.filter(user=user, announcement=announcement).exists():
            raise serializers.ValidationError("이미 참가 신청한 공지사항입니다.")

        # 정원 확인
        current_count = announcement.participants.count()
        if current_count >= announcement.max_members:
            raise serializers.ValidationError("정원이 마감되었습니다.")

        # 공지사항이 활성 상태인지 확인 (status=1: OPEN)
        if announcement.status != 1:
            raise serializers.ValidationError("마감된 공지사항입니다.")

        return data
    
    def create(self, validated_data):
        """참가자 생성"""
        user = self.context['request'].user
        participant = Participant.objects.create(
            user=user,
            announcement=validated_data['announcement'],
            is_host=False
        )
        return participant


# ================================
# Email Verification Serializer
# ================================

class EmailVerificationSerializer(serializers.Serializer):
    """이메일 인증 코드 발송"""
    
    email = serializers.EmailField()
    
    def validate_email(self, value):
        """이메일 검증"""
        # 도메인 확인
        if not value.endswith('@gs.anyang.ac.kr'):
            raise serializers.ValidationError(
                "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."
            )
        
        # 이미 가입된 이메일인지 확인
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("이미 가입된 이메일입니다.")
        
        return value


class EmailVerificationConfirmSerializer(serializers.Serializer):
    """이메일 인증 코드 확인"""
    
    email = serializers.EmailField()
    auth_code = serializers.CharField(max_length=6, min_length=6)
    
    def validate_auth_code(self, value):
        """인증 코드 형식 확인"""
        if not value.isdigit():
            raise serializers.ValidationError("인증 코드는 6자리 숫자입니다.")
        return value
