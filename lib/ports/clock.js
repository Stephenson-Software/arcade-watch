// What time is it?
'use strict';

/* eslint-disable no-unused-vars */
class Clock {
  // ms since the epoch.
  now() { throw new Error('Clock: now() is not implemented'); }

  // Resolves after `ms`.
  async sleep(ms) { throw new Error('Clock: sleep() is not implemented'); }
}

module.exports = Clock;
