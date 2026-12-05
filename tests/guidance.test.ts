/**
 * Regression tests for the interaction/usability audit (2026-12-05).
 * Covers turn guidance, board-click resolution and the "no silent failure" contract.
 */
import { describe, expect, it } from 'vitest';
import { RULES } from '../src/engine/config';
import { activeFaction, applyAction, contestedStructures, createGame, legalActions, legalTargets, validate } from '../src/engine/game';
import { NO_SELECTION, tilePreview, turnGuide, type UiSelection } from '../src/engine/guidance';
import { resolveTileClick } from '../src/store/interaction';
import { TIPS, nextTip } from '../src/data/tips';
import { ADJACENCY, TILE_IDS } from '../src/data/tiles';
import { deserialize, serialize } from '../src/engine/save';
import type { GameAction, GameState } from '../src/engine/types';

function act(g: GameState, a: GameAction): GameState {
  const r = applyAction(g, a);
  if (!r.ok) throw new Error(`${a.type} rejected: ${r.error}`);
  return r.state;
}

/** A fresh game with no vermin (cloned so the guide memo never sees a mutated object). */
function cleanGame(seed = 1): GameState {
  const g = structuredClone(createGame({ seed }));
  for (const id of TILE_IDS) g.tiles[id].vermin = false;
  return structuredClone(g);
}

function firstQuietSite(g: GameState) {
  return TILE_IDS.find((t) => contestedStructures(g, t).length === 0 && validate(g, { type: 'CORP_BUILD_FACTORY', tile: t }) === null)!;
}

function toTourists(seed = 1) {
  let g = cleanGame(seed);
  g = act(g, { type: 'CORP_BUILD_FACTORY', tile: firstQuietSite(g) });
  return act(g, { type: 'END_TURN' });
}

describe('bug: Corpteva tile clicks were ignored unless "Build" was pressed first', () => {
  it('a legal site click on turn 1 opens the factory confirmation', () => {
    const g = cleanGame();
    const site = firstQuietSite(g);
    expect(resolveTileClick(g, NO_SELECTION, site)).toEqual({ kind: 'confirm', action: { type: 'CORP_BUILD_FACTORY', tile: site } });
  });
  it('an illegal site click explains why', () => {
    const g = cleanGame();
    const out = resolveTileClick(g, NO_SELECTION, RULES.corpteva.startTile);
    expect(out.kind).toBe('reject');
    if (out.kind === 'reject') expect(out.reason).toMatch(/original factory tile/);
  });
  it('the guide marks the factory as required and lights every legal site', () => {
    const g = cleanGame();
    const guide = turnGuide(g);
    expect(guide.steps.find((s) => s.id === 'build')).toMatchObject({ required: true, status: 'todo' });
    expect(guide.boardTask).toEqual({ kind: 'build', targets: legalTargets(g, 'CORP_BUILD_FACTORY') });
    expect(guide.canEnd).toBe(false);
    expect(guide.endNote).toMatch(/second factory/);
  });
  it('after building, clicks become inspections that say what is left', () => {
    const g = act(cleanGame(), { type: 'CORP_BUILD_FACTORY', tile: firstQuietSite(cleanGame()) });
    const out = resolveTileClick(g, NO_SELECTION, 12);
    expect(out.kind).toBe('inspect');
    if (out.kind === 'inspect') expect(out.message).toMatch(/already started a factory/);
    expect(turnGuide(g).canEnd).toBe(true);
  });
});

