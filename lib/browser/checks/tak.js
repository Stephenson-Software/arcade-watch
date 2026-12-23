'use strict';

const { fail } = require('../../model');
const { tap, until, goto } = require('../page-tools');

// tak choice games: buttons in #app; tap the first enabled one three times
// and see the screen change each time.
module.exports = async function tak(page, game, ctx) {
  await goto(page, game.url);
  await page.waitForSelector('#app button', { timeout: game.timeoutMs - 5000 }).catch(() => fail('no #app button appeared (game never started)'));
  for (let i = 1; i <= 3; i++) {
    const btn = page.locator('#app button:enabled').first();
    await btn.waitFor({ timeout: 20000 }).catch(() => fail(`tap ${i}: no enabled button in #app`));
    const label = (await btn.innerText()).trim();
    const before = await page.$eval('#app', (e) => e.innerText);
    await tap(ctx, btn);
    await until(async () => (await page.$eval('#app', (e) => e.innerText)) !== before, 20000,
      `tap ${i} ("${label}") did not change the screen`);
    ctx.note(`tap ${i}: ${label}`);
    ctx.assertNoFatal();
  }
};
