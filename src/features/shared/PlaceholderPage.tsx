import { PageHeading, Surface } from '../../ui';
import styles from './PlaceholderPage.module.css';

interface PlaceholderPageProps {
  eyebrow: string;
  title: string;
  description: string;
}

export function PlaceholderPage({ eyebrow, title, description }: PlaceholderPageProps) {
  return (
    <Surface as="section" material="paper" className={styles.page} aria-labelledby="placeholder-title">
      <p className={styles.eyebrow}>{eyebrow}</p>
      <PageHeading id="placeholder-title">{title}</PageHeading>
      <p>{description}</p>
    </Surface>
  );
}
