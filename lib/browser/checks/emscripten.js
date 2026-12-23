'use strict';

const { fail } = require('../../model');
const { sleep, until, waitForChange, goto } = require('../page-tools');

// Emscripten/plain canvas games: canvas present, and its picture changes over
// time or after input.
module.exports = async function emscripten(page, game, ctx) {
  const url = game.path ? new URL(game.path, game.url).href : game.url;
  await goto(page, url);
  const canvas = page.locator(game.canvas || 'canvas').first();
  await canvas.waitFor({ state: 'visible', timeout: game.timeoutMs / 2 }).catch(() => fail('no visible canvas'));
  await until(() => canvas.evaluate((c) => c.width > 1 && c.height > 1), 30000, 'canvas never got a size');
  if (game.readySelector) {
    // Fail fast if the page shows its own error while we wait for "ready".
    await until(async () => {
      if (game.errorSelector && await page.locator(game.errorSelector).count()) {
        fail(`game error: ${(await page.locator(game.errorSelector).first().innerText()).slice(0, 200)}`);
      }
      return page.locator(game.readySelector).count();
    }, game.timeoutMs - 20000, `never became ready (${game.readySelector})`);
  }
  await sleep(game.settleMs || 3000);
  ctx.assertNoFatal();
  const changed = await waitForChange(page, canvas, {
    tries: 6,
    shotMs: game.shotTimeoutMs,
    cdp: game.cdpShot === true,
    between: async (i) => {
      if (game.clickCanvas) {
        const b = await canvas.boundingBox();
        // walk the 3x3 grid's cells so a taken cell does not stall us; a game
        // whose controls sit elsewhere names its own `clickPoints` (fractions)
        const pts = game.clickPoints || [[0.5, 0.5], [0.17, 0.17], [0.83, 0.17], [0.17, 0.83], [0.83, 0.83], [0.5, 0.17]];
        const [cx, cy] = pts[i % pts.length];
        if (b) {
          const x = b.x + b.width * cx, y = b.y + b.height * cy;
          if (ctx.touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
        }
      }
      for (const k of game.keys || []) {
        // Some games read a tap (Roam's menu ignores a held key), others a
        // hold (Frog Hopper hops while an arrow is down): holdMs picks.
        if (game.holdMs) { await page.keyboard.down(k); await sleep(game.holdMs); await page.keyboard.up(k); } else await page.keyboard.press(k);
        await sleep(150);
      }
    },
  });
  if (!changed) fail('canvas did not change over time or after input (frozen or blank)');
  ctx.assertNoFatal();
};
