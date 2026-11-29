import { useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router';
import { ShortcutVisual, shortcutDestinations, type ShortcutDestination } from '../../components/materials/ShortcutVisual';
import { useShortcutPress } from '../../components/materials/useShortcutPress';
import { PreservedShortcutLayout } from '../../components/materials/PreservedShortcutLayout';
import { ALEXITHYMIA_SUPPORT_LABEL } from '../../data/productLanguage';
import styles from './HomePage.module.css';

function HomeShortcut({ destination }: { destination: ShortcutDestination }) {
  const navigate = useNavigate();
  const press = useShortcutPress<HTMLAnchorElement>();
  return <Link className={styles.shortcut} to={destination.to} data-shortcut-link="" {...press.handlers}
    onClick={event => press.activate(event, () => navigate(destination.to))}>
    <ShortcutVisual destination={destination} />
  </Link>;
}

function subscribeComposition(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme-doorcomposition'] });
  return () => observer.disconnect();
}
function composition() { return document.documentElement.dataset.themeDoorcomposition ?? 'modular'; }

export function HomePage() {
  const mode = useSyncExternalStore(subscribeComposition, composition, () => 'modular');
  if (mode === 'preserved') return <PreservedShortcutLayout />;
  return (
    <section className={styles.page} aria-labelledby="home-shortcuts-title">
      <h1 id="home-shortcuts-title" className="visually-hidden">Choose where to begin</h1>
      <p className={styles.prompt}>
        <span>Collect strategies for all your needs.</span>{' '}
        <span>Start anywhere.</span>
      </p>
      <div className={styles.shortcutGrid}>
        {shortcutDestinations.map(destination => <HomeShortcut key={destination.to} destination={destination} />)}
      </div>
      <p className={styles.support}><Link to="/alexithymia-support">{ALEXITHYMIA_SUPPORT_LABEL}</Link></p>
    </section>
  );
}
