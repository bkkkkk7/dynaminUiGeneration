import type { UIDataItem } from '../types';

interface UIItemProps {
  item: UIDataItem;
  onAction: (action: 'approved' | 'cancelled', item: UIDataItem) => void;
  disabled?: boolean;
}

const UIItem = ({ item, onAction, disabled }: UIItemProps) => {
  const isProcessing = item.actionStatus === 'processing';
  const isPending = item.actionStatus === 'pending';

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
            <div className="spinner"></div>
            <span>처리 중...</span>
          </div>
        )}

        {item.actionStatus === 'approved' && (
          <div className="status-badge approved">✓ 승인됨</div>
        )}

        {item.actionStatus === 'cancelled' && (
          <div className="status-badge cancelled">✗ 취소됨</div>
        )}
      </div>
    </div>
  );
};

export default UIItem;
