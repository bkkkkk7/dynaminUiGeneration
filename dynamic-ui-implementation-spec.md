# AI 기반 동적 UI 생성 시스템 - 상세 구현 기획서

## 📋 문서 정보

- **프로젝트명**: Claude 기반 의도 파악 동적 UI 생성 시스템
- **버전**: 3.0 - 완전 구현 명세
- **작성일**: 2025-10-23
- **목적**: 실제 코드 구현을 위한 상세 기술 명세

---

## 🎯 프로젝트 개요

### 핵심 목표

**사용자의 자연어 의도를 파악하여 텍스트 응답 대신 인터랙티브 UI를 동적으로 생성하고, 사용자 액션에 대한 AI 피드백을 제공하는 대화형 시스템**

### 왜 이 방식인가?

```
❌ 기존 방식 (텍스트 기반)
User: "첫 번째 항목을 반품하고 싶어요"
Bot:  "첫 번째 항목을 반품 처리하겠습니다"
      → 사용자가 정확히 명시해야 함
      → 오해의 여지 존재

✅ 새로운 방식 (UI 기반)
User: "사이즈가 안 맞아요"
Claude: [반품 UI 생성]
        - Apple AirPods Pro [승인] [취소]
        - Samsung Galaxy Buds [승인] [취소]
User: [첫 번째 항목 승인 클릭]
Claude: "Apple AirPods Pro의 반품이 승인되었습니다..."
        → 명확한 선택
        → 실수 방지
        → 사용자 경험 향상
```

---

## 🏗️ 시스템 아키텍처

### 전체 플로우

```
사용자 입력 (자연어)
    ↓
Claude 의도 파악
    - 자연어 이해
    - 맥락 분석
    - 감정 분석
    ↓
도구 선택 판단
    - 반품 UI 필요? → show_return_ui
    - 취소 UI 필요? → show_cancellation_ui
    - 환불 UI 필요? → show_refund_ui
    - 일반 대화로 충분? → 텍스트 응답
    ↓
[도구 사용 시]
    ↓
Tool Use 응답
    ↓
React에서 UI 렌더링
    ↓
사용자 버튼 클릭
    ↓
액션을 자연어로 Claude에게 전달
    ↓
Claude 피드백 생성
    ↓
UI 상태 업데이트
    ↓
[모든 항목 처리 완료 또는 새 주제 시작]
    ↓
UI 제거, 일반 대화로 복귀
```

---

## 📊 데이터 모델

### 1. Message 구조

```typescript
interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string | ContentBlock[];
  timestamp?: string;
}

type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock;

interface TextBlock {
  type: 'text';
  text: string;
}

interface ToolUseBlock {
  type: 'tool_use';
  id: string;                    // "toolu_abc123"
  name: string;                  // "show_return_ui"
  input: Record<string, any>;    // 도구별 입력 데이터
}

interface ToolResultBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string;               // JSON.stringify된 결과
}
```

### 2. UI 상태 구조

```typescript
interface ChatState {
  messages: Message[];           // 전체 대화 히스토리
  activeUI: ActiveUI | null;     // 현재 활성화된 UI
  isLoading: boolean;            // Claude 처리 중
}

interface ActiveUI {
  toolUseId: string;             // tool_use의 고유 ID
  type: 'return' | 'cancel' | 'refund';
  items: UIDataItem[];
  isProcessing: boolean;         // 현재 사용자 액션 처리 중
  createdAt: string;             // UI 생성 시각
}

interface UIDataItem {
  id: string;                    // 고유 ID
  name: string;                  // 제품명
  date: string;                  // 주문일
  amount?: string;               // 금액 (환불 시)
  reason?: string;               // 사유
  metadata?: Record<string, any>; // 추가 정보
  actionStatus: ActionStatus;
}

type ActionStatus = 
  | 'pending'      // 대기 중 (버튼 활성화)
  | 'processing'   // 처리 중 (버튼 비활성화, 로딩)
  | 'approved'     // 승인 완료
  | 'cancelled';   // 취소 완료
```

### 3. Skill (Tool) 정의

```typescript
interface Skill {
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

// 예시: 반품 UI 스킬
const returnSkill: Skill = {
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
```

---

## 🔧 핵심 구현 전략

### 1. 사용자 액션 → Claude 전달 방식

#### ✅ 추천 방식: Tool Result + 자연어 메시지 하이브리드

```typescript
// Phase 1: Claude가 UI 생성
const claudeResponse = {
  role: "assistant",
  content: [{
    type: "tool_use",
    id: "toolu_abc123",
    name: "show_return_ui",
    input: {
      items: [
        { id: "item_1", name: "Apple AirPods Pro", date: "2024-10-15" },
        { id: "item_2", name: "Samsung Galaxy Buds", date: "2024-10-14" }
      ]
    }
  }]
};

// Phase 2: UI 표시 완료 알림 (Tool Result)
const toolResultMessage = {
  role: "user",
  content: [{
    type: "tool_result",
    tool_use_id: "toolu_abc123",
    content: JSON.stringify({
      status: "displayed",
      message: "반품 UI가 사용자에게 표시되었습니다. 사용자의 선택을 기다리는 중입니다."
    })
  }]
};

// Phase 3: 사용자 버튼 클릭 → 자연어로 전달
const userActionMessage = {
  role: "user",
  content: "사용자가 'Apple AirPods Pro (주문일: 2024-10-15)' 항목의 [승인] 버튼을 클릭했습니다."
};

// Phase 4: Claude 피드백
const claudeFeedback = {
  role: "assistant",
  content: [{
    type: "text",
    text: "Apple AirPods Pro의 반품이 승인되었습니다. 반송 라벨을 등록하신 이메일로 발송해드렸으며, 택배 기사님이 내일 오전 중 방문 예정입니다. 반송 후 3-5 영업일 내에 환불이 완료됩니다."
  }]
};
```

#### 왜 이 방식인가?

1. **Tool Result**: Tool Use의 완료를 Claude에게 알림 (API 스펙 준수)
2. **자연어 메시지**: 사용자 액션을 명확하고 자연스럽게 전달
3. **Claude의 강점 활용**: 자연어 이해 능력을 최대한 활용

