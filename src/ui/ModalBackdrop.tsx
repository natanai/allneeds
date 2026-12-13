import type { ComponentPropsWithRef } from 'react';
import styles from './ModalBackdrop.module.css';
/** All modal surrounds share the same obscuring material and outside-dismiss semantics. */
export function ModalBackdrop({variant='dialog',onDismiss,className,...props}:Omit<ComponentPropsWithRef<'div'>,'onMouseDown'|'role'> & {variant?:'dialog'|'alert'|'sheet'|'docked'|'fullscreen'|'menu';onDismiss:()=>void}) {
  return <div {...props} className={[styles.backdrop,styles[variant+'Backdrop'],className].filter(Boolean).join(' ')} role="presentation" data-ui-owner="ModalBackdrop" data-ui-role="modalSurround" onMouseDown={event=>{if(event.target===event.currentTarget)onDismiss();}} />;
}
