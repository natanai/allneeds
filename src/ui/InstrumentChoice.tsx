import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { DeviceFace, DeviceCaption, ShortcutVisual, type ShortcutDestination } from '../components/materials/ShortcutVisual';
import { useShortcutPress } from '../components/materials/useShortcutPress';
import styles from './primitives.module.css';

/** Same physical face as the home shortcut, with one native activation target.
 * Its label and description remain accessible even if a recipe hides artwork. */
export function InstrumentChoice({ label, description, symbol, tone, onActivate }: {
  label: string; description: string; symbol: ReactNode;
  tone: ShortcutDestination['tone']; onActivate: () => void;
}) {
  const press = useShortcutPress<HTMLButtonElement>();
  return <button type="button" className={styles.deviceChoice}
    data-ui-owner="InstrumentChoice" data-ui-role="instrumentChoice" data-shortcut-link=""
    aria-label={label+' '+description} {...press.handlers}
    onClick={event => { press.activate(event); onActivate(); }}>
    <DeviceFace tone={tone} symbol={symbol} />
    <span className={styles.deviceCopy}><DeviceCaption>{label}</DeviceCaption><small>{description}</small></span>
  </button>;
}

/** The non-navigating Customizer sample uses the very same press lifecycle and instrument face. */
export function ShortcutSample({ destination }: { destination: ShortcutDestination }) {
  const press=useShortcutPress<HTMLButtonElement>();
  return <button type="button" data-ui-owner="ShortcutSample" data-ui-role="instrumentPreview" data-shortcut-link="" {...press.handlers} onClick={event=>press.activate(event)} aria-label={`Preview ${destination.label} shortcut press`} className={styles.shortcutSampleButton}>
    <ShortcutVisual destination={destination}/>
  </button>;
}

/** A grouped destination is a native link, with the same face and press
 * controller as the independent home objects and the editor sample. */
export function ShortcutLink({ destination }: { destination: ShortcutDestination }) {
  const navigate=useNavigate();
  const press=useShortcutPress<HTMLAnchorElement>();
  return <Link to={destination.to} aria-label={destination.label}
    data-ui-owner="ShortcutLink" data-ui-role="instrumentDestination" data-shortcut-link=""
    className={styles.shortcutLink} {...press.handlers}
    onClick={event=>press.activate(event,()=>navigate(destination.to))}>
    <ShortcutVisual destination={destination}/>
  </Link>;
}
