'use strict';

const fs = require('fs');
const path = require('path');
const AlertChannel = require('../ports/alert-channel');

const MAX_TEXT = 1990;
const MAX_FILES = 4;

class DiscordAlertChannel extends AlertChannel {
  // `outDir`: where the screenshots are.
  constructor(webhook, { outDir, log }) {
    super();
    Object.assign(this, { webhook, outDir, log });
  }

  async send(text, screenshots) {
    const form = new FormData();
    form.append('payload_json', JSON.stringify({ content: text.slice(0, MAX_TEXT), allowed_mentions: { parse: [] } }));
    screenshots.slice(0, MAX_FILES).forEach((name, i) => {
      const f = path.join(this.outDir, name);
      if (fs.existsSync(f)) form.append(`files[${i}]`, new Blob([fs.readFileSync(f)], { type: 'image/png' }), path.basename(f));
    });
    // Discord rejects some default user agents; name ourselves.
    const r = await fetch(this.webhook, { method: 'POST', body: form, headers: { 'user-agent': 'arcade-watch (https://github.com/Stephenson-Software/arcade-watch, 0.1)' } });
    if (!r.ok) { this.log(`Discord post failed: HTTP ${r.status} ${await r.text()}`); return false; }
    return true;
  }
}

module.exports = DiscordAlertChannel;
