// results.json, summary.md and screenshots/ in the output directory.
'use strict';

const fs = require('fs');
const path = require('path');
const ReportSink = require('../ports/report-sink');

const SHOTS = 'screenshots';
const STYLE = 'body{margin:10px;display:flex;flex-wrap:wrap;gap:12px;background:#fff;font:12px sans-serif}figure{margin:0;width:150px}img{width:150px;display:block}';

class FileReportSink extends ReportSink {
  // `render`: HTML -> JPEG. `stepSummary`: a file Actions shows the summary from.
  constructor(outDir, { render, stepSummary }) {
    super();
    Object.assign(this, { outDir, render, stepSummary });
  }

  path(name) { return path.join(this.outDir, name); }

  prepare() { fs.mkdirSync(this.path(SHOTS), { recursive: true }); }

  screenshot(name, picture) {
    const file = path.join(SHOTS, `${name}.png`);
    try { if (picture) fs.writeFileSync(this.path(file), picture); } catch { /* the check's verdict stands without it */ }
    return file;
  }

  async contactSheet(results) {
    const shots = results.filter((r) => r.profile === 'iphone' && r.screenshot && fs.existsSync(this.path(r.screenshot)))
      .sort((a, b) => a.slug.localeCompare(b.slug));
    if (!shots.length) return;
    const cells = shots.map((r) => `<figure><figcaption>${r.slug}${r.ok ? '' : ' (FAIL)'}</figcaption><img src="data:image/png;base64,${fs.readFileSync(this.path(r.screenshot)).toString('base64')}"></figure>`);
    fs.writeFileSync(this.path(path.join(SHOTS, '_all-phones.jpg')), await this.render(`<style>${STYLE}</style>${cells.join('')}`));
  }

  write(results, summary) {
    fs.writeFileSync(this.path('results.json'), JSON.stringify(results, null, 2));
    fs.writeFileSync(this.path('summary.md'), summary);
    if (this.stepSummary) fs.appendFileSync(this.stepSummary, summary);
  }
}

module.exports = FileReportSink;
