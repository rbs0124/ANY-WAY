from django.shortcuts import render

from django.core.mail import send_mail #Django의 이메일 발송 기능
from django.utils.crypto import get_random_string # 랜덤 문자열(인증코드) 생성 기능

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
        #[기능정의서: 회원가입] 1단계: 이메일 검증 및 인증코드 발송 API
class SignupEmailSendView(APIView):
    #앱에서 '이메일'을 POST 방식으로 보냈을 때 실행
    def post (self, request):

        #1. [입력] 앱에서 "학교 이메일"을 받음
        email = request.data.get('email')

        if not email:
            return Response({"error": "이메일을 입력해주세요."}, status=status.HTTP_400_BAD_REQUEST)
        
        #2. [예외처리] "이메일 형식/도메인 오류" 검사
        if not email.endswith('@gs.anyang.ac.kr'):
            return Response(
                {"error": "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        #3. [예외처리] "이미 가입된 이메일" 검사
        # 명준 지시사항: "DB 구축 전까지 쿼리(DB 조회)는 주석으로 처리"

        #----주석으로 처리한  DB 조회 로직 -----
        #if User.objecs.filter(email=email).exits():
        #    return Response(
        #        {"erroe": "이미 가입된 이메일입니다."},
        #        status=status.HTTP_400_BAD_REQUEST
        #    )
        #-----DB 연결 전까지는 아래의 임시 코드를 사용

        #[임시 검사]
        if email == "admin@gs.anyang.ac.kr": # 로그인 임시 계정으로 테스트
            print("[임시] 이미 가입된 이메일 (DB연결 없음)---")
            return Response(
                {"error": "이미 가입된 이메일입니다. (테스트)"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        #4. [흐름 1] "인증 코드 발송"
        # [기능정의서]의 6자리 코드 생성
        auth_code = get_random_string(length=6, allowed_chars='0123456789')

        #5. [흐름 2] "유효 10분" / "재발송 쿨다운 10초"
        # (TODO: DB 완성되면, Redis 같은 캐시에 {email: auth_code}를 10분간 저장하는 로직 필요)

        #6. [임시] 이메일 발송 대신 터미널에 인증코드 출력
        # (나중에 실제 이메일 서버(SMTP)를 설정하면 send_mail 함수를 사용)
        print(f"--임시 이메일 발송--")
        print(f"To: {email}")
        print(f"Auth Code: {auth_code}")
        print(f"----------------------------")

        #---주석 처리된 실제 이메일 발송 로직---
        #send_mail(
        #    subject='[ANY-WAY] 회원가입 인증 코드입니다.',
        #    message=f'인증코드는 [{auth_code}] 입니다. 10분 이내에 입력해주세요.',
        #    from_email='norply@anyway.com', #발신자
        #    recipient_list=[email], #수신자
        #    fail_silently=False,
        #)

        return Response(
            {"message": "인증코드가 발송되었습니다. (테스트)"},
            status=status.HTTP_200_OK
        )

