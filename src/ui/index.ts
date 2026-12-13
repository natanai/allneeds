// Feature-facing public UI API. Existing specialized implementations remain
// the owners of their actual interaction and geometry; do not wrap or clone.
export { PrintedRow, PrintedNote, StatusMark, SelectionMark, PageHeading, SectionHeading, LineIcon, VisibilityMark, DisclosurePanel, PointScale, WindowCaption, FieldCaption, CommandCopy, Surface, Action, ActionLink, ActionAnchor, ActionSample, Notice, TaskChoice, InfoAction, WritingArea, EditableText, WritingPlaceholder, CheckField, Field, HexField, WritingField, SelectField, ActionGroup, EmptyState, Readout, RadioChoice, SearchField, StepProgress, ReferenceLink, DisclosureTrigger, WordLabel, UndoNotice, MatchResult, MetricReading, CloseAction, Disclosure, ExpandAction, CheckStatusRow, NumberedGuide, TextRouteLink, HiddenField, FileField, writingHighlightNames, applyWritingHighlights } from './primitives';
export type { SurfaceRole, ActionRole, FieldRole, WritingHighlightName } from './primitives';
export { MagnetBoard, MagnetBoardSample, MagnetSpecimen, MagnetRow, CatalogMagnet, catalogMagnetItem, type MagnetBoardItem } from '../components/magnets/MagnetBoard';
export { IntensitySlider } from '../components/intensity/IntensitySlider';
export { EInkDisplay } from '../components/materials/EInkDisplay';
export { StrategyCard, StrategyCardTitle } from '../components/materials/StrategyCard';
export { SaveControl } from '../components/forms/SaveControl';
export { CatalogToolbar } from '../components/forms/CatalogToolbar';
export { ShuffleButton } from '../components/forms/ShuffleButton';
export { OverlayShell } from '../components/overlays/OverlayShell';
export { DisclosureRow } from '../components/disclosure/DisclosureRow';
export { InstrumentChoice } from './InstrumentChoice';
export { SwitchControl, PhysicsToggle } from '../components/magnets/PhysicsToggle';

export { CueRating } from './CueRating';

export { PageFrame, PageFrameBar, PageFrameDisplay, PageCustomizerAction } from './PageFrame';

export { PlotSurface, PlotTarget, PlotLink, PlotSector, PlotCategoryLabel, PlotHub, WheelMark, radialSectorPath, RangeTrack, RangeHandle, PlotLabel, PlotRule, PlotSeries, PlotStroke, PlotPoint, PlotBar, PlotSeriesGlyph, PlotReading, PlotDensity, PlotLegend, PlotLegendItem, RangeRail, RangeMark, RangeSelection, RangeLabels, CoordinatePlane, CoordinatePoint } from './PlotControls';

export { ColorSwatch } from './ColorSwatch';

export { BreadcrumbTrail, SkipLink, FloatingCustomizerAction, TaskDock, DockAction } from './NavigationChrome';

export { RangeReading } from './RangeReading';

export { ModalBackdrop } from './ModalBackdrop';
export { CommandGroup } from './CommandGroup';

export { StrategyDeck, StrategyDeckCard, StrategyDeckToolbar } from './StrategyDeck';
export { PageTurnSurface } from './PageTurnSurface';

export type { PlotCategoryTone } from './PlotControls';
