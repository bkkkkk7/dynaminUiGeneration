import type { ActiveUI, UIDataItem } from '../types';
import { getUITypeText } from '../utils/uiHelpers';
import UIItem from './UIItem';

interface UIPanelProps {
  data: ActiveUI;
  onAction: (action: 'approved' | 'cancelled', item: UIDataItem) => void;
  disabled?: boolean;
}

const UIPanel = ({ data, onAction, disabled }: UIPanelProps) => {
  return (
    <div className="ui-panel">
      <div className="ui-panel-header">
        <span className="ui-type-badge">{getUITypeText(data.type)}</span>
        <span className="ui-items-count">{data.items.length}개 항목</span>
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

export default UIPanel;
