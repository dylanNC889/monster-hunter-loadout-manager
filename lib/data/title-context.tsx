'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_TITLE_ID, hasTitle } from './registry';

const KEY = 'mhlm.activeTitle';

interface TitleContextValue {
  titleId: string;
  setTitleId: (id: string) => void;
}

const TitleContext = createContext<TitleContextValue | null>(null);

export function ActiveTitleProvider({ children }: { children: React.ReactNode }) {
  const [titleId, setTitleIdState] = useState(DEFAULT_TITLE_ID);

  // Restore the last-used title — unless the URL is loading a specific build
  // (?load / ?b), in which case the builder sets the correct title itself.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('b') || params.get('load')) return;
    const saved = window.localStorage.getItem(KEY);
    if (saved && hasTitle(saved)) setTitleIdState(saved);
  }, []);

  const setTitleId = (id: string) => {
    if (!hasTitle(id)) return;
    setTitleIdState(id);
    try {
      window.localStorage.setItem(KEY, id);
    } catch {
      // ignore storage failures
    }
  };

  return <TitleContext.Provider value={{ titleId, setTitleId }}>{children}</TitleContext.Provider>;
}

export function useActiveTitle(): TitleContextValue {
  const ctx = useContext(TitleContext);
  if (!ctx) throw new Error('useActiveTitle must be used within <ActiveTitleProvider>');
  return ctx;
}
