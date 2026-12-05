import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Settings {
  master: number;
  music: number;
  ambient: number;
  sfx: number;
  muted: boolean;
  reducedMotion: boolean;
  /** Show a full-screen hand-over card between turns (shared-device play). */
  turnCards: boolean;
  /** Show Waiʻaleʻale's tutorial guidance in the first two rounds. */
  guided: boolean;
  set: (patch: Partial<Omit<Settings, 'set'>>) => void;
}

const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      master: 0.8,
      music: 0.55,
      ambient: 0.6,
      sfx: 0.8,
      muted: false,
      reducedMotion: !!prefersReducedMotion,
      turnCards: true,
      guided: true,
      set: (patch) => set(patch),
    }),
    { name: 'kauai-haven.settings.v1', version: 1 },
  ),
);
