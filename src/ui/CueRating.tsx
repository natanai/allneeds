import { IntensitySlider, formatIntensityRating } from '../components/intensity/IntensitySlider';
import { Surface, Readout } from './primitives';
import styles from './CueRating.module.css';

/** Shared body sensation instrument, independent of the surrounding workflow. */
export function CueRating({ title, note, value, onChange, heading: Heading = 'strong' }: { title:string; note:string; value:number; onChange:(rating:number)=>void; heading?:'strong'|'h4' }) {
  return <Surface material="printedSection" className={styles.cue} data-cue-rating="" data-active={value > 0 ? 'true' : undefined}>
    <div className={styles.heading}><Heading>{title}</Heading><Readout active={value > 0}>{formatIntensityRating(value)}</Readout></div>
    <p className={styles.note}>{note}</p>
    <IntensitySlider label={`${title} intensity`} value={value} min={0} max={10} step={0.5} lowLabel="0 · None" middleLabel="5 · Moderate" highLabel="10 · Strong" onChange={onChange} />
  </Surface>;
}
