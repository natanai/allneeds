import { useEffect } from 'react';
import { JOURNAL_CHANGED_EVENT, JOURNAL_STORAGE_KEY, readJournal } from '../journal/journalRepository';
import { INVENTORY_CHANGED_EVENT, INVENTORY_STORAGE_KEY, readInventory } from '../inventory/inventoryRepository';
import { readProfileBackupView } from './profileBackupStatus';
import { saveCurrentBrowserToProfile, useBlueskySession, useProfileReview } from './blueskyAccount';

// This sits above routes so an inventory or journal change can finish backing
// up after its tool closes. Draft keystrokes never start a network request.
export function JournalAutoBackup() {
  const session = useBlueskySession();
  const review = useProfileReview();

  useEffect(() => {
    if (!session?.did || !session.verified || review) return;
    const did = session.did;
    let timeout = 0;
    let busy = false;
    let disposed = false;
    let succeeded = false;

    const needsBackup = () => {
      try {
        const state = readProfileBackupView(did);
        return (state.pending.journal && (Boolean(state.receipt) || readJournal().length > 0))
          || (state.pending.inventory && (Boolean(state.receipt) || readInventory().length > 0));
      } catch { return false; }
    };

    const run = async () => {
      if (disposed || busy || !needsBackup() || !navigator.onLine) return;
      busy = true;
      succeeded = false;
      try {
        await saveCurrentBrowserToProfile(undefined, 'journal-auto');
        succeeded = true;
      } catch {
        // The bag and journal remain durable locally. The persistent status continues
        // to report pending changes, and online/focus/next save offers a retry.
      } finally {
        busy = false;
        // A new entry saved during the request needs a second snapshot.
        // Failures wait for the next save, focus, or connectivity event.
        if (!disposed && succeeded && needsBackup() && navigator.onLine) schedule();
      }
    };

    const schedule = () => {
      if (disposed) return;
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => { void run(); }, 800);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === JOURNAL_STORAGE_KEY || event.key === INVENTORY_STORAGE_KEY) schedule();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') schedule();
    };

    window.addEventListener(JOURNAL_CHANGED_EVENT, schedule);
    window.addEventListener(INVENTORY_CHANGED_EVENT, schedule);
    window.addEventListener('online', schedule);
    window.addEventListener('focus', schedule);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    // A previous attempt may have been interrupted when the installed app closed.
    if (needsBackup()) schedule();

    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      window.removeEventListener(JOURNAL_CHANGED_EVENT, schedule);
      window.removeEventListener(INVENTORY_CHANGED_EVENT, schedule);
      window.removeEventListener('online', schedule);
      window.removeEventListener('focus', schedule);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [session?.did, session?.verified, review]);

  return null;
}
