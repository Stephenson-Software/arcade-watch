// One run of the watch: which checks, in what order, tried how often, and what
// is made of their outcomes. Everything outside is reached through a port.
'use strict';

const { gameList, selectGames } = require('./games');
const { summarize, nextState, stepSummary, alertText } = require('./report');

const TRIES = 2;
const seconds = (ms, digits) => (ms / 1000).toFixed(digits);

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

class Watch {
  // `log` takes one line of the run's progress.
  constructor({ registry, pages, urls, alerts, history, reports, clock }, { config, concurrency, strataConcurrency, runUrl, log }) {
    Object.assign(this, { registry, pages, urls, alerts, history, reports, clock });
    Object.assign(this, { config, concurrency, strataConcurrency, runUrl, log });
  }

  // `only`: slugs, or null for a full run. Returns whether everything passed.
  async run({ only, profiles }) {
    const started = this.clock.now();
    const { games, expectedTiles, promoted, stale } = gameList(await this.registry.games(), this.config);
    if (promoted.length) this.log(`note: link-outs now in the registry (move them under games): ${promoted.join(', ')}`);
    if (stale.length) this.log(`note: in games.json but not in the registry: ${stale.join(', ')}`);
    const selected = selectGames(games, only);

    await this.pages.open();
    const results = only ? [] : await this.checkSites(selected, expectedTiles);
    results.push(...await this.checkGames(selected, profiles));
    await this.reports.contactSheet(results).catch((e) => this.log(`no contact sheet: ${String(e.message || e).split('\n')[0]}`));
    await this.pages.close();

    const ended = this.clock.now();
    return this.report(results, { ms: ended - started, when: new Date(ended).toISOString() });
  }

  // The arcade around the games: its API, its front page, the portal, aliases.
  async checkSites(games, expectedTiles) {
    const { health, registry, portal } = this.config;
    const results = [];
    results.push(await this.checkUrl('api-healthz', 'api.play healthz', health));
    // One game list: the arcade's front page sends visitors to the portal's.
    results.push(await this.checkUrl('front-redirect', 'play. front page', new URL('/', registry).href, portal.url));
    results.push(await this.checkPage({
      slug: 'portal', title: 'danielstephenson.dev/play', url: portal.url, type: 'portal', timeoutMs: 60000,
      tileSelector: portal.tileSelector, expectedTiles,
    }, 'desktop'));
    for (const g of games) for (const a of g.aliases) results.push(await this.checkUrl(`alias:${a}`, `${g.title} alias ${a}`, `https://${a}/`));
    return results;
  }

  async checkGames(games, profiles) {
    const jobs = [];
    for (const g of games) for (const p of profiles) jobs.push([g, p]);
    // Heaviest first so the slow ones do not trail at the end.
    jobs.sort((a, b) => b[0].timeoutMs - a[0].timeoutMs);
    // Strata pages pull several MB of wasm each and the gateway compresses it on
    // the fly; loading many at once once ran Traefik out of memory. They get a
    // lane of their own, strataConcurrency wide, beside the other checks.
    const strata = jobs.filter(([g]) => g.type === 'strata');
    const others = jobs.filter(([g]) => g.type !== 'strata');
    const check = ([g, p]) => this.checkPage(g, p);
    const lanes = await Promise.all([pool(others, this.concurrency, check), pool(strata, this.strataConcurrency, check)]);
    return lanes.flat();
  }

  async checkPage(game, profile) {
    const id = `${game.slug}@${profile}`;
    const tries = [];
    let r, screenshot;
    while (tries.length < TRIES) {
      r = await this.pages.check(game, profile);
      screenshot = this.reports.screenshot(`${game.slug}-${profile}`, r.picture);
      tries.push(r.ok ? 'pass' : r.error);
      if (r.ok) break;
      this.log(`  retry ${id}: ${r.error}`);
    }
    const res = {
      id, slug: game.slug, title: game.title, profile, type: game.type, url: game.url,
      ok: r.ok, error: r.ok ? undefined : r.error, retried: tries.length > 1, tries,
      ms: r.ms, notes: r.notes, warnings: r.warnings, errors: r.errors.slice(0, 5),
      screenshot,
      unconfigured: !!game.unconfigured,
    };
    this.log(`${res.ok ? 'PASS' : 'FAIL'} ${id} (${seconds(r.ms, 1)}s)${res.retried ? ' [retried]' : ''}${res.ok ? '' : ' - ' + res.error}`);
    for (const w of res.warnings) this.log(`  layout ${id}: ${w}`);
    return res;
  }

  // Cheap HTTP checks: the API health endpoint and every alias host.
  // `lands`, when given, is the address the redirects must end at.
  async checkUrl(id, title, url, lands) {
    const about = { id, slug: id, title, profile: 'http', type: 'http', url };
    let error;
    for (let n = 1; n <= TRIES; n++) {
      const r = await this.urls.check(url, lands);
      if (r.ok) { this.log(`PASS ${id}`); return { ...about, ok: true, retried: n > 1 }; }
      error = r.error;
      await this.clock.sleep(3000);
    }
    this.log(`FAIL ${id} - ${error}`);
    return { ...about, ok: false, error: `${url}: ${error}`, retried: true };
  }

  async report(results, meta) {
    const prev = this.history.previous();
    const s = summarize(results, prev);
    this.history.save(nextState(results, prev, meta.when));
    this.reports.write({ ...meta, results }, stepSummary(results, s, meta));
    if (s.newly.length || s.still.length || s.recovered.length) {
      await this.alerts.send(alertText(s, this.runUrl), s.failing.map((r) => r.screenshot).filter(Boolean));
    }
    this.log(`\n${results.length - s.failing.length}/${results.length} checks passed in ${seconds(meta.ms, 0)}s`);
    return !s.failing.length;
  }
}

module.exports = { Watch };
