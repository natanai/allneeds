import { createElement, useImperativeHandle, useLayoutEffect, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { normalizeHex } from '../features/customizer/colorDrag';
import { Link, type LinkProps } from 'react-router';
import roles from './roles.json';
import styles from './primitives.module.css';

export type SurfaceRole = keyof typeof roles.surface;
export type ActionRole = keyof typeof roles.action;
export type FieldRole = keyof typeof roles.field;
type SurfaceTag = 'div' | 'section' | 'article' | 'aside' | 'header' | 'footer' | 'form' | 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'fieldset' | 'output' | 'details';
type SurfaceProps<T extends SurfaceTag> = Omit<ComponentPropsWithRef<T>, 'as' | 'material'> & { as?: T; material: SurfaceRole };

/** The only ordinary surface renderer. Native semantics come from the
 * requested tag; visual identity comes from the canonical material role. */
export function Surface<T extends SurfaceTag = 'div'>({ as, material, ...props }: SurfaceProps<T>) {
  return createElement(as ?? 'div', { ...props, 'data-material-role': roles.surface[material], 'data-ui-owner': 'Surface', 'data-ui-role': material });
}
type ActionStyle = { material?: ActionRole; intent?: 'primary' | 'ordinary' | 'attention'; selectionTone?: 'selection' | 'action' | 'positive'; size?: 'normal' | 'icon' | 'caption' };
type ActionProps = ComponentPropsWithRef<'button'> & ActionStyle & { filterActive?: boolean };
function actionClass(material: ActionRole) { return material === 'command' ? styles.command : material === 'text' ? styles.textAction : material === 'quiet' ? styles.quietAction : styles.action; }
export function Action({ material = 'word', intent = 'ordinary', selectionTone = 'selection', size = 'normal', type = 'button', className, filterActive, ...props }: ActionProps) {
  return <button {...props} data-filter-active={filterActive || undefined}
    aria-description={props['aria-description'] ?? (filterActive ? 'Filter active' : undefined)}
    className={[actionClass(material),className].filter(Boolean).join(' ')} type={type} data-ui-size={size} data-material-role={roles.action[material]} data-ui-owner="Action" data-ui-role={material} data-ui-intent={intent} data-ui-selection-tone={selectionTone} />;
}
export function ActionLink({ material = 'word', intent = 'ordinary', selectionTone = 'selection', size = 'normal', className, ...props }: LinkProps & ActionStyle) {
  return <Link {...props} className={[actionClass(material),className].filter(Boolean).join(' ')} data-material-role={roles.action[material]} data-ui-owner="ActionLink" data-ui-role={material} data-ui-intent={intent} data-ui-size={size} data-ui-selection-tone={selectionTone} />;
}
type FieldProps<T extends 'input' | 'textarea' | 'select'> = ComponentPropsWithRef<T> & { material?: FieldRole };
export function Field({ material = 'recess', className, ...props }: FieldProps<'input'>) {
  return <input {...props} className={[material === 'writing' ? styles.writing : styles.field,className].filter(Boolean).join(' ')} data-material-role={roles.field[material]} data-ui-owner="Field" data-ui-role={material} />;
}
export function WritingField({ material = 'writing', className, autoGrow = false, ref, ...props }: FieldProps<'textarea'> & { autoGrow?: boolean }) {
  const field = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => field.current!, []);
  // Grow writing paper on edits, draft restoration and changes in available width.
  useLayoutEffect(() => {
    const input = field.current;
    if (!autoGrow || !input) return;
    const size = () => {
      if (!input.clientWidth) return;
      // Measure intrinsic text height rather than the stretched card body.
      input.style.flex = 'none';
      input.style.height = '0px';
      input.style.minHeight = '0px';
      const height = input.scrollHeight + input.offsetHeight - input.clientHeight;
      input.style.removeProperty('height');
      input.style.removeProperty('flex');
      input.style.minHeight = `${Math.max(128, height)}px`;
    };
    size();
    let previousWidth = input.clientWidth;
    const observer = new ResizeObserver(() => {
      if (input.clientWidth !== previousWidth) { previousWidth = input.clientWidth; size(); }
    });
    observer.observe(input);
    return () => observer.disconnect();
  }, [autoGrow, props.value]);

  return <textarea {...props} ref={field} className={[styles.writing,className].filter(Boolean).join(' ')} data-material-role={roles.field[material]} data-ui-owner="WritingField" data-ui-role={material} />;
}
export function SelectField({ material = 'recess', className, ...props }: FieldProps<'select'>) {
  return <select {...props} className={[styles.field,className].filter(Boolean).join(' ')} data-material-role={roles.field[material]} data-ui-owner="SelectField" data-ui-role={material} />;
}
/** Transitional assembly for existing choice rows. Child actions must still
 * use Action to graduate from the audit; a parent marker does not certify them. */