---

### 2. 상태 관리 전략

#### React State 구조

```typescript
const ChatComponent = () => {
  // 전체 대화 상태
  const [chatState, setChatState] = useState<ChatState>({
    messages: [],
    activeUI: null,
    isLoading: false
  });

  // 요청 큐 (동시성 제어)
  const requestQueue = useRef(new ClaudeRequestQueue());
};
```

#### 상태 라이프사이클

```typescript
// 1. 초기 상태
{
  messages: [],
  activeUI: null,
  isLoading: false
}

// 2. 사용자 메시지 입력
{
  messages: [{ role: 'user', content: '사이즈가 안 맞아요' }],
  activeUI: null,
  isLoading: true  // Claude 호출 중
}

// 3. Claude가 tool_use 응답
{
  messages: [
    { role: 'user', content: '사이즈가 안 맞아요' },
    { role: 'assistant', content: [{ type: 'tool_use', ... }] }
  ],
  activeUI: {
    toolUseId: 'toolu_abc123',
    type: 'return',
    items: [
      { id: 'item_1', name: 'Apple AirPods Pro', actionStatus: 'pending' }
    ],
    isProcessing: false
  },
  isLoading: false
}

// 4. 사용자가 버튼 클릭 (낙관적 업데이트)
{
  messages: [...],
  activeUI: {
    ...prev,
    items: [
      { id: 'item_1', name: 'Apple AirPods Pro', actionStatus: 'processing' }
    ],
    isProcessing: true  // 추가 클릭 방지
  },
  isLoading: true
}

// 5. Claude 피드백 완료
{
  messages: [
    ...,
    { role: 'user', content: '사용자가 ... 버튼을 클릭했습니다.' },
    { role: 'assistant', content: 'Apple AirPods Pro의 반품이 승인되었습니다...' }
  ],
  activeUI: {
    ...prev,
    items: [
      { id: 'item_1', name: 'Apple AirPods Pro', actionStatus: 'approved' }
    ],
    isProcessing: false
  },
  isLoading: false
}

// 6. 모든 항목 처리 완료 or 새 주제
{
  messages: [...],
  activeUI: null,  // UI 제거
  isLoading: false
}
```

#### UI 종료 조건

```typescript
const shouldCloseUI = (activeUI: ActiveUI, newMessage: Message): boolean => {
  if (!activeUI) return false;

  // 조건 1: 모든 항목이 처리됨
  const allProcessed = activeUI.items.every(
    item => item.actionStatus === 'approved' || item.actionStatus === 'cancelled'
  );

  // 조건 2: 사용자가 새로운 주제로 대화 시작 (간단한 휴리스틱)
  const userContent = typeof newMessage.content === 'string' 
    ? newMessage.content 
    : newMessage.content.find(c => c.type === 'text')?.text || '';

  const isNewTopic = 
    !userContent.toLowerCase().includes('반품') &&
    !userContent.toLowerCase().includes('취소') &&
    !userContent.toLowerCase().includes('환불') &&
    !activeUI.items.some(item => 
      userContent.includes(item.name) || userContent.includes(item.id)
    );

  // 조건 3: 5분 이상 경과 (타임아웃)
  const isExpired = Date.now() - new Date(activeUI.createdAt).getTime() > 5 * 60 * 1000;

  return allProcessed || isNewTopic || isExpired;
};
```

---

### 3. 시스템 프롬프트 설계

```typescript
const buildSystemPrompt = (activeUI: ActiveUI | null): string => {
  let prompt = `당신은 전문적이고 친절한 고객 서비스 AI 어시스턴트입니다.

## 핵심 역할
사용자의 자연어 요청을 주의 깊게 분석하고, 의도를 파악하여 적절한 도구를 사용하거나 대화로 응답하세요.

## 의도 파악 가이드라인

### 반품 의도 (show_return_ui 사용)
다음과 같은 표현에서 반품 의도를 감지하세요:
- 불만족 표현: "마음에 안 들어요", "기대와 달라요", "별로예요", "실망했어요"
- 반송 의사: "돌려주고 싶어요", "반품하고 싶어요", "보내고 싶어요"
- 제품 문제: "불량이에요", "작동 안 해요", "고장났어요", "이상해요"
- 스펙 불일치: "사이즈가 안 맞아요", "색상이 달라요", "너무 커요/작아요"

### 주문 취소 의도 (show_cancellation_ui 사용)
다음과 같은 표현에서 취소 의도를 감지하세요:
- 명시적 취소: "주문 취소하고 싶어요", "취소할 수 있나요"
- 실수 표현: "잘못 주문했어요", "실수로 샀어요"
- 불필요 표현: "필요 없어졌어요", "다시 생각해보니 필요 없어요"
- 배송 전 취소: "아직 안 왔는데 취소할래요"

### 환불 의도 (show_refund_ui 사용)
다음과 같은 표현에서 환불 의도를 감지하세요:
- 명시적 환불: "환불받고 싶어요", "돈 돌려주세요"
- 결제 취소: "결제 취소하고 싶어요", "카드 취소"
- 계좌 환불: "계좌로 돌려주세요"

**중요**: 정확한 키워드가 없어도 맥락과 의도가 명확하면 도구를 사용하세요.

## 응답 가이드라인
- 도구를 사용하기 전: 간단한 확인 멘트 (1-2문장)
- 도구 사용 후: 사용자에게 UI 안내
- 일반 대화: 친절하고 전문적으로 답변`;

  // 활성 UI가 있는 경우 컨텍스트 추가
  if (activeUI) {
    const itemsStatus = activeUI.items.map(item => {
      let statusEmoji = '';
      let statusText = '';
      
      switch (item.actionStatus) {
        case 'pending':
          statusEmoji = '⏳';
          statusText = '대기 중';
          break;
        case 'processing':
          statusEmoji = '🔄';
          statusText = '처리 중';
          break;
        case 'approved':
          statusEmoji = '✅';
          statusText = '승인됨';
          break;
        case 'cancelled':
          statusEmoji = '❌';
          statusText = '취소됨';
          break;
      }
      
      return `  ${statusEmoji} ${item.name} (${item.date}) - ${statusText}`;
    }).join('\n');

    const uiTypeText = 
      activeUI.type === 'return' ? '반품' :
      activeUI.type === 'cancel' ? '주문 취소' :
      '환불';

    prompt += `

