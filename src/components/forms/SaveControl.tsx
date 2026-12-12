import { Action } from '../../ui/primitives';
import { SatchelMark } from '../materials/SatchelMark';
import type { ButtonHTMLAttributes } from 'react';
import styles from './SaveControl.module.css';

type SaveControlProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  compact?: boolean;
  saved?: boolean;
};

export function SaveControl({ compact = false, saved = false, className = '', ...props }: SaveControlProps) {
  return <Action {...props} material="word" data-save-target="bag"
    className={`${styles.control} ${compact ? styles.compact : ''} ${saved ? styles.saved : ''} ${className}`.trim()}
    aria-label={props['aria-label'] ?? (saved ? 'In your bag' : 'Add to bag')}
    aria-pressed={saved || props['aria-pressed']} disabled={saved || props.disabled}>
    <SatchelMark className={styles.bag} />
    {saved ? 'In your bag' : 'Add to bag'}
  </Action>;
}
