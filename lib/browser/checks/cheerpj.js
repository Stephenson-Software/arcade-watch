'use strict';

const { fail } = require('../../model');
const { until, goto } = require('../page-tools');

// CheerpJ (Java in the browser): wait for Java to enable the input, send one
// command, expect matching output.
module.exports = async function cheerpj(page, game, ctx) {
  await goto(page, game.url);
  const input = page.locator(`${game.input}:enabled`);
  await input.waitFor({ timeout: game.timeoutMs - 10000 }).catch(() => fail('Java never became ready (input stayed disabled)'));
  const term = page.locator(game.terminal || '#terminal');
  const before = await term.innerText();
  await input.fill(game.line);
  await input.press('Enter');
  const re = new RegExp(game.expect);
  await until(async () => {
    const now = await term.innerText();
    return re.test(now.startsWith(before) ? now.slice(before.length) : now);
  }, 30000, `no output matching /${game.expect}/ after "${game.line}"`);
  ctx.assertNoFatal();
};
