import type { KeyboardEvent } from 'react';

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (message: string) => void;
  disabled?: boolean;
  isLoading?: boolean;
}

const ChatInput = ({ value, onChange, onSend, disabled, isLoading }: ChatInputProps) => {
  const handleKeyPress = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !disabled) {
      e.preventDefault();
      onSend(value);
    }
  };

  const handleSend = () => {
    if (!disabled && value.trim()) {
      onSend(value);
    }
  };

  return (
    <div className="chat-input">
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyPress={handleKeyPress}
        placeholder="메시지를 입력하세요..."
        disabled={disabled}
        className="input-field"
      />
      <button onClick={handleSend} disabled={disabled || !value.trim()} className="send-button">
        {isLoading ? '전송 중...' : '전송'}
      </button>
    </div>
  );
};

export default ChatInput;
