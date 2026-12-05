/**
 * Faction identity. Colour families come from the Dec 1 rules ("Tourists are RED, Birds are
 * YELLOW, Locals are BLUE, and Corpteva is GREEN. Vermin are BROWN. Volcano is ORANGE.");
 * exact shades were tuned for contrast on the board and paper UI (docs/DESIGN_SYSTEM.md).
 */
import type { FactionId } from '../engine/types';

export const FACTION_COLOR: Record<FactionId | 'vermin' | 'volcano', string> = {
  birds: '#E8B21F',
  locals: '#2786C4',
  corpteva: '#4C8A35',
  tourists: '#CF3F33',
  vermin: '#7A4A26',
  volcano: '#E2700E',
};

export const FACTION_ART: Record<FactionId, string> = {
  birds: 'assets/birds/bird.png',
  locals: 'assets/characters/locals.png',
  corpteva: 'assets/characters/corp.png',
  tourists: 'assets/characters/tourist.png',
};

/** Shape cue paired with each colour so factions never rely on colour alone. */
export const FACTION_MARK: Record<FactionId, string> = {
  birds: 'Feather',
  locals: 'Hand',
  corpteva: 'Factory',
  tourists: 'Camera',
};

export const hex = (c: string) => parseInt(c.slice(1), 16);

export const OCEAN = '#45818E'; // board-print.pdf background fill
export const OCEAN_DEEP = '#21505A';
export const PAPER = '#F5EDDC';
export const INK = '#1F2A28';
