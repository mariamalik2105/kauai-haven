/**
 * Kauaʻi Haven rules engine. Pure functions over GameState; no rendering or DOM access.
 * Every rule is parameterised by RULES/ATTRACTIONS in ./config.ts.
 */
import { ATTRACTIONS, RULES } from './config';
import { Rng, randomSeed } from './rng';
import { ADJACENCY, TILE_IDS, tileTitle } from '../data/tiles';
import type {
  ActionResult,
  FactionId,
  GameAction,
  GameEvent,
  GameState,
  LogEntry,
  TileId,
  TileState,
  TurnFlags,
} from './types';

export const FACTION_LABEL: Record<FactionId, string> = {
  birds: 'Birds',
  locals: 'Locals',
  corpteva: 'Corpteva',
  tourists: 'Tourists',
};

export interface NewGameOptions {
  seed?: number;
  names?: Partial<Record<FactionId, string>>;
}

const freshTurn = (): TurnFlags => ({
  moved: false,
  acted: false,
  pieceId: null,
  actedWith: null,
  bought: false,
  sprayed: false,
  visited: false,
  built: false,
  sold: 0,
});

/* ------------------------------------------------------------------ helpers */

export function activeFaction(state: GameState): FactionId {
  return RULES.turnOrder[state.turnIndex];
}

export function isAdjacent(a: TileId, b: TileId): boolean {
  return ADJACENCY[a]?.includes(b) ?? false;
}

export function localsPieceAt(state: GameState, tile: TileId) {
  return state.locals.pieces.filter((p) => p.tile === tile);
}

/** Tiles Birds may not enter: occupied by Locals or Tourists (and, provisionally, factories). */
export function isHumanOccupied(state: GameState, tile: TileId): boolean {
  if (state.locals.pieces.some((p) => p.tile === tile)) return true;
  if (state.tourists.tile === tile) return true;
  if (RULES.birds.factoriesBlockFlight && state.tiles[tile].factory) return true;
  return false;
}

export function researchCenterStanding(state: GameState): boolean {
  return Object.values(state.tiles).some((t) => t.structure === 'research');
}

export function currentFactoryCost(state: GameState): number {
  const firstBuild = state.corpteva.factories.length <= 1;
  return firstBuild && RULES.corpteva.firstFactoryFree ? 0 : RULES.corpteva.factoryCost;
}

/** Locals structures that would be contested by a factory on `tile`. */
export function contestedStructures(state: GameState, tile: TileId): TileId[] {
  return TILE_IDS.filter((id) => state.tiles[id].structure && (id === tile || isAdjacent(id, tile)));
}

function log(state: GameState, faction: LogEntry['faction'], text: string) {
  state.log.push({ round: state.round, faction, text });
  if (state.log.length > 400) state.log.splice(0, state.log.length - 400);
}

function addVP(state: GameState, events: GameEvent[], faction: FactionId, amount: number, reason: string) {
  if (amount === 0) return;
  state.players[faction].vp += amount;
  events.push({ kind: 'vp', faction, amount, reason });
}

function checkVictory(state: GameState, events: GameEvent[]) {
  if (state.status === 'ended') return;
  // Whoever is acting reaches 10 first; check the acting faction first, then the rest in turn order.
  const order = [activeFaction(state), ...RULES.turnOrder.filter((f) => f !== activeFaction(state))];
  for (const f of order) {
    if (state.players[f].vp >= RULES.victoryPoints) {
      state.status = 'ended';
      state.winner = f;
      events.push({ kind: 'victory', faction: f });
      log(state, f, `${FACTION_LABEL[f]} reach ${RULES.victoryPoints} victory points and win.`);
      return;
    }
  }
}

