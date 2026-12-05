// Plays a full game in the browser with random legal moves (dev build only), capturing
// screenshots mid-game and at the results screen. Usage: node scripts/autoplay.mjs [seed]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const seed = Number(process.argv[2] ?? 11);
const out = 'docs/extracted/shots';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:5199/', { timeout: 180000, waitUntil: 'domcontentloaded' });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('kauai-haven.settings.v1', JSON.stringify({ state: { guided: false, turnCards: false, reducedMotion: false, muted: true, master: 0, music: 0, ambient: 0, sfx: 0 }, version: 1 }));
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.title-mark', { timeout: 120000 });
await page.keyboard.press('Enter');
await page.getByRole('button', { name: /New game/ }).click();
await page.evaluate((seed) => window.__kh_seed = seed, seed);
await page.getByRole('button', { name: /Begin on Kaua/ }).click();
await page.waitForFunction(() => window.__kh?.store, null, { timeout: 60000 });
// restart with a fixed seed so runs are reproducible
await page.evaluate((seed) => window.__kh.store.getState().newGame({ birds: 'Nalu', tourists: 'Sam' }, seed), seed);
let shotsTaken = new Set();
let dice = 0;
for (let step = 0; step < 3000; step++) {
  const info = await page.evaluate((step) => {
    const kh = window.__kh;
    const st = kh.store.getState();
    const g = st.game;
    if (!g || g.status !== 'playing') return { done: true, round: g?.round };
    let rnd = (step * 2654435761) % 4294967296;
    const rand = () => ((rnd = (rnd * 1664525 + 1013904223) % 4294967296), rnd / 4294967296);
    const acts = kh.legal(g);
    const non = acts.filter((a) => a.type !== 'END_TURN');
    const a = non.length && rand() < 0.8 ? non[Math.floor(rand() * non.length)] : acts.find((x) => x.type === 'END_TURN') ?? acts[0];
    st.dispatch(a);
    const g2 = kh.store.getState().game;
    return { done: false, round: g2.round, dice: g2.events.some((e) => e.kind === 'dice'), type: a.type };
  }, step);
  if (info.done) break;
  if (info.dice) {
    dice++;
    if (dice === 1) {
      await page.waitForTimeout(1600);
      await page.screenshot({ path: `${out}/20-dice.png` });
      console.log('shot dice');
    }
    await page.keyboard.press('Escape');
  }
  if (info.round >= 5 && !shotsTaken.has(5)) {
    shotsTaken.add(5);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/21-round5.png` });
    console.log('shot round5');
  }
  if (step % 25 === 0) await page.waitForTimeout(60);
}
await page.waitForTimeout(2500);
const final = await page.evaluate(() => {
  const g = window.__kh?.store.getState().game;
  return g && { winner: g.winner, round: g.round, vp: Object.fromEntries(Object.entries(g.players).map(([k, v]) => [k, v.vp])) };
});
console.log('final', JSON.stringify(final));
await page.screenshot({ path: `${out}/22-results.png` });
console.log('errors:', errors.length ? errors.join('\n') : 'none');
await browser.close();
