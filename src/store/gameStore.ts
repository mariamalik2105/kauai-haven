/**
 * Application store: owns the authoritative GameState (produced only by the engine)
 * plus transient UI selection. Phaser and React both read from here.
 */
import { create } from 'zustand';
import { activeFaction, applyAction, createGame, legalTargets, validate } from '../engine/game';
import type { FactionId, GameAction, GameState, TileId } from '../engine/types';
import { SAVE_KEY, deserialize, serialize } from '../engine/save';

export type Screen = 'title' | 'menu' | 'setup' | 'story' | 'howto' | 'game' | 'results' | 'credits';
export type Mode = 'default' | 'build' | 'spray';

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'warn';
}

interface GameStore {
  screen: Screen;
  game: GameState | null;
  mode: Mode;
  selectedTile: TileId | null;
  hoverTile: TileId | null;
  selectedPiece: string | null;
  pendingFactory: TileId | null;
  toast: Toast | null;
  /** Faction whose hand-over card is showing (null = none). */
  turnCard: FactionId | null;
  /** Bumped to ask the board to re-centre the camera. */
  recenterSeq: number;
  zoomRequest: { seq: number; delta: number };

  go: (screen: Screen) => void;
  newGame: (names: Partial<Record<FactionId, string>>, seed?: number) => void;
  continueGame: () => boolean;
  hasSave: () => boolean;
  dispatch: (action: GameAction) => boolean;
  clickTile: (tile: TileId) => void;
  setHover: (tile: TileId | null) => void;
  setMode: (mode: Mode) => void;
  selectPiece: (id: string | null) => void;
  confirmFactory: () => void;
  cancelFactory: () => void;
  dismissTurnCard: () => void;
  notify: (text: string, tone?: Toast['tone']) => void;
  recenter: () => void;
  zoom: (delta: number) => void;
}

let toastId = 0;

function save(game: GameState) {
  try {
    if (game.status === 'ended') localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, serialize(game));
  } catch {
    /* storage unavailable: play continues without autosave */
  }
}

export const useGame = create<GameStore>()((set, get) => ({
  screen: 'title',
  game: null,
  mode: 'default',
  selectedTile: null,
  hoverTile: null,
  selectedPiece: null,
  pendingFactory: null,
  toast: null,
  turnCard: null,
  recenterSeq: 0,
  zoomRequest: { seq: 0, delta: 0 },

  go: (screen) => set({ screen }),

  newGame: (names, seed) => {
    const game = createGame({ names, seed });
    save(game);
    set({
      game,
      screen: 'game',
      mode: 'default',
      selectedTile: null,
      selectedPiece: null,
      pendingFactory: null,
      turnCard: activeFaction(game),
    });
  },

  hasSave: () => {
    try {
      return deserialize(localStorage.getItem(SAVE_KEY)) !== null;
    } catch {
      return false;
    }
  },

  continueGame: () => {
    let game: GameState | null;
    try {
      game = deserialize(localStorage.getItem(SAVE_KEY));
    } catch {
      game = null;
    }
    if (!game) return false;
    set({ game, screen: 'game', mode: 'default', selectedTile: null, selectedPiece: null, turnCard: activeFaction(game) });
    return true;
  },

  dispatch: (action) => {
    const { game } = get();
    if (!game) return false;
    const result = applyAction(game, action);
    if (!result.ok) {
      get().notify(result.error ?? 'That move is not allowed.', 'warn');
      return false;
    }
    const next = result.state;
    save(next);
    const turnChanged = activeFaction(next) !== activeFaction(game) || next.round !== game.round;
    set({
      game: next,
      ...(turnChanged ? { mode: 'default' as Mode, selectedPiece: null, pendingFactory: null, turnCard: activeFaction(next) } : {}),
      ...(next.status === 'ended' ? { turnCard: null } : {}),
    });
    if (next.status === 'ended') setTimeout(() => set({ screen: 'results' }), 1600);
    return true;
  },

  clickTile: (tile) => {
    const s = get();
    const game = s.game;
    if (!game || game.status !== 'playing') return;
    set({ selectedTile: tile });
    const f = activeFaction(game);
    if (f === 'birds') {
      if (!game.turn.moved && validate(game, { type: 'BIRD_FLY', tile }) === null) s.dispatch({ type: 'BIRD_FLY', tile });
      return;
    }
    if (f === 'locals') {
      if (game.turn.moved) return;
      const here = game.locals.pieces.filter((p) => p.tile === tile);
      if (s.selectedPiece) {
        if (validate(game, { type: 'LOCALS_MOVE', pieceId: s.selectedPiece, tile }) === null) {
          s.dispatch({ type: 'LOCALS_MOVE', pieceId: s.selectedPiece, tile });
          return;
        }
      }
      if (here.length) {
        const idx = here.findIndex((p) => p.id === s.selectedPiece);
        set({ selectedPiece: here[(idx + 1) % here.length].id });
      }
      return;
    }
    if (f === 'tourists') {
      if (s.mode === 'spray') {
        if (validate(game, { type: 'TOURIST_SPRAY', tile }) === null) {
          s.dispatch({ type: 'TOURIST_SPRAY', tile });
          set({ mode: 'default' });
        }
        return;
      }
      if (validate(game, { type: 'TOURIST_MOVE', tile }) === null) s.dispatch({ type: 'TOURIST_MOVE', tile });
      return;
    }
    if (f === 'corpteva' && s.mode === 'build') {
      if (validate(game, { type: 'CORP_BUILD_FACTORY', tile }) === null) set({ pendingFactory: tile });
    }
  },

  setHover: (tile) => {
    if (get().hoverTile !== tile) set({ hoverTile: tile });
  },
  setMode: (mode) => set({ mode, pendingFactory: null }),
  selectPiece: (id) => set({ selectedPiece: id }),
  confirmFactory: () => {
    const { pendingFactory, dispatch } = get();
    if (pendingFactory == null) return;
    set({ pendingFactory: null, mode: 'default' });
    dispatch({ type: 'CORP_BUILD_FACTORY', tile: pendingFactory });
  },
  cancelFactory: () => set({ pendingFactory: null }),
  dismissTurnCard: () => set({ turnCard: null }),
  notify: (text, tone = 'info') => set({ toast: { id: ++toastId, text, tone } }),
  recenter: () => set((s) => ({ recenterSeq: s.recenterSeq + 1 })),
  zoom: (delta) => set((s) => ({ zoomRequest: { seq: s.zoomRequest.seq + 1, delta } })),
}));

/** Tiles to light up for the active player's current intention (DEC1L: "show the available spaces"). */
export function highlightTargets(game: GameState, mode: Mode, selectedPiece: string | null): TileId[] {
  if (game.status !== 'playing') return [];
  const f = activeFaction(game);
  if (f === 'birds') return game.turn.moved ? [] : legalTargets(game, 'BIRD_FLY');
  if (f === 'locals') {
    if (game.turn.moved) return [];
    if (selectedPiece) return legalTargets(game, 'LOCALS_MOVE', selectedPiece);
    return [];
  }
  if (f === 'tourists') {
    if (mode === 'spray') return legalTargets(game, 'TOURIST_SPRAY');
    return game.turn.moved ? [] : legalTargets(game, 'TOURIST_MOVE');
  }
  if (f === 'corpteva' && mode === 'build') return legalTargets(game, 'CORP_BUILD_FACTORY');
  return [];
}
