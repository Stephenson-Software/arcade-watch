// Does an address answer, and where does it lead?
'use strict';

/* eslint-disable no-unused-vars */
class UrlProbe {
  // One try: { ok: true }, or { ok: false, error } for any failure; never throws.
  // `lands`, when given, is the address its redirects must end at.
  async check(url, lands) { throw new Error('UrlProbe: check() is not implemented'); }
}

module.exports = UrlProbe;