describe('Locals: piece selection and movement', () => {
  const locals = () => {
    let g = toTourists();
    g = act(g, { type: 'END_TURN' });
    expect(activeFaction(g)).toBe('locals');
    return g;
  };
  it('clicking a tile before choosing a piece explains how to proceed', () => {
    const g = locals();
    const out = resolveTileClick(g, NO_SELECTION, 2);
    expect(out.kind).toBe('reject');
    if (out.kind === 'reject') {
      expect(out.reason).toMatch(/Select one of your pieces/);
      expect(out.hint).toMatch(/Kīlauea farm piece/); // tile 2 is next to the piece on tile 1
    }
  });
  it('clicking a piece selects it; clicking it again puts it down', () => {
    const g = locals();
    const sel = resolveTileClick(g, NO_SELECTION, 1);
    expect(sel).toMatchObject({ kind: 'select', pieceId: 'L1' });
    const ui: UiSelection = { spraying: false, selectedPiece: 'L1' };
    expect(resolveTileClick(g, ui, 1).kind).toBe('deselect');
    expect(tilePreview(g, ui, 1).verb).toMatch(/Put the Kīlauea farm piece down/);
  });
  it('a non-adjacent destination is rejected with both tile names', () => {
    const g = locals();
    const out = resolveTileClick(g, { spraying: false, selectedPiece: 'L1' }, 24);
    expect(out.kind).toBe('reject');
    if (out.kind === 'reject') expect(out.reason).toMatch(/Waiʻaleʻale is not next to this piece at Kīlauea/);
  });
  it('a legal destination moves the piece, and the guide then offers only what fits the landing tile', () => {
    let g = locals();
    const dest = ADJACENCY[1][0];
    expect(resolveTileClick(g, { spraying: false, selectedPiece: 'L1' }, dest)).toEqual({
      kind: 'dispatch',
      action: { type: 'LOCALS_MOVE', pieceId: 'L1', tile: dest },
    });
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: dest });
    const guide = turnGuide(g);
    expect(guide.steps.find((s) => s.id === 'move')?.status).toBe('done');
    expect(guide.steps.find((s) => s.id === 'repel')?.status).toBe('blocked');
    expect(guide.canEnd).toBe(true);
  });
  it('only the action actually taken is marked done', () => {
    let g = locals();
    g = structuredClone(g);
    g.tiles[2].vermin = true;
    g = structuredClone(g);
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: 2 });
    g = act(g, { type: 'LOCALS_REPEL' });
    const steps = turnGuide(g).steps;
    expect(steps.find((s) => s.id === 'repel')?.status).toBe('done');
    expect(steps.find((s) => s.id === 'restore')?.status).toBe('blocked');
    expect(steps.find((s) => s.id === 'collect')?.status).toBe('blocked');
  });
});

describe('Tourists', () => {
  it('clicking their own tile explains they are already there', () => {
    const g = toTourists();
    expect(validate(g, { type: 'TOURIST_MOVE', tile: g.tourists.tile })).toMatch(/already here/);
  });
  it('after travelling, a click explains that and points to the spray action when it is available', () => {
    let g = toTourists();
    g = act(g, { type: 'TOURIST_BUY_PESTICIDE' });
    const dest = legalTargets(g, 'TOURIST_MOVE')[0];
    g = act(g, { type: 'TOURIST_MOVE', tile: dest });
    const nb = ADJACENCY[dest][0];
    g = structuredClone(g);
    g.tiles[nb].vermin = true;
    g = structuredClone(g);
    const out = resolveTileClick(g, NO_SELECTION, nb);
    expect(out.kind).toBe('inspect');
    if (out.kind === 'inspect') {
      expect(out.message).toMatch(/already travelled/);
      expect(out.hint).toMatch(/Spray pesticide/);
    }
  });
  it('spraying next to a farm asks for confirmation; elsewhere it applies directly', () => {
    let g = toTourists();
    g = act(g, { type: 'TOURIST_BUY_PESTICIDE' });
    g = structuredClone(g);
    // Tourists start on Kapaʻa (10), a farm: any spray in reach touches it.
    const nb = ADJACENCY[10][0];
    g.tiles[nb].vermin = true;
    g = structuredClone(g);
    const spraying: UiSelection = { spraying: true, selectedPiece: null };
    expect(resolveTileClick(g, spraying, nb).kind).toBe('confirm');
    expect(tilePreview(g, spraying, nb).effects.join(' ')).toMatch(/Destroys the Kapaʻa farm/);
  });
  it('the guide names the nearest affordable attraction', () => {
    const g = toTourists();
    expect(turnGuide(g).detail).toMatch(/Nearest attraction you can afford/);
  });
});

