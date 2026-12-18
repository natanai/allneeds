import type { FauxFeeling, Feeling, Need, Strategy } from '../domain/models';

export function compileCatalog(editorial: unknown, users?: unknown[]): {
  feelings: Feeling[];
  needs: Need[];
  fauxFeelings: FauxFeeling[];
  strategies: Strategy[];
};
