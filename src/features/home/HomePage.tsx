import type { CSSProperties } from 'react';
import { Link } from 'react-router';

import eye from '../../../public/icons/feature-observation-eye.svg?inline';
import pulse from '../../../public/icons/feature-feelings.svg?inline';
import sprout from '../../../public/icons/feature-needs.svg?inline';
import { ALEXITHYMIA_SUPPORT_LABEL } from '../../data/productLanguage';
import styles from './HomePage.module.css';

const doorways = [
  { to: '/observations', label: 'Observations', tone: 'observations', icon: eye },
  { to: '/feelings', label: 'Feelings', tone: 'feelings', icon: pulse },
  { to: '/needs', label: 'Needs', tone: 'needs', icon: sprout },
] as const;

export function HomePage() {
  return (
    <section className={styles.page} aria-labelledby="doorways-title">
      <h1 id="doorways-title" className="visually-hidden">Choose a doorway</h1>
      <p className={styles.prompt}>
        <span>Collect strategies for all your needs.</span>{' '}
        <span>Start with any door.</span>
      </p>

      <div className={styles.doorGrid}>
        {doorways.map((doorway) => (
          <div key={doorway.to} className={`${styles.doorCard} ${styles[doorway.tone]}`}>
            <Link className={styles.doorLink} to={doorway.to}>
              <span className={styles.door} aria-hidden="true">
                <span className={styles.artwork}>
                  <span
                    className={styles.icon}
                    style={{ '--door-icon': `url("${doorway.icon}")` } as CSSProperties}
                  />
                </span>
              </span>
              <span className={styles.label}>{doorway.label}</span>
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
