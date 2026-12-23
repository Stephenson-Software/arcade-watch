'use strict';

const { fail } = require('../../model');
const { until, goto } = require('../page-tools');

// Just the page: it loads and shows the expected text. With `click`, one tap
// on that element must then bring up `clickExpect`, which was not there before.
module.exports = async function page(page, game, ctx) {
  await goto(page, game.url);
  if (game.expect) {
    await until(() => page.evaluate((t) => document.body.innerText.includes(t), game.expect), 30000, `page never showed "${game.expect}"`);
  } else {
    await until(() => page.evaluate(() => document.body.innerText.trim().length > 0), 30000, 'page is blank');
  }
  if (game.click) {
    const shows = () => page.evaluate((t) => document.body.innerText.includes(t), game.clickExpect);
    const target = page.locator(game.click).first();
    await target.waitFor({ timeout: 30000 }).catch(() => fail(`nothing to click at ${game.click}`));
    if (await shows()) fail(`"${game.clickExpect}" was already shown before clicking ${game.click}`);
    // A real click or tap at the element's middle, not locator.click(): that
    // first waits for stable frames, which a game drawing 3D behind its menu
    // in software (CI has no GPU) can take over 30 s to give.
    await target.evaluate((e) => e.scrollIntoView({ block: 'center' }), undefined, { timeout: 60000 });
    // The element can exist while something still lies over it (a loading
    // overlay, a menu fading in), and a click then goes nowhere. Wait until
    // the element is what its own middle hits.
    await until(() => target.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }, undefined, { timeout: 5000 }), 30000, `${game.click} stayed covered by something else, so it cannot be clicked`);
    const b = await target.boundingBox();
    if (!b) fail(`nothing to click at ${game.click}`);
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    if (ctx.touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
    await until(shows, 20000, `page never showed "${game.clickExpect}" after clicking ${game.click}`);
  }
  ctx.assertNoFatal();
};
