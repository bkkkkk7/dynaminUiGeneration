import type { Message, ContentBlock } from '../types';

interface MessageItemProps {
  message: Message;
}

const MessageItem = ({ message }: MessageItemProps) => {
  // Tool Result는 화면에 표시하지 않음 (내부 통신용)
  if (
    typeof message.content !== 'string' &&
    message.content.some(c => c.type === 'tool_result')
  ) {
    return null;
  }

  const renderContent = () => {
    if (typeof message.content === 'string') {
      return <p className="message-text">{message.content}</p>;
    }

    return message.content.map((block: ContentBlock, index: number) => {
      if (block.type === 'text') {
        return (
          <p key={index} className="message-text">
            {block.text}
          </p>
        );
      }

      if (block.type === 'tool_use') {
        // Tool Use는 간단히 표시
        return (
          <div key={index} className="tool-use-indicator">
            <span className="tool-icon">🔧</span>
            <span>UI를 생성하고 있습니다...</span>
          </div>
        );
      }

      return null;
    });
  };

  return (
    <div className={`message-item ${message.role}`}>
      <div className="message-avatar">
        {message.role === 'user' ? '👤' : '🤖'}
      </div>
      <div className="message-content">{renderContent()}</div>
    </div>
  );
};

export default MessageItem;
