from django.contrib import admin
from .models import Settlement, SettlementParticipant

#관리자 페이지에 Settlement 모델 등록
admin.site.register(Settlement)

#관리자 페이지에 SettlementParticipant 모델 등록
admin.site.register(SettlementParticipant)