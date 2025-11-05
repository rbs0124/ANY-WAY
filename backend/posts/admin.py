from django.contrib import admin
from .models import TaxiPost # TaxiPost 모델을 가져옴

# Register your models here.

# Django 관리자 사이트에 TaxiPost 모델을 등록함
# 이렇게 해야 /admin 페이지에서 공고 데이터를 확인하고 관리할 수 있음
@admin.register(TaxiPost)
class TaxiPostAdmin(admin.ModelAdmin):
    # 관리자 페이지 목록에 보여줄 필드들을 지정함
    list_display = ('id', 'title', 'author', 'destination', 'boarding_time', 'status', 'current_members', 'max_members')
    # 목록에서 바로 필터링할 때 사용할 필드를 지정함
    list_filter = ('status', 'destination', 'boarding_time')
    # 목록에서 검색할 때 사용할 필드를 지정함
    search_fields = ('title', 'author__username', 'destination')