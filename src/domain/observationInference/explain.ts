import { observationInferenceIndex } from '../../data/generated/observationInference';
import { tokenizeObservation } from './normalize';
import type { ObservationAnnotation, ObservationEvidence, ObservationSuggestionResult } from './types';

const slotById = new Map(observationInferenceIndex.slots.map((slot) => [slot.id, slot]));

export function suggestionBasisSummary(suggestions: ObservationSuggestionResult, text: string) {
  const words = [...suggestions.needs, ...suggestions.feelings];
  const bases = new Set(words.map(word => word.basis));
  const parts: string[] = [];
  if (bases.has('direct')) parts.push('Some words appeared in your writing.');
  if (bases.has('related')) parts.push('Some suggestions come from related words or situations in the catalog.');
  if (bases.has('broad')) {
    // Show the original words, never internal search stems or catalog IDs.
    const terms = new Set(words.flatMap(word => word.evidence.flatMap(item =>
      item.kind === 'retrieval' ? item.evidenceId.split('|') : [])));
    const matches = [...new Set(tokenizeObservation(text, []).tokens
      .filter(token => terms.has(token.normalized)).map(token => token.text))].slice(0, 4);
    parts.push(matches.length
      ? `The catalog matched ${matches.map(word => `“${word}”`).join(', ')}.`
      : 'Some suggestions come from broad keyword matches.');
  }
  if (bases.has('exploratory')) {
    const starters = words.filter(word => word.basis === 'exploratory');
    parts.push(starters.length === words.length
      ? 'The tool found no specific match and offered general starting words.'
      : `General starting words include ${starters.map(word => word.title).join(', ')}.`);
  }
  return parts.join(' ');
}

export function evidenceDescription(text: string, evidence: ObservationEvidence) {
  if (evidence.kind === 'formula') {
    const slot = slotById.get(evidence.slot);
    return `“${text}” may help answer “${slot?.question ?? evidence.slot}”`;
  }
  if (evidence.kind === 'entity') {
    if (evidence.entityType === 'feeling') return `“${text}” is listed as the Feeling ${evidence.title}.`;
    if (evidence.entityType === 'need') return `“${text}” is listed as the Need ${evidence.title}.`;
    return `“${text}” is listed as the Faux Feeling ${evidence.title}. What did you see or hear that gave you this impression? This term can include an interpretation, and the label does not mean the event was unreal.`;
  }
  if (evidence.kind === 'eventFamily') return `${evidence.label}: ${evidence.explanation}`;
  if (evidence.kind === 'guidance') return `${evidence.label}: ${evidence.explanation}`;
  if (evidence.kind === 'surface') return '';
  return `“${text}” helped shape some of the suggestions below.`;
}

export function annotationDescriptions(annotation: ObservationAnnotation) {
  const userFacingEvidence = annotation.evidence.filter((evidence) => evidence.kind !== 'surface');
  const entityEvidence = userFacingEvidence.filter((evidence) => evidence.kind === 'entity');
  const selectedEvidence = entityEvidence.length ? entityEvidence : userFacingEvidence;
  return selectedEvidence
    .map((evidence) => ({ evidence, description: evidenceDescription(annotation.text, evidence) }));
}
