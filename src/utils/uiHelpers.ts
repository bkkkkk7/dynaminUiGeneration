import type { ActiveUI, Message, ToolUseBlock } from '../types';

/**
 * UI를 종료해야 하는지 판단
 */
export const shouldCloseUI = (activeUI: ActiveUI, newMessage: Message): boolean => {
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

/**
 * Tool 이름에서 UI 타입 추출
 */
export const extractUIType = (toolName: string): 'return' | 'cancel' | 'refund' => {
  if (toolName.includes('return')) return 'return';
  if (toolName.includes('cancellation')) return 'cancel';
  if (toolName.includes('refund')) return 'refund';
  return 'return';  // 기본값
};

/**
 * 메시지에서 Tool Use 블록 찾기
 */
export const findToolUse = (message: Message): ToolUseBlock | null => {
  if (typeof message.content === 'string') return null;

  const toolUse = message.content.find(c => c.type === 'tool_use');
  return toolUse && toolUse.type === 'tool_use' ? toolUse : null;
};

/**
 * UI 타입을 한글로 변환
 */
export const getUITypeText = (type: 'return' | 'cancel' | 'refund'): string => {
  switch (type) {
    case 'return':
      return '반품';
    case 'cancel':
      return '주문 취소';
    case 'refund':
      return '환불';
    default:
      return '반품';
  }
};
