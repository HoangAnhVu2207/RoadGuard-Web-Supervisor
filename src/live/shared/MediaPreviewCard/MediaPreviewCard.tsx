import {useState, type ReactNode} from 'react';
import './MediaPreviewCard.scss';

export function MediaPreviewCard({
  imageSrc,
  fallbackSrc = '/media/survey-surface.webp',
  imageAlt,
  topLeft,
  topRight,
  bottomLeft,
  title,
  subtitle,
  meta,
  actions,
  href,
  testId,
}: {
  imageSrc?: string;
  fallbackSrc?: string;
  imageAlt: string;
  topLeft?: ReactNode;
  topRight?: ReactNode;
  bottomLeft?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  href?: string;
  testId?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const activeSrc = !failed && imageSrc ? imageSrc : fallbackSrc;
  const isRealMedia = Boolean(!failed && imageSrc);

  const mediaBlock = <div className={'rgMediaThumb' + (loaded ? ' isLoaded' : '') + (isRealMedia ? ' isReal' : ' isFallback')}>
    <img
      src={activeSrc}
      alt={imageAlt}
      loading="lazy"
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (!failed && imageSrc) setFailed(true);
        setLoaded(true);
      }}
    />
    <div className="rgMediaScrim" aria-hidden="true"/>
    {(topLeft || topRight) && <div className="rgMediaTopOverlay">
      <div>{topLeft}</div>
      <div>{topRight}</div>
    </div>}
    {bottomLeft && <div className="rgMediaBottomOverlay">{bottomLeft}</div>}
  </div>;

  return <article className="rgMediaCard" data-testid={testId}>
    {href ? <a href={href} className="rgMediaThumbLink" tabIndex={-1} aria-hidden="true">{mediaBlock}</a> : mediaBlock}
    <div className="rgMediaBody">
      <div className="rgMediaHead">
        <h3 className="rgMediaTitle">{title}</h3>
        {subtitle && <p className="rgMediaSubtitle">{subtitle}</p>}
      </div>
      {meta && <div className="rgMediaMeta">{meta}</div>}
      {actions && <div className="rgMediaActions">{actions}</div>}
    </div>
  </article>;
}
