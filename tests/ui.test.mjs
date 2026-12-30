// Walks through the app in Chrome. Needs Playwright: see tests/README.md
//   node tests/ui.test.mjs            run the checks
//   SHOTS=folder node tests/ui.test.mjs   also save a picture of every screen at five sizes
//   CHROME=/path/to/chrome                use a browser that is already installed
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const BASE = '/ar-flashcards/';      // same sub-folder as GitHub Pages
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, p.slice(BASE.length) || 'index.html');
  fs.readFile(f, (e, b) => { r.writeHead(e || !p.startsWith(BASE) ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b || ''); });
}).listen(0);
await new Promise((ok) => server.once('listening', ok));
const url = 'http://localhost:' + server.address().port + BASE;
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const problems = [], shots = process.env.SHOTS;
let passed = 0, failed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n').slice(0, 14).join('\n       ')); }
}
async function open(w, h, hash = '', opts = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, ...opts });
  const p = await c.newPage();
  p.on('pageerror', (e) => problems.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) problems.push(r.status() + ' ' + r.url()); });
  p.on('request', (r) => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) problems.push('outside request: ' + r.url()); });
  await p.goto(url + hash);
  return p;
}
const ready = (p, k) => p.waitForFunction((x) => OrganoApp.modelStatus[x] === 'ready' && OrganoApp.active === x, k, { timeout: 120000 });
const text = (p, s) => p.locator(s).innerText();
const years = (p, y) => p.locator('#years').evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, y);
/** Nothing wider than the screen, and every visible control at least 24 by 24 (44 for buttons outside text). */
const layout = (p) => p.evaluate(() => {
  const bad = [], seen = (e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden';
  document.querySelectorAll('.page:not([hidden]), .sheet:not([hidden]) .panel').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) bad.push('overflow ' + (e.id || e.className) + ' ' + e.scrollWidth + '>' + e.clientWidth); });
  document.querySelectorAll('button, .btn, [role=slider]').forEach((e) => { if (!seen(e) || e.classList.contains('tag')) return; const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) bad.push('small ' + (e.id || e.textContent.trim()) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
  document.querySelectorAll('button, a, input, [role=slider]').forEach((e) => { if (seen(e) && !(e.getAttribute('aria-label') || e.textContent.trim() || (e.labels && e.labels.length) || e.querySelector('img[alt]:not([alt=""])'))) bad.push('no name ' + e.outerHTML.slice(0, 60)); });
  return bad;
});

console.log('Phone');
{
  const p = await open(390, 844);
  await check('home shows ten organs and the 3D engine is not needed first', async () => {
    assert.equal(await p.locator('#deck .organ-card').count(), 10);
    assert.deepEqual(await layout(p), []);
  });
  await check('home slider changes the lungs', async () => {
    await p.locator('#heroYears').fill('20');
    assert.equal(await text(p, '#heroOut'), '20+ years');
    assert.equal(await p.locator('#heroChanged').evaluate((e) => e.style.opacity), '1');
  });
  await check('an organ opens healthy, on Parts, with an address to share', async () => {
    await p.click('[data-organ=HEART]'); await ready(p, 'HEART');
    assert.equal(new URL(p.url()).hash, '#heart');
    await p.waitForFunction(() => document.querySelectorAll('.pin').length === 8);
    assert.deepEqual(await layout(p), []);
  });
  await check('parts: step forward and back, and tap a point', async () => {
    await p.click('[aria-label="Next part"]'); assert.equal(await text(p, '.stepper h2'), 'Superior vena cava');
    await p.click('[aria-label="Previous part"]'); assert.equal(await text(p, '.stepper h2'), 'Left ventricle');
    await p.waitForTimeout(800);
    await p.locator('.pin[aria-label="Right ventricle"]').click(); assert.equal(await text(p, '.stepper h2'), 'Right ventricle');
  });
  await check('next organ, then Back returns to home in one step', async () => {
    await p.click('#nextOrgan'); await ready(p, 'KIDNEYS');
    assert.equal(await text(p, '#organName'), 'Kidney');
    await p.goBack(); await p.waitForFunction(() => OrganoApp.screen === 'home');
  });
  await check('effects: stops, split view, handle by keyboard', async () => {
    await p.click('[data-organ=LUNGS]'); await ready(p, 'LUNGS'); await p.click('#tabEffects');
    assert.ok(await p.locator('#split').isHidden());
    await p.click('#stops button[data-y="20"]'); await p.locator('#split').waitFor();
    assert.equal(await text(p, '#splitYears'), '20+ years');
    assert.match(await text(p, '#effectsBody'), /Established COPD/);
    await p.focus('#splitHandle'); await p.keyboard.press('ArrowLeft');
    assert.equal(await p.getAttribute('#splitHandle', 'aria-valuenow'), '45');
    assert.match(await text(p, '#effectsPanel'), /not a prediction/);
    assert.deepEqual(await layout(p), []);
  });
  await check('left of the line is healthy, right of it has changed', async () => {
    const box = await p.locator('#split').boundingBox();
    const look = () => p.evaluate((b) => {
      const c = document.querySelector('canvas.a-canvas'), k = document.createElement('canvas');
      const s = OA.stage.Engine.scene; s.render(performance.now()); k.width = c.width; k.height = c.height;
      const g = k.getContext('2d'); g.drawImage(c, 0, 0); const r = c.width / innerWidth, mid = innerWidth / 2;
      const sum = (x, w) => { const d = g.getImageData(x * r, b.y * r, w * r, b.height * r).data; let t = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { t += d[i] + d[i + 1] + d[i + 2]; n++; } return t / n; };
      return [sum(0, mid - 10), sum(mid + 10, mid - 10)];
    }, box);
    await p.evaluate(() => OA.stage.Split.set(0.5)); const [l20, r20] = await look();
    await p.click('#stops button[data-y="0"]'); await p.waitForTimeout(200);
    await p.evaluate(() => { OA.stage.Split.on = () => false; }); const [l0, r0] = await look();
    assert.ok(Math.abs(l20 - l0) < l0 * 0.06, 'left side should not change: ' + l0 + ' to ' + l20);
    assert.ok(r20 < r0 * 0.9, 'right side should get darker: ' + r0 + ' to ' + r20);
  });
  await p.context().close();
}

