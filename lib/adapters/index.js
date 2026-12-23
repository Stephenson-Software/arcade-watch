'use strict';

const DiscordAlertChannel = require('./discord-alert-channel');
const LogAlertChannel = require('./log-alert-channel');

module.exports = {
  DiscordAlertChannel,
  LogAlertChannel,
  FileReportSink: require('./file-report-sink'),
  FileRunHistory: require('./file-run-history'),
  HttpGameRegistry: require('./http-game-registry'),
  HttpUrlProbe: require('./http-url-probe'),
  PlaywrightPageProbe: require('./playwright-page-probe'),
  SystemClock: require('./system-clock'),
  // Discord when there is a webhook, else the log.
  alertChannel: (webhook, options) => (webhook ? new DiscordAlertChannel(webhook, options) : new LogAlertChannel(options.log)),
};