## 현재 상황
사용자에게 **${uiTypeText} UI**가 표시되어 있습니다.

### 현재 항목 상태:
${itemsStatus}

### 사용자 액션 처리 규칙:
1. **버튼 클릭 시**: 해당 액션에 대한 구체적이고 친절한 피드백 제공
   - 승인: 다음 단계 안내 (택배 방문, 환불 처리 기간 등)
   - 취소: 이해를 표하고 다른 도움 필요 여부 확인

2. **피드백 내용**:
   - 액션이 성공적으로 처리되었음을 명확히 전달
   - 구체적인 다음 단계 안내 (시간, 방법, 예상 기간)
   - 추가 질문이나 도움 제안

3. **아직 처리하지 않은 항목이 있다면**:
   - 자연스럽게 다른 항목도 처리할지 물어보기
   - 강요하지 않고 제안하는 톤

4. **모든 항목이 처리되었다면**:
   - 대화를 자연스럽게 마무리
   - 추가 도움이 필요한지 확인

### 예시 피드백:
승인 시: "Apple AirPods Pro의 반품이 승인되었습니다. 반송 라벨을 이메일로 발송해드렸으며, 택배 기사님이 내일 오전 중 방문 예정입니다. 반송 후 3-5 영업일 내에 환불이 완료됩니다. Samsung Galaxy Buds도 함께 반품 처리하시겠어요?"

취소 시: "네, Apple AirPods Pro는 반품하지 않으시는군요. 다른 항목은 어떻게 하시겠어요?"`;
  }

  return prompt;
};
```

---

### 4. Claude API 호출 구조

```typescript
const callClaudeAPI = async (
  messages: Message[],
  activeUI: ActiveUI | null
): Promise<any> => {
  const skills: Skill[] = [
    {
      name: "show_return_ui",
      description: "사용자가 제품 반품/교환을 원할 때 사용...",
      input_schema: { /* ... */ }
    },
    {
      name: "show_cancellation_ui",
      description: "사용자가 주문 취소를 원할 때 사용...",
      input_schema: { /* ... */ }
    },
    {
      name: "show_refund_ui",
      description: "사용자가 환불을 원할 때 사용...",
      input_schema: { /* ... */ }
    }
  ];

  const requestBody = {
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: buildSystemPrompt(activeUI),
    messages: messages,
    tools: skills,
    tool_choice: { type: "auto" }  // Claude가 자율적으로 판단
  };

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(30000)  // 30초 타임아웃
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new Error('요청 시간이 초과되었습니다. 다시 시도해주세요.');
    }
    throw error;
  }
};
```

---

### 5. 메시지 전송 플로우

```typescript
const sendMessage = async (userInput: string) => {
  // 1. 사용자 메시지 추가
  const userMessage: Message = {
    role: 'user',
    content: userInput,
    timestamp: new Date().toISOString()
  };

  setChatState(prev => ({
    ...prev,
    messages: [...prev.messages, userMessage],
    isLoading: true
  }));

  try {
    // 2. UI 종료 체크
    if (chatState.activeUI && shouldCloseUI(chatState.activeUI, userMessage)) {
      setChatState(prev => ({ ...prev, activeUI: null }));
    }

    // 3. Claude 호출
    const response = await callClaudeAPI(
      [...chatState.messages, userMessage],
      chatState.activeUI
    );

    // 4. Tool Use 체크
    const toolUseContent = response.content.find(
      (c: any) => c.type === 'tool_use'
    );

    if (toolUseContent) {
      // Tool Use 처리
      await handleToolUse(response, toolUseContent);
    } else {
      // 일반 텍스트 응답
      const assistantMessage: Message = {
        role: 'assistant',
        content: response.content,
        timestamp: new Date().toISOString()
      };

      setChatState(prev => ({
        ...prev,
        messages: [...prev.messages, assistantMessage],
        isLoading: false
      }));
    }
  } catch (error) {
    console.error('Error sending message:', error);
    
    // 에러 메시지 표시
    const errorMessage: Message = {
      role: 'assistant',
      content: '죄송합니다. 일시적인 오류가 발생했습니다. 다시 시도해주세요.',
      timestamp: new Date().toISOString()
    };

    setChatState(prev => ({
      ...prev,
      messages: [...prev.messages, errorMessage],
      isLoading: false
    }));
  }
};
```

---

### 6. Tool Use 처리

```typescript
const handleToolUse = async (
  response: any,
  toolUseContent: any
) => {
  const toolUseMessage: Message = {
    role: 'assistant',
    content: response.content,
    timestamp: new Date().toISOString()
  };

  // 1. Tool Use 메시지 추가
  setChatState(prev => ({
    ...prev,
    messages: [...prev.messages, toolUseMessage]
  }));

  // 2. UI 활성화
  const uiType = extractUIType(toolUseContent.name);
  const items = toolUseContent.input.items.map((item: any) => ({
    ...item,
    actionStatus: 'pending' as ActionStatus
  }));

  const newActiveUI: ActiveUI = {
    toolUseId: toolUseContent.id,
    type: uiType,
    items: items,
    isProcessing: false,
    createdAt: new Date().toISOString()
  };

  setChatState(prev => ({
    ...prev,
    activeUI: newActiveUI
  }));

  // 3. Tool Result 전송
  const toolResultMessage: Message = {
    role: 'user',
    content: [{
      type: 'tool_result',
      tool_use_id: toolUseContent.id,
      content: JSON.stringify({
        status: 'displayed',
        message: `${uiType === 'return' ? '반품' : uiType === 'cancel' ? '취소' : '환불'} UI가 사용자에게 표시되었습니다.`,
        items_count: items.length
      })
    }],
    timestamp: new Date().toISOString()
  };

  try {
    // Claude에게 Tool Result 전달
    const followUpResponse = await callClaudeAPI(
      [...chatState.messages, toolUseMessage, toolResultMessage],
      newActiveUI
    );

    const followUpMessage: Message = {
      role: 'assistant',
      content: followUpResponse.content,
      timestamp: new Date().toISOString()
    };

    setChatState(prev => ({
      ...prev,
      messages: [...prev.messages, toolResultMessage, followUpMessage],
      isLoading: false
    }));
  } catch (error) {
    console.error('Error in tool result:', error);
    setChatState(prev => ({ ...prev, isLoading: false }));
  }
};

const extractUIType = (toolName: string): 'return' | 'cancel' | 'refund' => {
  if (toolName.includes('return')) return 'return';
  if (toolName.includes('cancellation')) return 'cancel';
  if (toolName.includes('refund')) return 'refund';
  return 'return';  // 기본값
};
```

