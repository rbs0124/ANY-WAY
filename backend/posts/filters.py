# app/filters.py

import django_filters
from .models import Post

class PostFilter(django_filters.FilterSet):
    """
    Post 목록 조회 시 사용할 필터 규칙.
    (API 요청: /api/posts/?destination=수리관&after_time=2026-01-01)
    """

    # 1. 목적지 필터링
    destination = django_filters.CharFilter(
        field_name='destination',
        lookup_expr='icontains',   # '포함' 검색
    ) 

    # 2. 시간대 필터링 (X 시점 이후)
    after_time = django_filters.DateTimeFilter(
        field_name='departure_time', 
        lookup_expr='gte', 
    )

    class Meta:
        model = Post
        fields = ['destination', 'after_time']
