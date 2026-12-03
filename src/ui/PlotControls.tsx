import type { ComponentPropsWithRef, MouseEvent } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Action } from './primitives';
import styles from './PlotControls.module.css';

/** A plot's coordinate system remains in the caller. Its interaction surface
 * owns sizing, touch behavior and shared focus semantics. */
export function PlotSurface({interactive=false,className,...props}:ComponentPropsWithRef<'svg'> & {interactive?:boolean}) {
  return <svg {...props} className={[styles.plot,interactive && styles.interactive,className].filter(Boolean).join(' ')} data-ui-owner="PlotSurface" data-ui-role="plot" />;
}
/** A transparent SVG hit area is not a physical action button.
 * Keyboard activation deliberately has no pointer coordinate. */
export function PlotTarget({onActivate,className,...props}:Omit<ComponentPropsWithRef<'rect'>,'role'|'tabIndex'|'onClick'|'onKeyDown'> & {onActivate:(clientX?:number)=>void}) {
  return <rect {...props} role="button" tabIndex={0} data-ui-owner="PlotTarget" data-ui-role="plotTarget" className={[styles.target,className].filter(Boolean).join(' ')}
    onClick={(event:MouseEvent<SVGRectElement>)=>onActivate(event.clientX)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onActivate();}}} />;
}
/** React Router links inside SVG keep native SVG anchor semantics. */
export function PlotLink({className,...props}:LinkProps) {
  return <Link {...props} className={[styles.plotLink,className].filter(Boolean).join(' ')} data-ui-owner="PlotLink" data-ui-role="plotLink" />;
}
/** Timeline and range handles keep the parent's drag and keyboard policy. */
export function RangeTrack({className,...props}:ComponentPropsWithRef<'div'>) {
  return <div {...props} className={[styles.rangeTrack,className].filter(Boolean).join(' ')} data-ui-owner="RangeTrack" data-ui-role="rangeTrack" />;
}
export function RangeHandle({position,className,...props}:Omit<ComponentPropsWithRef<'button'>, 'style'> & {position:number}) {
  return <button {...props} style={{left:position+'%'}} type="button" role="slider" className={[styles.rangeHandle,className].filter(Boolean).join(' ')} data-ui-owner="RangeHandle" data-ui-role="rangeHandle" />;
}
/** A two-dimensional coordinate input has a shared physical plane and handle.
 * Domain code specifies the coordinates and the meaning of each axis. */
type Coordinates={valence:number;arousal:number};
function pointColor(valence: number, arousal: number) {
  const pleasant = (valence + 5) * 10;
  const activated = (arousal + 5) * 10;
  const low = `color-mix(in srgb, var(--quiet) ${100 - pleasant}%, var(--selection) ${pleasant}%)`;
  const high = `color-mix(in srgb, var(--action) ${100 - pleasant}%, var(--positive) ${pleasant}%)`;
  return `color-mix(in srgb, ${low} ${100 - activated}%, ${high} ${activated}%)`;
}
export function CoordinatePlane({className,children,labels,coordinates,style,...props}:ComponentPropsWithRef<'div'> & {labels:{high:string;low:string;left:string;right:string};coordinates?:Coordinates}) {
  return <div {...props} style={{...style,background:coordinates?pointColor(coordinates.valence,coordinates.arousal):undefined}} className={[styles.plane,className].filter(Boolean).join(' ')} data-ui-owner="CoordinatePlane" data-ui-role="coordinatePlane">
    <span className={styles.horizontalAxis} aria-hidden="true" /><span className={styles.verticalAxis} aria-hidden="true" />
    <span className={`${styles.axisLabel} ${styles.highLabel}`} aria-hidden="true">{labels.high}</span>
    <span className={`${styles.axisLabel} ${styles.lowLabel}`} aria-hidden="true">{labels.low}</span>
    <span className={`${styles.axisLabel} ${styles.leftLabel}`} aria-hidden="true">{labels.left}</span>
    <span className={`${styles.axisLabel} ${styles.rightLabel}`} aria-hidden="true">{labels.right}</span>
    {children}
  </div>;
}
export function CoordinatePoint({placed,className,coordinates,previewing=false,style,...props}:ComponentPropsWithRef<'button'> & {placed:boolean;coordinates?:Coordinates;previewing?:boolean}) {
  return <button {...props} style={{...style,...(coordinates?{left:`${(coordinates.valence+5)*10}%`,top:`${(5-coordinates.arousal)*10}%`,background:placed||previewing?pointColor(coordinates.valence,coordinates.arousal):'var(--surface-raised)'}:{})}} type="button" className={[styles.point,className].filter(Boolean).join(' ')} data-placed={placed?'true':'false'} data-ui-owner="CoordinatePoint" data-ui-role="coordinatePoint" />;
}