---

### 7. 사용자 액션 처리

```typescript
const handleUserAction = (
  action: 'approved' | 'cancelled',
  item: UIDataItem
) => {
  if (!chatState.activeUI) return;

  // 중복 클릭 방지
  if (item.actionStatus !== 'pending') {
    toast.warning('이미 처리된 항목입니다.');
    return;
  }

  // 동시 처리 방지
  if (chatState.activeUI.isProcessing) {
    toast.info('이전 요청을 처리하는 중입니다. 잠시만 기다려주세요.');
    return;
  }

  // 요청 큐에 추가 (순차 처리)
  requestQueue.current.add(async () => {
    try {
      // 1. 낙관적 UI 업데이트
      setChatState(prev => ({
        ...prev,
        activeUI: prev.activeUI ? {
          ...prev.activeUI,
          items: prev.activeUI.items.map(i =>
            i.id === item.id
              ? { ...i, actionStatus: 'processing' as ActionStatus }
              : i
          ),
          isProcessing: true
        } : null,
        isLoading: true
      }));

      // 2. 자연어로 액션 설명
      const actionText = action === 'approved' ? '승인' : '취소';
      const userActionMessage: Message = {
        role: 'user',
        content: `사용자가 '${item.name} (주문일: ${item.date})' 항목의 [${actionText}] 버튼을 클릭했습니다.`,
        timestamp: new Date().toISOString()
      };

      // 3. Claude에게 전달
      const response = await callClaudeAPI(
        [...chatState.messages, userActionMessage],
        chatState.activeUI
      );

      const assistantMessage: Message = {
        role: 'assistant',
        content: response.content,
        timestamp: new Date().toISOString()
      };

      // 4. 상태 업데이트
      setChatState(prev => ({
        ...prev,
        messages: [...prev.messages, userActionMessage, assistantMessage],
        activeUI: prev.activeUI ? {
          ...prev.activeUI,
          items: prev.activeUI.items.map(i =>
            i.id === item.id
              ? { ...i, actionStatus: action }
              : i
          ),
          isProcessing: false
        } : null,
        isLoading: false
      }));

      // 5. 성공 피드백
      toast.success(`${item.name} ${actionText} 완료`);

      // 6. UI 종료 체크
      const allProcessed = chatState.activeUI?.items.every(
        i => i.actionStatus === 'approved' || i.actionStatus === 'cancelled'
      );
      
      if (allProcessed) {
        // 3초 후 UI 자동 제거
        setTimeout(() => {
          setChatState(prev => ({ ...prev, activeUI: null }));
        }, 3000);
      }

    } catch (error) {
      console.error('Error processing action:', error);

      // 롤백
      setChatState(prev => ({
        ...prev,
        activeUI: prev.activeUI ? {
          ...prev.activeUI,
          items: prev.activeUI.items.map(i =>
            i.id === item.id
              ? { ...i, actionStatus: 'pending' as ActionStatus }
              : i
          ),
          isProcessing: false
        } : null,
        isLoading: false
      }));

      toast.error('처리 중 오류가 발생했습니다. 다시 시도해주세요.');
    }
  });
};
```

---

### 8. 동시성 제어 (Request Queue)

```typescript
class ClaudeRequestQueue {
  private queue: Array<() => Promise<void>> = [];
  private isProcessing = false;

  /**
   * 요청을 큐에 추가하고 순차적으로 처리
   */
  async add(request: () => Promise<void>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          await request();
          resolve();
        } catch (error) {
          reject(error);
        }
      });

      if (!this.isProcessing) {
        this.process();
      }
    });
  }

  /**
   * 큐의 요청들을 순차적으로 처리
   */
  private async process(): Promise<void> {
    if (this.queue.length === 0) {
      this.isProcessing = false;
      return;
    }

    this.isProcessing = true;

    while (this.queue.length > 0) {
      const request = this.queue.shift();
      if (request) {
        try {
          await request();
        } catch (error) {
          console.error('Request failed:', error);
          // 에러가 발생해도 다음 요청 계속 처리
        }
      }
    }

    this.isProcessing = false;
  }

  /**
   * 큐 초기화
   */
  clear(): void {
    this.queue = [];
    this.isProcessing = false;
  }
}

// 사용 예시
const requestQueue = useRef(new ClaudeRequestQueue());

// 컴포넌트 언마운트 시 정리
useEffect(() => {
  return () => {
    requestQueue.current.clear();
  };
}, []);
```

---

## 🎨 UI 컴포넌트 설계

### 1. 전체 레이아웃

```
┌─────────────────────────────────────┐
│          Chat Header                │
│     "고객 서비스 AI 어시스턴트"      │
├─────────────────────────────────────┤
│                                     │
│        Message List Area            │
│                                     │
│  User: 사이즈가 안 맞아요           │
│                                     │
│  Claude: 반품 처리를 도와드리겠습니다│
│                                     │
│  ┌───────────────────────────────┐ │
│  │     Interactive UI Panel      │ │
│  │  (반품/취소/환불 항목 목록)    │ │
│  └───────────────────────────────┘ │
│                                     │
│  Claude: 반품하실 상품을 선택...    │
│                                     │
├─────────────────────────────────────┤
│  Input Field                        │
│  [메시지를 입력하세요...    ] [전송]│
└─────────────────────────────────────┘
```

