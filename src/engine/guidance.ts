/**
 * Turn guidance derived from the authoritative GameState. Pure: no DOM, no store.
 *
 * Every status and reason here comes from the engine (`validate`, `legalTargets`, RULES), so the
 * guidance can never describe a move the engine would refuse, or hide one it would accept.
 * The wording is developer-written UI instruction (not character dialogue); the writers' lines
 * are shown separately by the narrator panel.
 */
import { ATTRACTIONS, RULES } from './config';
import {
  FACTION_LABEL,
  activeFaction,
  contestedStructures,
  currentFactoryCost,
  legalActions,
  legalTargets,
  researchCenterStanding,
  validate,
} from './game';
import { ADJACENCY, TILE_IDS, tileTitle } from '../data/tiles';
import type { FactionId, GameState, TileId } from './types';

/** How the player is currently using the board (UI state, owned by the store). */
export interface UiSelection {
  /** Tourists: the Spray action has been chosen and is waiting for a tile. */
  spraying: boolean;
  /** Locals: the piece picked up and waiting for a destination. */
  selectedPiece: string | null;
}

export const NO_SELECTION: UiSelection = { spraying: false, selectedPiece: null };

export type StepStatus = 'done' | 'todo' | 'blocked';

export interface GuideStep {
  id: StepId;
  label: string;
  /** Short line describing cost/effect. */
  effect: string;
  required: boolean;
  status: StepStatus;
  /** Why the step cannot be taken right now (status 'blocked'). */
  reason: string | null;
  /** Where the step is performed. */
  where: 'board' | 'panel' | 'panel+board';
}

export type StepId =
  | 'fly'
  | 'nest'
  | 'egg'
  | 'move'
  | 'repel'
  | 'restore'
  | 'collect'
  | 'build'
  | 'sell'
  | 'buy'
  | 'travel'
  | 'spray'
  | 'visit';

export interface TurnGuide {
  faction: FactionId;
  /** One line: what the player should do next. Always present while the game is playing. */
  headline: string;
  /** Supporting sentence (shown when detailed guidance is on). */
  detail: string | null;
  steps: GuideStep[];
  /** Which board interaction is active right now, if any. */
  boardTask: BoardTask | null;
  canEnd: boolean;
  endReason: string | null;
  /** Summary shown under the End-turn button. */
  endNote: string;
  /** True when nothing but ending the turn is possible. */
  onlyEndLeft: boolean;
}

export type BoardTask =
  | { kind: 'fly'; targets: TileId[] }
  | { kind: 'pick-piece'; pieces: string[] }
  | { kind: 'move-piece'; pieceId: string; targets: TileId[]; featured: TileId[] }
  | { kind: 'build'; targets: TileId[] }
  | { kind: 'travel'; targets: TileId[]; featured: TileId[] }
  | { kind: 'spray'; targets: TileId[] };

/* ----------------------------------------------------------------- helpers */

export function pieceName(state: GameState, pieceId: string): string {
  const p = state.locals.pieces.find((x) => x.id === pieceId);
  if (!p) return 'Locals piece';
  return p.home === 20 ? 'Research center piece' : `${tileTitle(p.home)} farm piece`;
}

/** Fewest Tourist trips from `from` to each tile. With REV7 free travel every other tile is one trip away;
 *  otherwise one adjacent step at a time, never onto vermin (the older TOURIST_MOVE rule). */
export function touristDistances(state: GameState, from: TileId): Map<TileId, number> {
  const dist = new Map<TileId, number>([[from, 0]]);
  if (RULES.tourists.moveAnywhere) {
    for (const id of TILE_IDS) if (id !== from) dist.set(id, 1);
    return dist;
  }
  const queue = [from];
  while (queue.length) {
    const t = queue.shift()!;
    for (const n of ADJACENCY[t]) {
      if (dist.has(n) || state.tiles[n].vermin) continue;
      dist.set(n, dist.get(t)! + 1);
      queue.push(n);
    }
  }
  return dist;
}