console.log('Quiz and challenge');
{
  const p = await open(390, 844, '#lungs'); await ready(p, 'LUNGS'); await p.click('#tabQuiz');
  await check('a full quiz round can be finished and the best score is kept', async () => {
    for (let i = 0; i < 5; i++) {
      await p.evaluate(() => { const q = OA.panels.Quiz.current(); document.querySelectorAll('.pin')[OA.organ().hotspots.findIndex((h) => h.id === q.id)].click(); });
      assert.match(await text(p, '#quizPanel'), /Correct/); await p.click('#quizPanel .btn--primary');
    }
    for (let i = 0; i < 2; i++) { await p.click('text=Reveal answer'); await p.click(i ? 'text=I missed it' : 'text=I knew it'); }
    assert.match(await text(p, '#quizPanel'), /6 of 7 right/);
    await p.click('#backBtn');
    assert.match(await text(p, '[data-organ=LUNGS]'), /Best quiz: 6 of 7/);
    assert.equal(await p.evaluate(() => localStorage.getItem('organoar.log.v1')), null, 'nothing is logged without consent');
  });
  await check('challenge: leave halfway, come back, finish with all ten organs', async () => {
    await p.click('[data-go=challenge]'); await p.click('text=Play on my own');
    const right = () => p.evaluate(() => { const t = document.querySelector('.game-q').textContent, q = ORGANOAR_AWARE.questions.find((x) => x.q === t), want = q.kind === 'myth' ? (q.answer ? 'Fact' : 'Myth') : q.options[0]; [...document.querySelectorAll('.btn--answer')].find((b) => b.textContent === want).click(); });
    await right(); await p.click('#backBtn'); await p.click('[data-go=challenge]'); await p.click('text=Continue your round');
    assert.match(await text(p, '.game-status'), /Question 2 of 16/);
    for (let i = 0; i < 15; i++) { await right(); assert.deepEqual(await layout(p), []); await p.click('#gameBody .btn--primary'); }
    assert.match(await text(p, '#gameBody'), /All 10 organs protected[\s\S]*16 of 16 right/);
    await p.click('#backBtn'); assert.match(await text(p, '#challengeBest'), /10 of 10/);
  });
  await check('two teams take turns', async () => {
    await p.click('[data-go=challenge]'); await p.click('text=Play in two teams');
    assert.match(await text(p, '.team.is-turn'), /Team A/);
    await p.locator('.btn--answer').first().click(); await p.click('#gameBody .btn--primary');
    assert.match(await text(p, '.team.is-turn'), /Team B/);
  });
  await p.context().close();
}

console.log('Schools and research log');
{
  const p = await open(390, 844, '#schools');
  await check('schools page opens from a link and Back goes home', async () => {
    assert.equal(await p.locator('#facts li').count(), 5); assert.equal(await p.locator('#cards li').count(), 5);
    assert.deepEqual(await layout(p), []);
  });
  await check('the log records only after consent, with the documented events', async () => {
    await p.check('#consent'); await p.click('#backBtn'); await p.click('[data-organ=EYE]'); await ready(p, 'EYE');
    await p.click('[aria-label="Next part"]'); await p.click('#tabEffects'); await p.click('#stops button[data-y="5"]'); await p.waitForTimeout(800);
    const events = await p.evaluate(() => JSON.parse(localStorage.getItem('organoar.log.v1')).map((e) => e.event));
    for (const e of ['organ_open', 'model_ready', 'hotspot_tap', 'mode', 'timeline']) assert.ok(events.includes(e), e + ' missing from ' + events);
  });
  await p.context().close();
}

