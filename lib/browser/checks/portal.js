'use strict';

const { fail } = require('../../model');
const { goto, sleep } = require('../page-tools');

// The portal's list: as many tiles as there should be.
module.exports = async function portal(page, game) {
  await goto(page, game.url);
  const tiles = page.locator(game.tileSelector);
  await tiles.first().waitFor({ timeout: 30000 }).catch(() => fail('no game tiles rendered'));
  await sleep(1000);
  const n = await tiles.count();
  if (n !== game.expectedTiles) fail(`${n} tiles shown, expected ${game.expectedTiles} (registry games - portal.hidden + link-outs)`);
};
