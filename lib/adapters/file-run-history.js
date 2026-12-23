'use strict';

const fs = require('fs');
const RunHistory = require('../ports/run-history');

class FileRunHistory extends RunHistory {
  // `previousFile`: the last run's state.json, if there is one.
  constructor(previousFile, stateFile) {
    super();
    Object.assign(this, { previousFile, stateFile });
  }

  previous() {
    if (!this.previousFile || !fs.existsSync(this.previousFile)) return {};
    try { return JSON.parse(fs.readFileSync(this.previousFile, 'utf8')).checks || {}; } catch { return {}; }
  }

  save(state) { fs.writeFileSync(this.stateFile, JSON.stringify(state, null, 2)); }
}

module.exports = FileRunHistory;
