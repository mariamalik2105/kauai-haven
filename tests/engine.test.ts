import { describe, expect, it } from 'vitest';
import { ATTRACTIONS, RULES } from '../src/engine/config';
import {
  activeFaction,
  applyAction,
  contestedStructures,
  createGame,
  legalActions,
  spreadCandidates,
  validate,
} from '../src/engine/game';
import type { GameAction, GameState } from '../src/engine/types';
import { ADJACENCY, TILE_IDS } from '../src/data/tiles';
import { deserialize, serialize } from '../src/engine/save';

/** Build a game with a known, empty vermin layout so tests control the board. */
function cleanGame(seed = 1): GameState {
  const g = createGame({ seed });
  for (const id of TILE_IDS) g.tiles[id].vermin = false;
  return g;
}

function act(g: GameState, a: GameAction): GameState {
  const r = applyAction(g, a);
  if (!r.ok) throw new Error(`${a.type} rejected: ${r.error}`);
  return r.state;
}

/** Advance until `faction` is active, satisfying mandatory steps on the way. */
function advanceTo(g: GameState, faction: string): GameState {
  let s = g;
  for (let i = 0; i < 12 && activeFaction(s) !== faction; i++) s = finishTurn(s);
  return s;
}

function finishTurn(g: GameState): GameState {
  let s = g;
  const f = activeFaction(s);
  if (f === 'corpteva' && s.corpteva.turnsTaken === 0 && !s.turn.built) {
    const target = [12, ...TILE_IDS].find(
      (t) => contestedStructures(s, t).length === 0 && validate(s, { type: 'CORP_BUILD_FACTORY', tile: t }) === null,
    )!;
    s = act(s, { type: 'CORP_BUILD_FACTORY', tile: target });
  }
  if (f === 'locals' && !s.turn.moved && s.locals.pieces.length) {
    const p = s.locals.pieces[0];
    s = act(s, { type: 'LOCALS_MOVE', pieceId: p.id, tile: ADJACENCY[p.tile][0] });
  }
  return act(s, { type: 'END_TURN' });
}

