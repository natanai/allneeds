import { CloseAction, SectionHeading, WindowCaption, Surface } from '../../ui/primitives';
import { ModalBackdrop } from '../../ui/ModalBackdrop';
import { useId, useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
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
  const drag = useSheetDrag(dialogRef, onClose, 'sheet', open && variant === 'sheet');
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
          {...(variant === 'sheet' ? drag.header : {})}
        >
          {variant === 'sheet' ? <SheetGrip className={styles.handle} /> : null}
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

export function SheetGrip({ className }: { className?: string }) {
  return <span className={[styles.grip, className].filter(Boolean).join(' ')} aria-hidden="true" />;
}

const translate = (distance: number) => `translateY(${distance}px)`;

/** The grip moves the mounted panel while the page and backdrop stay put. */
export function useSheetDrag(dialog: RefObject<HTMLElement | null>, close: () => void, mode: 'sheet' | 'docked', enabled = true) {
  const start = useRef<{
    pointer: number; x: number; y: number; offset: number;
    lastY: number; time: number; velocity: number;
  } | null>(null);
  const moved = useRef(false);
  const settling = useRef<Animation | null>(null);

  useLayoutEffect(() => () => {
    start.current = null;
    settling.current?.cancel();
    settling.current = null;
  }, [enabled]);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    const panel = dialog.current;
    if (!enabled || !panel || !event.isPrimary || event.button !== 0 || start.current) return;
    const target = event.target as Element;
    if (mode === 'sheet' && (!window.matchMedia('(max-width: 719px)').matches
      || target.closest('button, a, input, select, textarea, summary'))) return;
    // Pick up a returning panel wherever it is, without jumping back to the top.
    let offset = 0;
    const entering = mode === 'docked' && panel.hasAttribute('data-satchel-entrance') &&
      panel.getAnimations().some(animation => 'animationName' in animation && animation.playState === 'running');
    if (settling.current || entering) {
      const top = panel.getBoundingClientRect().top;
      settling.current?.cancel();
      settling.current = null;
      if (entering) panel.setAttribute('data-sheet-entry-interrupted', '');
      panel.style.transform = '';
      offset = Math.max(0, top - panel.getBoundingClientRect().top);
      panel.style.transform = translate(offset);
      if (offset > 0) panel.setAttribute('data-sheet-dragging', 'true');
    }
    start.current = {
      pointer: event.pointerId, x: event.clientX, y: event.clientY, offset,
      lastY: event.clientY, time: event.timeStamp, velocity: 0,
    };
    moved.current = offset > 0;
    const handle = target.closest('button') ?? event.currentTarget;
    try { handle.setPointerCapture(event.pointerId); } catch { /* Safari may have released it already. */ }
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const origin = start.current;
    const panel = dialog.current;
    if (!panel || origin?.pointer !== event.pointerId) return;
    origin.velocity = (event.clientY - origin.lastY) / Math.max(1, event.timeStamp - origin.time);
    origin.lastY = event.clientY;
    origin.time = event.timeStamp;
    const dy = event.clientY - origin.y;
    if (!moved.current && Math.hypot(event.clientX - origin.x, dy) < 5) return;
    if (!moved.current) panel.setAttribute('data-sheet-dragging', 'true');
    moved.current = true;
    const distance = Math.max(0, origin.offset + dy);
    panel.style.transform = distance ? translate(distance) : '';
  }

  function finish(event: PointerEvent<HTMLElement>) {
    const origin = start.current;
    const panel = dialog.current;
    if (!panel || origin?.pointer !== event.pointerId) return;
    start.current = null;
    const dx = Math.abs(event.clientX - origin.x);
    const dy = origin.offset + event.clientY - origin.y;
    const cancelled = event.type !== 'pointerup';
    // A drag can return precisely to its starting point and still generate a click.
    moved.current ||= cancelled || Math.hypot(dx, dy) >= 5;
    const velocity = event.timeStamp - origin.time <= 100 ? origin.velocity : 0;
    const dismiss = !cancelled && (mode === 'docked' ? dy >= 65 && dy > dx * 1.25 : shouldDismissSheet(dy, dx, velocity));
    // A fast swipe can release before the first move event.
    if (dismiss && !panel.hasAttribute('data-sheet-dragging')) panel.setAttribute('data-sheet-dragging', 'true');
    const from = panel.style.transform || translate(0);
    const to = dismiss ? translate(window.innerHeight) : translate(0);
    panel.style.transform = dismiss ? to : '';
    function settled() {
      if (dismiss) close();
      else panel?.removeAttribute('data-sheet-dragging');
    }
    if (from === to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      settled();
      return;
    }
    const animation = panel.animate([{ transform: from }, { transform: to }], {
      duration: dismiss ? 190 : 135, easing: 'cubic-bezier(.2,.7,.3,1)',
    });
    settling.current = animation;
    animation.onfinish = () => {
      if (settling.current !== animation) return;
      settling.current = null;
      settled();
    };
  }

  function onClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0 || !moved.current) close();
  }

  return {
    header: { onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish },
    onClick,
  };
}
