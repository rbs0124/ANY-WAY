# app/views.py

from rest_framework import generics, status, permissions
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.utils import timezone
from rest_framework import serializers # 뷰에서 Validation Error를 발생시키기 위해 import
from django.db import transaction

# 만든 파일들 import
from .models import TaxiPost
from .serializers import PostListSerializer, PostCreateSerializer
from .filters import TaxiPostFilter
from .permissions import IsAuthorOrReadOnly


# --- 1. 공고 목록 조회 (List) & 필터링 ---
# (GET: /api/posts/)
class PostListView(generics.ListAPIView):
    """
    (GET) 공고 목록을 조회함.
    요청한 기능: 시간대 및 목적지 필터링 지원.
    """
    
    # 1. Serializer 설정
    serializer_class = PostListSerializer
    
    # 2. 필터링 설정
    filter_backends = [DjangoFilterBackend] # django-filter 사용 선언
    filterset_class = TaxiPostFilter # 우리가 만든 filters.py의 클래스 적용
    
    # 3. (커스텀) 기본 쿼리셋(데이터)을 반환하는 메서드
    def get_queryset(self):
        # 기본적으로 '모집 중'이고 '탑승 시간이 현재 이후'인 공고만
        # '탑승 시간이 빠른 순'으로 정렬해서 반환함
        return TaxiPost.objects.filter(
            # status='OPEN', 
            boarding_time__gte=timezone.now()
        ).order_by('boarding_time')

    # 4. (커스텀) 목록 조회 메서드 오버라이드 (list)
    # (기본 list 메서드에 예외 처리와 커스텀 응답을 추가하기 위함)
    def list(self, request, *args, **kwargs):
        # 4-1. 기본 쿼리셋(get_queryset)에 필터링(filterset_class)을 적용함
        # (예: ?destination=수리관)
        queryset_filtered = self.filter_queryset(self.get_queryset())
        
        # 4-2. 예외 처리: 필터링 결과가 없을 때
        if not queryset_filtered.exists():
            # (기능 명세: "등록된 공고가 없습니다." 출력)
            return Response(
                {"message": "등록된 공고가 없습니다. 새로운 공고를 등록해보세요!"}, 
                status=status.HTTP_200_OK # 오류(404)가 아니라, 결과가 0개(200)인 것
            )

        # 4-3. (옵션) 페이지네이션 처리 (settings.py에 설정 시 작동)
        page_result = self.paginate_queryset(queryset_filtered)
        if page_result is not None:
            serializer = self.get_serializer(page_result, many=True)
            return self.get_paginated_response(serializer.data)

        # 4-4. (기능 명세: 필터에 따른 출력 메시지)
        applied_filters = []
        destination_param = request.query_params.get('destination') 
        after_time_param = request.query_params.get('after_time') 
        
        if after_time_param:
            applied_filters.append(f"{after_time_param} 이후 탑승 공고")
        if destination_param:
            applied_filters.append(f"목적지: {destination_param}")
            
        response_message = "택시팟 공고 목록임."
        if applied_filters:
             response_message = f"필터 적용: " + " / ".join(applied_filters)

        # 4-5. 최종 응답 (데이터 + 커스텀 메시지)
        serializer = self.get_serializer(queryset_filtered, many=True)
        return Response({
            "message": response_message,
            "count": queryset_filtered.count(),
            "results": serializer.data
        }, status=status.HTTP_200_OK)

