import type { ComponentPropsWithoutRef } from 'react';

/** Shared cardstock face. Arrangement, content, save and provenance remain
 * with the owning feature. Native article semantics and attributes survive. */
export function StrategyCard(props: ComponentPropsWithoutRef<'article'>) {
  return <article {...props} data-material-role="cardstock" data-strategy-card="" />;
}
