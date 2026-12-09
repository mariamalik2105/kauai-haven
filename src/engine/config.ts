/**
 * Authoritative rule parameters for Kauaʻi Haven.
 *
 * Every value carries its source. "PROVISIONAL" values are developer decisions
 * filling gaps in the team's documents — see docs/RULE_CONFLICTS.md. Change them
 * here only; the engine and UI read nothing else.
 *
 * Source abbreviations:
 *   DEC1  = Rules and System/December 1 2026 Kauai Haven System - Copy.docx (top "Systems Layout for Programming" section)
 *   DEC1L = same document, lower carried-over sections (Goals / Other Systems / Cost / Coding Systems)
 *   XLSX  = Written Materials/Kaua'i Haven1203newest.xlsx (Dec 3 tutorial script)
 *   DECK  = Written Materials/12_1 Character Introductions and Game Background.pptx
 *   NOV24 / NOV23 / INIT = earlier systems documents
 *   REV7  = Program/Revisions to the Online Version -- Dec 7 2026.docx (team playtest revisions;
 *           newest source — overrides DEC1 where they differ, see RULE_CONFLICTS #26–33)
 */
import type { FactionId } from './types';

export const RULES = {
  /** DEC1 §1: "Object of the game is to get 10 victory points". */
  victoryPoints: 10,

  /** DEC1 §1: "Birds will start at 7, and everyone else starts at 0."
   *  CONFLICT: XLSX F5 gives Corpteva 1 starting VP (see RULE_CONFLICTS #1). */
  startingVP: { birds: 7, locals: 0, corpteva: 0, tourists: 0 } as Record<FactionId, number>,

  /** PROVISIONAL turn order. DECK slide 6 + INIT: Birds move last; INIT: vermin first,
   *  corporation before locals. Tourists follow Corpteva so the pesticide offer
   *  (DEC1 Tourists) comes from fresh stock. RULE_CONFLICTS #4. */
  turnOrder: ['corpteva', 'tourists', 'locals', 'birds'] as FactionId[],

  vermin: {
    /** DEC1 Vermin: start at 2 random tiles that are not 1, 4, 10 or 20. */
    startCount: 2,
    excludedStartTiles: [1, 4, 10, 20],
    /** REV7: "Vermin spread 1 space per turn rather than 2" (was DEC1: 2 random adjacent tiles).
     *  The vermin take their turn once per round, at its start (NOV24 "every round"). */
    spreadPerRound: 1,
    /** PROVISIONAL: first spread happens at the start of round 2. */
    firstSpreadRound: 2,
    /** User request 2026-12-09: "if the Vermin count runs down to 0, 2 new Vermin infestations will crop up in
     *  random spots at the start of the round" — otherwise clearing them early removes them for good.
     *  PROVISIONAL placement: same tiles as the opening spawn (not 1, 4, 10, 20), never onto repellent, pesticide
     *  or a factory (XLSX B12: vermin "will not conflict with Corpteva"). */
    respawnWhenGone: true,
    respawnCount: 2,
    /** XLSX A12: "Vermin will be stopped by pesticide-sprayed tiles". */
    blockedByPesticide: true,
  },

  birds: {
    /** DEC1 Birds / XLSX D4 / DECK slide 9: eggs take 3 turns to hatch. */
    eggTurnsToHatch: 3,
    /** DEC1 Birds: "the birds get a point" when an egg hatches. */
    vpPerHatch: 1,
    /** PROVISIONAL: Corpteva factories count as human-occupied for flight (XLSX I7 "Birds cannot fly to any space occupied by humans"). */
    factoriesBlockFlight: true,
  },

  locals: {
    /** DEC1 Locals: pieces start on tiles 1, 4, 10 and 20 (3 farms + research center). */
    structures: [
      { tile: 1, kind: 'farm' as const },
      { tile: 4, kind: 'farm' as const },
      { tile: 10, kind: 'farm' as const },
      { tile: 20, kind: 'research' as const },
    ],
    /** DEC1 Locals: 1 VP each for repelling vermin, restoring pesticide, collecting an egg. */
    vpRepel: 1,
    vpRestore: 1,
    vpCollectEgg: 1,
    /** DEC1 Locals: "1 Repellant applied to a square will last for 3 turns" (counted in rounds). */
    repellentRounds: 3,
    /** DEC1 Locals: "choose (a) which piece will move" — choosing a piece is part of every turn. */
    mustMove: true,
    /** REV7: "Locals should also be able to move anywhere on the board" (was DEC1: an adjacent tile). */
    moveAnywhere: true,
    /** REV7: "Locals can move to the spot … where they already are — they shouldn't be forced to move". */
    mayStay: true,
  },

  corpteva: {
    /** DEC1 Corpteva: starting factory on tile 6; nothing may be built on tile 6 again. */
    startTile: 6,
    /** DEC1: "They will start with 1 Pesticide unit to sell." */
    startPesticide: 1,
    /** PROVISIONAL: starting coins are not specified (RULE_CONFLICTS #6). */
    startCoins: 0,
    /** DEC1: "they receive 1x COIN per turn". */
    incomePerTurn: 1,
    /** DECK slide 15 / XLSX F2: "will gain one product per turn".
     *  REV7: "Corpteva should be producing 1 Pesticide unit per turn, no matter what" — every Corpteva turn from round 1. */
    pesticidePerTurn: 1,
    productionStartsRound: 1,
    /** DEC1: "Pesticide pays 1x COIN per sale to the Tourists." */
    touristSalePrice: 1,
    /** DEC1: factory "earns them 3 victory points". */
    vpPerFactory: 3,
    /** DEC1: "They will place a 2nd factory on the first turn" — required, and PROVISIONALLY free. */
    firstFactoryRequired: true,
    firstFactoryFree: true,
    /** PROVISIONAL: cost of later factories is not given in any document (RULE_CONFLICTS #5). */
    factoryCost: 5,
    /** DEC1L Coding Systems: "pseudorandom fluctuating stock market". PROVISIONAL range/step. */
    market: { min: 0, max: 3, start: 1, maxStep: 1 },
    /** PROVISIONAL: one open-market sale (1 unit) per turn. */
    marketSalesPerTurn: 1,
    /** DEC1L + XLSX I4: factory on/next to a Locals structure triggers a dice challenge. */
    challengeDieSides: 6,
    /** Added to Corpteva's die in a challenge. 0 = fair d6 vs d6 (DEC1L/XLSX "higher roll wins").
     *  REV7 asks "Can Corpteva roll higher?" — left at 0 until Mechanics decide (RULE_CONFLICTS #33). */
    challengeCorptevaBonus: 0,
  },

  pesticide: {
    /** DEC1 Locals: "Pesticide used on or next to a farm will destroy it." */
    destroysFarmsOnOrAdjacent: true,
    /** XLSX I8: pesticide tiles are closed to Birds until restored by Locals. */
    blocksBirds: true,
  },

  tourists: {
    /** DEC1 Tourists: "Start on the farm in tile 10." */
    startTile: 10,
    /** REV7: "Tourists should have more money – perhaps 20 coins" (was DEC1L Cost: 12). */
    startCoins: 20,
    /** DEC1 Tourists: offered 1 Pesticide for 1 coin at the start of the turn. */
    pesticidePrice: 1,
    /** REV7: "Tourists can move anywhere, but can only score points on specific tiles".
     *  One trip per turn, to any tile (vermin tiles included; DEC1 only forbids *visiting* them). */
    moveAnywhere: true,
    /** PROVISIONAL: pesticide may be sprayed on the tourists' tile or an adjacent tile. */
    sprayRange: 1,
  },
} as const;

/** DEC1 Tourists: attraction costs and rewards.
 *  REV7: Tourists "can only score points on specific tiles (2, 3, 5, 7, 9, 11, 15, 17, 21, 24)".
 *  Tile 17 (Red Dirt Waterfall) has no price in any document: PROVISIONAL 1 coin → 1 VP, like the
 *  other 1-coin attractions (RULE_CONFLICTS #16). */
export const ATTRACTIONS: Record<number, { cost: number; vp: number }> = {
  2: { cost: 1, vp: 1 },
  3: { cost: 1, vp: 1 },
  5: { cost: 1, vp: 1 },
  7: { cost: 1, vp: 1 },
  9: { cost: 1, vp: 1 },
  11: { cost: 1, vp: 1 },
  15: { cost: 1, vp: 1 },
  17: { cost: 1, vp: 1 },
  21: { cost: 1, vp: 1 },
  24: { cost: 5, vp: 5 },
};

export type Rules = typeof RULES;
