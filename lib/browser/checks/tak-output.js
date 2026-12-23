'use strict';

const { fail } = require('../../model');
const { until, goto } = require('../page-tools');

// tak console programs that take no input: they print and end on their own.
// The screen must reach output matching `expect` (which should include the
// runner's end line) without a traceback on the screen or a fatal console line.
module.exports = async function takOutput(page, game, ctx) {
  await goto(page, game.url);
  const screen = page.locator('.tak-console-screen');
  await screen.waitFor({ timeout: 30000 }).catch(() => fail('no .tak-console-screen (tak console never started)'));
  const re = new RegExp(game.expect);
  await until(async () => {
    ctx.assertNoFatal();
    const now = await screen.innerText();
    if (/Traceback \(most recent call last\)/.test(now)) fail(`the program crashed: ${now.slice(now.indexOf('Traceback'), now.indexOf('Traceback') + 200)}`);
    return re.test(now);
  }, game.timeoutMs - 10000, `screen never showed output matching /${game.expect}/`, 1000);
  ctx.assertNoFatal();
};
