from django.db.models import Q
from django.http import Http404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, permissions
from rest_framework.parsers import FormParser, MultiPartParser

from .models import FAQ, FAQCategory, Inquiry, Notice, TermsPolicy
from .serializers import (
    FAQAdminSerializer,
    FAQCategorySerializer,
    FAQSerializer,
    InquiryAdminUpdateSerializer,
    InquiryCreateSerializer,
    InquiryDetailSerializer,
    NoticeAdminSerializer,
    NoticeDetailSerializer,
    NoticeListSerializer,
    TermsPolicyAdminSerializer,
    TermsPolicySerializer,
)


# ----------------------------
# Public: Notices (공지사항)
# ----------------------------
@extend_schema(
    tags=["Notices"],
    parameters=[
        OpenApiParameter(
            name="q",
            description="검색어(제목/내용)",
            required=False,
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
        )
    ],
)
class NoticeListView(generics.ListAPIView):
    """
    공지사항 목록
    - pinned 우선, published_at 내림차순
    - is_active=True 만 노출
    - 검색어 ?q= (title, content)
    """

    permission_classes = [permissions.AllowAny]
    serializer_class = NoticeListSerializer

    def get_queryset(self):
        qs = Notice.objects.filter(is_active=True)

        q = self.request.query_params.get("q")
        if q is not None:
            q_str = str(q)
            q_filter = Q()
            q_filter.add(Q(title__icontains=q_str), Q.OR)
            q_filter.add(Q(content__icontains=q_str), Q.OR)
            qs = qs.filter(q_filter)

        return qs


@extend_schema(tags=["Notices"])
class NoticeDetailView(generics.RetrieveAPIView):
    """
    공지사항 상세
    - is_active=True 만 노출
    """

    permission_classes = [permissions.AllowAny]
    serializer_class = NoticeDetailSerializer

    def get_queryset(self):
        return Notice.objects.filter(is_active=True)


# ----------------------------
# Public: FAQ
# ----------------------------
@extend_schema(
    tags=["FAQ"],
    parameters=[
        OpenApiParameter(
            name="category",
            description="FAQ 카테고리 ID로 필터링",
            required=False,
            type=OpenApiTypes.INT,
            location=OpenApiParameter.QUERY,
        ),
        OpenApiParameter(
            name="q",
            description="검색어(질문/답변)",
            required=False,
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
        ),
    ],
)
class FAQListView(generics.ListAPIView):
    """
    FAQ 목록
    - is_active=True
    - ?category=<id> 필터 지원
    - 검색어 ?q= (question, answer)
    """

    permission_classes = [permissions.AllowAny]
    serializer_class = FAQSerializer

    def get_queryset(self):
        qs = FAQ.objects.filter(is_active=True).select_related("category")

        category = self.request.query_params.get("category")
        if category is not None:
            try:
                cat_str = str(category)
                qs = qs.filter(category_id=int(cat_str))
            except (TypeError, ValueError):
                pass

        q = self.request.query_params.get("q")
        if q is not None:
            q_str = str(q)
            q_filter = Q()
            q_filter.add(Q(question__icontains=q_str), Q.OR)
            q_filter.add(Q(answer__icontains=q_str), Q.OR)
            qs = qs.filter(q_filter)

        return qs


@extend_schema(tags=["FAQ"])
class FAQDetailView(generics.RetrieveAPIView):
    """
    FAQ 상세
    - is_active=True
    """

    permission_classes = [permissions.AllowAny]
    serializer_class = FAQSerializer

    def get_queryset(self):
        return FAQ.objects.filter(is_active=True).select_related("category")


# ----------------------------
# Public: Inquiries (문의)
# ----------------------------
@extend_schema(tags=["Inquiries"])
class InquiryCreateView(generics.CreateAPIView):
    """
    문의 작성 (로그인 필요)
    - multipart/form-data 로 attachments[] 파일 업로드 가능
    """

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = InquiryCreateSerializer
    parser_classes = [MultiPartParser, FormParser]


@extend_schema(
    tags=["Inquiries"],
    parameters=[
        OpenApiParameter(
            name="q",
            description="검색어(문의 제목/내용)",
            required=False,
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
        )
    ],
)
class InquiryMineListView(generics.ListAPIView):
    """
    내 문의 목록 (최신순)
    """

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = InquiryDetailSerializer

    def get_queryset(self):
        qs = (
            Inquiry.objects.filter(user=self.request.user)
            .order_by("-created_at")
            .prefetch_related("attachments")
        )

        q = self.request.query_params.get("q")
        if q is not None:
            q_str = str(q)
            q_filter = Q()
            q_filter.add(Q(title__icontains=q_str), Q.OR)
            q_filter.add(Q(content__icontains=q_str), Q.OR)
            qs = qs.filter(q_filter)

        return qs


