import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { readAlexithymiaDraft } from '../../persistence/workflowDrafts';

// History can restore this visit, but an independent reload still offers fresh/continue.
export const checkInVisit = globalThis.crypto?.randomUUID?.() ?? `visit-${Date.now()}-${Math.random()}`;
export type CheckInLocationState = {
  checkIn?: { visit: string; id: string; stage: number; restoreScroll?: boolean; previousStage?: number };
  returnToCheckIn?: { id: string };
};

type ReturnContext = NonNullable<CheckInLocationState['returnToCheckIn']>;
const CheckInContext = createContext<ReturnContext | null>(null);

// Keep the handoff connected while someone follows further reference links.
// Returning to the check-in ends the excursion; a new app visit starts fresh.
export function CheckInNavigationProvider({ children }: { children: ReactNode }) {
  const { pathname, state } = useLocation();
  const routed = (state as CheckInLocationState | null)?.returnToCheckIn;
  const inCheckIn = pathname === '/alexithymia-support';
  const [context, setContext] = useState<ReturnContext | null>(routed ?? null);
  useEffect(() => {
    if (inCheckIn) setContext(null);
    else if (routed?.id) setContext((current) => current?.id === routed.id ? current : routed);
  }, [inCheckIn, routed?.id]);
  return <CheckInContext.Provider value={inCheckIn ? null : routed ?? context}>{children}</CheckInContext.Provider>;
}

export function useCheckInReturnContext() {
  return useContext(CheckInContext);
}

/** Resume only the matching suspended visit. An independent new visit still
 * opens the existing start/continue choice; never resume a replaced draft. */
export function checkInResumeState(context: ReturnContext | null): CheckInLocationState | undefined {
  const draft = context ? readAlexithymiaDraft() : null;
  if (!context || !draft || draft.checkInId !== context.id) return undefined;
  return { checkIn: { visit: checkInVisit, id: context.id, stage: draft.stage, restoreScroll: true } };
}
