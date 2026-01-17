import django_filters
from .models import Post

class TaxiPostFilter(django_filters.FilterSet):
    """
    Post 목록 조회 시 사용할 필터 규칙.
    (API 요청: /api/posts/?destination=수리관&after_time=2026-01-01)
    """

    # 1. 목적지 필터링 -> '제목(title)'에서 검색하는 걸로 변경
    # (Post 모델에 destination 필드가 없으므로 title을 대신 사용)
    destination = django_filters.CharFilter(
        field_name='title',        # ★ DB의 'title' 컬럼을 뒤짐
        lookup_expr='icontains',   # ★ '포함' 검색 (예: '수리'만 쳐도 '수리관' 나옴)
    ) 

    # 2. 시간대 필터링 -> '출발 시간(departure_time)'으로 변경
    after_time = django_filters.DateTimeFilter(
        field_name='departure_time', # ★ DB의 'departure_time' 컬럼을 뒤짐
        lookup_expr='gte',           # 크거나 같음 (이 시간 이후)
    )

    class Meta:
        model = Post  # ★ 모델 변경
        fields = ['destination', 'after_time']