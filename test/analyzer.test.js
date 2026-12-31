'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeProject, normalizeRepoUrl } = require('../src/core/analyze/analyzer.js');
const { makeProject, removeDir, sampleNodeCliFiles } = require('./_helpers.js');

test('analyzer: Node CLI project is detected with commands, modules and CI', () => {
  const root = makeProject(sampleNodeCliFiles());
  try {
    const a = analyzeProject(root);
    assert.equal(a.name, 'demo-cli');
    assert.equal(a.version, '1.2.3');
    assert.equal(a.ecosystem, 'node');
    assert.equal(a.kind, 'cli');
    assert.equal(a.runtime, 'Node.js');
    assert.equal(a.license, 'MIT');
    assert.ok(a.commands.install.includes('npm install'));
    assert.ok(a.commands.test.includes('npm test'));
    assert.ok(a.commands.build.includes('npm run build'));
    assert.ok(a.commands.usage.length >= 1);
    assert.equal(a.keyFiles.hasTests, true);
    assert.equal(a.keyFiles.ciWorkflow, '.github/workflows/ci.yml');
    assert.ok(a.modules.some(m => m.path === 'src' || m.path === 'src/' || String(m.sourcePath || '').includes('src')));
    assert.ok(a.languages.some(l => l.name === 'JavaScript'));
    assert.ok(a.features.zh.length >= 1 && a.features.en.length >= 1);
  } finally {
    removeDir(root);
  }
});

test('analyzer: ignores node_modules, dist and .git contents', () => {
  const root = makeProject(sampleNodeCliFiles({
    'node_modules/left-pad/index.js': 'module.exports = 1;\n'.repeat(50),
    'dist/bundle.js': 'console.log("bundle");\n',
    '.git/config': '[core]\n'
  }));
  try {
    const a = analyzeProject(root);
    assert.ok(!a.treeLines.some(l => /node_modules|\bdist\b|\.git\b/.test(l)));
    assert.ok(!a.modules.some(m => /node_modules|dist/.test(m.path)));
    const js = a.languages.find(l => l.name === 'JavaScript');
    assert.ok(js && js.files === 4, 'only bin/demo.js, src/index.js, src/util.js, test/demo.test.js count');
  } finally {
    removeDir(root);
  }
});

test('analyzer: Python FastAPI project resolves python ecosystem and pip commands', () => {
  const root = makeProject({
    'pyproject.toml': '[project]\nname = "py-api"\nversion = "0.4.0"\ndescription = "FastAPI service"\nrequires-python = ">=3.10"\ndependencies = ["fastapi>=0.110", "uvicorn"]\n',
    'app/main.py': 'from fastapi import FastAPI\napp = FastAPI()\n',
    'tests/test_main.py': 'def test_ok():\n    assert True\n'
  });
  try {
    const a = analyzeProject(root);
    assert.equal(a.ecosystem, 'python');
    assert.equal(a.name, 'py-api');
    assert.equal(a.kind, 'api');
    assert.equal(a.requirement, 'Python >= 3.10');
    assert.ok(a.frameworks.some(f => /FastAPI/i.test(f.name)));
    assert.ok(a.commands.install.some(c => /pip install/.test(c)));
    assert.ok(a.commands.test.some(c => /pytest/.test(c)));
  } finally {
    removeDir(root);
  }
});

test('analyzer: Go module project resolves go ecosystem', () => {
  const root = makeProject({
    'go.mod': 'module github.com/acme/gopher-kit\n\ngo 1.22\n',
    'main.go': 'package main\n\nfunc main() {}\n',
    'kit/kit.go': 'package kit\n\nfunc Answer() int { return 42 }\n',
    'kit/kit_test.go': 'package kit\n'
  });
  try {
    const a = analyzeProject(root);
    assert.equal(a.ecosystem, 'go');
    assert.equal(a.name, 'gopher-kit');
    assert.ok(a.commands.install.includes('go mod download'));
    assert.ok(a.commands.test.includes('go test ./...'));
    assert.ok(a.languages.some(l => l.name === 'Go'));
  } finally {
    removeDir(root);
  }
});

test('analyzer: Rust project reads Cargo.toml metadata', () => {
  const root = makeProject({
    'Cargo.toml': '[package]\nname = "ferris-cli"\nversion = "0.2.0"\nedition = "2021"\ndescription = "A tiny rust tool"\nlicense = "Apache-2.0"\n\n[dependencies]\nclap = "4"\n',
    'src/main.rs': 'fn main() { println!("hi"); }\n',
    'tests/smoke.rs': '#[test]\nfn works() {}\n'
  });
  try {
    const a = analyzeProject(root);
    assert.equal(a.ecosystem, 'rust');
    assert.equal(a.name, 'ferris-cli');
    assert.equal(a.version, '0.2.0');
    assert.equal(a.license, 'Apache-2.0');
    assert.ok(a.commands.build.includes('cargo build --release'));
    assert.ok(a.commands.test.includes('cargo test'));
  } finally {
    removeDir(root);
  }
});

test('analyzer: generic project without manifest still produces a usable profile', () => {
  const root = makeProject({
    'scripts/run.sh': '#!/bin/sh\necho hi\n',
    'docs/notes.md': '# notes\n'
  });
  try {
    const a = analyzeProject(root);
    assert.equal(a.ecosystem, 'unknown');
    assert.equal(a.kind, 'generic');
    assert.ok(a.treeLines.length >= 1);
    assert.ok(a.name.length > 0);
    assert.ok(a.features.zh.length >= 1);
  } finally {
    removeDir(root);
  }
});

test('analyzer: normalizeRepoUrl accepts common GitHub shapes', () => {
  assert.equal(normalizeRepoUrl('https://github.com/acme/demo'), 'https://github.com/acme/demo');
  assert.equal(normalizeRepoUrl('https://github.com/acme/demo.git'), 'https://github.com/acme/demo');
  assert.equal(normalizeRepoUrl('https://github.com/acme/demo/'), 'https://github.com/acme/demo');
  assert.equal(normalizeRepoUrl('git@github.com:acme/demo.git'), 'https://github.com/acme/demo');
  assert.equal(normalizeRepoUrl('github.com/acme/demo'), 'https://github.com/acme/demo');
  assert.equal(normalizeRepoUrl('acme/demo'), 'https://github.com/acme/demo');
  assert.equal(normalizeRepoUrl(''), '');
  assert.equal(normalizeRepoUrl('not a url at all'), '');
});
