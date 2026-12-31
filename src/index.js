'use strict';

const fs = require('fs');
const path = require('path');

const { analyzeProject, normalizeRepoUrl, LICENSE_BY_SPDX } = require('./core/analyze/analyzer.js');
const { resolveBadges } = require('./core/generate/badges.js');
const { buildArchitecture } = require('./core/diagram/architecture.js');
const { buildLicense, normalizeLicenseId } = require('./core/license/licenses.js');
const { generateReadme, codeBlock } = require('./core/generate/readme.js');
const { checkQuality } = require('./core/check/quality.js');
const { createZip } = require('./core/export/zip.js');

function slugify(name) {
  return String(name || '').toLowerCase().replace(/^@[^/]+\//, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
}

function asLangString(value, fallbackZh = '', fallbackEn = '') {
  if (value && typeof value === 'object') {
    const zh = typeof value.zh === 'string' && value.zh.trim() ? value.zh.trim() : (fallbackZh || fallbackEn || '');
    const en = typeof value.en === 'string' && value.en.trim() ? value.en.trim() : (fallbackEn || fallbackZh || '');
    return { zh, en: en || zh };
  }
  if (typeof value === 'string' && value.trim()) return { zh: value.trim(), en: value.trim() };
  return { zh: fallbackZh || fallbackEn || '', en: fallbackEn || fallbackZh || '' };
}

function asLangList(value, fallbackZh = [], fallbackEn = []) {
  const clean = (arr) => Array.isArray(arr) ? arr.map(s => String(s).trim()).filter(Boolean) : null;
  if (Array.isArray(value)) {
    const list = clean(value) || [];
    return { zh: list.slice(), en: list.slice() };
  }
  if (value && typeof value === 'object') {
    const zh = clean(value.zh);
    const en = clean(value.en);
    return { zh: zh || fallbackZh.slice(), en: en || fallbackEn.slice() };
  }
  return { zh: fallbackZh.slice(), en: fallbackEn.slice() };
}

const DEFAULT_SECTIONS = {
  badges: true, demo: true, features: true, architecture: true, techStack: true,
  structure: true, quickstart: true, usage: true, roadmap: true, contributing: true, license: true
};

function defaultTagline(analysis, name) {
  const kind = analysis.kindLabel || { zh: '开源项目', en: 'open-source project' };
  return {
    zh: `简洁、可靠的${kind.zh}，开箱即用`,
    en: `A clean, reliable ${String(kind.en).toLowerCase()} that works out of the box`
  };
}

function defaultDescription(analysis, name) {
  const stack = [analysis.runtime, ...(analysis.frameworks || []).map(f => f.name)].filter(Boolean).slice(0, 3).join(' + ') || '原生代码';
  const kind = analysis.kindLabel || { zh: '开源项目', en: 'open-source project' };
  const fromManifest = analysis.description && analysis.description.trim();
  return {
    zh: fromManifest || `${name} 是一个基于 ${stack} 的${kind.zh}。`,
    en: fromManifest || `${name} is a ${kind.en.toLowerCase()} built with ${stack}.`
  };
}

function normalizeConfig(analysis, rawInput = {}) {
  const raw = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const name = (raw.name && String(raw.name).trim()) || analysis.name || 'project';
  const slug = slugify(raw.slug || name);
  const author = (raw.author && String(raw.author).trim()) || analysis.author || `${name} contributors`;
  const now = new Date();
  const year = raw.year ? String(raw.year).trim() : String(now.getFullYear());
  const tagFallback = defaultTagline(analysis, name);
  const descFallback = defaultDescription(analysis, name);
  const tagline = asLangString(raw.tagline, tagFallback.zh, tagFallback.en);
  const description = asLangString(raw.description, descFallback.zh, descFallback.en);
  const features = asLangList(raw.features, analysis.features?.zh || [], analysis.features?.en || []);

  let languageMode = 'bilingual';
  if (['bilingual', 'zh', 'en'].includes(raw.languageMode)) languageMode = raw.languageMode;
  else if (raw.bilingual === false) languageMode = raw.primaryLanguage === 'en' ? 'en' : 'zh';
  const primaryLanguage = raw.primaryLanguage === 'en' ? 'en' : 'zh';

  const sections = { ...DEFAULT_SECTIONS };
  if (raw.sections && typeof raw.sections === 'object') {
    for (const k of Object.keys(sections)) if (typeof raw.sections[k] === 'boolean') sections[k] = raw.sections[k];
  }

  const license = normalizeLicenseId(raw.license) || normalizeLicenseId(analysis.license) || 'MIT';
  const autoCommands = analysis.commands || { install: [], dev: [], build: [], test: [], usage: [] };
  const commands = {};
  for (const key of ['install', 'dev', 'build', 'test']) {
    if (raw.commands && Array.isArray(raw.commands[key])) {
      commands[key] = raw.commands[key].map(s => String(s).trim()).filter(Boolean);
    } else {
      commands[key] = Array.isArray(autoCommands[key]) ? autoCommands[key].slice() : [];
    }
  }
  const usageRaw = raw.usage && typeof raw.usage === 'object' ? raw.usage : (typeof raw.usage === 'string' ? { zh: raw.usage, en: raw.usage } : {});
  const usage = {
    zh: typeof usageRaw.zh === 'string' ? usageRaw.zh : (typeof usageRaw.en === 'string' ? usageRaw.en : ''),
    en: typeof usageRaw.en === 'string' ? usageRaw.en : (typeof usageRaw.zh === 'string' ? usageRaw.zh : '')
  };

  const customBadges = Array.isArray(raw.customBadges) ? raw.customBadges.filter(b => b && b.label).map(b => ({
    label: String(b.label).trim(), message: String(b.message == null ? '' : b.message).trim(),
    color: String(b.color || 'e2582b').replace(/^#/, '').replace(/[^0-9a-fA-F]/g, '') || 'e2582b', link: b.link ? String(b.link).trim() : ''
  })) : [];

  const archRaw = raw.architecture && typeof raw.architecture === 'object' ? raw.architecture : {};
  const architecture = { includeInput: archRaw.includeInput !== false, includeOutput: archRaw.includeOutput !== false };

  const roadmap = asLangList(raw.roadmap, [], []);

  let demoImage = typeof raw.demoImage === 'string' ? raw.demoImage.trim() : '';
  if (!demoImage && Array.isArray(raw.screenshots) && raw.screenshots.length) demoImage = String(raw.screenshots[0]).trim();

  const config = {
    name, slug, tagline, description, author, year,
    version: raw.version ? String(raw.version).trim() : (analysis.version || ''),
    repoUrl: normalizeRepoUrl(raw.repoUrl !== undefined ? raw.repoUrl : analysis.repoUrl),
    homepage: (raw.homepage !== undefined ? String(raw.homepage || '') : (analysis.homepage || '')).trim(),
    license, languageMode, primaryLanguage,
    features, sections,
    badges: Array.isArray(raw.badges) ? raw.badges.slice() : undefined,
    customBadges, architecture, commands, usage,
    demoImage, demoUrl: typeof raw.demoUrl === 'string' ? raw.demoUrl.trim() : '',
    roadmap
  };
  if (!config.badges) delete config.badges;
  return config;
}

function computeLanguageLayout(config) {
  let active, primary, secondary = null;
  if (config.languageMode === 'zh') { active = ['zh']; primary = 'zh'; }
  else if (config.languageMode === 'en') { active = ['en']; primary = 'en'; }
  else {
    primary = config.primaryLanguage === 'en' ? 'en' : 'zh';
    secondary = primary === 'zh' ? 'en' : 'zh';
    active = [primary, secondary];
  }
  const names = {};
  if (active.length === 1) names[active[0]] = 'README.md';
  else {
    names[primary] = 'README.md';
    names[secondary] = primary === 'zh' ? 'README.en.md' : 'README.zh-CN.md';
  }
  return { mode: config.languageMode, active, primary, secondary, names };
}

function buildSwitchLines(layout) {
  if (layout.active.length < 2) return null;
  const zhName = layout.names.zh, enName = layout.names.en;
  return {
    zh: `**简体中文** | [English](${enName})`,
    en: `[简体中文](${zhName}) | **English**`
  };
}

function autoUsage(lang, analysis, config, commands) {
  const zh = lang === 'zh';
  const cliUsage = (analysis.commands && analysis.commands.usage) || [];
  if (analysis.kind === 'cli') {
    if (cliUsage.length) return codeBlock('bash', cliUsage[0]);
    return '';
  }
  const eco = analysis.ecosystem;
  const isLib = ['library', 'monorepo', 'generic'].includes(analysis.kind);
  if (!isLib) return '';
  const S = config.slug;
  let langTag = '', snippet = '';
  if (eco === 'node') {
    langTag = (analysis.languages[0] && analysis.languages[0].name === 'TypeScript') ? 'ts' : 'js';
    const camel = S.split('-').map((p, i) => i === 0 ? p : p.charAt(0).toUpperCase() + p.slice(1)).join('') || 'pkg';
    if (analysis.moduleType === 'commonjs') snippet = `const ${camel} = require('${S}');\n\n// TODO: add a minimal usage example`;
    else snippet = `import ${camel} from '${S}';\n\n// TODO: add a minimal usage example`;
  } else if (eco === 'python') {
    langTag = 'python';
    const mod = S.replace(/-/g, '_');
    snippet = `import ${mod}\n\n# TODO: add a minimal usage example`;
  } else if (eco === 'go') {
    langTag = 'go';
    snippet = `import "${analysis.name}"\n\n// TODO: add a minimal usage example`;
  } else if (eco === 'rust') {
    langTag = 'rust';
    const crate = S.replace(/-/g, '_');
    snippet = `use ${crate} as _;\n\n// TODO: add a minimal usage example`;
  }
  if (!snippet) return '';
  const out = [];
  if (commands.install && commands.install.length) out.push(codeBlock('bash', commands.install[0]));
  out.push(codeBlock(langTag, snippet));
  return out.join('\n\n');
}

function buildUsageMarkdown(lang, analysis, config, commands) {
  const custom = (config.usage && config.usage[lang] || '').trim();
  if (custom) return custom;
  return autoUsage(lang, analysis, config, commands);
}

function buildConfigSnapshot(config, extra = {}) {
  const out = {
    name: config.name,
    tagline: config.tagline,
    description: config.description,
    author: config.author,
    year: config.year,
    version: config.version,
    repoUrl: config.repoUrl,
    homepage: config.homepage,
    license: config.license,
    languageMode: config.languageMode,
    primaryLanguage: config.primaryLanguage,
    features: config.features,
    sections: config.sections,
    badges: extra.badges || config.badges || [],
    customBadges: config.customBadges,
    architecture: config.architecture,
    commands: config.commands,
    usage: config.usage,
    demoImage: config.demoImage,
    demoUrl: config.demoUrl,
    roadmap: config.roadmap
  };
  return JSON.stringify(out, null, 2);
}

function buildArchitectureArtifacts(analysis, config, layout) {
  const diagram = buildArchitecture(analysis, config);
  const L = layout.primary;
  return {
    diagram,
    mmd: diagram.mermaid[L] + '\n',
    svg: diagram.svg[L] + '\n'
  };
}

function renderProject(analysis, rawConfig = {}) {
  const config = normalizeConfig(analysis, rawConfig);
  const layout = computeLanguageLayout(config);
  const badges = resolveBadges(analysis, config);
  config.badges = badges.selectedIds;
  const diagram = buildArchitecture(analysis, config);
  const license = buildLicense(config);
  const switchLines = buildSwitchLines(layout);
  const usageMarkdown = {
    zh: buildUsageMarkdown('zh', analysis, config, config.commands),
    en: buildUsageMarkdown('en', analysis, config, config.commands)
  };
  const docs = { zh: '', en: '' };
  for (const lang of layout.active) {
    docs[lang] = generateReadme(lang, {
      analysis, config, commands: config.commands, names: layout.names, badgesMarkdown: badges.markdown,
      diagram, license, usageMarkdown, switchLines
    });
  }
  const quality = checkQuality({
    docs, config, analysis, names: layout.names, activeLangs: layout.active,
    primaryLang: layout.primary, secondaryLang: layout.secondary, filePaths: analysis.filePaths || []
  });
  const snapshot = buildConfigSnapshot(config, { badges: badges.selectedIds });
  const files = [];
  for (const lang of layout.active) files.push({ path: layout.names[lang], content: docs[lang], type: 'readme', lang });
  files.push({ path: 'LICENSE', content: license.text, type: 'license' });
  files.push({ path: 'readmeforge.config.json', content: snapshot + '\n', type: 'config' });
  files.push({ path: 'docs/architecture.mmd', content: diagram.mermaid[layout.primary] + '\n', type: 'diagram', format: 'mermaid' });
  files.push({ path: 'docs/architecture.svg', content: diagram.svg[layout.primary] + '\n', type: 'diagram', format: 'svg' });
  return {
    ok: true,
    config, layout, docs,
    quality, badges, diagram, license, usageMarkdown, switchLines, snapshot, layout, docs,
    files: files.map(f => ({ ...f, bytes: Buffer.byteLength(f.content, 'utf8') }))
  };
}

function checkWithConfig(analysis, rawConfig, docs, filePaths) {
  const config = normalizeConfig(analysis, rawConfig);
  const layout = computeLanguageLayout(config);
  const safeDocs = { zh: docs && typeof docs.zh === 'string' ? docs.zh : '', en: docs && typeof docs.en === 'string' ? docs.en : '' };
  const quality = checkQuality({
    docs: safeDocs, config, analysis, names: layout.names, activeLangs: layout.active,
    primaryLang: layout.primary, secondaryLang: layout.secondary, filePaths: filePaths || analysis.filePaths || []
  });
  return { quality, layout, config };
}

function readProjectConfig(root) {
  const warnings = [];
  const cfgPath = path.join(root, 'readmeforge.config.json');
  if (fs.existsSync(cfgPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (parsed && typeof parsed === 'object') return { config: parsed, source: 'readmeforge.config.json', warnings };
    } catch (e) {
      warnings.push(`readmeforge.config.json 解析失败，已忽略：${e.message}`);
    }
  }
  try {
    const pkgPath = path.join(root, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (pkg && pkg.readmeforge && typeof pkg.readmeforge === 'object') return { config: pkg.readmeforge, source: 'package.json#readmeforge', warnings };
    }
  } catch { /* ignore */ }
  return { config: {}, source: null, warnings };
}

function loadProject(rootDir, options = {}) {
  const root = path.resolve(rootDir || process.cwd());
  const analysis = analyzeProject(root, options);
  const fileCfg = readProjectConfig(root);
  let rawConfig = fileCfg.config;
  if (options.config && typeof options.config === 'object') rawConfig = { ...fileCfg.config, ...options.config };
  const result = renderProject(analysis, rawConfig);
  return { root, analysis, result, configSource: fileCfg.source, warnings: fileCfg.warnings };
}

function safePublicAnalysis(analysis) {
  const { filePaths, ...rest } = analysis;
  return rest;
}

function safeResultForApi(result) {
  // Config snapshot in files and diagrams stay available; no absolute paths are exposed.
  return result;
}

const ALLOWED_WRITE_PATHS = new Set(['README.md', 'README.en.md', 'README.zh-CN.md', 'LICENSE', 'readmeforge.config.json', 'docs/architecture.mmd', 'docs/architecture.svg']);

function writeGeneratedFiles(root, fileRecords, options = {}) {
  const absRoot = path.resolve(root);
  const force = Boolean(options.force);
  const backup = options.backup !== false;
  const allowPaths = options.allowedPaths || ALLOWED_WRITE_PATHS;
  const written = [], skipped = [], backups = [];
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const backupDir = path.join(absRoot, '.readmeforge', 'backups', stamp);
  for (const rec of fileRecords) {
    const rel = String(rec.path || '').replace(/\\/g, '/');
    if (!rel || rel.startsWith('/') || rel.includes('..') || !allowPaths.has(rel)) { skipped.push({ path: rel, reason: '路径不在允许写入的白名单内' }); continue; }
    const dest = path.join(absRoot, rel);
    const exists = fs.existsSync(dest);
    if (exists && !force) { skipped.push({ path: rel, reason: '文件已存在（使用 --force 覆盖）' }); continue; }
    if (exists && backup) {
      const bpath = path.join(backupDir, rel);
      fs.mkdirSync(path.dirname(bpath), { recursive: true });
      fs.copyFileSync(dest, bpath);
      backups.push(rel);
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, rec.content, 'utf8');
    written.push(rel);
  }
  return {
    written, skipped, backups,
    backupDir: backups.length ? path.relative(absRoot, backupDir).replace(/\\/g, '/') : null
  };
}

function buildZipEntries(fileRecords) {
  return fileRecords.map(f => ({ path: f.path, data: f.content }));
}

module.exports = {
  analyzeProject, normalizeConfig, computeLanguageLayout, renderProject, checkWithConfig,
  readProjectConfig, loadProject, safePublicAnalysis, safeResultForApi,
  writeGeneratedFiles, buildConfigSnapshot, buildZipEntries, createZip, slugify,
  ALLOWED_WRITE_PATHS, checkQuality
};
