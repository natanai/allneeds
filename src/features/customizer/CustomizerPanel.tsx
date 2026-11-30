import { useEffect, useRef, useState } from 'react';
import { SectionHeading, Action, HexField, IntensitySlider, SelectField, Surface, SwitchControl, Readout, ColorSwatch, CloseAction } from '../../ui';

import { useDialogFocus } from '../../app/useDialogFocus';
import {
  defaultNavSettings,
  paperPreset,
  NAV_SETTINGS_CHANGED_EVENT,
  NAV_SETTINGS_KEY,
  THEME_KEY,
  readNavSettings,
  readTheme,
  themeRoleMetadata,
  writeTheme,
  writeNavSettings,
  type NavItemId,
  type ThemeValues,
} from './customizerSettings';
import { AdvancedAppearance } from './AdvancedAppearance';
import { readAppearanceOptions, type AppearanceKey } from './appearanceOptions';
import { pageAppearance, type PageKey } from './pageAppearance';
import { PageAppearanceFields } from './PageAppearanceFields';
import { normalizeHex } from './colorDrag';
import { resolveThemePresetName, themePresets } from './themePresets';
import styles from './CustomizerPanel.module.css';

const navLabels: Array<[NavItemId, string]> = [
  ['home', 'Home'],
  ['journal', 'Journal'], ['checkIn', 'Check-In'], ['inventory', 'Inventory'], ['observations', 'Observations'],
  ['fauxFeelings', 'Faux feelings'], ['feelings', 'Feelings'], ['needs', 'Needs'],
  ['bodyCues', 'Body cues'], ['journalDashboard', 'History'],
];

type CustomizerPanelProps = { onClose: () => void; page: PageKey };

type TiltPermissionState = {
  available: boolean;
  supported: boolean;
  state: 'unknown' | 'granted' | 'denied';
  pending: boolean;
};

type OrientationLockTarget = 'portrait' | 'landscape';

type LockableScreenOrientation = ScreenOrientation & {
  lock?: (orientation: OrientationLockTarget) => Promise<void>;
  unlock?: () => void;
};

type OrientationLockState = {
  mobile: boolean;
  available: boolean;
  locked: boolean;
  pending: boolean;
  error: boolean;
  target: OrientationLockTarget | null;
};

let orientationLockSession: Pick<OrientationLockState, 'locked' | 'target'> = {
  locked: false,
  target: null,
};

function detectTiltPermission(): TiltPermissionState {
  const orientation = typeof window === 'undefined' ? undefined : window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  const available = typeof orientation !== 'undefined';
  const supported = available && typeof orientation.requestPermission === 'function';
  return { available, supported, state: available && !supported ? 'granted' : 'unknown', pending: false };
}

function tiltPresentation(tilt: TiltPermissionState) {
  if (!tilt.available) return { label: '—', status: 'Tilt is not supported on this device.', disabled: true };
  if (tilt.pending) return { label: '…', status: 'Waiting for permission.', disabled: true };
  if (tilt.state === 'granted') return {
    label: '✓',
    status: tilt.supported ? 'Tilt is active.' : 'Tilt works automatically.',
    disabled: !tilt.supported,
  };
  if (tilt.state === 'denied') return { label: 'Retry', status: 'Permission denied.', disabled: false };
  return { label: 'Allow', status: 'Move magnets by tilting your phone.', disabled: false };
}

function isMobileLikeDevice() {
  if (typeof window === 'undefined') return false;
  return navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
}

function getLockableOrientation() {
  if (typeof screen === 'undefined' || !screen.orientation) return null;
  return screen.orientation as LockableScreenOrientation;
}

function currentOrientationTarget(orientation: LockableScreenOrientation | null): OrientationLockTarget {
  if (orientation?.type?.startsWith('landscape')) return 'landscape';
  if (orientation?.type?.startsWith('portrait')) return 'portrait';
  return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
}

function detectOrientationLock(): OrientationLockState {
  const mobile = isMobileLikeDevice();
  const orientation = getLockableOrientation();
  return {
    mobile,
    available: mobile && typeof orientation?.lock === 'function' && typeof orientation?.unlock === 'function',
    locked: orientationLockSession.locked,
    pending: false,
    error: false,
    target: orientationLockSession.target,
  };
}

function orientationLockPresentation(lock: OrientationLockState) {
  if (!lock.available) return {
    label: '—',
    status: 'Not supported in this browser.',
    disabled: true,
  };
  if (lock.pending) return { label: '…', status: 'Locking current orientation.', disabled: true };
  if (lock.error) return {
    label: 'Retry',
    status: 'Browser blocked orientation lock.',
    disabled: false,
  };
  if (lock.locked) return {
    label: '✓',
    status: `Locked to ${lock.target ?? 'current'} orientation.`,
    disabled: false,
  };
  return {
    label: 'Off',
    status: 'Keep the current screen orientation.',
    disabled: false,
  };
}

function PresetIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 1.1 3.2L16 7.5l-2.9 1.3L12 12l-1.1-3.2L8 7.5l2.9-1.3L12 3Z" />
      <path d="m18 13 .8 2.2L21 16l-2.2.8L18 19l-.8-2.2L15 16l2.2-.8L18 13Z" />
      <path d="m6 13 .7 1.8 1.8.7-1.8.7L6 18l-.7-1.8-1.8-.7 1.8-.7L6 13Z" />
    </svg>
  );
}

function CornersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10V8a4 4 0 0 1 4-4h2" />
      <path d="M14 4h2a4 4 0 0 1 4 4v2" />
      <path d="M20 14v2a4 4 0 0 1-4 4h-2" />
      <path d="M10 20H8a4 4 0 0 1-4-4v-2" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="2" />
      <circle cx="16" cy="8" r="2" />
      <circle cx="8" cy="16" r="2" />
      <circle cx="16" cy="16" r="2" />
    </svg>
  );
}

function NavigationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="5" width="16" height="4" rx="2" />
      <rect x="4" y="11" width="7" height="4" rx="2" />
      <rect x="13" y="11" width="7" height="4" rx="2" />
      <rect x="4" y="17" width="16" height="2" rx="1" />
    </svg>
  );
}

function DeviceSectionIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="7" y="3" width="10" height="18" rx="2.2" />
      <path d="M10 17.5h4" />
    </svg>
  );
}

function TiltIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="7" y="3" width="10" height="18" rx="2.2" />
      <path d="M10 17.5h4" />
      <path d="M4.5 8.5 3 10l1.5 1.5M19.5 8.5 21 10l-1.5 1.5" />
    </svg>
  );
}

function OrientationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7.5 9.5a5 5 0 0 1 8.8-2.7L18 8.5" />
      <path d="M18 5v3.5h-3.5" />
      <rect x="8.2" y="11" width="7.6" height="7" rx="1.5" />
      <path d="M10 11V9.8a2 2 0 0 1 4 0V11" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7v5h5" />
      <path d="M5.2 16.5a8 8 0 1 0 .5-9.5L4 9" />
    </svg>
  );
}

