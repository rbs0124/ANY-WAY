# settlements/views.py

from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from posts.models import SettlementParticipant
from posts.serializers import SettlementSerializer

# (삭제) 임시 유저용 get_user_model 삭제


class SettlementHistoryListView(generics.ListAPIView):
    
    serializer_class = SettlementSerializer
    
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        
        user = self.request.user 
        return SettlementParticipant.objects.filter(user=user).order_by('-id')