export function ActionGroup({ material = 'word', ...props }: ComponentPropsWithRef<'div'> & { material?: ActionRole }) {
  return <div {...props} data-material-controls={material === 'key' ? 'keys' : 'words'} data-ui-owner="ActionGroup" data-ui-role={material} />;
}

/** Catalog searches with no matches use the same paper status surface. */
export function EmptyState({ className, ...props }: ComponentPropsWithRef<'p'>) {
  return <Surface as="p" material="paper" role="status" {...props} className={[styles.emptyState, className].filter(Boolean).join(' ')} />;
}

/** Ordinary anchors retain native browser behavior, including mail and downloads. */
export function ActionAnchor({ material = 'word', intent = 'ordinary', selectionTone = 'selection', size = 'normal', className, ...props }: ComponentPropsWithRef<'a'> & ActionStyle) {
  return <a {...props} className={[actionClass(material), className].filter(Boolean).join(' ')} data-material-role={roles.action[material]} data-ui-owner="ActionAnchor" data-ui-role={material} data-ui-intent={intent} data-ui-size={size} data-ui-selection-tone={selectionTone} />;
}

/** Feedback uses semantic urgency and the editable palette. */
export function Notice({ tone = 'neutral', className, ...props }: ComponentPropsWithRef<'p'> & { tone?: 'neutral' | 'success' | 'warning' | 'error' }) {
  return <Surface as="p" material="status" role={tone === 'error' ? 'alert' : 'status'} data-status={tone} {...props} className={[styles.notice, className].filter(Boolean).join(' ')} />;
}

/** Hexadecimal color entry is a short, fixed-format native field, not a new palette. */
export function HexField({ className, onCommit, onBlur, onKeyDown, defaultValue, ...props }: Omit<FieldProps<'input'>, 'type' | 'material'> & { onCommit?: (value:string)=>void }) {
  // Enter is an explicit commit, not a request for the browser to happen
  // to dispatch blur. Pointer/Tab blur uses the same normalization.
  const lastCommitted=useRef(normalizeHex(String(defaultValue??'')));
  const commit=(input:HTMLInputElement)=>{
    if(!onCommit)return;
    const value=normalizeHex(input.value);
    if(!value){input.value=lastCommitted.current??'';return;}
    input.value=value;
    if(value===lastCommitted.current)return;
    lastCommitted.current=value;onCommit(value);
  };
  return <Field {...props} defaultValue={defaultValue} type="text" maxLength={7} className={[styles.hexField, className].filter(Boolean).join(' ')}
    onBlur={event=>{commit(event.currentTarget);onBlur?.(event);}}
    onKeyDown={event=>{
      onKeyDown?.(event);
      if(onCommit&&event.key==='Enter'&&!event.defaultPrevented){
        event.preventDefault();commit(event.currentTarget);event.currentTarget.blur();
      }
    }} />;
}

/** A noninteractive sample uses the exact same action recipe as a real action. */
export function ActionSample({ material = 'word', className, ...props }: ComponentPropsWithRef<'span'> & { material?: ActionRole }) {
  return <span {...props} className={[actionClass(material), styles.actionSample, className].filter(Boolean).join(' ')} data-material-role={roles.action[material]} data-ui-owner="ActionSample" data-ui-role={material} />;
}

/** Native checkboxes are for agreement/selection, not the persistent switch. */
export function CheckField({ className, ...props }: Omit<ComponentPropsWithRef<'input'>, 'type'>) {
  return <input {...props} type="checkbox" className={[styles.checkField,className].filter(Boolean).join(' ')} data-ui-owner="CheckField" data-ui-role="checkbox" />;
}

/** A described choice between tasks uses the same navigation word stock. */
export function TaskChoice({ title, description, descriptionId, className, material='word', ...props }: Omit<ActionProps,'title'|'children'|'size'> & { title:string; description:string; descriptionId:string }) {
  return <Action {...props} material={material} className={[styles.taskChoice,className].filter(Boolean).join(' ')} aria-label={props['aria-label'] ?? title} aria-describedby={descriptionId}>
    <CommandCopy purpose="task" title={title} description={description} descriptionId={descriptionId} />
    <LineIcon name="forward" className={styles.choiceArrow} />
  </Action>;
}