function destroyStructure(
  state: GameState,
  events: GameEvent[],
  tile: TileId,
  cause: 'factory' | 'pesticide',
) {
  const t = state.tiles[tile];
  if (!t.structure) return;
  const structure = t.structure;
  t.structure = null;
  events.push({ kind: 'structure-destroyed', tile, structure, cause });
  const lost = state.locals.pieces.filter((p) => p.home === tile);
  state.locals.pieces = state.locals.pieces.filter((p) => p.home !== tile);
  for (const p of lost) events.push({ kind: 'piece-lost', pieceId: p.id });
  log(
    state,
    'locals',
    `${structure === 'farm' ? 'The farm at' : 'The research center at'} ${tileTitle(tile)} is destroyed${
      cause === 'pesticide' ? ' by pesticide' : ' to make way for a factory'
    }. Locals lose a piece.`,
  );
}

/* --------------------------------------------------------------- lifecycle */

export function createGame(opts: NewGameOptions = {}): GameState {
  const seed = opts.seed ?? randomSeed();
  const rng = new Rng(seed);
  const tiles: Record<TileId, TileState> = {};
  for (const id of TILE_IDS) {
    tiles[id] = { id, vermin: false, pesticide: false, repellent: 0, nest: false, egg: null, factory: false, structure: null };
  }
  tiles[RULES.corpteva.startTile].factory = true;
  for (const s of RULES.locals.structures) tiles[s.tile].structure = s.kind;

  const names = opts.names ?? {};
  const state: GameState = {
    schema: 1,
    seed,
    rng: 0,
    round: 1,
    turnIndex: 0,
    status: 'playing',
    winner: null,
    players: {
      birds: { name: names.birds ?? 'Birds', vp: RULES.startingVP.birds },
      locals: { name: names.locals ?? 'Locals', vp: RULES.startingVP.locals },
      corpteva: { name: names.corpteva ?? 'Corpteva', vp: RULES.startingVP.corpteva },
      tourists: { name: names.tourists ?? 'Tourists', vp: RULES.startingVP.tourists },
    },
    tiles,
    birds: { tile: null, hatched: 0 },
    locals: { pieces: RULES.locals.structures.map((s) => ({ id: `L${s.tile}`, home: s.tile, tile: s.tile })) },
    corpteva: {
      coins: RULES.corpteva.startCoins,
      pesticide: RULES.corpteva.startPesticide,
      marketPrice: RULES.corpteva.market.start,
      factories: [RULES.corpteva.startTile],
      turnsTaken: 0,
    },
    tourists: { tile: RULES.tourists.startTile, coins: RULES.tourists.startCoins, pesticide: 0, visited: [] },
    turn: freshTurn(),
    events: [],
    eventSeq: 0,
    log: [],
    lastDice: null,
  };

  const events: GameEvent[] = [{ kind: 'round', round: 1 }];
  const candidates = TILE_IDS.filter((id) => !(RULES.vermin.excludedStartTiles as readonly number[]).includes(id));
  const spawn = rng.sample(candidates, RULES.vermin.startCount);
  for (const id of spawn) state.tiles[id].vermin = true;
  events.push({ kind: 'vermin-spawn', tiles: spawn });
  log(state, 'vermin', `Vermin appear at ${spawn.map(tileTitle).join(' and ')}.`);

  startTurn(state, rng, events);
  state.rng = rng.state;
  state.events = events;
  state.eventSeq = 1;
  return state;
}

function startTurn(state: GameState, rng: Rng, events: GameEvent[]) {
  void rng;
  state.turn = freshTurn();
  const f = activeFaction(state);
  events.push({ kind: 'turn', faction: f });

  if (f === 'corpteva') {
    const c = RULES.corpteva;
    const coins = c.incomePerTurn;
    const pest = state.round >= c.productionStartsRound ? c.pesticidePerTurn : 0;
    state.corpteva.coins += coins;
    state.corpteva.pesticide += pest;
    events.push({ kind: 'income', coins, pesticide: pest });
  }

  if (f === 'birds') {
    for (const id of TILE_IDS) {
      const t = state.tiles[id];
      if (!t.egg) continue;
      t.egg.turnsLeft -= 1;
      if (t.egg.turnsLeft <= 0) {
        t.egg = null;
        state.birds.hatched += 1;
        events.push({ kind: 'egg-hatched', tile: id });
        addVP(state, events, 'birds', RULES.birds.vpPerHatch, 'An egg hatched');
        log(state, 'birds', `A chick hatches at ${tileTitle(id)}.`);
      }
    }
  }
  checkVictory(state, events);
}

