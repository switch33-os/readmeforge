'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startStudio } = require('../src/server/studio.js');
const { makeProject, removeDir, sampleNodeCliFiles } = require('./_helpers.js');

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

async function post(base, route, body) {
  const res = await fetch(base + route, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body || {})
  });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { res, type, data };
}

test('studio: serves the app shell, renders, checks, exports and writes inside the project only', async () => {
  const root = makeProject(sampleNodeCliFiles({ 'docs/shot.png': PNG_BYTES, 'private/secret.txt': 'top secret\n' }));
  let studio = null;
  try {
    studio = await startStudio({ root, port: 4491, open: false });
    const base = studio.url;
    assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);

    // ---- app shell
    const home = await fetch(base + '/');
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type'), /text\/html/);
    const html = await home.text();
    assert.match(html, /window\.__RF_BOOTSTRAP__ = /);
    const bootMatch = html.match(/window\.__RF_BOOTSTRAP__ = (\{[\s\S]*?\});<\/script>/);
    assert.ok(bootMatch, 'bootstrap JSON is injected');
    const boot = JSON.parse(bootMatch[1]);
    assert.ok(boot.analysis && boot.analysis.name === 'demo-cli');
    assert.equal(boot.analysis.filePaths, undefined, 'analysis payload must not leak file paths');
    assert.ok(!bootMatch[1].includes('"filePaths"'));
    assert.ok(Array.isArray(boot.licenseCatalog) && boot.licenseCatalog.length === 7);
    assert.ok(boot.result && boot.result.docs.zh.length > 100);
    assert.ok(!JSON.stringify(boot.result.files).includes('"content"'), 'file contents are not embedded in bootstrap');

    // ---- static assets
    for (const [route, type] of [['/assets/app.js', /javascript/], ['/assets/styles.css', /text\/css/], ['/assets/markdown.js', /javascript/]]) {
      const r = await fetch(base + route);
      assert.equal(r.status, 200, route);
      assert.match(r.headers.get('content-type'), type);
      assert.ok((await r.text()).length > 1000, route + ' should not be empty');
    }

    // ---- project files (images only, inside the root)
    const img = await fetch(base + '/project-file?path=' + encodeURIComponent('docs/shot.png'));
    assert.equal(img.status, 200);
    assert.equal(img.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(await img.arrayBuffer()), PNG_BYTES);
    for (const bad of ['private/secret.txt', '../outside.png', '..%2F..%2FWindows%2Fwin.ini', '']) {
      const r = await fetch(base + '/project-file?path=' + (bad.includes('%2F') ? bad : encodeURIComponent(bad)));
      assert.equal(r.status, 404, 'must reject ' + bad);
    }

    // ---- /api/render
    const config = { name: 'Demo CLI', tagline: { zh: '演示工具', en: 'Demo tool' }, description: { zh: '用于 Studio 接口测试的演示命令行工具，覆盖渲染、检查与导出流程。', en: 'A demo CLI used by Studio API tests covering rendering, checking and exporting.' }, author: 'Demo Authors', year: '2026', repoUrl: 'https://github.com/acme/demo-cli', license: 'Apache-2.0' };
    const render = await post(base, '/api/render', { config });
    assert.equal(render.res.status, 200);
    assert.equal(render.data.ok, true);
    assert.ok(render.data.docs.zh.includes('# Demo CLI'));
    assert.ok(render.data.docs.zh.includes('**简体中文** | [English](README.en.md)'));
    assert.ok(render.data.docs.en.includes('[简体中文](README.md) | **English**'));
    assert.equal(render.data.config.license, 'Apache-2.0');
    assert.ok(render.data.license.text.includes('Apache License'));
    assert.ok(render.data.files.every(f => f.content === undefined && typeof f.bytes === 'number'));
    assert.ok(render.data.quality.score >= 90);

    // ---- /api/check with an edited document
    const broken = render.data.docs.zh.replace(/## 安装[\s\S]*?(?=## )/, '## 安装\n\nTODO\n\n');
    const check = await post(base, '/api/check', { config, docs: { zh: broken, en: render.data.docs.en } });
    assert.equal(check.data.ok, true);
    assert.ok(check.data.quality.score < render.data.quality.score);
    assert.equal(check.data.quality.checks.find(c => c.id === 'placeholders').status, 'fail');

    // ---- /api/export (files + zip)
    const customZh = render.data.docs.zh + '\n\n手动追加的内容\n';
    const files = await post(base, '/api/export', { config, docs: { zh: customZh, en: render.data.docs.en }, format: 'files' });
    assert.equal(files.data.ok, true);
    assert.deepEqual(files.data.files.map(f => f.path), ['README.md', 'README.en.md', 'LICENSE', 'readmeforge.config.json', 'docs/architecture.mmd', 'docs/architecture.svg']);
    assert.equal(files.data.files.find(f => f.path === 'README.md').content, customZh);

    const zipRes = await fetch(base + '/api/export', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ config, docs: { zh: customZh, en: render.data.docs.en }, format: 'zip' }) });
    assert.equal(zipRes.status, 200);
    assert.equal(zipRes.headers.get('content-type'), 'application/zip');
    assert.match(zipRes.headers.get('content-disposition'), /attachment; filename="readmeforge-demo-cli\.zip"/);
    const zipBuf = Buffer.from(await zipRes.arrayBuffer());
    assert.equal(zipBuf.readUInt32LE(0), 0x04034b50);
    assert.ok(zipBuf.includes(Buffer.from('docs/architecture.svg')));

    // ---- /api/write respects whitelist and creates backups
    assert.equal(fs.existsSync(path.join(root, 'README.md')), false);
    const write1 = await post(base, '/api/write', { config, docs: { zh: customZh, en: render.data.docs.en }, paths: ['README.md', 'notes/evil.md'] });
    assert.deepEqual(write1.data.written, ['README.md']);
    assert.equal(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), customZh);
    assert.equal(fs.existsSync(path.join(root, 'notes/evil.md')), false);

    const write2 = await post(base, '/api/write', { config, docs: { zh: customZh + 'v2\n', en: render.data.docs.en }, paths: ['README.md'] });
    assert.deepEqual(write2.data.written, ['README.md']);
    assert.deepEqual(write2.data.backups, ['README.md']);
    assert.match(write2.data.backupDir, /^\.readmeforge\/backups\/\d{14}$/);
    assert.equal(fs.readFileSync(path.join(root, write2.data.backupDir, 'README.md'), 'utf8'), customZh);

    // ---- /api/reanalyze refreshes analysis state
    const re = await post(base, '/api/reanalyze', { config });
    assert.equal(re.data.ok, true);
    assert.equal(re.data.analysis.name, 'demo-cli');
    assert.equal(re.data.analysis.filePaths, undefined);
    assert.equal(re.data.result.config.name, 'Demo CLI');

    // ---- error handling
    const badJson = await post(base, '/api/render', '{not json');
    assert.equal(badJson.res.status, 400);
    assert.equal(badJson.data.ok, false);
    const unknown = await post(base, '/api/nope', {});
    assert.equal(unknown.res.status, 404);
    const missing = await fetch(base + '/does-not-exist');
    assert.equal(missing.status, 404);
  } finally {
    if (studio) await studio.close();
    removeDir(root);
  }
});