/** Identical help affordance across forms, check-in and research screens. */
export function InfoAction(props: Omit<ActionProps,'children'|'material'|'size'>) {
  return <Action {...props} material="quiet" size="icon"><LineIcon name="info" /></Action>;
}

/** Annotated rich text keeps native editing semantics and one material face. */
export function WritingArea({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <Surface material="writingField" {...props} className={[styles.writingArea,className].filter(Boolean).join(' ')} />;
}
export function EditableText({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div {...props} role="textbox" aria-multiline="true" contentEditable className={[styles.editableText,className].filter(Boolean).join(' ')} data-ui-owner="EditableText" data-ui-role="writingText" />;
}

/** Named writing marks are painted by EditableText, not by a route's
 * stylesheet. Callers classify evidence and supply native ranges; the
 * shared writing renderer owns the registration and material vocabulary.
 * Preserve registry identifiers for compatibility with existing editors. */
export const writingHighlightNames = [
  'observation-formula', 'observation-feeling', 'observation-need',
  'observation-faux-feeling', 'observation-guidance', 'observation-cue',
  'observation-active',
] as const;
export type WritingHighlightName = typeof writingHighlightNames[number];
export function applyWritingHighlights(buckets: ReadonlyMap<WritingHighlightName, readonly Range[]>) {
  if (typeof CSS === 'undefined' || !CSS.highlights || typeof Highlight === 'undefined') return undefined;
  writingHighlightNames.forEach(name => {
    const ranges = buckets.get(name) ?? [];
    if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges));
    else CSS.highlights.delete(name);
  });
  return () => writingHighlightNames.forEach(name => CSS.highlights.delete(name));
}

/** A numeric or textual instrument reading, never an editable field. */
export function Readout({ className, active = false, variant = 'display', ...props }: ComponentPropsWithRef<'output'> & { active?: boolean; variant?: 'display'|'compact' }) {
  return <Surface as="output" material="readout" {...props} data-active={active ? 'true' : undefined} data-readout-variant={variant} className={[styles.readout,className].filter(Boolean).join(' ')} />;
}

/** Native single-choice semantics; segment, point and row are geometry, not themes. */
export function RadioChoice({ label, variant = 'segment', className, leading, count, ...props }: Omit<ComponentPropsWithRef<'input'>, 'type'> & { label: string; variant?: 'segment' | 'point' | 'row'; leading?: ReactNode; count?: number }) {
  return <label className={[styles.radioChoice,className].filter(Boolean).join(' ')} data-ui-variant={variant}>
    <input {...props} type="radio" aria-label={props['aria-label'] ?? label} aria-description={props['aria-description'] ?? (count !== undefined ? String(count) : undefined)} data-ui-owner="RadioChoice" data-ui-role="radio" />
    <span aria-hidden="true">{variant === 'row' ? <>{leading}<span>{label}</span>{count !== undefined && <span className={styles.radioCount}>{count}</span>}</> : label}</span>
  </label>;
}

/** Every search has the same field, icon and accessible name. */
export function SearchField({ label, className, ...props }: Omit<FieldProps<'input'>,'type'|'material'> & { label:string }) {
  return <label className={[styles.searchField,className].filter(Boolean).join(' ')} data-ui-owner="SearchField" data-ui-role="search">
    <LineIcon name="search" />
    <Field {...props} material="recess" type="search" aria-label={label} autoComplete="off" />
  </label>;
}
/** Step state is visible through shape and text as well as pigment. */
export function StepProgress({ labels, step, label, compact = false }: { labels:readonly string[]; step:number; label:string; compact?:boolean }) {
  return <div className={styles.stepProgress} data-ui-owner="StepProgress" data-ui-role="progress" data-progress-compact={compact || undefined} role="progressbar" aria-label={label} aria-valuemin={1} aria-valuemax={labels.length} aria-valuenow={step} style={{ gridTemplateColumns:`repeat(${labels.length}, minmax(0, 1fr))` }}>
    {labels.map((name,index) => <span key={name} data-active={index+1 <= step ? 'true' : undefined} data-current={index+1 === step ? 'true' : undefined}><i aria-hidden="true">{index+1}</i><small>{name}</small></span>)}
  </div>;
}

