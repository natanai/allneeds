import type { CSSProperties } from 'react';
import { Link } from 'react-router';

import { shortcutDestinations, type ShortcutDestination } from './ShortcutVisual';
import { ALEXITHYMIA_SUPPORT_LABEL } from '../../data/productLanguage';
import styles from './PreservedShortcutLayout.module.css';

export function PreservedShortcutFace({ destination }: { destination: ShortcutDestination }) {
  return <>
    <span className={styles.door} aria-hidden="true" data-shortcut-face="">
      <span className={styles.artwork}><span className={styles.icon}
        style={{ '--door-icon': `url("${destination.icon}")` } as CSSProperties} /></span>
    </span>
    <span className={styles.label} data-shortcut-caption="">{destination.label}</span>
  </>;
}

export function PreservedShortcutSample({ destination }: { destination: ShortcutDestination }) {
  return <button type="button" aria-label={`Preview ${destination.label} shortcut press`}
    className={`${styles.doorLink} ${styles[destination.tone]} ${styles.sample}`}>
    <PreservedShortcutFace destination={destination} />
  </button>;
}

export function PreservedShortcutLayout() {
  return (
    <section className={styles.page} aria-labelledby="doorways-title">
      <h1 id="doorways-title" className="visually-hidden">Choose a doorway</h1>
      <p className={styles.prompt}>
        <span>Collect strategies for all your needs.</span>{' '}
        <span>Start with any door.</span>
      </p>

      <div className={styles.doorGrid}>
        {shortcutDestinations.map((doorway) => (
          <div key={doorway.to} className={`${styles.doorCard} ${styles[doorway.tone]}`}>
            <Link className={styles.doorLink} to={doorway.to}>
              <PreservedShortcutFace destination={doorway} />
            </Link>
            {doorway.tone === 'feelings' ? (
              <Link className={styles.support} to="/alexithymia-support">{ALEXITHYMIA_SUPPORT_LABEL}</Link>
            ) : null}
          </div>
        ))}
      </div>

      <p className={styles.mobileSupport}>
        <Link to="/alexithymia-support">{ALEXITHYMIA_SUPPORT_LABEL}</Link>
      </p>
    </section>
  );
}
