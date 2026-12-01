import type { ComponentPropsWithRef, KeyboardEvent } from 'react';
function moveCommandFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  const commands = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('nav [data-ui-role="command"]:not(:disabled)'));
  if (!commands.length) return;
  const active = commands.findIndex(command => command === event.currentTarget.ownerDocument.activeElement);
  const last = commands.length - 1;
  let next = 0;
  if (event.key === 'End') next = last;
  if (event.key === 'ArrowDown') next = (active + 1) % commands.length;
  if (event.key === 'ArrowUp') next = active <= 0 ? last : active - 1;
  event.preventDefault();
  commands[next]?.focus();
}

/** A command group owns arrow-key traversal rather than relying on feature-specific navigation code. */
export function CommandGroup(props:Omit<ComponentPropsWithRef<'div'>,'onKeyDown'>) {return <div {...props} data-ui-owner="CommandGroup" data-ui-role="commandGroup" onKeyDown={moveCommandFocus} />;}
