import { SelectField, FieldCaption } from '../../ui/primitives';
import { AppearanceColorField } from './AppearanceColorField';
import { pageAppearance, pageKeys, pageMaterials, pageDisplays, displayKey, housingKey, type PageKey } from './pageAppearance';
import type { AppearanceKey, AppearanceOptions } from './appearanceOptions';
import type { ThemeValues } from './customizerSettings';
import styles from './CustomizerPanel.module.css';

type Props={page:PageKey; showAll?:boolean; options:AppearanceOptions; values:ThemeValues; onChange:(key:AppearanceKey,value:string|number)=>void};
/** This exact editor is mounted in both the contextual and advanced views. */
export function PageAppearanceFields({page,options,values,onChange,showAll=false}:Props) {
  return <>
    <label className={styles.optionRow}>
      <FieldCaption>Material</FieldCaption>
      <SelectField aria-label={pageAppearance[page].label+' material'} value={options[page]} onChange={event=>onChange(page,event.target.value)}>
        {Object.entries(pageMaterials).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </SelectField>
    </label>
    {(showAll || options[page]==='device') && <>
      <AppearanceColorField setting={housingKey(page)} options={options} values={values} onChange={onChange} />
      <label className={styles.optionRow}><FieldCaption>Display</FieldCaption>
        <SelectField aria-label={pageAppearance[page].label+' display'} value={options[displayKey(page)]} onChange={event=>onChange(displayKey(page),event.target.value)}>
          {Object.entries(pageDisplays).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </SelectField>
      </label>
    </>}
  </>;
}
export function PageAppearancePicker({page,onPageChange,...props}:Props & {onPageChange:(page:PageKey)=>void}) {
  return <section aria-label="All page materials">
    <label className={styles.optionRow}><FieldCaption>Page</FieldCaption><SelectField aria-label="Page to customize" value={page} onChange={event=>onPageChange(event.target.value as PageKey)}>
      {pageKeys.map(key=><option key={key} value={key}>{pageAppearance[key].label}</option>)}
    </SelectField></label>
    <PageAppearanceFields page={page} {...props} showAll />
  </section>;
}
