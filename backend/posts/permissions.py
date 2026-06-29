# app/permissions.py

from rest_framework import permissions

class IsAuthorOrReadOnly(permissions.BasePermission):
    """
    커스텀 권한:
    - 글쓴이(author)만 수정(PUT/PATCH) 또는 삭제(DELETE)할 수 있도록 허용함
    - 나머지 요청(GET, HEAD, OPTIONS 등 '읽기' 요청)은 누구나 허용함
    """

    def has_object_permission(self, request, view, obj):
        # obj: 현재 조회/수정/삭제하려는 TaxiPost 객체임

        # 1. 읽기 권한 (GET 등)은 항상 True (허용)
        # request.method가 SAFE_METHODS (GET, HEAD, OPTIONS) 중 하나인지 확인
        if request.method in permissions.SAFE_METHODS:
            return True

        # 2. 쓰기/수정/삭제 권한은
        #    게시글의 작성자(obj.author)와 요청을 보낸 유저(request.user)가
        #    일치하는지 확인해서 True/False를 반환함
        return obj.author == request.user