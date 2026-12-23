// What a run says: what changed since the last one, the table, the alert.
'use strict';

function summarize(results, prev) {
  const failing = results.filter((r) => !r.ok);
  const newly = failing.filter((r) => !prev[r.id] || prev[r.id].ok);
  const still = failing.filter((r) => prev[r.id] && !prev[r.id].ok);
  const recovered = results.filter((r) => r.ok && prev[r.id] && !prev[r.id].ok);
  return { failing, newly, still, recovered };
}

// The checks recorded in state.json. Checks that did not run this time (e.g. a
// --only run) are carried forward, so a partial run does not fake a recovery.
// A failure keeps the time it started for as long as it keeps failing.
function nextState(results, prev, when) {
  const checks = { ...prev };
  for (const r of results) checks[r.id] = { ok: r.ok, error: r.error, since: r.ok ? undefined : (prev[r.id] && !prev[r.id].ok ? prev[r.id].since : when) };
  return { when, checks };
}

function stepSummary(results, s, meta) {
  const byGame = new Map();
  for (const r of results) {
    if (!byGame.has(r.slug)) byGame.set(r.slug, { title: r.title, type: r.type, url: r.url, cells: {} });
    byGame.get(r.slug).cells[r.profile] = r;
  }
  const cell = (r) => !r ? '-' : (r.ok ? (r.retried ? 'PASS (retry)' : 'PASS') : `**FAIL**: ${r.error.replace(/\|/g, '\\|')}`);
  const lines = [
    `## arcade-watch: ${s.failing.length ? `${s.failing.length} failing` : 'all games healthy'}`,
    '',
    `${results.length} checks in ${(meta.ms / 1000).toFixed(0)}s, ${meta.when}.`,
    '',
    '| Game | Type | Desktop | iPhone 13 |',
    '|---|---|---|---|',
  ];
  for (const [slug, g] of byGame) {
    const one = g.cells.http || g.cells.desktop;
    if (g.type === 'http' || g.type === 'portal') lines.push(`| [${g.title}](${g.url}) | ${g.type} | ${cell(one)} | |`);
    else lines.push(`| [${g.title}](${g.url}) | ${g.type} | ${cell(g.cells.desktop)} | ${cell(g.cells.iphone)} |`);
  }
  if (s.recovered.length) lines.push('', `Recovered: ${s.recovered.map((r) => r.id).join(', ')}`);
  const unconf = [...new Set(results.filter((r) => r.unconfigured).map((r) => r.slug))];
  if (unconf.length) lines.push('', `Not in games.json (only a page-load check ran; add them): ${unconf.join(', ')}`);
  const noisy = results.filter((r) => r.ok && r.errors && r.errors.length);
  if (noisy.length) {
    lines.push('', '<details><summary>Console errors on passing checks (not fatal)</summary>', '');
    for (const r of noisy) lines.push(`- ${r.id}: ${r.errors.map((e) => '`' + e.text.replace(/`/g, "'").slice(0, 120) + '`').join(', ')}`);
    lines.push('', '</details>');
  }
  const layout = results.filter((r) => r.warnings && r.warnings.length);
  if (layout.length) {
    lines.push('', 'Layout, for a look (not failures):', '');
    for (const r of layout) lines.push(`- ${r.id}: ${r.warnings.join('; ')}`);
  }
  lines.push('', 'Screenshots: the `screenshots` artifact of this run; `_all-phones.jpg` has every phone on one picture.');
  return lines.join('\n') + '\n';
}

// `runUrl`: a link to the run, or empty.
function alertText(s, runUrl) {
  const L = [];
  const link = runUrl ? ` - run + screenshots: ${runUrl}` : '';
  if (s.failing.length) L.push(`**arcade-watch: ${s.failing.length} check(s) failing**${link}`);
  else L.push(`**arcade-watch: all games healthy again**${link}`);
  for (const r of s.newly) L.push(`- NEW FAIL ${r.title} (${r.profile}): ${r.error}`);
  for (const r of s.still) L.push(`- still failing ${r.title} (${r.profile}): ${r.error}`);
  for (const r of s.recovered) L.push(`- recovered ${r.title} (${r.profile})`);
  return L.join('\n');
}

module.exports = { summarize, nextState, stepSummary, alertText };
