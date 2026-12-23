// The watch, wired to the real world. How the parts fit:
//
//   watch.js (command line) -> service.js -> core/watch.js -> ports/*  <- adapters/*
//
// core/, ports/ and model.js never import adapters/, browser/ or this file
// (scripts/test-layers.js enforces it).
//
//   Port           Adapter                                   Asks
//   GameRegistry   HttpGameRegistry                          which games are live
//   PageProbe      PlaywrightPageProbe (browser/)            does a game start and respond
//   UrlProbe       HttpUrlProbe                              does an address answer
//   AlertChannel   DiscordAlertChannel, LogAlertChannel      who is told
//   RunHistory     FileRunHistory                            what failed last time
//   ReportSink     FileReportSink                            where results go
//   Clock          SystemClock                               what time is it
'use strict';

const path = require('path');
const adapters = require('./adapters');
const { Watch } = require('./core/watch');

const log = (line) => console.log(line);

// `env`: see watch.js. `config`: games.json. `ports` replaces any of them.
function service(env, config, ports = {}) {
  const outDir = path.resolve(env.OUT_DIR || 'out');
  const clock = new adapters.SystemClock();
  const pages = new adapters.PlaywrightPageProbe(config);
  const all = {
    clock,
    pages,
    registry: new adapters.HttpGameRegistry(config.registry, { clock, log }),
    urls: new adapters.HttpUrlProbe(),
    alerts: adapters.alertChannel(env.DISCORD_WEBHOOK_URL, { outDir, log }),
    history: new adapters.FileRunHistory(env.PREV_STATE, path.join(outDir, 'state.json')),
    reports: new adapters.FileReportSink(outDir, { render: (html) => pages.render(html), stepSummary: env.GITHUB_STEP_SUMMARY }),
    ...ports,
  };
  const watch = new Watch(all, {
    config,
    concurrency: Number(env.CONCURRENCY || 4),
    strataConcurrency: Number(env.STRATA_CONCURRENCY || 1),
    runUrl: env.RUN_URL || '',
    log,
  });
  return { ...all, watch };
}

module.exports = { service };
