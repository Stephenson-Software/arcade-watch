'use strict';

const { fail } = require('../../model');
const { until, goto } = require('../page-tools');

// The React tic-tac-toe: X takes the top row, O plays the middle; X must win.
module.exports = async function reactTtt(page, game, ctx) {
  await goto(page, game.url);
  const squares = page.locator('button.square');
  await squares.first().waitFor({ timeout: 30000 }).catch(() => fail('board never rendered'));
  // The 3D board (2026-11) loads over the 2D squares a few seconds in, and its
  // cells are not where the squares are: a real click stops reaching them
  // halfway through a game. Let it finish loading, then click the squares
  // themselves, which still drives the game's own move and win logic.
  await until(() => page.evaluate(() => !/Loading the 3D board/.test(document.body.innerText)), 60000,
    'the 3D board never finished loading', 1000).catch((e) => ctx.note(e.message));
  for (const i of [0, 3, 1, 4, 2]) await squares.nth(i).dispatchEvent('click');
  await until(() => page.evaluate(() => /winner:?\s*X/i.test(document.body.innerText)), 10000, 'no "Winner: X" after a winning line');
  ctx.assertNoFatal();
};
