'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeProject } = require('../src/core/analyze/analyzer.js');
const { renderProject, checkWithConfig, writeGeneratedFiles } = require('../src/index.js');
const { LICENSE_CATALOG, buildLicense } = require('../src/core/license/licenses.js');
const { makeProject, removeDir, sampleNodeCliFiles } = require('./_helpers.js');

function fixture() {
  const root = makeProject(sampleNodeCliFiles());
  return { root, analysis: analyzeProject(root) };
}

test('renderProject: bilingual output produces a complete file set and a passing quality score', () => {
  const { root, analysis } = fixture();
  try {
    const r = renderProject(analysis, {
      name: 'Demo CLI',
      tagline: { zh: '一个用于测试的命令行工具', en: 'A command line tool for tests' },
      description: { zh: '演示项目，用于验证渲染管线。', en: 'A demo project used to verify the rendering pipeline.' },
      author: 'Demo Authors',
      year: '2026',
      repoUrl: 'https://github.com/acme/demo-cli',
      license: 'MIT'
    });
    assert.deepEqual(r.layout.active, ['zh', 'en']);
    assert.equal(r.layout.names.zh, 'README.md');
    assert.equal(r.layout.names.en, 'README.en.md');
    const paths = r.files.map(f => f.path);
    assert.deepEqual(paths, ['README.md', 'README.en.md', 'LICENSE', 'readmeforge.config.json', 'docs/architecture.mmd', 'docs/architecture.svg']);

    const zh = r.docs.zh, en = r.docs.en;
    assert.match(zh, /^<div align="center">\n\n# Demo CLI\n/);
    assert.match(zh, /\*\*简体中文\*\* \| \[English\]\(README\.en\.md\)/);
    assert.match(en, /\[简体中文\]\(README\.md\) \| \*\*English\*\*/);
    assert.match(zh, /## 功能特性/);
    assert.match(en, /## Features/);
    assert.match(zh, /## 架构[\s\S]*```mermaid\n/);
    assert.match(zh, /!\[License\]\(https:\/\/img\.shields\.io\/badge\/License-MIT-/);
    assert.match(en, /### Prerequisites|## Quick Start/);
    assert.match(zh, /git clone https:\/\/github\.com\/acme\/demo-cli\n/);
    assert.match(r.files.find(f => f.path === 'LICENSE').content, /^MIT License/);
    assert.match(r.files.find(f => f.path === 'LICENSE').content, /Copyright \(c\) 2026 Demo Authors/);
    assert.equal(r.license.spdx, 'MIT');

    // architecture diagram artifacts are valid and bilingual
    assert.match(r.diagram.mermaid.zh, /^%%[\s\S]*flowchart TB/);
    assert.match(r.diagram.svg.zh, /^<svg[\s\S]*<\/svg>$/);
    assert.notEqual(r.diagram.svg.zh, r.diagram.svg.en);
    assert.match(r.files.find(f => f.path === 'docs/architecture.mmd').content, /flowchart TB/);

    // no unresolved template placeholders, high quality score
    assert.ok(!/TODO|TBD|your-org|your-repo/.test(zh + en));
    assert.ok(r.quality.score >= 90, `expected score >= 90, got ${r.quality.score}: ${JSON.stringify(r.quality.checks.filter(c => c.status !== 'pass').map(c => c.id + ':' + c.detail))}`);
    assert.equal(r.quality.grade.startsWith('A'), true);
    const placeholders = r.quality.checks.find(c => c.id === 'placeholders');
    assert.equal(placeholders.status, 'pass');
    const bilingual = r.quality.checks.find(c => c.id === 'bilingual');
    assert.equal(bilingual.status, 'pass');
  } finally {
    removeDir(root);
  }
});

test('renderProject: single-language layouts rename files correctly', () => {
  const { root, analysis } = fixture();
  try {
    const zhOnly = renderProject(analysis, { languageMode: 'zh' });
    assert.deepEqual(zhOnly.layout.active, ['zh']);
    assert.deepEqual(zhOnly.files.filter(f => f.type === 'readme').map(f => f.path), ['README.md']);
    assert.match(zhOnly.docs.zh, /## 快速开始/);
    assert.equal(zhOnly.docs.en, '');

    const enOnly = renderProject(analysis, { languageMode: 'en' });
    assert.deepEqual(enOnly.layout.active, ['en']);
    assert.match(enOnly.docs.en, /## Quick Start/);

    const enPrimary = renderProject(analysis, { languageMode: 'bilingual', primaryLanguage: 'en' });
    assert.equal(enPrimary.layout.primary, 'en');
    assert.equal(enPrimary.layout.names.en, 'README.md');
    assert.equal(enPrimary.layout.names.zh, 'README.zh-CN.md');
    assert.deepEqual(enPrimary.files.filter(f => f.type === 'readme').map(f => f.path), ['README.md', 'README.zh-CN.md']);
    assert.match(enPrimary.docs.zh, /\[English\]\(README\.md\)/);
    assert.match(enPrimary.docs.en, /\[简体中文\]\(README\.zh-CN\.md\)/);
  } finally {
    removeDir(root);
  }
});

test('renderProject: badge selection, section toggles and license switching are honored', () => {
  const { root, analysis } = fixture();
  try {
    const r = renderProject(analysis, {
      repoUrl: 'acme/demo',
      license: 'Apache-2.0',
      year: '2025',
      author: 'Acme Inc.',
      badges: ['license', 'stars', 'prs'],
      sections: { architecture: false, roadmap: false, usage: false }
    });
    assert.equal(r.badges.selectedIds.join(','), 'license,stars,prs');
    assert.equal(r.badges.list.length, 3);
    assert.ok(r.badges.list.some(b => b.id === 'stars' && b.url.includes('stars/acme/demo') && b.link.includes('github.com/acme/demo')));
    assert.match(r.docs.zh, /badge\/License-Apache--2\.0-/);
    assert.ok(!r.docs.zh.includes('## 架构'));
    assert.ok(!r.docs.zh.includes('## 路线图'));
    assert.ok(!r.docs.zh.includes('## 使用示例'));
    assert.match(r.license.text, /Apache License\s+Version 2\.0/);
    assert.match(r.license.text, /Copyright 2025 Acme Inc\./);

    // unavailable badge (no Actions workflow info) is never selected silently
    const noRepo = renderProject(analysis, { badges: ['license', 'stars'] });
    assert.equal(noRepo.badges.selectedIds.join(','), 'license');
  } finally {
    removeDir(root);
  }
});

test('license catalog: every supported license renders without leftover placeholders', () => {
  assert.equal(LICENSE_CATALOG.length, 7);
  const ids = LICENSE_CATALOG.map(l => l.id);
  assert.deepEqual(ids, ['MIT', 'Apache-2.0', 'BSD-3-Clause', 'ISC', 'GPL-3.0', 'MPL-2.0', 'Unlicense']);
  for (const meta of LICENSE_CATALOG) {
    const lic = buildLicense({ license: meta.id, year: '2026', author: 'Jane Doe' });
    assert.equal(lic.id, meta.id);
    assert.ok(lic.text.length > 200, `${meta.id} text should be substantial`);
    assert.ok(!/\{\{[A-Z]+\}\}/.test(lic.text), `${meta.id} still has placeholders`);
  }
  const mit = buildLicense({ license: 'mit', year: '2026', author: 'Jane Doe' });
  assert.equal(mit.id, 'MIT');
  assert.match(mit.text, /Copyright \(c\) 2026 Jane Doe/);
  assert.equal(buildLicense({ license: 'unknown-id' }).id, 'MIT');
});

test('checkWithConfig: catches manual edits that remove sections or introduce placeholders', () => {
  const { root, analysis } = fixture();
  try {
    const r = renderProject(analysis, { languageMode: 'zh' });
    const good = checkWithConfig(analysis, r.config, { zh: r.docs.zh });
    assert.equal(good.quality.counts.fail, 0);

    const broken = r.docs.zh
      .replace(/## 安装[\s\S]*?(?=## )/, '## 安装\n\nTODO: write install steps\n\n')
      .replace(/## 使用示例[\s\S]*?(?=## )/, '');
    const bad = checkWithConfig(analysis, r.config, { zh: broken });
    assert.ok(bad.quality.score < good.quality.score - 10, 'score should drop noticeably');
    const byId = Object.fromEntries(bad.quality.checks.map(c => [c.id, c]));
    assert.equal(byId.placeholders.status, 'fail');
    assert.equal(byId.install.status, 'fail');
    assert.equal(byId.usage.status, 'fail');
    assert.ok(byId.usage.fix, 'failing checks carry an actionable fix');
    assert.ok(['A', 'B', 'C', 'D'].some(g => bad.quality.grade.startsWith(g)));
  } finally {
    removeDir(root);
  }
});

test('writeGeneratedFiles: respects whitelist, skips without force and backs up before overwriting', () => {
  const root = makeProject({ 'README.md': 'old readme\n', 'notes/keep.txt': 'keep\n' });
  try {
    const records = [
      { path: 'README.md', content: 'new readme\n' },
      { path: 'LICENSE', content: 'MIT\n' },
      { path: 'docs/architecture.mmd', content: 'flowchart TB\n' },
      { path: 'notes/keep.txt', content: 'hacked\n' },
      { path: '../escape.txt', content: 'nope\n' }
    ];
    const first = writeGeneratedFiles(root, records, { force: false, backup: true });
    assert.deepEqual(first.written, ['LICENSE', 'docs/architecture.mmd']);
    assert.deepEqual(first.skipped.map(s => s.path), ['README.md', 'notes/keep.txt', '../escape.txt']);
    assert.equal(first.backups.length, 0);

    const second = writeGeneratedFiles(root, records, { force: true, backup: true });
    assert.deepEqual(second.written, ['README.md', 'LICENSE', 'docs/architecture.mmd']);
    assert.deepEqual(second.backups, ['README.md', 'LICENSE', 'docs/architecture.mmd']);
    assert.ok(second.backupDir && second.backupDir.startsWith('.readmeforge/backups/'));
    assert.ok(/^\.readmeforge\/backups\/\d{14}$/.test(second.backupDir), 'backup dir must be a clean timestamp: ' + second.backupDir);
    const fs = require('fs');
    const path = require('path');
    assert.equal(fs.readFileSync(path.join(root, second.backupDir, 'LICENSE'), 'utf8'), 'MIT\n');
    assert.equal(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), 'new readme\n');
    assert.equal(fs.readFileSync(path.join(root, 'notes/keep.txt'), 'utf8'), 'keep\n');
  } finally {
    removeDir(root);
  }
});
