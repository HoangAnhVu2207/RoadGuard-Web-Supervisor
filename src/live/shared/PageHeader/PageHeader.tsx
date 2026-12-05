import type {ReactNode} from 'react';
import './PageHeader.scss';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return <header className="supFeatureTitle rgPageHeader">
    <div className="rgPageHeaderCopy">
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
    {actions && <div className="rgPageHeaderActions">{actions}</div>}
  </header>;
}
