// Interaction audit (dev build only — needs the window.__kh test hook).
// Drives the real UI with mouse clicks on board tiles and panel controls and checks the
// interaction contract: every click either changes the game / selection or shows feedback,
// and a rejected click never changes GameState.
//
// Usage: node scripts/ux_audit.mjs [baseUrl] [outDir] [fuzzGames] [firstSeed]   (FUZZ_ONLY=1 skips walkthroughs)
//   e.g. node scripts/ux_audit.mjs http://localhost:5199/ docs/extracted/shots/ux 3
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5199/';
const out = process.argv[3] ?? 'docs/extracted/shots/ux';
const fuzzGames = Number(process.argv[4] ?? 3);
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];
const notes = [];
const fail = (m) => {
  failures.push(m);
  console.log('  FAIL', m);
};
const ok = (m) => console.log('  ok  ', m);

async function boot(viewport, settings = {}) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`[console] ${m.text()}`));
  await page.goto(base, { timeout: 180000, waitUntil: 'domcontentloaded' });
  await page.evaluate((st) => {
    localStorage.clear();
    localStorage.setItem(
      'kauai-haven.settings.v1',
      JSON.stringify({ state: { guided: true, turnCards: true, muted: true, reducedMotion: true, ...st }, version: 1 }),
    );
  }, settings);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.title-mark', { timeout: 120000 });
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /New game/ }).click();
  await page.getByRole('button', { name: /Begin on Kaua/ }).click();
  await page.waitForFunction(() => window.__kh?.store, null, { timeout: 60000 });
  return { page, errors };
}

const snap = (page) =>
  page.evaluate(() => {
    const s = window.__kh.store.getState();
    return {
      seq: s.game.eventSeq,
      status: s.game.status,
      turn: s.game.turnIndex,
      round: s.game.round,
      fb: s.feedback ? { id: s.feedback.id, tone: s.feedback.tone, text: s.feedback.text, hint: s.feedback.hint } : null,
      sel: s.selectedPiece,
      spraying: s.spraying,
      pending: s.pending ? s.pending.type : null,
      card: s.turnCard,
    };
  });

/** Click a board tile with the real mouse and verify the contract. */
async function clickTile(page, id, expect) {
  const pos = await page.evaluate((id) => window.__kh.tileScreen(id), id);
  const top = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, pos);
  if (top !== 'CANVAS') fail(`tile ${id} is covered by a ${top} at (${Math.round(pos.x)},${Math.round(pos.y)})`);
  const before = await snap(page);
  await page.mouse.move(pos.x, pos.y);
  await page.waitForTimeout(40);
  const top2 = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, pos);
  if (top2 !== 'CANVAS') fail(`tile ${id} becomes covered by a ${top2} on hover`);
  await page.mouse.click(pos.x, pos.y);
  await page.waitForTimeout(60);
  const after = await snap(page);
  const stateChanged = after.seq !== before.seq;
  const uiChanged = after.sel !== before.sel || after.spraying !== before.spraying || after.pending !== before.pending;
  const fbShown = after.fb && after.fb.id !== before.fb?.id;
  if (!stateChanged && !uiChanged && !fbShown) fail(`silent click on tile ${id}`);
  if (after.fb?.tone === 'warn' && fbShown && stateChanged) fail(`tile ${id}: warning shown but state changed`);
  if (expect === 'warn' && !(fbShown && after.fb.tone === 'warn')) fail(`tile ${id}: expected a warning, got ${JSON.stringify(after.fb)}`);
  if (expect === 'state' && !stateChanged) fail(`tile ${id}: expected a state change; feedback: ${after.fb?.text}`);
  if (expect === 'confirm' && !after.pending) fail(`tile ${id}: expected a confirmation dialog`);
  if (expect === 'select' && !after.sel) fail(`tile ${id}: expected a piece selection`);
  if (fbShown) ok(`tile ${id} → [${after.fb.tone}] ${after.fb.text}${after.fb.hint ? ` (${after.fb.hint})` : ''}`);
  else ok(`tile ${id} → ${stateChanged ? 'state changed' : 'selection changed'}`);
  return after;
}

async function pressAction(page, name, expect) {
  const before = await snap(page);
  await page.locator('.dock .action').filter({ hasText: name }).first().click({ force: true });
  await page.waitForTimeout(60);
  const after = await snap(page);
  const fbShown = after.fb && after.fb.id !== before.fb?.id;
  const changed = after.seq !== before.seq || after.spraying !== before.spraying;
  if (!changed && !fbShown) fail(`silent press on "${name}"`);
  if (expect === 'warn' && !(fbShown && after.fb.tone === 'warn')) fail(`"${name}": expected an explanation, got ${JSON.stringify(after.fb)}`);
  if (expect === 'state' && after.seq === before.seq) fail(`"${name}": expected a state change; feedback: ${after.fb?.text}`);
  ok(`"${name}" → ${fbShown ? `[${after.fb.tone}] ${after.fb.text}` : 'changed'}`);
}

/** REV7 Back button: takes back the last action (expect 'state'), or explains why it cannot (expect 'warn'). */
async function pressBack(page, expect) {
  const before = await snap(page);
  const g0 = await page.evaluate(() => JSON.stringify(window.__kh.store.getState().game.turn));
  await page.locator('.back-btn').click({ force: true });
  await page.waitForTimeout(80);
  const after = await snap(page);
  const fbShown = after.fb && after.fb.id !== before.fb?.id;
  if (!fbShown) fail('Back gave no feedback');
  if (expect === 'state' && after.seq === before.seq) fail(`Back did not take anything back (${after.fb?.text})`);
  if (expect === 'warn' && (after.seq !== before.seq || after.fb?.tone !== 'warn')) fail(`Back should have explained, got ${after.fb?.text}`);
  const g1 = await page.evaluate(() => JSON.stringify(window.__kh.store.getState().game.turn));
  ok(`Back → [${after.fb?.tone}] ${after.fb?.text}${expect === 'state' ? ` (turn flags ${g0 === g1 ? 'unchanged!' : 'restored'})` : ''}`);
}

async function endTurn(page, expect = 'state') {
  const before = await snap(page);
  await page.locator('.end-btn').click({ force: true });
  await page.waitForTimeout(80);
  if (await page.getByRole('button', { name: /^End turn$/ }).count()) await page.getByRole('button', { name: /^End turn$/ }).click();
  const after = await snap(page);
  if (expect === 'warn') {
    if (!(after.fb && after.fb.id !== before.fb?.id && after.fb.tone === 'warn')) fail('blocked End turn gave no explanation');
    else ok(`End turn blocked → ${after.fb.text}`);
    if (after.seq !== before.seq) fail('blocked End turn changed state');
  } else if (after.turn === before.turn && after.round === before.round) fail(`End turn did not pass the turn (${after.fb?.text})`);
}

async function beginTurn(page) {
  const b = page.getByRole('button', { name: /Begin turn/ });
  if (await b.count()) await b.click();
  await page.waitForTimeout(150);
}

async function closeDialogs(page) {
  for (const name of [/^Continue$/, /Begin turn/]) {
    const b = page.getByRole('button', { name });
    if (await b.count()) await b.first().click();
  }
}

const shot = async (page, name) => {
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/${name}.png` });
};

/* ------------------------------------------------------- scripted walkthrough */
async function walkthrough(viewport, tag) {
  console.log(`\n== Walkthrough ${tag} (${viewport.width}×${viewport.height})`);
  const { page, errors } = await boot(viewport);
  await page.evaluate(() => window.__kh.store.getState().newGame({}, 11));
  await page.waitForTimeout(300);
  await shot(page, `${tag}-00-turncard`);
  await beginTurn(page);
  await shot(page, `${tag}-01-corpteva`);

  // Corpteva round 1: the factory is mandatory.
  console.log('Corpteva');
  await endTurn(page, 'warn');
  await clickTile(page, 6, 'warn');
  await clickTile(page, 10, 'warn');
  const g = await page.evaluate(() => {
    const s = window.__kh.store.getState().game;
    const legal = window.__kh.legal(s).filter((a) => a.type === 'CORP_BUILD_FACTORY').map((a) => a.tile);
    return { legal };
  });
  await clickTile(page, g.legal[0], 'confirm');
  await shot(page, `${tag}-02-factory-confirm`);
  await page.getByRole('button', { name: /Choose another site/ }).click();
  const quiet = await page.evaluate(() => {
    const s = window.__kh.store.getState().game;
    const c = window.__kh.contested;
    return window.__kh.legal(s).filter((a) => a.type === 'CORP_BUILD_FACTORY' && c(s, a.tile).length === 0).map((a) => a.tile);
  });
  await clickTile(page, quiet[0], 'confirm');
  await page.getByRole('button', { name: /Build factory|face the challenge/ }).click();
  await page.waitForTimeout(300);
  await closeDialogs(page);
  await clickTile(page, quiet[1] ?? 12); // inspection after building
  await shot(page, `${tag}-03-corpteva-built`);
  await endTurn(page);
  await beginTurn(page);

  // Tourists
  console.log('Tourists');
  await shot(page, `${tag}-04-tourists`);
  await pressBack(page, 'warn'); // nothing to take back yet
  await clickTile(page, 24, 'state'); // REV7: travel anywhere
  const at24 = await page.evaluate(() => window.__kh.store.getState().game.tourists.tile);
  if (at24 !== 24) fail(`Tourists did not travel to 24 (${at24})`);
  await shot(page, `${tag}-04b-tourists-far`);
  await pressBack(page, 'state');
  const back10 = await page.evaluate(() => window.__kh.store.getState().game.tourists.tile);
  if (back10 !== 10) fail(`Back did not return the Tourists to 10 (${back10})`);
  else ok('Back returned the Tourists to Kapaʻa');
  await clickTile(page, 10, 'warn'); // already here
  await pressAction(page, 'Spray pesticide', 'warn'); // no pesticide yet
  await pressAction(page, 'Buy pesticide', 'state');
  await pressAction(page, 'Buy pesticide', 'info');
  const tmove = await page.evaluate(() => window.__kh.legal(window.__kh.store.getState().game).filter((a) => a.type === 'TOURIST_MOVE').map((a) => a.tile));
  const pref = tmove.find((t) => [11, 21, 9].includes(t)) ?? tmove[0];
  await page.mouse.move(10, 10);
  const pos = await page.evaluate((id) => window.__kh.tileScreen(id), pref);
  await page.mouse.move(pos.x, pos.y);
  await shot(page, `${tag}-05-tourists-hover`);
  await clickTile(page, pref, 'state');
  await clickTile(page, 24); // inspection after travelling
  const canVisit = await page.evaluate(() => window.__kh.legal(window.__kh.store.getState().game).some((a) => a.type === 'TOURIST_VISIT'));
  if (canVisit) await pressAction(page, 'Visit', 'state');
  await shot(page, `${tag}-06-tourists-done`);
  await endTurn(page);
  await beginTurn(page);

  // Locals
  console.log('Locals');
  await shot(page, `${tag}-07-locals`);
  await endTurn(page, 'warn');
  await clickTile(page, 12, 'warn'); // no piece selected
  await pressAction(page, 'Repel vermin', 'warn');
  await clickTile(page, 1, 'select');
  await shot(page, `${tag}-08-locals-selected`);
  const far = await page.evaluate((id) => window.__kh.tileScreen(id), 24);
  await page.mouse.move(far.x, far.y);
  await shot(page, `${tag}-08b-locals-hover-far`);
  await page.keyboard.press('Escape');
  const afterEsc = await snap(page);
  if (afterEsc.sel) fail('Esc did not put the piece down');
  else ok('Esc put the selected piece down');
  await clickTile(page, 20, 'select');
  await clickTile(page, 20, 'state'); // REV7: keep the piece where it is
  await pressBack(page, 'state'); // take the stay back
  await clickTile(page, 20, 'select');
  const lmove = await page.evaluate(() => {
    const st = window.__kh.store.getState();
    return window.__kh.legal(st.game).filter((a) => a.type === 'LOCALS_MOVE' && a.pieceId === st.selectedPiece).map((a) => a.tile);
  });
  if (lmove.length !== 24) fail(`Locals should reach all 24 tiles, got ${lmove.length}`);
  await clickTile(page, lmove.includes(2) ? 2 : lmove[0], 'state');
  await clickTile(page, 5); // inspection after moving
  await shot(page, `${tag}-09-locals-moved`);
  await endTurn(page);
  await beginTurn(page);

  // Birds
  console.log('Birds');
  await shot(page, `${tag}-10-birds`);
  await pressAction(page, 'Build a nest', 'warn'); // must land first
  await clickTile(page, 10, 'warn'); // humans
  await clickTile(page, 6, 'warn'); // factory
  const bfly = await page.evaluate(() => window.__kh.legal(window.__kh.store.getState().game).filter((a) => a.type === 'BIRD_FLY').map((a) => a.tile));
  await clickTile(page, bfly.find((t) => t === 23) ?? bfly[0], 'state');
  await clickTile(page, 3); // inspection after flying
  await pressAction(page, 'Lay an egg', 'warn'); // no nest yet
  await pressAction(page, 'Build a nest', 'state');
  await shot(page, `${tag}-11-birds-nest`);
  await endTurn(page);

  // Help modal adapts to the active faction
  await beginTurn(page);
  await page.keyboard.press('h');
  await page.waitForTimeout(200);
  const helpTitle = await page.locator('.turn-help h3').textContent().catch(() => null);
  if (!helpTitle || !/Corpteva/.test(helpTitle)) fail(`help did not open for the active faction (${helpTitle})`);
  else ok(`help opens on the active faction: ${helpTitle}`);
  await shot(page, `${tag}-12-help`);
  await page.keyboard.press('Escape');

  if (errors.length) fail(`${tag} console errors:\n${errors.join('\n')}`);
  await page.close();
}

/* --------------------------------------------------------------- click fuzzer */
async function fuzz(seed) {
  console.log(`\n== Random-click game, seed ${seed}`);
  const { page, errors } = await boot({ width: 1440, height: 900 }, { turnCards: false, guided: false });
  await page.evaluate((seed) => window.__kh.store.getState().newGame({}, seed), seed);
  let rnd = seed * 7919 + 1;
  const rand = () => ((rnd = (rnd * 1103515245 + 12345) % 2147483648), rnd / 2147483648);
  let clicks = 0;
  let silent = 0;
  let rejectedChanged = 0;
  let step;
  for (step = 0; step < 1400; step++) {
    const s0 = await snap(page);
    if (s0.status !== 'playing') break;
    // close any dialog the previous step opened
    if (s0.pending) {
      const confirm = page.locator('.modal-actions .btn').nth(rand() < 0.8 ? 1 : 0);
      await confirm.click();
      await page.waitForTimeout(40);
      await closeDialogs(page);
      continue;
    }
    if (await page.locator('.overlay').count()) {
      await closeDialogs(page);
      if (await page.locator('.overlay').count()) await page.keyboard.press('Escape');
      continue;
    }
    const r = rand();
    if (r < 0.62) {
      // a board click: prefer lit tiles half of the time so the game advances
      const lit = await page.evaluate(() => {
        const st = window.__kh.store.getState();
        const g = st.game;
        const task = window.__kh.guide(g, { spraying: st.spraying, selectedPiece: st.selectedPiece }).boardTask;
        if (!task) return [];
        if (task.kind === 'pick-piece') return g.locals.pieces.map((p) => p.tile);
        return task.targets;
      });
      const id = lit.length && rand() < 0.6 ? lit[Math.floor(rand() * lit.length)] : 1 + Math.floor(rand() * 24);
      const pos = await page.evaluate((id) => window.__kh.tileScreen(id), id);
      await page.mouse.click(pos.x, pos.y);
    } else if (r < 0.9) {
      const cards = page.locator('.dock .action');
      const n = await cards.count();
      if (!n) continue;
      await cards.nth(Math.floor(rand() * n)).click({ force: true });
    } else if (r < 0.93) {
      await page.locator('.back-btn').click({ force: true }); // REV7 Back: undo or an explanation
    } else {
      await page.locator('.end-btn').click({ force: true });
    }
    await page.waitForTimeout(25);
    clicks++;
    const s1 = await snap(page);
    const any = s1.seq !== s0.seq || s1.sel !== s0.sel || s1.spraying !== s0.spraying || s1.pending !== s0.pending || (s1.fb && s1.fb.id !== s0.fb?.id) || s1.status !== s0.status;
    if (!any && !(await page.locator('.overlay').count())) silent++;
    if (s1.fb && s1.fb.id !== s0.fb?.id && s1.fb.tone === 'warn' && s1.seq !== s0.seq) rejectedChanged++;
  }
  const end = await page.evaluate(() => {
    const g = window.__kh.store.getState().game;
    return { status: g.status, round: g.round, winner: g.winner, vp: Object.fromEntries(Object.entries(g.players).map(([k, v]) => [k, v.vp])) };
  });
  console.log(`  ${clicks} clicks, silent=${silent}, rejected-but-changed=${rejectedChanged}, end=${JSON.stringify(end)}`);
  notes.push(`seed ${seed}: ${clicks} clicks, ${end.status} in round ${end.round}${end.winner ? `, winner ${end.winner}` : ''}`);
  if (silent) fail(`seed ${seed}: ${silent} silent clicks`);
  if (rejectedChanged) fail(`seed ${seed}: ${rejectedChanged} rejected clicks changed state`);
  if (errors.length) fail(`seed ${seed} console errors:\n${errors.join('\n')}`);
  await page.close();
}

// Optional 5th argument: first fuzz seed; FUZZ_ONLY=1 skips the walkthroughs.
const firstSeed = Number(process.argv[5] ?? 101);
if (!process.env.FUZZ_ONLY) {
  await walkthrough({ width: 1440, height: 900 }, 'w1440');
  await walkthrough({ width: 1280, height: 800 }, 'w1280');
  await walkthrough({ width: 1920, height: 1080 }, 'w1920');
  await walkthrough({ width: 1024, height: 768 }, 'w1024');
}
for (let i = 0; i < fuzzGames; i++) await fuzz(firstSeed + i);

await browser.close();
console.log('\n' + notes.join('\n'));
console.log(failures.length ? `\n${failures.length} FAILURE(S)` : '\nALL CHECKS PASSED');
process.exit(failures.length ? 1 : 0);
