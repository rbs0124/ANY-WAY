from rest_framework import generics, permissions
from posts.models import PostSettlementParticipant
from .serializers import PostSettlementListSerializer

class SettlementListView(generics.ListAPIView):
    serializer_class = PostSettlementListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        # 내가 '참여'한 정산 내역만 가져오기 (SettlementParticipant 테이블 조회)
        return PostSettlementParticipant.objects.filter(user=user).order_by('-id')
