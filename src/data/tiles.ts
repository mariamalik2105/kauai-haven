/**
 * Named locations on the board.
 * Source: December 1 2026 Kauai Haven System - Copy.docx, numbered list "Locations and numbers on map".
 * Spelling: Hawaiian place names are written with ʻokina (U+02BB) and kahakō per standard
 * orthography (DECISION_LOG D-007). Tiles the team left unnamed stay unnamed.
 */
import geometry from './boardGeometry.json';
import type { TileId } from '../engine/types';

export interface TileGeometry {
  id: TileId;
  polygon: number[];
  centroid: [number, number];
  anchor: [number, number];
  inradius: number;
  label: [number, number];
  area: number;
  adjacent: TileId[];
}

export const BOARD = geometry as unknown as {
  width: number;
  height: number;
  adjacencyGapPx: number;
  tiles: TileGeometry[];
};

export const TILE_IDS: TileId[] = BOARD.tiles.map((t) => t.id);
export const TILE_GEOMETRY: Record<TileId, TileGeometry> = Object.fromEntries(BOARD.tiles.map((t) => [t.id, t]));
export const ADJACENCY: Record<TileId, TileId[]> = Object.fromEntries(BOARD.tiles.map((t) => [t.id, t.adjacent]));

export type TileKind = 'farm' | 'attraction' | 'factory-site' | 'research' | 'landmark' | 'open';

export interface TileInfo {
  name: string | null;
  kind: TileKind;
  /** Team's own wording for the place type where given. */
  note?: string;
}

export const TILE_INFO: Record<TileId, TileInfo> = {
  1: { name: 'Kīlauea', kind: 'farm', note: 'Farm' },
  2: { name: 'Kīlauea Lighthouse', kind: 'attraction' },
  3: { name: 'ʻAnini Beach', kind: 'attraction' },
  4: { name: 'Hanalei', kind: 'farm', note: 'Farm' },
  5: { name: 'Keʻe Beach', kind: 'attraction' },
  6: { name: 'Corpteva factory', kind: 'factory-site', note: "Corpteva's starting factory" },
  7: { name: 'Polihale Beach', kind: 'attraction' },
  8: { name: 'Kauaʻi coffee farm', kind: 'landmark' },
  9: { name: 'Spouting Horn', kind: 'attraction' },
  10: { name: 'Kapaʻa', kind: 'farm', note: 'Farm · tourists arrive here' },
  11: { name: 'Sleeping Giant Trail', kind: 'attraction' },
  12: { name: null, kind: 'open' },
  13: { name: null, kind: 'open' },
  14: { name: null, kind: 'open' },
  15: { name: 'Waimea Canyon', kind: 'attraction' },
  16: { name: null, kind: 'open' },
  17: { name: 'Red Dirt Waterfall', kind: 'landmark', note: 'Listed as a tourist spot without a price in the Dec 1 rules' },
  18: { name: null, kind: 'open' },
  19: { name: null, kind: 'open' },
  20: { name: 'Juliet Rice Wichman Botanical Research Center', kind: 'research' },
  21: { name: 'Wailua Falls', kind: 'attraction' },
  22: { name: null, kind: 'open' },
  23: { name: null, kind: 'open' },
  24: { name: 'Waiʻaleʻale', kind: 'attraction', note: 'Mountain summit' },
};

export function tileTitle(id: TileId): string {
  const info = TILE_INFO[id];
  return info?.name ? info.name : `Tile ${id}`;
}

export function areAdjacent(a: TileId, b: TileId): boolean {
  return ADJACENCY[a]?.includes(b) ?? false;
}
