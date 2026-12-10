import { useId, useState } from 'react';
import { assetPath } from '../../data/catalog';
import { Action, Field, IntensitySlider, SelectField, Surface, RadioChoice, Readout, Notice, DisclosureTrigger, Disclosure, MagnetBoardSample, MagnetSpecimen, PrintedNote, FieldCaption } from '../../ui';

import { appearanceChoices, appearanceRanges, controlGroups, isColor, isRange, letteringTargets, shortcutTargets, type AppearanceKey, type AppearanceOptions, type RangeKey } from './appearanceOptions';
import { AppearanceColorField } from './AppearanceColorField';
import { shortcutDestinations } from '../../components/materials/ShortcutVisual';
import { SatchelMark } from '../../components/materials/SatchelMark';
import { StorageCase, StoragePocket } from '../../components/materials/StorageCase';
import { ShortcutSample } from '../../ui/InstrumentChoice';
import { type ThemeValues } from './customizerSettings';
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
    <legend><FieldCaption variant="section">{label}</FieldCaption></legend>
    <div>{targets.map(target => <RadioChoice key={target} label={target} name={name} value={target} checked={value === target} onChange={() => onChange(target)} />)}</div>
  </fieldset>;
}

function SmallChoicePicker({ label, options, value, onChange }: { label: string; options: Record<string, string>; value: string; onChange: (value: string) => void }) {
  const name = useId();
  return <fieldset className={styles.targetPicker}>
    <legend><FieldCaption variant="section">{label}</FieldCaption></legend>
    <div>{Object.entries(options).map(([key, text]) => <RadioChoice key={key} label={text} name={name} value={key} checked={value === key} onChange={() => onChange(key)} />)}</div>
  </fieldset>;
}
type Section = keyof typeof controlGroups;
type TextTarget = keyof typeof letteringTargets;
const sections = Object.keys(controlGroups) as Section[];
const sectionNames: Record<Section, string> = {
  Storage: 'Inventory materials', Board: 'Magnetic boards', Paper: 'Paper and canvas', Materials: 'Shared materials', Doorways: 'Home instruments',
  Magnets: 'Word magnets', Lettering: 'Lettering', Layout: 'Page layout', Windows: 'Windows and controls',
};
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
        <span><FieldCaption>{label}</FieldCaption> {key === 'relief' && <PrintedNote as="small" size="caption">(experimental)</PrintedNote>}<Readout>{value}</Readout></span>
        <div className={styles.rangeControl}>
          <IntensitySlider label={label} valueText={value} min={min} max={max} step={step} value={options[key]}
            displayValue={`${options[key]}${appearanceRanges[key][3]}`} onChange={next => onChange(key, next)} />
          {(key === 'sheen' || key === 'grain') && <PrintedNote as="small" size="caption" aria-hidden="true">
            <span>{key === 'sheen' ? 'brushed' : 'grid'}</span><span>{key === 'sheen' ? 'matte' : 'smooth'}</span><span>{key === 'sheen' ? 'satin' : 'grain'}</span>
          </PrintedNote>}
        </div>
      </div>;
    }
    if (isColor(key)) return <AppearanceColorField key={key} setting={key} options={options} values={values} onChange={onChange} />;
    const [label, choices] = appearanceChoices[key];
    if (Object.keys(choices).length < 4) return <SmallChoicePicker key={key} label={label} options={choices} value={options[key]} onChange={value => onChange(key, value)} />;
    return <label key={key} className={styles.optionRow}>
      <FieldCaption>{label}</FieldCaption>
      <SelectField aria-label={label} value={options[key]} onChange={event => onChange(key, event.target.value)}>
        {Object.entries(choices).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </SelectField>
    </label>;
  }

  return (
    <Disclosure edge="start" className={styles.advanced}>
      <DisclosureTrigger variant="row">Advanced</DisclosureTrigger>
      <label className={styles.optionRow}>
        <FieldCaption>Edit appearance</FieldCaption>
        <SelectField aria-label="Edit appearance" value={section} onChange={event => setSection(event.target.value as Section)}>
          {sections.map(item => <option key={item} value={item}>{sectionNames[item]}</option>)}
        </SelectField>
      </label>
      {section === 'Board' && <MagnetBoardSample label="Board finish preview" description="Enamel and word stock" play className={styles.materialSample}><MagnetSpecimen item={{id:'board-preview',label:'belonging',tone:'selection',kind:'need',needSlug:'belonging'}}/></MagnetBoardSample>}
      {section === 'Materials' && options.surfaces === 'panels' && <PrintedNote size="caption">Shared page materials are available in Layout. Home instrument settings remain editable here.</PrintedNote>}
      {section === 'Storage' && <StorageCase sample header={<SatchelMark count={3} />}>
        <StoragePocket sample need={{ slug: 'connection', title: 'Connection' }} count={3} firstTitle="Call a friend" />
      </StorageCase>}
      {section === 'Paper' && <Surface material="paper" className={styles.specimen}><PrintedNote size="body">Reading paper</PrintedNote></Surface>}
      {section === 'Materials' && <div className={styles.shortcutSample} data-home-mount-preview=""><ShortcutSample destination={shortcutDestinations[1]}/></div>}
      {section === 'Doorways' ? <>
        <div className={styles.shortcutSample} data-home-mount-preview="">
          {shortcutDestinations.map(destination => <ShortcutSample key={destination.to} destination={destination} />)}
        </div>
        <TargetPicker label="Edit shortcut" targets={Object.keys(shortcutTargets) as (keyof typeof shortcutTargets)[]} value={shortcutTarget} onChange={setShortcutTarget} />
        {shortcutTargets[shortcutTarget].map(control)}
      </> : section === 'Lettering' ? <>
        <TargetPicker label="Lettering for" targets={textTargets} value={textTarget} onChange={setTextTarget} />
        {textTarget==='Words'&&<MagnetBoardSample label="Word lettering preview" className={styles.materialSample}><MagnetSpecimen item={{id:'lettering-preview',label:'belonging',tone:'selection',kind:'need',needSlug:'belonging'}}/></MagnetBoardSample>}
        {letteringTargets[textTarget].map(control)}
      </> : section === 'Magnets' ? <>
        <MagnetBoardSample label="Magnet preview" className={styles.materialSample}><MagnetSpecimen item={artTarget==='Needs'?{id:'need-preview',label:'belonging',tone:'selection',kind:'need',needSlug:'belonging'}:{id:'feeling-preview',label:'hopeful',tone:'selection',kind:'feeling',iconUrl:assetPath('icons/feelings/hopeful.svg')}}/><MagnetSpecimen item={{id:'spacing-preview',label:'rest',tone:'quiet'}}/></MagnetBoardSample>
        {control('magnetgap')}{control('shape')}{control('stock')}{control('saturation')}{control('backing')}
        <TargetPicker label="Artwork for" targets={['Feelings', 'Needs'] as const} value={artTarget} onChange={setArtTarget} />
        {artTarget === 'Feelings' ? <>{control('artwork')}{control('feelingInk')}</> : control('needInk')}
        {control('accent')}
      </> : controlGroups[section].map(control)}
      <Surface as="form" material="printedSection" className={styles.savePreset} onSubmit={event => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        const error = onSave(trimmed);
        setMessage(error || `Saved “${trimmed}”.`);
        if (!error) setName('');
      }}>
        <label><FieldCaption>Preset name</FieldCaption><Field type="text" value={name} maxLength={64} onChange={event => { setName(event.target.value); setMessage(''); }} /></label>
        <Action type="submit" intent="primary" disabled={!name.trim()}>{existing ? 'Update preset' : 'Save preset'}</Action>
        {message && <Notice>{message}</Notice>}
      </Surface>
    </Disclosure>
  );
}
