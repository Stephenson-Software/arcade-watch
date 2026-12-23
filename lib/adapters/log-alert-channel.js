// For a run with no webhook: the alert is printed instead.
'use strict';

const AlertChannel = require('../ports/alert-channel');

class LogAlertChannel extends AlertChannel {
  constructor(log) {
    super();
    this.log = log;
  }

  async send(text) {
    this.log('DISCORD_WEBHOOK_URL not set; not posting:\n' + text);
    return false;
  }
}

module.exports = LogAlertChannel;
