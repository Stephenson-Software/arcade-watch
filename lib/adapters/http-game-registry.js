// The arcade's own list (/api/games).
'use strict';

const GameRegistry = require('../ports/game-registry');

const UA = 'arcade-watch (+https://github.com/Stephenson-Software/arcade-watch)';

class HttpGameRegistry extends GameRegistry {
  constructor(url, { clock, log, tries = 4, waitMs = 15000 }) {
    super();
    Object.assign(this, { url, clock, log, tries, waitMs });
  }

  async games() { return (await this.fetch()).games; }

  // One connect timeout must not end the night (2026-12-18). A registry that
  // stays unreachable still throws.
  async fetch() {
    for (let n = 1; ; n++) {
      try {
        const r = await fetch(this.url, { headers: { 'user-agent': UA } });
        if (!r.ok) throw new Error(`HTTP ${r.status} from ${this.url}`);
        return await r.json();
      } catch (e) {
        if (n >= this.tries) throw e;
        this.log(`  retry registry: ${String((e.cause && e.cause.message) || e.message || e)}`);
        await this.clock.sleep(this.waitMs);
      }
    }
  }
}

module.exports = HttpGameRegistry;
