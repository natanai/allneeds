import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { LineIcon, SectionHeading, Action, HexField, IntensitySlider, SelectField, Surface, SwitchControl, Readout, ColorSwatch, CloseAction, WindowCaption, PrintedNote, FieldCaption, PrintedRow } from '../../ui';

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
  surfaceColor,
  contrastForeground,
  pageTuningStyle,
  writeTheme,
  writeNavSettings,
  type NavItemId,
  type ThemeValues,
} from './customizerSettings';
import { AdvancedAppearance } from './AdvancedAppearance';
import { readAppearanceOptions, type AppearanceKey } from './appearanceOptions';
import { pageAppearance, pageKeys, displayKey, housingKey, type PageKey } from './pageAppearance';
import { PageAppearanceFields } from './PageAppearanceFields';
import { PageFrameDisplay } from '../../ui';
import { PageCustomizerSpecimen, pageCustomizerProfiles } from './PageCustomizerSpecimen';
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

















export function CustomizerPanel({ onClose, page }: CustomizerPanelProps) {
  const [initial] = useState(readTheme);
  const [target, setTarget] = useState(page);
  useEffect(()=>setTarget(page),[page]);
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
  // Persist and apply the accepted edit before a close/navigation can
  // remove the editor or expose a stale material face.
  useLayoutEffect(() => {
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
  const profile=pageCustomizerProfiles[target];
  const pigment=surfaceColor(housingKey(target),options,values);
  const globalPigment=surfaceColor('doorobservation',options,values);
  const housingStyle=(color:string)=>({'--page-housing-pigment':color,'--page-housing-ink':contrastForeground(color,values.text)} as CSSProperties);
  const localHousingStyle={...housingStyle(pigment),...pageTuningStyle(target,{values,options,roundness})} as CSSProperties;
  const cycle=(offset:number)=>setTarget(current=>pageKeys[(pageKeys.indexOf(current)+offset+pageKeys.length)%pageKeys.length]!);

  return (
    <section ref={panelRef} className={styles.panel} role="dialog" aria-modal="false" aria-labelledby="customizer-title" tabIndex={-1}>
      <div className={styles.deviceCap} data-molded-housing="customizer" style={localHousingStyle}>
        <WindowCaption className={styles.header}>
          <SectionHeading purpose="dialog" id="customizer-title">Customizer</SectionHeading>
          <CloseAction className={styles.close} onClick={onClose} aria-label="Close customizer" data-dialog-initial-focus />
        </WindowCaption>
      </div>
      <div className={styles.scrollBody} data-customizer-scroll-body>
        <section className={styles.pageDevice} data-molded-housing="customizer" data-customizer-page={target}
          data-customizer-layout={profile.layout} data-device-display-kind={options[displayKey(target)]} style={localHousingStyle}
          aria-label={pageAppearance[target].label+' settings'}>
          <div className={styles.targetSelector}>
            <Action material="key" size="icon" aria-label="Previous page settings" onClick={()=>cycle(-1)}><LineIcon name="back"/></Action>
            <div className={styles.targetDisplay}><LineIcon name={profile.icon}/><SelectField aria-label="Page to customize" value={target} onChange={event=>setTarget(event.target.value as PageKey)}>{pageKeys.map(key=><option value={key} key={key}>{pageAppearance[key].label}</option>)}</SelectField></div>
            <Action material="key" size="icon" aria-label="Next page settings" onClick={()=>cycle(1)}><LineIcon name="forward"/></Action>
          </div>
          <PageFrameDisplay className={styles.localDisplay}>
            <div data-current-page-preview={target===page?'true':undefined} className={styles.specimenSlot}><PageCustomizerSpecimen key={target} page={target}/></div>
            <div className={styles.localControls}>
              <PageAppearanceFields page={target} options={options} values={values} onChange={updateOption} />
            </div>
          </PageFrameDisplay>
        </section>
        <section className={styles.globalDevice} data-molded-housing="customizer" data-customizer-global="" data-device-display-kind="recess" style={housingStyle(globalPigment)} aria-label="Site-wide settings">
          <div className={styles.header}><SectionHeading purpose="group">allneeds.app · site-wide settings</SectionHeading></div>
          <PageFrameDisplay className={styles.globalDisplay}>
        <Surface as="section" className={styles.settingsGroup} material="printedSection" aria-label="Appearance">
          <label className={styles.settingsRow}>
            <span className={styles.rowIcon}><LineIcon name="preset" /></span>
            <FieldCaption>Preset</FieldCaption>
            <SelectField className={styles.compactSelect} value={matchedPreset} aria-label="Preset" onChange={(event) => choosePreset(event.target.value)}>
              <option value="" disabled>Custom settings</option>
              {themePresets.map((themePreset) => <option key={themePreset.name} value={themePreset.name}>{themePreset.name}</option>)}
              {savedPresets.length > 0 && <optgroup label="Your presets">
                {savedPresets.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
              </optgroup>}
            </SelectField>
          </label>

        </Surface>

        <section className={styles.compactSection} aria-labelledby="navigation-title">
          <div className={styles.sectionHeader}>
            <span className={styles.sectionIcon}><LineIcon name="navigation" /></span>
            <SectionHeading purpose="group" id="navigation-title">Navigation</SectionHeading>
            <PrintedNote as="small" size="caption">Menu always on</PrintedNote>
          </div>
          <div className={styles.navGrid}>
            {navLabels.map(([key, label]) => (
              <SwitchControl key={key} className={styles.navOption} label={label} visibleLabel={label}
                checked={navSettings[key]} onChange={(checked) => setNavSettings((current) => ({ ...current, [key]: checked }))} />
            ))}
          </div>
        </section>

        <Surface as="section" className={styles.settingsGroup} material="printedSection" aria-label="Corners">
          <div className={styles.settingsRow}>
            <span className={styles.rowIcon}><LineIcon name="corners" /></span>
            <span className={styles.rowCopy}><FieldCaption>Corners</FieldCaption><Readout>{roundness}%</Readout></span>
            <IntensitySlider className={styles.inlineRange} min={0} max={200} value={roundness} label={`Corner roundness ${roundness}%`}
              valueText={`${roundness}%`} displayValue={`${roundness}%`} onChange={(value) => { setRoundness(value); setPreset(''); }} />
          </div>
        </Surface>

        <section className={styles.compactSection} aria-labelledby="colors-title">
          <div className={styles.sectionHeader}>
            <span className={styles.sectionIcon}><LineIcon name="palette" /></span>
            <SectionHeading purpose="group" id="colors-title">Colors</SectionHeading>
            <PrintedNote as="small" size="caption">Drag swatch · tap for picker</PrintedNote>
          </div>
          <div className={styles.colors}>
            {(Object.keys(values) as Array<keyof ThemeValues>).map((key) => (
              <Surface key={key} material="printedSection" className={styles.colorField}>
                <PrintedNote as="span" size="caption" className={styles.colorLabel}>{themeRoleMetadata[key].label}</PrintedNote>
                <ColorSwatch compact value={values[key]} label={`Adjust ${themeRoleMetadata[key].ariaLabel} color. Drag to change it, or tap to open the color picker.`}
                  onChange={hex => updateHex(key, hex)} />
                <HexField key={values[key]} defaultValue={values[key]} aria-label={themeRoleMetadata[key].ariaLabel} maxLength={7} pattern="^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$" title="Use a hex color like #A1B2C3" onCommit={value=>updateHex(key,value)} />
              </Surface>
            ))}
          </div>
        </section>

        <AdvancedAppearance values={values} savedNames={savedPresets.map(item => item.name)} options={options} onChange={updateOption} onSave={savePreset} />

        <section className={styles.compactSection} aria-labelledby="device-title">
          <div className={styles.sectionHeader}>
            <span className={styles.sectionIcon}><LineIcon name="device" /></span>
            <SectionHeading purpose="group" id="device-title">Device</SectionHeading>
          </div>
          <Surface material="printedSection" className={styles.deviceControls}>
            <PrintedRow className={styles.deviceControl} data-state={tiltPermission.pending ? 'pending' : tiltPermission.state}>
              <span className={styles.deviceIcon}><LineIcon name="tilt" /></span>
              <div className={styles.deviceCopy}><SectionHeading as="h3" purpose="group" id="tilt-title">Device tilt</SectionHeading><PrintedNote size="caption" id="tilt-description" role="status">{tilt.status}</PrintedNote></div>
              <Action material="key" className={styles.controlAction} role="switch" aria-label="Device tilt access" aria-checked={tiltPermission.state === 'granted'} aria-describedby="tilt-description" disabled={tilt.disabled} onClick={requestTilt}>{tilt.label}</Action>
            </PrintedRow>
            {orientationLock.mobile ? (
              <PrintedRow className={styles.deviceControl} data-state={orientationLock.error ? 'error' : orientationLock.pending ? 'pending' : orientationLock.locked ? 'granted' : 'unknown'}>
                <span className={styles.deviceIcon}><LineIcon name="orientation" /></span>
                <div className={styles.deviceCopy}><SectionHeading as="h3" purpose="group" id="orientation-lock-title">Orientation lock</SectionHeading><PrintedNote size="caption" id="orientation-lock-description" role="status">{orientation.status}</PrintedNote></div>
                <Action material="key" className={styles.controlAction} role="switch" aria-label="Lock screen orientation" aria-checked={orientationLock.locked} aria-describedby="orientation-lock-description" disabled={orientation.disabled} onClick={toggleOrientationLock}>{orientation.label}</Action>
              </PrintedRow>
            ) : null}
          </Surface>
        </section>

        <footer className={styles.footer}>
          <Action className={styles.resetAction} onClick={reset}><LineIcon name="reset" /><span>Reset</span></Action>
          <Action material="text" onClick={deleteLocalData}>Delete local storage</Action>
        </footer>
          </PageFrameDisplay>
        </section>
      </div>
    </section>
  );
}