/** Citation and prose links retain their inline text geometry. */
export function ReferenceLink({ className, numbered=false, ...props }: ComponentPropsWithRef<'a'> & {numbered?:boolean}) {
  return <a {...props} className={[styles.referenceLink,className].filter(Boolean).join(' ')} data-ui-owner="ReferenceLink" data-ui-role="reference" data-reference-numbered={numbered?'true':undefined} />;
}
/** Native summary keeps browser disclosure behavior. */
export function DisclosureTrigger({ variant = 'word', className, children, ...props }: ComponentPropsWithRef<'summary'> & { variant?: 'word'|'row'|'icon' }) {
  return <summary {...props} className={[variant === 'word' ? styles.action : variant === 'icon' ? styles.quietAction : styles.disclosureRow,styles.disclosure,className].filter(Boolean).join(' ')} data-ui-owner="DisclosureTrigger" data-ui-role="disclosure" data-ui-variant={variant} data-ui-size={variant === 'icon' ? 'icon' : undefined} data-material-role={variant === 'word' ? 'word' : undefined}>
    {children}{variant !== 'icon' ? <span aria-hidden="true" className={styles.disclosureMark} /> : null}
  </summary>;
}

/** Recorded words and clues are physical labels, not actionable magnets. */
export function WordLabel({className,emphasis='ordinary',...props}:ComponentPropsWithRef<'span'> & {emphasis?:'ordinary'|'primary'}) {
  return <span {...props} className={[styles.wordLabel,className].filter(Boolean).join(' ')} data-ui-owner="WordLabel" data-ui-role="wordLabel" data-label-emphasis={emphasis} />;
}
/** Recoverable changes use the same status material as ordinary notices. */
export function UndoNotice({children,onUndo,className}: {children:React.ReactNode;onUndo:()=>void;className?:string}) {
  return <Surface material="status" role="status" data-status="warning" className={[styles.undoNotice,className].filter(Boolean).join(' ')}><span>{children}</span><Action material="text" onClick={onUndo}>Undo</Action></Surface>;
}

/** A result can link to evidence or remain a printed reading. Its score
 * never becomes a selected state simply because it ranks first. */
export function MatchResult({title,description,reading,leading=false,to,className}: {title:string;description:string;reading:string;leading?:boolean;to?:string;className?:string}) {
  const classes=[styles.matchResult,className].filter(Boolean).join(' ');
  const content=<><span className={styles.matchIdentity}><strong>{title}</strong><small>{description}</small></span><Readout className={styles.matchReading}>{reading}</Readout></>;
  return to
    ? <ActionLink material="command" to={to} className={classes} data-result-leading={leading?'true':undefined}>{content}</ActionLink>
    : <Surface material="printedSection" className={classes} data-result-leading={leading?'true':undefined}>{content}</Surface>;
}

/** A labeled reading uses the same readout stock as a single score, with a
 * value-first arrangement appropriate for a summary, not a clickable card. */
export function MetricReading({value,label,className}: {value:React.ReactNode;label:React.ReactNode;className?:string}) {
  return <Surface as="article" material="readout" className={[styles.metricReading,className].filter(Boolean).join(' ')}><strong>{value}</strong><span>{label}</span></Surface>;
}

/** A dismiss key always has one visible glyph and an explicit accessible label. */
export function CloseAction(props:Omit<ActionProps,'children'|'size'|'material'> & {'aria-label':string}) {
  return <Action {...props} material="key" size="icon" className={[styles.closeAction,props.className].filter(Boolean).join(' ')}><LineIcon name="close" /></Action>;
}

/** The native disclosure owns open state and keyboard semantics; the
 * separately selectable trigger determines the role of its visual face. */
export function Disclosure({className,stock='plain',edge='none',...props}:ComponentPropsWithRef<'details'> & {stock?:'plain'|'paper';edge?:'none'|'start'|'block'}) {
  return <details {...props} className={[styles.disclosureRoot,stock==='paper'?styles.disclosurePanel:'',className].filter(Boolean).join(' ')} data-material-role={stock==='paper'?'paper':undefined} data-disclosure-edge={edge} data-ui-owner="Disclosure" data-ui-role="disclosureContainer" />;
}
/** Inline navigation is prose, not a word magnet or an action key. */
export function TextRouteLink({className,...props}:LinkProps) {
  return <Link {...props} className={[styles.referenceLink,className].filter(Boolean).join(' ')} data-ui-owner="TextRouteLink" data-ui-role="reference" />;
}
/** Submission metadata has no visual control. A real native form input
 * remains necessary for FormData, disabled state and the form reference. */
