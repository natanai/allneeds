import { Action, SearchField, Surface, EmptyState } from '../../ui/primitives';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { needs } from '../../data/catalog';
import { OverlayShell } from '../overlays/OverlayShell';
import styles from './NeedCatalogPicker.module.css';

type NeedCatalogPickerProps = {
  labelId: string;
  selectedNeeds: string[];
  onChange: (selectedNeeds: string[]) => void;
  presentation?: 'popover' | 'sheet';
  onOpen?:()=>void;
};

const sortedNeeds = [...needs].sort((left, right) => left.title.localeCompare(right.title));

export function NeedCatalogPicker({ labelId, selectedNeeds, onChange, presentation = 'popover', onOpen }: NeedCatalogPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const generatedId = useId();
  const popoverId = `need-picker-${generatedId}`;

  const visibleNeeds = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return normalized
      ? sortedNeeds.filter((need) => need.title.toLocaleLowerCase().includes(normalized))
      : sortedNeeds;
  }, [query]);

  const selectedTitles = selectedNeeds
    .map((slug) => sortedNeeds.find((need) => need.slug === slug)?.title)
    .filter((title): title is string => Boolean(title));

  useEffect(() => {
    if (!open) return undefined;
    if (presentation === 'popover') searchRef.current?.focus();
    if (presentation === 'sheet') return undefined;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open, presentation]);

  const toggleNeed = (slug: string) => {
    onChange(selectedNeeds.includes(slug)
      ? selectedNeeds.filter((value) => value !== slug)
      : [...selectedNeeds, slug]);
  };

  const choices = <>
    <p className={styles.instructions}>Choose any needs that were relevant. You can select more than one.</p>
    <div className={styles.toolbar}>
      <SearchField
        ref={searchRef}
        label="Search needs"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search needs"
        autoComplete="off"
      />
    </div>
    <div className={styles.options} role="listbox" aria-multiselectable="true">
      {visibleNeeds.map((need) => {
        const selected = selectedNeeds.includes(need.slug);
        return (
          <Action material="command"
            key={need.slug}
            type="button"
            className={styles.option}
            role="option"
            aria-selected={selected}
            onClick={() => toggleNeed(need.slug)}
          >
            <span>{need.title}</span>
            <span className={styles.check} aria-hidden="true">{selected ? '✓' : ''}</span>
          </Action>
        );
      })}
      {!visibleNeeds.length ? <EmptyState>No needs match “{query}”.</EmptyState> : null}
    </div>
    <div className={styles.footer}>
      <Action material="text" onClick={() => onChange([])}>Clear</Action>
      <Action intent="primary" onClick={() => setOpen(false)}>Done</Action>
    </div>
  </>;

  return (
    <div ref={rootRef} className={styles.picker}>
      <Action material="command"
        className={styles.trigger}
        aria-labelledby={labelId}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={() => {if(!open)onOpen?.();setOpen(!open);}}
      >
        <span className={selectedTitles.length ? styles.value : styles.placeholder}>
          {selectedTitles.length ? selectedTitles.join(', ') : 'Choose needs'}
        </span>
        <span className={styles.chevron} aria-hidden="true" />
      </Action>

      {open && presentation === 'popover' ? (
        <Surface material="paper" id={popoverId} className={styles.popover} role="dialog" aria-label="Choose one or more needs">
          {choices}
        </Surface>
      ) : null}
      {presentation === 'sheet' ? <OverlayShell open={open} variant="sheet" title="Needs" onClose={() => setOpen(false)} bodyClassName={styles.sheetBody}>
        <div id={popoverId} className={styles.sheetContent}>{choices}</div>
      </OverlayShell> : null}
    </div>
  );
}