### 2. UI Panel 구조

```typescript
interface UIPanelProps {
  data: ActiveUI;
  onAction: (action: 'approved' | 'cancelled', item: UIDataItem) => void;
  disabled?: boolean;
}

const UIPanel: React.FC<UIPanelProps> = ({ data, onAction, disabled }) => {
  return (
    <div className="ui-panel">
      <div className="ui-panel-header">
        <span className="ui-type-badge">
          {data.type === 'return' ? '반품' : 
           data.type === 'cancel' ? '취소' : 
           '환불'}
        </span>
        <span className="ui-items-count">
          {data.items.length}개 항목
        </span>
      </div>

      <div className="ui-items-list">
        {data.items.map(item => (
          <UIItem
            key={item.id}
            item={item}
            onAction={onAction}
            disabled={disabled || data.isProcessing}
          />
        ))}
      </div>
    </div>
  );
};
```

### 3. UI Item 컴포넌트

```typescript
interface UIItemProps {
  item: UIDataItem;
  onAction: (action: 'approved' | 'cancelled', item: UIDataItem) => void;
  disabled?: boolean;
}

const UIItem: React.FC<UIItemProps> = ({ item, onAction, disabled }) => {
  const isProcessing = item.actionStatus === 'processing';
  const isPending = item.actionStatus === 'pending';
  const isCompleted = item.actionStatus === 'approved' || item.actionStatus === 'cancelled';

  return (
    <div className={`ui-item ${item.actionStatus}`}>
      {/* 왼쪽: 제품 정보 */}
      <div className="item-info">
        <h4 className="item-name">{item.name}</h4>
        <div className="item-meta">
          <span>주문일: {item.date}</span>
          {item.amount && <span>금액: {item.amount}</span>}
          {item.reason && <span>사유: {item.reason}</span>}
        </div>
      </div>

      {/* 오른쪽: 액션 버튼 또는 상태 */}
      <div className="item-actions">
        {isPending && (
          <>
            <button
              onClick={() => onAction('approved', item)}
              disabled={disabled}
              className="btn-approve"
            >
              승인
            </button>
            <button
              onClick={() => onAction('cancelled', item)}
              disabled={disabled}
              className="btn-cancel"
            >
              취소
            </button>
          </>
        )}

        {isProcessing && (
          <div className="status-processing">
            <Spinner />
            <span>처리 중...</span>
          </div>
        )}

        {item.actionStatus === 'approved' && (
          <div className="status-badge approved">
            ✓ 승인됨
          </div>
        )}

        {item.actionStatus === 'cancelled' && (
          <div className="status-badge cancelled">
            ✗ 취소됨
          </div>
        )}
      </div>
    </div>
  );
};
```

---

## 🔄 완전한 플로우 예시

### 시나리오: 사용자가 반품을 원하는 경우

```
=== 1단계: 사용자 입력 ===
User: "사이즈가 너무 작아서 반품하고 싶어요"

상태 변화:
- messages: [{ role: 'user', content: '사이즈가...' }]
- activeUI: null
- isLoading: true

=== 2단계: Claude 의도 파악 ===
Claude API 호출:
- system: buildSystemPrompt(null)
- messages: [{ role: 'user', content: '사이즈가...' }]
- tools: [show_return_ui, show_cancellation_ui, show_refund_ui]
- tool_choice: { type: 'auto' }

Claude 응답:
{
  content: [
    {
      type: "text",
      text: "반품 처리를 도와드리겠습니다."
    },
    {
      type: "tool_use",
      id: "toolu_abc123",
      name: "show_return_ui",
      input: {
        items: [
          {
            id: "order_001",
            name: "Nike Air Max 270",
            date: "2024-10-20",
            amount: "159,000원",
            reason: "사이즈 불일치"
          },
          {
            id: "order_002",
            name: "Adidas Ultraboost",
            date: "2024-10-18",
            amount: "189,000원"
          }
        ]
      }
    }
  ]
}

상태 변화:
- messages: [
    { role: 'user', content: '사이즈가...' },
    { role: 'assistant', content: [위의 응답] }
  ]
- activeUI: {
    toolUseId: 'toolu_abc123',
    type: 'return',
    items: [
      { id: 'order_001', name: 'Nike Air Max 270', actionStatus: 'pending' },
      { id: 'order_002', name: 'Adidas Ultraboost', actionStatus: 'pending' }
    ],
    isProcessing: false
  }

=== 3단계: Tool Result 전송 ===
Tool Result 메시지 생성:
{
  role: 'user',
  content: [{
    type: 'tool_result',
    tool_use_id: 'toolu_abc123',
    content: JSON.stringify({
      status: 'displayed',
      message: '반품 UI가 표시되었습니다.',
      items_count: 2
    })
  }]
}

Claude API 호출 (follow-up):
- system: buildSystemPrompt(activeUI)  // 현재 UI 상태 포함
- messages: [..., toolResultMessage]

Claude 응답:
{
  content: [{
    type: "text",
    text: "최근 주문하신 상품 중 반품하실 항목을 선택해주세요. 각 항목별로 승인 또는 취소를 선택하실 수 있습니다."
  }]
}

UI 표시:
┌─────────────────────────────────────────────────┐
│ [반품] 2개 항목                                  │
├─────────────────────────────────────────────────┤
│ Nike Air Max 270                    [승인][취소] │
│ 주문일: 2024-10-20 | 금액: 159,000원            │
│ 사유: 사이즈 불일치                              │
├─────────────────────────────────────────────────┤
│ Adidas Ultraboost                   [승인][취소] │
│ 주문일: 2024-10-18 | 금액: 189,000원            │
└─────────────────────────────────────────────────┘

=== 4단계: 사용자가 첫 번째 항목 승인 클릭 ===
버튼 클릭 이벤트:
onAction('approved', { id: 'order_001', name: 'Nike Air Max 270', ... })

즉시 낙관적 UI 업데이트:
- activeUI.items[0].actionStatus: 'pending' → 'processing'
- activeUI.isProcessing: true

UI 변화:
┌─────────────────────────────────────────────────┐
│ Nike Air Max 270                    🔄 처리 중... │
│ 주문일: 2024-10-20 | 금액: 159,000원            │
├─────────────────────────────────────────────────┤
│ Adidas Ultraboost                   [승인][취소] │
│ 주문일: 2024-10-18 | 금액: 189,000원            │
└─────────────────────────────────────────────────┘

자연어 메시지 생성:
"사용자가 'Nike Air Max 270 (주문일: 2024-10-20)' 항목의 [승인] 버튼을 클릭했습니다."

Claude API 호출:
- system: buildSystemPrompt(activeUI)  // 현재 상태 반영
- messages: [..., userActionMessage]

Claude 응답:
{
  content: [{
    type: "text",
    text: "Nike Air Max 270의 반품이 승인되었습니다. 📦\n\n다음 단계:\n1. 반송 라벨을 이메일로 발송해드렸습니다\n2. 택배 기사님이 내일(10월 24일) 오전 중 방문 예정입니다\n3. 반송 후 3-5 영업일 내에 환불이 완료됩니다\n\nAdidas Ultraboost도 함께 반품 처리하시겠어요?"
  }]
}

최종 상태 업데이트:
- messages: [..., userActionMessage, claudeResponse]
- activeUI.items[0].actionStatus: 'processing' → 'approved'
- activeUI.isProcessing: false

UI 변화:
┌─────────────────────────────────────────────────┐
│ Nike Air Max 270                    ✓ 승인됨     │
│ 주문일: 2024-10-20 | 금액: 159,000원            │
├─────────────────────────────────────────────────┤
│ Adidas Ultraboost                   [승인][취소] │
│ 주문일: 2024-10-18 | 금액: 189,000원            │
└─────────────────────────────────────────────────┘

=== 5단계: 사용자가 두 번째 항목 취소 클릭 ===
버튼 클릭 이벤트:
onAction('cancelled', { id: 'order_002', name: 'Adidas Ultraboost', ... })

(4단계와 유사한 프로세스)

Claude 응답:
"알겠습니다. Adidas Ultraboost는 반품하지 않으시는군요. 👍\n\n모든 항목 처리가 완료되었습니다. 다른 도움이 필요하신가요?"

최종 UI:
┌─────────────────────────────────────────────────┐
│ Nike Air Max 270                    ✓ 승인됨     │
│ 주문일: 2024-10-20 | 금액: 159,000원            │
├─────────────────────────────────────────────────┤
│ Adidas Ultraboost                   ✗ 취소됨     │
│ 주문일: 2024-10-18 | 금액: 189,000원            │
└─────────────────────────────────────────────────┘

3초 후 UI 자동 제거:
- activeUI: null

=== 6단계: 일반 대화로 복귀 ===
User: "고마워요!"
Claude: "천만에요! 언제든지 도움이 필요하시면 말씀해주세요. 😊"
```

