import type {ReactNode} from 'react';
import {AnimatedCounter} from '@/components/arc/animated-counter/animated-counter';
import './KpiCard.scss';

export type KpiTone = 'default' | 'ok' | 'wait' | 'issue';

export function KpiStrip({children}: {children: ReactNode}) {
  return <div className="rgKpiStrip">{children}</div>;
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
  tone?: KpiTone;
}) {
  const toneClass = tone === 'ok' ? ' isOk' : tone === 'wait' ? ' isWait' : tone === 'issue' ? ' isIssue' : '';
  const renderedValue = typeof value === 'number' && Number.isFinite(value)
    ? <AnimatedCounter value={value}/>
    : value;
  return <div className={'rgKpiCard' + toneClass}>
    <div className="rgKpiMeta">
      <span>{label}</span>
      <strong>{renderedValue}</strong>
      {hint && <small>{hint}</small>}
    </div>
    <span className="rgKpiIcon" aria-hidden="true">{icon}</span>
  </div>;
}
