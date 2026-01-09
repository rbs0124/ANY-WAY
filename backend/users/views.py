from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.contrib.auth import authenticate
from django.contrib.auth.models import User

# 포스트맨에서 POST 요청을 보내면 이 함수가 실행됩니다.
@api_view(['POST'])
def login(request):
    # 1. 포스트맨이 보낸 아이디와 비번을 꺼냅니다.
    username = request.data.get('username')
    password = request.data.get('password')

    # 2. DB에 있는 회원인지 확인합니다. (가장 중요한 부분!)
    user = authenticate(username=username, password=password)

    # 3. 결과에 따라 성공/실패 메시지를 보냅니다.
    if user is not None:
        return Response({"message": "로그인 성공!", "user_id": user.username}, status=200)
    else:
        return Response({"message": "로그인 실패. 아이디나 비밀번호를 확인하세요."}, status=401)

@api_view(['POST'])
def signup(request):
    # 1. 포스트맨에서 보낸 정보를 꺼냅니다.
    username = request.data.get('username')
    password = request.data.get('password')
    email = request.data.get('email', '') # 이메일은 선택사항

    # 2. 아이디 중복 체크 (이미 있으면 안 되니까!)
    if User.objects.filter(username=username).exists():
        return Response({"message": "이미 존재하는 아이디입니다. 다른 걸 써주세요!"}, status=400)

    # 3. 진짜 회원가입 (DB에 저장)
    # create_user를 쓰면 비밀번호를 알아서 암호화해서 저장해줍니다. (아주 편리함!)
    user = User.objects.create_user(username=username, password=password, email=email)

    return Response({"message": "회원가입 완료! 이제 로그인해보세요."}, status=201)    