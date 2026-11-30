import styles from './PhysicsToggle.module.css';

type SwitchControlProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  visibleLabel?: string;
  status?: string;
  className?: string;
};

/** One native switch and one track recipe; a visible label changes layout only. */
export function SwitchControl({ checked, onChange, label, visibleLabel, status, className = '' }: SwitchControlProps) {
  return (
    <label className={`${styles.toggle} ${visibleLabel ? styles.labelled : ''} ${className}`} data-state={checked ? 'on' : 'off'} data-ui-owner="SwitchControl" data-ui-role="switch">
      {visibleLabel ? <span>{visibleLabel}</span> : null}
      <input
        type="checkbox"
        className={styles.input}
        role="switch"
        checked={checked}
        aria-label={label}
        data-ui-owner="SwitchControl"
        data-ui-role="switch"
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className={styles.track} aria-hidden="true" data-ui-owner="SwitchControl" data-ui-role="switchTrack">
        <span className={styles.thumb} data-ui-owner="SwitchControl" data-ui-role="switchThumb" />
      </span>
      {status ? <span className="visually-hidden">{status}</span> : null}
    </label>
  );
}

export function PhysicsToggle({ checked, onChange, className }: Pick<SwitchControlProps, 'checked' | 'onChange' | 'className'>) {
  return <SwitchControl checked={checked} onChange={onChange} className={className}
    label={checked ? 'Disable magnet physics' : 'Enable magnet physics'} status={`Physics is ${checked ? 'on' : 'off'}`} />;
}
