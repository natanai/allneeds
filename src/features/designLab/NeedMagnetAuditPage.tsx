import { Surface, PageHeading, SectionHeading, FieldCaption, PrintedNote } from '../../ui';
import { appearanceAttributes } from '../customizer/appearanceOptions';
import type { CSSProperties } from 'react';

import magnetStyles from '../../components/magnets/MagnetBoard.module.css';
import { assetPath } from '../../data/catalog';
import { themeCssValues, type ThemeState } from '../customizer/customizerSettings';
import { themePresets } from '../customizer/themePresets';
import {
  needMagnetAuditCandidates,
  type NeedMagnetAuditCandidate,
} from './needMagnetAuditCandidates';
import styles from './NeedMagnetAuditPage.module.css';

type CustomProperties = CSSProperties & Record<`--${string}`, string | number>;

function themeStyle(theme: Pick<ThemeState, 'values' | 'roundness' | 'options'>): CSSProperties {
  return themeCssValues(theme) as CSSProperties;
}

function candidateStyle(candidate: NeedMagnetAuditCandidate): CustomProperties {
  return {
    '--magnet-icon': `url("${assetPath(candidate.iconPath)}")`,
    '--audit-face': candidate.faceBackground,
    '--audit-icon-fill': candidate.iconFill,
    '--audit-icon-opacity': candidate.hideIcon ? 0 : 1,
    '--audit-secondary-icon-fill': candidate.secondaryIconFill ?? candidate.iconFill,
    '--audit-art-a': candidate.artA,
    '--audit-art-b': candidate.artB,
    '--audit-art-opacity': String(candidate.artOpacity ?? 0),
    ...(candidate.secondaryIconPath
      ? { '--audit-secondary-icon': `url("${assetPath(candidate.secondaryIconPath)}")` }
      : {}),
    ...(candidate.artMaskPath
      ? { '--audit-art-mask': `url("${assetPath(candidate.artMaskPath)}")` }
      : {}),
  };
}

function AuditMagnet({ candidate }: { candidate: NeedMagnetAuditCandidate }) {
  return (
    <span
      className={`${magnetStyles.magnet} ${magnetStyles.selection} ${magnetStyles.need} ${styles.previewMagnet}`}
      style={candidateStyle(candidate)}
      aria-label={`${candidate.needTitle} magnet preview: ${candidate.title}`}
    >
      {candidate.artMaskPath ? <span className={styles.art} aria-hidden="true" /> : null}
      <span className={magnetStyles.label}>{candidate.needTitle}</span>
      {candidate.secondaryIconPath ? <span className={styles.secondaryIcon} aria-hidden="true" /> : null}
    </span>
  );
}

function CandidateCard({ candidate }: { candidate: NeedMagnetAuditCandidate }) {
  return (
    <Surface as="article" material="paper" className={styles.card}>
      <div className={styles.heroStage}>
        <span className={styles.heroScale}>
          <AuditMagnet candidate={candidate} />
        </span>
      </div>

      <Surface material="printedSection" className={styles.actualRow}>
        <FieldCaption className={styles.actualLabel}>actual size</FieldCaption>
        <AuditMagnet candidate={candidate} />
      </Surface>

      <Surface material="printedSection" className={styles.presetArea}>
        <FieldCaption className={styles.presetLabel}>presets</FieldCaption>
        <div className={styles.presetGrid}>
          {themePresets.map((preset) => (
            <div key={preset.name} className={styles.presetItem} style={themeStyle(preset)} {...appearanceAttributes(preset.options)}>
              <AuditMagnet candidate={candidate} />
              <PrintedNote as="span" size="caption">{preset.name}</PrintedNote>
            </div>
          ))}
        </div>
      </Surface>

      <SectionHeading as="h3">{candidate.title}</SectionHeading>
      <PrintedNote>{candidate.description}</PrintedNote>
    </Surface>
  );
}

export function NeedMagnetAuditPage() {
  const groups = [...new Map(
    needMagnetAuditCandidates.map((candidate) => [candidate.needSlug, candidate.needTitle] as const),
  )];

  return (
    <section className={styles.page} aria-labelledby="need-magnet-audit-title">
      <header className={styles.header}>
        <FieldCaption>Design Lab</FieldCaption>
        <PageHeading id="need-magnet-audit-title">Need magnet audit</PageHeading>
        <PrintedNote size="body">
          Active candidates inherit the real site Customizer directly. Open the Customizer to test
          palette roles and corner roundness; preset rows remain fixed comparisons. Approved designs
          are promoted out of this lab instead of remaining as review clutter.
        </PrintedNote>
      </header>

      {groups.map(([slug, title]) => {
        const candidates = needMagnetAuditCandidates.filter((candidate) => candidate.needSlug === slug);
        return (
          <Surface as="section" material="printedSection" key={slug} className={styles.group} aria-labelledby={`audit-${slug}`}>
            <SectionHeading id={`audit-${slug}`}>{title}</SectionHeading>
            <div className={styles.grid}>
              {candidates.map((candidate) => (
                <CandidateCard key={candidate.id} candidate={candidate} />
              ))}
            </div>
          </Surface>
        );
      })}
    </section>
  );
}
