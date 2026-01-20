from django.apps import AppConfig


class PostsConfig(AppConfig):
    # 기본 PK 필드 타입을 BigAutoField로 설정함
    default_auto_field = 'django.db.models.BigAutoField'
    # 이 앱의 이름을 'posts'로 지정함 (settings.py의 INSTALLED_APPS와 일치)
    name = 'posts'