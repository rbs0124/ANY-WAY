# app/filters.py

import django_filters
from .models import TaxiPost

class TaxiPostFilter(django_filters.FilterSet):
    """
    TaxiPost 목록 조회 시 사용할 필터 규칙을 정의함.
    (views.py의 TaxiPostListView에서 사용됨)
    """

    # 1. 목적지 필터링
    # field_name: TaxiPost 모델의 'destination' 필드를 대상으로 함
    # lookup_expr: 'exact' (정확히 일치하는 값)
    # (API 요청 예: /api/posts/?destination=수리관)
    destination = django_filters.CharFilter(
        field_name='destination', 
        lookup_expr='exact',
    ) 

    # 2. 시간대 필터링 (X 시점 이후)
    # field_name: 'boarding_time' 필드를 대상으로 함
    # lookup_expr: 'gte' (Greater Than or Equal - 크거나 같음)
    # (API 요청 예: /api/posts/?after_time=2025-10-30T10:00:00)
    after_time = django_filters.DateTimeFilter(
        field_name='boarding_time', 
        lookup_expr='gte', 
    )

    class Meta:
        model = TaxiPost # 이 필터셋은 TaxiPost 모델을 기반으로 함
        
        # API 요청 URL에서 쿼리 파라미터로 사용할 필드 이름을 정의함
        # (위에서 정의한 'destination', 'after_time'을 사용함)
        fields = ['destination', 'after_time']