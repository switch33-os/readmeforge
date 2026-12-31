'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

/** Create a temporary project directory populated with { 'relative/path': 'content' }. */
function makeProject(files, prefix = 'rf-fixture-') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  for (const [rel, content] of Object.entries(files || {})) {
    const dest = path.join(root, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content, 'utf8');
  }
  return root;
}

function removeDir(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
}

function sampleNodeCliFiles(extra = {}) {
  return {
    'package.json': JSON.stringify({
      name: 'demo-cli',
      version: '1.2.3',
      description: 'A demo command line tool for fixtures',
      license: 'MIT',
      bin: { demo: 'bin/demo.js' },
      scripts: { start: 'node bin/demo.js', test: 'node --test', build: 'node build.js' },
      dependencies: { commander: '^12.0.0' },
      engines: { node: '>=18' }
    }, null, 2),
    'bin/demo.js': '#!/usr/bin/env node\nconsole.log("demo");\n',
    'src/index.js': 'module.exports = () => 42;\n',
    'src/util.js': 'exports.helper = () => 1;\n',
    'test/demo.test.js': 'const test = require("node:test");\n',
    '.github/workflows/ci.yml': 'name: CI\non: [push]\n',
    'LICENSE': 'MIT License\n\nCopyright (c) 2026 Demo Authors\n',
    ...extra
  };
}

module.exports = { makeProject, removeDir, sampleNodeCliFiles };