/** Unvisited attractions the Tourists can afford and visit (no vermin there), nearest first, then most VP. */
export function touristPlan(state: GameState): { tile: TileId; steps: number; cost: number; vp: number }[] {
  const dist = touristDistances(state, state.tourists.tile);
  return Object.keys(ATTRACTIONS)
    .map(Number)
    .filter(
      (t) => !state.tourists.visited.includes(t) && ATTRACTIONS[t].cost <= state.tourists.coins && dist.has(t) && !state.tiles[t].vermin,
    )
    .map((t) => ({ tile: t, steps: dist.get(t)!, cost: ATTRACTIONS[t].cost, vp: ATTRACTIONS[t].vp }))
    .sort((a, b) => a.steps - b.steps || b.vp - a.vp || a.tile - b.tile);
}

/** What a Locals piece could do after stepping onto `tile` (for previews). */
export function localsOpportunities(state: GameState, tile: TileId): string[] {
  const t = state.tiles[tile];
  const out: string[] = [];
  if (t.vermin) out.push(`repel vermin (+${RULES.locals.vpRepel} VP)`);
  if (t.pesticide) out.push(`restore the land (+${RULES.locals.vpRestore} VP)`);
  if (t.egg && researchCenterStanding(state)) out.push(`collect the egg (+${RULES.locals.vpCollectEgg} VP)`);
  return out;
}

function step(
  state: GameState,
  s: Omit<GuideStep, 'status' | 'reason'> & { done: boolean; reason: string | null },
): GuideStep {
  void state;
  const { done, reason, ...rest } = s;
  return { ...rest, status: done ? 'done' : reason ? 'blocked' : 'todo', reason: done ? null : reason };
}

