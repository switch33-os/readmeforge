'use strict';

const fs = require('fs');
const path = require('path');

const {
  loadProject, safePublicAnalysis, writeGeneratedFiles, checkWithConfig
} = require('./index.js');
const { startStudio } = require('./server/studio.js');
const { buildLicense, normalizeLicenseId, LICENSE_CATALOG } = require('./core/license/licenses.js');

const PKG = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')); } catch { return { version: '0.0.0' }; } })();

const BOOLEAN_FLAGS = new Set(['force', 'json', 'dry-run', 'stdout', 'write-config', 'list', 'help', 'version']);

function parseArgv(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h') { flags.help = true; continue; }
    if (arg === '-v') { flags.version = true; continue; }
    if (arg === '-f') { flags.force = true; continue; }
    if (arg === '-l') { flags.list = true; continue; }
    if (arg.startsWith('--')) {
      let key = arg.slice(2);
      if (key.startsWith('no-')) { flags[key.slice(3)] = false; continue; }
      const eq = key.indexOf('=');
      if (eq >= 0) { flags[key.slice(0, eq)] = key.slice(eq + 1); continue; }
      if (BOOLEAN_FLAGS.has(key)) { flags[key] = true; continue; }
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('-')) { flags[key] = next; i++; }
      else flags[key] = true;
      continue;
    }
    positional.push(arg);
  }
  return { positional, flags };
}

const HELP = `ReadmeForge ${PKG.version} — 开源项目 README 生成与优化工具

用法:
  readmeforge <命令> [目录] [选项]

命令:
  studio [dir]       启动本地工作台：解析项目、实时预览、徽章/架构图/许可证、导出
  analyze [dir]      分析项目目录，输出识别到的技术栈与命令（--json 输出 JSON）
  generate [dir]     生成 README（中/英）、LICENSE、配置与架构图文件
  check [dir]        检查现有 README 的质量并给出改进建议
  license [id]       打印或导出开源许可证全文（--list 查看全部支持项）
  help               显示本帮助
  version            显示版本号

常用选项:
  --name <name>        覆盖项目名称
  --tagline <text>     覆盖一句话定位
  --author <name>      LICENSE 版权持有人
  --year <year>        年份
  --license <id>       许可证：MIT, Apache-2.0, BSD-3-Clause, ISC, GPL-3.0, MPL-2.0, Unlicense
  --lang <zh|en|both>  单中文 / 单英文 / 中英双语（both 时 README.md 为主语言）
  --repo <url>         仓库地址（用于 clone 命令与动态徽章）
  --out <dir>          generate / license 的输出目录
  --force, -f          覆盖已存在的文件（覆盖前自动备份到 .readmeforge/backups）
  --dry-run            generate 时只预览将写入的文件
  --stdout             generate 时把主 README 输出到终端
  --port <n>           studio 端口（默认 4321，被占用时自动递增）
  --no-open            studio 启动后不自动打开浏览器
  --json, --min <n>    analyze / check 的机器可读输出与最低分数阈值

示例:
  readmeforge studio .
  readmeforge analyze . --json
  readmeforge generate . --lang both --license MIT
  readmeforge generate . --force --dry-run
  readmeforge check . --min 90
  readmeforge license MIT --author "Jane Doe" --out ./LICENSE
`;

