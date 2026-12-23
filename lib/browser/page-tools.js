// What the checks share: waiting, tapping, capturing, reading a test hook.
'use strict';

const crypto = require('crypto');
const { CheckError, fail } = require('../model');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (buf) => crypto.createHash('sha1').update(buf).digest('hex');

async function tap(ctx, locator) {
  if (ctx.touch) await locator.tap();
  else await locator.click();
}

// Waits until fn() returns truthy, polling; fails with msg on timeout.
// A thrown error means "not yet" (the page may be mid-navigation), but a
// CheckError is fn's verdict, so it ends the wait.
async function until(fn, ms, msg, every = 500) {
  const end = Date.now() + ms;
  for (;;) {
    let v;
    try { v = await fn(); } catch (e) { if (e instanceof CheckError) throw e; v = undefined; }
    if (v) return v;
    if (Date.now() > end) fail(msg);
    await sleep(every);
  }
}

// Hashes of an element (or the viewport) over time until two differ.
// shotMs: a screenshot waits for the page's next frame, and a game drawn with
// software WebGL (CI has no GPU) can take seconds per frame (microbiome, 2026-10-23).
// cdp: capture through CDP instead, which does not wait for a new frame: a game
// whose main loop blocks the compositor never gives Playwright one (Tic Tac Toe
// SDL, 2026-12-05), though its canvas is drawn and answers input.
async function waitForChange(page, target, { tries = 6, gapMs = 2000, between, shotMs = 15000, cdp = false } = {}) {
  const cdpClip = async () => {
    const b = await target.boundingBox();
    if (!b) fail('canvas has no box');
    return cdpShot(page, { x: b.x, y: b.y, width: b.width, height: b.height, scale: 1 });
  };
  // The limit's timer is cleared, or each capture would hold the process open
  // for up to shotMs after the run is done.
  const boundedCdpClip = async () => {
    let timer;
    const late = new Promise((_, rej) => { timer = setTimeout(() => rej(new CheckError(`CDP capture took over ${shotMs} ms`)), shotMs); });
    try { return await Promise.race([cdpClip(), late]); } finally { clearTimeout(timer); }
  };
  const shot = async () => hash(cdp && target ? await boundedCdpClip()
    : target ? await target.screenshot({ timeout: shotMs }) : await page.screenshot());
  const first = await shot();
  for (let i = 0; i < tries; i++) {
    if (between) await between(i);
    await sleep(gapMs);
    if ((await shot()) !== first) return true;
  }
  return false;
}

// What the layout probe saw on each page's opening screen, before any press.
const openingLayouts = new WeakMap();

async function readOpeningLayout(page) {
  // The first press takes arcade's link away, and may lead to another page.
  await page.waitForFunction(() => !window.__arcadeWatchLayout || window.__arcadeWatchLayout.link, undefined, { timeout: 4000 }).catch(() => {});
  const layout = await Promise.race([page.evaluate(() => window.__arcadeWatchLayout), sleep(5000)]).catch(() => undefined);
  if (layout) openingLayouts.set(page, layout);
}

// Undefined when nothing was seen.
function openingLayout(page) { return openingLayouts.get(page); }

async function goto(page, url) {
  const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  if (!res) fail(`no response from ${url}`);
  if (res.status() >= 400) fail(`HTTP ${res.status()} from ${url}`);
  await readOpeningLayout(page);
  return res;
}

// A screenshot straight from CDP: unlike page.screenshot it does not wait for
// a "stable" frame, which a SwiftShader-drawn page can take seconds to give.
async function cdpShot(page, clip) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { data } = await cdp.send('Page.captureScreenshot', clip ? { format: 'png', clip } : { format: 'png' });
    return Buffer.from(data, 'base64');
  } finally {
    await cdp.detach().catch(() => {});
  }
}

// A game's test hook: a JS expression that returns an object or a JSON string.
async function readHook(page, game) {
  let v;
  try { v = await page.evaluate(game.hook); } catch (e) { fail(`hook ${game.hook} threw: ${String(e.message || e).split('\n')[0]}`); }
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { fail(`hook ${game.hook} returned a string that is not JSON`); } }
  if (!v || typeof v !== 'object') fail(`hook ${game.hook} returned ${JSON.stringify(v)}`);
  return v;
}

module.exports = { sleep, tap, until, waitForChange, goto, openingLayout, cdpShot, readHook };