/** Start-of-round phase: repellent wears down, market moves, vermin spread. */
function roundPhase(state: GameState, rng: Rng, events: GameEvent[]) {
  events.push({ kind: 'round', round: state.round });
  for (const id of TILE_IDS) {
    if (state.tiles[id].repellent > 0) state.tiles[id].repellent -= 1;
  }

  const m = RULES.corpteva.market;
  const step = rng.int(m.maxStep * 2 + 1) - m.maxStep;
  state.corpteva.marketPrice = Math.max(m.min, Math.min(m.max, state.corpteva.marketPrice + step));
  events.push({ kind: 'market', price: state.corpteva.marketPrice });

  if (state.round >= RULES.vermin.firstSpreadRound) {
    const v = RULES.vermin;
    if (v.respawnWhenGone && !TILE_IDS.some((id) => state.tiles[id].vermin)) {
      // Every infestation was cleared: new ones crop up instead of spreading (nothing left to spread from).
      const chosen = rng.sample(respawnCandidates(state), v.respawnCount);
      for (const id of chosen) infest(state, events, id);
      if (chosen.length) {
        events.push({ kind: 'vermin-spawn', tiles: chosen });
        log(state, 'vermin', `Vermin return: new infestations at ${chosen.map(tileTitle).join(' and ')}.`);
      }
    } else {
      const chosen = rng.sample(spreadCandidates(state), v.spreadPerRound);
      for (const id of chosen) infest(state, events, id);
      if (chosen.length) {
        events.push({ kind: 'vermin-spread', tiles: chosen });
        log(state, 'vermin', `Vermin spread to ${chosen.map(tileTitle).join(' and ')}.`);
      }
    }
  }
}

function infest(state: GameState, events: GameEvent[], id: TileId) {
  const t = state.tiles[id];
  t.vermin = true;
  if (t.egg) {
    t.egg = null;
    events.push({ kind: 'egg-destroyed', tile: id, by: 'vermin' });
  }
  if (t.nest) {
    t.nest = false;
    events.push({ kind: 'nest-destroyed', tile: id, by: 'vermin' });
    log(state, 'vermin', `Vermin overrun the nest at ${tileTitle(id)}.`);
  }
}

/** Where new infestations may appear once every vermin has been cleared. */
export function respawnCandidates(state: GameState): TileId[] {
  const excluded = RULES.vermin.excludedStartTiles as readonly number[];
  return TILE_IDS.filter((id) => {
    const t = state.tiles[id];
    if (excluded.includes(id) || t.repellent > 0 || t.factory) return false;
    return !(RULES.vermin.blockedByPesticide && t.pesticide);
  });
}

export function spreadCandidates(state: GameState): TileId[] {
  const set = new Set<TileId>();
  for (const id of TILE_IDS) {
    if (!state.tiles[id].vermin) continue;
    for (const n of ADJACENCY[id]) {
      const t = state.tiles[n];
      if (t.vermin || t.repellent > 0) continue;
      if (RULES.vermin.blockedByPesticide && t.pesticide) continue;
      set.add(n);
    }
  }
  return [...set].sort((a, b) => a - b);
}

/* -------------------------------------------------------------- validation */

