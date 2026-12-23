// Which games are live?
'use strict';

/* eslint-disable no-unused-vars */
class GameRegistry {
  // The registry's games: [{ slug, title, url, aliases }]. Throws when it cannot be
  // read: without it nothing can be checked.
  async games() { throw new Error('GameRegistry: games() is not implemented'); }
}

module.exports = GameRegistry;
