import { useRef, useState } from 'react';
import { Action, CoordinatePlane, CoordinatePoint, Readout, SelectionMark, PrintedNote, FieldCaption } from '../../ui';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { JournalMood } from './journalRepository';
import styles from './ValenceArousalField.module.css';

type Props = {
  mood?: JournalMood;
  onChange: (mood: JournalMood | undefined) => void;
};

const clamp = (value: number) => Math.min(5, Math.max(-5, Math.round(value)));
const signed = (value: number) => value < 0 ? `−${Math.abs(value)}` : `${value > 0 ? '+' : ''}${value}`;


export function ValenceArousalField({ mood, onChange }: Props) {
  const planeRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [moving, setMoving] = useState(false);
  const [preview, setPreview] = useState<{ valence: number; arousal: number } | null>(null);
  const rated = mood?.kind === 'rated' ? mood : undefined;
  const valence = rated?.value ?? 0;
  const arousal = rated?.arousal ?? 0;
  const hasPoint = rated?.arousal !== undefined;
  const visualValence = preview?.valence ?? valence;
  const visualArousal = preview?.arousal ?? arousal;

  const setPoint = (nextValence: number, nextArousal: number) => {
    const next = { kind: 'rated' as const, value: clamp(nextValence), arousal: clamp(nextArousal) };
    if (rated?.value === next.value && rated.arousal === next.arousal) return;
    onChange(next);
  };
  const updateFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = planeRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    const next = { valence: x * 10 - 5, arousal: 5 - y * 10 };
    setPreview(next);
    setPoint(next.valence, next.arousal);
  };
  const moveWithKeyboard = (event: KeyboardEvent<HTMLButtonElement>) => {
    const change = event.shiftKey ? 2 : 1;
    let nextValence = hasPoint ? valence : 0;
    let nextArousal = hasPoint ? arousal : 0;
    if (event.key === 'ArrowLeft') nextValence -= change;
    else if (event.key === 'ArrowRight') nextValence += change;
    else if (event.key === 'ArrowDown') nextArousal -= change;
    else if (event.key === 'ArrowUp') nextArousal += change;
    else if (event.key === 'Home') nextValence = nextArousal = 0;
    else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); onChange(undefined); return; }
    else return;
    event.preventDefault();
    setMoving(true);
    setPoint(nextValence, nextArousal);
  };
  const valueText = hasPoint
    ? `Valence ${signed(valence)} · Arousal ${signed(arousal)}`
    : mood?.kind === 'mixed'
      ? 'Mixed feelings selected'
      : mood?.kind === 'unsure'
        ? 'Not sure selected'
        : 'No point placed yet';

  return <div className={styles.field}>
    <CoordinatePlane
      ref={planeRef}
      labels={{high:"High activation",low:"Low activation",left:"Unpleasant",right:"Pleasant"}}
      coordinates={hasPoint || preview ? {valence:visualValence,arousal:visualArousal} : undefined}
      data-testid="valence-arousal-field"
      aria-label="Valence and arousal emotional map"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        dragging.current = true;
        setMoving(true);
        event.currentTarget.setPointerCapture(event.pointerId);
        updateFromPointer(event);
      }}
      onPointerMove={(event) => { if (dragging.current) updateFromPointer(event); }}
      onPointerUp={(event) => {
        if (!dragging.current) return;
        updateFromPointer(event);
        dragging.current = false;
        setPreview(null);
        setMoving(false);
        event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { dragging.current = false; setPreview(null); setMoving(false); }}
    >
      <CoordinatePoint placed={hasPoint}
        coordinates={{valence:visualValence,arousal:visualArousal}} previewing={Boolean(preview)}
        aria-label={hasPoint
          ? `Emotional point. Valence ${signed(valence)} from minus 5 to plus 5. Arousal ${signed(arousal)} from minus 5 to plus 5. Use arrow keys to move.`
          : 'Place emotional point. Use arrow keys to start at neutral, or tap the map.'}
        onKeyDown={moveWithKeyboard}
        onBlur={() => setMoving(false)}
        onFocus={() => { if (hasPoint) setMoving(true); }}
      ><span className="visually-hidden">{valueText}</span></CoordinatePoint>
    </CoordinatePlane>
    <div className={styles.choiceSummary}>
      <div>
        {hasPoint ? <FieldCaption className={styles.selectionLabel}>Point selected</FieldCaption> : null}
        <Readout className={styles.values} active={moving || hasPoint} aria-live="polite">{valueText}</Readout>
      </div>
      <Action material="text" className={styles.clear} disabled={!mood} onClick={() => onChange(undefined)}>Clear</Action>
    </div>
    <PrintedNote size="caption" className={styles.help}>Drag or tap the point. Left/right changes valence (pleasantness); up/down changes arousal (activation or energy).</PrintedNote>
    <fieldset className={styles.alternatives}>
      <legend><FieldCaption>Instead of a point</FieldCaption></legend>
      <div className={styles.states}>
        <Action aria-pressed={mood?.kind === 'mixed'} onClick={() => onChange({ kind: 'mixed' })}><SelectionMark selected={mood?.kind === 'mixed'} />Mixed feelings</Action>
        <Action aria-pressed={mood?.kind === 'unsure'} onClick={() => onChange({ kind: 'unsure' })}><SelectionMark selected={mood?.kind === 'unsure'} />Not sure</Action>
      </div>
    </fieldset>
  </div>;
}
