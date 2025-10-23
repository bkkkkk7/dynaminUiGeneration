# Claude 기반 동적 UI 생성 시스템

사용자의 자연어 의도를 파악하여 텍스트 응답 대신 인터랙티브 UI를 동적으로 생성하고, 사용자 액션에 대한 AI 피드백을 제공하는 대화형 시스템입니다.

## 🎯 주요 기능

- **의도 파악**: 사용자의 자연어 입력에서 반품/취소/환불 의도를 자동으로 감지
- **동적 UI 생성**: Claude Tool Use를 활용한 실시간 UI 생성
- **인터랙티브 피드백**: 사용자 버튼 클릭에 대한 맞춤형 AI 응답
- **상태 관리**: 각 항목별 처리 상태 추적 (대기/처리중/승인/취소)
- **동시성 제어**: 요청 큐를 통한 안정적인 API 호출 관리

## 🏗️ 기술 스택

- **Frontend**: React 18 + TypeScript
- **Build Tool**: Vite
- **AI**: Claude API (Sonnet 4)
- **Styling**: CSS (커스텀)
- **Toast Notifications**: react-hot-toast

## 📦 설치 및 실행

### 1. 의존성 설치

```bash
npm install
```

### 2. 환경 변수 설정

`.env` 파일을 생성하고 Claude API Key를 추가하세요:

```bash
VITE_ANTHROPIC_API_KEY=your_api_key_here
```

### 3. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 `http://localhost:5173`으로 접속하세요.

### 4. 프로덕션 빌드

```bash
npm run build
```

빌드된 파일은 `dist/` 디렉토리에 생성됩니다.

## 📁 프로젝트 구조

```
src/
├── components/          # React 컴포넌트
│   ├── Chat.tsx        # 메인 채팅 컴포넌트
│   ├── ChatInput.tsx   # 입력 필드
│   ├── MessageList.tsx # 메시지 목록
│   ├── MessageItem.tsx # 개별 메시지
│   ├── UIPanel.tsx     # 동적 UI 패널
│   ├── UIItem.tsx      # UI 항목
│   └── ErrorBoundary.tsx # 에러 경계
├── services/           # API 및 비즈니스 로직
│   ├── claudeClient.ts # Claude API 클라이언트
│   └── skills.ts       # Tool 정의 (반품/취소/환불)
├── types/              # TypeScript 타입 정의
│   └── index.ts
├── utils/              # 유틸리티 함수
│   ├── requestQueue.ts # 요청 큐 (동시성 제어)
│   ├── systemPrompt.ts # 시스템 프롬프트 생성
│   └── uiHelpers.ts    # UI 헬퍼 함수
├── App.tsx             # 앱 진입점
├── main.tsx            # React 렌더링
└── index.css           # 전역 스타일
```

## 🎮 사용 방법

### 1. 반품 시나리오

**사용자**: "사이즈가 안 맞아서 반품하고 싶어요"

→ Claude가 반품 의도를 감지하고 UI 생성
→ 사용자가 항목별로 [승인] 또는 [취소] 선택
→ Claude가 선택에 따라 맞춤형 피드백 제공

### 2. 주문 취소 시나리오

**사용자**: "잘못 주문했어요, 취소할 수 있나요?"

→ Claude가 취소 의도를 감지하고 UI 생성
→ 취소 가능한 주문 목록 표시
→ 사용자 선택 후 처리 안내

### 3. 환불 시나리오

**사용자**: "환불받고 싶어요"

→ Claude가 환불 의도를 감지하고 UI 생성
→ 환불 가능한 항목 표시
→ 환불 절차 안내

## 🔧 핵심 구현 사항

### Tool Use 시스템

3가지 Tool이 정의되어 있습니다:

1. **show_return_ui**: 반품 UI 생성
2. **show_cancellation_ui**: 주문 취소 UI 생성
3. **show_refund_ui**: 환불 UI 생성

각 Tool은 다음 정보를 포함합니다:
- 의도 감지 패턴 (자연어 표현)
- 입력 스키마 (항목 목록)
- 출력 형식

### 메시지 플로우

1. **사용자 입력** → Claude 의도 파악
2. **Tool Use 응답** → React에서 UI 렌더링
3. **Tool Result 전송** → UI 표시 확인
4. **사용자 액션** → 자연어로 Claude에게 전달
5. **Claude 피드백** → 화면에 표시
6. **UI 종료** → 모든 항목 처리 완료 시

### 상태 관리

- `pending`: 대기 중 (버튼 활성화)
- `processing`: 처리 중 (로딩 표시)
- `approved`: 승인됨
- `cancelled`: 취소됨

### 에러 처리

- API 타임아웃: 30초
- 중복 클릭 방지
- 동시 요청 방지 (요청 큐)
- Error Boundary로 앱 크래시 방지
- Toast 알림으로 사용자 피드백

## 🎨 UI/UX 특징

- **그라데이션 테마**: 보라색 계열의 현대적인 디자인
- **애니메이션**: 부드러운 전환 효과
- **반응형**: 모바일/태블릿/데스크톱 지원
- **직관적**: 명확한 버튼과 상태 표시
- **접근성**: 색상 대비와 아이콘 사용

## 🔒 보안 고려사항

- API Key는 환경 변수로 관리 (`.env` 파일은 git에서 제외)
- HTTPS 통신 (Claude API)
- XSS 방지 (React 기본 보호)

## 📝 라이선스

MIT

## 👥 기여

이 프로젝트는 Claude 기반 동적 UI 생성 시스템의 프로토타입입니다.
개선 사항이나 버그 리포트는 이슈로 등록해주세요.

## 📚 참고

- [Claude API Documentation](https://docs.anthropic.com/)
- [Tool Use Guide](https://docs.anthropic.com/claude/docs/tool-use)
- [React Documentation](https://react.dev/)
- [Vite Documentation](https://vitejs.dev/)