export function HiddenField(props:Omit<ComponentPropsWithRef<'input'>,'type'>) {
  return <input {...props} type="hidden" data-ui-owner="HiddenField" data-ui-role="submissionMetadata" />;
}
export function FileField(props:Omit<ComponentPropsWithRef<'input'>,'type'|'value'>) {
  return <input {...props} type="file" data-ui-owner="FileField" data-ui-role="file" />;
}

/** Ordered instructions share a single printed list, including the editable step presentation. */
export function NumberedGuide({items,className,...props}:Omit<ComponentPropsWithRef<'ol'>,'children'> & {items:readonly {label:string;note:string}[]}) {
  return <ol {...props} className={[styles.numberedGuide,className].filter(Boolean).join(' ')} data-ui-owner="NumberedGuide" data-ui-role="orderedGuide">{items.map((item,index)=><li key={item.label}><span aria-hidden="true">{index+1}</span><div><strong>{item.label}</strong><small>{item.note}</small></div></li>)}</ol>;
}

/** A controlled disclosure uses the same visible mark as a native summary. */
export function ExpandAction({children,...props}:ActionProps & {'aria-expanded':boolean}) {
  return <Action {...props}>{children}<span aria-hidden="true" className={styles.disclosureMark}/></Action>;
}

/** A printed ledger row has no independent housing; it uses the stock and
 * rule of its surrounding sheet. Coverage tones describe data, not selection. */
export function PrintedRow<T extends 'article'|'li' = 'article'>({as, tone='neutral',targetable=false,className,...props}:Omit<ComponentPropsWithRef<T>,'as'> & {as?:T;tone?:'neutral'|'covered'|'missing';targetable?:boolean}){
  return createElement(as??'article',{...props,className:[styles.printedRow,className].filter(Boolean).join(' '),'data-ui-owner':'PrintedRow','data-ui-role':'printedRow','data-row-tone':tone,'data-row-targetable':targetable?'true':undefined});
}

/** Printed annotations and status copy have one type/ink recipe. Unlike
 * field captions, these preserve ordinary sentence case. */
export function PrintedNote<T extends 'p'|'span'|'small'|'time'|'caption'|'blockquote' = 'p'>({as,size='small',className,...props}:Omit<ComponentPropsWithRef<T>,'as'|'size'> & {as?:T;size?:'body'|'small'|'caption'}){
  return createElement(as??'p',{...props,className:[styles.printedNote,className].filter(Boolean).join(' '),'data-ui-owner':'PrintedNote','data-ui-role':size+'Note','data-note-size':size});
}

/** A status check reports detected evidence; it is not a checkbox the user toggles. */
export function StatusMark({complete,shape='square'}:{complete:boolean;shape?:'square'|'round'}){
  return <span className={styles.statusMark} aria-hidden="true" data-ui-owner="StatusMark" data-ui-role="statusMark" data-complete={complete} data-status-shape={shape}>{complete?'✓':''}</span>;
}
/** Passive, dimension-stable confirmation. The containing control owns the
 * native choice semantics; the shared mark is never independently clickable. */
export function SelectionMark({ selected, variant = 'decision', compact = false, stockInk = false, boxed = false }: {
  selected: boolean; variant?: 'decision' | 'magnet' | 'option'; compact?: boolean; stockInk?: boolean; boxed?: boolean;
}) {
  return <span className={styles.selectionMark} aria-hidden="true" data-ui-owner="SelectionMark" data-ui-role="selectionMark"
    data-selection-variant={variant} data-selection-compact={compact || undefined} data-selection-stock-ink={stockInk || undefined}
    data-selection-boxed={boxed || undefined} data-selected={selected}>
    {boxed ? selected && <LineIcon name="check" /> : variant === 'option' && !selected ? null : '✓'}
  </span>;
}

export function CheckStatusRow({ complete, label, onHelp }: { complete: boolean; label: string; onHelp: () => void }) {
  return <div className={styles.checkStatusRow} data-ui-owner="CheckStatusRow" data-ui-role="checkStatus" data-complete={complete} role="listitem">
    <span aria-hidden="true">{complete ? '●' : '·'}</span>
    <span className={styles.checkStatusLabel}>
      {label}
      {complete && <span className="visually-hidden">Pattern recognized</span>}
    </span>
    <InfoAction onClick={onHelp} aria-label={`About ${label}`} />
  </div>;
}

