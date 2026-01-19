# settlements/views.py

from rest_framework import generics
# (수정) IsAuthenticated 옆에 AllowAny 도 '추가'로 import
from rest_framework.permissions import IsAuthenticated, AllowAny 
from .models import Settlement
from .serializers import SettlementSerializer

# (임시 수정) 테스트를 위해 admin 페이지에 1번 유저가 있다고 가정
from django.contrib.auth import get_user_model 


class SettlementHistoryListView(generics.ListAPIView):
    
    serializer_class = SettlementSerializer
    
    # (핵심 수정 1) '자물쇠'를 '임시로' 풀어버리기
    # "로그인한 사람만" -> "일단 누구나" (테스트용)
    # permission_classes = [IsAuthenticated] # <--- 이 줄을 '#'으로 주석 처리
    permission_classes = [AllowAny]          # <--- 이 줄을 추가

    def get_queryset(self):
        # (핵심 수정 2) '로그인'을 못하니까 '특정 유저'를 '강제로' 지정해서 테스트
        
        # 원래 코드 (로그인 기능 합쳐지면 이걸로 되돌릴 거야!)
        # user = self.request.user 
        # return Settlement.objects.filter(participants__user=user).distinct()

        # --- (테스트용 임시 코드) ---
        try:
            # "일단 'ID가 1번인 유저' (보통 admin)의
            # 정산내역을 본다고 '가정(Hardcoding)'하고 테스트
            test_user = get_user_model().objects.get(id=1)
            return Settlement.objects.filter(participants__user=test_user).distinct()
        except get_user_model().DoesNotExist:
            # 1번 유저가 없으면 걍 빈 거라도 뱉어라 (에러 방지)
            return Settlement.objects.none()
        # --- (여기까지 임시 코드) ---