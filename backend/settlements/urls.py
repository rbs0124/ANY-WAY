from django.urls import path
from . import views

urlpatterns = [
    # "GET /settlements/" 주소로 요청이 오면
    # SettlementHistoryListView(views.py)가 처리
    path('', views.SettlementHistoryListView.as_view(), name='settlement-history'),
]