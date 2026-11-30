import { Disclosure, DisclosureTrigger, CommandCopy } from '../../ui/primitives';
import type { ReactNode } from 'react';

import styles from './DisclosureRow.module.css';

type DisclosureRowProps = {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  variant?: 'row' | 'card' | 'section';
  className?: string;
  bodyClassName?: string;
  defaultOpen?: boolean;
};

export function DisclosureRow({
  title,
  description,
  children,
  variant = 'row',
  className = '',
  bodyClassName = '',
  defaultOpen = false,
}: DisclosureRowProps) {
  return (
    <Disclosure stock={variant==='card'?'paper':'plain'} edge={variant==='row'?'start':variant==='section'?'block':'none'} className={`${styles.root} ${styles[variant]} ${className}`.trim()} open={defaultOpen || undefined}>
      <DisclosureTrigger variant="row">
        <CommandCopy purpose="disclosure" title={title} description={description} />
      </DisclosureTrigger>
      <div className={`${styles.body} ${bodyClassName}`.trim()}>{children}</div>
    </Disclosure>
  );
}
