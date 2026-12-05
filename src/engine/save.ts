/** Versioned save format. Saved games that fail validation are rejected, never half-loaded. */
import { TILE_IDS } from '../data/tiles';
import { FACTIONS, type GameState } from './types';
import { RULES } from './config';

export const SAVE_KEY = 'kauai-haven.save.v1';
export const SAVE_VERSION = 1;

export interface SaveFile {
  version: number;
  savedAt: string;
  state: GameState;
}

export function serialize(state: GameState): string {
  const file: SaveFile = { version: SAVE_VERSION, savedAt: new Date().toISOString(), state: { ...state, events: [] } };
  return JSON.stringify(file);
}

export function deserialize(raw: string | null | undefined): GameState | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const file = parsed as Partial<SaveFile>;
  if (file.version !== SAVE_VERSION || !file.state) return null;
  return isValidState(file.state) ? { ...file.state, events: [] } : null;
}

export function isValidState(s: unknown): s is GameState {
  if (!s || typeof s !== 'object') return false;
  const g = s as GameState;
  if (g.schema !== 1) return false;
  if (typeof g.round !== 'number' || g.round < 1) return false;
  if (typeof g.turnIndex !== 'number' || g.turnIndex < 0 || g.turnIndex >= RULES.turnOrder.length) return false;
  if (g.status !== 'playing' && g.status !== 'ended') return false;
  if (!g.players || !FACTIONS.every((f) => typeof g.players[f]?.vp === 'number')) return false;
  if (!g.tiles || !TILE_IDS.every((id) => g.tiles[id] && g.tiles[id].id === id)) return false;
  if (!g.locals || !Array.isArray(g.locals.pieces)) return false;
  if (!g.locals.pieces.every((p) => TILE_IDS.includes(p.tile))) return false;
  if (!g.tourists || !TILE_IDS.includes(g.tourists.tile)) return false;
  if (g.birds?.tile != null && !TILE_IDS.includes(g.birds.tile)) return false;
  if (!g.corpteva || typeof g.corpteva.coins !== 'number') return false;
  if (!g.turn || !Array.isArray(g.log)) return false;
  return true;
}
