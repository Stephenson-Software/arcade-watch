'use strict';

const UrlProbe = require('../ports/url-probe');

const withoutSlash = (url) => url.replace(/\/$/, '');

class HttpUrlProbe extends UrlProbe {
  async check(url, lands) {
    try {
      const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'arcade-watch-monitor' } });
      if (!r.ok) return { ok: false, error: `HTTP ${r.status}` };
      if (lands && withoutSlash(r.url) !== withoutSlash(lands)) return { ok: false, error: `landed on ${r.url}, expected ${lands}` };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e.message || e) };
    }
  }
}

module.exports = HttpUrlProbe;
