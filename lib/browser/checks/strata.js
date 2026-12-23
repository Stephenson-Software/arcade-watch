'use strict';

const { decodePng, pixelStats } = require('../../core/picture');
const { CheckError, fail } = require('../../model');
const { until, cdpShot, readHook } = require('../page-tools');

// Strata (WebGL 2 + wasm) pages. CI draws with SwiftShader at 1-3 fps, so
// this counts frames and reads pixels instead of timing anything: the page
// must instantiate wasm, get a WebGL 2 context, keep drawing, show a canvas
// that is not one flat colour, log no Strata error and answer its test hook.
module.exports = async function strata(page, game, ctx) {
  const url = game.path ? new URL(game.path, game.url).href : game.url;
  // 'commit', not 'domcontentloaded': an Emscripten main loop can hold up
  // the load events for as long as the page runs.
  const res = await page.goto(url, { waitUntil: 'commit', timeout: 45000 });
  if (!res) fail(`no response from ${url}`);
  if (res.status() >= 400) fail(`HTTP ${res.status()} from ${url}`);
  const probe = () => page.evaluate(() => window.__arcadeWatchStrata);
  const p0 = await until(async () => {
    ctx.assertNoFatal();
    const p = await probe();
    return p && p.wasm > 0 && p.webgl2 > 0 && p.draws > 0 && p;
  }, game.timeoutMs * 0.6, 'never instantiated wasm, made a WebGL 2 context and drew', 1000)
    .catch(async (e) => {
      if (!(e instanceof CheckError) || !/^never/.test(e.message)) throw e;
      const bad = ctx.badResponses.length ? `; failed requests: ${ctx.badResponses.join(', ')}` : '';
      fail(`${e.message} in ${(game.timeoutMs * 0.6 / 1000).toFixed(0)}s (probe ${JSON.stringify(await probe().catch(() => null))}${bad})`);
    });
  if (p0.webgl2Failed) ctx.note(`a WebGL 2 context request returned null ${p0.webgl2Failed} time(s)`);
  ctx.note(`first frame after ${((Date.now() - ctx.started) / 1000).toFixed(1)}s`);
  if (game.ready) {
    await until(() => page.evaluate(game.ready), 30000, `never became ready (${game.ready})`, 1000);
  }

  // Frames advancing: rAF callbacks and WebGL 2 draw calls both keep coming.
  const minFrames = game.minFrames || 3;
  const a = await probe();
  // readHook fails while the hook does not exist yet: here that means keep polling.
  const hook0 = game.hook ? await until(() => readHook(page, game).catch(() => undefined), 30000, `hook ${game.hook} never answered with an object`, 1000) : undefined;
  // A game that idles on a title screen gets one action (start it, drop an
  // ingredient...) so its `advance` counter has a reason to move.
  if (game.act) {
    try { await page.evaluate(game.act); } catch (e) { fail(`act ${game.act} threw: ${String(e.message || e).split('\n')[0]}`); }
    ctx.note(`act: ${game.act}`);
  }
  // Real key presses through the page's own handler. What they should change
  // must not already be so, or a page that ignores input would pass.
  if (game.keys) {
    for (const [k, v] of Object.entries(game.hookExpect || {})) {
      if (JSON.stringify(hook0[k]) === JSON.stringify(v)) fail(`hook ${k} was already ${JSON.stringify(v)} before any key`);
    }
    for (const k of game.keys) await page.keyboard.press(k);
    ctx.note(`keys: ${game.keys.join(' ')}`);
    await until(async () => {
      const h = await readHook(page, game);
      return Object.entries(game.hookExpect || {}).every(([k, v]) => JSON.stringify(h[k]) === JSON.stringify(v));
    }, 30000, `${game.keys.join(' ')} did not bring the hook to ${JSON.stringify(game.hookExpect)}`, 1000);
  }
  const b = await until(async () => {
    ctx.assertNoFatal();
    const p = await probe();
    return p.raf - a.raf >= minFrames && p.draws > a.draws && p;
  }, game.framesWithinMs || 30000, `fewer than ${minFrames} frames drawn in ${(game.framesWithinMs || 30000) / 1000}s (frozen)`, 1000);
  ctx.note(`${b.raf - a.raf} frames, ${b.draws - a.draws} draws`);

  // Not blank: a CDP capture of the canvas, decoded here. A Playwright
  // screenshot waits for a stable frame, which a busy WebGL page may never give.
  const canvas = page.locator(game.canvas || 'canvas').first();
  const box = await until(() => canvas.boundingBox(), 10000, 'no visible canvas');
  if (box.width < 2 || box.height < 2) fail(`canvas is ${box.width}x${box.height}`);
  const px = pixelStats(decodePng(await cdpShot(page, { ...box, scale: Math.min(1, 320 / box.width) })));
  ctx.note(`canvas ${Math.round(box.width)}x${Math.round(box.height)}: stddev ${px.stddev.toFixed(1)}, ${px.colours} colours`);
  const minStddev = game.minStddev || 6;
  if (px.stddev < minStddev) fail(`canvas looks blank (luma stddev ${px.stddev.toFixed(1)} < ${minStddev}, ${px.colours} colours)`);

  // The test hook answers, and any counter it names has moved on.
  if (game.hook) {
    const h = await readHook(page, game);
    for (const [k, v] of Object.entries(game.hookExpect || {})) {
      if (JSON.stringify(h[k]) !== JSON.stringify(v)) fail(`hook ${k} is ${JSON.stringify(h[k])}, expected ${JSON.stringify(v)}`);
    }
    if (game.advance) {
      const before = hook0[game.advance], after = h[game.advance];
      if (!(typeof after === 'number' && after > before)) fail(`hook ${game.advance} did not advance (${before} -> ${after})`);
      ctx.note(`${game.advance} ${before} -> ${after}`);
    }
  }
  ctx.assertNoFatal();
};
