// Where do the results of a run go?
'use strict';

/* eslint-disable no-unused-vars */
class ReportSink {
  // Once, first.
  prepare() { throw new Error('ReportSink: prepare() is not implemented'); }

  // Keeps a PNG, replacing one of the same name, and returns the name it is known by
  // in the results. With no picture, or when it cannot be kept, still returns that.
  screenshot(name, picture) { throw new Error('ReportSink: screenshot() is not implemented'); }

  // One picture of every phone screenshot of the run. May throw.
  async contactSheet(results) { throw new Error('ReportSink: contactSheet() is not implemented'); }

  // `results`: { ms, when, results: [...] }; `summary`: Markdown.
  write(results, summary) { throw new Error('ReportSink: write() is not implemented'); }
}

module.exports = ReportSink;