---

## 🛡️ 에러 처리 전략

### 1. API 레벨 에러

```typescript
const callClaudeAPI = async (...) => {
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      body: JSON.stringify(...),
      signal: AbortSignal.timeout(30000)
    });

    if (!response.ok) {
      // HTTP 에러 처리
      if (response.status === 429) {
        throw new Error('요청이 너무 많습니다. 잠시 후 다시 시도해주세요.');
      } else if (response.status >= 500) {
        throw new Error('서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
      } else {
        throw new Error(`요청 실패: ${response.status}`);
      }
    }

    const data = await response.json();
    
    // API 응답 검증
    if (!data.content || !Array.isArray(data.content)) {
      throw new Error('잘못된 응답 형식입니다.');
    }

    return data;

  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new Error('요청 시간이 초과되었습니다. 다시 시도해주세요.');
    }
    throw error;
  }
};
```

### 2. UI 레벨 에러

```typescript
// Error Boundary 컴포넌트
class ChatErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Chat error:', error, errorInfo);
    // 에러 로깅 서비스에 전송
    logErrorToService(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-container">
          <h2>일시적인 오류가 발생했습니다</h2>
          <p>페이지를 새로고침하거나 잠시 후 다시 시도해주세요.</p>
          <button onClick={() => window.location.reload()}>
            새로고침
          </button>
          <button onClick={() => this.setState({ hasError: false, error: null })}>
            계속하기
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// 사용
<ChatErrorBoundary>
  <ChatComponent />
</ChatErrorBoundary>
```

### 3. 사용자 액션 에러

```typescript
const handleUserAction = async (action, item) => {
  // 검증 1: 항목 상태 체크
  if (item.actionStatus !== 'pending') {
    toast.warning('이미 처리된 항목입니다.');
    return;
  }

  // 검증 2: 동시 처리 체크
  if (chatState.activeUI?.isProcessing) {
    toast.info('이전 요청을 처리하는 중입니다.');
    return;
  }

  // 검증 3: activeUI 존재 체크
  if (!chatState.activeUI) {
    toast.error('UI 상태 오류입니다. 페이지를 새로고침해주세요.');
    return;
  }

  try {
    await processAction(action, item);
  } catch (error) {
    console.error('Action error:', error);
    
    // 사용자 친화적 에러 메시지
    const errorMessage = error instanceof Error 
      ? error.message 
      : '처리 중 오류가 발생했습니다.';
    
    toast.error(errorMessage);
    
    // 에러 로깅
    logError('user_action_failed', {
      action,
      itemId: item.id,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};
```

### 4. 네트워크 에러

```typescript
// 재시도 로직
const fetchWithRetry = async (
  url: string,
  options: RequestInit,
  retries = 3
): Promise<Response> => {
  for (let i = 0; i < retries; i++) {
    try {
      return await fetch(url, options);
    } catch (error) {
      if (i === retries - 1) throw error;
      
      // 지수 백오프
      await new Promise(resolve => 
        setTimeout(resolve, Math.pow(2, i) * 1000)
      );
    }
  }
  throw new Error('Max retries exceeded');
};
```

### 5. 타임아웃 처리

