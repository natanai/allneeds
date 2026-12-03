import { Readout } from './primitives';
import styles from '../components/intensity/IntensitySlider.module.css';
/** Passive band, not a draggable slider. Both use the same instrument track paint. */
export function RangeReading({label,range,'aria-label':accessibleLabel}: {label:string;range?:readonly [number,number];'aria-label'?:string}) {
  const start=range ? Math.max(0,Math.min(100,range[0]*10)) : 0;
  const end=range ? Math.max(start,Math.min(100,range[1]*10)) : 0;
  const width=Math.min(100,Math.max(4,end-start));
  return <div className={styles.passiveReading} data-ui-owner="RangeReading" data-ui-role="rangeReading"><Readout>{label}</Readout>{range ? <div className={styles.passiveTrack} role="img" aria-label={accessibleLabel}><span className={styles.passiveFill} style={{left:`${Math.min(start,100-width)}%`,width:`${width}%`}} /></div>:null}</div>;
}
