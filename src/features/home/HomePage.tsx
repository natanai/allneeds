import { TextRouteLink } from '../../ui';
import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { ShortcutFace, ShortcutCaption, shortcutDestinations, type ShortcutDestination } from '../../components/materials/ShortcutVisual';
import { useShortcutPress } from '../../components/materials/useShortcutPress';
import { PreservedShortcutLayout } from '../../components/materials/PreservedShortcutLayout';
import { MagnetBoard, type MagnetBoardItem } from '../../components/magnets/MagnetBoard';
import { ALEXITHYMIA_SUPPORT_LABEL } from '../../data/productLanguage';
import styles from './HomePage.module.css';

function useHomeObjects(destination: ShortcutDestination, column: number): MagnetBoardItem[] {
  const navigate = useNavigate();
  const press = useShortcutPress<HTMLElement>();
  const interaction = {
    column, pressed: press.handlers['data-pressed'],
    onPointerDown: press.handlers.onPointerDown,
    onPointerUp: press.handlers.onPointerUp,
    onPointerCancel: press.handlers.onPointerCancel,
    onPointerLeave: press.handlers.onPointerLeave,
    onDrag: press.cancel,
    onClick: (event: Parameters<typeof press.activate>[0]) => press.activate(event, () => navigate(destination.to)),
  };
  return [
    { id: `home-device-${destination.tone}`, label: destination.label, to: destination.to,
      ariaLabel: destination.label, home: { ...interaction, part: 'device', content: <ShortcutFace destination={destination} /> } },
    { id: `home-caption-${destination.tone}`, label: destination.label, to: destination.to,
      ariaLabel: `${destination.label} word magnet`, home: { ...interaction, part: 'caption', content: <ShortcutCaption destination={destination} /> } },
  ];
}

function ModularHome() {
  const observations = useHomeObjects(shortcutDestinations[0], 0);
  const feelings = useHomeObjects(shortcutDestinations[1], 1);
  const needs = useHomeObjects(shortcutDestinations[2], 2);
  return (
    <section className={styles.page} data-home-magnetic-panel="" aria-labelledby="home-shortcuts-title">
      <h1 id="home-shortcuts-title" className="visually-hidden">Choose where to begin</h1>
      <MagnetBoard items={[...observations, ...feelings, ...needs]} playMode
        onPlayModeChange={() => {}} storageKey="home-ephemeral" variant="home"
        ariaLabel="Home shortcuts" className={styles.shortcutGrid}
        homePrinting={{
          top: <p className={styles.prompt}><span>Collect strategies for all your needs.</span>{' '}<span>Start anywhere.</span></p>,
          bottom: <p className={styles.support}><TextRouteLink to="/alexithymia-support">{ALEXITHYMIA_SUPPORT_LABEL}</TextRouteLink></p>,
        }} />
    </section>
  );
}

function subscribeComposition(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme-doorcomposition'] });
  return () => observer.disconnect();
}
function composition() { return document.documentElement.dataset.themeDoorcomposition ?? 'modular'; }

export function HomePage() {
  const mode = useSyncExternalStore(subscribeComposition, composition, () => 'modular');
  return mode === 'preserved' ? <PreservedShortcutLayout /> : <ModularHome />;
}
