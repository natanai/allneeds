import { Surface, DisclosureTrigger, ReferenceLink, Disclosure, SectionHeading, FieldCaption, PrintedNote } from '../../ui';
import type { NeedEvidenceLens } from '../../domain/models';
import evidenceStyles from './NeedDetailPage.module.css';
import styles from './NeedFunctionLenses.module.css';

type NeedFunctionLensesProps = {
  lenses: NeedEvidenceLens[];
};

export function NeedFunctionLenses({ lenses }: NeedFunctionLensesProps) {
  if (!lenses.length) return null;

  return (
    <section className={styles.section} aria-labelledby="need-function-lenses-heading">
      <SectionHeading id="need-function-lenses-heading">This need can involve</SectionHeading>
      <div className={styles.grid}>
        {lenses.map((lens) => (
          <Surface as="article" className={styles.card} material="paper" key={lens.id}>
            <header className={styles.cardHeader}>
              <SectionHeading as="h3">{lens.title}</SectionHeading>
              {lens.recognitionCue ? <PrintedNote><em>{lens.recognitionCue}</em></PrintedNote> : null}
            </header>
            <PrintedNote size="body">{lens.summary}</PrintedNote>

            {lens.narrative ? (
              <Disclosure className={evidenceStyles.details}>
                <DisclosureTrigger>
                  Details<span className="visually-hidden"> about {lens.title}</span>
                </DisclosureTrigger>
                <Surface className={evidenceStyles.rewrite} material="printedSection">
                  {lens.narrative.split(/\n{2,}/).map((paragraph, index) => (
                    <PrintedNote size="body" key={`${lens.id}-paragraph-${index}`}>{paragraph}</PrintedNote>
                  ))}
                </Surface>
              </Disclosure>
            ) : null}

            {lens.sources.length ? (
              <div className={`${styles.sourceGroup} ${evidenceStyles.sources}`}>
                <div className={styles.sourceSummary}>
                  <SectionHeading as="h4" purpose="group">Supporting sources</SectionHeading>
                  <div className={evidenceStyles.citationRow} aria-label={`Supporting sources for ${lens.title}`}>
                    {lens.sources.map((source, index) => (
                      <span key={`${lens.id}-${source.url}-${index}`}>
                        [<ReferenceLink href={source.url} target="_blank" rel="noreferrer noopener" title={source.description}>{index + 1}</ReferenceLink>]
                      </span>
                    ))}
                  </div>
                </div>
                <Disclosure className={evidenceStyles.details}>
                  <DisclosureTrigger>Citations</DisclosureTrigger>
                  <ol className={evidenceStyles.citationList}>
                    {lens.sources.map((source, index) => (
                      <li key={`${lens.id}-${source.url}-full-${index}`}>
                        <FieldCaption>{index + 1}.</FieldCaption>
                        <div className={evidenceStyles.citationBody}>
                          {source.description ? <PrintedNote as="span">{source.description}</PrintedNote> : null}
                          <ReferenceLink href={source.url} target="_blank" rel="noreferrer noopener">{source.url}</ReferenceLink>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Disclosure>
              </div>
            ) : null}
          </Surface>
        ))}
      </div>
    </section>
  );
}