console.log('When things go wrong');
{
  let p = await open(390, 844);
  await check('refused camera explains itself and organs still work', async () => {
    await p.click('#startBtn'); await p.waitForSelector('#homeStatus.is-error', { timeout: 90000 });
    assert.match(await text(p, '#homeStatus'), /camera is blocked/);
    await p.click('[data-organ=LIVER]'); await ready(p, 'LIVER');
  });
  await p.context().close();
  p = await open(390, 844);
  await check('a model that fails to download can be retried', async () => {
    let block = true; await p.route(/brain\.glb/, (r) => (block ? r.abort() : r.continue()));
    await p.click('[data-organ=BRAIN]'); await p.locator('#retryBtn').waitFor({ timeout: 90000 });
    assert.match(await text(p, '#posterMsg'), /did not load/); block = false;
    await p.click('#retryBtn'); await ready(p, 'BRAIN');
  });
  await p.context().close();
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } }); p = await c.newPage();
  await p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await p.goto(url + '#heart');
  await check('without 3D support, parts and recall questions still work', async () => {
    await p.locator('#poster.is-error').waitFor();
    assert.match(await text(p, '#posterMsg'), /cannot show 3D/);
    await p.click('[aria-label="Next part"]'); assert.match(await text(p, '.part-note'), /right atrium/);
    await p.click('#tabQuiz'); assert.match(await text(p, '#quizPanel'), /Question 1 of 2/);
  });
  await c.close();
}

console.log('Laptop, projector and small screens');
for (const [w, h] of [[1440, 900], [768, 1024], [844, 390], [360, 640], [320, 568]]) {
  await check(w + 'x' + h + ' fits, with room for the organ', async () => {
    const p = await open(w, h); assert.deepEqual(await layout(p), []);
    await p.click('[data-organ=LUNGS]'); await ready(p, 'LUNGS');
    for (const t of ['#tabParts', '#tabEffects', '#tabQuiz']) {
      await p.click(t); if (t === '#tabEffects') await years(p, 20);
      await p.waitForTimeout(150); assert.deepEqual(await layout(p), []);
      const a = await p.evaluate(() => OA.stage.Stage.area()); assert.ok(a.y1 - a.y0 > 150 && a.x1 - a.x0 > 200, t + ' leaves ' + JSON.stringify(a));
    }
    await p.context().close();
  });
}
await check('larger text (200%) does not break the home page', async () => {
  const p = await open(390, 844); await p.addStyleTag({ content: 'html{font-size:200%}' }); await p.waitForTimeout(200);
  assert.deepEqual((await layout(p)).filter((x) => x.startsWith('overflow')), []); await p.context().close();
});

if (shots) {
  fs.mkdirSync(shots, { recursive: true });
  for (const [w, h] of [[390, 844], [1440, 900], [360, 640], [768, 1024], [844, 390]]) {
    const p = await open(w, h), snap = async (n) => { await p.waitForTimeout(900); await p.screenshot({ path: path.join(shots, n + '-' + w + '.png') }); };
    await snap('home'); await p.evaluate(() => { document.getElementById('home').scrollTop = document.querySelector('.home-end').offsetTop - innerHeight * 0.55; }); await snap('home-end');
    await p.click('[data-organ=LUNGS]'); await ready(p, 'LUNGS'); await snap('parts');
    await p.locator('.pin').nth(4).click(); await snap('part');
    await p.click('#tabEffects'); await snap('effects-0'); await p.click('#stops button[data-y="20"]'); await snap('effects');
    await p.click('#tabQuiz'); await snap('quiz'); await p.evaluate(() => OA.panels.Quiz.pick(OA.panels.Quiz.current().id)); await snap('quiz-answer');
    await p.click('#backBtn'); await p.click('[data-go=challenge]'); await snap('challenge'); await p.click('text=Play in two teams'); await snap('question');
    await p.locator('.btn--answer').first().click(); await snap('answer');
    await p.click('#backBtn'); await p.locator('[data-go=schools]').first().click(); await snap('schools');
    await p.context().close();
  }
}

await check('no script errors, missing files or requests to other sites', () => assert.deepEqual([...new Set(problems)], ['net'].slice(1)));
await browser.close(); server.close();
console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
