#!/usr/bin/env node
// A whole run of the watch with every port replaced: no browser, network, files
// or waiting. Usage: node scripts/test-core.js
'use strict';

const assert = require('assert');
const { Watch } = require('../lib/core/watch');

const config = {
  registry: 'https://play.x.dev/api/games', health: 'https://api.x.dev/healthz',
  portal: { url: 'https://x.dev/play', tileSelector: '.t' },
  defaults: { timeoutMs: 1000 }, games: { a: { type: 'tak' }, s: { type: 'strata', timeoutMs: 9000 } }, linkouts: {},
};
const GAMES = [{ slug: 'a', title: 'A', url: 'https://a.dev/', aliases: ['old.a.dev'] }, { slug: 's', title: 'S', url: 'https://s.dev/' }];
const PASS = { ok: true, ms: 10, notes: [], warnings: [], errors: [], picture: Buffer.from('png') };
const FAIL = { ...PASS, ok: false, error: 'frozen', picture: undefined };

// `pages` and `urls`: outcomes by id, each a list used up in order; the last repeats.
function setUp({ pages = {}, urls = {}, previous = {}, brokenSheet = false, options = {} } = {}) {
  const seen = { calls: [], alerts: [], log: [], slept: [], kept: [], running: {}, most: {} };
  const next = (outcomes, fallback) => (!outcomes ? fallback : outcomes.length > 1 ? outcomes.shift() : outcomes[0]);
  let now = Date.parse('2026-12-22T00:00:00Z');
  const ports = {
    registry: { games: async () => GAMES },
    pages: {
      open: async () => { seen.calls.push('open'); },
      close: async () => { seen.calls.push('close'); },
      check: async (game, profile) => {
        const id = `${game.slug}@${profile}`;
        seen.calls.push(id);
        seen.running[game.type] = (seen.running[game.type] || 0) + 1;
        seen.most[game.type] = Math.max(seen.most[game.type] || 0, seen.running[game.type]);
        await new Promise(setImmediate);
        seen.running[game.type]--;
        if (game.type === 'portal') seen.portal = game;
        return next(pages[id], PASS);
      },
    },
    urls: { check: async (url, lands) => { seen.calls.push(url); seen.lands = seen.lands || lands; return next(urls[url], { ok: true }); } },
    alerts: { send: async (text, screenshots) => { seen.alerts.push({ text, screenshots }); return true; } },
    history: { previous: () => previous, save: (state) => { seen.state = state; } },
    reports: {
      screenshot: (name, picture) => { if (picture) seen.kept.push(name); return `${name}.png`; },
      contactSheet: async () => { seen.calls.push('sheet'); if (brokenSheet) throw new Error('no room\nmore'); },
      write: (results, summary) => { seen.results = results; seen.summary = summary; },
    },
    clock: { now: () => (now += 500), sleep: async (ms) => { seen.slept.push(ms); } },
  };
  const watch = new Watch(ports, { config, concurrency: 4, strataConcurrency: 1, runUrl: 'https://run', log: (l) => seen.log.push(l), ...options });
  return { seen, run: (args) => watch.run({ only: null, profiles: ['desktop', 'iphone'], ...args }) };
}