describe('board data', () => {
  it('has 24 tiles with symmetric, connected adjacency', () => {
    expect(TILE_IDS).toHaveLength(24);
    for (const a of TILE_IDS) for (const b of ADJACENCY[a]) expect(ADJACENCY[b]).toContain(a);
    const seen = new Set([1]);
    const stack = [1];
    while (stack.length) {
      for (const n of ADJACENCY[stack.pop()!]) {
        if (!seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    expect(seen.size).toBe(24);
  });
});

describe('setup (DEC1)', () => {
  const g = createGame({ seed: 42 });
  it('starting victory points', () => {
    expect(g.players.birds.vp).toBe(7);
    expect(g.players.locals.vp).toBe(0);
    expect(g.players.corpteva.vp).toBe(0);
    expect(g.players.tourists.vp).toBe(0);
  });
  it('locals pieces on 1, 4, 10, 20 with matching structures', () => {
    expect(g.locals.pieces.map((p) => p.tile).sort((a, b) => a - b)).toEqual([1, 4, 10, 20]);
    expect(g.tiles[1].structure).toBe('farm');
    expect(g.tiles[20].structure).toBe('research');
  });
  it('corpteva starts on tile 6 with 1 pesticide (+1 produced on its first turn, REV7)', () => {
    expect(g.tiles[6].factory).toBe(true);
    expect(RULES.corpteva.startPesticide).toBe(1);
    expect(g.corpteva.pesticide).toBe(2);
  });
  it('tourists start on tile 10 with 20 coins (REV7)', () => {
    expect(g.tourists.tile).toBe(10);
    expect(g.tourists.coins).toBe(20);
  });
  it('vermin start on exactly 2 tiles, never 1, 4, 10 or 20', () => {
    for (let seed = 0; seed < 200; seed++) {
      const s = createGame({ seed });
      const v = TILE_IDS.filter((id) => s.tiles[id].vermin);
      expect(v).toHaveLength(2);
      for (const bad of [1, 4, 10, 20]) expect(v).not.toContain(bad);
    }
  });
  it('is deterministic for a seed', () => {
    expect(createGame({ seed: 9 }).tiles).toEqual(createGame({ seed: 9 }).tiles);
  });
  it('first turn is Corpteva and they receive income and 1 pesticide from round 1 (REV7)', () => {
    expect(activeFaction(g)).toBe('corpteva');
    expect(g.corpteva.coins).toBe(RULES.corpteva.startCoins + RULES.corpteva.incomePerTurn);
    expect(g.corpteva.pesticide).toBe(RULES.corpteva.startPesticide + 1);
  });
});

describe('turn control', () => {
  it('rejects actions out of turn', () => {
    const g = cleanGame();
    expect(applyAction(g, { type: 'BIRD_FLY', tile: 15 }).ok).toBe(false);
    expect(applyAction(g, { type: 'TOURIST_VISIT' }).ok).toBe(false);
  });
  it('corpteva must place a second factory on its first turn', () => {
    const g = cleanGame();
    expect(validate(g, { type: 'END_TURN' })).toMatch(/second factory/);
  });
  it('follows the configured order and advances rounds', () => {
    let g = cleanGame();
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      seen.push(activeFaction(g));
      g = finishTurn(g);
    }
    expect(seen).toEqual([...RULES.turnOrder, ...RULES.turnOrder]);
    expect(g.round).toBe(3);
  });
});

describe('Corpteva', () => {
  it('first factory is free and earns 3 VP', () => {
    const g = cleanGame();
    const s = act(g, { type: 'CORP_BUILD_FACTORY', tile: 16 });
    expect(s.tiles[16].factory).toBe(true);
    expect(s.players.corpteva.vp).toBe(3);
    expect(s.corpteva.coins).toBe(g.corpteva.coins);
  });
  it('cannot build on tile 6, twice per turn, or on pieces', () => {
    const g = cleanGame();
    expect(validate(g, { type: 'CORP_BUILD_FACTORY', tile: 6 })).toBeTruthy();
    expect(validate(g, { type: 'CORP_BUILD_FACTORY', tile: 10 })).toBeTruthy();
    const s = act(g, { type: 'CORP_BUILD_FACTORY', tile: 16 });
    expect(validate(s, { type: 'CORP_BUILD_FACTORY', tile: 17 })).toMatch(/one factory per turn/);
  });
  it('later factories cost coins', () => {
    let g = cleanGame();
    g = act(g, { type: 'CORP_BUILD_FACTORY', tile: 16 });
    g = advanceTo(finishTurn(g), 'corpteva');
    g.corpteva.coins = RULES.corpteva.factoryCost - 1;
    expect(validate(g, { type: 'CORP_BUILD_FACTORY', tile: 17 })).toMatch(/costs/);
    g.corpteva.coins = RULES.corpteva.factoryCost;
    const s = act(g, { type: 'CORP_BUILD_FACTORY', tile: 17 });
    expect(s.corpteva.coins).toBe(0);
  });
  it('factory destroys nests and eggs on its tile', () => {
    const g = cleanGame();
    g.tiles[16].nest = true;
    g.tiles[16].egg = { turnsLeft: 2 };
    const s = act(g, { type: 'CORP_BUILD_FACTORY', tile: 16 });
    expect(s.tiles[16].nest).toBe(false);
    expect(s.tiles[16].egg).toBeNull();
  });
  it('the dice challenge is fair: each side wins about half the time (REV7 question)', () => {
    let corp = 0;
    let n = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const r = applyAction(cleanGame(seed), { type: 'CORP_BUILD_FACTORY', tile: 2 });
      if (!r.state.lastDice) continue;
      n++;
      if (r.state.lastDice.winner === 'corpteva') corp++;
    }
    expect(n).toBe(2000);
    expect(corp / n).toBeGreaterThan(0.46);
    expect(corp / n).toBeLessThan(0.54);
  });
  it('factory next to a farm triggers a dice challenge with a decisive result', () => {
    for (let seed = 0; seed < 40; seed++) {
      const g = cleanGame(seed);
      // tile 2 is adjacent to farm 1
      expect(contestedStructures(g, 2)).toContain(1);
      const s = act(g, { type: 'CORP_BUILD_FACTORY', tile: 2 });
      const d = s.lastDice!;
      expect(d.corpteva.at(-1)).not.toBe(d.locals.at(-1));
      if (d.winner === 'corpteva') {
        expect(s.tiles[2].factory).toBe(true);
        expect(s.tiles[1].structure).toBeNull();
        expect(s.locals.pieces.find((p) => p.home === 1)).toBeUndefined();
      } else {
        expect(s.tiles[2].factory).toBe(false);
        expect(s.tiles[1].structure).toBe('farm');
        expect(s.players.corpteva.vp).toBe(0);
      }
    }
  });
  it('sells pesticide to the open market at the current price', () => {
    const g = cleanGame();
    g.corpteva.marketPrice = 2;
    const s = act(g, { type: 'CORP_SELL_MARKET' });
    expect(s.corpteva.coins).toBe(g.corpteva.coins + 2);
    expect(s.corpteva.pesticide).toBe(g.corpteva.pesticide - 1);
    expect(validate(s, { type: 'CORP_SELL_MARKET' })).toBeTruthy();
  });
  it('receives income and 1 pesticide every turn, whatever happened (REV7)', () => {
    let g = cleanGame();
    g = act(g, { type: 'CORP_BUILD_FACTORY', tile: 16 });
    const before = { ...g.corpteva };
    g = advanceTo(finishTurn(g), 'corpteva');
    expect(g.corpteva.coins).toBe(before.coins + RULES.corpteva.incomePerTurn);
    expect(g.corpteva.pesticide).toBe(before.pesticide + RULES.corpteva.pesticidePerTurn);
  });
});

describe('Tourists', () => {
  const toTourists = () => advanceTo(finishTurn(cleanGame()), 'tourists');
  it('buy pesticide from Corpteva for 1 coin; Corpteva earns 1 coin', () => {
    const g = toTourists();
    const s = act(g, { type: 'TOURIST_BUY_PESTICIDE' });
    expect(s.tourists.coins).toBe(RULES.tourists.startCoins - 1);
    expect(s.tourists.pesticide).toBe(1);
    expect(s.corpteva.pesticide).toBe(g.corpteva.pesticide - 1);
    expect(s.corpteva.coins).toBe(g.corpteva.coins + 1);
    expect(validate(s, { type: 'TOURIST_BUY_PESTICIDE' })).toBeTruthy();
  });
  it('travel to any tile, vermin tiles included, but not stay put (REV7)', () => {
    const g = toTourists();
    expect(validate(g, { type: 'TOURIST_MOVE', tile: 24 })).toBeNull();
    g.tiles[9].vermin = true;
    expect(validate(g, { type: 'TOURIST_MOVE', tile: 9 })).toBeNull();
    expect(validate(g, { type: 'TOURIST_MOVE', tile: 10 })).toMatch(/already here/);
    const moved = act(g, { type: 'TOURIST_MOVE', tile: 24 });
    expect(validate(moved, { type: 'TOURIST_MOVE', tile: 2 })).toMatch(/already travelled/);
  });
  it('score only on tiles 2, 3, 5, 7, 9, 11, 15, 17, 21, 24 (REV7)', () => {
    expect(Object.keys(ATTRACTIONS).map(Number)).toEqual([2, 3, 5, 7, 9, 11, 15, 17, 21, 24]);
    let g = toTourists();
    g = act(g, { type: 'TOURIST_MOVE', tile: 17 });
    expect(validate(g, { type: 'TOURIST_VISIT' })).toBeNull();
    let h = toTourists();
    h = act(h, { type: 'TOURIST_MOVE', tile: 13 });
    expect(validate(h, { type: 'TOURIST_VISIT' })).toMatch(/no attraction/);
    let v = toTourists();
    v.tiles[9].vermin = true;
    v = act(v, { type: 'TOURIST_MOVE', tile: 9 });
    expect(validate(v, { type: 'TOURIST_VISIT' })).toMatch(/Vermin/);
  });
  it('visit attractions once, paying cost for VP', () => {
    let g = toTourists();
    g = act(g, { type: 'TOURIST_MOVE', tile: 11 });
    g = act(g, { type: 'TOURIST_VISIT' });
    expect(g.tourists.coins).toBe(RULES.tourists.startCoins - ATTRACTIONS[11].cost);
    expect(g.players.tourists.vp).toBe(ATTRACTIONS[11].vp);
    expect(validate(g, { type: 'TOURIST_VISIT' })).toBeTruthy();
  });
  it('Waiʻaleʻale costs 5 coins and gives 5 VP', () => {
    expect(ATTRACTIONS[24]).toEqual({ cost: 5, vp: 5 });
  });
  it('spraying pesticide clears vermin, poisons the tile, and destroys nearby farms', () => {
    let g = toTourists();
    g = act(g, { type: 'TOURIST_BUY_PESTICIDE' });
    g.tiles[21].vermin = true; // 21 is adjacent to farm tile 10
    g = act(g, { type: 'TOURIST_SPRAY', tile: 21 });
    expect(g.tiles[21].vermin).toBe(false);
    expect(g.tiles[21].pesticide).toBe(true);
    expect(g.tiles[10].structure).toBeNull();
    expect(g.locals.pieces.find((p) => p.home === 10)).toBeUndefined();
  });
  it('cannot spray without pesticide or out of range', () => {
    const g = toTourists();
    g.tiles[24].vermin = true;
    expect(validate(g, { type: 'TOURIST_SPRAY', tile: 24 })).toBeTruthy();
    g.tourists.pesticide = 1;
    expect(validate(g, { type: 'TOURIST_SPRAY', tile: 24 })).toMatch(/adjacent/);
  });
});

describe('Locals', () => {
  const toLocals = () => advanceTo(finishTurn(cleanGame()), 'locals');
  it('must move a piece before ending the turn', () => {
    const g = toLocals();
    expect(validate(g, { type: 'END_TURN' })).toMatch(/Choose one of your pieces/);
  });
  it('move one piece to any tile per turn (REV7)', () => {
    let g = toLocals();
    expect(validate(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: 24 })).toBeNull();
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: 24 });
    expect(g.locals.pieces.find((p) => p.id === 'L1')!.tile).toBe(24);
    expect(validate(g, { type: 'LOCALS_MOVE', pieceId: 'L4', tile: 5 })).toMatch(/already moved/);
    expect(validate(g, { type: 'END_TURN' })).toBeNull();
  });
  it('a piece may stay where it is and act there (REV7)', () => {
    let g = toLocals();
    g.tiles[4].vermin = true;
    expect(validate(g, { type: 'LOCALS_MOVE', pieceId: 'L4', tile: 4 })).toBeNull();
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L4', tile: 4 });
    expect(g.log.at(-1)!.text).toMatch(/stays at/);
    g = act(g, { type: 'LOCALS_REPEL' });
    expect(g.tiles[4].vermin).toBe(false);
    expect(validate(g, { type: 'END_TURN' })).toBeNull();
  });
  it('repel vermin for 1 VP; repellent blocks re-infestation for 3 rounds', () => {
    let g = toLocals();
    g.tiles[2].vermin = true;
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: 2 });
    g = act(g, { type: 'LOCALS_REPEL' });
    expect(g.tiles[2].vermin).toBe(false);
    expect(g.tiles[2].repellent).toBe(3);
    expect(g.players.locals.vp).toBe(1);
    g.tiles[3].vermin = true;
    expect(spreadCandidates(g)).not.toContain(2);
  });
  it('restore pesticide tiles for 1 VP', () => {
    let g = toLocals();
    g.tiles[2].pesticide = true;
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: 2 });
    g = act(g, { type: 'LOCALS_RESTORE' });
    expect(g.tiles[2].pesticide).toBe(false);
    expect(g.players.locals.vp).toBe(1);
  });
  it('collect eggs for 1 VP while the research center stands', () => {
    let g = toLocals();
    g.tiles[2].nest = true;
    g.tiles[2].egg = { turnsLeft: 2 };
    const noCenter = structuredClone(g);
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: 2 });
    g = act(g, { type: 'LOCALS_COLLECT_EGG' });
    expect(g.tiles[2].egg).toBeNull();
    expect(g.players.locals.vp).toBe(1);

    noCenter.tiles[20].structure = null;
    const moved = act(noCenter, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: 2 });
    expect(validate(moved, { type: 'LOCALS_COLLECT_EGG' })).toMatch(/research center/);
  });
  it('only one action per turn, at the moved piece', () => {
    let g = toLocals();
    g.tiles[2].vermin = true;
    g.tiles[2].pesticide = true;
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: 2 });
    g = act(g, { type: 'LOCALS_REPEL' });
    expect(validate(g, { type: 'LOCALS_RESTORE' })).toMatch(/already acted/);
  });
});

