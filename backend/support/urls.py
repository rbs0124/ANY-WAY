"""URL routes for the support app (Notices, FAQs, Inquiries, Terms/Policies)."""

from django.urls import path

from . import views

app_name = "support"


urlpatterns = [
    # Notices (공지사항)
    path("notices/", views.NoticeListView.as_view(), name="notice_list"),
    path("notices/<int:pk>/", views.NoticeDetailView.as_view(), name="notice_detail"),
    # FAQ
    path("faqs/", views.FAQListView.as_view(), name="faq_list"),
    path("faqs/<int:pk>/", views.FAQDetailView.as_view(), name="faq_detail"),
    # Inquiries (문의)
    path("inquiries/", views.InquiryCreateView.as_view(), name="inquiry_create"),
    path(
        "inquiries/mine/", views.InquiryMineListView.as_view(), name="inquiry_mine_list"
    ),
    path(
        "inquiries/mine/<int:pk>/",
        views.InquiryDetailView.as_view(),
        name="inquiry_detail",
    ),
    # Admin Inquiries (관리자)
    path(
        "admin/inquiries/",
        views.InquiryAdminListView.as_view(),
        name="admin_inquiry_list",
    ),
    path(
        "admin/inquiries/<int:pk>/",
        views.InquiryAdminUpdateView.as_view(),
        name="admin_inquiry_detail",
    ),
    # Admin Notices (관리자)
    path(
        "admin/notices/",
        views.NoticeAdminListCreateView.as_view(),
        name="admin_notice_list_create",
    ),
    path(
        "admin/notices/<int:pk>/",
        views.NoticeAdminDetailView.as_view(),
        name="admin_notice_detail",
    ),
    # Admin FAQ Category (관리자)
    path(
        "admin/faq-categories/",
        views.FAQCategoryAdminListCreateView.as_view(),
        name="admin_faq_category_list_create",
    ),
    path(
        "admin/faq-categories/<int:pk>/",
        views.FAQCategoryAdminDetailView.as_view(),
        name="admin_faq_category_detail",
    ),
    # Admin FAQ (관리자)
    path(
        "admin/faqs/",
        views.FAQAdminListCreateView.as_view(),
        name="admin_faq_list_create",
    ),
    path(
        "admin/faqs/<int:pk>/",
        views.FAQAdminDetailView.as_view(),
        name="admin_faq_detail",
    ),
    # Admin Terms / Policies (관리자)
    path(
        "admin/terms/",
        views.TermsPolicyAdminListCreateView.as_view(),
        name="admin_terms_list_create",
    ),
    path(
        "admin/terms/<int:pk>/",
        views.TermsPolicyAdminDetailView.as_view(),
        name="admin_terms_detail",
    ),
    # Terms / Policies (약관/정책)
    path(
        "terms/current/",
        views.TermsCurrentListView.as_view(),
        name="terms_current_list",
    ),
    path(
        "terms/<str:type>/latest/",
        views.TermsTypeLatestView.as_view(),
        name="terms_type_latest",
    ),
]
