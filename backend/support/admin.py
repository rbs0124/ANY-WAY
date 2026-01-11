from django.contrib import admin
from django.db import transaction
from django.utils import timezone

from .models import (
    FAQ,
    FAQCategory,
    Inquiry,
    InquiryAttachment,
    Notice,
    TermsPolicy,
)


@admin.register(Notice)
class NoticeAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "pinned", "is_active", "published_at", "updated_at")
    list_filter = ("pinned", "is_active", "published_at")
    search_fields = ("title", "content")
    ordering = ("-pinned", "-published_at")
    date_hierarchy = "published_at"
    actions = ("make_active", "make_inactive", "pin_notices", "unpin_notices")

    @admin.action(description="선택한 공지 활성화")
    def make_active(self, request, queryset):
        updated = queryset.update(is_active=True)
        self.message_user(request, f"{updated}개 공지를 활성화했습니다.")

    @admin.action(description="선택한 공지 비활성화")
    def make_inactive(self, request, queryset):
        updated = queryset.update(is_active=False)
        self.message_user(request, f"{updated}개 공지를 비활성화했습니다.")

    @admin.action(description="선택한 공지 상단 고정")
    def pin_notices(self, request, queryset):
        updated = queryset.update(pinned=True)
        self.message_user(request, f"{updated}개 공지를 상단 고정했습니다.")

    @admin.action(description="선택한 공지 상단 고정 해제")
    def unpin_notices(self, request, queryset):
        updated = queryset.update(pinned=False)
        self.message_user(request, f"{updated}개 공지의 상단 고정을 해제했습니다.")


@admin.register(FAQCategory)
class FAQCategoryAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "ordering")
    search_fields = ("name",)
    ordering = ("ordering", "id")


@admin.register(FAQ)
class FAQAdmin(admin.ModelAdmin):
    list_display = ("id", "category", "question", "is_active", "ordering")
    list_filter = ("category", "is_active")
    search_fields = ("question", "answer")
    ordering = ("category__ordering", "ordering", "id")


class InquiryAttachmentInline(admin.TabularInline):
    model = InquiryAttachment
    extra = 0
    fields = ("file", "original_name", "content_type", "size", "uploaded_at")
    readonly_fields = ("original_name", "content_type", "size", "uploaded_at")


@admin.register(Inquiry)
class InquiryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "user",
        "title",
        "status",
        "created_at",
        "replied_at",
    )
    list_filter = ("status", "created_at")
    search_fields = ("title", "content", "user__email", "user__username")
    ordering = ("-created_at",)
    date_hierarchy = "created_at"
    inlines = (InquiryAttachmentInline,)
    readonly_fields = ("created_at", "updated_at", "replied_at")

    fieldsets = (
        (None, {"fields": ("user", "title", "content")}),
        ("진행 상태", {"fields": ("status", "admin_reply", "replied_at")}),
        ("메타", {"fields": ("created_at", "updated_at")}),
    )

    def save_model(self, request, obj, form, change):
        """
        관리자 답변(admin_reply)이 입력/변경되면 편의상 상태와 replied_at을 자동 갱신합니다.
        - admin_reply가 채워지고 기존에 replied_at이 없을 경우: ANSWERED + replied_at now
        - status를 수동으로 CLOSED/IN_PROGRESS 등으로 바꾸는 건 허용
        """
        if (
            "admin_reply" in form.changed_data
            and obj.admin_reply
            and not obj.replied_at
        ):
            obj.replied_at = timezone.now()
            if (
                obj.status == Inquiry.Status.NEW
                or obj.status == Inquiry.Status.IN_PROGRESS
            ):
                obj.status = Inquiry.Status.ANSWERED
        super().save_model(request, obj, form, change)


@admin.register(TermsPolicy)
class TermsPolicyAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "type",
        "version",
        "is_current",
        "effective_date",
        "created_at",
    )
    list_filter = ("type", "is_current", "effective_date")
    search_fields = ("content",)
    ordering = ("type", "-version")
    actions = ("set_as_current", "unset_current")

    @admin.action(
        description="선택한 항목을 현재 버전으로 설정 (같은 타입의 다른 버전은 해제)"
    )
    def set_as_current(self, request, queryset):
        with transaction.atomic():  # pyright: ignore[reportGeneralTypeIssues]
            total_updated = 0
            # 타입별로 그룹화하여 처리
            by_type = {}
            for policy in queryset:
                by_type.setdefault(policy.type, []).append(policy)
            for policy_type, policies in by_type.items():
                # 동일 타입 전체를 비활성화
                TermsPolicy.objects.filter(type=policy_type, is_current=True).update(
                    is_current=False
                )
                # 선택 항목들을 현재로 설정
                updated = TermsPolicy.objects.filter(
                    pk__in=[p.pk for p in policies]
                ).update(is_current=True)
                total_updated += updated
        self.message_user(
            request, f"{total_updated}개 약관/정책을 현재 버전으로 설정했습니다."
        )

    @admin.action(description="선택한 항목의 현재 버전 표시 해제")
    def unset_current(self, request, queryset):
        updated = queryset.update(is_current=False)
        self.message_user(
            request, f"{updated}개 약관/정책의 현재 버전 표시를 해제했습니다."
        )
