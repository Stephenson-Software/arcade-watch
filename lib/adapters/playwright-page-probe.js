// Headless Chromium, on a desktop and an iPhone 13 profile.
'use strict';

const { chromium } = require('playwright');
const PageProbe = require('../ports/page-probe');
const { CheckError, fail } = require('../model');
const { layoutWarnings } = require('../core/layout');
const CHECKS = require('../browser/checks');
const PROFILES = require('../browser/profiles');
const { strataProbe, layoutProbe } = require('../browser/page-scripts');
const { cdpShot, openingLayout, sleep } = require('../browser/page-tools');

function compile(list) {
  return (list || []).map((s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
}
// Strata logs through stderr, which Emscripten sends to console.warn, so these
// fail a strata check whatever the console level: Strata's own error lines,
// its error codes, and a failed strata_* call reported by the page.
const STRATA_FATAL = [/\bstrata error:/i, /\bSTRATA_ERROR_\w+/, /\bstrata_\w+\b.*\b(fail(ed|s)?|error)\b/i];

class PlaywrightPageProbe extends PageProbe {
  // `defaults`: games.json's own, for the console lines that fail a check
  // (fatal) and the ones that do not count (ignore).
  constructor({ defaults }) {
    super();
    this.fatal = defaults.fatal;
    this.ignore = compile(defaults.ignore);
  }

  async open() {
    this.browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  }

  async close() { await this.browser.close(); }

  async check(game, profile) {
    const touch = !!PROFILES[profile].hasTouch;
    const context = await this.browser.newContext({ ...PROFILES[profile], ignoreHTTPSErrors: false });
    const page = await context.newPage();
    const watched = await this.listen(page, game);
    const outcome = await this.attempt(page, game, { ...watched, touch });
    const picture = await this.picture(page, game);
    const warnings = layoutWarnings(openingLayout(page), touch);
    await context.close().catch(() => {});
    return { ...outcome, picture, warnings };
  }

  // Before the page loads: its probes, and what it logs.
  async listen(page, game) {
    const strata = game.type === 'strata';
    const fatal = compile(game.fatal || this.fatal).concat(strata ? STRATA_FATAL : []);
    const ignore = this.ignore.concat(compile(game.ignore));
    const errors = [];
    const badResponses = [];
    if (game.type !== 'portal') await page.addInitScript(layoutProbe);
    if (strata) {
      await page.addInitScript(strataProbe);
      // A stalled load is easier to read with the requests that went wrong.
      const bad = (what, url) => { if (badResponses.length < 5) badResponses.push(`${what} ${url.replace(/^https?:\/\/[^/]+/, '')}`); };
      page.on('response', (r) => { if (r.status() >= 400) bad(r.status(), r.url()); });
      page.on('requestfailed', (r) => bad((r.failure() || {}).errorText, r.url()));
    }
    const isFatal = (text) => fatal.some((r) => r.test(text));
    const record = (kind, text) => {
      if (ignore.some((r) => r.test(text))) return;
      errors.push({ kind, text: text.slice(0, 300) });
    };
    page.on('console', (m) => { if (m.type() === 'error' || isFatal(m.text())) record(`console.${m.type()}`, m.text()); });
    page.on('pageerror', (e) => record('pageerror', String(e && e.message || e)));
    return { errors, badResponses, isFatal };
  }

  async attempt(page, game, { errors, badResponses, isFatal, touch }) {
    const started = Date.now();
    const notes = [];
    const ctx = {
      touch,
      started,
      badResponses,
      note: (n) => notes.push(n),
      assertNoFatal() {
        const bad = errors.find((e) => isFatal(e.text));
        if (bad) fail(`${bad.kind}: ${bad.text}`);
      },
    };
    let timer;
    try {
      await Promise.race([
        CHECKS[game.type](page, game, ctx),
        new Promise((_, rej) => { timer = setTimeout(() => rej(new CheckError(`timed out after ${game.timeoutMs / 1000}s`)), game.timeoutMs); }),
      ]);
      return { ok: true, ms: Date.now() - started, notes, errors };
    } catch (e) {
      return { ok: false, ms: Date.now() - started, error: String(e && e.message || e).split('\n')[0].slice(0, 300), notes, errors };
    } finally {
      clearTimeout(timer);
    }
  }

  picture(page, game) {
    const shot = game.type === 'strata' ? Promise.race([cdpShot(page), sleep(15000)]) : page.screenshot({ timeout: 10000 });
    return shot.catch(() => undefined);
  }

  // HTML, drawn whole, as a JPEG.
  async render(html) {
    const page = await this.browser.newPage({ viewport: { width: 1640, height: 900 } });
    try {
      await page.setContent(html);
      return await page.screenshot({ fullPage: true, type: 'jpeg', quality: 80, timeout: 30000 });
    } finally {
      await page.close().catch(() => {});
    }
  }
}

module.exports = PlaywrightPageProbe;
