// Every check type, by the name games.json uses. Each gets (page, game, ctx) and
// throws CheckError (or anything) on failure. To add one: a file here and a line below.
'use strict';

module.exports = {
  tak: require('./tak'),
  'tak-console': require('./tak-console'),
  pygbag: require('./pygbag'),
  emscripten: require('./emscripten'),
  cheerpj: require('./cheerpj'),
  'react-ttt': require('./react-ttt'),
  'tak-output': require('./tak-output'),
  strata: require('./strata'),
  page: require('./page'),
  canvas: require('./emscripten'),
  // The run's own check of the portal, not a type for games.json.
  portal: require('./portal'),
};
