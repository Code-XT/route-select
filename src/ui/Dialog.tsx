import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Nameplate } from './Nameplate';
import styles from './Dialog.module.css';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  nameplate?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Dialog({ open, onClose, title, nameplate, children, footer, wide }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current;
    if (!node) return;
    const focusables = () =>
      Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
    const first = focusables()[0];
    (first ?? node).focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const list = focusables();
        if (list.length === 0) {
          e.preventDefault();
          node.focus();
          return;
        }
        const firstEl = list[0];
        const lastEl = list[list.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    node.addEventListener('keydown', onKeyDown);
    return () => {
      node.removeEventListener('keydown', onKeyDown);
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={styles.dim}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
      <div className={`${styles.panel} ${wide ? styles.wide : ''}`}>
        {nameplate != null && <Nameplate>{nameplate}</Nameplate>}
        <div
          ref={ref}
          className={styles.dialog}
          role="dialog"
          aria-modal="true"
          aria-label={typeof title === 'string' ? title : typeof nameplate === 'string' ? nameplate : 'Dialog'}
          tabIndex={-1}
        >
          <button
            type="button"
            className={styles.close}
            aria-label="Close dialog"
            onClick={() => onCloseRef.current()}
          >
            <span aria-hidden="true">×</span>
          </button>
          <div className={styles.scroll}>
            {title != null && <h3 className={styles.title}>{title}</h3>}
            <div className={styles.content}>{children}</div>
            {footer != null && <div className={styles.foot}>{footer}</div>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
