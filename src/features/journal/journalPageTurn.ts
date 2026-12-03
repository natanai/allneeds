import { journalDate, type JournalRecord } from './journalRepository';

export function orderedJournalPages(entries: JournalRecord[]) {
  return [...entries].sort((a,b) => journalDate(b).localeCompare(journalDate(a)) || b.id.localeCompare(a.id));
}

export { usePageTurn } from '../../ui/PageTurnSurface';
