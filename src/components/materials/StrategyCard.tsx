import { Surface } from '../../ui/primitives';
import type { ComponentPropsWithoutRef } from 'react';

/** Shared cardstock face. Arrangement, content, save and provenance remain
 * with the owning feature. Native article semantics and attributes survive. */
export function StrategyCard(props: ComponentPropsWithoutRef<'article'>) {
  return <Surface as="article" {...props} material="cardstock" data-strategy-card="" />;
}
