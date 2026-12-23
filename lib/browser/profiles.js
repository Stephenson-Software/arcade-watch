// The devices every game is loaded on.
'use strict';

const { devices } = require('playwright');

// Every browser context gets the device's real UA (games sniff it: the iPhone
// profile's Mobile Safari token must stay intact) with this appended. The
// arcade's play counter treats a UA containing "arcade-watch" (or "monitor")
// as not a person, so these daily loads do not inflate the portal's play counts.
const UA_SUFFIX = ' arcade-watch-monitor (+https://github.com/Stephenson-Software/arcade-watch)';
function strip(dev) {
  const { defaultBrowserType, ...rest } = dev; // eslint-disable-line no-unused-vars
  return { ...rest, userAgent: rest.userAgent + UA_SUFFIX };
}
const PROFILES = {
  desktop: strip(devices['Desktop Chrome']),
  // Sets a Mobile Safari UA, touch and a phone viewport: games that sniff the
  // UA (Pyodide does) take their iOS path here.
  iphone: strip(devices['iPhone 13']),
};

module.exports = PROFILES;