/** Ordinary route title. Optional paper stock does not change the type recipe. */
export function PageHeading({ className, stock = 'plain', purpose = 'page', ...props }: ComponentPropsWithRef<'h1'> & { stock?: 'plain' | 'paper'; purpose?: 'page' | 'intro' | 'step' }) {
  const role=purpose==='intro'?'workflowIntroHeading':purpose==='step'?'workflowStepHeading':'pageHeading';
  return <h1 {...props} className={[styles.pageHeading,className].filter(Boolean).join(' ')} data-ui-owner="PageHeading" data-ui-role={role} data-material-role={stock==='paper'?roles.surface.paperHeading:undefined} />;
}

/** Section and subsection headings share editable type, not page-local paint.
 * The native heading level preserves the document hierarchy. */
export function SectionHeading({ as: Tag = 'h2', className, purpose = 'section', ...props }: ComponentPropsWithRef<'h2'> & { as?: 'h2' | 'h3' | 'h4'; purpose?: 'section' | 'group' | 'dialog' | 'alert' }) {
  const role=purpose==='group'?'groupHeading':purpose==='dialog'?'dialogHeading':purpose==='alert'?'alertHeading':Tag==='h2'?'sectionHeading':'subsectionHeading';
  return <Tag {...props} className={[styles.sectionHeading,className].filter(Boolean).join(' ')} data-ui-owner="SectionHeading" data-ui-role={role} />;
}