# --- 2. 공고 등록 (Create) ---
# (POST: /api/posts/register/)
class TaxiPostCreateView(generics.CreateAPIView):
    """
    (POST) 새로운 공고를 등록함.
    """
    queryset = TaxiPost.objects.all()
    serializer_class = PostCreateSerializer
    permission_classes = [permissions.IsAuthenticated]

    # 1. (커스텀) 생성 메서드 오버라이드 (create)
    # (기본 create 메서드에 중복 작성 예외 처리를 추가하기 위함)
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            # 1-1. 유효성 검사 (Serializer의 validate* 메서드들 호출)
            # (예외: 과거 시간, 욕설, 필수 필드 누락 등)
            serializer.is_valid(raise_exception=True)
            
            # 1-2. 예외 처리: 공고 중복 작성 금지
            user = request.user
            # 요청 보낸 유저가 '모집 중(OPEN)'인 공고를 이미 가지고 있는지 확인
            existing_open_post = TaxiPost.objects.filter(author=user, boarding_time__gte=timezone.now()).exists()
            if existing_open_post:
                # serializers.ValidationError를 강제로 발생시킴
                raise serializers.ValidationError({
                    "non_field_errors": "이미 공고를 올리셨습니다. 기존 공고를 먼저 마감해주세요."
                })

            # 1-3. 유효성 통과 시 저장 (perform_create 호출됨)
            self.perform_create(serializer)
            
            # 1-4. 등록 성공 메시지 커스텀
            # (기능 명세: "공고가 등록되었습니다." 출력)
            headers = self.get_success_headers(serializer.data)
            return Response(
                {"message": "공고가 등록되었습니다.", "data": serializer.data}, 
                status=status.HTTP_201_CREATED,
                headers=headers
            )
        
        except serializers.ValidationError as e:
            # 1-5. 유효성 검사 실패 시 (위 1-1 또는 1-2에서 발생)
            return Response(e.detail, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            # 1-6. 기타 서버 오류
            return Response({"message": f"등록 중 오류 발생: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    # 2. (커스텀) 저장 실행 메서드 (perform_create)
    # create 메서드에서 is_valid() 통과 시 자동으로 호출됨
    
    @transaction.atomic
    def perform_create(self, serializer):
        user = self.request.user
        serializer.save(author=user)

# --- 3. 공고 상세(Retrieve) / 수정(Update) / 삭제(Destroy) ---
# (GET, PATCH, DELETE: /api/posts/<int:pk>/)
class TaxiPostDetailUpdateDeleteView(generics.RetrieveUpdateDestroyAPIView):
    """
    (GET)   : 공고 1개 상세 조회
    (PATCH) : 공고 부분 수정 (PUT도 가능)
    (DELETE): 공고 삭제
    """
    queryset = TaxiPost.objects.all()
    # 권한: 로그인한 유저 + IsAuthorOrReadOnly (글쓴이만 수정/삭제 가능)
    permission_classes = [permissions.IsAuthenticated, IsAuthorOrReadOnly]
    lookup_field = 'pk' # URL에서 <int:pk> 값을 사용

    # ★ 상황에 따라 시리얼라이저 다르게 쓰기 (추가된 기능)
    def get_serializer_class(self):
        if self.request.method == 'GET':
            return PostListSerializer
        return PostCreateSerializer

    # 1. (커스텀) 수정 완료 메시지 (update)
    def update(self, request, *args, **kwargs):
        try:
            partial = kwargs.pop('partial', True) # PATCH (부분 수정)을 기본으로 허용
            instance = self.get_object() # URL의 pk로 객체를 가져옴
            
            # 유효성 검사 (Serializer의 validate* 메서드들 호출)
            # (예외: 욕설, 필수 필드 누락 등)
            serializer = self.get_serializer(instance, data=request.data, partial=partial)
            serializer.is_valid(raise_exception=True)
            
            self.perform_update(serializer) # 저장 실행
            
            # 수정 성공 메시지
            # (기능 명세: "공고가 수정되었습니다." 출력)
            return Response(
                {"message": "공고가 수정되었습니다.", "data": serializer.data},
                status=status.HTTP_200_OK
            )
        except serializers.ValidationError as e:
            # 유효성 검사 실패 시
            return Response(e.detail, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            # 기타 서버 오류
            return Response({"message": f"수정 중 오류 발생: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    # 2. (커스텀) 삭제 완료 메시지 (destroy)
    def destroy(self, request, *args, **kwargs):
        try:
            instance = self.get_object() # URL의 pk로 객체를 가져옴
            
            # 예외 처리: 마감된 공고 삭제 방지
            # (기능 명세: "마감된 공고는 삭제할 수 없습니다")
            if instance.boarding_time < timezone.now():                
                return Response(
                    {"message": "마감된 공고는 삭제할 수 없습니다."}, 
                    status=status.HTTP_403_FORBIDDEN # 403 금지됨
                )

            # 유효성 통과 시 삭제 실행
            self.perform_destroy(instance)
            
            # 삭제 성공 메시지
            # (기능 명세: "공고가 삭제되었습니다." 출력)
            return Response(
                {"message": "공고가 삭제되었습니다."}, 
                status=status.HTTP_200_OK 
                # (원래 DRF 기본값은 204 No Content이지만, 메시지를 반환하기 위해 200 OK로 변경)
            )
        except Exception as e:
            # 예외 처리: 기타 서버 오류
            # (기능 명세: "삭제 중 오류가 발생했습니다.")
            return Response(
                {"message": f"삭제 중 오류가 발생했습니다. 다시 시도해주세요. ({str(e)})"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )