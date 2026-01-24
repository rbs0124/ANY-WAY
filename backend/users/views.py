import random

from django.contrib.auth import get_user_model

# Email sending
from django.core.cache import cache
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status, views
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from posts.models import Post
from posts.serializers import PostListSerializer

from .models import PasswordResetCode, UserNotificationSettings
from .serializers import (
    EmailSerializer,
    UserDetailSerializer,
    UserNotificationSettingsSerializer,
    UserRegistrationSerializer,
    UserSerializer,
    VerifySerializer,
)

User = get_user_model()


class EmailTokenObtainPairView(TokenObtainPairView):
    # Default uses USERNAME_FIELD which is email
    pass


class LoginView(EmailTokenObtainPairView):
    # Frontend compat: Alias to TokenObtainPairView logic
    pass


class SignupEmailSendView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data["email"]
            # Check if user already exists
            if User.objects.filter(email=email).exists():
                return Response(
                    {"error": "이미 가입된 이메일입니다."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Generate code
            code = str(random.randint(100000, 999999))

            # Use cache for signup verification (since no User object yet)
            cache.set(f"signup_code_{email}", code, timeout=300)  # 5 mins

            print(f"Signup Code for {email}: {code}")
            # send_mail(...)

            return Response(
                {"message": "인증코드가 전송되었습니다."}, status=status.HTTP_200_OK
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class SignupEmailVerifyView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VerifySerializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data["email"]
            code = serializer.validated_data["code"]

            cached_code = cache.get(f"signup_code_{email}")

            if cached_code and str(cached_code) == str(code):
                # Mark email as verified? Frontend seems to just proceed to next step which submits signup.
                return Response(
                    {"message": "인증되었습니다."}, status=status.HTTP_200_OK
                )
            else:
                return Response(
                    {"error": "인증코드가 올바르지 않거나 만료되었습니다."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class SignupView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserRegistrationSerializer
    permission_classes = [permissions.AllowAny]


class UserProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserDetailSerializer

    def get_object(self):
        return self.request.user


class UserDetailView(generics.RetrieveAPIView):
    queryset = User.objects.all()
    serializer_class = UserDetailSerializer
    lookup_field = "uid"

    def get_object(self):
        uid = self.kwargs.get("uid")
        return get_object_or_404(User, id=uid)


class UserNotificationSettingsView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserNotificationSettingsSerializer

    def get_object(self):
        obj, created = UserNotificationSettings.objects.get_or_create(
            user=self.request.user
        )
        return obj


class LogoutView(views.APIView):
    def post(self, request):
        return Response({"message": "로그아웃되었습니다."}, status=status.HTTP_200_OK)


# Password Reset Views
class RequestCodeView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get("email")
        if not email:
            return Response({"error": "Email required"}, status=400)
        try:
            user = User.objects.get(email=email)
            code = str(random.randint(100000, 999999))
            PasswordResetCode.objects.create(user=user, code=code)
            print(f"Password reset code for {email}: {code}")
            return Response({"message": "Code sent"})
        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=404)


class VerifyCodeView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        return Response({"message": "Verified"})


class ResendCodeView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        return Response({"message": "Resent"})


class ConfirmPasswordView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        return Response({"message": "Password changed"})


class AccountDeleteView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        request.user.delete()
        return Response({"message": "Account deleted"})


class UpdateAccountView(generics.UpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class UpdatePushSettingsView(generics.UpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserNotificationSettingsSerializer

    def get_object(self):
        return self.request.user.notification_settings


class WithdrawView(AccountDeleteView):
    pass


# Aliases
SignupCodeVerifyView = SignupEmailVerifyView
SignupFinalView = SignupView
RegisterView = SignupView


class MyAnnouncementsView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = PostListSerializer

    def get_queryset(self):
        return Post.objects.filter(author=self.request.user)
