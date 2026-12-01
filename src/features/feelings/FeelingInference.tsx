import { useEffect, useMemo, useRef, useState } from 'react';
import { Action, ActionLink, Surface, ReferenceLink, RangeReading, WordLabel, ExpandAction, SectionHeading, PrintedNote, FieldCaption, CommandCopy } from '../../ui';

import { OverlayShell } from '../../components/overlays/OverlayShell';
import { ALEXITHYMIA_SUPPORT_LABEL } from '../../data/productLanguage';
import {
  collectFeelingEvidence,
  formatZoneLabel,
  normalizeIntensityBand,
  type FeelingBodyCue,
  type FeelingInferenceEntry,
  type ZoneSuggestion,
} from './feelingInferenceModel';
import styles from './FeelingInference.module.css';

const arousalLabels: Record<string, string> = {
  high: 'High energy',
  medium: 'Moderate energy',
  low: 'Low energy',
};

type FeelingInferenceProps = {
  entry: FeelingInferenceEntry;
  feelingKey: string;
  feelingTitle: string;
  zoneSuggestions?: Record<string, ZoneSuggestion>;
};

function groupBodyCues(cues: FeelingBodyCue[]) {
  const groups = new Map<string, { label: string; cues: FeelingBodyCue[] }>();
  cues.forEach((cue) => {
    const group = groups.get(cue.regionId) ?? { label: cue.regionLabel, cues: [] };
    group.cues.push(cue);
    groups.set(cue.regionId, group);
  });
  return [...groups.entries()].map(([id, group]) => ({ id, ...group }));
}

function IntensityDisplay({ cue }: { cue: FeelingBodyCue }) {
  const band = normalizeIntensityBand(cue.intensityBand);
  const energyLabel = cue.arousal ? arousalLabels[cue.arousal] : '';
  const rangeLabel = band ? `${band[0]}–${band[1]} / 10` : '';
  const label = [energyLabel, rangeLabel].filter(Boolean).join(' · ') || 'Intensity varies';
  return <RangeReading label={label} range={band ?? undefined} aria-label={band ? `Typical intensity ${band[0]} to ${band[1]} on a 0 to 10 scale.` : undefined} />;
}

export function FeelingInference({
  entry,
  feelingKey,
  feelingTitle,
  zoneSuggestions = {},
}: FeelingInferenceProps) {
  const [expanded, setExpanded] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const groups = useMemo(() => groupBodyCues(entry.bodyCues ?? []), [entry.bodyCues]);
  const evidence = useMemo(
    () => collectFeelingEvidence(entry, feelingKey),
    [entry, feelingKey],
  );
  const panelId = `feeling-inference-${feelingKey}`;
  const evidenceTitleId = `feeling-inference-evidence-${feelingKey}`;

  useEffect(() => {
    setExpanded(false);
    setEvidenceOpen(false);
  }, [feelingKey]);

  function togglePanel() {
    const next = !expanded;
    setExpanded(next);
    if (next) {
      window.requestAnimationFrame(() => {
        panelRef.current?.focus({ preventScroll: true });
        panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  return (
    <section className={styles.wrapper} aria-label={`${ALEXITHYMIA_SUPPORT_LABEL} for ${feelingTitle}`}>
      <ExpandAction
        className={styles.toggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={togglePanel}
      >
        <span className={styles.toggleCopy}>
          <PrintedNote as="small" size="caption">{ALEXITHYMIA_SUPPORT_LABEL}</PrintedNote>
          <CommandCopy purpose="disclosure" title="How this feeling may show up" />
        </span>
      </ExpandAction>

      {expanded ? (
        <div id={panelId} className={styles.panel}>
          <Surface as="section" ref={panelRef} className={styles.inference} material="sheetBody" tabIndex={-1}>
            {entry.zones?.length ? (
              <Surface as="section" material="printedSection" className={styles.section}>
                <SectionHeading as="h3" className={styles.subheading}>Typical pattern</SectionHeading>
                <div className={styles.zones}>
                  {entry.zones.map((zone, index) => (
                    <WordLabel
                      key={zone}
                      emphasis={index === 0 ? 'primary' : 'ordinary'}
                      aria-label={index === 0 ? `${formatZoneLabel(zone, zoneSuggestions)} (primary)` : undefined}
                    >
                      {formatZoneLabel(zone, zoneSuggestions)}
                    </WordLabel>
                  ))}
                </div>
              </Surface>
            ) : null}

            <Surface as="section" material="printedSection" className={styles.section}>
              <SectionHeading as="h3" className={styles.subheading}>Body cues</SectionHeading>
              <PrintedNote size="caption" className={styles.disclaimer}>Possible cues, not a checklist or diagnosis.</PrintedNote>
              <div className={styles.bodyGroups}>
                {groups.map((group) => (
                  <Surface as="article" key={group.id} className={styles.bodyRegion} material="printedSection" data-region-id={group.id}>
                    <SectionHeading as="h4" purpose="group" className={styles.regionTitle}>{group.label}</SectionHeading>
                    {group.cues.map((cue) => (
                      <Surface material="printedSection" key={cue.optionId} className={styles.cue} data-option-id={cue.optionId}>
                        <FieldCaption className={styles.cueTitle}>{cue.title}</FieldCaption>
                        {cue.note ? <PrintedNote size="caption" className={styles.cueNote}>{cue.note}</PrintedNote> : null}
                        <IntensityDisplay cue={cue} />
                      </Surface>
                    ))}
                  </Surface>
                ))}
              </div>
            </Surface>

            <Surface material="printedSection" className={styles.actions}>
              <Action onClick={() => setEvidenceOpen(true)}>Why these?</Action>
              <ActionLink intent="primary" to="/alexithymia-support">Start a present-moment check-in</ActionLink>
            </Surface>
          </Surface>
        </div>
      ) : null}

      <OverlayShell
        open={evidenceOpen}
        title="Why these?"
        titleId={evidenceTitleId}
        onClose={() => setEvidenceOpen(false)}
        closeInitialFocus
        bodyClassName={styles.popoverBody}
      >
        <div>
              <ul className={styles.evidenceList}>
                {evidence.supports.map((support) => (
                  <li key={`${support.label}|${support.ref ?? ''}|${support.href ?? ''}`}>
                    <FieldCaption>{support.label}</FieldCaption>
                    {support.ref ? support.href ? (
                      <ReferenceLink href={support.href} target="_blank" rel="noopener noreferrer">{support.ref}</ReferenceLink>
                    ) : <PrintedNote as="span" size="caption">{support.ref}</PrintedNote> : null}
                  </li>
                ))}
              </ul>
              <SectionHeading as="h4" purpose="group">Limitations</SectionHeading>
              <ul className={styles.limitations}>{evidence.limitations.map((limitation) => <li key={limitation}><PrintedNote>{limitation}</PrintedNote></li>)}</ul>
        </div>
      </OverlayShell>
    </section>
  );
}
