import { shortcutDestinations } from './ShortcutVisual';
import { ShortcutLink } from '../../ui/InstrumentChoice';
import { TextRouteLink } from '../../ui/primitives';
import { ALEXITHYMIA_SUPPORT_LABEL } from '../../data/productLanguage';
import home from '../../features/home/HomePage.module.css';
import styles from './PreservedShortcutLayout.module.css';

/** The original composition retains a grouped, stationary arrangement, not
 * another material system. The very same device, caption, destination and
 * press lifecycle are used by all presets and the live editor preview. */
export function PreservedShortcutLayout() {
  return (
    <section className={styles.page} aria-labelledby="doorways-title" data-home-composition="grouped">
      <h1 id="doorways-title" className="visually-hidden">Choose a doorway</h1>
      <p className={home.prompt}>
        <span>Collect strategies for all your needs.</span>{' '}
        <span>Start with any door.</span>
      </p>
      <div className={styles.doorGrid}>
        {shortcutDestinations.map(destination => <ShortcutLink key={destination.to} destination={destination} />)}
      </div>
      <p className={home.support}>
        <TextRouteLink to="/alexithymia-support">{ALEXITHYMIA_SUPPORT_LABEL}</TextRouteLink>
      </p>
    </section>
  );
}
