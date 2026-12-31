'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('zlib');
const { createZip, crc32 } = require('../src/core/export/zip.js');

/** Minimal ZIP reader used only by the tests: reads local headers and stores entry data. */
function readZip(buf) {
  const entries = [];
  let offset = 0;
  while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
    const flags = buf.readUInt16LE(offset + 6);
    const method = buf.readUInt16LE(offset + 8);
    const crc = buf.readUInt32LE(offset + 14);
    const csize = buf.readUInt32LE(offset + 18);
    const usize = buf.readUInt32LE(offset + 22);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.slice(offset + 30, offset + 30 + nameLen).toString('utf8');
    const dataStart = offset + 30 + nameLen + extraLen;
    const raw = buf.slice(dataStart, dataStart + csize);
    let data;
    if (method === 8) data = zlib.inflateRawSync(raw);
    else if (method === 0) data = raw;
    else throw new Error('unsupported method ' + method);
    entries.push({ name, flags, method, crc, usize, csize, data });
    offset = dataStart + csize;
  }
  return entries;
}

test('zip: creates a readable archive with stored and deflated entries', () => {
  const text = '# Demo\n\n' + 'ReadmeForge test content. '.repeat(80);
  const bin = Buffer.from([0, 1, 2, 3, 255, 254]);
  const buf = createZip([
    { path: 'README.md', data: text },
    { path: 'docs/architecture.mmd', data: 'flowchart TB\n  A --> B\n' },
    { path: 'assets/logo.bin', data: bin },
    { path: 'empty.txt', data: '' }
  ]);
  assert.ok(Buffer.isBuffer(buf));
  assert.equal(buf.readUInt32LE(0), 0x04034b50, 'local file header signature');

  const entries = readZip(buf);
  assert.deepEqual(entries.map(e => e.name), ['README.md', 'docs/architecture.mmd', 'assets/logo.bin', 'empty.txt']);
  assert.equal(entries[0].data.toString('utf8'), text);
  assert.equal(entries[0].method, 8, 'repetitive text should be deflated');
  assert.ok(entries[0].csize < Buffer.byteLength(text), 'deflate should shrink the entry');
  assert.equal(entries[1].data.toString('utf8'), 'flowchart TB\n  A --> B\n');
  assert.deepEqual(entries[2].data, bin);
  assert.equal(entries[3].usize, 0);
  for (const e of entries) {
    assert.equal(e.flags & 0x0800, 0x0800, 'UTF-8 filename flag is set');
    assert.equal(e.crc >>> 0, crc32(e.data) >>> 0, 'CRC32 matches data for ' + e.name);
  }

  // end of central directory record
  const eocd = buf.length - 22;
  assert.equal(buf.readUInt32LE(eocd), 0x06054b50, 'EOCD signature');
  assert.equal(buf.readUInt16LE(eocd + 10), 4, 'total entries in EOCD');
});

test('zip: keeps UTF-8 file names and handles unicode content', () => {
  const buf = createZip([{ path: '文档/说明.md', data: '你好，世界\n' }]);
  const entries = readZip(buf);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].name, '文档/说明.md');
  assert.equal(entries[0].data.toString('utf8'), '你好，世界\n');
});

test('zip: crc32 matches known vectors', () => {
  assert.equal(crc32(Buffer.from('123456789')) >>> 0, 0xcbf43926);
  assert.equal(crc32(Buffer.alloc(0)) >>> 0, 0);
  assert.equal(crc32(Buffer.from('The quick brown fox jumps over the lazy dog')) >>> 0, 0x414fa339);
});