```typescript
const callClaudeWithTimeout = async (
  messages: Message[],
  activeUI: ActiveUI | null,
  timeoutMs = 30000
): Promise<any> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await callClaudeAPI(messages, activeUI, {
      signal: controller.signal
    });
    return response;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('요청 시간이 초과되었습니다. 다시 시도해주세요.');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
};
```

---

## 📈 확장 가능성

### 1. 새로운 스킬 추가

```typescript
// 배송 조회 스킬 추가 예시
const trackingSkill: Skill = {
  name: "show_tracking_ui",
  description: `사용자가 배송 현황을 조회하고 싶을 때 사용합니다.
  
  의도 감지 패턴:
  - "배송 어디까지 왔나요?", "언제 도착하나요?"
  - "주문한 게 어디에 있어요?", "추적하고 싶어요"`,
  input_schema: {
    type: "object",
    properties: {
      orders: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            status: { type: "string" },
            tracking_number: { type: "string" },
            estimated_delivery: { type: "string" }
          }
        }
      }
    }
  }
};

// skills 배열에 추가만 하면 됨
const skills = [
  returnSkill,
  cancellationSkill,
  refundSkill,
  trackingSkill  // ← 새 스킬 추가
];
```

### 2. 멀티 스킬 체인

```typescript
// 사용자: "불량품이라 반품하고 환불 받고 싶어요"
// → Claude가 두 개의 tool_use를 순차적으로 호출 가능

const handleMultipleToolUse = async (response: any) => {
  const toolUses = response.content.filter(
    (c: any) => c.type === 'tool_use'
  );

  for (const toolUse of toolUses) {
    await handleToolUse(response, toolUse);
    // 각 스킬을 순차적으로 처리
  }
};
```

### 3. 조건부 UI 표시

```typescript
// 배송 상태에 따라 다른 UI 표시
const determineUIType = (orderStatus: string) => {
  if (orderStatus === 'preparing' || orderStatus === 'confirmed') {
    return 'cancellation';  // 취소 UI
  } else if (orderStatus === 'delivered') {
    return 'return';  // 반품 UI
  } else {
    return null;  // UI 없음, 일반 안내
  }
};
```

### 4. 개인화된 추천

```typescript
// 사용자 히스토리 기반 UI 커스터마이징
const personalizeUI = (user: User, items: UIDataItem[]) => {
  // 사용자가 자주 반품하는 카테고리 우선 표시
  const sortedItems = items.sort((a, b) => {
    const aScore = calculateRelevanceScore(user, a);
    const bScore = calculateRelevanceScore(user, b);
    return bScore - aScore;
  });

  return sortedItems;
};
```

---

## 🧪 테스트 시나리오

### 테스트 케이스 1: 명확한 반품 의도

```
입력: "반품하고 싶어요"
예상: show_return_ui 호출
검증:
- ✓ Tool Use 발생
- ✓ activeUI 생성
- ✓ UI 렌더링
```

### 테스트 케이스 2: 암묵적 반품 의도

```
입력: "이 신발 사이즈가 너무 작네요"
예상: show_return_ui 호출
검증:
- ✓ "반품" 키워드 없어도 의도 파악
- ✓ 사유에 "사이즈" 반영
```

### 테스트 케이스 3: 복합 의도

```
입력: "아직 배송 안 됐는데 취소하고 환불받을 수 있나요?"
예상: show_cancellation_ui 호출 (우선순위)
검증:
- ✓ 취소 UI 표시
- ✓ 피드백에 환불 안내 포함
```

### 테스트 케이스 4: 일반 문의

```
입력: "배송 기간이 얼마나 걸리나요?"
예상: 일반 텍스트 응답
검증:
- ✓ Tool Use 미발생
- ✓ activeUI null 유지
```

### 테스트 케이스 5: 멀티턴 상호작용

```
1. "반품하고 싶어요" → UI 생성
2. [첫 번째 항목 승인] → 피드백 + UI 유지
3. [두 번째 항목 취소] → 피드백 + UI 유지
4. "고마워요" → UI 제거
```

### 테스트 케이스 6: 에러 시나리오

```
1. API 타임아웃
   - 에러 메시지 표시
   - UI 상태 롤백
   
2. 중복 클릭
   - Toast 알림
   - 추가 요청 방지
   
3. 네트워크 끊김
   - 재시도 로직 작동
   - 사용자 알림
```

---

## 📊 성공 지표

### 정량적 지표

| 지표 | 목표 | 측정 방법 |
|------|------|----------|
| 의도 파악 정확도 | 90% 이상 | (올바른 도구 선택 수 / 전체 요청 수) × 100 |
| 도구 선택 정확도 | 95% 이상 | (적절한 도구 사용 수 / 전체 도구 사용 수) × 100 |
| 평균 처리 시간 | 3초 이내 | Claude API 응답 시간 측정 |
| 에러 발생률 | 1% 미만 | (에러 발생 수 / 전체 요청 수) × 100 |
| 사용자 만족도 | 4.5/5.0 | 피드백 설문 |

### 정성적 지표

- ✅ 다양한 표현에 대한 유연한 대응
- ✅ 자연스러운 대화 흐름
- ✅ 직관적인 UI 상호작용
- ✅ 명확하고 유용한 피드백

---

## 🚀 구현 단계

### Phase 1: 기본 인프라 (1주)

- [x] React 컴포넌트 구조 설계
- [x] Claude API 통합
- [x] 기본 Tool Use 구현
- [x] 메시지 상태 관리

### Phase 2: 의도 파악 시스템 (1주)

- [ ] 3가지 기본 스킬 정의 (반품/취소/환불)
- [ ] 시스템 프롬프트 최적화
- [ ] Tool Use → UI 렌더링 파이프라인
- [ ] Tool Result 처리

### Phase 3: 사용자 액션 처리 (1주)

- [ ] 버튼 클릭 → Claude 전달 로직
- [ ] 낙관적 UI 업데이트
- [ ] 피드백 생성 및 표시
- [ ] 상태 동기화

### Phase 4: 안정성 강화 (1주)

- [ ] 에러 처리 및 복구
- [ ] 동시성 제어 (Request Queue)
- [ ] 타임아웃 및 재시도
- [ ] 로딩 상태 개선

