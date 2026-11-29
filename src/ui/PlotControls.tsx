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
export function RangeHandle({className,...props}:ComponentPropsWithRef<'button'>) {
  return <button {...props} type="button" role="slider" className={[styles.rangeHandle,className].filter(Boolean).join(' ')} data-ui-owner="RangeHandle" data-ui-role="rangeHandle" />;
}
/** A two-dimensional coordinate input has a shared physical plane and handle.
 * Domain code specifies the coordinates and the meaning of each axis. */
export function CoordinatePlane({className,children,labels,...props}:ComponentPropsWithRef<'div'> & {labels:{high:string;low:string;left:string;right:string}}) {
  return <div {...props} className={[styles.plane,className].filter(Boolean).join(' ')} data-ui-owner="CoordinatePlane" data-ui-role="coordinatePlane">
    <span className={styles.horizontalAxis} aria-hidden="true" /><span className={styles.verticalAxis} aria-hidden="true" />
    <span className={`${styles.axisLabel} ${styles.highLabel}`} aria-hidden="true">{labels.high}</span>
    <span className={`${styles.axisLabel} ${styles.lowLabel}`} aria-hidden="true">{labels.low}</span>
    <span className={`${styles.axisLabel} ${styles.leftLabel}`} aria-hidden="true">{labels.left}</span>
    <span className={`${styles.axisLabel} ${styles.rightLabel}`} aria-hidden="true">{labels.right}</span>
    {children}
  </div>;
}
export function CoordinatePoint({placed,className,...props}:ComponentPropsWithRef<'button'> & {placed:boolean}) {
  return <button {...props} type="button" className={[styles.point,className].filter(Boolean).join(' ')} data-placed={placed?'true':'false'} data-ui-owner="CoordinatePoint" data-ui-role="coordinatePoint" />;
}

/** Graph pigment and marks are part of the display material, not the data. */
export function PlotLabel({kind='tick',...props}:ComponentPropsWithRef<'text'> & {kind?:'tick'|'title'|'empty'}) {
  return <text {...props} className={styles.plotLabel} data-plot-kind={kind} data-ui-owner="PlotLabel" />;
}
export function PlotRule({kind='grid',...props}:ComponentPropsWithRef<'line'> & {kind?:'grid'|'zero'|'annotation'|'cursor'|'today'|'density'}) {
  return <line {...props} className={styles.plotRule} data-plot-kind={kind} data-ui-owner="PlotRule" />;
}
export function PlotSeries({index,previous=false,...props}:ComponentPropsWithRef<'g'> & {index:number;previous?:boolean}) {
  return <g {...props} className={styles.plotSeries} data-series={index} data-previous={previous} data-ui-owner="PlotSeries" />;
}
export function PlotStroke({kind='series',...props}:ComponentPropsWithRef<'path'> & {kind?:'series'|'gap'|'missing'}) {
  return <path {...props} className={styles.plotStroke} data-plot-kind={kind} data-ui-owner="PlotStroke" />;
}
export function PlotDensity(props:ComponentPropsWithRef<'rect'>) {
  return <rect {...props} className={styles.plotDensity} data-ui-owner="PlotDensity" />;
}
export function PlotLegend(props:ComponentPropsWithRef<'div'>) {
  return <div {...props} className={styles.legend} data-ui-owner="PlotLegend" />;
}
export function PlotLegendItem({index,label,visible=true,onToggle}:{index:number;label:string;visible?:boolean;onToggle?:()=>void}) {
  const mark=<><i className={styles.legendMark} data-series={index} aria-hidden="true">{index===1?'■ ┄':index===2?'◆ ⋯':'● ━'}</i>{label}</>;
  return onToggle ? <Action material="quiet" aria-pressed={visible} onClick={onToggle} className={styles.legendToggle}>{mark}</Action> : <span>{mark}</span>;
}
export function RangeRail(props:ComponentPropsWithRef<'div'>) {return <div {...props} className={styles.rangeRail} data-ui-owner="RangeRail" />;}
export function RangeMark(props:ComponentPropsWithRef<'span'>) {return <span {...props} className={styles.rangeMark} data-ui-owner="RangeMark" />;}
export function RangeSelection(props:ComponentPropsWithRef<'div'>) {return <div {...props} className={styles.rangeSelection} data-ui-owner="RangeSelection" />;}
export function RangeLabels(props:ComponentPropsWithRef<'div'>) {return <div {...props} className={styles.rangeLabels} data-ui-owner="RangeLabels" />;}
