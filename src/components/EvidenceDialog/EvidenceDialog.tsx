import {useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, RotateCcw, ZoomIn, ZoomOut} from 'lucide-react';
import styles from './EvidenceDialog.module.scss';

type Props = {
  title: string;
  subtitle?: string;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  children: ReactNode;
  onClose: () => void;
};

export function EvidenceDialog({title, subtitle, onPrev, onNext, hasPrev, hasNext, children, onClose}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({x: 0, y: 0});
  const dragging = useRef<{x: number; y: number; px: number; py: number} | null>(null);

  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = dialog.current;
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element?.showModal();
    return () => {
      if (element?.open) element.close();
      const target = triggerRef.current;
      if (target && target.isConnected) {
        target.focus({preventScroll: true});
        requestAnimationFrame(() => { if (target.isConnected && document.activeElement !== target) target.focus({preventScroll: true}); });
      }
    };
  }, []);

  useEffect(() => {
    setZoom(1);
    setPan({x: 0, y: 0});
  }, [title, subtitle]);

  function changeZoom(next: number) {
    const clamped = Math.max(1, Math.min(4, Math.round(next * 4) / 4));
    setZoom(clamped);
    if (clamped === 1) setPan({x: 0, y: 0});
  }

  return (
    <dialog ref={dialog} role="dialog" aria-modal="true" className={styles.dialog} aria-labelledby={headingId}
      onClose={onClose}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft' && hasPrev && onPrev) { event.preventDefault(); onPrev(); }
        else if (event.key === 'ArrowRight' && hasNext && onNext) { event.preventDefault(); onNext(); }
        else if (event.key === '+' || event.key === '=') { event.preventDefault(); changeZoom(zoom + 0.5); }
        else if (event.key === '-') { event.preventDefault(); changeZoom(zoom - 0.5); }
        else if (event.key === '0') { event.preventDefault(); changeZoom(1); }
      }}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h2 id={headingId}>{title}</h2>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        <div className={styles.controls}>
          {(onPrev || onNext) && <div className={styles.group}>
            <button type="button" className="secondary" disabled={!hasPrev} onClick={onPrev} aria-label="Ảnh trước">
              <ArrowLeft size={15} aria-hidden="true"/>Trước
            </button>
            <button type="button" className="secondary" disabled={!hasNext} onClick={onNext} aria-label="Ảnh sau">
              Sau<ArrowRight size={15} aria-hidden="true"/>
            </button>
          </div>}
          <div className={styles.group} aria-label="Thu phóng ảnh">
            <button type="button" className="secondary" disabled={zoom <= 1} onClick={() => changeZoom(zoom - 0.5)} aria-label="Thu nhỏ">
              <ZoomOut size={15} aria-hidden="true"/>
            </button>
            <span className={styles.zoomValue}>{Math.round(zoom * 100)}%</span>
            <button type="button" className="secondary" disabled={zoom >= 4} onClick={() => changeZoom(zoom + 0.5)} aria-label="Phóng to">
              <ZoomIn size={15} aria-hidden="true"/>
            </button>
            {zoom > 1 && <button type="button" className="secondary" onClick={() => changeZoom(1)} aria-label="Đặt lại tỷ lệ">
              <RotateCcw size={14} aria-hidden="true"/>
            </button>}
          </div>
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Đóng ảnh</button>
        </div>
      </header>
      <div className={styles.viewport + (zoom > 1 ? ' ' + styles.pannable : '')}
        onWheel={e => {
          e.preventDefault();
          changeZoom(zoom + (e.deltaY < 0 ? 0.5 : -0.5));
        }}
        onPointerDown={e => {
          if (zoom <= 1) return;
          dragging.current = {x: e.clientX, y: e.clientY, px: pan.x, py: pan.y};
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!dragging.current) return;
          setPan({x: dragging.current.px + (e.clientX - dragging.current.x), y: dragging.current.py + (e.clientY - dragging.current.y)});
        }}
        onPointerUp={() => { dragging.current = null; }}
        onPointerCancel={() => { dragging.current = null; }}>
        <div className={styles.canvas} style={{transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`}}>
          {children}
        </div>
      </div>
    </dialog>
  );
}
