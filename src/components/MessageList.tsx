import { useEffect, useRef } from 'react';
import type { Message } from '../types';
import MessageItem from './MessageItem';

interface MessageListProps {
  messages: Message[];
}

const MessageList = ({ messages }: MessageListProps) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 새 메시지가 추가되면 자동 스크롤
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="message-list">
      {messages.length === 0 && (
        <div className="welcome-message">
          <h2>안녕하세요!</h2>
          <p>무엇을 도와드릴까요?</p>
        </div>
      )}

      {messages.map((message, index) => (
        <MessageItem key={index} message={message} />
      ))}

      <div ref={messagesEndRef} />
    </div>
  );
};

export default MessageList;
