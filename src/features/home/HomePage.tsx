import { TextRouteLink, PrintedNote } from '../../ui';
import { useNavigate } from 'react-router';
import { ShortcutFace, ShortcutCaption, shortcutDestinations, type ShortcutDestination } from '../../components/materials/ShortcutVisual';
import { useShortcutPress } from '../../components/materials/useShortcutPress';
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
      ariaLabel: `${destination.label} word magnet`, home: { column, part: 'caption', content: <ShortcutCaption destination={destination} /> } },
  ];
}

export function HomePage() {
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
          top: <PrintedNote className={styles.prompt}><span>Collect strategies for all your needs.</span>{' '}<span>Start anywhere.</span></PrintedNote>,
          bottom: <PrintedNote size="caption" className={styles.support}><TextRouteLink to="/alexithymia-support">{ALEXITHYMIA_SUPPORT_LABEL}</TextRouteLink></PrintedNote>,
        }} />
    </section>
  );
}

