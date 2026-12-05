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
  /** Show Waiʻaleʻale's and the factions' tutorial lines (writers' text) in the first two rounds. */
  guided: boolean;
  /** Detailed turn guidance (explanations, first-time tips). Off = only the essential next step. */
  guideDetail: boolean;
  /** First-time mechanic tips already acknowledged on this device. */
  seenTips: string[];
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
      guideDetail: true,
      seenTips: [],
      set: (patch) => set(patch),
    }),
    { name: 'kauai-haven.settings.v1', version: 1 },
  ),
);