describe('Birds', () => {
  const toBirds = () => advanceTo(finishTurn(cleanGame()), 'birds');
  it('cannot fly onto humans, factories, or pesticide', () => {
    const g = toBirds();
    expect(validate(g, { type: 'BIRD_FLY', tile: 20 })).toMatch(/humans/);
    expect(validate(g, { type: 'BIRD_FLY', tile: 6 })).toMatch(/factory/);
    g.tiles[15].pesticide = true;
    expect(validate(g, { type: 'BIRD_FLY', tile: 15 })).toMatch(/pesticide/);
    expect(validate(g, { type: 'BIRD_FLY', tile: 14 })).toBeNull();
  });
  it('may fly anywhere (not only adjacent) and into vermin tiles', () => {
    const g = toBirds();
    g.tiles[7].vermin = true;
    expect(validate(g, { type: 'BIRD_FLY', tile: 7 })).toBeNull();
    expect(validate(g, { type: 'BIRD_FLY', tile: 21 })).toBeNull();
  });
  it('build a nest then lay an egg on a later turn; no eggs on vermin', () => {
    let g = toBirds();
    g = act(g, { type: 'BIRD_FLY', tile: 14 });
    g = act(g, { type: 'BIRD_BUILD_NEST' });
    expect(validate(g, { type: 'BIRD_LAY_EGG' })).toMatch(/already/);
    g.tiles[14].vermin = true;
    g = advanceTo(finishTurn(g), 'birds');
    g.tiles[14].vermin = true;
    expect(validate(g, { type: 'BIRD_LAY_EGG' })).toMatch(/vermin/);
    g.tiles[14].vermin = false;
    expect(validate(g, { type: 'BIRD_LAY_EGG' })).toBeNull();
  });
  it('eggs hatch after 3 Birds turns for +1 VP', () => {
    let g = toBirds();
    g = act(g, { type: 'BIRD_FLY', tile: 14 });
    g.tiles[14].nest = true;
    g = act(g, { type: 'BIRD_LAY_EGG' });
    for (let i = 0; i < 3; i++) {
      for (const id of TILE_IDS) g.tiles[id].vermin = false;
      expect(g.tiles[14].egg).not.toBeNull();
      g = advanceTo(finishTurn(g), 'birds');
    }
    expect(g.tiles[14].egg).toBeNull();
    expect(g.players.birds.vp).toBe(8);
    expect(g.birds.hatched).toBe(1);
  });
});

