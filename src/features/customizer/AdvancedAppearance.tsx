import { useState } from 'react';

import { appearanceChoices, appearanceRanges, controlGroups, isRange, type AppearanceKey, type AppearanceOptions } from './appearanceOptions';
import styles from './CustomizerPanel.module.css';

type Props = {
  options: AppearanceOptions;
  savedNames: string[];
  onChange: (key: AppearanceKey, value: string | number) => void;
  onSave: (name: string) => string;
};

export function AdvancedAppearance({ options, savedNames, onChange, onSave }: Props) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const existing = savedNames.some(saved => saved.toLowerCase() === name.trim().toLowerCase());
  return (
    <details className={styles.advanced}>
      <summary>Advanced</summary>
      {controlGroups.map(([title, keys]) => (
        <details key={title} className={styles.optionGroup}>
          <summary>{title}</summary>
          {keys.map(key => {
            if (isRange(key)) {
              const [label, min, max, unit] = appearanceRanges[key];
              return (
                <label key={key} className={styles.optionRow}>
                  <span>{label} <output>{options[key]}{unit}</output></span>
                  <input type="range" aria-label={label} min={min} max={max} value={options[key]} onChange={event => onChange(key, event.target.valueAsNumber)} />
                </label>
              );
            }
            const [label, choices] = appearanceChoices[key];
            return (
              <label key={key} className={styles.optionRow}>
                <span>{label}</span>
                <select aria-label={label} value={options[key]} onChange={event => onChange(key, event.target.value)}>
                  {Object.entries(choices).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                </select>
              </label>
            );
          })}
        </details>
      ))}
      <form className={styles.savePreset} onSubmit={event => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        const error = onSave(trimmed);
        setMessage(error || `Saved “${trimmed}”.`);
        if (!error) setName('');
      }}>
        <label>Preset name<input type="text" value={name} maxLength={64} onChange={event => { setName(event.target.value); setMessage(''); }} /></label>
        <button type="submit" disabled={!name.trim()}>{existing ? 'Update preset' : 'Save preset'}</button>
        {message && <output role="status">{message}</output>}
      </form>
    </details>
  );
}
