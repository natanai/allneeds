import { CloseAction, SectionHeading, WindowCaption, Surface } from '../../ui/primitives';
import { ModalBackdrop } from '../../ui/ModalBackdrop';
import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useDialogFocus } from '../../app/useDialogFocus';
import { shouldDismissSheet } from './sheetGesture';
import styles from './OverlayShell.module.css';

type OverlayShellProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  headerAction?: ReactNode;
  toolbar?: ReactNode;
  variant?: 'dialog' | 'alert' | 'sheet' | 'fullscreen';
  titleId?: string;
  id?: string;
  wide?: boolean;
  fillHeight?: boolean;
  closeLabel?: string;
  closeInitialFocus?: boolean;
  bodyClassName?: string;
  dialogRole?: 'dialog' | 'alertdialog';
};

export function OverlayShell({
  open,
  title,
  onClose,
  children,
  headerAction,
  footer,
  toolbar,
  variant = 'dialog',
  titleId,
  id,
  wide = false,
  fillHeight = false,
  closeLabel = `Close ${title}`,
  closeInitialFocus = false,
  bodyClassName = '',
  dialogRole = 'dialog',
}: OverlayShellProps) {
  const generatedId = useId();
  const headingId = titleId ?? `overlay-title-${generatedId}`;
  const dialogRef = useDialogFocus<HTMLElement>({ open, onClose });
  const drag = useRef<{ pointer: number; x: number; y: number; lastY: number; time: number; velocity: number } | null>(null);
  const resetDrag = () => {
    drag.current = null;
    dialogRef.current?.style.removeProperty('--sheet-drag-y');
    dialogRef.current?.removeAttribute('data-sheet-dragging');
  };
  if (!open) return null;

  return createPortal(
    <ModalBackdrop variant={variant} onDismiss={onClose}>
      <Surface as="section"
        ref={dialogRef}
        id={id}
        material={variant === 'fullscreen' ? 'journalPaper' : 'paper'}
        data-floating-paper={variant}
        className={`${styles.panel} ${styles[variant]} ${wide ? styles.wide : ''} ${fillHeight ? styles.fillHeight : ''} ${toolbar ? styles.withToolbar : ''}`}
        role={dialogRole}
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
      >
        <div className={styles.chrome} data-sheet-chrome={variant === 'sheet' ? '' : undefined}
          onPointerDown={(event) => {
            if (variant !== 'sheet' || !event.isPrimary || event.button !== 0
              || !window.matchMedia('(max-width: 719px)').matches
              || (event.target as Element).closest('button, a, input, select, textarea, summary')) return;
            drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, lastY: event.clientY, time: event.timeStamp, velocity: 0 };
            event.currentTarget.setPointerCapture(event.pointerId);
            dialogRef.current?.setAttribute('data-sheet-dragging', 'true');
          }}
          onPointerMove={(event) => {
            const current = drag.current;
            if (!current || current.pointer !== event.pointerId) return;
            current.velocity = (event.clientY - current.lastY) / Math.max(1, event.timeStamp - current.time);
            current.lastY = event.clientY;
            current.time = event.timeStamp;
            dialogRef.current?.style.setProperty('--sheet-drag-y', `${Math.max(0, event.clientY - current.y)}px`);
          }}
          onPointerUp={(event) => {
            const current = drag.current;
            if (!current || current.pointer !== event.pointerId) return;
            const velocity = event.timeStamp - current.time <= 100 ? current.velocity : 0;
            const dismiss = shouldDismissSheet(event.clientY - current.y, event.clientX - current.x, velocity);
            resetDrag();
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
            if (dismiss) onClose();
          }}
          onPointerCancel={resetDrag}
          onLostPointerCapture={resetDrag}
        >
          {variant === 'sheet' ? <div className={styles.handle} aria-hidden="true" /> : null}
          <WindowCaption className={styles.header} variant={variant==='alert'?'alert':'ordinary'}>
            <SectionHeading purpose={variant==='alert'?'alert':'dialog'} id={headingId}>{title}</SectionHeading>
            {headerAction}
            <CloseAction className={styles.close} onClick={onClose} aria-label={closeLabel} {...(closeInitialFocus ? { 'data-dialog-initial-focus': true } : {})} />
          </WindowCaption>
        </div>
        {toolbar ? <div className={styles.toolbar}>{toolbar}</div> : null}
        <div className={`${styles.body} ${bodyClassName}`.trim()} data-overlay-body>{children}</div>
        {footer ? <Surface as="footer" material="printedSection" className={styles.footer}>{footer}</Surface> : null}
      </Surface>
    </ModalBackdrop>,
    document.body,
  );
}
