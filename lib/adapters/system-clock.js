'use strict';

const Clock = require('../ports/clock');

class SystemClock extends Clock {
  now() { return Date.now(); }

  sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
}

module.exports = SystemClock;