/** Rich-text placeholder uses the same contextual ink as native writing. */
export function WritingPlaceholder({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div {...props} aria-hidden="true" className={[styles.writingPlaceholder,className].filter(Boolean).join(' ')} data-ui-owner="WritingPlaceholder" data-ui-role="writingPlaceholder" />;
}

/** One contextual monochrome line-art renderer for interface affordances.
 * Geometry is named, never copied into a feature-local SVG. Artwork and
 * data plots are distinct roles and do not use this renderer. */
const lineGlyphs = {
  check: <path d="m3.5 12 5.5 5.5 11.5-12" strokeWidth="3.5" />,
  add: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  pulse: <path d="M2 12h4l3-6 4 12 3-6h6" />,
  forward: <path d="m9 5 7 7-7 7" />,
  down: <path d="m5 9 7 7 7-7" />,
  up: <path d="m5 15 7-7 7 7" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  home: <path d="M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-5v-6h-5v6h-5A1.5 1.5 0 0 1 3 19.5z" fill="currentColor" stroke="none" />,
  settings: <><path d="M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9" /><circle cx="8" cy="6" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="10" cy="18" r="2" /></>,
  'back': <><path d="m15 18-6-6 6-6" /></>,
  'close': <><path d="m6 6 12 12M18 6 6 18" /></>,
  'info': <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5" /><circle cx="12" cy="8" r=".85" fill="currentColor" stroke="none" /></>,
  'filter': <path d="M3 5h18M6.5 12h11M10 19h4" strokeLinecap="round" />,
  'search': <><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></>,
  'body': <><circle cx="12" cy="5" r="2.5" /><path d="M9 10c0-1.7 1.3-3 3-3s3 1.3 3 3v4l2 6M9 10v4l-2 6M9 13h6" /></>,
  'shape': <><path d="M4 16c2-8 5-10 8-4s5 4 8-4" /><circle cx="4" cy="16" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="20" cy="8" r="1.5" /></>,
  'copy': <><rect x="8" y="8" width="11" height="11" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
  'speak': <><path d="M4 10v4h4l5 4V6L8 10H4Z" /><path d="M16 9c1.3 1.6 1.3 4.4 0 6M19 6c3.3 3.3 3.3 8.7 0 12" /></>,
  'stop': <><rect x="6" y="6" width="12" height="12" rx="1" /></>,
  'reset': <><path d="M4 4v6h6M5.5 16a8 8 0 1 0 .5-9l-2 3" /></>,
  'pin': <><path d="M9 3h6l-1 5 4 4v2H6v-2l4-4-1-5M12 14v7" /></>,
  'pin-off': <><path d="M9 3h6l-1 5 4 4v2H6v-2l4-4-1-5M12 14v7" /><path d="M4 4l16 16" /></>,
  'preset': <><path d="m12 3 1.1 3.2L16 7.5l-2.9 1.3L12 12l-1.1-3.2L8 7.5l2.9-1.3L12 3Z" /> <path d="m18 13 .8 2.2L21 16l-2.2.8L18 19l-.8-2.2L15 16l2.2-.8L18 13Z" /> <path d="m6 13 .7 1.8 1.8.7-1.8.7L6 18l-.7-1.8-1.8-.7 1.8-.7L6 13Z" /></>,
  'corners': <><path d="M4 10V8a4 4 0 0 1 4-4h2" /> <path d="M14 4h2a4 4 0 0 1 4 4v2" /> <path d="M20 14v2a4 4 0 0 1-4 4h-2" /> <path d="M10 20H8a4 4 0 0 1-4-4v-2" /></>,
  'palette': <><circle cx="8" cy="8" r="2" /> <circle cx="16" cy="8" r="2" /> <circle cx="8" cy="16" r="2" /> <circle cx="16" cy="16" r="2" /></>,
  'navigation': <><rect x="4" y="5" width="16" height="4" rx="2" /> <rect x="4" y="11" width="7" height="4" rx="2" /> <rect x="13" y="11" width="7" height="4" rx="2" /> <rect x="4" y="17" width="16" height="2" rx="1" /></>,
  'device': <><rect x="7" y="3" width="10" height="18" rx="2.2" /> <path d="M10 17.5h4" /></>,
  'tilt': <><rect x="7" y="3" width="10" height="18" rx="2.2" /> <path d="M10 17.5h4" /> <path d="M4.5 8.5 3 10l1.5 1.5M19.5 8.5 21 10l-1.5 1.5" /></>,
  'public': <><circle cx="12" cy="12" r="8.5" /><path d="M3.8 12h16.4M12 3.5c2.2 2.3 3.4 5.2 3.4 8.5S14.2 18.2 12 20.5M12 3.5C9.8 5.8 8.6 8.7 8.6 12s1.2 6.2 3.4 8.5" /></>,
  'followers': <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.3" /><path d="M3.5 19c.6-3.4 2.6-5.2 5.5-5.2s4.9 1.8 5.5 5.2M14 14.8c.7-.5 1.6-.8 2.6-.8 2.1 0 3.5 1.3 3.9 3.8" /></>,
  'private': <><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  'hidden': <><path d="M3 3l18 18M10.6 5.2A10 10 0 0 1 12 5c5.2 0 8.6 4.2 9.5 6-.4.8-1.3 2.1-2.6 3.3M6.2 6.4C4.3 7.7 3.1 9.6 2.5 11c.9 1.8 4.3 6 9.5 6 1 0 1.9-.2 2.7-.5M9.8 9.8A3.1 3.1 0 0 0 14.2 14.2" /></>,
  'refresh': <path d="M20 6v5h-5M4 18v-5h5M6.1 8.2A7 7 0 0 1 18.8 7L20 11M4 13l1.2 4A7 7 0 0 0 17.9 15.8" />,
  'edit': <path d="m4 16-.8 4 4-.8L18.5 8 16 5.5 4 16Z" />,
  'list': <><rect x="4" y="3" width="16" height="4.5" rx="1.25"/><rect x="4" y="9.75" width="16" height="4.5" rx="1.25"/><rect x="4" y="16.5" width="16" height="4.5" rx="1.25"/></>,
  'folder': <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />,
  'stack': <><rect x="7" y="3" width="13" height="14" rx="1.5"/><rect x="5" y="5" width="13" height="14" rx="1.5"/><rect x="3" y="7" width="13" height="14" rx="1.5"/></>,
  'orientation': <><path d="M7.5 9.5a5 5 0 0 1 8.8-2.7L18 8.5" /> <path d="M18 5v3.5h-3.5" /> <rect x="8.2" y="11" width="7.6" height="7" rx="1.5" /> <path d="M10 11V9.8a2 2 0 0 1 4 0V11" /></>,
} as const;
export type LineIconName=keyof typeof lineGlyphs;
export function LineIcon({name,detail=false,spinning=false,className}: {name:LineIconName;detail?:boolean;spinning?:boolean;className?:string}) {
  return <svg className={[styles.lineIcon,className].filter(Boolean).join(' ')} viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-ui-owner="LineIcon" data-ui-role={detail?'detailGlyph':'lineGlyph'} data-glyph={name} data-spinning={spinning?'true':undefined}>{lineGlyphs[name]}</svg>;
}

/** Visibility is a passive status, not a clickable button or selection state.
 * One face and symbol vocabulary across the feed, saved cards and composer. */
const visibilityNames={public:'Public',followers:'Followers',private:'Private',hidden:'Hidden'} as const;
export function VisibilityMark({visibility,variant='icon',label}: {visibility:keyof typeof visibilityNames;variant?:'icon'|'label';label?:string}) {
  const text=visibilityNames[visibility];
  return <span className={styles.visibilityMark} data-ui-owner="VisibilityMark" data-ui-role="visibilityStatus" data-visibility={visibility} data-visibility-variant={variant}
    role={variant==='icon'?'img':undefined} aria-label={variant==='icon'?(label??text):undefined} title={label??text}>
    {variant==='icon'?<LineIcon name={visibility}/>:text}
  </span>;
}

/** Nonmodal disclosure content shares the paper stock and material edge.
 * Placement, size and the actual disclosure state remain feature geometry. */
export function DisclosurePanel({as='div',stock,className,...props}:ComponentPropsWithRef<'div'> & {as?:'div'|'aside'; stock?:'folder'}) {
  return <Surface as={as} material="paper" data-paper-stock={stock} {...props} className={[styles.disclosurePanel,className].filter(Boolean).join(' ')} />;
}

/** A discrete optional coordinate rating is distinct from a continuous
 * intensity slider. Every point is a native radio, with one shared rail,
 * keyboard focus, optional explanation and explicit no-answer action. */
const defaultScalePoints=[0,.25,.5,.75,1] as const;
export function PointScale({id,label,low,high,help,value,onChange,points=defaultScalePoints}: {id:string;label:string;low:string;high:string;help?:string;value?:number;onChange:(value:number|undefined)=>void;points?:readonly number[]}) {
  const selected=points.indexOf(value??-1);
  return <fieldset className={styles.pointScale} data-ui-owner="PointScale" data-ui-role="discreteRating" aria-labelledby={id+'-label'}>
    <legend><span id={id+'-label'}>{label}</span>{help?<Disclosure>
      <DisclosureTrigger variant="icon" aria-label={'About '+label}><LineIcon name="info"/></DisclosureTrigger><p>{help}</p>
    </Disclosure>:null}</legend>
    <div className={styles.pointPositions} style={{gridTemplateColumns:'repeat('+points.length+',minmax(0,1fr))'}}>
      {points.map((position,index)=><RadioChoice key={position} variant="point" label={String(index+1)} name={id}
        aria-label={label+': position '+(index+1)+' of '+points.length} aria-describedby={id+'-endpoints'}
        value={position} checked={value===position} onChange={()=>onChange(position)}/>)}
    </div>
    <Readout className={styles.pointSelection} aria-live="polite" active={selected>=0}>{value===undefined?'No rating selected':selected<0?'Previous rating retained':'Selected: '+(selected+1)+' of '+points.length}</Readout>
    <div id={id+'-endpoints'} className={styles.pointEndpoints}><span>{low}</span>{' '}<span>{high}</span></div>
    <Action className={styles.pointClear} onClick={()=>onChange(undefined)}>Not sure</Action>
  </fieldset>;
}

/** All window headers share material paint; callsites own layout only. */
export function WindowCaption({className,variant='ordinary',...props}:ComponentPropsWithRef<'header'> & {variant?:'ordinary'|'alert'|'navigation'}) {
  return <header {...props} className={[styles.windowCaption,className].filter(Boolean).join(' ')} data-window-caption="" data-ui-owner="WindowCaption" data-ui-role="windowCaption" data-caption-variant={variant} />;
}

/** Shared printed captions retain native label association and editable type. */
export function FieldCaption({as='span',className,variant='field',...props}:Omit<ComponentPropsWithRef<'label'>,'ref'> & {as?:'span'|'label';variant?:'field'|'section'}) {
  return createElement(as,{...props,className:[styles.fieldCaption,className].filter(Boolean).join(' '),'data-ui-owner':'FieldCaption','data-ui-role':variant==='section'?'sectionCaption':'fieldCaption'});
}

/** A described control's copy is one renderer; hierarchy follows its
 * functional purpose, not the route on which it appears. */
export function CommandCopy({title,description,descriptionId,purpose='command'}:{title:ReactNode;description?:ReactNode;descriptionId?:string;purpose?:'command'|'task'|'disclosure'}) {
  return <span className={styles.commandCopy} data-ui-owner="CommandCopy" data-ui-role={purpose+'Copy'}>
    <strong>{title}</strong>{description!=null?<span id={descriptionId}>{description}</span>:null}
  </span>;
}
