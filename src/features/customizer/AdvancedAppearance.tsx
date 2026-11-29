import { useId, useState } from 'react';
import { Action, ActionSample, Field, HexField, IntensitySlider, SelectField, Surface } from '../../ui';

import { appearanceChoices, appearanceColors, appearanceRanges, controlGroups, isColor, isRange, letteringTargets, shortcutTargets, type AppearanceKey, type AppearanceOptions, type RangeKey } from './appearanceOptions';
import { normalizeHex } from './colorDrag';
import { ColorSwatch } from './ColorSwatch';
import { ShortcutVisual, shortcutDestinations, type ShortcutDestination } from '../../components/materials/ShortcutVisual';
import { useShortcutPress } from '../../components/materials/useShortcutPress';
import { PreservedShortcutSample } from '../../components/materials/PreservedShortcutLayout';
import { surfaceColor, type ThemeValues } from './customizerSettings';
import styles from './CustomizerPanel.module.css';

type Props = {
  options: AppearanceOptions;
  values: ThemeValues;
  savedNames: string[];
  onChange: (key: AppearanceKey, value: string | number) => void;
  onSave: (name: string) => string;
};

function rangeText(key: RangeKey, value: number) {
  if (key === 'sheen') return value === 0 ? 'Matte' : `${value < 0 ? 'Brushed' : 'Satin'} ${Math.abs(value)}%`;
  if (key === 'grain') return value === 0 ? 'Smooth' : `${value < 0 ? 'Grid' : 'Grain'} ${Math.abs(value)}%`;
  return `${value}${appearanceRanges[key][3]}`;
}

function TargetPicker<T extends string>({ label, targets, value, onChange }: {
  label: string; targets: readonly T[]; value: T; onChange: (value: T) => void;
}) {
  const name = useId();
  return <fieldset className={styles.targetPicker}>
    <legend>{label}</legend>
    <div>{targets.map(target => <label key={target}>
      <input type="radio" name={name} value={target} checked={value === target} onChange={() => onChange(target)} />
      <span>{target}</span>
    </label>)}</div>
  </fieldset>;
}

function SmallChoicePicker({ label, options, value, onChange }: { label: string; options: Record<string, string>; value: string; onChange: (value: string) => void }) {
  const name = useId();
  return <fieldset className={styles.targetPicker}>
    <legend>{label}</legend>
    <div>{Object.entries(options).map(([key, text]) => <label key={key}>
      <input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)} />
      <span>{text}</span>
    </label>)}</div>
  </fieldset>;
}
function ShortcutSample({ destination }: { destination: ShortcutDestination }) {
  const press = useShortcutPress<HTMLButtonElement>();
  return <button type="button" data-shortcut-link="" {...press.handlers} onClick={event => press.activate(event)}
    aria-label={`Preview ${destination.label} shortcut press`} className={styles.shortcutSampleButton}>
    <ShortcutVisual destination={destination} />
  </button>;
}
type Section = keyof typeof controlGroups;
type TextTarget = keyof typeof letteringTargets;
const sections = Object.keys(controlGroups) as Section[];
const textTargets = Object.keys(letteringTargets) as TextTarget[];