/** Graph pigment and marks are part of the display material, not the data. */
export function PlotLabel({kind='tick',...props}:ComponentPropsWithRef<'text'> & {kind?:'tick'|'title'|'empty'|'wheelTitle'}) {
  return <text {...props} className={styles.plotLabel} data-plot-kind={kind} data-ui-owner="PlotLabel" />;
}
export function PlotRule({kind='grid',...props}:ComponentPropsWithRef<'line'> & {kind?:'grid'|'zero'|'annotation'|'cursor'|'today'|'density'}) {
  return <line {...props} className={styles.plotRule} data-plot-kind={kind} data-ui-owner="PlotRule" />;
}
export function PlotSeries({index,previous=false,...props}:ComponentPropsWithRef<'g'> & {index:number;previous?:boolean}) {
  return <g {...props} className={styles.plotSeries} data-series={index} data-previous={previous} data-ui-owner="PlotSeries" />;
}
export function PlotStroke({kind='series',...props}:Omit<ComponentPropsWithRef<'path'>,'fill'|'stroke'|'strokeDasharray'> & {kind?:'series'|'gap'|'missing'}) {
  return <path {...props} className={styles.plotStroke} data-plot-kind={kind} data-ui-owner="PlotStroke" />;
}
/** The same shape identities identify points, the legend and inline readings. */
export function PlotPoint({index,cx,cy}:{index:number;cx:number;cy:number}){
  if(index===1)return <rect x={cx-3} y={cy-3} width={6} height={6} data-ui-owner="PlotPoint" data-ui-role="seriesPoint" data-series-shape="square"/>;
  if(index===2)return <path d={`M${cx},${cy-3} l3,3 -3,3 -3,-3 Z`} data-ui-owner="PlotPoint" data-ui-role="seriesPoint" data-series-shape="diamond"/>;
  return <circle cx={cx} cy={cy} r={3.2} data-ui-owner="PlotPoint" data-ui-role="seriesPoint" data-series-shape="circle"/>;
}
export function PlotBar({ordinal,...props}:Omit<ComponentPropsWithRef<'rect'>,'fillOpacity'|'fill'|'stroke'> & {ordinal:number}){
  return <rect {...props} fillOpacity={.32+ordinal*.12} data-ui-owner="PlotBar" data-ui-role="frequencyBar"/>;
}
export function PlotSeriesGlyph({index,pattern=false}:{index:number;pattern?:boolean}){
  return <i className={styles.legendMark} data-series={index} data-ui-owner="PlotSeriesGlyph" data-ui-role="seriesGlyph" aria-hidden="true">{index===1?'■':index===2?'◆':'●'}{pattern?(index===1?' ┄':index===2?' ⋯':' ━'):''}</i>;
}
export function PlotReading({index,label,value}:{index:number;label:string;value:string}){
  return <span className={styles.plotReading} data-series={index} data-ui-owner="PlotReading" data-ui-role="seriesReading" aria-label={label}>
    <PlotSeriesGlyph index={index}/><strong>{value}</strong>
  </span>;
}
export function PlotDensity(props:ComponentPropsWithRef<'rect'>) {
  return <rect {...props} className={styles.plotDensity} data-ui-owner="PlotDensity" />;
}
export function PlotLegend(props:ComponentPropsWithRef<'div'>) {
  return <div {...props} className={styles.legend} data-ui-owner="PlotLegend" />;
}
export function PlotLegendItem({index,label,visible=true,onToggle}:{index:number;label:string;visible?:boolean;onToggle?:()=>void}) {
  const mark=<><PlotSeriesGlyph index={index} pattern/>{label}</>;
  return onToggle ? <Action material="quiet" aria-pressed={visible} onClick={onToggle} className={styles.legendToggle}>{mark}</Action> : <span>{mark}</span>;
}
export function RangeRail(props:ComponentPropsWithRef<'div'>) {return <div {...props} className={styles.rangeRail} data-ui-owner="RangeRail" />;}
export function RangeMark({position, height, ...props}: Omit<ComponentPropsWithRef<'span'>, 'style'> & {position:number; height:number}) {
  return <span {...props} style={{left:position+'%', height}} className={styles.rangeMark} data-ui-owner="RangeMark" />;
}
export function RangeSelection({start, end, ...props}: Omit<ComponentPropsWithRef<'div'>, 'style'> & {start:number; end:number}) {
  return <div {...props} style={{left:start+'%', width:(end-start)+'%'}} className={styles.rangeSelection} data-ui-owner="RangeSelection" />;
}
export function RangeLabels(props:ComponentPropsWithRef<'div'>) {return <div {...props} className={styles.rangeLabels} data-ui-owner="RangeLabels" />;}

