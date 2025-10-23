import { useState, useRef, useEffect } from 'react';
import toast from 'react-hot-toast';
import type {
  ChatState,
  Message,
  ActiveUI,
  UIDataItem,
  ActionStatus,
  ToolUseBlock,
  ToolResultBlock,
} from '../types';
import { callClaudeAPI } from '../services/claudeClient';
import { ClaudeRequestQueue } from '../utils/requestQueue';
import { shouldCloseUI, extractUIType, findToolUse, getUITypeText } from '../utils/uiHelpers';
import MessageList from './MessageList';
import UIPanel from './UIPanel';
import ChatInput from './ChatInput';

const Chat = () => {
  const [chatState, setChatState] = useState<ChatState>({
    messages: [],
    activeUI: null,
    isLoading: false,
  });

  const [inputValue, setInputValue] = useState('');
  const requestQueue = useRef(new ClaudeRequestQueue());

  // 컴포넌트 언마운트 시 큐 정리
  useEffect(() => {
    return () => {
      requestQueue.current.clear();
    };
  }, []);

  /**
   * Tool Use 처리
   */
  const handleToolUse = async (
    toolUseContent: ToolUseBlock,
    assistantMessage: Message
  ) => {
    // 1. Tool Use 메시지 추가
    setChatState(prev => ({
      ...prev,
      messages: [...prev.messages, assistantMessage],
    }));

    // 2. UI 활성화
    const uiType = extractUIType(toolUseContent.name);
    const items = toolUseContent.input.items.map((item: any) => ({
      ...item,
      actionStatus: 'pending' as ActionStatus,
    }));

    const newActiveUI: ActiveUI = {
      toolUseId: toolUseContent.id,
      type: uiType,
      items: items,
      isProcessing: false,
      createdAt: new Date().toISOString(),
    };

    setChatState(prev => ({
      ...prev,
      activeUI: newActiveUI,
    }));

    // 3. Tool Result 전송
    const toolResultMessage: Message = {
      role: 'user',
      content: [{
        type: 'tool_result',
        tool_use_id: toolUseContent.id,
        content: JSON.stringify({
          status: 'displayed',
          message: `${getUITypeText(uiType)} UI가 사용자에게 표시되었습니다.`,
          items_count: items.length,
        }),
      } as ToolResultBlock],
      timestamp: new Date().toISOString(),
    };

    try {
      // Claude에게 Tool Result 전달
      const followUpResponse = await callClaudeAPI(
        [...chatState.messages, assistantMessage, toolResultMessage],
        newActiveUI
      );

      const followUpMessage: Message = {
        role: 'assistant',
        content: followUpResponse.content,
        timestamp: new Date().toISOString(),
      };

      setChatState(prev => ({
        ...prev,
        messages: [...prev.messages, toolResultMessage, followUpMessage],
        isLoading: false,
      }));
    } catch (error) {
      console.error('Error in tool result:', error);
      toast.error(error instanceof Error ? error.message : '오류가 발생했습니다.');
      setChatState(prev => ({ ...prev, isLoading: false }));
    }
  };

  /**
   * 메시지 전송
   */
  const sendMessage = async (userInput: string) => {
    if (!userInput.trim()) return;

    // 1. 사용자 메시지 추가
    const userMessage: Message = {
      role: 'user',
      content: userInput,
      timestamp: new Date().toISOString(),
    };

    setChatState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      isLoading: true,
    }));

    setInputValue('');

    try {
      // 2. UI 종료 체크
      let updatedActiveUI = chatState.activeUI;
      if (chatState.activeUI && shouldCloseUI(chatState.activeUI, userMessage)) {
        updatedActiveUI = null;
        setChatState(prev => ({ ...prev, activeUI: null }));
      }

      // 3. Claude 호출
      const response = await callClaudeAPI(
        [...chatState.messages, userMessage],
        updatedActiveUI
      );

      // 4. Tool Use 체크
      const toolUseContent = findToolUse({
        role: 'assistant',
        content: response.content,
      });

      const assistantMessage: Message = {
        role: 'assistant',
        content: response.content,
        timestamp: new Date().toISOString(),
      };

      if (toolUseContent) {
        // Tool Use 처리
        await handleToolUse(toolUseContent, assistantMessage);
      } else {
        // 일반 텍스트 응답
        setChatState(prev => ({
          ...prev,
          messages: [...prev.messages, assistantMessage],
          isLoading: false,
        }));
      }
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error(error instanceof Error ? error.message : '오류가 발생했습니다.');

      setChatState(prev => ({
        ...prev,
        isLoading: false,
      }));
    }
  };

  /**
   * 사용자 액션 처리 (버튼 클릭)
   */
  const handleUserAction = (action: 'approved' | 'cancelled', item: UIDataItem) => {
    if (!chatState.activeUI) return;

    // 중복 클릭 방지
    if (item.actionStatus !== 'pending') {
      toast.error('이미 처리된 항목입니다.');
      return;
    }

    // 동시 처리 방지
    if (chatState.activeUI.isProcessing) {
      toast.error('이전 요청을 처리하는 중입니다. 잠시만 기다려주세요.');
      return;
    }

    // 요청 큐에 추가 (순차 처리)
    requestQueue.current.add(async () => {
      try {
        // 1. 낙관적 UI 업데이트
        setChatState(prev => ({
          ...prev,
          activeUI: prev.activeUI
            ? {
                ...prev.activeUI,
                items: prev.activeUI.items.map(i =>
                  i.id === item.id
                    ? { ...i, actionStatus: 'processing' as ActionStatus }
                    : i
                ),
                isProcessing: true,
              }
            : null,
          isLoading: true,
        }));

        // 2. 자연어로 액션 설명
        const actionText = action === 'approved' ? '승인' : '취소';
        const userActionMessage: Message = {
          role: 'user',
          content: `사용자가 '${item.name} (주문일: ${item.date})' 항목의 [${actionText}] 버튼을 클릭했습니다.`,
          timestamp: new Date().toISOString(),
        };

        // 3. Claude에게 전달
        const response = await callClaudeAPI(
          [...chatState.messages, userActionMessage],
          chatState.activeUI
        );

        const assistantMessage: Message = {
          role: 'assistant',
          content: response.content,
          timestamp: new Date().toISOString(),
        };

        // 4. 상태 업데이트
        setChatState(prev => ({
          ...prev,
          messages: [...prev.messages, userActionMessage, assistantMessage],
          activeUI: prev.activeUI
            ? {
                ...prev.activeUI,
                items: prev.activeUI.items.map(i =>
                  i.id === item.id ? { ...i, actionStatus: action } : i
                ),
                isProcessing: false,
              }
            : null,
          isLoading: false,
        }));

        // 5. 성공 피드백
        toast.success(`${item.name} ${actionText} 완료`);

        // 6. UI 종료 체크
        const allProcessed = chatState.activeUI?.items.every(
          i => i.id === item.id ? true : (i.actionStatus === 'approved' || i.actionStatus === 'cancelled')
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
          activeUI: prev.activeUI
            ? {
                ...prev.activeUI,
                items: prev.activeUI.items.map(i =>
                  i.id === item.id
                    ? { ...i, actionStatus: 'pending' as ActionStatus }
                    : i
                ),
                isProcessing: false,
              }
            : null,
          isLoading: false,
        }));

        toast.error(error instanceof Error ? error.message : '처리 중 오류가 발생했습니다. 다시 시도해주세요.');
      }
    });
  };

  return (
    <div className="chat-container">
      <div className="chat-header">
        <h1>고객 서비스 AI 어시스턴트</h1>
      </div>

      <div className="chat-messages">
        <MessageList messages={chatState.messages} />

        {chatState.activeUI && (
          <UIPanel
            data={chatState.activeUI}
            onAction={handleUserAction}
            disabled={chatState.isLoading}
          />
        )}
      </div>

      <ChatInput
        value={inputValue}
        onChange={setInputValue}
        onSend={sendMessage}
        disabled={chatState.isLoading}
        isLoading={chatState.isLoading}
      />
    </div>
  );
};

export default Chat;
