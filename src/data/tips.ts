/**
 * First-time mechanic tips: one short explanation the first time a player meets a mechanic.
 * Developer-written UI help (not character dialogue). Every number comes from RULES so the
 * text cannot drift from the engine. Seen tips are remembered per device (settings store).
 */
import { RULES } from '../engine/config';
import { activeFaction, contestedStructures, legalTargets } from '../engine/game';
import type { FactionId, GameState } from '../engine/types';
import { TILE_IDS } from './tiles';

export interface Tip {
  id: string;
  title: string;
  text: string;
  /** Show only to these factions (default: everyone). */
  factions?: FactionId[];
  when: (g: GameState) => boolean;
}

const any = (_g: GameState, p: (id: number) => boolean) => TILE_IDS.some(p);

export const TIPS: Tip[] = [
  {
    id: 'lit-tiles',
    title: 'Lit tiles',
    text: 'When you need to choose a place, the tiles you can use glow in your colour and the rest are dimmed. Hover any tile to see what clicking it would do.',
    when: () => true,
  },
  {
    id: 'contested-sites',
    title: 'Challenged sites',
    factions: ['corpteva'],
    text: `Sites lit in white are on or next to a Locals farm or the research center. Building there starts a dice challenge: each side rolls a d${RULES.corpteva.challengeDieSides}, higher wins, ties re-roll. Win and those structures are destroyed; lose and the cost is still paid.`,
    when: (g) => !g.turn.built && legalTargets(g, 'CORP_BUILD_FACTORY').some((t) => contestedStructures(g, t).length > 0),
  },
  {
    id: 'vermin',
    title: 'Vermin',
    text: `Brown-hazed tiles are overrun by vermin. From round ${RULES.vermin.firstSpreadRound}, at the start of every round they spread to ${RULES.vermin.spreadPerRound} neighbouring tile${RULES.vermin.spreadPerRound === 1 ? '' : 's'}. Tourists cannot visit an attraction they hold, Birds cannot lay eggs there, and a nest they reach is destroyed.${
      RULES.vermin.respawnWhenGone ? ` Clear them all and ${RULES.vermin.respawnCount} new infestations appear at random the next round.` : ''
    }`,
    when: (g) => any(g, (id) => g.tiles[id].vermin),
  },
  {
    id: 'pesticide-tile',
    title: 'Pesticide-harmed land',
    text: 'Faded, grey tiles have been sprayed with pesticide. Birds cannot land there until a Locals piece restores the tile. Vermin cannot spread into them.',
    when: (g) => any(g, (id) => g.tiles[id].pesticide),
  },
  {
    id: 'repellent',
    title: 'Repellent',
    text: `Blue-washed tiles carry the Locals’ repellent. Vermin cannot spread into them while it lasts; the badge shows rounds remaining (${RULES.locals.repellentRounds} when applied).`,
    when: (g) => any(g, (id) => g.tiles[id].repellent > 0),
  },
  {
    id: 'eggs',
    title: 'Eggs',
    text: `The number on a nest is how many Birds turns remain until its egg hatches (+${RULES.birds.vpPerHatch} VP for the Birds). Locals may carry an egg to the research center instead.`,
    when: (g) => any(g, (id) => !!g.tiles[id].egg),
  },
  {
    id: 'market',
    title: 'Open market',
    factions: ['corpteva'],
    text: `The open-market price for pesticide changes by up to ${RULES.corpteva.market.maxStep} each round, between ${RULES.corpteva.market.min} and ${RULES.corpteva.market.max} coins. You may sell ${RULES.corpteva.marketSalesPerTurn} per turn.`,
    when: (g) => g.round >= 2 && g.corpteva.pesticide > 0,
  },
  {
    id: 'spray-farms',
    title: 'Spraying near farms',
    factions: ['tourists'],
    text: 'Pesticide destroys any Locals farm on or next to the sprayed tile, and the Locals lose that piece. The game asks you to confirm before that happens.',
    when: (g) => g.tourists.pesticide > 0,
  },
  {
    id: 'one-action',
    title: 'One action where you land',
    factions: ['locals'],
    text: 'After moving, the moved piece may take one action on its new tile: repel vermin, restore pesticide-harmed land, or collect an egg. Plan your move toward the tile you want to act on.',
    when: () => true,
  },
];

/** The first unseen tip relevant to the active player right now. */
export function nextTip(g: GameState, seen: string[]): Tip | null {
  if (g.status !== 'playing') return null;
  const f = activeFaction(g);
  return TIPS.find((t) => !seen.includes(t.id) && (!t.factions || t.factions.includes(f)) && t.when(g)) ?? null;
}
