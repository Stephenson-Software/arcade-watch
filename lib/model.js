// What a check can end in besides passing.
'use strict';

// A check's verdict: the page did not do what it should.
class CheckError extends Error {}
function fail(msg) { throw new CheckError(msg); }

// A bad command line: reported without a Discord post (it is the caller's
// typo, not a broken arcade) and exits 2.
class UsageError extends Error {}

module.exports = { CheckError, UsageError, fail };
