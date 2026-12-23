# arcade-watch

A daily health check for every game on [danielstephenson.dev/play](https://danielstephenson.dev/play).

Every day at 04:00 UTC, a GitHub Actions workflow opens each game in headless Chromium, twice: once as a desktop browser and once with Playwright's **iPhone 13** profile. The iPhone profile sends a Mobile Safari user agent and uses touch, so games that sniff the UA (Pyodide does) take their iOS code path. Every browser context appends ` arcade-watch-monitor (+https://github.com/Stephenson-Software/arcade-watch)` to the device's user agent, leaving the device's own tokens intact, so the arcade does not count these loads as plays. The workflow checks that each game actually **starts** and **responds to input**. Loading the page is not enough to pass. When a check fails, or recovers after failing, it posts to Discord.

![Eight game screenshots in a grid, each captioned with the game's title, its check type and a green PASS with the time the check took: Tidewater (tak), Guess My Word (tak-console), SimpleFight (tak-output), Tic Tac Toe Java (cheerpj), Frog Hopper (emscripten), and three Strata pages: Orrery, Second Helping and steading](docs/screenshots/checks-desktop.jpg)

*The last screenshot of eight desktop checks from the scheduled run of 2026-11-14 (91/91 checks passed), taken from that run's `screenshots` artifact.*

## Screenshots

Every image below comes from one real scheduled run of `watch.yml` on `main` (2026-11-14). Nothing was mocked up.

![Six phone-shaped screenshots from the iPhone 13 profile, each with a green PASS: Night Ferry, Kreatures, Frog Hopper with its on-screen arrow pad, Tic Tac Toe (SDL), Pumpkin and the steading replay player](docs/screenshots/checks-iphone.jpg)

*The same run on the iPhone 13 profile: Mobile Safari user agent, touch input and a 390 px wide viewport. Games that sniff the user agent take their phone code path here.*

<img src="docs/screenshots/run-log.png" width="560" alt="Terminal output of node watch.js: green PASS lines for the API health check, the portal tile count, three alias hosts and per-game checks such as apex@desktop and interakt@iphone with their times, a marked gap of 68 lines, then the closing line 91/91 checks passed in 509s">

*The watcher's own log lines from that run (the Actions timestamp prefix removed; 68 lines in the middle elided).*

<img src="docs/screenshots/job-summary.png" width="560" alt="The run's job summary titled arcade-watch: all games healthy, with a table of every game, its check type and PASS in the Desktop and iPhone 13 columns">

*The job summary table that a run writes to `$GITHUB_STEP_SUMMARY` and `out/summary.md`, rebuilt from that run's `results.json` with the same `stepSummary()` function.*

When checks fail, one Discord message lists them. This is the text `alertText()` builds from the scheduled run of 2026-11-21 compared with the state left by the run before it (screenshots of up to 4 failing checks are attached to the post):

```text
**arcade-watch: 12 check(s) failing** - run + screenshots: https://github.com/Stephenson-Software/arcade-watch/actions/runs/44901419706
- NEW FAIL Apex (desktop): locator.screenshot: Timeout 11995.303999999996ms exceeded.
- NEW FAIL Apex (iphone): locator.screenshot: Timeout 14882.197ms exceeded.
- NEW FAIL Ophidian (iphone): locator.screenshot: Timeout 14677.942000000003ms exceeded.
- NEW FAIL Tic-Tak-Toe (desktop): locator.screenshot: Timeout 12136.851000000024ms exceeded.
- NEW FAIL Tic-Tak-Toe (iphone): locator.screenshot: Timeout 10415.274000000005ms exceeded.
- NEW FAIL Tic Tac Toe (SDL) (desktop): locator.screenshot: Timeout 4796.572000000015ms exceeded.
- NEW FAIL Tic Tac Toe (SDL) (iphone): locator.screenshot: Timeout 5144.550999999978ms exceeded.
- NEW FAIL Tic Tac Toe (desktop): locator.click: Timeout 30000ms exceeded.
- NEW FAIL Tic Tac Toe (iphone): locator.tap: Timeout 30000ms exceeded.
- still failing danielstephenson.dev/play (desktop): 45 tiles shown, expected 47 (registry games + link-outs)
- still failing Primordial Rise (demo) (desktop): hook signIn is false, expected true
- still failing Primordial Rise (demo) (iphone): hook signIn is false, expected true
```

**Regenerating screenshots:** `node docs/screenshots/render.js <run-id>` downloads a run's `screenshots` artifact and log with `gh` and rewrites the four images above (pick a green scheduled run on `main`; artifacts are kept 14 days).

## What is checked

The game list is read live from the arcade registry, <https://play.danielstephenson.dev/api/games>. The portal's link-out games (currently Barony) are added from `games.json`. If a link-out's slug also appears in the registry, it is counted once: its `linkouts` entry (including its `url`) configures that registry game, and the log notes that the entry should move under `games`. Each game has a check type:

| Type | Games | Passes when |
|---|---|---|
| `tak` | FishE, Tidewater, Overwinter, Night Ferry | `#app button` appears; the first enabled button is tapped 3 times and the screen changes each time; no `SuspendError`/`fatal`/`Traceback`/`PythonError` in the console |
| `tak-console` | Guess My Word, Kreatures, Cave, Simple Dice Throw | `.tak-console-input` becomes enabled; after one line (`line`) is submitted, new output appears |
| `tak-output` | SimpleFight, Slow Printer, Mimicking Animation (console programs that take no input) | `.tak-console-screen` shows output matching `expect` (each game's `expect` includes the runner's "The game has ended" line); no Python traceback on the screen and no fatal console line |
| `pygbag` | Rock Paper Scissors, Ophidian, Apex, Tic Tac Toe (pygame) | after a tap on the "Ready to start" overlay, the game sizes its canvas; the canvas picture changes after clicks/keys (screenshot hashes differ; with `cdpShot`, captured through CDP) |
| `emscripten` / `canvas` | Frog Hopper, Tic Tac Toe (SDL), SDL Sketches (bouncing rectangle), Roam | a sized canvas is visible; its picture changes over time or after input (`keys`, `clickCanvas`); optional `readySelector`/`errorSelector` |
| `cheerpj` | Tic Tac Toe (Java), Interakt | Java enables the input (`input`); one command (`line`) produces output matching `expect` |
| `react-ttt` | Tic Tac Toe (Web) | clicking squares 0,3,1,4,2 shows "Winner: X" |
| `strata` | asn1-viz, Atman, Beyond Nations, env-lib-cpp, Familiar, Kindling, Microbiome, Orrery, Replay Player, Steading, Viron (Strata), Primordial Rise, Sisyphus, Old Town Walk, Museum, Second Helping, Forward Two, P32 Visualizer, and the Halloween games (Belfry Bats, Cauldron, Ghost Lights, Haunted Hayride, Pumpkin) | the page instantiates wasm, gets a WebGL 2 context and draws; at least `minFrames` (3) animation frames with WebGL 2 draw calls arrive within `framesWithinMs` (30 s); a CDP capture of the canvas is not one flat colour (luma standard deviation at least `minStddev`, default 6); no Strata error on the console at any level (`strata error:`, `STRATA_ERROR_*`, a failed `strata_*` call); the game's test hook (`hook`) answers with an object, matches `hookExpect` and its `advance` counter moves on (after `act`, if the game idles on a title screen until started); with `keys`, those key presses must bring the hook to `hookExpect` from something else (P32: F5 pauses the machine) |
| `page` | Barony (needs an account), the Primordial Rise community site, Casework, Tugline | the page loads with HTTP < 400 and shows `expect` (without `expect`, any text); with `click`, one click or tap there must bring up `clickExpect` (the element must be the thing under its own middle first: an overlay that never clears fails the check) |

Forward Two is checked on its smallest world (`?world=tiny&detail=0&quality=0`, with `nosave=1` and `server=off`): under software rendering the world a visitor gets can keep the page busy past the time budget. A pass shows that the engine, the world build and the game loop start; it does not cover the larger worlds, touch input or multiplayer.

Primordial Rise is online-only, so its check stops at the sign-in screen. It passes when the screen shows and the game has reached its server: the `ready` expression waits for the client's own server check to finish, and the hook reports `serverUp: false` when that check failed.

`games.json` may also list **sites**: pages that belong to a game but are not portal tiles, such as the Primordial Rise community site. A site needs a `title` and `url` like a link-out and is checked the same way, but it is never counted as a portal tile. The community site's check loads its board (`/creatures`) and expects "Sort by", which the site shows only when it could read the board from the game's server.

These checks run on every run as well:

- **Portal**: <https://danielstephenson.dev/play> shows exactly as many tiles (`#games [data-testid=catalogue-tile]`) as there are registry games plus the link-outs that are not in the registry.
- **API**: <https://api.play.danielstephenson.dev/healthz> returns 200.
- **Aliases**: every `aliases` host in the registry (e.g. `fishe.danielstephenson.dev`) returns 200.

Across all games:

- **Console errors.** A console message or page error that matches `defaults.fatal` fails the check. Messages that match `defaults.ignore` are dropped; these are the known-benign pygbag `BrowserFS not found`, `blanker` and `MEDIA USER ACTION REQUIRED` lines, WebGL driver notes, and iframe permission-policy notes (`Unrecognized feature`, `allowfullscreen`). A game's own `ignore` list is added to `defaults.ignore`; a game's own `fatal` list replaces `defaults.fatal`. Other console errors on a passing check are listed in the run summary but do not fail it.
- **Layout.** Until the first press, a probe in the page looks for the arcade's own link (`data-arcade-back`) lying over a control or over large words such as the game's name, and, on the phone, for a page wider than the screen. What it finds is listed in the run summary under "Layout"; it never fails a check. Words a game draws on its canvas cannot be read. `_all-phones.jpg` in the `screenshots` artifact has every game's phone screenshot on one picture.
- **One retry.** A check that fails is retried once in a fresh browser context. If it passes on the retry, the summary marks it `PASS (retry)`, which points to flakiness.
- **Time budget.** Each attempt has a budget (`timeoutMs`; 90 s by default, 150 s for pygbag, CheerpJ and Roam, 120 s for Strata pages, 180 s for Atman and Microbiome). Strata pages are checked one at a time (`STRATA_CONCURRENCY`), in a lane of their own beside the other checks, which run 4 at a time (`CONCURRENCY`). The workflow is capped at 30 minutes. A full run took about 2.5 minutes before the Strata checks. With 11 Strata pages the scheduled run took about 5 minutes (2026-11-07); a local full run with all 20 (2026-11-08) took 6 minutes, nearly all of it the Strata lane, so expect roughly 8 to 12 minutes in CI.
- **Unknown games.** A registry game that is not in `games.json` still gets a `page` load check. The summary lists it under "Not in games.json", so it gets noticed and given a real check.

## Alerting

There is no database. State is carried from run to run as a workflow artifact:

```mermaid
flowchart LR
  prev[("state artifact<br/>from the last full run on main")] -->|gh run download| watch
  reg["play.danielstephenson.dev/api/games<br/>+ games.json"] --> watch["node watch.js<br/>desktop + iPhone 13 checks"]
  watch --> out["out/results.json<br/>out/screenshots/<br/>out/summary.md"]
  watch --> state["out/state.json"]
  state -->|full run on main only| next[("state artifact<br/>for the next run")]
  watch -->|new fail, still failing<br/>or recovered| discord["one Discord message<br/>+ up to 4 screenshots"]
  out --> art["screenshots artifact<br/>+ job summary"]
```

1. Every full run on `main` uploads `out/state.json` as the `state` artifact (kept 30 days). The file records pass/fail for each check and when each failure started.
2. The next run downloads the newest `state` artifact with `gh run download`, using the job's own `GITHUB_TOKEN` (`actions: read`).
3. `watch.js` compares the two runs. If anything is failing or has just recovered, it posts **one** Discord message. The message lists each `NEW FAIL`, each check `still failing`, and each check `recovered`, with the game, the profile and what failed. It links to the run and attaches up to 4 failure screenshots. A broken game is therefore reported once a day until it is fixed, and once more when it recovers.

The webhook comes from the repository secret `DISCORD_WEBHOOK_URL`. The workflow passes it only to runs on `main`, so a run started by hand on another branch never posts:

- **Secret not set:** nothing is posted and the message is printed to the log. A healthy run is still green. A run with failures is red either way, because **any failing check fails the job**. The red run is the fallback alert.
- **Watcher cannot run** (registry still unreachable after four tries, 15 s apart, or the browser fails to start): it posts "arcade-watch could not run" and exits 2.

Every run writes a table to the job summary (`$GITHUB_STEP_SUMMARY`) with each game, its type, and its desktop and iPhone results. It uploads the `screenshots` artifact: the last screenshot of every check, plus `results.json`.

## Adding a game

1. Deploy it to the arcade so it appears in `/api/games`. A link-out game goes on the portal instead.
2. Add its slug to `games` in `games.json` with a check type and any options:

   ```json
   "my-game": { "type": "tak-console", "line": "HELLO" }
   ```

   A link-out game goes under `linkouts` and needs a `title` and `url` as well. A site that is not on the portal goes under `sites`, with the same fields.
3. Run it locally against the live site:

   ```sh
   npm ci && npx playwright install chromium
   node watch.js --only my-game            # both profiles
   node watch.js --only my-game --profiles iphone
   ```

   An `--only` slug that matches no registry game (or a `--profiles` name that is not `desktop` or `iphone`) stops the run with exit code 2 and names it, without posting to Discord, so a typo cannot pass by checking nothing.

   Results, screenshots and `summary.md` are written to `./out`. `npm test` checks `games.json` against the check types in `lib/browser/checks`, and that each entry has the fields its type needs, without a browser or network. It then runs the same rules on a set of known-bad entries in `scripts/check-config.js` and fails if any is accepted. `scripts/test-layers.js` fails if the core loads anything that does I/O, and `scripts/test-core.js` plays whole runs with every port replaced. Last, `scripts/test-cli.js` runs `watch.js` against a registry served on 127.0.0.1 to prove an unknown `--only` slug exits non-zero, and checks that every browser profile's user agent is the device's own with the `arcade-watch` token appended. It also tests the game list built from the registry and `games.json` (defaults, link-outs, sites, and the portal tile count, which leaves sites out), the alert diff (new, still failing and recovered checks, and the Discord text built from them), the `state.json` written for the next run (failure start times, and checks a partial run did not cover carried forward), the results table written to `summary.md` and the job summary, and the PNG decoding and pixel statistics behind the strata blank-canvas check. It is the check that runs on every pull request.
4. If none of the check types fits, add a file to `lib/browser/checks/` and a line to its `index.js`. It exports a function that receives `(page, game, ctx)` and throws (via `fail("what went wrong")`) on failure. Use `tap(ctx, locator)` so the iPhone profile taps instead of clicking.

### Strata pages

Strata pages draw with WebGL 2. The CI runners have no GPU, so Chromium draws with SwiftShader at about 1 to 3 frames per second, and a frame can take a second or more. The `strata` check therefore never measures frame rate. It counts frames and reads pixels:

- An init script counts wasm instantiations, WebGL 2 contexts, `requestAnimationFrame` callbacks and WebGL 2 draw calls (`window.__arcadeWatchStrata`).
- The page is opened with `waitUntil: 'commit'`, because an Emscripten main loop can hold up the load events.
- The canvas is captured with CDP `Page.captureScreenshot` (scaled to 320 px wide) and decoded in Node. A Playwright screenshot waits for a stable frame, which a busy WebGL page may never give.
- If the page never draws, the failure names the last probe counts and up to 5 failed requests, so a refused connection is told apart from a broken build.

Each page's hook is the one its own smoke test uses (`window.orrery.status()`, `window.steading.status()` and so on). Beyond Nations opens with `?start-screen=world&seed=42&no-saves=1`, so the check sees the Strata world rather than the flat title screen, and saves nothing.

Not covered: gardener's `/3d` garden needs a hub sign-in, and arcade-watch has no credentials, so it is not watched here.

Options by type: `timeoutMs`, `ignore` and `fatal` (any type); `line` (tak-console, cheerpj; required); `input` and `expect` (cheerpj; required, `expect` is a regular expression) and `terminal` (cheerpj); `path`, `canvas`, `keys`, `holdMs`, `clickCanvas` (true or false), `clickPoints` (with `clickCanvas`: the `[x, y]` canvas fractions to click instead of the 3x3 grid, for a game whose buttons sit elsewhere, such as Forward One), `cdpShot` (true: capture the canvas through CDP, which does not wait for a new frame, for a game that never gives Playwright one, such as Tic Tac Toe SDL or the pygame games that draw a 3D view in software; emscripten/canvas and pygbag), `readySelector`, `errorSelector`, `settleMs` and `shotTimeoutMs` (emscripten/canvas and pygbag; how long one canvas screenshot may wait for a frame, default 15000, raise it for a game whose software-WebGL frames take seconds in CI); `expect` (page; tak-output, required, a regular expression); `click` and `clickExpect` (page, together: a selector to click or tap, and text that must appear only after it); `path`, `canvas`, `ready` (a JS expression to wait for), `hook` (a JS expression returning an object or JSON string), `hookExpect` (fields the hook must report), `advance` (a numeric hook field that must grow), `act` (a JS expression run once after the first hook read, such as `window.belfry.start()`, for a game whose counters stand still until it is started), `minFrames`, `framesWithinMs` and `minStddev` (strata).

A run can also be started by hand from the Actions tab (**Run workflow**), optionally limited to some slugs. A limited run does not record state.

## Licence

[Stephenson-NC](LICENSE).

## Portal tile count and the red issue

The portal check expects one tile per registry game plus one per link-out, minus the slugs in `portal.hidden` in `games.json`: registry games the portal does not show yet (on 2026-12-06: mycelium, which has no tile on danielstephenson.dev). Hidden games are still checked as games. A hidden slug that leaves the registry is printed as stale, so the list does not outlive its reason; take a slug out of it once the portal shows the game.

After two red nights in a row, `watch.yml` opens one issue labelled `watch-red` (or comments on the open one), listing each failing check and the date it started failing; the first green full run on main closes it. `scripts/red-issue.js` makes that decision from the previous and current `state.json`.

Scheduled runs that GitHub starts late, inside the owner's weekday quiet hours (10:00-18:00 America/Denver), end at the `quiet` job without checking anything; a run started by hand is never held.