/** Returns null when the action is legal, otherwise a player-facing reason. */
export function validate(state: GameState, action: GameAction): string | null {
  if (state.status !== 'playing') return 'The game is over.';
  const f = activeFaction(state);
  const turn = state.turn;
  const need = (faction: FactionId) => (f === faction ? null : `It is the ${FACTION_LABEL[f]}' turn.`);

  switch (action.type) {
    case 'BIRD_FLY': {
      const e = need('birds');
      if (e) return e;
      if (turn.moved) return 'The Birds have already flown this turn.';
      const t = state.tiles[action.tile];
      if (!t) return 'That is not a tile.';
      if (state.birds.tile === action.tile) return 'The Birds are already here.';
      if (isHumanOccupied(state, action.tile)) {
        if (RULES.birds.factoriesBlockFlight && t.factory) return 'Birds cannot fly onto a factory.';
        const who = state.tourists.tile === action.tile ? 'the Tourists are' : 'a Locals piece is';
        return `Birds cannot fly to a space occupied by humans — ${who} at ${tileTitle(action.tile)}.`;
      }
      if (RULES.pesticide.blocksBirds && t.pesticide) return `${tileTitle(action.tile)} is poisoned with pesticide until the Locals restore it.`;
      return null;
    }
    case 'BIRD_BUILD_NEST': {
      const e = need('birds');
      if (e) return e;
      if (turn.acted) return 'The Birds have already built or laid this turn.';
      if (state.birds.tile == null) return 'Fly to a tile first.';
      const t = state.tiles[state.birds.tile];
      if (t.nest) return 'There is already a nest here.';
      return null;
    }
    case 'BIRD_LAY_EGG': {
      const e = need('birds');
      if (e) return e;
      if (turn.acted) return 'The Birds have already built or laid this turn.';
      if (state.birds.tile == null) return 'Fly to a tile first.';
      const t = state.tiles[state.birds.tile];
      if (!t.nest) return 'An egg needs a nest. Build one first.';
      if (t.egg) return 'This nest already holds an egg.';
      if (t.vermin) return 'Birds cannot lay eggs on a tile with vermin.';
      return null;
    }
    case 'LOCALS_MOVE': {
      const e = need('locals');
      if (e) return e;
      if (turn.moved) return 'The Locals have already moved a piece this turn.';
      const piece = state.locals.pieces.find((p) => p.id === action.pieceId);
      if (!piece) return 'That piece is no longer on the board.';
      if (!state.tiles[action.tile]) return 'That is not a tile.';
      if (piece.tile === action.tile && !RULES.locals.mayStay) return 'That piece is already here. Choose a neighbouring tile.';
      if (!RULES.locals.moveAnywhere && piece.tile !== action.tile && !isAdjacent(piece.tile, action.tile))
        return `${tileTitle(action.tile)} is not next to this piece at ${tileTitle(piece.tile)}. Locals move one tile at a time, to an adjacent tile.`;
      return null;
    }
    case 'LOCALS_REPEL':
    case 'LOCALS_RESTORE':
    case 'LOCALS_COLLECT_EGG': {
      const e = need('locals');
      if (e) return e;
      if (turn.acted) return 'The Locals have already acted this turn.';
      if (RULES.locals.mustMove && !turn.moved) return 'Choose a piece first (move it or keep it where it is); it acts on its tile.';
      const piece = state.locals.pieces.find((p) => p.id === turn.pieceId) ?? null;
      if (!piece) return 'Choose a piece first (move it or keep it where it is); it acts on its tile.';
      const t = state.tiles[piece.tile];
      if (action.type === 'LOCALS_REPEL' && !t.vermin) return `There are no vermin at ${tileTitle(t.id)} to repel.`;
      if (action.type === 'LOCALS_RESTORE' && !t.pesticide) return `${tileTitle(t.id)} has not been harmed by pesticide.`;
      if (action.type === 'LOCALS_COLLECT_EGG') {
        if (!researchCenterStanding(state)) return 'Without the research center, eggs can no longer be collected.';
        if (!t.egg) return `There is no egg at ${tileTitle(t.id)} to collect.`;
      }
      return null;
    }
    case 'CORP_BUILD_FACTORY': {
      const e = need('corpteva');
      if (e) return e;
      if (turn.built) return 'Corpteva can start one factory per turn.';
      const t = state.tiles[action.tile];
      if (!t) return 'That is not a tile.';
      if (action.tile === RULES.corpteva.startTile) return 'Nothing else can be built on the original factory tile.';
      if (t.factory) return 'There is already a factory here.';
      if (state.locals.pieces.some((p) => p.tile === action.tile)) return 'A Locals piece is standing here, so no factory can go up.';
      if (state.tourists.tile === action.tile) return 'The Tourists are standing here, so no factory can go up.';
      if (state.birds.tile === action.tile) return 'The Birds are here, so no factory can go up.';
      const cost = currentFactoryCost(state);
      if (state.corpteva.coins < cost) return `A factory costs ${cost} coins; Corpteva has ${state.corpteva.coins}.`;
      return null;
    }
    case 'CORP_SELL_MARKET': {
      const e = need('corpteva');
      if (e) return e;
      if (turn.sold >= RULES.corpteva.marketSalesPerTurn) return 'Corpteva has already sold to the market this turn.';
      if (state.corpteva.pesticide < 1) return 'No pesticide in stock to sell.';
      if (state.corpteva.marketPrice <= 0) return 'The market will not pay anything right now.';
      return null;
    }
    case 'TOURIST_BUY_PESTICIDE': {
      const e = need('tourists');
      if (e) return e;
      if (turn.bought) return 'The Tourists have already been offered pesticide this turn.';
      if (state.corpteva.pesticide < 1) return 'Corpteva has no pesticide to sell.';
      if (state.tourists.coins < RULES.tourists.pesticidePrice)
        return `Pesticide costs ${RULES.tourists.pesticidePrice} coin; the Tourists have ${state.tourists.coins}.`;
      return null;
    }
    case 'TOURIST_SPRAY': {
      const e = need('tourists');
      if (e) return e;
      if (turn.sprayed) return 'The Tourists have already sprayed this turn.';
      if (state.tourists.pesticide < 1) return 'The Tourists have no pesticide. Buy some from Corpteva first.';
      const t = state.tiles[action.tile];
      if (!t) return 'That is not a tile.';
      if (action.tile !== state.tourists.tile && !isAdjacent(state.tourists.tile, action.tile))
        return `${tileTitle(action.tile)} is too far away. Pesticide can only be sprayed here or on an adjacent tile.`;
      if (!t.vermin) return `There are no vermin at ${tileTitle(action.tile)} to spray.`;
      return null;
    }
    case 'TOURIST_MOVE': {
      const e = need('tourists');
      if (e) return e;
      if (turn.moved) return 'The Tourists have already travelled this turn.';
      const t = state.tiles[action.tile];
      if (!t) return 'That is not a tile.';
      if (state.tourists.tile === action.tile) return 'The Tourists are already here.';
      if (!RULES.tourists.moveAnywhere) {
        if (!isAdjacent(state.tourists.tile, action.tile))
          return `${tileTitle(action.tile)} is not next to ${tileTitle(state.tourists.tile)}. Tourists travel one tile at a time, to an adjacent tile.`;
        if (t.vermin) return `Tourists cannot visit tiles overrun by vermin, and ${tileTitle(action.tile)} has vermin.`;
      }
      return null;
    }
    case 'TOURIST_VISIT': {
      const e = need('tourists');
      if (e) return e;
      if (turn.visited) return 'The Tourists have already visited an attraction this turn.';
      const here = state.tourists.tile;
      const a = ATTRACTIONS[here];
      if (!a) return 'There is no attraction to visit here.';
      if (state.tourists.visited.includes(here)) return `The Tourists have already visited ${tileTitle(here)}. Each attraction only counts once.`;
      if (state.tiles[here].vermin) return 'Vermin have overrun this attraction.';
      if (state.tourists.coins < a.cost) return `Entry costs ${a.cost} coins; the Tourists have ${state.tourists.coins}.`;
      return null;
    }
    case 'END_TURN': {
      if (f === 'corpteva' && RULES.corpteva.firstFactoryRequired && state.corpteva.turnsTaken === 0 && !turn.built)
        return 'On the first turn Corpteva must place its second factory.';
      if (f === 'locals' && RULES.locals.mustMove && state.locals.pieces.length > 0 && !turn.moved)
        return 'Choose one of your pieces before ending the turn: move it, or keep it where it is.';
      return null;
    }
  }
}

