/** Core data model for the Kauaʻi Haven rules engine. Rendering-independent. */

export type FactionId = 'birds' | 'locals' | 'corpteva' | 'tourists';
export const FACTIONS: FactionId[] = ['birds', 'locals', 'corpteva', 'tourists'];

export type TileId = number;

export type StructureKind = 'farm' | 'research';

export interface TileState {
  id: TileId;
  vermin: boolean;
  /** Tile has been sprayed with Corpteva pesticide and not yet restored. */
  pesticide: boolean;
  /** Rounds of Locals repellent protection remaining (0 = none). */
  repellent: number;
  nest: boolean;
  /** Bird egg in this tile's nest; turnsLeft counts Birds turns until hatching. */
  egg: { turnsLeft: number } | null;
  factory: boolean;
  /** Locals farm or research center standing on this tile. */
  structure: StructureKind | null;
}

export interface LocalsPiece {
  /** Stable id; equals the home structure's tile number. */
  id: string;
  /** The structure this piece represents (DEC1: pieces = surviving farms + research center). */
  home: TileId;
  tile: TileId;
}

export interface PlayerState {
  name: string;
  vp: number;
}

export interface TurnFlags {
  moved: boolean;
  acted: boolean;
  /** Locals: the piece moved this turn (actions happen where it lands). */
  pieceId: string | null;
  /** Which one-per-turn action was taken (Birds nest/egg, Locals repel/restore/collect). Optional: older saves lack it. */
  actedWith?: 'nest' | 'egg' | 'repel' | 'restore' | 'collect' | null;
  bought: boolean;
  sprayed: boolean;
  visited: boolean;
  built: boolean;
  sold: number;
}

export interface DiceResult {
  corpteva: number[];
  locals: number[];
  winner: 'corpteva' | 'locals';
  tile: TileId;
}

export type GameEvent =
  | { kind: 'round'; round: number }
  | { kind: 'vermin-spawn'; tiles: TileId[] }
  | { kind: 'vermin-spread'; tiles: TileId[] }
  | { kind: 'nest-destroyed'; tile: TileId; by: 'vermin' | 'factory' }
  | { kind: 'egg-destroyed'; tile: TileId; by: 'vermin' | 'factory' }
  | { kind: 'egg-hatched'; tile: TileId }
  | { kind: 'egg-collected'; tile: TileId }
  | { kind: 'egg-laid'; tile: TileId }
  | { kind: 'nest-built'; tile: TileId }
  | { kind: 'bird-flew'; from: TileId | null; to: TileId }
  | { kind: 'local-moved'; pieceId: string; from: TileId; to: TileId }
  | { kind: 'tourist-moved'; from: TileId; to: TileId }
  | { kind: 'repelled'; tile: TileId }
  | { kind: 'restored'; tile: TileId }
  | { kind: 'sprayed'; tile: TileId }
  | { kind: 'structure-destroyed'; tile: TileId; structure: StructureKind; cause: 'factory' | 'pesticide' }
  | { kind: 'piece-lost'; pieceId: string }
  | { kind: 'factory-built'; tile: TileId }
  | { kind: 'factory-blocked'; tile: TileId }
  | { kind: 'dice'; result: DiceResult }
  | { kind: 'visited'; tile: TileId }
  | { kind: 'bought' }
  | { kind: 'sold-market'; price: number }
  | { kind: 'income'; coins: number; pesticide: number }
  | { kind: 'market'; price: number }
  | { kind: 'vp'; faction: FactionId; amount: number; reason: string }
  | { kind: 'turn'; faction: FactionId }
  | { kind: 'victory'; faction: FactionId };

export interface LogEntry {
  round: number;
  faction: FactionId | 'vermin';
  text: string;
}

export interface GameState {
  schema: 1;
  seed: number;
  rng: number;
  round: number;
  /** Index into RULES.turnOrder for the active faction. */
  turnIndex: number;
  status: 'playing' | 'ended';
  winner: FactionId | null;
  players: Record<FactionId, PlayerState>;
  tiles: Record<TileId, TileState>;
  birds: { tile: TileId | null; hatched: number };
  locals: { pieces: LocalsPiece[] };
  corpteva: { coins: number; pesticide: number; marketPrice: number; factories: TileId[]; turnsTaken: number };
  tourists: { tile: TileId; coins: number; pesticide: number; visited: TileId[] };
  turn: TurnFlags;
  /** Events produced by the most recent action (consumed by renderer & audio). */
  events: GameEvent[];
  /** Monotonic counter so views can detect new event batches. */
  eventSeq: number;
  log: LogEntry[];
  lastDice: DiceResult | null;
}

export type GameAction =
  | { type: 'BIRD_FLY'; tile: TileId }
  | { type: 'BIRD_BUILD_NEST' }
  | { type: 'BIRD_LAY_EGG' }
  | { type: 'LOCALS_MOVE'; pieceId: string; tile: TileId }
  | { type: 'LOCALS_REPEL' }
  | { type: 'LOCALS_RESTORE' }
  | { type: 'LOCALS_COLLECT_EGG' }
  | { type: 'CORP_BUILD_FACTORY'; tile: TileId }
  | { type: 'CORP_SELL_MARKET' }
  | { type: 'TOURIST_BUY_PESTICIDE' }
  | { type: 'TOURIST_SPRAY'; tile: TileId }
  | { type: 'TOURIST_MOVE'; tile: TileId }
  | { type: 'TOURIST_VISIT' }
  | { type: 'END_TURN' };

export type ActionType = GameAction['type'];

export interface ActionResult {
  ok: boolean;
  state: GameState;
  error?: string;
}
