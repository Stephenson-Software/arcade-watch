// Does a game start and respond, in a browser?
'use strict';

/* eslint-disable no-unused-vars */
class PageProbe {
  // Once, before the first check. Throws when there is no browser.
  async open() { throw new Error('PageProbe: open() is not implemented'); }

  // One try, never more: { ok, error, ms, notes, warnings, errors: [{ kind, text }],
  // picture }. A page that fails is a value (ok: false, error), never thrown.
  // `picture` is a PNG, or undefined when none could be taken. Safe to call for
  // several games at once.
  async check(game, profile) { throw new Error('PageProbe: check() is not implemented'); }

  // Once, after the last check.
  async close() { throw new Error('PageProbe: close() is not implemented'); }
}

module.exports = PageProbe;