function joinOr(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`;
}

/* ------------------------------------------------------------- main entry */

const guideCache = new WeakMap<GameState, Map<string, TurnGuide>>();

/** Memoised per GameState object (states are immutable), so renderers can call this every frame. */
export function turnGuide(state: GameState, ui: UiSelection = NO_SELECTION): TurnGuide {
  const key = `${ui.spraying ? 1 : 0}|${ui.selectedPiece ?? ''}`;
  let byUi = guideCache.get(state);
  if (!byUi) guideCache.set(state, (byUi = new Map()));
  let g = byUi.get(key);
  if (!g) byUi.set(key, (g = computeGuide(state, ui)));
  return g;
}

function computeGuide(state: GameState, ui: UiSelection): TurnGuide {
  const f = activeFaction(state);
  const endReason = validate(state, { type: 'END_TURN' });
  const others = legalActions(state).filter((a) => a.type !== 'END_TURN');
  const base = { faction: f, canEnd: endReason === null, endReason, onlyEndLeft: others.length === 0 && endReason === null };
  const g =
    f === 'birds' ? birdsGuide(state) : f === 'locals' ? localsGuide(state, ui) : f === 'corpteva' ? corptevaGuide(state) : touristsGuide(state, ui);
  const open = g.steps.filter((s) => s.status === 'todo' && !s.required).map((s) => s.label.toLowerCase());
  const endNote = endReason
    ? endReason
    : open.length
      ? `You can end your turn now. Still available: ${joinOr(open)}.`
      : 'Nothing else to do this turn. End your turn to pass to the next player.';
  return { ...base, ...g, endNote };
}

type Partial = Pick<TurnGuide, 'headline' | 'detail' | 'steps' | 'boardTask'>;

/* ------------------------------------------------------------------- Birds */
function birdsGuide(state: GameState): Partial {
  const turn = state.turn;
  const here = state.birds.tile;
  const flyTargets = turn.moved ? [] : legalTargets(state, 'BIRD_FLY');
  const firstFlight = here == null;
  const nestReason = validate(state, { type: 'BIRD_BUILD_NEST' });
  const eggReason = validate(state, { type: 'BIRD_LAY_EGG' });
  const steps: GuideStep[] = [
    step(state, {
      id: 'fly',
      label: firstFlight ? 'Land on the island' : 'Fly',
      effect: 'Any tile not occupied by humans, a factory or pesticide.',
      required: false,
      where: 'board',
      done: turn.moved,
      reason: turn.moved ? null : flyTargets.length ? null : 'Every tile is closed to the Birds right now.',
    }),
    step(state, {
      id: 'nest',
      label: 'Build a nest',
      effect: 'Where the Birds are. Needed before an egg can be laid.',
      required: false,
      where: 'panel',
      done: turn.acted && (turn.actedWith ? turn.actedWith === 'nest' : !!here && state.tiles[here].nest && !state.tiles[here].egg),
      reason: nestReason,
    }),
    step(state, {
      id: 'egg',
      label: 'Lay an egg',
      effect: `In the nest here. Hatches after ${RULES.birds.eggTurnsToHatch} Birds turns for +${RULES.birds.vpPerHatch} VP.`,
      required: false,
      where: 'panel',
      done: turn.acted && (turn.actedWith ? turn.actedWith === 'egg' : !!here && !!state.tiles[here].egg),
      reason: eggReason,
    }),
  ];
  let headline: string;
  let detail: string | null = null;
  if (firstFlight && !turn.moved) {
    headline = 'Choose where the Birds land: click any lit tile.';
    detail = 'The Birds begin off the board. Humans, factories and pesticide close a tile to them. After landing you can build a nest.';
  } else if (!turn.moved && !turn.acted) {
    const options: string[] = ['fly to a lit tile'];
    if (!eggReason) options.unshift(`lay an egg here at ${tileTitle(here!)}`);
    else if (!nestReason) options.unshift(`build a nest here at ${tileTitle(here!)}`);
    headline = `Fly to a lit tile, or act where you are.`;
    detail = `You may ${joinOr(options)}. Flying is optional; you get one nest-or-egg action per turn.`;
  } else if (!turn.acted) {
    if (!eggReason) {
      headline = `Lay an egg in the nest at ${tileTitle(here!)}.`;
      detail = `It hatches after ${RULES.birds.eggTurnsToHatch} Birds turns for +${RULES.birds.vpPerHatch} VP, unless vermin reach it first.`;
    } else if (!nestReason) {
      headline = `Build a nest at ${tileTitle(here!)}.`;
      detail = state.tiles[here!].vermin
        ? 'Vermin are here, so no egg can be laid on this tile until they leave.'
        : 'Next Birds turn you can lay an egg in it.';
    } else {
      headline = 'Nothing more to do here. End your turn.';
      detail = eggReason;
    }
  } else {
    headline = 'Done for this turn. End your turn.';
  }
  return { headline, detail, steps, boardTask: turn.moved ? null : { kind: 'fly', targets: flyTargets } };
}

/* ------------------------------------------------------------------ Locals */
function localsGuide(state: GameState, ui: UiSelection): Partial {
  const turn = state.turn;
  const pieces = state.locals.pieces;
  if (pieces.length === 0) {
    return {
      headline: 'The Locals have no pieces left. End your turn.',
      detail: 'Every farm and the research center have been lost, so the Locals can only pass.',
      steps: [],
      boardTask: null,
    };
  }
  const moved = pieces.find((p) => p.id === turn.pieceId) ?? null;
  const steps: GuideStep[] = [
    step(state, {
      id: 'move',
      label: 'Move one piece',
      effect: RULES.locals.moveAnywhere
        ? `To any tile${RULES.locals.mayStay ? ', or keep it where it is' : ''}. Choosing a piece is required every turn.`
        : 'One step to a neighbouring tile. Required every turn.',
      required: RULES.locals.mustMove,
      where: 'board',
      done: turn.moved,
      reason: null,
    }),
  ];
  const actionMeta: [StepId, 'LOCALS_REPEL' | 'LOCALS_RESTORE' | 'LOCALS_COLLECT_EGG', string, string][] = [
    ['repel', 'LOCALS_REPEL', 'Repel vermin', `+${RULES.locals.vpRepel} VP. Protects the tile for ${RULES.locals.repellentRounds} rounds.`],
    ['restore', 'LOCALS_RESTORE', 'Restore the land', `+${RULES.locals.vpRestore} VP. Heals pesticide so Birds can return.`],
    ['collect', 'LOCALS_COLLECT_EGG', 'Collect an egg', `+${RULES.locals.vpCollectEgg} VP. Carries it to the research center.`],
  ];
  for (const [id, type, label, effect] of actionMeta) {
    const reason = validate(state, { type });
    steps.push(step(state, { id, label, effect, required: false, where: 'panel', done: false, reason: turn.acted ? null : reason }));
  }
  // Only the action actually taken counts as done; the others become unavailable (one action per turn).
  if (turn.acted) {
    for (const s of steps) {
      if (s.id === 'move') continue;
      const took = turn.actedWith ? turn.actedWith === s.id : false;
      s.status = took ? 'done' : 'blocked';
      s.reason = took ? null : 'The Locals have already acted this turn.';
    }
  }

  let headline: string;
  let detail: string | null = null;
  let boardTask: BoardTask | null = null;
  if (!turn.moved) {
    const sel = ui.selectedPiece && pieces.some((p) => p.id === ui.selectedPiece) ? ui.selectedPiece : null;
    if (sel) {
      const targets = legalTargets(state, 'LOCALS_MOVE', sel);
      const from = pieces.find((p) => p.id === sel)!.tile;
      const featured = targets.filter((t) => localsOpportunities(state, t).length > 0);
      const stay = targets.includes(from);
      headline = RULES.locals.moveAnywhere
        ? `Move the ${pieceName(state, sel)}: click any tile${stay ? `, or its own tile to stay at ${tileTitle(from)}` : ''}.`
        : `Move the ${pieceName(state, sel)}: click a lit tile next to ${tileTitle(from)}.`;
      detail = featured.length
        ? `Brightly lit tiles have something to do there: ${featured.slice(0, 4).map(tileTitle).join(', ')}. Press Esc to choose a different piece.`
        : 'No tile has vermin, pesticide damage or an egg to collect right now. Press Esc to choose a different piece.';
      boardTask = { kind: 'move-piece', pieceId: sel, targets, featured };
    } else {
      headline = 'Choose a piece: click a circled Locals piece.';
      detail = RULES.locals.moveAnywhere
        ? `Each turn one piece moves to any tile${RULES.locals.mayStay ? ' or stays where it is' : ''}. It may then repel vermin, restore the land or collect an egg on that tile.`
        : 'Moving one piece is required each turn. After it moves it may repel vermin, restore the land or collect an egg where it lands.';
      const useful = new Set<TileId>();
      for (const p of pieces)
        for (const n of RULES.locals.moveAnywhere ? TILE_IDS : ADJACENCY[p.tile])
          if (validate(state, { type: 'LOCALS_MOVE', pieceId: p.id, tile: n }) === null && localsOpportunities(state, n).length) useful.add(n);
      if (useful.size)
        detail += ` Worth a look: ${[...useful]
          .sort((a, b) => a - b)
          .slice(0, 4)
          .map(tileTitle)
          .join(', ')}.`;
      boardTask = { kind: 'pick-piece', pieces: pieces.map((p) => p.id) };
    }
  } else if (!turn.acted && moved) {
    const can = steps.filter((s) => s.id !== 'move' && s.status === 'todo');
    if (can.length) {
      headline = `Your piece is at ${tileTitle(moved.tile)}. ${can.map((s) => s.label).join(' or ')} here, or end your turn.`;
      detail = 'One action per turn, at the tile where the piece landed. It is optional.';
    } else {
      headline = `Nothing to do at ${tileTitle(moved.tile)}. End your turn.`;
      detail = 'Actions need vermin, a pesticide-harmed tile or an egg on the tile where the piece landed.';
    }
  } else {
    headline = 'Done for this turn. End your turn.';
  }
  return { headline, detail, steps, boardTask };
}

/* ---------------------------------------------------------------- Corpteva */
function corptevaGuide(state: GameState): Partial {
  const turn = state.turn;
  const c = state.corpteva;
  const required = RULES.corpteva.firstFactoryRequired && c.turnsTaken === 0;
  const cost = currentFactoryCost(state);
  const targets = turn.built ? [] : legalTargets(state, 'CORP_BUILD_FACTORY');
  let buildReason: string | null = null;
  if (!turn.built && targets.length === 0) {
    buildReason = c.coins < cost ? `A factory costs ${cost} coins; Corpteva has ${c.coins}.` : 'There is no open site for a factory.';
  }
  const sellReason = validate(state, { type: 'CORP_SELL_MARKET' });
  const steps: GuideStep[] = [
    step(state, {
      id: 'build',
      label: required ? 'Build your second factory' : 'Build a factory',
      effect: `${cost === 0 ? 'Free' : `${cost} coins`} · +${RULES.corpteva.vpPerFactory} VP. Destroys what is on the tile.`,
      required,
      where: 'board',
      done: turn.built,
      reason: buildReason,
    }),
    step(state, {
      id: 'sell',
      label: 'Sell to the open market',
      effect: `1 pesticide for ${c.marketPrice} coin${c.marketPrice === 1 ? '' : 's'} (today’s price).`,
      required: false,
      where: 'panel',
      done: turn.sold >= RULES.corpteva.marketSalesPerTurn,
      reason: sellReason,
    }),
  ];
  let headline: string;
  let detail: string | null = null;
  if (!turn.built && required) {
    headline = 'Build your second factory: click any lit tile. Required this turn.';
    detail = `It is free and earns +${RULES.corpteva.vpPerFactory} VP. Sites lit in white are next to a Locals farm or the research center, so the Locals will challenge with a dice roll.`;
  } else if (!turn.built && targets.length) {
    headline = `Build a factory (${cost} coins) by clicking a lit tile, or sell pesticide.`;
    detail = `You have ${c.coins} coins. Each factory earns +${RULES.corpteva.vpPerFactory} VP. Both actions are optional.`;
  } else if (!turn.built) {
    headline = sellReason ? 'No action available. End your turn.' : 'You can sell pesticide to the open market, then end your turn.';
    detail = `${buildReason} You earn ${RULES.corpteva.incomePerTurn} coin each turn, plus ${RULES.corpteva.touristSalePrice} whenever the Tourists buy your pesticide.`;
  } else if (!sellReason) {
    headline = 'Factory done. You may sell 1 pesticide to the open market, then end your turn.';
  } else {
    headline = 'Done for this turn. End your turn.';
  }
  return { headline, detail, steps, boardTask: turn.built ? null : { kind: 'build', targets } };
}

/* ---------------------------------------------------------------- Tourists */
function touristsGuide(state: GameState, ui: UiSelection): Partial {
  const turn = state.turn;
  const tr = state.tourists;
  const here = tr.tile;
  const moveTargets = turn.moved ? [] : legalTargets(state, 'TOURIST_MOVE');
  const sprayTargets = turn.sprayed ? [] : legalTargets(state, 'TOURIST_SPRAY');
  const visitReason = validate(state, { type: 'TOURIST_VISIT' });
  const buyReason = validate(state, { type: 'TOURIST_BUY_PESTICIDE' });
  let sprayReason: string | null = null;
  if (!turn.sprayed && sprayTargets.length === 0) {
    sprayReason =
      tr.pesticide < 1
        ? buyReason
          ? 'The Tourists have no pesticide.'
          : 'The Tourists have no pesticide. Buy some from Corpteva first.'
        : `No vermin at ${tileTitle(here)} or next to it.`;
  }
  const a = ATTRACTIONS[here];
  const steps: GuideStep[] = [
    step(state, {
      id: 'buy',
      label: 'Buy pesticide',
      effect: `${RULES.tourists.pesticidePrice} coin to Corpteva for 1 pesticide (Corpteva has ${state.corpteva.pesticide}).`,
      required: false,
      where: 'panel',
      done: turn.bought,
      reason: buyReason,
    }),
    step(state, {
      id: 'travel',
      label: 'Travel',
      effect: RULES.tourists.moveAnywhere
        ? 'To any tile on the island. Only attractions score points.'
        : 'One step to a neighbouring tile free of vermin.',
      required: false,
      where: 'board',
      done: turn.moved,
      reason: turn.moved ? null : moveTargets.length ? null : 'There is nowhere the Tourists can travel to.',
    }),
    step(state, {
      id: 'spray',
      label: 'Spray pesticide',
      effect: 'Clears vermin here or next door. Poisons the land for Birds; destroys farms on or beside it.',
      required: false,
      where: 'panel+board',
      done: turn.sprayed,
      reason: sprayReason,
    }),
    step(state, {
      id: 'visit',
      label: a ? `Visit ${tileTitle(here)}` : 'Visit an attraction',
      effect: a ? `${a.cost} coin${a.cost === 1 ? '' : 's'} → +${a.vp} VP` : 'Travel to an attraction first.',
      required: false,
      where: 'panel',
      done: turn.visited,
      reason: visitReason,
    }),
  ];
  const plan = touristPlan(state);
  let headline: string;
  let detail: string | null = null;
  let boardTask: BoardTask | null = null;
  if (ui.spraying && !turn.sprayed) {
    headline = 'Spray pesticide: click a lit vermin tile here or next door.';
    detail = 'Spraying clears the vermin but poisons the tile for Birds, and destroys any farm on or beside it. Press Esc to cancel.';
    boardTask = { kind: 'spray', targets: sprayTargets };
  } else {
    if (!visitReason) {
      headline = `You are at ${tileTitle(here)}: visit it for ${a.cost} coin${a.cost === 1 ? '' : 's'} (+${a.vp} VP).`;
      detail = turn.moved ? null : 'You can also travel on afterwards, or first.';
    } else if (!turn.moved && moveTargets.length && RULES.tourists.moveAnywhere) {
      const open = plan.filter((p) => p.steps > 0);
      headline = 'Travel: click any tile. Brightly lit tiles are attractions you can still visit.';
      detail = open.length
        ? `You have ${tr.coins} coins. Attractions open to you: ${open
            .slice(0, 5)
            .map((p) => `${tileTitle(p.tile)} (${p.cost}c → +${p.vp} VP)`)
            .join(', ')}${open.length > 5 ? ` and ${open.length - 5} more` : ''}. Visit after you arrive.`
        : 'No unvisited attraction is open to you within your budget right now; only attractions score.';
      if (!buyReason) detail += ' You may also buy pesticide.';
    } else {
      const left = steps.filter((s) => s.status === 'todo');
      headline = left.length ? `You may still ${joinOr(left.map((s) => s.label.toLowerCase()))}, or end your turn.` : 'Done for this turn. End your turn.';
      if (!turn.moved && !moveTargets.length) detail = 'There is nowhere the Tourists can travel to this turn.';
    }
    if (!turn.moved) {
      const featured = plan.filter((p) => p.steps > 0 && moveTargets.includes(p.tile)).map((p) => p.tile);
      boardTask = { kind: 'travel', targets: moveTargets, featured };
    }
  }
  return { headline, detail, steps, boardTask };
}

/* --------------------------------------------------------- board previews */

export interface TilePreview {
  /** What clicking would do, e.g. "Fly here". Null = no board action right now (inspection only). */
  verb: string | null;
  ok: boolean;
  /** Engine reason when !ok. */
  reason: string | null;
  cost: string | null;
  /** Consequences worth knowing before clicking. */
  effects: string[];
  /** For a rejected Corpteva/Tourists/Birds click: true when the tile is a contested factory site. */
  contested: boolean;
}

/** Preview of clicking `tile` for the active player's current board task. */
export function tilePreview(state: GameState, ui: UiSelection, tile: TileId): TilePreview {
  const none: TilePreview = { verb: null, ok: false, reason: null, cost: null, effects: [], contested: false };
  if (state.status !== 'playing') return none;
  const guide = turnGuide(state, ui);
  const task = guide.boardTask;
  const t = state.tiles[tile];
  if (!task) return none;
  switch (task.kind) {
    case 'fly': {
      const reason = validate(state, { type: 'BIRD_FLY', tile });
      const effects: string[] = [];
      if (!reason) {
        if (t.nest && !t.egg && !t.vermin) effects.push('There is an empty nest here: you can lay an egg after landing.');
        else if (!t.nest) effects.push('You can build a nest here after landing.');
        if (t.vermin) effects.push('Vermin are here: no egg can be laid on this tile.');
      }
      return { ...none, verb: 'Fly here', ok: !reason, reason, effects };
    }
    case 'pick-piece': {
      const here = state.locals.pieces.filter((p) => p.tile === tile);
      if (here.length) return { ...none, verb: `Pick up the ${pieceName(state, here[0].id)}`, ok: true };
      return { ...none, verb: 'Move here', ok: false, reason: 'Select one of your pieces first: click a circled Locals piece.' };
    }
    case 'move-piece': {
      const reason = validate(state, { type: 'LOCALS_MOVE', pieceId: task.pieceId, tile });
      const stack = state.locals.pieces.filter((p) => p.tile === tile);
      const selected = state.locals.pieces.find((p) => p.id === task.pieceId);
      const ownTile = selected?.tile === tile;
      // Mirrors resolveTileClick: a tile holding only other pieces → switch to one of them.
      if (stack.length && !ownTile) return { ...none, verb: `Switch to the ${pieceName(state, stack[0].id)}`, ok: true };
      if (reason && ownTile) {
        const idx = stack.findIndex((p) => p.id === task.pieceId);
        if (idx < stack.length - 1) return { ...none, verb: `Switch to the ${pieceName(state, stack[idx + 1].id)}`, ok: true };
        return { ...none, verb: `Put the ${pieceName(state, task.pieceId)} down`, ok: true };
      }
      const opp = reason ? [] : localsOpportunities(state, tile);
      return {
        ...none,
        verb: ownTile ? `Keep the ${pieceName(state, task.pieceId)} here` : `Move the ${pieceName(state, task.pieceId)} here`,
        ok: !reason,
        reason,
        effects: opp.length ? [`Then you could ${joinOr(opp)}.`] : !reason ? ['Nothing to do on this tile right now.'] : [],
      };
    }
    case 'build': {
      const reason = validate(state, { type: 'CORP_BUILD_FACTORY', tile });
      const cost = currentFactoryCost(state);
      const contested = reason ? [] : contestedStructures(state, tile);
      const effects: string[] = [];
      if (!reason) {
        const lost: string[] = [];
        if (t.nest) lost.push(t.egg ? 'a nest with an egg' : 'a nest');
        if (t.vermin) lost.push('the vermin');
        if (t.pesticide) lost.push('pesticide residue');
        if (lost.length) effects.push(`Clears ${lost.join(', ')} here.`);
        if (contested.length)
          effects.push(
            `The Locals will challenge (dice roll) to protect ${contested.map((c) => (c === 20 ? 'the research center' : `the ${tileTitle(c)} farm`)).join(' and ')}. Lose and the cost is still paid.`,
          );
      }
      return {
        ...none,
        verb: 'Build a factory here',
        ok: !reason,
        reason,
        cost: `${cost === 0 ? 'Free' : `${cost} coins`} · +${RULES.corpteva.vpPerFactory} VP`,
        effects,
        contested: contested.length > 0,
      };
    }
    case 'travel': {
      const reason = validate(state, { type: 'TOURIST_MOVE', tile });
      const a = ATTRACTIONS[tile];
      const effects: string[] = [];
      if (!reason && a && !state.tourists.visited.includes(tile)) effects.push(`Attraction: visit after arriving for ${a.cost} coin${a.cost === 1 ? '' : 's'} → +${a.vp} VP.`);
      if (!reason && a && state.tourists.visited.includes(tile)) effects.push('Already visited: it will not score again.');
      if (!reason && a && !state.tourists.visited.includes(tile) && t.vermin) effects.push('Vermin are here: it cannot be visited until they are cleared.');
      if (!reason && a && !state.tourists.visited.includes(tile) && a.cost > state.tourists.coins)
        effects.push(`You cannot afford it yet (${state.tourists.coins} coins).`);
      if (!reason && !a) effects.push('Not an attraction: travelling here scores nothing.');
      return { ...none, verb: 'Travel here', ok: !reason, reason, effects };
    }
    case 'spray': {
      const reason = validate(state, { type: 'TOURIST_SPRAY', tile });
      const effects: string[] = [];
      if (!reason) {
        effects.push('Clears the vermin. Birds cannot land here until the Locals restore it.');
        const farms = TILE_IDS.filter((id) => state.tiles[id].structure === 'farm' && (id === tile || ADJACENCY[tile].includes(id)));
        if (farms.length) effects.push(`Destroys the ${farms.map(tileTitle).join(' and ')} farm${farms.length > 1 ? 's' : ''}; the Locals lose ${farms.length > 1 ? 'those pieces' : 'that piece'}.`);
      }
      return { ...none, verb: 'Spray pesticide here', ok: !reason, reason, cost: '1 pesticide', effects };
    }
  }
}

export { FACTION_LABEL };
