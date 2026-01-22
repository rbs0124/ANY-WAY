// constants/FAQData.ts

export interface FAQItem {
  id: number;
  question: string;
  answer: string;
}

export const FAQ_DATA: FAQItem[] = [
  {
    id: 1,
    question: "결제는 어떻게 하나요?",
    answer: "결제는 어떻게 하나요? 에 대한 답변 내용입니다.",
  },
  {
    id: 2,
    question: "알람을 받지 못했어요", // 제목은 간결하게 수정 (JSX 디자인 반영)
    answer:
      "혹시 중요한 매칭 알림이 오지 않아 불편하셨나요? 앱 하단에 있는 [환경설정] 메뉴로 들어가 보세요. 설정 내 [알람] 탭에서 알림 기능을 켜실 수 있습니다. 해당 설정을 완료하시면 소식을 놓치지 않을 거에요!",
  },
  {
    id: 3,
    question: "카카오페이가 작동하지 않아요.",
    answer: "카카오페이가 작동하지 않아요. 에 대한 답변 내용입니다.",
  },
  {
    id: 4,
    question: "5명 정산은 안 되나요?",
    answer: "5명 정산은 안 되나요? 에 대한 답변 내용입니다.",
  },
  {
    id: 5,
    question: "결제완료 확인이 바로 안 돼요.",
    answer: "결제완료 확인이 바로 안 돼요. 에 대한 답변 내용입니다.",
  },
];
