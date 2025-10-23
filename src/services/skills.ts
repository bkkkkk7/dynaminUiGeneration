import type { Skill } from '../types';

export const returnSkill: Skill = {
  name: "show_return_ui",
  description: `사용자가 다음과 같은 상황에서 이 도구를 사용합니다:

의도 감지 패턴:
- 제품 불만족: "마음에 안 들어요", "기대와 달라요", "별로예요"
- 반송 의사: "돌려보내고 싶어요", "반품하고 싶어요", "환불 원해요"
- 제품 문제: "불량이에요", "작동 안 해요", "고장났어요"
- 사이즈/스펙 불일치: "사이즈가 안 맞아요", "색상이 달라요", "너무 커요/작아요"

중요: 정확한 키워드가 없어도 반품/교환 의도가 파악되면 이 도구를 사용하세요.`,
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        description: "반품 가능한 주문 항목 목록",
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: "항목 고유 ID" },
            name: { type: "string", description: "제품명" },
            date: { type: "string", description: "주문일 (YYYY-MM-DD)" },
            amount: { type: "string", description: "금액 (선택사항)" },
            reason: { type: "string", description: "사용자가 언급한 반품 사유 (선택사항)" }
          }
        }
      }
    },
    required: ["items"]
  }
};

export const cancellationSkill: Skill = {
  name: "show_cancellation_ui",
  description: `사용자가 다음과 같은 상황에서 이 도구를 사용합니다:

의도 감지 패턴:
- 명시적 취소: "주문 취소하고 싶어요", "취소할 수 있나요"
- 실수 표현: "잘못 주문했어요", "실수로 샀어요"
- 불필요 표현: "필요 없어졌어요", "다시 생각해보니 필요 없어요"
- 배송 전 취소: "아직 안 왔는데 취소할래요"

중요: 정확한 키워드가 없어도 주문 취소 의도가 파악되면 이 도구를 사용하세요.`,
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        description: "취소 가능한 주문 항목 목록",
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: "항목 고유 ID" },
            name: { type: "string", description: "제품명" },
            date: { type: "string", description: "주문일 (YYYY-MM-DD)" },
            amount: { type: "string", description: "금액 (선택사항)" },
            reason: { type: "string", description: "사용자가 언급한 취소 사유 (선택사항)" }
          }
        }
      }
    },
    required: ["items"]
  }
};

export const refundSkill: Skill = {
  name: "show_refund_ui",
  description: `사용자가 다음과 같은 상황에서 이 도구를 사용합니다:

의도 감지 패턴:
- 명시적 환불: "환불받고 싶어요", "돈 돌려주세요"
- 결제 취소: "결제 취소하고 싶어요", "카드 취소"
- 계좌 환불: "계좌로 돌려주세요"

중요: 정확한 키워드가 없어도 환불 의도가 파악되면 이 도구를 사용하세요.`,
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        description: "환불 가능한 주문 항목 목록",
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: "항목 고유 ID" },
            name: { type: "string", description: "제품명" },
            date: { type: "string", description: "주문일 (YYYY-MM-DD)" },
            amount: { type: "string", description: "금액" },
            reason: { type: "string", description: "사용자가 언급한 환불 사유 (선택사항)" }
          }
        }
      }
    },
    required: ["items"]
  }
};

export const allSkills: Skill[] = [returnSkill, cancellationSkill, refundSkill];
