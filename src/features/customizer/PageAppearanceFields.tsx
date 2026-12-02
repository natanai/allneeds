import { SelectField, FieldCaption, Action, Readout } from '../../ui/primitives';
import { IntensitySlider } from '../../ui';
import { AppearanceColorField } from './AppearanceColorField';
import { pageAppearance, pageMaterials, pageDisplays, pageTuning, tuningKey, displayKey, housingKey, isSharedToolPage, type PageKey } from './pageAppearance';
import type { AppearanceKey, AppearanceOptions } from './appearanceOptions';
import { pageTuningPercent, type ThemeValues } from './customizerSettings';
import styles from './CustomizerPanel.module.css';

type Props={page:PageKey; options:AppearanceOptions; values:ThemeValues; onChange:(key:AppearanceKey,value:string|number)=>void};
/** This exact editor is mounted in both the contextual and advanced views. */
export function PageAppearanceFields({page,options,values,onChange}:Props) {
  const local=tuningKey(page);
  const percent=pageTuningPercent(page,options);
  return <>
    <label className={styles.optionRow}>
      <FieldCaption>Material</FieldCaption>
      <SelectField aria-label={pageAppearance[page].label+' material'} value={options[page]} onChange={event=>onChange(page,event.target.value)}>
        {Object.entries(pageMaterials).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </SelectField>
    </label>
    <div className={styles.localTuning}>
      <FieldCaption>{pageTuning[page].label}</FieldCaption>
      <Readout>{options[local]<0?'Follow site':percent+'%'}</Readout>
      <IntensitySlider label={pageAppearance[page].label+' '+pageTuning[page].label.toLowerCase()} min={0} max={100} value={percent} valueText={options[local]<0?'Follow site, '+percent+'%':percent+'%'} displayValue={percent+'%'} onChange={value=>onChange(local,value)}/>
      <Action material="key" disabled={options[local]<0} onClick={()=>onChange(local,-1)}>Follow site</Action>
    </div>
    {<>
      {isSharedToolPage(page) && <FieldCaption>Same housing on Home and in use</FieldCaption>}
      <AppearanceColorField setting={housingKey(page)} options={options} values={values} onChange={onChange} />
      <label className={styles.optionRow}><FieldCaption>Display</FieldCaption>
        <SelectField aria-label={pageAppearance[page].label+' display'} value={options[displayKey(page)]} onChange={event=>onChange(displayKey(page),event.target.value)}>
          {Object.entries(pageDisplays).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </SelectField>
      </label>
    </>}
  </>;
}
