'use strict';

const { fail } = require('../../model');
const { sleep, tap, until, waitForChange, goto } = require('../page-tools');

// pygbag (pygame-ce in the browser): past the "click/touch page" overlay the
// canvas must be sized by the game and its picture must change.
module.exports = async function pygbag(page, game, ctx) {
  await goto(page, game.url);
  await until(() => page.evaluate(() => /Ready to start|click\/touch/i.test(document.body.innerText)
    || (document.querySelector('#canvas')?.width || 0) > 1), game.timeoutMs / 2, 'start overlay never appeared');
  const box = page.locator('body');
  await tap(ctx, box);
  const canvas = page.locator('#canvas');
  await until(() => page.evaluate(() => (document.querySelector('#canvas')?.width || 0) > 1), 60000,
    'the game never set up its canvas after the start tap');
  await sleep(3000);
  ctx.assertNoFatal();
  const changed = await waitForChange(page, canvas, {
    tries: 8,
    shotMs: game.shotTimeoutMs,
    cdp: game.cdpShot === true,
    between: async (i) => {
      const b = await canvas.boundingBox();
      if (b) {
        // Menus put their Start button near, not at, the middle; on a phone the
        // canvas is scaled, so walk a few points around the centre.
        const [fx, fy] = [[0.5, 0.5], [0.5, 0.55], [0.5, 0.45], [0.5, 0.62], [0.5, 0.38], [0.33, 0.5], [0.66, 0.5], [0.5, 0.7]][i % 8];
        const x = b.x + b.width * fx, y = b.y + b.height * fy;
        if (ctx.touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
      }
      await page.keyboard.press(['Space', 'Enter', 'ArrowDown', 'ArrowRight', 'w', 'Escape'][i % 6]).catch(() => {});
    },
  });
  if (!changed) fail('canvas did not change after clicks/keys (frozen or blank)');
  ctx.assertNoFatal();
};
