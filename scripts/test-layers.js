#!/usr/bin/env node
// Dependencies point inward: lib/core, lib/ports and lib/model.js never load an
// adapter, the browser code, the service, or anything that does I/O. Each port
// and adapter file holds one class, and each adapter has every method of its port.
// Usage: node scripts/test-layers.js
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const lib = path.join(__dirname, '..', 'lib');
const PURE = ['zlib', 'path', 'url']; // Node modules that only compute
const files = (dir) => fs.readdirSync(path.join(lib, dir)).filter((f) => f.endsWith('.js') && f !== 'index.js').map((f) => `${dir}/${f}`);

function outward(file, source) {
  return [...source.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]).filter((name) => {
    if (!name.startsWith('.')) return !PURE.includes(name.replace(/^node:/, ''));
    return !/^(core|ports)\/|^model$/.test(path.posix.normalize(path.posix.join(path.posix.dirname(file), name)));
  });
}
// The globals that reach outside.
const reaches = (source) => source.replace(/\/\/.*$/gm, '').match(/\b(console\.|process\.|fetch\(|Date\.now\(|setTimeout\(|new Date\(\))/g) || [];
const classes = (source) => (source.match(/^class \w+/gm) || []).length;
const read = (file) => fs.readFileSync(path.join(lib, file), 'utf8');

const inner = ['model.js', ...files('core'), ...files('ports')];
assert.ok(inner.length > 10, 'the inner files were found');
for (const f of inner) {
  assert.deepStrictEqual(outward(f, read(f)), [], `${f} loads an outer layer`);
  assert.deepStrictEqual(reaches(read(f)), [], `${f} reaches outside without a port`);
}
for (const f of [...files('ports'), ...files('adapters')]) assert.strictEqual(classes(read(f)), 1, `${f} holds one class`);

for (const [name, Adapter] of Object.entries(require('../lib/adapters')).filter(([, v]) => /^class /.test(String(v)))) {
  const Port = Object.getPrototypeOf(Adapter);
  assert.ok(Port.name, `${name} extends a port`);
  for (const method of Object.getOwnPropertyNames(Port.prototype)) {
    assert.ok(Object.hasOwn(Adapter.prototype, method), `${name} has no ${method}()`);
  }
}

// A checker that cannot see a violation passes it.
assert.deepStrictEqual(outward('core/x.js', "require('../adapters'); require('../service'); require('fs'); require('./games')"), ['../adapters', '../service', 'fs']);
assert.deepStrictEqual(reaches('const t = Date.now(); console.log(t); // fetch(x)'), ['Date.now(', 'console.']);
assert.strictEqual(classes('class A {}\nclass B {}\n'), 2);
console.log(`layers OK: ${inner.length} inner files, ${files('adapters').length} adapters`);
