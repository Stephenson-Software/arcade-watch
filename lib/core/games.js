// Which games and profiles a run checks.
'use strict';

const { UsageError } = require('../model');

// The games a run checks. Every --only slug must name a game: a typo would
// otherwise check nothing (or only the other half of the list) and pass.
function selectGames(games, only) {
  if (!only) return games;
  if (!only.length) throw new UsageError('--only was given no slugs');
  const unknown = only.filter((s) => !games.some((g) => g.slug === s));
  if (unknown.length) {
    throw new UsageError(`--only: no game with slug ${unknown.map((s) => `"${s}"`).join(', ')} (known: ${games.map((g) => g.slug).sort().join(', ')})`);
  }
  return games.filter((g) => only.includes(g.slug));
}

// `known`: the names of the profiles there are.
function parseProfiles(value, known) {
  const profiles = (value || 'desktop,iphone').split(',').map((s) => s.trim()).filter(Boolean);
  const unknown = profiles.filter((p) => !known.includes(p));
  if (!profiles.length || unknown.length) throw new UsageError(`--profiles: unknown profile ${unknown.map((s) => `"${s}"`).join(', ') || '(none given)'} (known: ${known.join(', ')})`);
  return profiles;
}

// The games a full run checks, from the live registry and games.json, and the
// number of portal tiles to expect.
function gameList(registry, config) {
  // A link-out that has since joined the registry is one tile and one game:
  // its entry configures the registry game instead of adding a second one.
  const linkouts = Object.entries(config.linkouts).filter(([slug]) => !registry.some((g) => g.slug === slug));
  const promoted = Object.keys(config.linkouts).filter((s) => registry.some((g) => g.slug === s));
  const games = [];
  for (const g of registry) {
    const conf = config.games[g.slug] || config.linkouts[g.slug];
    games.push({
      slug: g.slug, title: g.title, url: g.url, aliases: g.aliases || [],
      ...config.defaults, ...(conf || { type: 'page', unconfigured: true }),
    });
  }
  for (const [slug, l] of linkouts) games.push({ slug, aliases: [], ...config.defaults, ...l });
  // Sites that belong to a game but are not on the portal (a game's community
  // site, say): checked like a link-out, never counted as a portal tile.
  for (const [slug, s] of Object.entries(config.sites || {})) games.push({ slug, aliases: [], ...config.defaults, ...s });
  for (const g of games) g.timeoutMs = g.timeoutMs || config.defaults.timeoutMs;
  // Registry games the portal deliberately does not show (yet): still checked
  // as games, but not counted as tiles. A hidden slug that left the registry
  // is reported so the list does not go stale.
  const hidden = (config.portal && config.portal.hidden) || [];
  const shown = registry.filter((g) => !hidden.includes(g.slug));
  const expectedTiles = shown.length + linkouts.length;
  const stale = Object.keys(config.games).filter((s) => !registry.some((g) => g.slug === s))
    .concat(hidden.filter((s) => !registry.some((g) => g.slug === s)).map((s) => `${s} (portal.hidden)`));
  return { games, expectedTiles, promoted, stale };
}

module.exports = { selectGames, parseProfiles, gameList };
