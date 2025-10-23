// Message 구조
export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string | ContentBlock[];
  timestamp?: string;
}

export type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock;

export interface TextBlock {
  type: 'text';
  text: string;
}

export interface ToolUseBlock {
  type: 'tool_use';
  id: string;                    // "toolu_abc123"
  name: string;                  // "show_return_ui"
  input: Record<string, any>;    // 도구별 입력 데이터
}

export interface ToolResultBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string;               // JSON.stringify된 결과
}

// UI 상태 구조
export interface ChatState {
  messages: Message[];           // 전체 대화 히스토리
  activeUI: ActiveUI | null;     // 현재 활성화된 UI
  isLoading: boolean;            // Claude 처리 중
}

export interface ActiveUI {
  toolUseId: string;             // tool_use의 고유 ID
  type: 'return' | 'cancel' | 'refund';
  items: UIDataItem[];
  isProcessing: boolean;         // 현재 사용자 액션 처리 중
  createdAt: string;             // UI 생성 시각
}

export interface UIDataItem {
  id: string;                    // 고유 ID
  name: string;                  // 제품명
  date: string;                  // 주문일
  amount?: string;               // 금액 (환불 시)
  reason?: string;               // 사유
  metadata?: Record<string, any>; // 추가 정보
  actionStatus: ActionStatus;
}

export type ActionStatus =
  | 'pending'      // 대기 중 (버튼 활성화)
  | 'processing'   // 처리 중 (버튼 비활성화, 로딩)
  | 'approved'     // 승인 완료
  | 'cancelled';   // 취소 완료

// Skill (Tool) 정의
export interface Skill {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, {
      type: string;
      description: string;
      items?: any;
    }>;
    required?: string[];
  };
}

// Claude API 응답
export interface ClaudeResponse {
  id: string;
  type: string;
  role: string;
  content: ContentBlock[];
  model: string;
  stop_reason: string | null;
  stop_sequence: string | null;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}
