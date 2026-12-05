'use strict';
// Decides what the nightly run does with the one "watch is red" issue.
//
//   node scripts/red-issue.js <prev state.json> <this state.json> <body.md>
//
// Prints one word: `red` when this run and the previous full run on main both
// had a failing check (two red nights in a row: open the issue, or comment on
// the open one), `green` when this run has no failing check (close it), or
// `none` (first red night, or no state to judge by). For `red` the issue body
// listing the failing checks is written to <body.md>.
const fs = require('fs');

function read(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

function failing(state) {
  return Object.entries((state && state.checks) || {}).filter(([, c]) => c && c.ok === false);
}

function decide(prev, cur) {
  if (!cur) return 'none';
  if (!failing(cur).length) return 'green';
  return failing(prev).length ? 'red' : 'none';
}

function body(cur, runUrl) {
  const rows = failing(cur).sort(([, a], [, b]) => String(a.since).localeCompare(String(b.since)))
    .map(([id, c]) => `| ${id} | ${(c.since || '').slice(0, 10)} | ${String(c.error || '').replace(/\|/g, '\\|').slice(0, 160)} |`);
  return [
    `The nightly arcade-watch run has been red for at least two nights in a row (${(cur.when || '').slice(0, 10)}).`,
    '',
    `Latest run: ${runUrl || '(run URL not set)'}`,
    '',
    '| Check | Failing since | Error |',
    '|---|---|---|',
    ...rows,
    '',
    'This issue is opened and updated by `.github/workflows/watch.yml` after two red nights, and closed by the first green run.',
    '',
  ].join('\n');
}

module.exports = { decide, failing, body };

if (require.main === module) {
  const [prevPath, curPath, bodyPath] = process.argv.slice(2);
  const prev = read(prevPath), cur = read(curPath);
  const action = decide(prev, cur);
  if (action === 'red' && bodyPath) fs.writeFileSync(bodyPath, body(cur, process.env.RUN_URL));
  console.log(action);
}
