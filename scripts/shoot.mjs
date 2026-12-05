// Visual check: drives the game in Microsoft Edge via playwright-core and saves screenshots.
// Usage: node scripts/shoot.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5199/';
const out = process.argv[3] ?? 'docs/extracted/shots';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
const shot = async (name) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('shot', name);
};
const clickText = (t) => page.getByRole('button', { name: t }).first().click();

await page.goto(base, { timeout: 180000, waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.clear());
await page.reload({ timeout: 180000, waitUntil: 'domcontentloaded' });
await page.waitForSelector('.title-mark', { timeout: 120000 });
await shot('01-title');
await page.keyboard.press('Enter');
await shot('02-menu');
await clickText(/New game/);
await shot('03-setup');
await clickText(/Begin on Kaua/);
await page.waitForTimeout(1500);
await shot('04-turncard');
await clickText(/Begin turn/);
await shot('05-game-corp');

// Corpteva: arm build, pick a tile by clicking its anchor on the canvas via the exposed helper
const tileClick = async (id) => {
  const pos = await page.evaluate((id) => window.__kh?.tileScreen(id), id);
  if (!pos) throw new Error('no tile helper');
  await page.mouse.move(pos.x, pos.y);
  await page.waitForTimeout(100);
  await page.mouse.click(pos.x, pos.y);
};
await clickText(/Build your second factory/);
await shot('06-build-mode');
await tileClick(12);
await shot('07-factory-confirm');
await clickText(/Build factory|face the challenge/);
await page.waitForTimeout(1200);
await shot('08-after-factory');
await clickText(/End Corpteva/);
await clickText(/Begin turn/);
await shot('09-tourists');
await clickText(/Buy pesticide/);
await tileClick(11);
await page.waitForTimeout(900);
await clickText(/Visit/);
await page.waitForTimeout(800);
await shot('10-tourists-visited');
await clickText(/End Tourists/);
await clickText(/Begin turn/);
await shot('11-locals');
await page.getByRole('button', { name: /Kīlauea farm piece/ }).click();
await shot('12-locals-selected');
await tileClick(2);
await page.waitForTimeout(900);
await shot('13-locals-moved');
await clickText(/End Locals/);
await clickText(/Begin turn/);
await shot('14-birds');
await tileClick(14);
await page.waitForTimeout(1800);
await clickText(/Build a nest/);
await page.waitForTimeout(800);
await shot('15-birds-nest');
await page.evaluate(() => window.__kh?.zoom(0.8));
await page.waitForTimeout(500);
await shot('16-zoomed');

console.log('ERRORS:\n' + errors.join('\n'));
await browser.close();
