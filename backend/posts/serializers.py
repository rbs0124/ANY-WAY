# app/serializers.py

from rest_framework import serializers
from django.utils import timezone
from .models import TaxiPost

# 예외 처리용: 부적절한 단어 리스트
BAD_WORDS = ['바보', '멍청이', 'X발', '개X끼'] # (필요한 만큼 추가)

# --- 1. [조회용] PostListSerializer ---
class PostListSerializer(serializers.ModelSerializer):
    formatted_boarding_time = serializers.DateTimeField(source='boarding_time', format="%H:%M", read_only=True)
    author_username = serializers.CharField(source='author.username', read_only=True)
    current_members = serializers.IntegerField(read_only=True)

    # --- 2. Meta 클래스 (Serializer 설정) ---
    class Meta:
        model = TaxiPost # 이 시리얼라이저는 TaxiPost 모델을 기반으로 함
        
        # API에서 JSON으로 보여주거나(GET) 입력받을(POST, PATCH) 필드 목록임
        fields = (
            'id', 
            'author_username', # (읽기 전용) 작성자
            'title',           # (입력 가능) 제목
            'departure',       # (입력 가능) 출발지
            'destination',     # (입력 가능) 목적지
            'boarding_time',   # (입력 가능) 탑승 시간 (원본 ISO 형식)
            'formatted_boarding_time', # (읽기 전용) 포맷된 시간 (HH:MM)
            'max_members',     # (입력 가능) 최대 인원
            'current_members', # (읽기 전용) 현재 인원
            'status',          # (읽기 전용) 공고 상태
            'created_at',    # (읽기 전용) 생성 시간
        )
        
        # 수정 불가능한(읽기 전용) 필드 목록을 명시
        # (POST/PATCH 요청 시 이 필드들은 무시됨)
        read_only_fields = (
            'id', 
            'author_username', 
            'current_members', # 현재 인원은 시스템이 관리
            'status',          # 상태는 시스템이 관리
            'created_at', 
            'formatted_boarding_time'
        )

# --- 2. [등록/수정용] PostCreateSerializer ---
class PostCreateSerializer(serializers.ModelSerializer):

    class Meta:
        model = TaxiPost
        # ★ 입력받을 것만 딱 명시! (id, status 등이 없으므로 자동 차단됨)
        fields = (
            'title', 
            'departure', 
            'destination', 
            'boarding_time', 
            'max_members', 
        )

    # --- 유효성 검사 (Validation) 메서드 ---
    # (views.py에서 .is_valid() 호출 시 자동으로 실행됨)

    # 예외 처리 (수정/등록): 부적절한 글 (제목)
    # (validate_[필드명]) 형식의 메서드임
    def validate_title(self, value):
        # value: 사용자가 입력한 제목 데이터
        for word in BAD_WORDS:
            if word in value.lower(): # 소문자로 바꿔서 욕설 검사
                # 오류 발생 시 ValidationError를 일으킴
                raise serializers.ValidationError("부적절한 단어가 포함되어있습니다.")
        return value # 통과 시 입력값(value) 반환

    # 예외 처리 (등록): 현 시간보다 이전 시간 설정
    def validate_boarding_time(self, value):
        # self.instance: '수정' 모드일 때만 존재함 (None이 아님)
        if self.instance and self.instance.boarding_time == value:
            return value # '수정' 모드에서 시간이 변경되지 않았다면 검사 패스

        # '등록' 모드이거나 '수정' 모드에서 시간이 변경되었을 때,
        # 입력된 시간(value)이 현재 시간(timezone.now())보다 이전인지 검사
        if value < timezone.now():
            raise serializers.ValidationError("유효한 시간을 설정해주세요. (현재 시간보다 이전입니다.)")
        return value # 통과 시 입력값(value) 반환

    # (참고) 예외 처리: 출발지는 생성 후 수정 불가 (기능 명세 예시)
    def validate_departure(self, value):
        # '수정' 모드이고(self.instance), 기존 값(instance.departure)과 새 값(value)이 다를 때
        if self.instance and self.instance.departure != value:
            raise serializers.ValidationError("출발지는 수정할 수 없습니다.")
        return value

    # (참고) 예외 처리 (수정/등록): 공고 옵션 중 한 가지 미작성
    # -> 이건 Meta.fields에 필수 필드(title, departure 등)가 포함되어 있고,
    #    Model 필드에 blank=True가 없으면,
    #    DRF가 "이 필드는 필수입니다." (This field is required.) 라고
    #    자동으로 검사해 줌! (별도 코드 필요 없음)