describe('Birds', () => {
  const birds = () => {
    let g = toTourists();
    g = act(g, { type: 'END_TURN' });
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: ADJACENCY[1][0] });
    g = act(g, { type: 'END_TURN' });
    expect(activeFaction(g)).toBe('birds');
    return g;
  };
  it('the first flight is described as landing on the island', () => {
    const g = birds();
    const guide = turnGuide(g);
    expect(guide.headline).toMatch(/Choose where the Birds land/);
    expect(guide.steps[0].label).toBe('Land on the island');
  });
  it('clicking a human-occupied tile names who is there', () => {
    const g = birds();
    const out = resolveTileClick(g, NO_SELECTION, 10);
    expect(out.kind).toBe('reject');
    if (out.kind === 'reject') expect(out.reason).toMatch(/occupied by humans/);
  });
  it('after landing the guide moves on to the nest', () => {
    let g = birds();
    const t = legalTargets(g, 'BIRD_FLY').find((x) => !g.tiles[x].vermin)!;
    g = act(g, { type: 'BIRD_FLY', tile: t });
    expect(turnGuide(g).headline).toMatch(/Build a nest/);
    g = act(g, { type: 'BIRD_BUILD_NEST' });
    const steps = turnGuide(g).steps;
    expect(steps.find((s) => s.id === 'nest')?.status).toBe('done');
    expect(steps.find((s) => s.id === 'egg')?.status).toBe('blocked');
  });
});

