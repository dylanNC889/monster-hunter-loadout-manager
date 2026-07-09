import { useMemo } from 'react';
import { indexGameData, type GameIndex } from '../domain/types';
import { getGameData, DEFAULT_TITLE_ID } from './registry';
import { useActiveTitle } from './title-context';

/**
 * Indexed game data for the currently active title. Reads the active title from
 * context (set via the header selector) and returns its bundled dataset. When the
 * backend + import pipeline land, only the registry/loader changes — consumers stay
 * the same.
 */
export function useGameData(): GameIndex {
  const { titleId } = useActiveTitle();
  return useMemo(() => {
    const data = getGameData(titleId) ?? getGameData(DEFAULT_TITLE_ID);
    return indexGameData(data!);
  }, [titleId]);
}
