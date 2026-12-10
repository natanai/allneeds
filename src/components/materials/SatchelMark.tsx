import { useId } from 'react';
import grain from '../../assets/leather-grain.webp';
import styles from './StorageCase.module.css';

const body = 'M12 25 Q15 21 26 22 L63 23 Q70 23 73 30 L72 58 Q69 64 58 65 L21 68 Q13 69 11 61 Z';
const flap = 'M14 23 C30 19 46 25 62 22 Q69 19 69 25 C68 36 72 45 68 55 Q67 60 59 62 L25 66 Q18 68 16 61 Z';
// The long shoulder strap lies doubled behind the flap when the bag is hung.
const strap = 'M15 40 C7 38 9 24 16 17 L30 6 C36 1 40 4 42 10 C47 25 53 24 68 17 Q74 15 71 26';

/** One full-flap shoulder bag for the fridge, the opening movement and the editor. */
export function SatchelMark({ count, className = '' }: { count: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  const digits = String(count);
  const width = Math.min(46, digits.length * 11 + 8);
  return <svg viewBox="0 0 84 72" className={`${styles.satchelMark} ${className}`} data-satchel-mark=""
    aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <linearGradient id={id+'-hide'} x1="0" y1="0" x2="0.95" y2="1" gradientUnits="objectBoundingBox">
        <stop offset="0" stopColor="var(--case-lit)" /><stop offset=".32" stopColor="var(--case-color)" />
        <stop offset=".73" stopColor="var(--case-shade)" /><stop offset="1" stopColor="var(--case-color)" />
      </linearGradient>
      <pattern id={id+'-grain'} width="46" height="46" patternUnits="userSpaceOnUse">
        <image href={grain} width="46" height="46" />
      </pattern>
    </defs>
    <g className={styles.bagStrap} fill="none">
      <path d={strap} stroke="var(--bag-rim)" strokeWidth="7" />
      <path d={strap} stroke="var(--case-shade)" strokeWidth="5.5" />
      <path d={strap} stroke="var(--case-lit)" strokeWidth="2.1" />
    </g>
    <path d={body} fill="var(--case-shade)" stroke="var(--bag-rim)" strokeWidth="2.5" />
    <path d="M16 27 Q44 17 68 27 L66 55 Q40 64 18 60Z" fill="var(--lining)" />
    <path d="M17 35 Q40 36 69 28 L67 55 Q43 64 19 62Z" fill="var(--case-color)" stroke="var(--case-shade)" strokeWidth="1.7" />
    <g data-satchel-flap="">
      <path d={flap} fill={`url(#${id}-hide)`} stroke="var(--case-shade)" strokeWidth="1.6" />
      <path d="M17 25 Q32 21 45 24 T65 23" fill="none" stroke="var(--case-lit)" strokeWidth="1.1" opacity=".65" />
      <path d={flap} fill={`url(#${id}-grain)`} className={styles.hideGrain} />
      <path d="M18 26 L20 60 Q20 64 25 63 L58 59 Q63 58 65 55" fill="none"
        stroke="var(--case-lit)" opacity=".7" strokeWidth=".9" strokeDasharray="1.8 1.35" />
      <g transform={`translate(45 43) rotate(-5)`} data-satchel-pins={digits}>
        <rect x={-width/2} y="-8" width={width} height="16.5" rx="7.7" fill="var(--case-shade)" transform="translate(0 1.3)" />
        <rect x={-width/2} y="-8" width={width} height="16" rx="7.5" className={styles.numberPin} strokeWidth="1.2" />
        <text textAnchor="middle" y="4.8" fill="var(--lining-ink)" fontFamily="Georgia, serif" fontWeight="bold"
          fontSize={digits.length > 4 ? 10 : 14} textLength={digits.length > 4 ? width-5 : undefined} lengthAdjust="spacingAndGlyphs">{digits}</text>
      </g>
    </g>
    <circle cx="69" cy="24" r="1.7" fill="var(--lining)" stroke="var(--case-shade)" strokeWidth=".8" />
  </svg>;
}
