/**
 * Application store: owns the authoritative GameState (produced only by the engine)
 * plus transient UI selection. Phaser and React both read from here.
 *
 * Interaction contract: every board click and every action-panel press produces either a
 * game-state change or a visible explanation (`feedback`). Rejected attempts never touch GameState.
 */
import { create } from 'zustand';
import { activeFaction, applyAction, createGame, validate } from '../engine/game';
import { turnGuide, type UiSelection } from '../engine/guidance';
import type { FactionId, GameAction, GameState, TileId } from '../engine/types';
import { SAVE_KEY, deserialize, serialize } from '../engine/save';
import { resolveTileClick } from './interaction';

export type Screen = 'title' | 'menu' | 'setup' | 'story' | 'howto' | 'game' | 'results' | 'credits';

export interface Feedback {
  id: number;
  tone: 'ok' | 'warn' | 'info';
  text: string;
  hint?: string | null;
  /** Screen position of the click that caused it (board clicks); absent for panel actions. */
  at?: { x: number; y: number } | null;
}

interface GameStore {
  screen: Screen;
  game: GameState | null;
  /** Tourists: Spray pesticide chosen, waiting for a target tile. */
  spraying: boolean;
  selectedPiece: string | null;
  hoverTile: TileId | null;
  /** Last pointer position over the board (screen px), for the hover card. */
  pointer: { x: number; y: number } | null;
  /** Action awaiting the player's confirmation (factory site, farm-destroying spray). */
  pending: GameAction | null;
  feedback: Feedback | null;
  /** Ask the board to flash a tile (rejected click) — seq bumps each time. */
  flash: { seq: number; tile: TileId | null; tone: 'warn' | 'ok' };
  /** Ask the board to pulse the current legal targets strongly. */
  nudgeSeq: number;
  /** Faction whose hand-over card is showing (null = none). */
  turnCard: FactionId | null;
  /** Writers' tutorial lines already acknowledged in this game. */
  narrationHeard: string[];
  recenterSeq: number;
  zoomRequest: { seq: number; delta: number };
  /** REV7 "Back" button: states before each action taken this turn (most recent last). */
  undoStack: { state: GameState; label: string }[];
  /** Why nothing can be taken back although actions were taken (e.g. dice already rolled). */
  undoLock: string | null;

  go: (screen: Screen) => void;
  newGame: (names: Partial<Record<FactionId, string>>, seed?: number) => void;
  continueGame: () => boolean;
  hasSave: () => boolean;
  /** Apply an action; on rejection show the engine's reason. Returns success. */
  dispatch: (action: GameAction, at?: Feedback['at']) => boolean;
  clickTile: (tile: TileId, at?: Feedback['at']) => void;
  setHover: (tile: TileId | null, pointer?: { x: number; y: number } | null) => void;
  setSpraying: (on: boolean) => void;
  selectPiece: (id: string | null) => void;
  confirmPending: () => void;
  cancelPending: () => void;
  /** Esc / Cancel: undo the most recent uncommitted selection. Returns true if something was cancelled. */
  cancelSelection: () => boolean;
  /** Draw attention to the board's lit tiles (used by board-step action cards). */
  nudgeBoard: (text: string) => void;
  /** Take back the most recent action of the current turn. */
  undo: () => void;
  dismissTurnCard: () => void;
  markNarrationHeard: (id: string) => void;
  notify: (text: string, tone?: Feedback['tone'], hint?: string | null, at?: Feedback['at']) => void;
  clearFeedback: () => void;
  recenter: () => void;
  zoom: (delta: number) => void;
}

let feedbackId = 0;

function save(game: GameState) {
  try {
    if (game.status === 'ended') localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, serialize(game));
  } catch {
    /* storage unavailable: play continues without autosave */
  }
}

const clearUi = { spraying: false, selectedPiece: null, pending: null, hoverTile: null } as const;
const noUndo = (): Pick<GameStore, 'undoStack' | 'undoLock'> => ({ undoStack: [], undoLock: null });