function printAnalysis(analysis, project) {
  const a = analysis;
  const lines = [];
  lines.push(`项目名称    ${a.name}${a.version ? ` v${a.version}` : ''}`);
  lines.push(`项目类型    ${a.kindLabel ? a.kindLabel.zh : a.kind}`);
  lines.push(`项目目录    ${a.root}`);
  lines.push(`技术生态    ${a.ecosystem}${a.runtime ? ` · ${a.runtime}` : ''}${a.packageManager ? ` · ${a.packageManager}` : ''}`);
  if (a.languages.length) {
    lines.push(`主要语言    ${a.languages.slice(0, 4).map(l => `${l.name} ${l.pct}%`).join(' · ')}`);
  }
  if (a.frameworks.length) lines.push(`框架/工具   ${a.frameworks.map(f => f.name).join(' · ')}`);
  if (a.requirement) lines.push(`环境要求    ${a.requirement}`);
  if (a.commands.install.length) lines.push(`安装        ${a.commands.install.join(' && ')}`);
  if (a.commands.dev.length) lines.push(`启动        ${a.commands.dev.join(' && ')}`);
  if (a.commands.build.length) lines.push(`构建        ${a.commands.build.join(' && ')}`);
  if (a.commands.test.length) lines.push(`测试        ${a.commands.test.join(' && ')}`);
  if (a.entryPoints.length) lines.push(`入口        ${a.entryPoints.join(', ')}`);
  const k = a.keyFiles;
  const signals = [];
  if (k.hasTests) signals.push('测试');
  if (k.hasCI) signals.push(`CI(${k.ciWorkflow})`);
  if (k.docker) signals.push('Docker');
  if (k.readme) signals.push(`README(${k.readme})`);
  if (k.license || a.license) signals.push(`License(${a.license || k.licenseDetected || '未知'})`);
  if (signals.length) lines.push(`仓库信号    ${signals.join(' · ')}`);
  lines.push(`文件统计    ${a.stats.files} 个文件（${a.stats.sourceFiles} 个源码文件，${a.stats.directories} 个目录）`);
  if (a.modules.length) lines.push(`识别模块    ${a.modules.map(m => `${m.label.zh}(${m.path})`).join(' · ')}`);
  if (project.configSource) lines.push(`配置文件    ${project.configSource}`);
  if (project.warnings && project.warnings.length) lines.push(`提示        ${project.warnings.join('；')}`);
  console.log(lines.join('\n'));
}

