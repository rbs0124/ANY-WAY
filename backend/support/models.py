from typing import ClassVar

from django.conf import settings
from django.db import models
from django.utils import timezone


class Notice(models.Model):
    """
    공지사항 모델.
    - pinned: 상단 고정 여부
    - is_active: 비활성화 시 리스트/상세에서 제외(논리적 비활성)
    - published_at: 게시일(정렬용)
    """

    objects: ClassVar[models.Manager] = models.Manager()

    title = models.CharField(max_length=200)
    content = models.TextField()
    pinned = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    published_at = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "support_notice"
        ordering = ["-pinned", "-published_at"]
        indexes = [
            models.Index(
                fields=["-pinned", "-published_at"],
                name="support_notice_pinned_published_idx",
            ),
            models.Index(fields=["is_active"], name="support_notice_is_active_idx"),
        ]

    def __str__(self) -> str:
        return self.title


class FAQCategory(models.Model):
    """
    FAQ 카테고리.
    - ordering: 카테고리 정렬 순서
    """

    objects: ClassVar[models.Manager] = models.Manager()

    name = models.CharField(max_length=100)
    ordering = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "support_faqcategory"
        ordering = ["ordering", "id"]
        indexes = [
            models.Index(fields=["ordering", "id"], name="support_faqcategory_ordering_idx")
        ]

    def __str__(self) -> str:
        return self.name


class FAQ(models.Model):
    """
    FAQ 항목.
    - category: FAQCategory 참조
    - ordering: 카테고리 내 정렬 순서
    - is_active: 공개 여부
    """

    objects: ClassVar[models.Manager] = models.Manager()

    category = models.ForeignKey(
        FAQCategory, related_name="faqs", on_delete=models.CASCADE
    )
    question = models.CharField(max_length=255)
    answer = models.TextField()
    ordering = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "support_faq"
        # 카테고리, 항목 순으로 정렬
        ordering = ["category__ordering", "ordering", "id"]
        indexes = [
            models.Index(fields=["category"], name="support_faq_category_id_idx"),
            models.Index(
                fields=["category", "ordering", "id"],
                name="support_faq_category_ordering_idx",
            ),
            models.Index(fields=["is_active"], name="support_faq_is_active_idx"),
        ]

    def __str__(self) -> str:
        return self.question


class Inquiry(models.Model):
    """
    문의 티켓(사용자 작성).
    - status: 상태 흐름 관리(NEW -> IN_PROGRESS -> ANSWERED -> CLOSED)
    - admin_reply: 관리자 답변
    - replied_at: 답변 시각
    """

    objects: ClassVar[models.Manager] = models.Manager()

    class Status(models.TextChoices):
        NEW = "NEW", "접수"
        IN_PROGRESS = "IN_PROGRESS", "처리중"
        ANSWERED = "ANSWERED", "답변완료"
        CLOSED = "CLOSED", "종료"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="inquiries"
    )
    title = models.CharField(max_length=200)
    content = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NEW)
    admin_reply = models.TextField(blank=True, default="")
    replied_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "support_inquiry"
        indexes = [
            models.Index(fields=["user"], name="support_inquiry_user_id_idx"),
            models.Index(fields=["status"], name="support_inquiry_status_idx"),
            models.Index(
                fields=["-created_at"], name="support_inquiry_created_at_idx"
            ),
        ]

    def __str__(self) -> str:
        return f"[{self.get_status_display()}] {self.title}"


class InquiryAttachment(models.Model):
    """
    문의 첨부 파일.
    - original_name / content_type / size: 업로드 메타데이터 기록
    - file: VARCHAR(500)로 저장 (db_schema.sql 기준)
    """

    objects: ClassVar[models.Manager] = models.Manager()

    inquiry = models.ForeignKey(
        Inquiry, related_name="attachments", on_delete=models.CASCADE
    )
    file = models.FileField(upload_to="inquiries/%Y/%m/%d/", max_length=500)
    original_name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100, blank=True, default="")
    size = models.PositiveIntegerField(default=0)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "support_inquiryattachment"
        indexes = [
            models.Index(
                fields=["inquiry"], name="support_inquiryattachment_inquiry_id_idx"
            )
        ]

    def __str__(self) -> str:
        return self.original_name


class TermsPolicy(models.Model):
    """
    약관/정책 버전 관리.
    - type: 약관/정책의 종류
    - version: 버전 (동일 type 내 유니크)
    - is_current: 현재 사용중 여부(새 버전 등록 시 이전 버전 False 처리 권장)
    """

    objects: ClassVar[models.Manager] = models.Manager()

    class PolicyType(models.TextChoices):
        SERVICE = "SERVICE", "서비스 이용약관"
        PRIVACY = "PRIVACY", "개인정보 처리방침"
        YOUTH = "YOUTH", "청소년 보호정책"
        OPERATION = "OPERATION", "서비스 운영정책"
        PERSONAL_INFO_AGREE = "PERSONAL_INFO_AGREE", "개인정보 수집 및 이용 동의"

    type = models.CharField(max_length=40, choices=PolicyType.choices)
    version = models.PositiveIntegerField()
    content = models.TextField()
    effective_date = models.DateField()
    is_current = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "support_termspolicy"
        unique_together = ("type", "version")
        ordering = ["type", "-version"]
        indexes = [
            models.Index(
                fields=["type", "-version"],
                name="support_termspolicy_type_version_idx",
            ),
            models.Index(
                fields=["is_current"], name="support_termspolicy_is_current_idx"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.get_type_display()} v{self.version}"
