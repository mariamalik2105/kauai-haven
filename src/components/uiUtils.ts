import { audio } from '../audio/AudioManager';

const BASE = import.meta.env.BASE_URL;

/** Resolve a public asset path against the deployment base URL. */
export const asset = (p: string) => `${BASE}${p.replace(/^\//, '')}`;

/** UI click sound. */
export function click() {
  audio.sfx('click');
}

/** "Birds’", "Corpteva’s" */
export function possessive(name: string) {
  return /s$/i.test(name) ? `${name}’` : `${name}’s`;
}
