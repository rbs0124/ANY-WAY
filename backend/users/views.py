from django.shortcuts import render

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.contrib.auth import authenticate
from .models import User #models.py에 만든 User모델 가져옴


#[기능정의서: 로그인]에 해당하는 API
class LoginView(APIView):

    #React Native 앱에서 POST 방식으로 요청을 받을 때 실행된다.
    def post(self, request):

        #1. [입력] 앱에서 "학교 이메일", "비밀번호"를 받음
        email=request.data.get('email')
        password = request.data.get('password')

        #2. [흐름1] 사용자가 이메일과 비밀번호를 입력했는지 확인
        if not email or not password:
            return Response(
                {"error: 이메일과 비밀번호를 모두 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        #3. [예외처리] "이메일 형식/도메인 오류" 검사
        # [플로우차트]에서 "이메일 형식이 @anyang.ac.kr인가?"
        if not email.endswith('@gs.anyang.ac.kr'): #기능정의서에 있는 gs.anyang.ac.kr기준
            return Response(
                {"error": "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요. "},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        #4. [흐름 2,4] "입력값이 맞는지 확인" (DB 연결 필요)
        # 명준님 지시사항: "DB 구축 전까지 쿼리(DB 조회)는 주석으로 처리"
        # Django의 'authenticate' 함수가 이메일과 비밀번호를 받아 DB에서 사용자를 찾아줌

        #---주석 처리된 DB 조회 로직 ---
        # user = authenticate(request, email=email, password=password)

        #if user is not None:
        #5. [흐름 3] "맞으면 -> 메인 화면으로 이동"
        # (백엔드는 "로그인 성공"을 알리는 '토큰'을 발급)
        # return Response(
        #   {
        #        "message":"로그인 성공",
        #         "token": "JWT_ACCESS_TOKEN" #(JWT 토큰 생성 로직 추가 필요)
        #   },
        #   status=status.HTTP_200_OK
        #   )
        #else:
            #6. [예외처리] "아이디/비밀번호 불일치"
        #    return Response(
        #        {"error": "아이디/비밀번호가 올바르지 않습니다."},
        #        status=status.HTTP_401_UNAUTHORIZED
        #    )


        #--(DB연결 전까지 임시코드)--
        #"admin@gs.anyang.ac.kr" / "1234" 만 성공으로 간주
        if email == "admin@gs.anyang.ac.kr" and password=="1234":
            print("[임시] 로그인 성공 (DB연결X)")
            return Response({"message": "로그인 성공(테스트)"}, status=status.HTTP_200_OK)
        else:
            print("---[임시]로그인 실패 (DB 연결 없음)----")
            return Response(
                {"error": "아이디/비밀번호가 올바르지 않습니다.(테스트임)"},
                status=status.HTTP_401_UNAUTHORZED
            )
