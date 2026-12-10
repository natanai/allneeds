import { Surface } from '../../ui/primitives';
import type { ComponentPropsWithoutRef } from 'react';

/** Shared cardstock face. Arrangement, content, save and provenance remain
 * with the owning feature. Native article semantics and attributes survive. */
export function StrategyCard(props: ComponentPropsWithoutRef<'article'>) {
  return <Surface as="article" {...props} material="cardstock" data-strategy-card="" />;
}

/** The same content title appears on a recommended, saved or shared strategy.
 * Preserve the authored text; typography and cardstock edge belong here. */
export function StrategyCardTitle({ as: Tag = 'h3', ...props }: ComponentPropsWithoutRef<'h3'> & { as?: 'h3'|'span' }) {
  return <Tag {...props} data-ui-owner="StrategyCardTitle" data-ui-role="strategyCardTitle" />;
}
