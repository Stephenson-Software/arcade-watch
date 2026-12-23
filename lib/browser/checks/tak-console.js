'use strict';

const { fail } = require('../../model');
const { until, goto } = require('../page-tools');

// tak console games: one line into .tak-console-input, then new output.
module.exports = async function takConsole(page, game, ctx) {
  await goto(page, game.url);
  const input = page.locator('.tak-console-input:enabled');
  await input.waitFor({ timeout: game.timeoutMs - 5000 }).catch(() => fail('console input never became enabled'));
  const screen = page.locator('.tak-console-screen');
  const before = await screen.innerText();
  await input.fill(game.line);
  await input.press('Enter');
  await until(async () => {
    const now = await screen.innerText();
    const added = now.startsWith(before) ? now.slice(before.length) : now;
    return added.split(game.line).join('').replace(/[>\s]/g, '').length >= 3;
  }, 20000, `no output after entering "${game.line}"`);
  ctx.assertNoFatal();
};