### Phase 5: UX 개선 (1주)

- [ ] 애니메이션 추가
- [ ] 접근성 개선
- [ ] 반응형 디자인
- [ ] 토스트 알림

### Phase 6: 테스트 및 최적화 (1주)

- [ ] 단위 테스트
- [ ] 통합 테스트
- [ ] 성능 최적화
- [ ] 사용자 테스트

---

## 📁 파일 구조

```
/project
├── src/
│   ├── components/
│   │   ├── Chat/
│   │   │   ├── ChatContainer.tsx         # 메인 컨테이너
│   │   │   ├── MessageList.tsx           # 메시지 목록
│   │   │   ├── Message.tsx               # 개별 메시지
│   │   │   ├── InputField.tsx            # 입력 필드
│   │   │   └── ErrorBoundary.tsx         # 에러 바운더리
│   │   ├── UI/
│   │   │   ├── UIPanel.tsx               # UI 패널
│   │   │   ├── UIItem.tsx                # UI 항목
│   │   │   └── StatusBadge.tsx           # 상태 배지
│   │   └── Common/
│   │       ├── Spinner.tsx
│   │       └── Toast.tsx
│   ├── services/
│   │   ├── claude.ts                     # Claude API 서비스
│   │   ├── queue.ts                      # 요청 큐
│   │   └── logger.ts                     # 로깅 서비스
│   ├── types/
│   │   ├── chat.ts                       # Chat 타입 정의
│   │   ├── ui.ts                         # UI 타입 정의
│   │   └── skill.ts                      # Skill 타입 정의
│   ├── utils/
│   │   ├── promptBuilder.ts              # 프롬프트 빌더
│   │   ├── uiHelper.ts                   # UI 헬퍼
│   │   └── validation.ts                 # 검증 유틸
│   ├── hooks/
│   │   ├── useChat.ts                    # Chat 훅
│   │   ├── useUI.ts                      # UI 훅
│   │   └── useQueue.ts                   # Queue 훅
│   └── config/
│       ├── skills.ts                     # 스킬 정의
│       └── constants.ts                  # 상수
├── docs/
│   ├── 기획서_v1.md                      # 초기 기획서
│   ├── 기획서_v2.md                      # 의도 기반 버전
│   └── 구현명세_v3.md                    # 이 문서
└── tests/
    ├── unit/
    ├── integration/
    └── e2e/
```

---

## 💡 핵심 학습 포인트

### 1. Tool Use의 올바른 이해

```
Tool Use는 함수 호출이 아니라 "의도 신호"
- 도구 = 특정 UI를 보여줄 것을 알리는 신호
- Claude = 언제 어떤 도구를 쓸지 결정하는 뇌
- 프론트엔드 = 실제 UI를 구현하고 렌더링하는 손
```

### 2. 자연어 이해의 힘

```
키워드 매칭 ❌
"반품" 포함 → show_return_ui

의도 파악 ✅
"마음에 안 들어요" → (불만족 감지) → show_return_ui
```

### 3. 상태 관리의 중요성

```
좋은 상태 설계 = 버그 적음 + 유지보수 쉬움
- activeUI: 현재 표시 중인 UI 추적
- actionStatus: 각 항목의 처리 상태 추적
- isProcessing: 동시 클릭 방지
```

### 4. 에러는 기능이다

```
에러 처리 = 사용자 경험의 일부
- 명확한 에러 메시지
- 적절한 복구 방법 제시
- 상태 롤백으로 일관성 유지
```

---

## 🔮 미래 발전 방향

### 단기 (1-3개월)

1. **더 많은 스킬 추가**
   - 배송 조회
   - 문의하기
   - 리뷰 작성

2. **AI 성능 개선**
   - Few-shot 예시 추가
   - 프롬프트 A/B 테스트
   - 사용자 피드백 학습

3. **UX 고도화**
   - 실시간 타이핑 효과
   - 더 풍부한 애니메이션
   - 음성 입력 지원

### 중기 (3-6개월)

1. **개인화**
   - 사용자 선호도 학습
   - 맞춤형 UI 제안
   - 빠른 액션 바로가기

2. **멀티모달**
   - 이미지 업로드 (제품 사진)
   - 음성 입력
   - 영수증 OCR

3. **통합**
   - 실제 주문 시스템 연동
   - 결제 게이트웨이 연동
   - CRM 시스템 연동

### 장기 (6개월+)

1. **지능형 어시스턴트**
   - 사전 예방적 제안
   - 문제 자동 감지
   - 멀티턴 복잡한 워크플로우

2. **확장성**
   - 다국어 지원
   - 다양한 산업 적용
   - 화이트라벨 솔루션

---

## 📚 참고 자료

### 공식 문서
- [Anthropic API Documentation](https://docs.anthropic.com)
- [Tool Use Guide](https://docs.anthropic.com/en/docs/build-with-claude/tool-use)
- [Prompt Engineering](https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering)

### 모범 사례
- [Best Practices for Tool Use](https://docs.anthropic.com/en/docs/build-with-claude/tool-use#best-practices)
- [Error Handling Patterns](https://docs.anthropic.com/en/docs/test-and-evaluate/error-handling)

---

## 👥 기여자

- 기획: [팀명]
- 개발: [개발자명]
- 디자인: [디자이너명]
- 검토: [검토자명]

---

## 📝 변경 이력

### v3.0 (2025-10-23)
- ✅ 완전한 구현 명세 작성
- ✅ 상세 플로우 및 코드 예시 추가
- ✅ 에러 처리 전략 정리
- ✅ 테스트 시나리오 작성

### v2.0 (2025-10-23)
- ✅ 의도 기반 시스템으로 전환
- ✅ Tool Use 메커니즘 도입

### v1.0 (2025-10-23)
- ✅ 초기 컨셉 정의

---

**이 문서는 실제 구현을 위한 완전한 기술 명세입니다.**  
**모든 코드 예시는 TypeScript + React 기반이며, 즉시 구현 가능합니다.**

**작성일**: 2025-10-23  
**버전**: 3.0 - 완전 구현 명세  
**라이선스**: MIT