@extend_schema(tags=["Inquiries"])
class InquiryDetailView(generics.RetrieveAPIView):
    """
    내 문의 상세
    """

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = InquiryDetailSerializer

    def get_queryset(self):
        return Inquiry.objects.filter(user=self.request.user).prefetch_related(
            "attachments"
        )


# ----------------------------
# Admin: Inquiries (관리자 전용 문의 관리)
# ----------------------------
@extend_schema(
    tags=["Admin Inquiries"],
    parameters=[
        OpenApiParameter(
            name="status",
            description="상태 필터 (NEW, IN_PROGRESS, ANSWERED, CLOSED)",
            required=False,
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
        ),
        OpenApiParameter(
            name="q",
            description="검색어(제목/내용/사용자 이메일)",
            required=False,
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
        ),
    ],
)
class InquiryAdminListView(generics.ListAPIView):
    """
    관리자 문의 목록
    - 상태 필터 ?status=
    - 검색어 ?q= (title, content, user.email)
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = InquiryDetailSerializer

    def get_queryset(self):
        qs = (
            Inquiry.objects.all()
            .order_by("-created_at")
            .prefetch_related("attachments")
        )

        status = self.request.query_params.get("status")
        if status:
            qs = qs.filter(status=status)

        q = self.request.query_params.get("q")
        if q is not None:
            q_str = str(q)
            q_filter = Q()
            q_filter.add(Q(title__icontains=q_str), Q.OR)
            q_filter.add(Q(content__icontains=q_str), Q.OR)
            q_filter.add(Q(user__email__icontains=q_str), Q.OR)
            qs = qs.filter(q_filter)

        return qs


@extend_schema(tags=["Admin Inquiries"])
class InquiryAdminUpdateView(generics.RetrieveUpdateAPIView):
    """
    관리자 문의 상세/업데이트
    - PATCH/PUT으로 status, admin_reply 변경
    - admin_reply 최초 입력 시 replied_at 자동 설정 (Serializer 로직)
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = InquiryAdminUpdateSerializer
    queryset = Inquiry.objects.all().prefetch_related("attachments")


# ----------------------------
# Admin: Notices (관리자 전용 공지 CRUD)
# ----------------------------
@extend_schema(
    tags=["Admin Notices"],
    parameters=[
        OpenApiParameter(
            name="q",
            description="검색어(제목/내용)",
            required=False,
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
        )
    ],
)
class NoticeAdminListCreateView(generics.ListCreateAPIView):
    """
    관리자 공지 목록/생성
    - 검색어 ?q= (title, content)
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = NoticeAdminSerializer

    def perform_create(self, serializer):
        notice = serializer.save()
        if notice.is_active:
            from .notification_hooks import notify_notice_published

            notify_notice_published(notice)

    def get_queryset(self):
        qs = Notice.objects.all().order_by("-pinned", "-published_at")

        q = self.request.query_params.get("q")
        if q is not None:
            q_str = str(q)
            q_filter = Q()
            q_filter.add(Q(title__icontains=q_str), Q.OR)
            q_filter.add(Q(content__icontains=q_str), Q.OR)
            qs = qs.filter(q_filter)

        return qs


@extend_schema(tags=["Admin Notices"])
class NoticeAdminDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    관리자 공지 상세/수정/삭제
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = NoticeAdminSerializer
    queryset = Notice.objects.all()

    def perform_update(self, serializer):
        was_active = serializer.instance.is_active
        notice = serializer.save()
        if notice.is_active and not was_active:
            from .notification_hooks import notify_notice_published

            notify_notice_published(notice)


# ----------------------------
# Admin: FAQ Category (관리자 전용 FAQ 카테고리 CRUD)
# ----------------------------
@extend_schema(tags=["Admin FAQ Category"])
class FAQCategoryAdminListCreateView(generics.ListCreateAPIView):
    """
    관리자 FAQ 카테고리 목록/생성
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = FAQCategorySerializer
    queryset = FAQCategory.objects.all()


@extend_schema(tags=["Admin FAQ Category"])
class FAQCategoryAdminDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    관리자 FAQ 카테고리 상세/수정/삭제
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = FAQCategorySerializer
    queryset = FAQCategory.objects.all()