export function CustomizerPanel({ onClose, page }: CustomizerPanelProps) {
  const [initial] = useState(readTheme);
  const [values, setValues] = useState<ThemeValues>(initial.values);
  const [roundness, setRoundness] = useState(initial.roundness);
  const [preset, setPreset] = useState(initial.preset);
  const [options, setOptions] = useState(initial.options);
  const [savedPresets, setSavedPresets] = useState(initial.savedPresets);
  const matchedPreset = resolveThemePresetName({ values, roundness, options, preset, savedPresets });
  const [navSettings, setNavSettings] = useState(readNavSettings);
  const [tiltPermission, setTiltPermission] = useState(detectTiltPermission);
  const [orientationLock, setOrientationLock] = useState(detectOrientationLock);
  const panelRef = useDialogFocus<HTMLElement>({ open: true, onClose, modal: false });

  const lastTheme = useRef({ values, roundness, preset: matchedPreset, options, savedPresets });
  const lastNavigation = useRef(navSettings);
  useEffect(() => {
    const previous = lastTheme.current;
    if (values === previous.values && roundness === previous.roundness && matchedPreset === previous.preset
      && options === previous.options && savedPresets === previous.savedPresets) return;
    const next = { values, roundness, preset: matchedPreset, options, savedPresets };
    lastTheme.current = next;
    writeTheme(next);
  }, [matchedPreset, roundness, values, options, savedPresets]);

  useEffect(() => {
    if (lastNavigation.current === navSettings) return;
    lastNavigation.current = navSettings;
    try { writeNavSettings(navSettings); } catch { window.dispatchEvent(new CustomEvent(NAV_SETTINGS_CHANGED_EVENT, { detail: navSettings })); }
  }, [navSettings]);

  useEffect(() => {
    function synchronize(event: StorageEvent) {
      if (event.key === THEME_KEY || event.key === null) {
        const next = readTheme();
        lastTheme.current = { ...next, preset: resolveThemePresetName(next) };
        setValues(next.values);
        setOptions(next.options);
        setRoundness(next.roundness);
        setPreset(next.preset);
        setSavedPresets(next.savedPresets);
      }
      if (event.key === NAV_SETTINGS_KEY || event.key === null) {
        lastNavigation.current = readNavSettings();
        setNavSettings(lastNavigation.current);
      }
    }
    window.addEventListener('storage', synchronize);
    return () => window.removeEventListener('storage', synchronize);
  }, []);

  function updateHex(key: keyof ThemeValues, raw: string) {
    const next = normalizeHex(raw);
    if (next) { setValues((current) => ({ ...current, [key]: next })); setPreset(''); }
  }

  function choosePreset(name: string) {
    const match = [...themePresets, ...savedPresets].find((candidate) => candidate.name === name);
    if (!match) { setPreset(''); return; }
    setPreset(match.name);
    setOptions({ ...match.options });
    setValues({ ...match.values });
    setRoundness(match.roundness);
  }

  function updateOption(key: AppearanceKey, value: string | number) {
    setOptions(current => readAppearanceOptions({ ...current, [key]: value }, current));
    setPreset('');
  }

  function savePreset(name: string) {
    const sameName = (item: { name: string }) => item.name.toLowerCase() === name.toLowerCase();
    if (themePresets.some(sameName)) return 'Choose a name other than a built-in preset.';
    const existing = savedPresets.find(sameName);
    const saved = { name: existing?.name ?? name, values: { ...values }, roundness, options: { ...options } };
    setSavedPresets(current => existing ? current.map(item => sameName(item) ? saved : item) : [...current, saved]);
    setPreset(saved.name);
    return '';
  }

  function unlockOrientation() {
    const orientation = getLockableOrientation();
    try { orientation?.unlock?.(); } catch { /* Unlock support can disappear after a browser mode change. */ }
    orientationLockSession = { locked: false, target: null };
    setOrientationLock((current) => ({ ...current, locked: false, pending: false, error: false, target: null }));
  }

  function reset() {
    choosePreset(paperPreset.name);
    setNavSettings({ ...defaultNavSettings });
    if (orientationLock.locked) unlockOrientation();
  }

  async function requestTilt() {
    if (!tiltPermission.available || tiltPermission.pending) return;
    const orientation = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
    if (!orientation) return;
    setTiltPermission((current) => ({ ...current, pending: true }));
    try {
      const permission = typeof orientation.requestPermission === 'function' ? await orientation.requestPermission() : 'granted';
      setTiltPermission((current) => ({ ...current, state: permission, pending: false }));
      if (permission === 'granted') window.dispatchEvent(new CustomEvent('allneeds:tilt-permission-granted'));
    } catch { setTiltPermission((current) => ({ ...current, state: 'denied', pending: false })); }
  }

  async function toggleOrientationLock() {
    if (!orientationLock.available || orientationLock.pending) return;
    if (orientationLock.locked) {
      unlockOrientation();
      return;
    }

    const orientation = getLockableOrientation();
    if (!orientation?.lock) return;
    const target = currentOrientationTarget(orientation);
    setOrientationLock((current) => ({ ...current, pending: true, error: false, target }));
    try {
      await orientation.lock(target);
      orientationLockSession = { locked: true, target };
      setOrientationLock((current) => ({ ...current, locked: true, pending: false, error: false, target }));
    } catch {
      orientationLockSession = { locked: false, target: null };
      setOrientationLock((current) => ({ ...current, locked: false, pending: false, error: true, target: null }));
    }
  }

  function deleteLocalData() {
    if (!window.confirm('Delete all allneeds.app data stored on this local origin? Export a backup first if you want to keep it.')) return;
    window.localStorage.clear();
    window.sessionStorage.clear();
    setSavedPresets([]);
    reset();
    window.dispatchEvent(new CustomEvent('allneeds:inventory-changed', { detail: { count: 0 } }));
    window.dispatchEvent(new CustomEvent('allneeds:journal-changed', { detail: { count: 0 } }));
  }

  const tilt = tiltPresentation(tiltPermission);
  const orientation = orientationLockPresentation(orientationLock);

  return (
    <Surface as="section" ref={panelRef} className={styles.panel} material="paper" role="dialog" aria-modal="false" aria-labelledby="customizer-title" tabIndex={-1}>
      <header className={styles.header} data-window-caption>
        <SectionHeading purpose="dialog" id="customizer-title">Customizer</SectionHeading>
        <CloseAction className={styles.close} onClick={onClose} aria-label="Close customizer" data-dialog-initial-focus />
      </header>

      <div className={styles.scrollBody} data-customizer-scroll-body>
        <section className={styles.compactSection} aria-label="This page">
          <div className={styles.sectionHeader}><SectionHeading purpose="group">This page · {pageAppearance[page].label}</SectionHeading></div>
          <PageAppearanceFields page={page} options={options} values={values} onChange={updateOption} />
        </section>
        <section className={styles.settingsGroup} aria-label="Appearance">
          <label className={styles.settingsRow}>
            <span className={styles.rowIcon}><PresetIcon /></span>
            <span className={styles.rowCopy}><span>Preset</span></span>
            <SelectField className={styles.compactSelect} value={matchedPreset} aria-label="Preset" onChange={(event) => choosePreset(event.target.value)}>
              <option value="" disabled>Custom settings</option>
              {themePresets.map((themePreset) => <option key={themePreset.name} value={themePreset.name}>{themePreset.name}</option>)}
              {savedPresets.length > 0 && <optgroup label="Your presets">
                {savedPresets.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
              </optgroup>}
            </SelectField>
          </label>

        </section>

        <section className={styles.compactSection} aria-labelledby="navigation-title">
          <div className={styles.sectionHeader}>
            <span className={styles.sectionIcon}><NavigationIcon /></span>
            <SectionHeading purpose="group" id="navigation-title">Navigation</SectionHeading>
            <small>Menu always on</small>
          </div>
          <div className={styles.navGrid}>
            {navLabels.map(([key, label]) => (
              <SwitchControl key={key} className={styles.navOption} label={label} visibleLabel={label}
                checked={navSettings[key]} onChange={(checked) => setNavSettings((current) => ({ ...current, [key]: checked }))} />
            ))}
          </div>
        </section>

        <section className={styles.settingsGroup} aria-label="Corners">
          <div className={styles.settingsRow}>
            <span className={styles.rowIcon}><CornersIcon /></span>
            <span className={styles.rowCopy}><span>Corners</span><Readout>{roundness}%</Readout></span>
            <IntensitySlider className={styles.inlineRange} min={0} max={200} value={roundness} label={`Corner roundness ${roundness}%`}
              valueText={`${roundness}%`} displayValue={`${roundness}%`} onChange={(value) => { setRoundness(value); setPreset(''); }} />
          </div>
        </section>

        <section className={styles.compactSection} aria-labelledby="colors-title">
          <div className={styles.sectionHeader}>
            <span className={styles.sectionIcon}><PaletteIcon /></span>
            <SectionHeading purpose="group" id="colors-title">Colors</SectionHeading>
            <small>Drag swatch · tap for picker</small>
          </div>
          <div className={styles.colors}>
            {(Object.keys(values) as Array<keyof ThemeValues>).map((key) => (
              <div key={key} className={styles.colorField}>
                <span className={styles.colorLabel}>{themeRoleMetadata[key].label}</span>
                <ColorSwatch compact value={values[key]} label={`Adjust ${themeRoleMetadata[key].ariaLabel} color. Drag to change it, or tap to open the color picker.`}
                  onChange={hex => updateHex(key, hex)} />
                <HexField key={values[key]} defaultValue={values[key]} aria-label={themeRoleMetadata[key].ariaLabel} maxLength={7} pattern="^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$" title="Use a hex color like #A1B2C3" onBlur={(event) => updateHex(key, event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
              </div>
            ))}
          </div>
        </section>

        <AdvancedAppearance currentPage={page} values={values} savedNames={savedPresets.map(item => item.name)} options={options} onChange={updateOption} onSave={savePreset} />

        <section className={styles.compactSection} aria-labelledby="device-title">
          <div className={styles.sectionHeader}>
            <span className={styles.sectionIcon}><DeviceSectionIcon /></span>
            <SectionHeading purpose="group" id="device-title">Device</SectionHeading>
          </div>
          <div className={styles.deviceControls}>
            <div className={styles.deviceControl} data-state={tiltPermission.pending ? 'pending' : tiltPermission.state}>
              <span className={styles.deviceIcon}><TiltIcon /></span>
              <div className={styles.deviceCopy}><SectionHeading as="h3" purpose="group" id="tilt-title">Device tilt</SectionHeading><p id="tilt-description" role="status">{tilt.status}</p></div>
              <Action material="key" className={styles.controlAction} role="switch" aria-label="Device tilt access" aria-checked={tiltPermission.state === 'granted'} aria-describedby="tilt-description" disabled={tilt.disabled} onClick={requestTilt}>{tilt.label}</Action>
            </div>
            {orientationLock.mobile ? (
              <div className={styles.deviceControl} data-state={orientationLock.error ? 'error' : orientationLock.pending ? 'pending' : orientationLock.locked ? 'granted' : 'unknown'}>
                <span className={styles.deviceIcon}><OrientationIcon /></span>
                <div className={styles.deviceCopy}><SectionHeading as="h3" purpose="group" id="orientation-lock-title">Orientation lock</SectionHeading><p id="orientation-lock-description" role="status">{orientation.status}</p></div>
                <Action material="key" className={styles.controlAction} role="switch" aria-label="Lock screen orientation" aria-checked={orientationLock.locked} aria-describedby="orientation-lock-description" disabled={orientation.disabled} onClick={toggleOrientationLock}>{orientation.label}</Action>
              </div>
            ) : null}
          </div>
        </section>

        <footer className={styles.footer}>
          <Action className={styles.resetAction} onClick={reset}><ResetIcon /><span>Reset</span></Action>
          <Action material="text" onClick={deleteLocalData}>Delete local storage</Action>
        </footer>
      </div>
    </Surface>
  );
}