async function cmdStudio(positional, flags) {
  const root = path.resolve(positional[1] || '.');
  const port = flags.port ? Number(flags.port) : 4321;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('端口号无效，应为 1–65535 的整数。');
    process.exitCode = 1;
    return;
  }
  const studio = await startStudio({ root, port, open: flags.open !== false });
  console.log('');
  console.log(`  ReadmeForge Studio ${PKG.version}`);
  console.log(`  本地地址  ${studio.url}`);
  console.log(`  项目目录  ${studio.state.root}`);
  console.log('  按 Ctrl+C 停止服务');
  console.log('');
  const shutdown = async () => {
    try { await studio.close(); } catch { /* ignore */ }
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

function cmdAnalyze(positional, flags) {
  const root = path.resolve(positional[1] || '.');
  const project = loadProject(root);
  if (flags.json) {
    console.log(JSON.stringify({ ...safePublicAnalysis(project.analysis), configSource: project.configSource, warnings: project.warnings }, null, 2));
  } else {
    printAnalysis(project.analysis, project);
  }
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(1)} KB`;
}

function cmdGenerate(positional, flags) {
  const root = path.resolve(positional[1] || '.');
  const overrides = {};
  for (const key of ['name', 'tagline', 'description', 'author', 'year', 'homepage']) {
    if (typeof flags[key] === 'string') overrides[key] = flags[key];
  }
  if (typeof flags.license === 'string') {
    const id = normalizeLicenseId(flags.license);
    if (!id) { console.error(`不支持的许可证: ${flags.license}。可选：${LICENSE_CATALOG.map(l => l.id).join(', ')}`); process.exitCode = 1; return; }
    overrides.license = id;
  }
  if (typeof flags.repo === 'string') overrides.repoUrl = flags.repo;
  if (typeof flags.repoUrl === 'string') overrides.repoUrl = flags.repoUrl;
  if (typeof flags.lang === 'string') {
    if (flags.lang === 'zh') { overrides.languageMode = 'zh'; overrides.primaryLanguage = 'zh'; }
    else if (flags.lang === 'en') { overrides.languageMode = 'en'; overrides.primaryLanguage = 'en'; }
    else if (flags.lang === 'both' || flags.lang === 'bilingual') { overrides.languageMode = 'bilingual'; }
    else { console.error('--lang 仅支持 zh、en 或 both。'); process.exitCode = 1; return; }
  }
  const project = loadProject(root, { config: overrides });
  const result = project.result;

  if (flags.stdout) {
    process.stdout.write(result.docs[result.layout.primary]);
    return;
  }

  const outDir = flags.out ? path.resolve(process.cwd(), String(flags.out)) : root;
  fs.mkdirSync(outDir, { recursive: true });
  let records = result.files.slice();
  const configDest = path.join(outDir, 'readmeforge.config.json');
  const configKept = fs.existsSync(configDest) && !flags['write-config'];
  if (configKept) records = records.filter(r => r.path !== 'readmeforge.config.json');

  if (flags['dry-run']) {
    console.log(`预览（不会写入文件）— 输出目录: ${outDir}`);
    for (const r of records) {
      const exists = fs.existsSync(path.join(outDir, r.path));
      const state = exists ? (flags.force ? '将覆盖并备份' : '已存在，将跳过') : '将新建';
      console.log(`  ${r.path.padEnd(30)} ${formatBytes(Buffer.byteLength(r.content, 'utf8')).padStart(8)}  ${state}`);
    }
    if (configKept) console.log('  readmeforge.config.json        已存在，保持不变（加 --write-config 可写入快照）');
    console.log(`质量评分: ${result.quality.score} / 100（${result.quality.grade}）`);
    return;
  }

  const report = writeGeneratedFiles(outDir, records, { force: Boolean(flags.force), backup: true });
  console.log(`ReadmeForge 生成完成 — 输出目录: ${outDir}`);
  for (const r of records) {
    const size = formatBytes(Buffer.byteLength(r.content, 'utf8'));
    if (report.written.includes(r.path)) {
      const overwritten = report.backups.includes(r.path);
      console.log(`  ${overwritten ? '=' : '+'} ${r.path.padEnd(30)} ${size.padStart(8)}  ${overwritten ? '已覆盖（原文件已备份）' : '已写入'}`);
    }
  }
  for (const s of report.skipped) console.log(`  - ${s.path.padEnd(30)} 已存在，跳过（使用 --force 覆盖）`);
  if (configKept) console.log('  · readmeforge.config.json        已存在，保持不变（加 --write-config 可写入快照）');
  if (report.backupDir) console.log(`原文件备份: ${report.backupDir}`);
  console.log(`质量评分: ${result.quality.score} / 100（${result.quality.grade}）`);
  const notPassed = result.quality.checks.filter(c => c.status !== 'pass');
  if (notPassed.length) {
    console.log('可继续优化:');
    for (const c of notPassed) console.log(`  [${c.status === 'warn' ? '提示' : '待办'}] ${c.title}：${c.fix}`);
  }
  console.log(`下一步: readmeforge studio ${root === process.cwd() ? '.' : outDir}`);
}

function cmdCheck(positional, flags) {
  const root = path.resolve(positional[1] || '.');
  const project = loadProject(root);
  const layout = project.result.layout;
  const docs = { zh: '', en: '' };
  let file = null;
  let primaryText = null;
  if (typeof flags.file === 'string') {
    file = path.resolve(process.cwd(), flags.file);
    if (!fs.existsSync(file)) { console.error(`文件不存在: ${file}`); process.exitCode = 1; return; }
    primaryText = fs.readFileSync(file, 'utf8');
  } else {
    const readmePath = path.join(root, 'README.md');
    if (!fs.existsSync(readmePath)) {
      console.error('未找到 README.md。可以先运行 `readmeforge generate .` 生成一份，再执行检查。');
      process.exitCode = 1;
      return;
    }
    file = readmePath;
    primaryText = fs.readFileSync(readmePath, 'utf8');
  }
  docs[layout.primary] = primaryText;
  if (layout.secondary) {
    const otherFile = path.join(root, layout.names[layout.secondary]);
    if (fs.existsSync(otherFile)) docs[layout.secondary] = fs.readFileSync(otherFile, 'utf8');
  }
  const check = checkWithConfig(project.analysis, project.result.config, docs, project.analysis.filePaths || []);
  const q = check.quality;
  if (flags.json) {
    console.log(JSON.stringify({ ok: true, file: path.relative(root, file).replace(/\\/g, '/'), score: q.score, grade: q.grade, counts: q.counts, checks: q.checks }, null, 2));
  } else {
    console.log(`ReadmeForge 质量报告 — ${path.relative(root, file).replace(/\\/g, '/') || file}`);
    console.log(`评分: ${q.score} / 100  等级: ${q.grade}   通过 ${q.counts.pass} · 提示 ${q.counts.warn} · 待改进 ${q.counts.fail}`);
    console.log('');
    for (const c of q.checks) {
      const tag = c.status === 'pass' ? 'PASS' : c.status === 'warn' ? 'WARN' : 'FAIL';
      console.log(`[${tag}] ${c.title} (${c.earned}/${c.weight}) — ${c.detail}`);
      if (c.status !== 'pass' && c.fix) console.log(`       建议: ${c.fix}`);
    }
  }
  if (flags.min !== undefined && flags.min !== true) {
    const min = Number(flags.min);
    if (!Number.isFinite(min)) { console.error('--min 需要是数字，例如 --min 90'); process.exitCode = 1; return; }
    if (q.score < min) {
      if (!flags.json) console.error(`\n评分 ${q.score} 低于阈值 ${min}。`);
      process.exitCode = 1;
    }
  }
}

function cmdLicense(positional, flags) {
  const arg = positional[1];
  if (flags.list || arg === 'list') {
    console.log('支持的许可证：');
    for (const l of LICENSE_CATALOG) console.log(`  ${l.id.padEnd(14)} ${l.name.padEnd(28)} ${l.summary}`);
    return;
  }
  const id = normalizeLicenseId(arg || 'MIT');
  if (!id) { console.error(`不支持的许可证: ${arg}。可选：${LICENSE_CATALOG.map(l => l.id).join(', ')}`); process.exitCode = 1; return; }
  const lic = buildLicense({
    license: id, year: flags.year || new Date().getFullYear(),
    author: flags.author || flags.project || 'the author', name: flags.project || 'Project'
  });
  if (typeof flags.out === 'string') {
    const outFile = path.resolve(process.cwd(), flags.out);
    const isDir = fs.existsSync(outFile) && fs.statSync(outFile).isDirectory();
    const dest = isDir ? path.join(outFile, 'LICENSE') : outFile;
    if (fs.existsSync(dest) && !flags.force) {
      console.error(`文件已存在: ${dest}（使用 --force 覆盖，或加 --out 指定其他路径）`);
      process.exitCode = 1;
      return;
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, lic.text, 'utf8');
    console.log(`已写入 ${dest}（${lic.name}，版权：${lic.year} ${lic.author}）`);
  } else {
    process.stdout.write(lic.text);
  }
}

async function run(argv) {
  const { positional, flags } = parseArgv(argv);
  if (flags.version && !positional.length) { console.log(PKG.version); return; }
  const cmd = positional[0] || 'help';
  if (cmd === 'help' || flags.help) { console.log(HELP); return; }
  if (cmd === 'version') { console.log(PKG.version); return; }
  try {
    if (cmd === 'studio') { await cmdStudio(positional, flags); return; }
    if (cmd === 'analyze') { cmdAnalyze(positional, flags); return; }
    if (cmd === 'generate' || cmd === 'init') { cmdGenerate(positional, flags); return; }
    if (cmd === 'check') { cmdCheck(positional, flags); return; }
    if (cmd === 'license') { cmdLicense(positional, flags); return; }
    console.error(`未知命令: ${cmd}\n`);
    console.log(HELP);
    process.exitCode = 2;
  } catch (err) {
    console.error(`错误: ${err && err.message ? err.message : err}`);
    process.exitCode = 1;
  }
}

module.exports = { run, parseArgv };