/* ------------------------------------------------------------------ reducer */

export function applyAction(prev: GameState, action: GameAction): ActionResult {
  const error = validate(prev, action);
  if (error) return { ok: false, state: prev, error };

  const state: GameState = structuredClone(prev);
  const rng = new Rng(state.rng);
  const events: GameEvent[] = [];
  const f = activeFaction(state);

  switch (action.type) {
    case 'BIRD_FLY': {
      const from = state.birds.tile;
      state.birds.tile = action.tile;
      state.turn.moved = true;
      events.push({ kind: 'bird-flew', from, to: action.tile });
      log(state, 'birds', `The Birds fly to ${tileTitle(action.tile)}.`);
      break;
    }
    case 'BIRD_BUILD_NEST': {
      const id = state.birds.tile!;
      state.tiles[id].nest = true;
      state.turn.acted = true;
      state.turn.actedWith = 'nest';
      events.push({ kind: 'nest-built', tile: id });
      log(state, 'birds', `The Birds build a nest at ${tileTitle(id)}.`);
      break;
    }
    case 'BIRD_LAY_EGG': {
      const id = state.birds.tile!;
      state.tiles[id].egg = { turnsLeft: RULES.birds.eggTurnsToHatch };
      state.turn.acted = true;
      state.turn.actedWith = 'egg';
      events.push({ kind: 'egg-laid', tile: id });
      log(state, 'birds', `An egg is laid at ${tileTitle(id)}. It hatches in ${RULES.birds.eggTurnsToHatch} turns.`);
      break;
    }
    case 'LOCALS_MOVE': {
      const piece = state.locals.pieces.find((p) => p.id === action.pieceId)!;
      const from = piece.tile;
      piece.tile = action.tile;
      state.turn.moved = true;
      state.turn.pieceId = piece.id;
      events.push({ kind: 'local-moved', pieceId: piece.id, from, to: action.tile });
      log(
        state,
        'locals',
        from === action.tile
          ? `A Locals piece stays at ${tileTitle(from)}.`
          : `A Locals piece travels from ${tileTitle(from)} to ${tileTitle(action.tile)}.`,
      );
      break;
    }
    case 'LOCALS_REPEL': {
      const piece = state.locals.pieces.find((p) => p.id === state.turn.pieceId)!;
      const t = state.tiles[piece.tile];
      t.vermin = false;
      t.repellent = RULES.locals.repellentRounds;
      state.turn.acted = true;
      state.turn.actedWith = 'repel';
      events.push({ kind: 'repelled', tile: t.id });
      addVP(state, events, 'locals', RULES.locals.vpRepel, 'Repelled vermin');
      log(state, 'locals', `The Locals repel vermin at ${tileTitle(t.id)}.`);
      break;
    }
    case 'LOCALS_RESTORE': {
      const piece = state.locals.pieces.find((p) => p.id === state.turn.pieceId)!;
      const t = state.tiles[piece.tile];
      t.pesticide = false;
      state.turn.acted = true;
      state.turn.actedWith = 'restore';
      events.push({ kind: 'restored', tile: t.id });
      addVP(state, events, 'locals', RULES.locals.vpRestore, 'Restored a tile');
      log(state, 'locals', `The Locals restore ${tileTitle(t.id)} after pesticide.`);
      break;
    }
    case 'LOCALS_COLLECT_EGG': {
      const piece = state.locals.pieces.find((p) => p.id === state.turn.pieceId)!;
      const t = state.tiles[piece.tile];
      t.egg = null;
      state.turn.acted = true;
      state.turn.actedWith = 'collect';
      events.push({ kind: 'egg-collected', tile: t.id });
      addVP(state, events, 'locals', RULES.locals.vpCollectEgg, 'Collected an egg');
      log(state, 'locals', `The Locals carry an egg from ${tileTitle(t.id)} to the research center.`);
      break;
    }
    case 'CORP_BUILD_FACTORY': {
      const cost = currentFactoryCost(state);
      state.corpteva.coins -= cost;
      state.turn.built = true;
      const contested = contestedStructures(state, action.tile);
      let corpWins = true;
      if (contested.length > 0) {
        const corp: number[] = [];
        const loc: number[] = [];
        // Higher roll wins; ties are re-rolled (PROVISIONAL — RULE_CONFLICTS #7).
        do {
          corp.push(rng.die(RULES.corpteva.challengeDieSides));
          loc.push(rng.die(RULES.corpteva.challengeDieSides));
        } while (corp[corp.length - 1] + RULES.corpteva.challengeCorptevaBonus === loc[loc.length - 1]);
        corpWins = corp[corp.length - 1] + RULES.corpteva.challengeCorptevaBonus > loc[loc.length - 1];
        const result = { corpteva: corp, locals: loc, winner: corpWins ? 'corpteva' : 'locals', tile: action.tile } as const;
        state.lastDice = { ...result, corpteva: [...corp], locals: [...loc] };
        events.push({ kind: 'dice', result: state.lastDice });
        log(
          state,
          'corpteva',
          `The Locals challenge the factory at ${tileTitle(action.tile)}: Corpteva rolls ${corp.at(-1)}${
            RULES.corpteva.challengeCorptevaBonus ? ` +${RULES.corpteva.challengeCorptevaBonus}` : ''
          }, Locals roll ${loc.at(-1)}.`,
        );
      }
      if (!corpWins) {
        events.push({ kind: 'factory-blocked', tile: action.tile });
        log(state, 'corpteva', `The Locals win the challenge. No factory at ${tileTitle(action.tile)}${cost ? `; Corpteva loses ${cost} coins` : ''}.`);
        break;
      }
      for (const id of contested) destroyStructure(state, events, id, 'factory');
      const t = state.tiles[action.tile];
      if (t.egg) events.push({ kind: 'egg-destroyed', tile: t.id, by: 'factory' });
      if (t.nest) events.push({ kind: 'nest-destroyed', tile: t.id, by: 'factory' });
      Object.assign(t, { nest: false, egg: null, vermin: false, pesticide: false, repellent: 0, factory: true });
      state.corpteva.factories.push(t.id);
      events.push({ kind: 'factory-built', tile: t.id });
      addVP(state, events, 'corpteva', RULES.corpteva.vpPerFactory, 'Built a factory');
      log(state, 'corpteva', `Corpteva builds a factory at ${tileTitle(t.id)}.`);
      break;
    }
    case 'CORP_SELL_MARKET': {
      const price = state.corpteva.marketPrice;
      state.corpteva.pesticide -= 1;
      state.corpteva.coins += price;
      state.turn.sold += 1;
      events.push({ kind: 'sold-market', price });
      log(state, 'corpteva', `Corpteva sells pesticide on the open market for ${price} coin${price === 1 ? '' : 's'}.`);
      break;
    }
    case 'TOURIST_BUY_PESTICIDE': {
      const price = RULES.tourists.pesticidePrice;
      state.tourists.coins -= price;
      state.tourists.pesticide += 1;
      state.corpteva.pesticide -= 1;
      state.corpteva.coins += RULES.corpteva.touristSalePrice;
      state.turn.bought = true;
      events.push({ kind: 'bought' });
      log(state, 'tourists', `The Tourists buy pesticide from Corpteva for ${price} coin.`);
      break;
    }
    case 'TOURIST_SPRAY': {
      const t = state.tiles[action.tile];
      state.tourists.pesticide -= 1;
      t.vermin = false;
      t.pesticide = true;
      state.turn.sprayed = true;
      events.push({ kind: 'sprayed', tile: t.id });
      log(state, 'tourists', `The Tourists spray pesticide at ${tileTitle(t.id)}.`);
      if (RULES.pesticide.destroysFarmsOnOrAdjacent) {
        for (const id of TILE_IDS) {
          const s = state.tiles[id];
          if (s.structure === 'farm' && (id === t.id || isAdjacent(id, t.id))) destroyStructure(state, events, id, 'pesticide');
        }
      }
      break;
    }
    case 'TOURIST_MOVE': {
      const from = state.tourists.tile;
      state.tourists.tile = action.tile;
      state.turn.moved = true;
      events.push({ kind: 'tourist-moved', from, to: action.tile });
      log(state, 'tourists', `The Tourists travel to ${tileTitle(action.tile)}.`);
      break;
    }
    case 'TOURIST_VISIT': {
      const here = state.tourists.tile;
      const a = ATTRACTIONS[here];
      state.tourists.coins -= a.cost;
      state.tourists.visited.push(here);
      state.turn.visited = true;
      events.push({ kind: 'visited', tile: here });
      addVP(state, events, 'tourists', a.vp, `Visited ${tileTitle(here)}`);
      log(state, 'tourists', `The Tourists visit ${tileTitle(here)} (${a.cost} coin${a.cost === 1 ? '' : 's'}, +${a.vp} VP).`);
      break;
    }
    case 'END_TURN': {
      if (f === 'corpteva') state.corpteva.turnsTaken += 1;
      checkVictory(state, events);
      if (state.status !== 'playing') break;
      state.turnIndex += 1;
      if (state.turnIndex >= RULES.turnOrder.length) {
        state.turnIndex = 0;
        state.round += 1;
        roundPhase(state, rng, events);
      }
      startTurn(state, rng, events);
      break;
    }
  }

  checkVictory(state, events);
  state.rng = rng.state;
  state.events = events;
  state.eventSeq = prev.eventSeq + 1;
  return { ok: true, state };
}

