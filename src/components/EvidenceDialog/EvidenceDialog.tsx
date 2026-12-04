import {useEffect, useId, useRef, type ReactNode} from 'react';
import styles from './EvidenceDialog.module.scss';

type Props = {
  title: string;
  children: ReactNode;
  onClose: () => void;
};

export function EvidenceDialog({title, children, onClose}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    element?.showModal();
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={headingId} onClose={onClose}>
      <header className={styles.header}>
        <h2 id={headingId}>{title}</h2>
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Đóng ảnh</button>
      </header>
      {children}
    </dialog>
  );
}
