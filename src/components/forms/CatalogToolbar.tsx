import { SearchField } from '../../ui/primitives';
import styles from './CatalogToolbar.module.css';
import { ShuffleButton } from './ShuffleButton';

type CatalogToolbarProps = {
  searchLabel: string;
  query: string;
  onQueryChange: (query: string) => void;
  onShuffle: () => void;
};

export function CatalogToolbar({
  searchLabel,
  query,
  onQueryChange,
  onShuffle,
}: CatalogToolbarProps) {
  return (
    <div className={styles.toolbar}>
      <SearchField className={styles.searchField} label={searchLabel} value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={searchLabel} />
      <ShuffleButton onClick={onShuffle} />
    </div>
  );
}
