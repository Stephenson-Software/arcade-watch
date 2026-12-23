// Who is told when something changes?
'use strict';

/* eslint-disable no-unused-vars */
class AlertChannel {
  // `screenshots`: names as ReportSink.screenshot returned them; may be empty.
  // Returns whether it was delivered. A refusal is false, not an error; a channel
  // that cannot be reached throws.
  async send(text, screenshots) { throw new Error('AlertChannel: send() is not implemented'); }
}

module.exports = AlertChannel;
