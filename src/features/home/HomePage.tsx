import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ShortcutVisual, shortcutDestinations, type ShortcutDestination } from '../../components/materials/ShortcutVisual';
import { ALEXITHYMIA_SUPPORT_LABEL } from '../../data/productLanguage';
import styles from './HomePage.module.css';

function HomeShortcut({ destination }: { destination: ShortcutDestination }) {
  const navigate = useNavigate();
  const [pressed, setPressed] = useState(false);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { if (pending.current !== undefined) clearTimeout(pending.current); }, []);
  function activate(event: MouseEvent<HTMLAnchorElement>) {
    // Preserve native modified clicks, link context menus and keyboard navigation.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const duration = Number.parseFloat(getComputedStyle(event.currentTarget).getPropertyValue('--shortcut-motion')) || 0;
    if (!duration || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault();
    if (pending.current !== undefined) return;
    setPressed(true);
    pending.current = setTimeout(() => {
      pending.current = undefined;
      setPressed(false);
      navigate(destination.to);
    }, Math.max(0, Math.min(180, duration)));
  }
  return <Link className={styles.shortcut} to={destination.to} data-shortcut-link="" data-pressed={pressed} onClick={activate}>
    <ShortcutVisual destination={destination} />
  </Link>;
}

export function HomePage() {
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
