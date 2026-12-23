#!/usr/bin/env node
// arcade-watch: load every game on danielstephenson.dev/play in a real browser,
// on desktop and on the iPhone 13 profile, and check that it starts and responds.
//
// Usage: node watch.js [--only slug,slug] [--profiles desktop,iphone]
// Env:   DISCORD_WEBHOOK_URL  post failures/recoveries here (optional)
//        PREV_STATE           path to the previous run's state.json (optional)
//        OUT_DIR              where results, state and screenshots go (default ./out)
//        CONCURRENCY          parallel checks (default 4)
//        STRATA_CONCURRENCY   parallel strata checks, a lane beside the others (default 1)
//        RUN_URL              link to this run, used in alerts
//        GAMES_FILE           alternative to games.json (optional)
//        GITHUB_STEP_SUMMARY  set by Actions; the results table is appended here
'use strict';

const fs = require('fs');
const path = require('path');
const { UsageError } = require('./lib/model');
const { parseProfiles } = require('./lib/core/games');
const PROFILES = require('./lib/browser/profiles');
const { service } = require('./lib/service');

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

function onlyArg() {
  if (!process.argv.includes('--only')) return null;
  const value = arg('only');
  if (value === undefined || value.startsWith('--')) throw new UsageError('--only needs a comma-separated list of slugs');
  return value.split(',').map((s) => s.trim()).filter(Boolean);
}

async function main({ watch, reports }) {
  reports.prepare();
  const only = onlyArg();
  const profiles = parseProfiles(arg('profiles'), Object.keys(PROFILES));
  process.exitCode = (await watch.run({ only, profiles })) ? 0 : 1;
}

const config = JSON.parse(fs.readFileSync(process.env.GAMES_FILE || path.join(__dirname, 'games.json'), 'utf8'));
const wired = service(process.env, config);
main(wired).catch(async (e) => {
  process.exitCode = 2;
  if (e instanceof UsageError) {
    console.error(`arcade-watch: ${e.message}`);
    return;
  }
  // The watcher itself broke (registry unreachable, browser would not start...):
  // that is worth an alert too, or a dead registry would go unnoticed.
  console.error(e);
  const runUrl = process.env.RUN_URL || '';
  await wired.alerts.send(`**arcade-watch could not run**: ${String(e && e.message || e).slice(0, 300)}${runUrl ? ` - ${runUrl}` : ''}`, []).catch(() => {});
});
