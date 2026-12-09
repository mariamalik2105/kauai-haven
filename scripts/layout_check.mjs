// Layout check for short/small windows (REV7 bug: "the explanation screen is too large for the window,
// but one cannot scroll down to advance the page"). Walks every story page and the turn hand-over card
// at several window sizes and verifies the advance button is always on screen and clickable, and that
// any text taller than the window can be scrolled into view.
//
// Usage: node scripts/layout_check.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5199/';
const out = process.argv[3] ?? 'docs/extracted/shots/layout';
fs.mkdirSync(out, { recursive: true });
const sizes = [
  { width: 1366, height: 640 },
  { width: 1280, height: 600 },
  { width: 1024, height: 600 },
  { width: 800, height: 560 },
  { width: 1440, height: 900 },
];
const failures = [];
const fail = (m) => (failures.push(m), console.log('  FAIL', m));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

/** True when the element's centre is inside the viewport and it is the topmost element there. */
async function reachable(page, locator) {
  const box = await locator.boundingBox();
  if (!box) return false;
  const vp = page.viewportSize();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  if (cx < 0 || cy < 0 || cx > vp.width || cy > vp.height) return false;
  return page.evaluate(
    ({ cx, cy }) => {
      const el = document.elementFromPoint(cx, cy);
      return !!el && !!el.closest('button');
    },
    { cx, cy },
  );
}

/** Scrolls every scrollable ancestor of the last text block to the bottom; true if it ends inside the viewport. */
async function textReachable(page, selector) {
  return page.evaluate((selector) => {
    const els = document.querySelectorAll(selector);
    const last = els[els.length - 1];
    if (!last) return true;
    last.scrollIntoView({ block: 'end' });
    const r = last.getBoundingClientRect();
    // The end of the text must come into view above the navigation bar (a block taller than the window is fine).
    const nav = document.querySelector('.story-nav')?.getBoundingClientRect();
    return r.bottom <= (nav ? nav.top : window.innerHeight) + 1;
  }, selector);
}

for (const vp of sizes) {
  const tag = `${vp.width}x${vp.height}`;
  console.log(`\n== ${tag}`);
  const page = await browser.newPage({ viewport: vp });
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem(
      'kauai-haven.settings.v1',
      JSON.stringify({ state: { guided: true, turnCards: true, muted: true, reducedMotion: true }, version: 1 }),
    );
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.title-mark', { timeout: 120000 });
  await page.keyboard.press('Enter');

  // Story pages
  await page.getByRole('button', { name: /story/i }).first().click();
  await page.waitForSelector('.story-card');
  let pages = 0;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(120);
    pages++;
    const next = page.locator('.story-nav .btn.primary');
    if (!(await reachable(page, next))) fail(`${tag} story page ${pages}: the Next/Done button is not reachable`);
    if (!(await textReachable(page, '.story-text > *'))) fail(`${tag} story page ${pages}: the end of the text cannot be scrolled into view`);
    if (pages === 4 || pages === 11) await page.screenshot({ path: `${out}/${tag}-story-${pages}.png` });
    const label = (await next.textContent()) ?? '';
    await next.click();
    if (/Done/.test(label)) break;
  }
  console.log(`  ${pages} story pages checked`);

  // Turn hand-over card at the start of a game
  await page.getByRole('button', { name: /New game/ }).click();
  await page.getByRole('button', { name: /Begin on Kaua/ }).click();
  await page.waitForSelector('.turn-card', { timeout: 60000 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${tag}-turncard.png` });
  const begin = page.getByRole('button', { name: /Begin turn/ });
  await begin.scrollIntoViewIfNeeded();
  if (!(await reachable(page, begin))) fail(`${tag} turn card: Begin turn is not reachable`);
  else console.log('  turn card: Begin turn reachable');
  await page.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} layout failure(s)` : '\nAll layout checks passed');
process.exit(failures.length ? 1 : 0);
