"""
Serializers for the support app (Notices, FAQs, Inquiries with attachments, and Terms/Policies).
"""

import mimetypes
from typing import Any, List

from django.utils import timezone
from rest_framework import serializers

from .models import (
    FAQ,
    FAQCategory,
    Inquiry,
    InquiryAttachment,
    Notice,
    TermsPolicy,
)

# Optional MIME detection enhancement (python-magic)
try:
    import magic  # type: ignore
except ImportError:  # pragma: no cover
    magic = None


def _detect_mime(file_obj) -> str:
    """
    실제 파일 내용을 기반으로 MIME 타입을 추론합니다.
    - python-magic 사용 가능 시 내용 기반 추론
    - fallback: 파일명 기반 mimetypes
    """
    detected: str = ""
    if magic:
        try:
            pos = file_obj.tell() if hasattr(file_obj, "tell") else None
            file_obj.seek(0)
            sample = file_obj.read(2048)
            if hasattr(file_obj, "seek"):
                file_obj.seek(0)
            detected = magic.from_buffer(sample, mime=True) or ""
            if pos is not None and hasattr(file_obj, "seek"):
                file_obj.seek(pos)
        except Exception:
            detected = ""
    if not detected:
        detected = mimetypes.guess_type(getattr(file_obj, "name", ""))[0] or ""
    return detected


def _validate_and_scan(file_obj) -> str:
    """
    첨부 파일에 대한 간단한 MIME 및 (향후) 바이러스 스캔 훅.
    실제 바이러스 스캔은 ClamAV / 외부 API 연동 시 이 함수에서 처리.
    """
    allowed_mimes = {
        "image/png",
        "image/jpeg",
        "image/jpg",
        "application/pdf",
        "text/plain",
    }
    detected = _detect_mime(file_obj)
    declared = getattr(file_obj, "content_type", "") or ""
    primary_declared = declared.split(";")[0] if declared else ""
    if detected and detected not in allowed_mimes:
        raise serializers.ValidationError(f"지원하지 않는 파일 형식입니다: {detected}")
    if detected and primary_declared and detected != primary_declared:
        raise serializers.ValidationError(
            "파일 MIME 타입이 선언된 값과 일치하지 않습니다."
        )
    # TODO: 바이러스 스캔 결과(예: is_safe) 추가 시 이곳에서 검사 후 실패 처리
    return detected


# ----------------------------
# Notice (공지사항)
# ----------------------------
class NoticeListSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notice
        fields = ["id", "title", "pinned", "published_at"]


class NoticeDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notice

        fields = ["id", "title", "content", "pinned", "published_at", "updated_at"]


class NoticeAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notice
        fields = [
            "id",
            "title",
            "content",
            "pinned",
            "is_active",
            "published_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


# ----------------------------
# FAQ
# ----------------------------
class FAQCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = FAQCategory
        fields = ["id", "name", "ordering"]


class FAQSerializer(serializers.ModelSerializer):
    category = FAQCategorySerializer(read_only=True)

    class Meta:
        model = FAQ

        fields = ["id", "category", "question", "answer", "ordering"]


class FAQAdminSerializer(serializers.ModelSerializer):
    # 관리자는 카테고리를 PK로 지정해 수정 가능
    category = serializers.PrimaryKeyRelatedField(queryset=FAQCategory.objects.all())

    class Meta:
        model = FAQ
        fields = ["id", "category", "question", "answer", "ordering", "is_active"]
        read_only_fields = ["id"]


# ----------------------------
# Inquiry (문의) + Attachments
# ----------------------------
class InquiryAttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = InquiryAttachment
        fields = [
            "id",
            "original_name",
            "file",
            "content_type",
            "size",
            "uploaded_at",
        ]
        read_only_fields = [
            "id",
            "original_name",
            "content_type",
            "size",
            "uploaded_at",
        ]


class InquiryCreateSerializer(serializers.ModelSerializer):
    """
    Create serializer for Inquiry.
    Accepts a list of files (attachments) via multipart form-data.
    """

    # Client can upload multiple files using attachments[]
    attachments = serializers.ListField(
        child=serializers.FileField(allow_empty_file=False),
        required=False,
        write_only=True,
        allow_empty=True,
        help_text="Multiple files allowed (attachments[]).",
    )

    class Meta:
        model = Inquiry
        fields = ["id", "title", "content", "attachments"]
        read_only_fields = ["id"]

    # Basic content validations (tweak as needed)
    def validate_title(self, value: str) -> str:
        if not value or not value.strip():
            raise serializers.ValidationError("제목을 입력해 주세요.")
        if len(value.strip()) > 200:
            raise serializers.ValidationError("제목은 200자 이하여야 합니다.")
        return value.strip()

    def validate_content(self, value: str) -> str:
        if not value or not value.strip():
            raise serializers.ValidationError("내용을 입력해 주세요.")
        return value.strip()

    def validate_attachments(self, files: List[Any]) -> List[Any]:
        # 정책 제약
        max_files = 10
        max_file_mb = 20
        max_file_bytes = max_file_mb * 1024 * 1024

        if files is None:
            return []

        if len(files) > max_files:
            raise serializers.ValidationError(
                f"첨부 파일은 최대 {max_files}개까지 업로드할 수 있습니다."
            )

        for f in files:
            size = getattr(f, "size", 0) or 0
            if size <= 0:
                raise serializers.ValidationError(
                    "0바이트 파일은 업로드할 수 없습니다."
                )
            if size > max_file_bytes:
                raise serializers.ValidationError(
                    f"각 첨부 파일은 {max_file_mb}MB 이하여야 합니다."
                )
            # MIME & (향후) 바이러스 검증
            detected_mime = _validate_and_scan(f)
            # 생성 단계에서 활용할 수 있도록 속성 저장
            setattr(f, "_validated_mime", detected_mime)
        return files

    def create(self, validated_data):
        files = validated_data.pop("attachments", [])
        request = self.context.get("request")

        if (
            not request
            or not getattr(request, "user", None)
            or request.user.is_anonymous
        ):
            raise serializers.ValidationError(
                "인증된 사용자만 문의를 작성할 수 있습니다."
            )

        inquiry = Inquiry.objects.create(user=request.user, **validated_data)

        # Save attachments (one by one to capture metadata + validated MIME)
        for f in files:
            InquiryAttachment.objects.create(
                inquiry=inquiry,
                file=f,
                original_name=getattr(f, "name", "") or "",
                size=getattr(f, "size", 0) or 0,
                content_type=getattr(
                    f, "_validated_mime", getattr(f, "content_type", "")
                )
                or "",
            )

        return inquiry


class InquiryDetailSerializer(serializers.ModelSerializer):
    attachments = InquiryAttachmentSerializer(many=True, read_only=True)

    class Meta:
        model = Inquiry
        fields = [
            "id",
            "title",
            "content",
            "status",
            "admin_reply",
            "replied_at",
            "created_at",
            "updated_at",
            "attachments",
        ]
        read_only_fields = [
            "id",
            "status",
            "admin_reply",
            "replied_at",
            "created_at",
            "updated_at",
            "attachments",
        ]


class InquiryAdminUpdateSerializer(serializers.ModelSerializer):
    """
    관리자 전용 문의 상태/답변 업데이트 Serializer.
    - status 전이: NEW/IN_PROGRESS -> ANSWERED -> CLOSED (역행 금지)
    - admin_reply 입력 시 replied_at 자동 설정(기존 없을 때)
    """

    class Meta:
        model = Inquiry
        fields = [
            "id",
            "title",
            "content",
            "status",
            "admin_reply",
            "replied_at",
            "updated_at",
            "created_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at", "title", "content"]

    def validate_status(self, value: str) -> str:
        allowed = {c for c, _ in Inquiry.Status.choices}
        if value not in allowed:
            raise serializers.ValidationError("유효하지 않은 상태입니다.")
        return value

    def update(self, instance, validated_data):
        had_reply = bool((instance.admin_reply or "").strip())
        admin_reply_changed = "admin_reply" in validated_data and validated_data.get(
            "admin_reply"
        )
        target_status = validated_data.get("status")

        # 상태 전이 규칙(간단): NEW/IN_PROGRESS -> ANSWERED -> CLOSED
        if target_status:
            order = [
                Inquiry.Status.NEW,
                Inquiry.Status.IN_PROGRESS,
                Inquiry.Status.ANSWERED,
                Inquiry.Status.CLOSED,
            ]
            current_index = order.index(instance.status)
            target_index = order.index(target_status)
            if target_index < current_index:
                raise serializers.ValidationError("이전 단계로 되돌릴 수 없습니다.")
            instance.status = target_status

        if admin_reply_changed:
            instance.admin_reply = validated_data["admin_reply"]
            # 첫 답변이면 replied_at 설정
            if not instance.replied_at:
                instance.replied_at = timezone.now()
            # 진행 중 상태라면 ANSWERED 로 승격
            if instance.status in (
                Inquiry.Status.NEW,
                Inquiry.Status.IN_PROGRESS,
            ):
                instance.status = Inquiry.Status.ANSWERED

        instance.save()
        if admin_reply_changed and not had_reply and instance.admin_reply.strip():
            from .notification_hooks import notify_inquiry_answered

            notify_inquiry_answered(instance)
        return instance


class TermsPolicySerializer(serializers.ModelSerializer):
    class Meta:
        model = TermsPolicy

        fields = [
            "id",
            "type",
            "version",
            "content",
            "effective_date",
            "is_current",
            "created_at",
        ]

        read_only_fields = ["id", "created_at"]


class TermsPolicyAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = TermsPolicy
        fields = [
            "id",
            "type",
            "version",
            "content",
            "effective_date",
            "is_current",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_version(self, value: int) -> int:
        if value <= 0:
            raise serializers.ValidationError("버전은 1 이상의 정수여야 합니다.")
        return value
