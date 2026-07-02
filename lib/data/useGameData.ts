import { useMemo } from 'react';
import { indexGameData, type GameIndex } from '../domain/types';
import { sampleMHWorld } from './sample';

/**
 * Provide the active title's indexed game data to the client.
 *
 * For the local demo this returns the bundled sample synchronously. When the
 * backend + import pipeline land, this becomes a data fetch (TanStack Query) of
 * the versioned bundled dataset — the return shape (a GameIndex) stays the same,
 * so consumers do not change.
 */
export function useGameData(): GameIndex {
  return useMemo(() => indexGameData(sampleMHWorld), []);
}