/** PROVISIONAL (REV7 "Back" button): a dice challenge is a random result both sides have seen, so it
 *  cannot be taken back; the actions before it in that turn are locked in with it. */
export const DICE_UNDO_LOCK = 'The dice have been rolled, so this turn’s actions so far are locked in.';

export function uiSelection(s: Pick<GameStore, 'spraying' | 'selectedPiece'>): UiSelection {
  return { spraying: s.spraying, selectedPiece: s.selectedPiece };
}

export const useGame = create<GameStore>()((set, get) => ({
  screen: 'title',
  game: null,
  spraying: false,
  selectedPiece: null,
  hoverTile: null,
  pointer: null,
  pending: null,
  feedback: null,
  flash: { seq: 0, tile: null, tone: 'warn' },
  nudgeSeq: 0,
  turnCard: null,
  narrationHeard: [],
  recenterSeq: 0,
  zoomRequest: { seq: 0, delta: 0 },
  undoStack: [],
  undoLock: null,

  go: (screen) => set({ screen }),

  newGame: (names, seed) => {
    const game = createGame({ names, seed });
    save(game);
    set({ game, screen: 'game', ...clearUi, ...noUndo(), feedback: null, narrationHeard: [], turnCard: activeFaction(game) });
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
    // A resumed game past its opening does not replay Waiʻaleʻale's welcome.
    const heard = game.round > 1 || game.log.length > 2 ? ['intro'] : [];
    set({ game, screen: 'game', ...clearUi, ...noUndo(), feedback: null, narrationHeard: heard, turnCard: activeFaction(game) });
    return true;
  },

  dispatch: (action, at) => {
    const { game } = get();
    if (!game) return false;
    const result = applyAction(game, action);
    if (!result.ok) {
      const tile = 'tile' in action ? action.tile : null;
      set((s) => ({ flash: { seq: s.flash.seq + 1, tile, tone: 'warn' } }));
      get().notify(result.error ?? 'That move is not allowed right now.', 'warn', null, at);
      return false;
    }
    const next = result.state;
    save(next);
    const turnChanged = activeFaction(next) !== activeFaction(game) || next.round !== game.round;
    const newLog = next.log.slice(game.log.length).filter((e) => e.faction !== 'vermin');
    const rolled = next.events.some((e) => e.kind === 'dice');
    const history =
      turnChanged || next.status === 'ended' || action.type === 'END_TURN'
        ? noUndo()
        : rolled
          ? { undoStack: [], undoLock: DICE_UNDO_LOCK }
          : { undoStack: [...get().undoStack, { state: game, label: newLog.map((e) => e.text).join(' ') || 'the last action' }] };
    set({
      game: next,
      ...history,
      ...(turnChanged ? { ...clearUi, turnCard: activeFaction(next), feedback: null } : {}),
      ...(next.status === 'ended' ? { turnCard: null } : {}),
    });
    if (!turnChanged && newLog.length) get().notify(newLog.map((e) => e.text).join(' '), 'ok', null, at);
    if (next.status === 'ended') setTimeout(() => set({ screen: 'results' }), 1600);
    return true;
  },

  clickTile: (tile, at) => {
    const s = get();
    const game = s.game;
    if (!game || game.status !== 'playing') return;
    if (s.pending) {
      s.notify('Confirm or cancel the choice in the dialog first.', 'info', null, at);
      return;
    }
    const out = resolveTileClick(game, uiSelection(s), tile);
    switch (out.kind) {
      case 'dispatch':
        if (s.dispatch(out.action, at) && out.action.type === 'TOURIST_SPRAY') set({ spraying: false });
        return;
      case 'confirm':
        set({ pending: out.action, feedback: null });
        return;
      case 'select':
        set({ selectedPiece: out.pieceId });
        s.notify(out.message, 'info', null, at);
        return;
      case 'deselect':
        set({ selectedPiece: null });
        s.notify(out.message, 'info', null, at);
        return;
      case 'reject':
        set((st) => ({ flash: { seq: st.flash.seq + 1, tile, tone: 'warn' } }));
        s.notify(out.reason, 'warn', out.hint, at);
        return;
      case 'inspect':
        s.notify(out.message, 'info', out.hint ?? null, at);
        return;
    }
  },

  setHover: (tile, pointer) => {
    const cur = get();
    if (cur.hoverTile !== tile || (pointer !== undefined && pointer !== cur.pointer)) set({ hoverTile: tile, ...(pointer !== undefined ? { pointer } : {}) });
  },

  setSpraying: (on) => {
    const game = get().game;
    if (on && game) {
      const guide = turnGuide(game, { spraying: true, selectedPiece: null });
      const spray = guide.steps.find((x) => x.id === 'spray');
      if (spray?.status !== 'todo') {
        get().notify(spray?.reason ?? 'Spraying is not available right now.', 'warn');
        return;
      }
    }
    set({ spraying: on, pending: null });
    if (on) get().nudgeBoard('Choose a lit vermin tile to spray. Esc cancels.');
  },

  selectPiece: (id) => set({ selectedPiece: id }),

  confirmPending: () => {
    const { pending, dispatch } = get();
    if (!pending) return;
    set({ pending: null });
    if (dispatch(pending) && pending.type === 'TOURIST_SPRAY') set({ spraying: false });
  },
  cancelPending: () => {
    set({ pending: null });
    get().notify('Cancelled. Nothing was changed.', 'info');
  },

  cancelSelection: () => {
    const s = get();
    if (s.pending) {
      s.cancelPending();
      return true;
    }
    if (s.spraying) {
      set({ spraying: false });
      s.notify('Spraying cancelled.', 'info');
      return true;
    }
    if (s.selectedPiece) {
      set({ selectedPiece: null });
      s.notify('Piece put down. Choose any piece to move.', 'info');
      return true;
    }
    return false;
  },

  nudgeBoard: (text) => {
    set((s) => ({ nudgeSeq: s.nudgeSeq + 1 }));
    get().notify(text, 'info');
  },

  undo: () => {
    const s = get();
    const game = s.game;
    if (!game || game.status !== 'playing') return;
    const top = s.undoStack.at(-1);
    if (!top) {
      s.notify(s.undoLock ?? 'Nothing to take back yet: no action has been taken this turn.', 'warn');
      return;
    }
    // Keep eventSeq increasing and drop the old events, so the board and sounds do not replay them.
    const restored: GameState = { ...top.state, events: [], eventSeq: game.eventSeq + 1 };
    save(restored);
    set({ game: restored, undoStack: s.undoStack.slice(0, -1), ...clearUi });
    s.notify(`Taken back: ${top.label}`, 'info');
  },

  dismissTurnCard: () => set({ turnCard: null }),
  markNarrationHeard: (id) => set((s) => ({ narrationHeard: [...s.narrationHeard, id] })),
  notify: (text, tone = 'info', hint = null, at = null) => set({ feedback: { id: ++feedbackId, text, tone, hint, at } }),
  clearFeedback: () => set({ feedback: null }),
  recenter: () => set((s) => ({ recenterSeq: s.recenterSeq + 1 })),
  zoom: (delta) => set((s) => ({ zoomRequest: { seq: s.zoomRequest.seq + 1, delta } })),
}));

/** Tiles to light up for the active player's current board step (DEC1L: "show the available spaces"). */
export function highlightTargets(game: GameState, ui: UiSelection): TileId[] {
  if (game.status !== 'playing') return [];
  const task = turnGuide(game, ui).boardTask;
  if (!task || task.kind === 'pick-piece') return [];
  return task.targets;
}

/** Validate without applying (for disabled-state checks in the panel). */
export const reasonFor = (game: GameState, action: GameAction) => validate(game, action);
