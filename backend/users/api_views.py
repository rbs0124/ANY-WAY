from rest_framework import status, generics, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model
from .serializers import UserSerializer, UserLoginSerializer, UserProfileSerializer

User = get_user_model()


# TODO: 실제 기능이 결정되면 구현
# 현재는 API 인프라만 준비된 상태

class UserRegistrationView(generics.CreateAPIView):
    """
    사용자 회원가입 API
    TODO: 실제 회원가입 로직 구현
    """
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.AllowAny]
    
    def create(self, request, *args, **kwargs):
        # TODO: 실제 회원가입 로직 구현
        return Response({
            'message': '회원가입 API 준비됨 - 실제 로직 구현 필요'
        }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def user_login_view(request):
    """
    사용자 로그인 API
    TODO: 실제 로그인 로직 구현
    """
    # TODO: 실제 로그인 로직 구현
    return Response({
        'message': '로그인 API 준비됨 - 실제 로직 구현 필요'
    }, status=status.HTTP_200_OK)


class UserProfileView(generics.RetrieveUpdateAPIView):
    """
    사용자 프로필 조회/수정 API
    TODO: 실제 프로필 로직 구현
    """
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_object(self):
        return self.request.user


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def user_logout_view(request):
    """
    사용자 로그아웃 API
    TODO: 실제 로그아웃 로직 구현
    """
    # TODO: 실제 로그아웃 로직 구현
    return Response({
        'message': '로그아웃 API 준비됨 - 실제 로직 구현 필요'
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def user_info_view(request):
    """
    현재 로그인한 사용자 정보 조회 API
    TODO: 실제 사용자 정보 로직 구현
    """
    # TODO: 실제 사용자 정보 로직 구현
    return Response({
        'message': '사용자 정보 API 준비됨 - 실제 로직 구현 필요'
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def api_health_check_view(request):
    """
    API 서버 상태 확인 API
    """
    return Response({
        'status': 'healthy',
        'message': 'API 서버가 정상적으로 작동 중입니다.',
        'version': '1.0.0',
        'note': '실제 기능은 아직 구현되지 않았습니다.'
    }, status=status.HTTP_200_OK)
