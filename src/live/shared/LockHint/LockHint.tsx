import {ArrowRight, HelpCircle} from 'lucide-react';
import {Alert} from '@/components/arc/alert/alert';
import {Badge} from '@/components/arc/badge/badge';
import './LockHint.scss';

export function LockHint({
  title,
  reason,
  solution,
  actionHref,
  actionLabel,
  compact = false,
}: {
  title: string;
  reason: string;
  solution: string;
  actionHref?: string;
  actionLabel?: string;
  compact?: boolean;
}) {
  return <Alert
    tone="warning"
    title={title}
    role="note"
    aria-label={title}
    className={'lockHint' + (compact ? ' isCompact' : '')}
  >
    <div className="lockHintBody">
      <div className="lockHintTop">
        <Badge tone="warning" size="sm" outline>Đang khóa</Badge>
      </div>
      <p className="lockHintReason"><b>Lý do:</b> {reason}</p>
      <p className="lockHintSolution"><HelpCircle size={13} aria-hidden="true"/><span><b>Cách giải quyết:</b> {solution}</span></p>
      {actionHref && actionLabel && <a className="lockHintAction" href={actionHref}>
        {actionLabel}<ArrowRight size={14} aria-hidden="true"/>
      </a>}
    </div>
  </Alert>;
}
