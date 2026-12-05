/** Seeded PRNG (mulberry32). The state lives inside GameState so games replay deterministically. */

export function nextRandom(state: number): [value: number, next: number] {
  let t = (state + 0x6d2b79f5) | 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, next];
}

/** Small mutable wrapper used inside a single reducer step. */
export class Rng {
  state: number;
  constructor(state: number) {
    this.state = state | 0;
  }
  next(): number {
    const [v, n] = nextRandom(this.state);
    this.state = n;
    return v;
  }
  int(maxExclusive: number): number {
    return Math.floor(this.next() * maxExclusive);
  }
  die(sides: number): number {
    return 1 + this.int(sides);
  }
  pick<T>(items: readonly T[]): T {
    return items[this.int(items.length)];
  }
  /** Pick up to n distinct items. */
  sample<T>(items: readonly T[], n: number): T[] {
    const pool = [...items];
    const out: T[] = [];
    while (out.length < n && pool.length > 0) {
      out.push(pool.splice(this.int(pool.length), 1)[0]);
    }
    return out;
  }
}

export function randomSeed(): number {
  return (Math.random() * 2 ** 31) | 0;
}