const tests = {
  async 'a healthy full run checks everything once and tells nobody'() {
    const { seen, run } = setUp();
    assert.strictEqual(await run(), true);
    assert.deepStrictEqual(seen.calls.slice(0, 5), ['open', config.health, 'https://play.x.dev/', 'portal@desktop', 'https://old.a.dev/']);
    assert.deepStrictEqual(seen.calls.slice(5, 9).sort(), ['a@desktop', 'a@iphone', 's@desktop', 's@iphone']);
    assert.deepStrictEqual(seen.calls.slice(9), ['sheet', 'close']);
    assert.strictEqual(seen.lands, config.portal.url);
    assert.strictEqual(seen.portal.expectedTiles, 2);
    assert.deepStrictEqual(seen.alerts, []);
    assert.strictEqual(seen.results.results.length, 8);
    assert.strictEqual(seen.results.ms, 500);
    assert.strictEqual(seen.log.at(-1), '\n8/8 checks passed in 1s');
  },
  async 'strata checks keep to their own lane'() {
    const { seen, run } = setUp();
    await run();
    assert.strictEqual(seen.most.strata, 1);
    assert.strictEqual(seen.most.tak, 2);
  },
  async 'a partial run leaves the sites alone and carries old checks forward'() {
    const { seen, run } = setUp({ previous: { 's@desktop': { ok: false, error: 'x', since: 'then' } } });
    await run({ only: ['a'], profiles: ['iphone'] });
    assert.deepStrictEqual(seen.calls, ['open', 'a@iphone', 'sheet', 'close']);
    assert.deepStrictEqual(Object.keys(seen.state.checks), ['s@desktop', 'a@iphone']);
    assert.deepStrictEqual(seen.alerts, []);
  },
  async 'an unknown slug is refused before a browser opens'() {
    const { seen, run } = setUp();
    await assert.rejects(run({ only: ['b'] }), /no game with slug "b"/);
    assert.deepStrictEqual(seen.calls, []);
  },
  async 'a page that fails once is tried again and passes'() {
    const { seen, run } = setUp({ pages: { 'a@desktop': [FAIL, PASS] } });
    assert.strictEqual(await run({ only: ['a'], profiles: ['desktop'] }), true);
    assert.deepStrictEqual(seen.results.results[0].tries, ['frozen', 'pass']);
    assert.strictEqual(seen.results.results[0].retried, true);
    assert.deepStrictEqual(seen.kept, ['a-desktop']);
  },
  async 'a page that fails twice fails the run and is told, with its picture'() {
    const { seen, run } = setUp({ pages: { 'a@desktop': [FAIL] } });
    assert.strictEqual(await run({ only: ['a'], profiles: ['desktop'] }), false);
    assert.deepStrictEqual(seen.calls.filter((c) => c === 'a@desktop').length, 2);
    assert.match(seen.alerts[0].text, /NEW FAIL A \(desktop\): frozen/);
    assert.match(seen.alerts[0].text, /https:\/\/run/);
    assert.deepStrictEqual(seen.alerts[0].screenshots, ['a-desktop.png']);
  },
  async 'a recovery is told'() {
    const { seen, run } = setUp({ previous: { 'a@desktop': { ok: false } } });
    await run({ only: ['a'], profiles: ['desktop'] });
    assert.match(seen.alerts[0].text, /recovered A \(desktop\)/);
  },
  async 'an address gets a second try after a wait'() {
    const once = setUp({ urls: { [config.health]: [{ ok: false, error: 'HTTP 502' }, { ok: true }] } });
    assert.strictEqual(await once.run(), true);
    assert.deepStrictEqual(once.seen.slept, [3000]);
    assert.strictEqual(once.seen.results.results[0].retried, true);
    const twice = setUp({ urls: { [config.health]: [{ ok: false, error: 'HTTP 502' }] } });
    assert.strictEqual(await twice.run(), false);
    assert.strictEqual(twice.seen.results.results[0].error, `${config.health}: HTTP 502`);
    assert.deepStrictEqual(twice.seen.alerts[0].screenshots, []);
  },
  async 'a missing contact sheet does not fail the run'() {
    const { seen, run } = setUp({ brokenSheet: true });
    assert.strictEqual(await run(), true);
    assert.ok(seen.log.includes('no contact sheet: no room'));
    assert.strictEqual(seen.calls.at(-1), 'close');
  },
};

(async () => {
  let failed = 0;
  for (const [name, test] of Object.entries(tests)) {
    try { await test(); } catch (e) { failed++; console.error(`FAIL ${name}: ${e.message}`); }
  }
  console.log(`core tests: ${Object.keys(tests).length - failed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
})();
