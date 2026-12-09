/**
 * Board click resolution. Pure: given the game, the UI selection and a clicked tile, decide what
 * happens. Every outcome carries player-facing text, so a click can never fail silently, and
 * rejected clicks never change GameState (the engine is only called with legal actions).
 */
import { activeFaction, validate } from '../engine/game';
import { RULES } from '../engine/config';
import { pieceName, turnGuide, type UiSelection } from '../engine/guidance';
import type { GameAction, GameState, TileId } from '../engine/types';
import { ADJACENCY, tileTitle } from '../data/tiles';

export type ClickOutcome =
  /** Apply immediately. */
  | { kind: 'dispatch'; action: GameAction }
  /** Irreversible/costly: ask the player first. */
  | { kind: 'confirm'; action: GameAction }
  | { kind: 'select'; pieceId: string; message: string }
  | { kind: 'deselect'; message: string }
  /** An attempted action the rules do not allow. */
  | { kind: 'reject'; reason: string; hint: string | null }
  /** No board action is pending: the click only inspects the tile. */
  | { kind: 'inspect'; message: string; hint?: string };

export function resolveTileClick(game: GameState, ui: UiSelection, tile: TileId): ClickOutcome {
  if (game.status !== 'playing') return { kind: 'inspect', message: 'The game is over.' };
  const f = activeFaction(game);
  const guide = turnGuide(game, ui);
  const task = guide.boardTask;
  const name = tileTitle(tile);

  if (!task) {
    // The faction's board step is finished (or never existed this turn): this is an inspection.
    const done: Record<typeof f, string> = {
      birds: 'The Birds have already flown this turn.',
      locals: game.locals.pieces.length ? 'The Locals have already moved a piece this turn.' : 'The Locals have no pieces left to move.',
      corpteva: 'Corpteva has already started a factory this turn.',
      tourists: 'The Tourists have already travelled this turn.',
    };
    let hint = guide.headline;
    if (f === 'tourists' && guide.steps.some((s) => s.id === 'spray' && s.status === 'todo'))
      hint = 'To spray pesticide, choose “Spray pesticide” in the panel first.';
    // Phrased as an inspection of the tile (never as a character speaking).
    return { kind: 'inspect', message: `Tile ${tile}, ${name}, inspected. ${done[f]}`, hint };
  }

  switch (task.kind) {
    case 'fly': {
      const action: GameAction = { type: 'BIRD_FLY', tile };
      const reason = validate(game, action);
      return reason ? { kind: 'reject', reason, hint: task.targets.length ? 'Lit tiles are open to the Birds.' : null } : { kind: 'dispatch', action };
    }
    case 'pick-piece': {
      const here = game.locals.pieces.filter((p) => p.tile === tile);
      if (here.length)
        return {
          kind: 'select',
          pieceId: here[0].id,
          message: RULES.locals.moveAnywhere
            ? `${pieceName(game, here[0].id)} selected. Click any tile to move it${RULES.locals.mayStay ? ', or its own tile to keep it here' : ''}.`
            : `${pieceName(game, here[0].id)} selected. Now click a lit neighbouring tile.`,
        };
      const near = game.locals.pieces.filter((p) => validate(game, { type: 'LOCALS_MOVE', pieceId: p.id, tile }) === null);
      return {
        kind: 'reject',
        reason: 'Select one of your pieces before choosing a destination.',
        hint: RULES.locals.moveAnywhere
          ? `Click one of your circled pieces first, then ${name}.`
          : near.length
            ? `${near.map((p) => `The ${pieceName(game, p.id)}`).join(' or ')} can reach ${name}: click ${near.length > 1 ? 'one of them' : 'it'} first.`
            : `No Locals piece is next to ${name}. Your pieces are circled on the board.`,
      };
    }
    case 'move-piece': {
      const action: GameAction = { type: 'LOCALS_MOVE', pieceId: task.pieceId, tile };
      const reason = validate(game, action);
      const here = game.locals.pieces.filter((p) => p.tile === tile);
      const selected = game.locals.pieces.find((p) => p.id === task.pieceId);
      // A tile holding only other Locals pieces switches the selection (that piece could simply act there itself;
      // moving onto it is still possible from the panel's tile list).
      if (here.length && selected && selected.tile !== tile)
        return { kind: 'select', pieceId: here[0].id, message: `${pieceName(game, here[0].id)} selected instead.` };
      if (!reason) return { kind: 'dispatch', action };
      if (here.length) {
        // Clicking the selected piece's own tile cycles through stacked pieces, then deselects.
        const idx = here.findIndex((p) => p.id === task.pieceId);
        if (idx === -1) return { kind: 'select', pieceId: here[0].id, message: `${pieceName(game, here[0].id)} selected instead.` };
        if (idx < here.length - 1) return { kind: 'select', pieceId: here[idx + 1].id, message: `${pieceName(game, here[idx + 1].id)} selected.` };
        return { kind: 'deselect', message: `${pieceName(game, task.pieceId)} put down. Choose any piece to move.` };
      }
      return { kind: 'reject', reason, hint: selected ? `Lit tiles are next to ${tileTitle(selected.tile)}.` : null };
    }
    case 'build': {
      const action: GameAction = { type: 'CORP_BUILD_FACTORY', tile };
      const reason = validate(game, action);
      return reason ? { kind: 'reject', reason, hint: task.targets.length ? 'Lit tiles are open building sites.' : null } : { kind: 'confirm', action };
    }
    case 'travel': {
      const action: GameAction = { type: 'TOURIST_MOVE', tile };
      const reason = validate(game, action);
      return reason
        ? { kind: 'reject', reason, hint: task.targets.length ? (RULES.tourists.moveAnywhere ? 'Click any other tile to travel there.' : 'Lit tiles are neighbours free of vermin.') : null }
        : { kind: 'dispatch', action };
    }
    case 'spray': {
      const action: GameAction = { type: 'TOURIST_SPRAY', tile };
      const reason = validate(game, action);
      if (reason) return { kind: 'reject', reason, hint: task.targets.length ? 'Lit tiles have vermin within reach. Press Esc to cancel spraying.' : null };
      // Spraying next to a farm destroys it: confirm before something irreversible happens to the Locals.
      const hitsFarm = Object.values(game.tiles).some((t) => t.structure === 'farm' && (t.id === tile || ADJACENCY[tile].includes(t.id)));
      return hitsFarm ? { kind: 'confirm', action } : { kind: 'dispatch', action };
    }
  }
}