/** Categories have semantic palette sources, not ordinal hardcoded colors.
 * The small wheel mark and the actual plot use the same sector renderer. */
export const plotCategoryTones=['positive','selection','action','attention','mixed'] as const;
export type PlotCategoryTone=typeof plotCategoryTones[number];
export function radialSectorPath(center:number,innerRadius:number,outerRadius:number,start:number,end:number){
 const point=(radius:number,angle:number)=>({x:center+radius*Math.cos(angle),y:center+radius*Math.sin(angle)});
 const largeArc=end-start>Math.PI?1:0;
 const a=point(outerRadius,start),b=point(outerRadius,end),c=point(innerRadius,end),d=point(innerRadius,start);
 return `M ${a.x} ${a.y} A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${b.x} ${b.y} L ${c.x} ${c.y} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${d.x} ${d.y} Z`;
}
export function PlotSector({tone,...props}:Omit<ComponentPropsWithRef<'path'>,'fill'|'stroke'|'className'> & {tone:PlotCategoryTone}){
 return <path {...props} className={styles.categorySector} data-plot-category={tone} data-ui-owner="PlotSector" data-ui-role="plotSector"/>;
}
export function PlotCategoryLabel({tone,...props}:Omit<ComponentPropsWithRef<'text'>,'fill'|'className'> & {tone:PlotCategoryTone}){
 return <text {...props} className={styles.categoryLabel} data-plot-category={tone} data-ui-owner="PlotCategoryLabel" data-ui-role="plotCategoryLabel"/>;
}
export function PlotHub(props:Omit<ComponentPropsWithRef<'circle'>,'fill'|'stroke'|'className'>){
 return <circle {...props} className={styles.plotHub} data-ui-owner="PlotHub" data-ui-role="plotHub"/>;
}
export function WheelMark({className}: {className?:string}){
 const step=Math.PI*2/plotCategoryTones.length;
 return <PlotSurface className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  {plotCategoryTones.map((tone,i)=><PlotSector key={tone} tone={tone} d={radialSectorPath(50,16,46,-Math.PI/2+i*step,-Math.PI/2+(i+1)*step)}/>)}
  <PlotHub cx={50} cy={50} r={16}/>
 </PlotSurface>;
}
