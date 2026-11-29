import { useId } from 'react';
import { HexField, SelectField } from '../../ui/primitives';
import { appearanceColors, type AppearanceOptions, type ColorKey } from './appearanceOptions';
import { surfaceColor, type ThemeValues } from './customizerSettings';
import { normalizeHex } from './colorDrag';
import { ColorSwatch } from '../../ui/ColorSwatch';
import styles from './CustomizerPanel.module.css';

export function AppearanceColorField({ setting, options, values, onChange }: { setting:ColorKey; options:AppearanceOptions; values:ThemeValues; onChange:(key:ColorKey,value:string)=>void }) {
  const id=useId();
  const [label,sources]=appearanceColors[setting];
  const hex=surfaceColor(setting,options,values);
  const source=options[setting];
  return <div className={styles.optionRow}>
    <label htmlFor={id}>{label}</label>
    <span className={styles.colorSource}>
      <ColorSwatch label={`${label} picker`} value={hex} onChange={value=>onChange(setting,value)} onCancel={()=>onChange(setting,source)} />
      <SelectField id={id} aria-label={`${label} source`} value={source.startsWith('#')?'custom':source}
        onChange={event=>onChange(setting,event.target.value==='custom'?hex:event.target.value)}>
        {Object.entries(sources).map(([value,text])=><option key={value} value={value}>{text}</option>)}
        <option value="custom">Custom color</option>
      </SelectField>
      {source.startsWith('#') && <HexField key={source} className={styles.surfaceHex} aria-label={`${label} hex`} maxLength={7} defaultValue={source}
        onBlur={event=>{ const next=normalizeHex(event.target.value); if(next) onChange(setting,next); else event.target.value=source; }}
        onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur();}} />}
    </span>
  </div>;
}