describe('interaction contract over random games', () => {
  /** Random but legal play, checking every tile click in every state reached. */
  function* states(seed: number, maxSteps = 260) {
    let g = createGame({ seed });
    let r = seed * 2654435761;
    const rand = () => ((r = (r * 1664525 + 1013904223) % 4294967296), r / 4294967296);
    for (let i = 0; i < maxSteps && g.status === 'playing'; i++) {
      yield g;
      const acts = legalActions(g);
      expect(acts.length).toBeGreaterThan(0); // never a softlock
      const non = acts.filter((a) => a.type !== 'END_TURN');
      const a = non.length && rand() < 0.75 ? non[Math.floor(rand() * non.length)] : (acts.find((x) => x.type === 'END_TURN') ?? acts[0]);
      g = act(g, a);
    }
  }

  it('every click yields a legal action or a non-empty explanation, and the guide agrees with the engine', () => {
    let checked = 0;
    for (const seed of [3, 17, 42, 99, 123, 512]) {
      for (const g of states(seed)) {
        const f = activeFaction(g);
        const uis: UiSelection[] = [NO_SELECTION];
        if (f === 'locals' && !g.turn.moved) for (const p of g.locals.pieces) uis.push({ spraying: false, selectedPiece: p.id });
        if (f === 'tourists') uis.push({ spraying: true, selectedPiece: null });
        for (const ui of uis) {
          const guide = turnGuide(g, ui);
          expect(guide.headline.length).toBeGreaterThan(5);
          expect(guide.canEnd).toBe(validate(g, { type: 'END_TURN' }) === null);
          if (!guide.canEnd) expect(guide.endReason).toBeTruthy();
          // If the turn cannot end yet, the required step must be doable right now.
          if (!guide.canEnd) expect(guide.steps.some((s) => s.required && s.status === 'todo')).toBe(true);
          for (const st of guide.steps) if (st.status === 'blocked') expect(st.reason).toBeTruthy();
          const task = guide.boardTask;
          if (task && task.kind !== 'pick-piece') for (const t of task.targets) expect(['dispatch', 'confirm', 'select']).toContain(resolveTileClick(g, ui, t).kind);
          for (const tile of TILE_IDS) {
            const out = resolveTileClick(g, ui, tile);
            checked++;
            if (out.kind === 'dispatch' || out.kind === 'confirm') expect(validate(g, out.action)).toBeNull();
            if (out.kind === 'reject') expect(out.reason.length).toBeGreaterThan(10);
            if (out.kind === 'inspect') expect(out.message.length).toBeGreaterThan(10);
            if (out.kind === 'select' || out.kind === 'deselect') expect(out.message.length).toBeGreaterThan(10);
            const pv = tilePreview(g, ui, tile);
            if (pv.verb && !pv.ok) expect(pv.reason).toBeTruthy();
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(10000);
  }, 120_000);
});

describe('tips and saves', () => {
  it('tip text is fully resolved from the rules', () => {
    for (const t of TIPS) expect(t.text).not.toMatch(/undefined|NaN/);
    const g = cleanGame();
    expect(nextTip(g, [])?.id).toBe('lit-tiles');
    expect(nextTip(g, TIPS.map((t) => t.id))).toBeNull();
  });
  it('a save from before `actedWith` existed still loads and guides', () => {
    let g = toTourists();
    g = act(g, { type: 'END_TURN' });
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: ADJACENCY[1][0] });
    const old = JSON.parse(serialize(g));
    delete old.state.turn.actedWith;
    const back = deserialize(JSON.stringify(old))!;
    expect(back).not.toBeNull();
    expect(turnGuide(back).steps.find((s) => s.id === 'move')?.status).toBe('done');
  });
});

describe('turns with nothing (or only ending) left', () => {
  it('Locals with no pieces left are told to pass, and can', () => {
    let g = toTourists();
    g = act(g, { type: 'END_TURN' });
    g = structuredClone(g);
    g.locals.pieces = [];
    g = structuredClone(g);
    const guide = turnGuide(g);
    expect(guide.headline).toMatch(/no pieces left/);
    expect(guide.canEnd).toBe(true);
    expect(guide.onlyEndLeft).toBe(true);
    expect(resolveTileClick(g, NO_SELECTION, 5).kind).toBe('inspect');
  });
  it('Corpteva with no coins and no stock is told nothing is available', () => {
    let g = cleanGame();
    g = act(g, { type: 'CORP_BUILD_FACTORY', tile: firstQuietSite(g) });
    g = act(g, { type: 'CORP_SELL_MARKET' });
    // to Corpteva in round 2 (Locals must move on the way)
    for (let i = 0; i < 4; i++) {
      if (activeFaction(g) === 'locals') g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: ADJACENCY[g.locals.pieces[0].tile][0] });
      g = act(g, { type: 'END_TURN' });
    }
    g = structuredClone(g);
    g.corpteva.coins = 0;
    g.corpteva.pesticide = 0;
    g = structuredClone(g);
    expect(activeFaction(g)).toBe('corpteva');
    const guide = turnGuide(g);
    expect(guide.headline).toMatch(/No action available/);
    expect(guide.steps.find((s) => s.id === 'build')?.reason).toMatch(/costs 5 coins; Corpteva has 0/);
    const out = resolveTileClick(g, NO_SELECTION, 12);
    expect(out.kind).toBe('reject');
    if (out.kind === 'reject') expect(out.reason).toMatch(/costs/);
  });
});

describe('vermin and pesticide refusals name the problem', () => {
  it('Birds cannot land on pesticide; Tourists cannot enter vermin', () => {
    let g = toTourists();
    g = structuredClone(g);
    const nb = legalTargets(g, 'TOURIST_MOVE')[0];
    g.tiles[nb].vermin = true;
    g.tiles[15].pesticide = true;
    g = structuredClone(g);
    const t = resolveTileClick(g, NO_SELECTION, nb);
    expect(t.kind).toBe('reject');
    if (t.kind === 'reject') expect(t.reason).toMatch(/vermin/);
    g = act(g, { type: 'END_TURN' });
    g = act(g, { type: 'LOCALS_MOVE', pieceId: 'L1', tile: ADJACENCY[1][0] });
    g = act(g, { type: 'END_TURN' });
    const b = resolveTileClick(g, NO_SELECTION, 15);
    expect(b.kind).toBe('reject');
    if (b.kind === 'reject') expect(b.reason).toMatch(/pesticide until the Locals restore it/);
  });
});