describe('Vermin', () => {
  it('spread to 1 adjacent tile each round from round 2 (REV7)', () => {
    let g = cleanGame(5);
    g.tiles[16].vermin = true;
    g = advanceTo(finishTurn(g), 'corpteva'); // round 2 begins
    expect(g.round).toBe(2);
    const v = TILE_IDS.filter((id) => g.tiles[id].vermin);
    expect(v.length).toBe(2);
    for (const id of v) if (id !== 16) expect(ADJACENCY[16]).toContain(id);
  });
  it('come back when wiped out: 2 new infestations at the start of the next round (2026-12-09)', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let g = cleanGame(seed); // no vermin anywhere
      g.tiles[2].repellent = 5;
      g.tiles[3].pesticide = true;
      g = advanceTo(finishTurn(g), 'corpteva'); // round 2 begins
      const v = TILE_IDS.filter((id) => g.tiles[id].vermin);
      expect(v).toHaveLength(RULES.vermin.respawnCount);
      for (const bad of [1, 4, 10, 20, 2, 3, ...g.corpteva.factories]) expect(v).not.toContain(bad);
      expect(g.log.some((e) => e.round === 2 && e.text.startsWith('Vermin return'))).toBe(true);
    }
  });
  it('do not respawn while any infestation remains (they spread instead)', () => {
    let g = cleanGame(5);
    g.tiles[16].vermin = true;
    g = advanceTo(finishTurn(g), 'corpteva');
    expect(g.log.some((e) => e.text.startsWith('Vermin return'))).toBe(false);
    expect(TILE_IDS.filter((id) => g.tiles[id].vermin)).toHaveLength(2);
  });
  it('are stopped by pesticide and destroy nests they spread into', () => {
    let g = cleanGame(5);
    g.tiles[16].vermin = true;
    for (const n of ADJACENCY[16]) g.tiles[n].pesticide = true;
    g.tiles[17].pesticide = false;
    g.tiles[17].nest = true;
    g.tiles[17].egg = { turnsLeft: 3 };
    g = advanceTo(finishTurn(g), 'corpteva');
    expect(g.tiles[17].vermin).toBe(true);
    expect(g.tiles[17].nest).toBe(false);
    expect(g.tiles[17].egg).toBeNull();
    for (const n of ADJACENCY[16]) if (n !== 17) expect(g.tiles[n].vermin).toBe(false);
  });
});