# ----------------------------
# Admin: FAQ (관리자 전용 FAQ CRUD)
# ----------------------------
@extend_schema(
    tags=["Admin FAQ"],
    parameters=[
        OpenApiParameter(
            name="category",
            description="FAQ 카테고리 ID로 필터링",
            required=False,
            type=OpenApiTypes.INT,
            location=OpenApiParameter.QUERY,
        ),
        OpenApiParameter(
            name="q",
            description="검색어(질문/답변)",
            required=False,
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
        ),
    ],
)
class FAQAdminListCreateView(generics.ListCreateAPIView):
    """
    관리자 FAQ 목록/생성
    - 카테고리 필터 ?category=
    - 검색어 ?q= (question, answer)
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = FAQAdminSerializer

    def get_queryset(self):
        qs = (
            FAQ.objects.select_related("category")
            .all()
            .order_by("category__ordering", "ordering", "id")
        )

        category = self.request.query_params.get("category")
        if category is not None:
            try:
                cat_str = str(category)
                qs = qs.filter(category_id=int(cat_str))
            except (TypeError, ValueError):
                pass

        q = self.request.query_params.get("q")
        if q is not None:
            q_str = str(q)
            q_filter = Q()
            q_filter.add(Q(question__icontains=q_str), Q.OR)
            q_filter.add(Q(answer__icontains=q_str), Q.OR)
            qs = qs.filter(q_filter)

        return qs


@extend_schema(tags=["Admin FAQ"])
class FAQAdminDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    관리자 FAQ 상세/수정/삭제
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = FAQAdminSerializer
    queryset = FAQ.objects.select_related("category").all()


# ----------------------------
# Admin: Terms/Policy (관리자 전용 약관/정책 CRUD)
# ----------------------------
@extend_schema(
    tags=["Admin Terms"],
    parameters=[
        OpenApiParameter(
            name="type",
            description="약관/정책 타입 필터 (SERVICE, PRIVACY, YOUTH, OPERATION, PERSONAL_INFO_AGREE)",
            required=False,
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
        ),
    ],
)
class TermsPolicyAdminListCreateView(generics.ListCreateAPIView):
    """
    관리자 약관/정책 목록/생성
    - 타입 필터 ?type= (SERVICE, PRIVACY, YOUTH, OPERATION, PERSONAL_INFO_AGREE)
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = TermsPolicyAdminSerializer

    def get_queryset(self):
        qs = TermsPolicy.objects.all().order_by("type", "-version")
        type_filter = self.request.query_params.get("type")
        if type_filter:
            qs = qs.filter(type=type_filter)
        return qs


@extend_schema(tags=["Admin Terms"])
class TermsPolicyAdminDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    관리자 약관/정책 상세/수정/삭제
    """

    permission_classes = [permissions.IsAdminUser]
    serializer_class = TermsPolicyAdminSerializer
    queryset = TermsPolicy.objects.all()


# ----------------------------
# Public: Terms / Policies (약관/정책)
# ----------------------------
@extend_schema(tags=["Terms"])
class TermsCurrentListView(generics.ListAPIView):
    """
    현재 적용중(is_current=True) 약관/정책 목록
    """

    permission_classes = [permissions.AllowAny]
    serializer_class = TermsPolicySerializer

    def get_queryset(self):
        return TermsPolicy.objects.filter(is_current=True)


@extend_schema(
    tags=["Terms"],
    parameters=[
        OpenApiParameter(
            name="type",
            description="약관/정책 타입 (SERVICE, PRIVACY, YOUTH, OPERATION, PERSONAL_INFO_AGREE)",
            required=True,
            type=OpenApiTypes.STR,
            location=OpenApiParameter.PATH,
        )
    ],
)
class TermsTypeLatestView(generics.RetrieveAPIView):
    """
    특정 타입의 최신 버전 약관/정책 조회
    - 경로 파라미터: type (대문자)
    """

    permission_classes = [permissions.AllowAny]
    serializer_class = TermsPolicySerializer
    lookup_field = "type"  # 문서화 목적. 실제 조회는 get_object에서 처리

    def get_object(self):
        policy_type = self.kwargs.get("type", "")
        obj = TermsPolicy.objects.filter(type=policy_type).order_by("-version").first()
        if obj is None:
            raise Http404("해당 타입의 약관/정책이 없습니다.")
        return obj
