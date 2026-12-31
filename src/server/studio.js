'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const {
  analyzeProject, loadProject, renderProject, checkWithConfig, safePublicAnalysis,
  writeGeneratedFiles, createZip, ALLOWED_WRITE_PATHS
} = require('../index.js');
const { LICENSE_CATALOG } = require('../core/license/licenses.js');

const WEB_DIR = path.join(__dirname, '..', 'web');
const PKG = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8')); } catch { return { version: '0.0.0' }; } })();

const STATIC_FILES = {
  '/assets/styles.css': { file: 'styles.css', type: 'text/css; charset=utf-8' },
  '/assets/app.js': { file: 'app.js', type: 'application/javascript; charset=utf-8' },
  '/assets/markdown.js': { file: 'markdown.js', type: 'application/javascript; charset=utf-8' }
};

function publicResult(result) {
  return { ...result, files: result.files.map(({ content, ...rest }) => rest) };
}

function displayRoot(root) {
  const home = os.homedir();
  const norm = p => String(p || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const h = norm(home);
  const r = norm(root);
  if (h && r.toLowerCase().startsWith(h.toLowerCase())) {
    const sep = process.platform === 'win32' ? '\\' : '/';
    const rest = root.slice(home.replace(/[\\/]+$/, '').length).replace(/^[\\/]+/, '');
    return '~' + (rest ? sep + rest : '');
  }
  return root;
}

function publicBootstrap(state) {
  const { analysis, result, root, configSource, warnings } = state;
  return {
    version: PKG.version,
    root,
    rootLabel: path.basename(root),
    rootDisplay: displayRoot(root),
    configSource: configSource || null,
    warnings: warnings || [],
    analysis: safePublicAnalysis(analysis),
    result: publicResult(result),
    licenseCatalog: LICENSE_CATALOG
  };
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function readJsonBody(req, limit = 3 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('请求体过大'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        resolve(parsed && typeof parsed === 'object' ? parsed : {});
      } catch {
        reject(Object.assign(new Error('请求体不是合法的 JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function buildExportRecords(state, config, docs) {
  const result = renderProject(state.analysis, config || state.result.config);
  const records = result.files.map(f => {
    if (f.type === 'readme' && docs && typeof docs[f.lang] === 'string') {
      return { ...f, content: docs[f.lang] };
    }
    return f;
  });
  return { result, records };
}

function createHandler(state) {
  return async function handler(req, res) {
    let url;
    try { url = new URL(req.url, 'http://127.0.0.1'); } catch { res.writeHead(400); res.end('Bad request'); return; }
    const pathname = url.pathname;

    try {
      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        let html = fs.readFileSync(path.join(WEB_DIR, 'index.html'), 'utf8');
        const boot = JSON.stringify(publicBootstrap(state)).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
        html = html.replace('<!--__BOOTSTRAP__-->', `<script>window.__RF_BOOTSTRAP__ = ${boot};</script>`);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        res.end(html);
        return;
      }
      if (req.method === 'GET' && STATIC_FILES[pathname]) {
        const info = STATIC_FILES[pathname];
        const content = fs.readFileSync(path.join(WEB_DIR, info.file));
        res.writeHead(200, { 'Content-Type': info.type, 'Content-Length': content.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        res.end(content);
        return;
      }
      if (req.method === 'GET' && pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      if (req.method === 'GET' && pathname === '/project-file') {
        const rel = String(url.searchParams.get('path') || '').replace(/\\/g, '/');
        const ext = path.extname(rel).toLowerCase();
        const allowedExt = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif', '.bmp', '.ico']);
        const full = path.resolve(state.root, rel);
        const inside = full === state.root || full.startsWith(state.root + path.sep);
        if (!rel || !allowedExt.has(ext) || !inside || fs.existsSync(full) === false || !fs.statSync(full).isFile()) {
          sendJson(res, 404, { ok: false, error: 'File not found' });
          return;
        }
        const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.avif': 'image/avif', '.bmp': 'image/bmp', '.ico': 'image/x-icon' };
        const data = fs.readFileSync(full);
        res.writeHead(200, { 'Content-Type': types[ext], 'Content-Length': data.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        res.end(data);
        return;
      }
      if (req.method !== 'POST' || !pathname.startsWith('/api/')) { sendJson(res, 404, { ok: false, error: 'Not found' }); return; }

      const body = await readJsonBody(req);

      if (pathname === '/api/render') {
        const result = renderProject(state.analysis, body.config || state.result.config);
        sendJson(res, 200, { ok: true, ...publicResult(result) });
        return;
      }
      if (pathname === '/api/check') {
        const check = checkWithConfig(state.analysis, body.config || state.result.config, body.docs || {}, state.analysis.filePaths || []);
        sendJson(res, 200, { ok: true, quality: check.quality, layout: check.layout });
        return;
      }
      if (pathname === '/api/reanalyze') {
        const fresh = analyzeProject(state.root);
        state.analysis = fresh;
        const config = body.config || state.result.config;
        const result = renderProject(fresh, config);
        state.result = result;
        sendJson(res, 200, {
          ok: true, version: PKG.version, root: state.root, rootLabel: path.basename(state.root), rootDisplay: displayRoot(state.root),
          configSource: state.configSource, warnings: [], analysis: safePublicAnalysis(fresh), result: publicResult(result),
          licenseCatalog: LICENSE_CATALOG
        });
        return;
      }
      if (pathname === '/api/export') {
        const { result, records } = buildExportRecords(state, body.config, body.docs);
        const format = body.format === 'files' ? 'files' : 'zip';
        if (format === 'files') {
          sendJson(res, 200, { ok: true, files: records.map(r => ({ path: r.path, content: r.content, type: r.type, bytes: Buffer.byteLength(r.content, 'utf8') })) });
          return;
        }
        const zip = createZip(records.map(r => ({ path: r.path, data: r.content })));
        const filename = `readmeforge-${result.config.slug || 'project'}.zip`;
        res.writeHead(200, {
          'Content-Type': 'application/zip',
          'Content-Length': zip.length,
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff'
        });
        res.end(zip);
        return;
      }
      if (pathname === '/api/write') {
        const { records } = buildExportRecords(state, body.config, body.docs);
        const wanted = Array.isArray(body.paths) ? body.paths.filter(p => ALLOWED_WRITE_PATHS.has(p)) : records.map(r => r.path);
        const chosen = records.filter(r => wanted.includes(r.path));
        const report = writeGeneratedFiles(state.root, chosen, { force: true, backup: true });
        sendJson(res, 200, { ok: true, ...report });
        return;
      }
      sendJson(res, 404, { ok: false, error: 'Unknown API endpoint' });
    } catch (err) {
      const status = err && err.status ? err.status : 500;
      sendJson(res, status, { ok: false, error: err && err.message ? err.message : '服务器内部错误' });
    }
  };
}

function openBrowser(url) {
  const platform = process.platform;
  try {
    let child;
    if (platform === 'win32') child = spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true });
    else if (platform === 'darwin') child = spawn('open', [url], { detached: true, stdio: 'ignore' });
    else child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch { /* opening the browser is best-effort */ }
}

function startStudio(options = {}) {
  const root = path.resolve(options.root || process.cwd());
  const host = options.host || '127.0.0.1';
  const basePort = Number(options.port) || 4321;
  const project = loadProject(root);
  const state = {
    root, analysis: project.analysis, result: project.result,
    configSource: project.configSource, warnings: project.warnings
  };
  const server = http.createServer(createHandler(state));

  return new Promise((resolve, reject) => {
    let attempts = 0;
    const tryListen = (port) => {
      const onError = (err) => {
        server.removeListener('listening', onListening);
        if (err.code === 'EADDRINUSE' && attempts < 12) {
          attempts++;
          tryListen(port + 1);
        } else {
          reject(err);
        }
      };
      const onListening = () => {
        server.removeListener('error', onError);
        const addr = server.address();
        const actualPort = typeof addr === 'object' && addr ? addr.port : port;
        const url = `http://${host}:${actualPort}`;
        if (options.open) openBrowser(url);
        resolve({
          server, url, port: actualPort, state,
          close: () => new Promise(r => server.close(() => r()))
        });
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, host);
    };
    tryListen(basePort);
  });
}

module.exports = { startStudio, createHandler, openBrowser };