describe('victory', () => {
  it('ends the game when a faction reaches 10 VP', () => {
    let g = advanceTo(finishTurn(cleanGame()), 'tourists');
    g.players.tourists.vp = 9;
    g = act(g, { type: 'TOURIST_MOVE', tile: 11 });
    g = act(g, { type: 'TOURIST_VISIT' });
    expect(g.status).toBe('ended');
    expect(g.winner).toBe('tourists');
    expect(legalActions(g)).toEqual([]);
    expect(applyAction(g, { type: 'END_TURN' }).ok).toBe(false);
  });
});

describe('simulation', () => {
  it('random legal play keeps state consistent and terminates', () => {
    for (let seed = 1; seed <= 60; seed++) {
      let g = createGame({ seed });
      let rnd = seed * 7919;
      const rand = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff), rnd / 0x7fffffff);
      for (let step = 0; step < 4000 && g.status === 'playing'; step++) {
        const acts = legalActions(g);
        expect(acts.length).toBeGreaterThan(0);
        const nonEnd = acts.filter((a) => a.type !== 'END_TURN');
        const choice = nonEnd.length && rand() < 0.75 ? nonEnd[Math.floor(rand() * nonEnd.length)] : acts.find((a) => a.type === 'END_TURN') ?? acts[0];
        const r = applyAction(g, choice);
        expect(r.ok).toBe(true);
        g = r.state;
        // invariants
        expect(g.corpteva.coins).toBeGreaterThanOrEqual(0);
        expect(g.tourists.coins).toBeGreaterThanOrEqual(0);
        expect(g.corpteva.pesticide).toBeGreaterThanOrEqual(0);
        const structures = TILE_IDS.filter((id) => g.tiles[id].structure).length;
        expect(g.locals.pieces.length).toBe(structures);
        for (const id of TILE_IDS) {
          const t = g.tiles[id];
          if (t.egg) expect(t.nest).toBe(true);
          if (t.factory) expect(t.nest).toBe(false);
        }
      }
      expect(g.round).toBeGreaterThan(1);
    }
  }, 120_000);
});

describe('save / resume', () => {
  it('round-trips a game', () => {
    const g = finishTurn(cleanGame(3));
    const back = deserialize(serialize(g))!;
    expect(back).not.toBeNull();
    expect(back.tiles).toEqual(g.tiles);
    expect(back.players).toEqual(g.players);
  });
  it('rejects corrupt or outdated saves', () => {
    expect(deserialize('not json')).toBeNull();
    expect(deserialize(JSON.stringify({ version: 0, state: {} }))).toBeNull();
    const g = cleanGame();
    const bad = JSON.parse(serialize(g));
    bad.state.tourists.tile = 99;
    expect(deserialize(JSON.stringify(bad))).toBeNull();
  });
});
