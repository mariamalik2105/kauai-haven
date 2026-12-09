/** Player-facing rule summaries, generated from the rules config so text and engine never disagree. */
import { ATTRACTIONS, RULES } from '../engine/config';
import type { FactionId } from '../engine/types';

const attractionList = Object.keys(ATTRACTIONS).map(Number);
const smallAttractions = attractionList.filter((t) => ATTRACTIONS[t].vp === 1);

export interface FactionFacts {
  goal: string;
  start: string[];
  turn: string[];
  scoring: string[];
  watch: string[];
}

export const FACTION_FACTS: Record<FactionId, FactionFacts> = {
  birds: {
    goal: 'Build nests, lay eggs and see them hatch.',
    start: [`${RULES.startingVP.birds} victory points`, 'Begin off the board — your first flight can go anywhere open'],
    turn: [
      'Fly once to any tile not occupied by Locals, Tourists or a factory, and not poisoned by pesticide',
      'Then build a nest, or lay an egg in the nest where you are',
    ],
    scoring: [`+${RULES.birds.vpPerHatch} VP when an egg hatches, ${RULES.birds.eggTurnsToHatch} Birds turns after it is laid`],
    watch: ['Vermin spreading into a nest destroy it', 'Eggs cannot be laid on vermin tiles', 'Locals may collect eggs for the research center'],
  },
  locals: {
    goal: 'Protect the island: repel vermin, heal the land and carry eggs to safety.',
    start: [
      `${RULES.startingVP.locals} victory points`,
      '4 pieces: farms at Kīlauea (1), Hanalei (4), Kapaʻa (10) and the research center (20)',
    ],
    turn: [
      RULES.locals.moveAnywhere
        ? `Choose one piece: move it to any tile${RULES.locals.mayStay ? ', or keep it where it is' : ''}`
        : 'Move one piece to an adjacent tile',
      'It may then repel vermin, restore a pesticide tile, or collect an egg on its tile',
    ],
    scoring: [
      `+${RULES.locals.vpRepel} VP for repelling vermin (protects the tile for ${RULES.locals.repellentRounds} rounds)`,
      `+${RULES.locals.vpRestore} VP for restoring a pesticide tile`,
      `+${RULES.locals.vpCollectEgg} VP for collecting an egg (while the research center stands)`,
    ],
    watch: ['Lose a farm or the research center and you lose its piece', 'Pesticide sprayed on or next to a farm destroys it'],
  },
  corpteva: {
    goal: 'Produce, sell and expand with new factories.',
    start: [
      `${RULES.startingVP.corpteva} victory points`,
      'Factory at tile 6',
      `${RULES.corpteva.startPesticide} pesticide in stock`,
    ],
    turn: [
      `Receive ${RULES.corpteva.incomePerTurn} coin each turn and produce ${RULES.corpteva.pesticidePerTurn} pesticide ${RULES.corpteva.productionStartsRound > 1 ? ` (from round ${RULES.corpteva.productionStartsRound})` : ''}`,
      'First turn: place your second factory (free)',
      `Build a factory for ${RULES.corpteva.factoryCost} coins, and/or sell 1 pesticide on the open market`,
    ],
    scoring: [`+${RULES.corpteva.vpPerFactory} VP for every factory built`, `+${RULES.corpteva.touristSalePrice} coin whenever Tourists buy pesticide`],
    watch: ['Building on or next to a Locals farm or the research center starts a dice challenge — lose it and the cost is still paid'],
  },
  tourists: {
    goal: 'See as much of the island as your budget allows.',
    start: [`${RULES.startingVP.tourists} victory points`, `${RULES.tourists.startCoins} coins`, 'Arrive at Kapaʻa (10)'],
    turn: [
      `Buy 1 pesticide from Corpteva for ${RULES.tourists.pesticidePrice} coin`,
      RULES.tourists.moveAnywhere ? 'Travel to any tile on the island' : 'Travel to an adjacent tile free of vermin',
      'Spray pesticide on a vermin tile here or next door',
      'Pay the entry fee to visit the attraction where you are',
    ],
    scoring: [
      `Attractions ${smallAttractions.join(', ')}: ${ATTRACTIONS[smallAttractions[0]].cost} coin → +${ATTRACTIONS[smallAttractions[0]].vp} VP`,
      `Waiʻaleʻale (24): ${ATTRACTIONS[24].cost} coins → +${ATTRACTIONS[24].vp} VP`,
      'Only attractions score, and each counts once; vermin close an attraction until cleared',
    ],
    watch: ['Pesticide poisons the land for Birds until Locals restore it', 'Spraying on or next to a farm destroys the farm'],
  },
};