/* ------------------------------------------------------------ enumeration */

/** All legal actions for the active faction (used for highlighting and tests). */
export function legalActions(state: GameState): GameAction[] {
  if (state.status !== 'playing') return [];
  const f = activeFaction(state);
  const out: GameAction[] = [];
  const tryAdd = (a: GameAction) => {
    if (validate(state, a) === null) out.push(a);
  };
  if (f === 'birds') {
    TILE_IDS.forEach((tile) => tryAdd({ type: 'BIRD_FLY', tile }));
    tryAdd({ type: 'BIRD_BUILD_NEST' });
    tryAdd({ type: 'BIRD_LAY_EGG' });
  } else if (f === 'locals') {
    for (const p of state.locals.pieces) TILE_IDS.forEach((tile) => tryAdd({ type: 'LOCALS_MOVE', pieceId: p.id, tile }));
    tryAdd({ type: 'LOCALS_REPEL' });
    tryAdd({ type: 'LOCALS_RESTORE' });
    tryAdd({ type: 'LOCALS_COLLECT_EGG' });
  } else if (f === 'corpteva') {
    TILE_IDS.forEach((tile) => tryAdd({ type: 'CORP_BUILD_FACTORY', tile }));
    tryAdd({ type: 'CORP_SELL_MARKET' });
  } else {
    tryAdd({ type: 'TOURIST_BUY_PESTICIDE' });
    TILE_IDS.forEach((tile) => tryAdd({ type: 'TOURIST_SPRAY', tile }));
    TILE_IDS.forEach((tile) => tryAdd({ type: 'TOURIST_MOVE', tile }));
    tryAdd({ type: 'TOURIST_VISIT' });
  }
  tryAdd({ type: 'END_TURN' });
  return out;
}

/** Tiles that a tile-targeted action type can legally target right now. */
export function legalTargets(state: GameState, type: 'BIRD_FLY' | 'CORP_BUILD_FACTORY' | 'TOURIST_SPRAY' | 'TOURIST_MOVE', pieceId?: string): TileId[];
export function legalTargets(state: GameState, type: 'LOCALS_MOVE', pieceId: string): TileId[];
export function legalTargets(state: GameState, type: string, pieceId?: string): TileId[] {
  return TILE_IDS.filter((tile) => {
    const action = (type === 'LOCALS_MOVE' ? { type, pieceId, tile } : { type, tile }) as GameAction;
    return validate(state, action) === null;
  });
}