export function AdvancedAppearance({ options, values, savedNames, onChange, onSave }: Props) {
  const [section, setSection] = useState<Section>('Board');
  const [textTarget, setTextTarget] = useState<TextTarget>('Words');
  const [shortcutTarget, setShortcutTarget] = useState<keyof typeof shortcutTargets>('Housing');
  const [artTarget, setArtTarget] = useState<'Feelings' | 'Needs'>('Feelings');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const existing = savedNames.some(saved => saved.toLowerCase() === name.trim().toLowerCase());

  function control(key: AppearanceKey) {
    if (key === 'depth' && options.surfaces !== 'panels') return null;
    if (isRange(key)) {
      const [label, min, max, , step] = appearanceRanges[key];
      const value = rangeText(key, options[key]);
      return <div key={key} className={styles.optionRow}>
        <span>{label} {key === 'relief' && <small className={styles.experimental}>(experimental)</small>}<output>{value}</output></span>
        <div className={styles.rangeControl}>
          <IntensitySlider label={label} valueText={value} min={min} max={max} step={step} value={options[key]}
            displayValue={`${options[key]}${appearanceRanges[key][3]}`} onChange={next => onChange(key, next)} />
          {(key === 'sheen' || key === 'grain') && <small aria-hidden="true">
            <span>{key === 'sheen' ? 'brushed' : 'grid'}</span><span>{key === 'sheen' ? 'matte' : 'smooth'}</span><span>{key === 'sheen' ? 'satin' : 'grain'}</span>
          </small>}
        </div>
      </div>;
    }
    if (isColor(key)) {
      const [label, sources] = appearanceColors[key];
      const hex = surfaceColor(key, options, values);
      const source = options[key];
      return <div key={key} className={styles.optionRow}>
        <label htmlFor={`source-${key}`}>{label}</label>
        <span className={styles.colorSource}>
          <ColorSwatch label={`${label} picker`} value={hex} onChange={value => onChange(key, value)} onCancel={() => onChange(key, source)} />
          <SelectField id={`source-${key}`} aria-label={`${label} source`} value={source.startsWith('#') ? 'custom' : source}
            onChange={event => onChange(key, event.target.value === 'custom' ? hex : event.target.value)}>
            {Object.entries(sources).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            <option value="custom">Custom color</option>
          </SelectField>
          {source.startsWith('#') && <HexField key={source} className={styles.surfaceHex} aria-label={`${label} hex`} maxLength={7} defaultValue={source}
            onBlur={event => {
              const next = normalizeHex(event.target.value);
              if (next) onChange(key, next);
              else event.target.value = source;
            }}
            onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />}
        </span>
      </div>;
    }
    const [label, choices] = appearanceChoices[key];
    if (Object.keys(choices).length < 4) return <SmallChoicePicker key={key} label={label} options={choices} value={options[key]} onChange={value => onChange(key, value)} />;
    return <label key={key} className={styles.optionRow}>
      <span>{label}</span>
      <SelectField aria-label={label} value={options[key]} onChange={event => onChange(key, event.target.value)}>
        {Object.entries(choices).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </SelectField>
    </label>;
  }

  return (
    <details className={styles.advanced}>
      <summary>Advanced</summary>
      <TargetPicker label="Edit appearance" targets={sections} value={section} onChange={setSection} />
      {section === 'Board' && <div className={styles.materialSample} data-enamel-surface="board" role="img" aria-label="Board finish preview"><span aria-hidden="true">needs</span></div>}
      {section === 'Materials' && options.surfaces === 'panels' && <p className={styles.optionRow}>Shared page materials are available in Layout. Home instrument settings remain editable here.</p>}
      {section === 'Materials' && options.surfaces !== 'panels' && <div className={`${styles.materialSample} ${styles.materialOverview}`} data-enamel-surface="board" aria-label="Shared material preview">
        <Surface material="paper">Reading paper <ActionSample aria-hidden="true">details</ActionSample></Surface>
        <Surface material="cardstock">Strategy card</Surface>
        <Surface material="instrument"><Surface material="readout">1 of 7</Surface><Action material="key" aria-label="Preview key">START</Action></Surface>
      </div>}
      {section === 'Doorways' ? <>
        <div className={styles.shortcutSample}>
          {shortcutDestinations.map(destination => options.doorcomposition === 'preserved'
            ? <PreservedShortcutSample key={destination.to} destination={destination} />
            : <ShortcutSample key={destination.to} destination={destination} />)}
        </div>
        <TargetPicker label="Edit shortcut" targets={Object.keys(shortcutTargets) as (keyof typeof shortcutTargets)[]} value={shortcutTarget} onChange={setShortcutTarget} />
        {options.doorcomposition === 'preserved' && <p className={styles.optionRow}>Original layouts preserve their historic geometry and palette relationships. Choose Customizable instruments to apply independent housing, artwork and key settings.</p>}
        {shortcutTargets[shortcutTarget].map(control)}
      </> : section === 'Lettering' ? <>
        <TargetPicker label="Lettering for" targets={textTargets} value={textTarget} onChange={setTextTarget} />
        {letteringTargets[textTarget].map(control)}
      </> : section === 'Magnets' ? <>
        {control('shape')}{control('stock')}{control('saturation')}{control('backing')}
        <TargetPicker label="Artwork for" targets={['Feelings', 'Needs'] as const} value={artTarget} onChange={setArtTarget} />
        {artTarget === 'Feelings' ? <>{control('artwork')}{control('feelingInk')}</> : control('needInk')}
      </> : controlGroups[section].map(control)}
      <form className={styles.savePreset} onSubmit={event => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        const error = onSave(trimmed);
        setMessage(error || `Saved “${trimmed}”.`);
        if (!error) setName('');
      }}>
        <label>Preset name<Field type="text" value={name} maxLength={64} onChange={event => { setName(event.target.value); setMessage(''); }} /></label>
        <Action type="submit" intent="primary" disabled={!name.trim()}>{existing ? 'Update preset' : 'Save preset'}</Action>
        {message && <output role="status">{message}</output>}
      </form>
    </details>
  );
}
