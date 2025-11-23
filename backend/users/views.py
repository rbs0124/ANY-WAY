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
                {"error": "이메일과 비밀번호를 모두 입력해주세요."},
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
                status=status.HTTP_401_UNAUTHORIZED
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
        #if User.objects.filter(email=email).exists():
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

#[기능정의서: 회원가입] 2단계: 인증코드 검증 API
class SignupCodeVerifyView(APIView):

    def post(self, request):
        #1. [입력] 앱에서 "학교 이메일", "인증코드(6자리)"를 받는다.
        email = request.data.get('email')
        auth_code = request.data.get('auth_code')

        #2. [예외처리] "인증코드 미입력"
        if not email or not auth_code:
            return Response(
                {"error": "이메일과 인증코드를 모두 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST
            )
        #3. [흐름 2] 인증코드 입력/검증(유효 10분...)
        # 명준님 지시사항: DB(캐시) 구축 전까지 쿼리는 주석으로 처리

        # --- (주석 처리된 Redis(캐시) 조회 로직) ---
        # (import redis 필요)
        # r = redis.Redis(host='localhost', port=6379, db=0, decode_responses=True)
        # stored_code = r.get(f"auth:{email}") # 1단계에서 저장한 코드 가져오기

        # if stored_code is None:
        #     return Response(
        #         {"error": "인증코드가 만료되었거나 발송된 적이 없습니다."}, 
        #         status=status.HTTP_400_BAD_REQUEST
        #     )
        
        # if stored_code != auth_code:
        #     # [예외처리] "인증코드 미입력/오입력/만료"
        #     return Response(
        #         {"error": "인증코드가 올바르지 않습니다."}, 
        #         status=status.HTTP_400_BAD_REQUEST
        #     )
        # --- (DB/캐시 연결 전까지는 아래의 임시 코드를 사용) ---

        #[임시 검사] 1단계에서 터미널에 출력된 "임시 코드"를 사용하거나
        # 테스트를 위해 "123456"을 마스터 코드로 간주
        if auth_code=="123456": # (1단계에서 출력된 코드가 뭐였든, "123456"이면 통과시킴)
            print("---임시. 인증코드 검증 성공(DB/케시 연결 없음)---")

            # (TODO: DB 완성되면, 여기서 "인증 성공" 상태를 Redis에 저장/업데이트)
            # r.setex(f"auth_success:{email}", 600, "true") # 10분간 인증 유효

            return Response(
                {"message": "인증에 성공했습니다. (테스트)"},
                status=status.HTTP_200_OK
            )
        else:
            print("---[임시]인증코드 검증 실패 (DB/캐시 연결 없음)---")
            return Response(
                {"error": "인증코드가 올바르지 않거나 만료되었습니다. (테스트)"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
class SignupFinalView(APIView):

    def post(self, request):
        #1. [입력] 앱에서 "학교 이메일", "비밀번호 (4~12자리)"를 받는다.
        email=request.data.get('email')
        password = request.data.get('password')

        if not email or not password:
            return Response(
                {"error": "이메일과 비밀번호를 모두 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        #2. [예외처리] "비밀번호 규칙 불일치(4~12자리 범위 아님)"
        if not (4<=len(password)<=12):
            return Response(
                {"error": "비밀번호는 4~12자리로 설정해주세요."},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        #3 2단계(코드 검증)를 통과한 이메일인지 확인
        # 명준 지시사항: DB(캐시) 구축 전까지 쿼리는 주석처리

        #--- 주석 처리된 Redis(캐시) 조회 로직---
        # (import redis 필요)
        # r = redis.Redis(host='localhost', port=6379, db=0, decode_responses=True)
        # is_verified = r.get(f"auth_success:{email}") # 2단계가 저장한 "인증 성공" 표식

        # if is_verified != "true":
        #     return Response(
        #         {"error": "이메일 인증을 먼저 완료해주세요."}, 
        #         status=status.HTTP_403_FORBIDDEN
        #     )
        # --- (DB/캐시 연결 전까지는 이 검사를 임시로 통과시킨다) ---

        #4. 흐름 4 "계정 생성 $& 자동 로그인"
        # DB연결 후 user 변수와 token울 함께 반환해야한다.
        #return Response(
        #    {
        #        "message": "화원가입 성공!",
        #        "email": user.email,
        #        "nickname": user.nickname,
        #       #"token": "JWT_ACCESS_TOCKEN"
        #    },
        #    status=status.HTTP_201_CREATED
        #)
        
        print(f"--- [임시] 계정 생성 시도 (DB 연결 없음) ---")
        print(f"Email: {email}")
        print(f"Password: {password}")
        print(f"Nickname: {email.split('@')[0]}") # models.py 로직 흉내
        print(f"----------------------------------------")
        
        return Response(
            {
                "message": "회원가입 성공! (테스트)",
                "email": email,
                "nickname": email.split('@')[0]
            },
            status=status.HTTP_201_CREATED
        )

# (환경설정 흐름3) 로그아웃
class LogoutView(APIView):
    def post(self, request):
        return Response({"message":"로그아웃 되었습니다."}, status=status.HTTP_200_OK)
    

# (환경설정 2) 회원탈퇴 API
class WithdrawView(APIView):
    def delete(self, request):
        #로그인 상태라고 가정하지만, 본인 확인을 위해 이메일/비번을 다시 받음
        email = request.data.get('email')
        password = request.data.get('password')

        if not email or not password:
            return Response({"error": "비밀번호를 입력해주세요."}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            user = User.objects.get(email=email)

            #1. 비밀번호 확인(본인 인증)
            if not user.check_password(password):
                return Response({"error":"비밀번호가 올바르지 않습니다."}, status=status.HTTP_401_UNAUTHORIZED)
            
            #2. 계정 삭제 처리
            user.delete()

            return Response({"message": "회원 탈퇴가 완료되었습니다."}, status=status.HTTP_200_OK)
        except User.DoesNotExist:
            return Response({"error": "사용자를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND)

#(환경설정 3) 비밀번호 찾기(재설정)
class PasswordResetSendCodeView(APIView):
    def post(self, request):
        email = request.data.get('email')
        if not email: return Response({"error":"이메일을 입력해주세요."}, status=status.HTTP_400_BAD_REQUEST)

        #[차이점]은 회원가입과 반대로, "가입된 이메일이어야" 코드를 보낸다.
        if not User.objects.filter(email=email).exits():
            return Response({"error": "가입되지 않은 이메일입니다."}, status=status.HTTP_404_NOT_FOUND)
        
        #여기부터는 회원가입 코드와 동일함
        auth_code = get_random_string(length=6, allowed_chars='0123456789')
        print(f"---[비밀번호 재설정] 인증코드: {auth_code} ---")

        return Response({"message": "인증코드가 발송되었습니다."}, status=status.HTTP_200_OK)
    
#(환경설정 4) 재설정용 인증코드 검증 API
class PasswordResetVerifyCodeView(APIView):
    def post(self, request):
        #회원가입 2단계인 SignupCodeVerifyView와 로직 동일함
        # 임시로 123456 통과 로직 사용
        auth_code = request.data.get('auth_code')
        if auth_code == "123456":
            return Response({"message": "인증 성공"}, status=status.HTTP_200_OK)
        else:
            return Response({"error":"인증실패"}, status=status.HTTP_400_BAD_REQUEST)
        
#(환경설정 5) 새 비밀번호 설정 API
class PasswordResetConfirmView(APIView):
    def petch(self, request):
        email = request.data.get('email')
        new_password = request.data.get('password')

        if not(4 <= len(new_password)<=12): #비밀번호 규칙 검사
            return Response({"error": "비밀번호는 4~12자리여야 합니다."},status=status.HTTP_400_BAD_REQUEST)
        
        try:
            user=User.objects.get(email=email)
            user.set_password(new_password) # 새 비밀번호 암호화 저장
            user.save()
            return Response({"message": "비밀번호가 재설정되었습니다."},status=status.HTTP_200_OK)
        except User.DoesNotExist:
            return Response({"error": "사용자를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND)

#(환경설정 흐름5) 계좌 정보 변경
class UpdateAccountView(APIView):
    def patch(self, request):
        email = request.data.get('email')
        new_account = request.data.get('account_number')
        if not email or not new_account:
            return Response({"error": "이메일과 새 계좌번호를 알려주세요."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(email=email)
            user.account_number = new_account
            user.save()
            return Response({"message":"계좌번호가 변경되었습니다.", "account_number":user.account_number},status=status.HTTP_200_OK)
        except User.DoesNotExist:
            return Response({"error": "사용자를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND)

#(환경설정 흐름6)
class UpdatePushSettingsView(APIView):
    def patch(self, request):
        email = request.data.get('email')
        is_enabled = request.data.get('is_push_enabled')
        if not email or is_enabled is None:
            return Response({"error": "이메일과 설정값(true/false)을 입력해주세요."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user=User.objects.get(email=email)
            user.is_push_enabled = is_enabled
            user.save()
            return Response({"message": f"알림 설장 변경 완료", "is_push_enabled":user.is_enabled}, status=status.HTTP_200_OK)
        except User.DoesNotExist:
            return Response({"error":"사용자를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND)