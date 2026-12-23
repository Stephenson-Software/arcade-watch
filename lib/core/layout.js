// What the layout probe found, in words.
'use strict';

function layoutWarnings(found, touch) {
  const warnings = [];
  if (found && found.covered) warnings.push(`arcade's link covers ${found.covered}`);
  if (found && touch && found.wide) warnings.push(`the page is ${found.wide} px wider than the phone`);
  return warnings;
}

module.exports = { layoutWarnings };
