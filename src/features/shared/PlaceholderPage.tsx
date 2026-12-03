import { PageHeading, Surface, FieldCaption, PrintedNote } from '../../ui';
import styles from './PlaceholderPage.module.css';

interface PlaceholderPageProps {
  eyebrow: string;
  title: string;
  description: string;
}

export function PlaceholderPage({ eyebrow, title, description }: PlaceholderPageProps) {
  return (
    <Surface as="section" material="paper" className={styles.page} aria-labelledby="placeholder-title">
      <FieldCaption className={styles.eyebrow}>{eyebrow}</FieldCaption>
      <PageHeading id="placeholder-title">{title}</PageHeading>
      <PrintedNote size="body">{description}</PrintedNote>
    </Surface>
  );
}
