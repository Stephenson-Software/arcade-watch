// What was failing last time?
'use strict';

/* eslint-disable no-unused-vars */
class RunHistory {
  // { <check id>: { ok, error, since } }; {} when there is no readable record.
  previous() { throw new Error('RunHistory: previous() is not implemented'); }

  // `state`: { when, checks }, for the next run.
  save(state) { throw new Error('RunHistory: save() is not implemented'); }
}

module.exports = RunHistory;
