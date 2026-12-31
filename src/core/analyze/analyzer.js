'use strict';

const fs = require('fs');
const path = require('path');

const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.hg', '.svn', 'dist', 'build', 'out', 'coverage', '.next', '.nuxt',
  '.output', '.cache', '.turbo', '.parcel-cache', '.svelte-kit', 'target', 'vendor', '__pycache__',
  '.venv', 'venv', 'env', '.pytest_cache', '.mypy_cache', '.ruff_cache', '.tox', '.idea', '.vscode',
  '.gradle', '.dart_tool', 'Pods', 'DerivedData', 'bower_components', 'jspm_packages', '.terraform',
  '.readmeforge', '.DS_Store', 'tmp', 'temp', '.tmp'
]);

const EXT_LANG = {
  '.js': ['JavaScript', '#f1e05a'], '.mjs': ['JavaScript', '#f1e05a'], '.cjs': ['JavaScript', '#f1e05a'],
  '.jsx': ['JavaScript', '#f1e05a'], '.ts': ['TypeScript', '#3178c6'], '.tsx': ['TypeScript', '#3178c6'],
  '.mts': ['TypeScript', '#3178c6'], '.cts': ['TypeScript', '#3178c6'],
  '.py': ['Python', '#3572A5'], '.pyi': ['Python', '#3572A5'], '.go': ['Go', '#00ADD8'],
  '.rs': ['Rust', '#dea584'], '.java': ['Java', '#b07219'], '.kt': ['Kotlin', '#A97BFF'], '.kts': ['Kotlin', '#A97BFF'],
  '.swift': ['Swift', '#F05138'], '.rb': ['Ruby', '#701516'], '.php': ['PHP', '#4F5D95'],
  '.cs': ['C#', '#178600'], '.c': ['C', '#555555'], '.h': ['C', '#555555'], '.cpp': ['C++', '#f34b7d'],
  '.cc': ['C++', '#f34b7d'], '.cxx': ['C++', '#f34b7d'], '.hpp': ['C++', '#f34b7d'], '.hh': ['C++', '#f34b7d'],
  '.vue': ['Vue', '#41b883'], '.svelte': ['Svelte', '#ff3e00'], '.dart': ['Dart', '#00B4AB'],
  '.lua': ['Lua', '#000080'], '.ex': ['Elixir', '#6e4a7e'], '.exs': ['Elixir', '#6e4a7e'],
  '.scala': ['Scala', '#c22d40'], '.r': ['R', '#198CE7'], '.sol': ['Solidity', '#AA6746'],
  '.sh': ['Shell', '#89e051'], '.bash': ['Shell', '#89e051'], '.zsh': ['Shell', '#89e051'],
  '.ps1': ['PowerShell', '#012456'], '.sql': ['SQL', '#e38c00'], '.html': ['HTML', '#e34c26'],
  '.htm': ['HTML', '#e34c26'], '.css': ['CSS', '#563d7c'], '.scss': ['SCSS', '#c6538c'],
  '.sass': ['Sass', '#a53b70'], '.less': ['Less', '#1d365d'], '.groovy': ['Groovy', '#4298b8'],
  '.pl': ['Perl', '#0298c3'], '.zig': ['Zig', '#ec915c'], '.nim': ['Nim', '#ffc200'],
  '.clj': ['Clojure', '#db5855'], '.hs': ['Haskell', '#5e5086'], '.ml': ['OCaml', '#3be133'],
  '.fs': ['F#,', '#b845fc'], '.vb': ['Visual Basic', '#945db7'], '.m': ['Objective-C', '#438eff'],
  '.mm': ['Objective-C++', '#6866fb'], '.jl': ['Julia', '#a270ba'], '.v': ['V', '#4f87c4']
};
delete EXT_LANG['.fs'];
EXT_LANG['.fs'] = ['F#', '#b845fc'];

const SOURCE_EXTS = new Set(Object.keys(EXT_LANG));

const NODE_FRAMEWORKS = [
  { name: 'Next.js', category: 'framework', match: ['next'] },
  { name: 'Nuxt', category: 'framework', match: ['nuxt'] },
  { name: 'Astro', category: 'framework', match: ['astro'] },
  { name: 'Remix', category: 'framework', match: ['@remix-run/react', '@remix-run/node'] },
  { name: 'SvelteKit', category: 'framework', match: ['@sveltejs/kit'] },
  { name: 'Angular', category: 'framework', match: ['@angular/core'] },
  { name: 'React', category: 'ui', match: ['react'] },
  { name: 'Vue', category: 'ui', match: ['vue'] },
  { name: 'Svelte', category: 'ui', match: ['svelte'] },
  { name: 'Solid', category: 'ui', match: ['solid-js'] },
  { name: 'Vite', category: 'tooling', match: ['vite'] },
  { name: 'Express', category: 'framework', match: ['express'] },
  { name: 'Fastify', category: 'framework', match: ['fastify'] },
  { name: 'Koa', category: 'framework', match: ['koa'] },
  { name: 'NestJS', category: 'framework', match: ['@nestjs/core'] },
  { name: 'Hono', category: 'framework', match: ['hono'] },
  { name: 'Electron', category: 'desktop', match: ['electron'] },
  { name: 'Tauri', category: 'desktop', match: ['@tauri-apps/api', '@tauri-apps/cli'] },
  { name: 'React Native', category: 'mobile', match: ['react-native'] },
  { name: 'Expo', category: 'mobile', match: ['expo'] },
  { name: 'Tailwind CSS', category: 'styling', match: ['tailwindcss'] },
  { name: 'TypeScript', category: 'language', match: ['typescript'] },
  { name: 'Jest', category: 'testing', match: ['jest'] },
  { name: 'Vitest', category: 'testing', match: ['vitest'] },
  { name: 'Mocha', category: 'testing', match: ['mocha'] },
  { name: 'Playwright', category: 'testing', match: ['@playwright/test', 'playwright'] },
  { name: 'Commander.js', category: 'cli', match: ['commander'] },
  { name: 'Yargs', category: 'cli', match: ['yargs'] },
  { name: 'Prisma', category: 'database', match: ['prisma', '@prisma/client'] },
  { name: 'Drizzle ORM', category: 'database', match: ['drizzle-orm'] },
  { name: 'Mongoose', category: 'database', match: ['mongoose'] }
];

const PY_FRAMEWORKS = [
  { name: 'FastAPI', category: 'framework', match: ['fastapi'] },
  { name: 'Django', category: 'framework', match: ['django'] },
  { name: 'Flask', category: 'framework', match: ['flask'] },
  { name: 'Streamlit', category: 'ui', match: ['streamlit'] },
  { name: 'Gradio', category: 'ui', match: ['gradio'] },
  { name: 'PyTorch', category: 'ai', match: ['torch', 'pytorch'] },
  { name: 'TensorFlow', category: 'ai', match: ['tensorflow'] },
  { name: 'scikit-learn', category: 'ai', match: ['scikit-learn', 'sklearn'] },
  { name: 'Pandas', category: 'data', match: ['pandas'] },
  { name: 'NumPy', category: 'data', match: ['numpy'] },
  { name: 'Transformers', category: 'ai', match: ['transformers'] },
  { name: 'LangChain', category: 'ai', match: ['langchain'] },
  { name: 'OpenAI SDK', category: 'ai', match: ['openai'] },
  { name: 'SQLAlchemy', category: 'database', match: ['sqlalchemy'] },
  { name: 'Pydantic', category: 'library', match: ['pydantic'] },
  { name: 'Celery', category: 'tooling', match: ['celery'] },
  { name: 'Uvicorn', category: 'tooling', match: ['uvicorn'] },
  { name: 'pytest', category: 'testing', match: ['pytest'] },
  { name: 'Click', category: 'cli', match: ['click'] },
  { name: 'Typer', category: 'cli', match: ['typer'] },
  { name: 'Rich', category: 'tooling', match: ['rich'] },
  { name: 'HTTPX', category: 'library', match: ['httpx'] },
  { name: 'Requests', category: 'library', match: ['requests'] }
];

const GO_FRAMEWORKS = [
  { name: 'Gin', category: 'framework', match: ['github.com/gin-gonic/gin'] },
  { name: 'Echo', category: 'framework', match: ['github.com/labstack/echo'] },
  { name: 'Fiber', category: 'framework', match: ['github.com/gofiber/fiber'] },
  { name: 'Chi', category: 'framework', match: ['github.com/go-chi/chi'] },
  { name: 'Gorilla Mux', category: 'framework', match: ['github.com/gorilla/mux'] },
  { name: 'Cobra', category: 'cli', match: ['github.com/spf13/cobra'] },
  { name: 'Viper', category: 'tooling', match: ['github.com/spf13/viper'] },
  { name: 'GORM', category: 'database', match: ['gorm.io/gorm'] },
  { name: 'Testify', category: 'testing', match: ['github.com/stretchr/testify'] }
];

const RUST_FRAMEWORKS = [
  { name: 'Axum', category: 'framework', match: ['axum'] },
  { name: 'Actix Web', category: 'framework', match: ['actix-web'] },
  { name: 'Rocket', category: 'framework', match: ['rocket'] },
  { name: 'Warp', category: 'framework', match: ['warp'] },
  { name: 'Tokio', category: 'tooling', match: ['tokio'] },
  { name: 'Clap', category: 'cli', match: ['clap'] },
  { name: 'Serde', category: 'library', match: ['serde'] },
  { name: 'Tauri', category: 'desktop', match: ['tauri'] },
  { name: 'Bevy', category: 'framework', match: ['bevy'] }
];

const JVM_FRAMEWORKS = [
  { name: 'Spring Boot', category: 'framework', match: ['spring-boot'] },
  { name: 'Quarkus', category: 'framework', match: ['quarkus'] },
  { name: 'JUnit', category: 'testing', match: ['junit'] },
  { name: 'Android', category: 'mobile', match: ['android'] }
];

const RUBY_FRAMEWORKS = [
  { name: 'Rails', category: 'framework', match: ['rails'] },
  { name: 'Sinatra', category: 'framework', match: ['sinatra'] },
  { name: 'RSpec', category: 'testing', match: ['rspec'] },
  { name: 'Sidekiq', category: 'tooling', match: ['sidekiq'] },
  { name: 'Jekyll', category: 'tooling', match: ['jekyll'] }
];

const PHP_FRAMEWORKS = [
  { name: 'Laravel', category: 'framework', match: ['laravel/framework'] },
  { name: 'Symfony', category: 'framework', match: ['symfony/framework-bundle'] },
  { name: 'Slim', category: 'framework', match: ['slim/slim'] },
  { name: 'PHPUnit', category: 'testing', match: ['phpunit/phpunit'] }
];

const DART_FRAMEWORKS = [
  { name: 'Flutter', category: 'mobile', match: ['flutter'] },
  { name: 'Provider', category: 'library', match: ['provider'] },
  { name: 'Riverpod', category: 'library', match: ['flutter_riverpod', 'riverpod'] },
  { name: 'Dio', category: 'library', match: ['dio'] }
];

const LICENSE_BY_SPDX = {
  'MIT': 'MIT', 'MIT OR Apache-2.0': 'MIT', 'Apache-2.0': 'Apache-2.0', 'Apache 2.0': 'Apache-2.0',
  'BSD-3-Clause': 'BSD-3-Clause', 'BSD-3': 'BSD-3-Clause', 'ISC': 'ISC',
  'GPL-3.0': 'GPL-3.0', 'GPL-3.0-only': 'GPL-3.0', 'GPL-3.0-or-later': 'GPL-3.0', 'GPLv3': 'GPL-3.0',
  'MPL-2.0': 'MPL-2.0', 'Unlicense': 'Unlicense', 'The Unlicense': 'Unlicense'
};

const KIND_LABELS = {
  cli: { zh: '命令行工具', en: 'CLI tool' },
  'web-app': { zh: 'Web 应用', en: 'Web app' },
  api: { zh: 'API 服务', en: 'API service' },
  library: { zh: '开发库', en: 'Library' },
  desktop: { zh: '桌面应用', en: 'Desktop app' },
  mobile: { zh: '移动应用', en: 'Mobile app' },
  monorepo: { zh: 'Monorepo', en: 'Monorepo' },
  generic: { zh: '开源项目', en: 'Open source project' }
};

const ECOSYSTEM_LABELS = {
  node: { runtime: 'Node.js', defaultReq: 'Node.js >= 18' },
  python: { runtime: 'Python', defaultReq: 'Python >= 3.9' },
  go: { runtime: 'Go', defaultReq: 'Go >= 1.20' },
  rust: { runtime: 'Rust', defaultReq: 'Rust (stable)' },
  java: { runtime: 'Java', defaultReq: 'JDK 17+' },
  ruby: { runtime: 'Ruby', defaultReq: 'Ruby >= 3.0' },
  php: { runtime: 'PHP', defaultReq: 'PHP >= 8.1' },
  dotnet: { runtime: '.NET', defaultReq: '.NET 8 SDK' },
  dart: { runtime: 'Dart', defaultReq: 'Dart >= 3.0' },
  swift: { runtime: 'Swift', defaultReq: 'Swift >= 5.9' },
  c: { runtime: 'C/C++', defaultReq: null },
  unknown: { runtime: null, defaultReq: null }
};

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function fileExists(root, rel) {
  try {
    return fs.statSync(path.join(root, rel)).isFile();
  } catch {
    return false;
  }
}

function readText(root, rel, maxBytes = 400000) {
  try {
    const full = path.join(root, rel);
    const stat = fs.statSync(full);
    if (!stat.isFile()) return '';
    const fd = fs.openSync(full, 'r');
    const buf = Buffer.alloc(Math.min(stat.size, maxBytes));
    fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    return buf.toString('utf8');
  } catch {
    return '';
  }
}

function walk(root, opts) {
  const maxFiles = opts.maxFiles || 8000;
  const files = [];
  let skipped = 0;
  let dirs = 0;
  const stack = [{ dir: root, rel: '' }];
  while (stack.length) {
    const cur = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(cur.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      const rel = cur.rel ? `${cur.rel}/${ent.name}` : ent.name;
      if (ent.isSymbolicLink()) { skipped++; continue; }
      if (ent.isDirectory()) {
        if (IGNORE_DIRS.has(ent.name)) { skipped++; continue; }
        dirs++;
        stack.push({ dir: path.join(cur.dir, ent.name), rel });
      } else if (ent.isFile()) {
        if (files.length >= maxFiles) { skipped++; continue; }
        let size = 0;
        try { size = fs.statSync(path.join(cur.dir, ent.name)).size; } catch { /* ignore */ }
        const ext = path.extname(ent.name).toLowerCase();
        files.push({ path: rel, size, ext, base: path.basename(ent.name) });
      }
    }
  }
  files.sort((a, b) => a.path.localeCompare(b.path));
  return { files, skipped, dirs };
}

function parseAuthor(author) {
  if (!author) return '';
  if (typeof author === 'object') return String(author.name || '').trim();
  return String(author).replace(/\s*<[^>]*>/g, '').replace(/\s*\([^)]*\)/g, '').trim();
}

function normalizeRepoUrl(input) {
  if (!input) return '';
  let s = typeof input === 'object' ? (input.url || input.web || '') : String(input);
  s = String(s).trim();
  if (!s) return '';
  s = s.replace(/^git\+/, '').replace(/^git:\/\//, 'https://').replace(/^ssh:\/\/git@/, 'https://');
  s = s.replace(/^git@([^:]+):/, 'https://$1/');
  s = s.replace(/^github:([^/]+\/[^/]+)$/, 'https://github.com/$1');
  s = s.replace(/\.git$/, '').replace(/\/+$/, '');
  if (/^(github\.com|gitlab\.com|bitbucket\.org|codeberg\.org)\//i.test(s)) s = `https://${s}`;
  if (!/^https?:\/\//i.test(s)) {
    if (/^[\w.-]+\/[\w.-]+$/.test(s)) s = `https://github.com/${s}`;
    else return '';
  }
  return s;
}

function detectLicenseFromText(text) {
  if (!text) return null;
  const head = text.slice(0, 6000);
  if (/MIT License/i.test(head) || /Permission is hereby granted, free of charge/i.test(head)) return 'MIT';
  if (/Apache License,?\s*Version 2\.0/i.test(head) || /Apache License\s+Version 2\.0/i.test(head)) return 'Apache-2.0';
  if (/GNU GENERAL PUBLIC LICENSE\s+Version 3/i.test(head)) return 'GPL-3.0';
  if (/Mozilla Public License,?\s*(Version|v\.)\s*2\.0/i.test(head)) return 'MPL-2.0';
  if (/BSD 3-Clause/i.test(head) || (/Redistribution and use in source and binary forms/i.test(head) && /Neither the name/i.test(head))) return 'BSD-3-Clause';
  if (/ISC License/i.test(head) || /Permission to use, copy, modify, and\/or distribute this software/i.test(head)) return 'ISC';
  if (/free and unencumbered software released into the public domain/i.test(head)) return 'Unlicense';
  return null;
}

function detectFrameworks(depNames, table) {
  const set = new Set(depNames.map(d => String(d).toLowerCase()));
  const out = [];
  for (const fw of table) {
    if (fw.match.some(m => set.has(m.toLowerCase()) || [...set].some(d => d.startsWith(m.toLowerCase() + '/')))) {
      out.push({ name: fw.name, category: fw.category });
    }
  }
  return out;
}

function parsePyProject(text) {
  const result = { name: '', version: '', description: '', requiresPython: '', dependencies: [], poetry: false, urls: {} };
  if (!text) return result;
  const projectBlock = (text.match(/\[project\]([\s\S]*?)(?=\n\[|$)/) || [])[1] || '';
  const poetryBlock = (text.match(/\[tool\.poetry\]([\s\S]*?)(?=\n\[|$)/) || [])[1] || '';
  const pick = (block, key) => {
    const m = block.match(new RegExp(`^\\s*${key}\\s*=\\s*["']([^"']+)["']`, 'm'));
    return m ? m[1] : '';
  };
  result.name = pick(projectBlock, 'name') || pick(poetryBlock, 'name');
  result.version = pick(projectBlock, 'version') || pick(poetryBlock, 'version');
  result.description = pick(projectBlock, 'description') || pick(poetryBlock, 'description');
  result.requiresPython = pick(projectBlock, 'requires-python') || pick(poetryBlock, 'python');
  result.poetry = Boolean(poetryBlock);
  const depsBlock = (projectBlock.match(/dependencies\s*=\s*\[([\s\S]*?)\]/) || [])[1] || '';
  for (const m of depsBlock.matchAll(/["']([A-Za-z0-9_.\-\[\]]+)/g)) {
    result.dependencies.push(m[1].split('[')[0].toLowerCase());
  }
  if (result.poetry) {
    const poetryDeps = (text.match(/\[tool\.poetry\.dependencies\]([\s\S]*?)(?=\n\[|$)/) || [])[1] || '';
    for (const m of poetryDeps.matchAll(/^\s*([A-Za-z0-9_.\-]+)\s*=/gm)) {
      if (m[1].toLowerCase() !== 'python') result.dependencies.push(m[1].toLowerCase());
    }
  }
  const urlsBlock = (text.match(/\[project\.urls\]([\s\S]*?)(?=\n\[|$)/) || [])[1] || '';
  for (const m of urlsBlock.matchAll(/^\s*([A-Za-z0-9_\-]+)\s*=\s*["']([^"']+)["']/gm)) {
    result.urls[m[1].toLowerCase()] = m[2];
  }
  return result;
}

function parseCargoToml(text) {
  const out = { name: '', version: '', description: '', deps: [] };
  if (!text) return out;
  const pkgBlock = (text.match(/\[package\]([\s\S]*?)(?=\n\[|$)/) || [])[1] || '';
  const pick = (key) => {
    const m = pkgBlock.match(new RegExp(`^\\s*${key}\\s*=\\s*["']([^"']+)["']`, 'm'));
    return m ? m[1] : '';
  };
  out.name = pick('name');
  out.version = pick('version');
  out.description = pick('description');
  const depBlocks = text.match(/\[(?:workspace\.)?(?:dev-|build-)?dependencies\]([\s\S]*?)(?=\n\[|$)/g) || [];
  for (const block of depBlocks) {
    for (const m of block.matchAll(/^\s*([A-Za-z0-9_\-]+)\s*=/gm)) out.deps.push(m[1].toLowerCase());
  }
  return out;
}

function parseGoMod(text) {
  const out = { module: '', go: '', deps: [] };
  if (!text) return out;
  const mod = text.match(/^\s*module\s+(\S+)/m);
  if (mod) out.module = mod[1].replace(/^["']|["']$/g, '');
  const gov = text.match(/^\s*go\s+([\d.]+)/m);
  if (gov) out.go = gov[1];
  const reqBlocks = text.match(/require\s*\(([\s\S]*?)\)/g) || [];
  for (const block of reqBlocks) {
    for (const m of block.matchAll(/^\s*([^\s()]+)\s+v[\w.+-]+/gm)) out.deps.push(m[1]);
  }
  for (const m of text.matchAll(/^\s*require\s+([^\s(]+)\s+v[\w.+-]+/gm)) out.deps.push(m[1]);
  return out;
}

function parseSimpleToml(text, section) {
  const block = (text.match(new RegExp(`\\[${section.replace('.', '\\.')}\\]([\\s\\S]*?)(?=\\n\\[|$)`)) || [])[1] || '';
  const pick = (key) => {
    const m = block.match(new RegExp(`^\\s*${key}\\s*=\\s*["']([^"']+)["']`, 'm'));
    return m ? m[1] : '';
  };
  return pick;
}

function detectGitRemote(root) {
  const text = readText(root, '.git/config');
  if (!text) return '';
  const m = text.match(/\[remote "origin"\][\s\S]*?url\s*=\s*(.+)/);
  return m ? m[1].trim() : '';
}

function computeLanguages(files) {
  const map = new Map();
  let sourceFiles = 0;
  let sourceBytes = 0;
  for (const f of files) {
    const info = EXT_LANG[f.ext];
    if (!info) continue;
    const rec = map.get(info[0]) || { name: info[0], color: info[1], files: 0, bytes: 0 };
    rec.files++;
    rec.bytes += Math.max(f.size, 1);
    map.set(info[0], rec);
    sourceFiles++;
    sourceBytes += Math.max(f.size, 1);
  }
  const languages = [...map.values()].sort((a, b) => b.bytes - a.bytes || b.files - a.files);
  for (const l of languages) l.pct = sourceBytes ? Math.round((l.bytes / sourceBytes) * 1000) / 10 : 0;
  return { languages, sourceFiles, sourceBytes };
}

const MODULE_SKIP = /^(test|tests|__tests__|spec|specs|docs?|examples?|samples?|demo|demos|assets|images?|img|static|public|dist|build|out|coverage|scripts?|bin|fixtures?|__fixtures__|mocks?|benchmarks?|e2e|vendor|third_party|locales?|i18n)$/i;
const CONTAINERS = new Set(['src', 'lib', 'packages', 'apps', 'cmd', 'internal', 'pkg', 'app', 'modules', 'server', 'client']);
const SPLIT_CONTAINERS = new Set(['core', 'engine', 'modules', 'features', 'libs']);

const MODULE_LABELS = {
  web: { zh: 'Web 工作台', en: 'Web Studio' },
  frontend: { zh: '前端界面', en: 'Frontend' },
  client: { zh: '客户端', en: 'Client' },
  ui: { zh: 'UI 组件', en: 'UI Components' },
  components: { zh: 'UI 组件', en: 'UI Components' },
  pages: { zh: '页面路由', en: 'Pages' },
  views: { zh: '视图层', en: 'Views' },
  studio: { zh: 'Studio 工作台', en: 'Studio' },
  cli: { zh: 'CLI 命令行', en: 'CLI' },
  commands: { zh: '命令实现', en: 'Commands' },
  server: { zh: '本地服务', en: 'Local Server' },
  backend: { zh: '后端服务', en: 'Backend' },
  api: { zh: 'API 接口', en: 'API Layer' },
  routes: { zh: '路由层', en: 'Routes' },
  controllers: { zh: '控制器', en: 'Controllers' },
  services: { zh: '业务服务', en: 'Services' },
  middleware: { zh: '中间件', en: 'Middleware' },
  core: { zh: '核心引擎', en: 'Core Engine' },
  engine: { zh: '核心引擎', en: 'Engine' },
  analyze: { zh: '项目解析器', en: 'Project Analyzer' },
  analyzer: { zh: '项目解析器', en: 'Project Analyzer' },
  parser: { zh: '解析器', en: 'Parser' },
  generate: { zh: '文档生成器', en: 'README Generator' },
  generator: { zh: '生成器', en: 'Generators' },
  generators: { zh: '生成器', en: 'Generators' },
  templates: { zh: '模板库', en: 'Templates' },
  diagram: { zh: '架构图引擎', en: 'Diagram Engine' },
  architecture: { zh: '架构图引擎', en: 'Diagram Engine' },
  check: { zh: '质量检查', en: 'Quality Check' },
  checker: { zh: '质量检查', en: 'Quality Check' },
  quality: { zh: '质量检查', en: 'Quality Check' },
  license: { zh: '许可证模块', en: 'License Module' },
  licenses: { zh: '许可证模块', en: 'License Module' },
  export: { zh: '导出打包', en: 'Exporter' },
  exporter: { zh: '导出打包', en: 'Exporter' },
  db: { zh: '数据库访问', en: 'Database' },
  database: { zh: '数据库访问', en: 'Database' },
  models: { zh: '数据模型', en: 'Data Models' },
  storage: { zh: '存储层', en: 'Storage' },
  store: { zh: '状态存储', en: 'Store' },
  stores: { zh: '状态存储', en: 'Stores' },
  auth: { zh: '认证授权', en: 'Auth' },
  utils: { zh: '工具函数', en: 'Utilities' },
  utils_: { zh: '工具函数', en: 'Utilities' },
  shared: { zh: '公共模块', en: 'Shared' },
  common: { zh: '公共模块', en: 'Common' },
  hooks: { zh: '组合式函数', en: 'Hooks' },
  config: { zh: '配置管理', en: 'Config' },
  plugins: { zh: '插件系统', en: 'Plugins' },
  adapters: { zh: '适配器', en: 'Adapters' },
  workers: { zh: '后台任务', en: 'Workers' },
  jobs: { zh: '任务队列', en: 'Jobs' },
  types: { zh: '类型定义', en: 'Types' }
};

function prettifyName(base) {
  return base.split(/[-_]/).filter(Boolean).map(w => (w.length <= 3 && w === w.toUpperCase() ? w : w[0].toUpperCase() + w.slice(1))).join(' ');
}

function moduleLabel(base) {
  const key = base.toLowerCase();
  if (MODULE_LABELS[key]) return MODULE_LABELS[key];
  const pretty = prettifyName(base);
  return { zh: pretty, en: pretty };
}

const LAYER_INTERFACE = new Set(['web', 'webapp', 'frontend', 'front', 'client', 'ui', 'views', 'pages', 'page', 'components', 'component', 'layouts', 'screens', 'studio', 'cli', 'cmd', 'commands', 'bin', 'tui', 'dashboard', 'admin', 'mobile']);
const LAYER_SERVICE = new Set(['server', 'backend', 'api', 'apis', 'routes', 'route', 'controllers', 'controller', 'handlers', 'handler', 'endpoints', 'middleware', 'services', 'service', 'grpc', 'graphql', 'ws', 'websocket', 'functions', 'resolvers']);
const LAYER_DATA = new Set(['db', 'database', 'models', 'model', 'storage', 'store', 'stores', 'repositories', 'repository', 'schema', 'schemas', 'migrations', 'entities', 'dao', 'data', 'persistence', 'prisma']);
const LAYER_CORE = new Set(['core', 'engine', 'analyzer', 'analyze', 'parser', 'generator', 'generators', 'generate', 'compiler', 'runtime', 'templates', 'renderer', 'diagram', 'architecture', 'check', 'checker', 'quality', 'license', 'licenses', 'exporter', 'export', 'utils', 'util', 'helpers', 'helper', 'shared', 'common', 'lib', 'library', 'modules', 'domain', 'features', 'hooks', 'types', 'config', 'plugins', 'adapters', 'workers', 'jobs', 'services_', 'middlewares']);

function classifyModule(modulePath, kind, deps) {
  const segs = modulePath.toLowerCase().split('/').filter(Boolean);
  const last = segs[segs.length - 1];
  const secondLast = segs.length > 1 ? segs[segs.length - 2] : '';
  if (last === 'app' || last === 'apps') {
    if (kind === 'web-app') return 'interface';
    if (kind === 'api') return 'service';
    return 'core';
  }
  if (last === 'api' || last === 'routes') {
    return 'service';
  }
  if (LAYER_DATA.has(last)) return 'data';
  if (LAYER_SERVICE.has(last)) return 'service';
  if (LAYER_INTERFACE.has(last)) {
    if (last === 'client' && (kind === 'api' || kind === 'library')) return 'service';
    return 'interface';
  }
  if (LAYER_CORE.has(last)) return 'core';
  if (secondLast && LAYER_DATA.has(secondLast)) return 'data';
  if (secondLast && LAYER_SERVICE.has(secondLast)) return 'service';
  if (secondLast && LAYER_CORE.has(secondLast)) return 'core';
  return 'core';
}

function collectModules(files, kind, deps) {
  const sourceFiles = files.filter(f => SOURCE_EXTS.has(f.ext));
  const modules = new Map();

  function addModule(dirPath, displayName) {
    const prefix = dirPath ? dirPath + '/' : '';
    const base = displayName || dirPath.split('/').pop() || 'src';
    if (!dirPath && MODULE_SKIP.test(base)) return;
    if (dirPath && MODULE_SKIP.test(base) && !/\//.test(dirPath)) return;
    let count = 0;
    let bytes = 0;
    for (const f of sourceFiles) {
      if (f.path.startsWith(prefix) && (dirPath || !f.path.includes('/'))) {
        count++;
        bytes += f.size;
      }
    }
    if (!count) return;
    const key = dirPath || '.';
    if (!modules.has(key)) {
      const layer = classifyModule(dirPath || 'root', kind, deps);
      modules.set(key, {
        path: dirPath || '.', base, label: moduleLabel(base), layer, files: 0, bytes: 0, lang: ''
      });
    }
    const m = modules.get(key);
    m.files = count;
    m.bytes = bytes;
  }

  const topDirs = [...new Set(sourceFiles.filter(f => f.path.includes('/')).map(f => f.path.split('/')[0]))];
  const rootFiles = sourceFiles.filter(f => !f.path.includes('/'));

  for (const top of topDirs) {
    if (top === 'bin' || MODULE_SKIP.test(top)) continue;
    if (!CONTAINERS.has(top)) {
      addModule(top, top);
      continue;
    }
    const depth2 = new Set();
    for (const f of sourceFiles) {
      if (!f.path.startsWith(top + '/')) continue;
      const rest = f.path.slice(top.length + 1).split('/');
      if (rest.length > 2) depth2.add(rest[0]);
    }

    if (depth2.size === 0) {
      addModule(top, top);
      continue;
    }
    for (const child of [...depth2].sort()) {
      if (MODULE_SKIP.test(child)) continue;
      const childPath = `${top}/${child}`;
      let subs = new Set();
      for (const f of sourceFiles) {
        if (!f.path.startsWith(childPath + '/')) continue;
        const rest = f.path.slice(childPath.length + 1).split('/');
        if (rest.length > 1) subs.add(rest[0]);
      }
      subs = new Set([...subs].filter(s => !MODULE_SKIP.test(s)));
      if (SPLIT_CONTAINERS.has(child.toLowerCase()) && subs.size >= 2 && subs.size <= 8) {
        for (const sub of [...subs].sort()) addModule(`${childPath}/${sub}`, sub);
      } else {
        addModule(childPath, child);
      }
    }
  }
  if (topDirs.length === 0 && rootFiles.length > 0) {
    const entry = rootFiles.find(f => /^(index|main|app|cli|server)\./i.test(f.base)) || rootFiles[0];
    modules.set('.', { path: '.', base: 'source', label: { zh: '源码入口', en: 'Source' }, layer: 'core', files: 0, bytes: 0, lang: '' });
    addModule('.', 'source');
    const m = modules.get('.');
    if (m) { m.files = rootFiles.length; m.bytes = rootFiles.reduce((s, f) => s + f.size, 0); m.entry = entry.path; }
  }
  const list = [...modules.values()].map(m => {
    const langs = computeLanguages(files.filter(f => m.path === '.' ? !f.path.includes('/') : f.path.startsWith(m.path + '/')));
    const own = computeLanguages(files.filter(f => f.path.startsWith(m.path + '/') || m.path === '.'));
    return { ...m, lang: (own.languages[0] && own.languages[0].name) || (langs.languages[0] && langs.languages[0].name) || '' };
  });
  return list;
}

function detectNode(root, files, fileMap) {
  const info = {
    ecosystem: 'node', name: '', version: '', description: '', author: '', license: null, repoUrl: '', homepage: '',
    dependencies: [], devDependencies: [], scripts: {}, bin: {}, packageManager: 'npm', runtimeVersion: '',
    frameworks: [], kind: 'generic', commands: { install: [], dev: [], build: [], test: [], usage: [] },
    requirement: 'Node.js >= 18', entryPoints: [], private: false, moduleType: '', modulePath: ''
  };
  let pkg = {};
  if (fileMap.has('package.json')) {
    try { pkg = JSON.parse(readText(root, 'package.json') || '{}'); } catch { pkg = {}; }
  }
  info.name = pkg.name || '';
  info.version = pkg.version || '';
  info.description = pkg.description || '';
  info.author = parseAuthor(pkg.author);
  info.license = pkg.license ? (LICENSE_BY_SPDX[pkg.license] || null) : null;
  const repoText = normalizeRepoUrl(pkg.repository) || normalizeRepoUrl(detectGitRemote(root));
  info.repoUrl = repoText;
  info.homepage = pkg.homepage || '';
  info.private = Boolean(pkg.private);
  info.moduleType = pkg.type || '';
  info.scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
  info.dependencies = Object.keys(pkg.dependencies || {});
  info.devDependencies = Object.keys(pkg.devDependencies || {});
  const allDeps = [...info.dependencies, ...info.devDependencies, ...Object.keys(pkg.peerDependencies || {}), ...Object.keys(pkg.optionalDependencies || {})];
  info.frameworks = detectFrameworks(allDeps, NODE_FRAMEWORKS);
  if (pkg.bin) {
    if (typeof pkg.bin === 'string') info.bin[String(pkg.name || 'cli').replace(/^@[^/]+\//, '')] = pkg.bin;
    else if (typeof pkg.bin === 'object') info.bin = { ...pkg.bin };
  }
  for (const [key, val] of Object.entries(info.bin)) {
    const rel = String(val).replace(/^\.\//, '');
    if (fileMap.has(rel)) info.entryPoints.push(rel);
  }
  for (const cand of [pkg.main, pkg.module, pkg.source]) {
    if (cand && typeof cand === 'string') {
      const rel = cand.replace(/^\.\//, '');
      if (fileMap.has(rel)) info.entryPoints.push(rel);
    }
  }
  info.entryPoints = [...new Set(info.entryPoints)].slice(0, 6);
  if (fileMap.has('pnpm-lock.yaml')) info.packageManager = 'pnpm';
  else if (fileMap.has('yarn.lock')) info.packageManager = 'yarn';
  else if (fileMap.has('bun.lockb') || fileMap.has('bun.lock')) info.packageManager = 'bun';
  else if (fileMap.has('package-lock.json') || fileMap.has('package.json')) info.packageManager = 'npm';

  const nodeEngine = pkg.engines && pkg.engines.node;
  if (nodeEngine) info.requirement = `Node.js ${String(nodeEngine).trim()}`;
  else if (info.packageManager !== 'npm') info.requirement = `Node.js >= 18`;

  const pm = info.packageManager;
  const run = (script) => {
    if (pm === 'npm') return script === 'start' ? 'npm start' : script === 'test' ? 'npm test' : `npm run ${script}`;
    if (pm === 'bun') return `bun run ${script}`;
    return `${pm} ${script}`;
  };
  const install = pm === 'yarn' ? 'yarn install' : `${pm} install`;
  const build = [];
  const dev = [];
  const test = [];
  const usage = [];
  if (info.scripts.build) build.push(run('build'));
  if (info.scripts.dev) dev.push(run('dev'));
  else if (info.scripts.start) dev.push(run('start'));
  else if (info.scripts.serve) dev.push(run('serve'));
  if (info.scripts.test) test.push(run('test'));
  else {
    const fwNames = info.frameworks.map(f => f.name);
    if (fwNames.includes('Vitest')) test.push(pm === 'npm' ? 'npx vitest run' : `${pm} vitest run`);
    else if (fwNames.includes('Jest')) test.push(pm === 'npm' ? 'npx jest' : `${pm} jest`);
  }
  info.commands = { install: [install], dev, build, test, usage };

  const depSet = new Set(allDeps.map(d => d.toLowerCase()));
  const hasCliFramework = info.frameworks.some(f => f.category === 'cli');
  const hasBin = Object.keys(info.bin).length > 0 || files.some(f => /^bin\/.+\.(js|mjs|cjs|ts)$/.test(f.path));
  const hasUi = info.frameworks.some(f => ['ui'].includes(f.category)) || ['Next.js', 'Nuxt', 'Astro', 'Remix', 'SvelteKit', 'Angular', 'Vite'].some(n => info.frameworks.some(f => f.name === n));
  const hasUiFramework = info.frameworks.some(f => ['React', 'Vue', 'Svelte', 'Solid', 'Angular', 'Next.js', 'Nuxt', 'Astro', 'Remix', 'SvelteKit'].includes(f.name));
  const hasAppTool = ['Next.js', 'Nuxt', 'Astro', 'Remix', 'SvelteKit', 'Vite', 'Expo', 'React Native', 'Electron', 'Tauri'].some(n => info.frameworks.some(f => f.name === n));
  const hasApi = ['Express', 'Fastify', 'Koa', 'NestJS', 'Hono'].some(n => info.frameworks.some(f => f.name === n));
  const hasWorkspaces = Array.isArray(pkg.workspaces) || (pkg.workspaces && typeof pkg.workspaces === 'object') || fileMap.has('pnpm-workspace.yaml') || fileMap.has('lerna.json') || fileMap.has('turbo.json');
  const hasBinDir = files.some(f => /^bin\/.+/.test(f.path));
  let kind = 'generic';
  if (info.frameworks.some(f => f.category === 'desktop')) kind = 'desktop';
  else if (info.frameworks.some(f => f.category === 'mobile')) kind = 'mobile';
  else if (hasBin || hasCliFramework || hasBinDir) kind = 'cli';
  else if (hasUiFramework && hasAppTool) kind = 'web-app';
  else if (hasApi) kind = 'api';
  else if (hasWorkspaces) kind = 'monorepo';
  else if (pkg.main || pkg.exports || pkg.module || depSet.size > 0) kind = 'library';
  else if (!hasUi || pkg.private) kind = 'generic';
  info.kind = kind;

  if (Object.keys(info.bin).length > 0) {
    const first = Object.entries(info.bin)[0];
    const rel = String(first[1]).replace(/^\.\//, '');
    usage.push(`node ${rel} --help`);
    const cliName = first[0];
    if (cliName) usage.push(`${cliName} --help`);
    if (!dev.length) dev.push(`node ${rel}`);
  } else if (kind === 'cli') {
    const cand = files.find(f => /^bin\/.+\.(js|mjs|cjs)$/.test(f.path));
    if (cand) usage.push(`node ${cand.path} --help`);
  }
  info.commands.usage = usage;
  return info;
}

function detectPython(root, files, fileMap) {
  const info = {
    ecosystem: 'python', name: '', version: '', description: '', author: '', license: null, repoUrl: '', homepage: '',
    dependencies: [], devDependencies: [], scripts: {}, dependenciesAll: [],
    frameworks: [], kind: 'generic', commands: { install: [], dev: [], build: [], test: [], usage: [] },
    requirement: 'Python >= 3.9', entryPoints: []
  };
  const pyproject = fileMap.has('pyproject.toml') ? readText(root, 'pyproject.toml') : '';
  const pp = parsePyProject(pyproject);
  const reqs = fileMap.has('requirements.txt') ? readText(root, 'requirements.txt') : '';
  let deps = [...pp.dependencies];
  if (reqs) {
    for (const line of reqs.split(/\r?\n/)) {
      const m = line.trim().match(/^([A-Za-z0-9_.\-]+)/);
      if (m && !line.trim().startsWith('#')) deps.push(m[1].toLowerCase());
    }
  }
  deps = [...new Set(deps)];
  info.dependenciesAll = deps;
  info.dependencies = deps;
  info.frameworks = detectFrameworks(deps, PY_FRAMEWORKS);
  info.name = pp.name || '';
  info.version = pp.version || '';
  info.description = pp.description || '';
  info.requirement = pp.requiresPython ? `Python ${pp.requiresPython.replace(/^>=\s*/, '>= ')}` : 'Python >= 3.9';
  info.repoUrl = normalizeRepoUrl(pp.urls.repository || pp.urls.source || pp.urls.homepage || detectGitRemote(root));
  info.homepage = pp.urls.homepage || '';
  if (!info.name) {
    const guess = files.find(f => /^(src\/)?[A-Za-z0-9_]+\/__init__\.py$/.test(f.path) && !/tests?\//.test(f.path));
    if (guess) info.name = guess.path.replace(/^src\//, '').split('/')[0];
  }
  for (const cand of ['main.py', 'app.py', 'app/main.py', 'manage.py', 'wsgi.py', 'asgi.py', 'run.py', 'src/main.py', 'src/app/main.py', '__main__.py', 'src/__main__.py']) {
    if (fileMap.has(cand)) info.entryPoints.push(cand);
  }
  for (const m of fileMap.keys()) {
    if (/^(src\/)?[A-Za-z0-9_]+\/__main__\.py$/.test(m) && !info.entryPoints.includes(m)) info.entryPoints.push(m);
    if (/^cmd\/[^/]+\/main\.go$/.test(m)) { /* not python */ }
  }
  const names = info.frameworks.map(f => f.name);
  const pyFiles = files.filter(f => f.ext === '.py');
  const install = [];
  if (fileMap.has('poetry.lock') || (pp.poetry && fileMap.has('pyproject.toml'))) install.push('poetry install');
  else if (fileMap.has('uv.lock')) install.push('uv sync');
  else if (fileMap.has('requirements.txt')) install.push('pip install -r requirements.txt');
  else if (fileMap.has('pyproject.toml')) install.push('pip install -e .');
  else if (deps.length) install.push('pip install ' + deps.slice(0, 6).join(' '));
  const dev = [];
  const build = [];
  const test = [];
  const usage = [];
  const hasFile = (p) => fileMap.has(p);
  if (names.includes('FastAPI')) {
    let target = 'main:app';
    if (hasFile('app/main.py')) target = 'app.main:app';
    else if (hasFile('src/app/main.py')) target = 'app.main:app';
    else if (hasFile('main.py')) target = 'main:app';
    else if (hasFile('src/main.py')) target = 'src.main:app';
    dev.push(`uvicorn ${target} --reload`);
  } else if (names.includes('Django') || hasFile('manage.py')) {
    dev.push('python manage.py runserver');
  } else if (names.includes('Flask')) {
    if (hasFile('app.py')) dev.push('flask --app app run --debug');
    else if (hasFile('wsgi.py')) dev.push('flask --app wsgi run --debug');
    else dev.push('flask run --debug');
  } else if (names.includes('Streamlit')) {
    const appFile = ['app.py', 'streamlit_app.py', 'main.py'].find(hasFile) || 'app.py';
    dev.push(`streamlit run ${appFile}`);
  } else if (hasFile('main.py')) dev.push('python main.py');
  else if (hasFile('src/main.py')) dev.push('python -m src');
  else {
    const mainMod = info.entryPoints.find(p => p.endsWith('__main__.py'));
    if (mainMod) {
      const mod = mainMod.replace(/^src\//, '').replace(/\/__main__\.py$/, '').replace(/^__main__\.py$/, '').replace(/\//g, '.');
      dev.push(mod ? `python -m ${mod}` : 'python .');
    }
  }
  if (hasFile('pyproject.toml') && /\n\[build-system\]/.test(pyproject)) build.push('python -m build');
  if (names.includes('pytest') || files.some(f => /(^|\/)(tests?|__tests__)\/.*\.py$|(^|\/)test_.*\.py$|_test\.py$/.test(f.path))) {
    test.push((names.includes('Django') || hasFile('manage.py')) ? 'python manage.py test' : 'pytest');
  }
  let kind = 'library';
  const hasCli = names.includes('Click') || names.includes('Typer') || (pp.poetry && /\[tool\.poetry\.scripts\]/.test(pyproject)) || /\[project\.scripts\]/.test(pyproject);
  if (names.includes('Streamlit') || names.includes('Gradio')) kind = 'web-app';
  else if (hasCli || /^[^/]+\/cli\.py$/.test(files.map(f => f.path).join(','))) kind = 'cli';
  else if (names.includes('FastAPI') || names.includes('Django') || names.includes('Flask')) kind = 'api';
  else if (pyFiles.length <= 2 && !fileMap.has('pyproject.toml')) kind = 'generic';
  if (kind === 'cli') {
    const scriptBlock = (pyproject.match(/\[project\.scripts\]([\s\S]*?)(?=\n\[|$)/) || [])[1] || '';
    const sm = scriptBlock.match(/^\s*([A-Za-z0-9_\-]+)\s*=/m);
    if (sm) usage.push(`${sm[1]} --help`);
    else if (hasFile('main.py')) usage.push('python main.py --help');
  }
  info.kind = kind;
  info.commands = { install, dev, build, test, usage };
  return info;
}

function detectGo(root, files, fileMap) {
  const info = { ecosystem: 'go', name: '', version: '', description: '', author: '', license: null, repoUrl: '', homepage: '', dependencies: [], frameworks: [], kind: 'library', commands: { install: [], dev: [], build: [], test: [], usage: [] }, requirement: 'Go >= 1.20', entryPoints: [] };
  const mod = fileMap.has('go.mod') ? parseGoMod(readText(root, 'go.mod')) : { module: '', go: '', deps: [] };
  info.name = (mod.module || '').split('/').pop() || '';
  info.repoUrl = mod.module && /^https?:\/\//.test(mod.module) ? mod.module : '';
  info.requirement = mod.go ? `Go >= ${mod.go}` : 'Go >= 1.20';
  info.dependencies = [...new Set(mod.deps)];
  info.frameworks = detectFrameworks(info.dependencies, GO_FRAMEWORKS);
  const cmdDirs = [...new Set(files.filter(f => /^cmd\/[^/]+\/main\.go$/.test(f.path)).map(f => f.path.split('/')[1]))];
  const hasRootMain = fileMap.has('main.go');
  if (cmdDirs.length) info.entryPoints.push(...cmdDirs.map(d => `cmd/${d}/main.go`));
  if (hasRootMain) info.entryPoints.push('main.go');
  const names = info.frameworks.map(f => f.name);
  const install = fileMap.has('go.mod') ? ['go mod download'] : [];
  const dev = [];
  if (cmdDirs.length === 1) dev.push(`go run ./cmd/${cmdDirs[0]}`);
  else if (hasRootMain) dev.push('go run .');
  else if (cmdDirs.length > 1) dev.push(`go run ./cmd/${cmdDirs[0]}`);
  const test = files.some(f => f.base.endsWith('_test.go')) ? ['go test ./...'] : [];
  const build = [...dev.map(c => c.replace(/^go run /, 'go build -o bin/app '))];
  const hasCli = names.includes('Cobra') || cmdDirs.length > 0 || hasRootMain;
  info.kind = hasCli ? 'cli' : (names.includes('Gin') || names.includes('Echo') || names.includes('Fiber') || names.includes('Chi') || names.includes('Gorilla Mux')) ? 'api' : 'library';
  const usage = [];
  if (cmdDirs.length) usage.push(`go run ./cmd/${cmdDirs[0]} --help`);
  else if (hasRootMain) usage.push('go run . --help');
  info.commands = { install, dev, build, test, usage };
  return info;
}

function detectRust(root, files, fileMap) {
  const info = { ecosystem: 'rust', name: '', version: '', description: '', author: '', license: null, repoUrl: detectGitRemote(root), homepage: '', dependencies: [], frameworks: [], kind: 'library', commands: { install: [], dev: [], build: [], test: [], usage: [] }, requirement: 'Rust (stable)', entryPoints: [] };
  const cargo = fileMap.has('Cargo.toml') ? parseCargoToml(readText(root, 'Cargo.toml')) : { name: '', version: '', description: '', deps: [] };
  info.name = cargo.name;
  info.version = cargo.version;
  info.description = cargo.description;
  info.dependencies = [...new Set(cargo.deps)];
  info.frameworks = detectFrameworks(info.dependencies, RUST_FRAMEWORKS);
  if (fileMap.has('src/main.rs')) info.entryPoints.push('src/main.rs');
  for (const f of files) if (/^src\/bin\/[^/]+\.rs$/.test(f.path)) info.entryPoints.push(f.path);
  if (fileMap.has('src/lib.rs')) info.entryPoints.push('src/lib.rs');
  const names = info.frameworks.map(f => f.name);
  const hasCli = names.includes('Clap') || fileMap.has('src/main.rs') || info.entryPoints.some(p => p.startsWith('src/bin/'));
  info.kind = names.includes('Tauri') ? 'desktop' : hasCli ? 'cli' : (names.includes('Axum') || names.includes('Actix Web') || names.includes('Rocket') || names.includes('Warp')) ? 'api' : 'library';
  info.commands = {
    install: [], dev: hasCli ? ['cargo run'] : [], build: ['cargo build --release'], test: files.some(f => f.path.startsWith('tests/') || f.base === 'main.rs') || fileMap.has('src/lib.rs') ? ['cargo test'] : [], usage: hasCli ? ['cargo run -- --help'] : []
  };
  return info;
}

function detectGeneric(root, files, fileMap) {
  const info = { ecosystem: 'unknown', name: '', version: '', description: '', author: '', license: null, repoUrl: detectGitRemote(root), homepage: '', dependencies: [], frameworks: [], kind: 'generic', commands: { install: [], dev: [], build: [], test: [], usage: [] }, requirement: null, entryPoints: [] };
  const has = (rel) => fileMap.has(rel);
  if (has('pom.xml') || has('build.gradle') || has('build.gradle.kts')) {
    const pom = has('pom.xml') ? readText(root, 'pom.xml') : '';
    const gradle = has('build.gradle') || has('build.gradle.kts');
    const artifact = (pom.match(/<artifactId>([^<]+)<\/artifactId>/) || [])[1] || '';
    const desc = (pom.match(/<description>([^<]+)<\/description>/) || [])[1] || '';
    const allText = pom + (has('build.gradle') ? readText(root, 'build.gradle') : '') + (has('build.gradle.kts') ? readText(root, 'build.gradle.kts') : '');
    info.ecosystem = 'java'; info.name = artifact; info.description = desc;
    info.dependencies = [...new Set([...allText.matchAll(/<artifactId>([^<]+)<\/artifactId>/g)].map(m => m[1]).slice(1))];
    info.frameworks = detectFrameworks([allText.toLowerCase()], JVM_FRAMEWORKS);
    info.requirement = 'JDK 17+';
    info.commands.install = [gradle ? './gradlew build' : 'mvn install -DskipTests'];
    info.commands.build = [gradle ? './gradlew build' : 'mvn clean package'];
    info.commands.test = [gradle ? './gradlew test' : 'mvn test'];
    if (/spring-boot/.test(allText)) info.commands.dev = [gradle ? './gradlew bootRun' : 'mvn spring-boot:run'];
    if (files.some(f => f.path.startsWith('src/main/java/'))) info.entryPoints.push(files.find(f => f.path.endsWith('Application.java'))?.path || 'src/main/java');
    info.kind = info.frameworks.some(f => f.name === 'Android') ? 'mobile' : info.frameworks.some(f => f.name === 'Spring Boot') ? 'api' : 'library';
    return info;
  }
  if (has('Gemfile') || files.some(f => f.ext === '.gemspec')) {
    const gem = files.find(f => f.ext === '.gemspec');
    const gemText = gem ? readText(root, gem.path) : '';
    info.ecosystem = 'ruby'; info.name = gem ? gem.base.replace(/\.gemspec$/, '') : '';
    info.description = (gemText.match(/\.summary\s*=\s*["']([^"']+)["']/) || [])[1] || '';
    const gemfile = has('Gemfile') ? readText(root, 'Gemfile') : '';
    info.frameworks = detectFrameworks([gemfile.toLowerCase()], RUBY_FRAMEWORKS);
    info.requirement = 'Ruby >= 3.0';
    info.commands.install = ['bundle install'];
    info.commands.test = info.frameworks.some(f => f.name === 'RSpec') ? ['bundle exec rspec'] : [];
    info.kind = info.frameworks.some(f => f.name === 'Rails') ? 'web-app' : info.frameworks.some(f => f.name === 'Sinatra') ? 'api' : 'library';
    return info;
  }
  if (has('composer.json')) {
    try {
      const c = JSON.parse(readText(root, 'composer.json') || '{}');
      info.ecosystem = 'php'; info.name = c.name || ''; info.description = c.description || '';
      info.dependencies = Object.keys(c.require || {});
      info.frameworks = detectFrameworks(info.dependencies, PHP_FRAMEWORKS);
      info.requirement = 'PHP >= 8.1';
      info.commands.install = ['composer install'];
      if (c.scripts && c.scripts.test) info.commands.test = ['composer test'];
      if (files.some(f => f.path.startsWith('public/'))) info.commands.dev = ['php -S localhost:8000 -t public'];
      info.kind = info.frameworks.some(f => f.name === 'Laravel' || f.name === 'Symfony' || f.name === 'Slim') ? 'api' : 'library';
    } catch { /* ignore */ }
    return info;
  }
  if (files.some(f => f.ext === '.csproj') || files.some(f => f.ext === '.sln')) {
    const proj = files.find(f => f.ext === '.csproj');
    info.ecosystem = 'dotnet'; info.name = proj ? proj.base.replace(/\.csproj$/, '') : '';
    info.requirement = '.NET 8 SDK';
    info.commands = { install: ['dotnet restore'], dev: ['dotnet run'], build: ['dotnet build'], test: files.some(f => f.ext === '.csproj' && /test/i.test(f.base)) ? ['dotnet test'] : [], usage: [] };
    info.kind = 'library';
    return info;
  }
  if (has('pubspec.yaml')) {
    const text = readText(root, 'pubspec.yaml');
    info.ecosystem = 'dart';
    info.name = parseSimpleToml(text, '') || (text.match(/^name:\s*(\S+)/m) || [])[1] || '';
    info.description = (text.match(/^description:\s*(.+)$/m) || [])[1]?.replace(/^["']|["']$/g, '') || '';
    const isFlutter = /sdk:\s*flutter/.test(text);
    info.frameworks = detectFrameworks(isFlutter ? ['flutter'] : [], DART_FRAMEWORKS);
    info.requirement = isFlutter ? 'Flutter >= 3.0' : 'Dart >= 3.0';
    info.commands.install = [isFlutter ? 'flutter pub get' : 'dart pub get'];
    info.commands.dev = [isFlutter ? 'flutter run' : 'dart run'];
    info.commands.test = [isFlutter ? 'flutter test' : 'dart test'];
    info.kind = isFlutter ? 'mobile' : 'library';
    return info;
  }
  if (has('Package.swift')) {
    info.ecosystem = 'swift'; info.requirement = 'Swift >= 5.9';
    info.name = path.basename(root);
    info.commands = { install: [], dev: ['swift run'], build: ['swift build'], test: ['swift test'], usage: [] };
    info.kind = 'library';
    return info;
  }
  if (has('CMakeLists.txt')) {
    info.ecosystem = 'c'; info.requirement = 'CMake >= 3.16 与 C/C++ 编译器';
    info.commands = { install: ['cmake -B build'], dev: [], build: ['cmake --build build'], test: has('CTestTestfile.cmake') || files.some(f => /tests?\//.test(f.path)) ? ['ctest --test-dir build'] : [], usage: [] };
    info.kind = 'library';
    return info;
  }
  if (has('Makefile')) {
    info.ecosystem = 'c'; info.requirement = 'GNU Make';
    info.commands = { install: [], dev: [], build: ['make'], test: [], usage: [] };
    info.kind = 'generic';
    return info;
  }
  return info;
}

function detectLicenseFile(root, files, fileMap) {
  const candidates = files.filter(f => /^(LICENSE|LICENCE|COPYING)(\.(md|txt))?$/i.test(f.base) || /^LICENSE[-_]/i.test(f.base));
  for (const f of candidates) {
    const id = detectLicenseFromText(readText(root, f.path, 20000));
    if (id) return { license: id, file: f.path };
  }
  return { license: null, file: candidates[0] ? candidates[0].path : null };
}

function detectManifestLicense(root, files, fileMap, ecosystem) {
  if (fileMap.has('package.json')) {
    try { const pkg = JSON.parse(readText(root, 'package.json') || '{}'); return pkg.license ? (LICENSE_BY_SPDX[pkg.license] || null) : null; } catch { /* ignore */ }
  }
  if (fileMap.has('pyproject.toml')) {
    const t = readText(root, 'pyproject.toml');
    const m = t.match(/license\s*=\s*(?:\{\s*text\s*=\s*)?["']([^"']+)["']/);
    if (m) return LICENSE_BY_SPDX[m[1]] || detectLicenseFromText(m[1]) || null;
  }
  if (fileMap.has('Cargo.toml')) {
    const m = readText(root, 'Cargo.toml').match(/^\s*license\s*=\s*["']([^"']+)["']/m);
    if (m) return LICENSE_BY_SPDX[m[1]] || null;
  }
  return null;
}

function detectProjectTypeFromFiles(ecosystem, info, files, fileMap) {
  // Secondary hints that don't require manifests.
  if (ecosystem === 'unknown') {
    if (files.some(f => f.base === 'index.html')) return 'web-app';
  }
  return info.kind || 'generic';
}

function buildTree(files, rootName, opts = {}) {
  const maxDepth = opts.maxDepth == null ? 2 : opts.maxDepth;
  const maxPerDir = opts.maxPerDir || 7;
  const rootMax = opts.rootMax || 14;
  const root = { name: rootName, children: new Map() };
  const shouldShow = (name, depth) => {
    if (IGNORE_DIRS.has(name)) return false;
    if (depth === 0 && name.startsWith('.') && name !== '.github' && name !== '.gitignore') return false;
    if (depth > 0 && name.startsWith('.') && name !== '.github') return false;
    return true;
  };
  for (const f of files) {
    const parts = f.path.split('/');
    let node = root;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!shouldShow(part, i)) break;
      if (i >= maxDepth) break;
      const isFile = i === parts.length - 1;
      if (!node.children.has(part)) {
        node.children.set(part, { name: part + (isFile ? '' : '/'), children: new Map(), isFile });
      }
      if (isFile) break;
      node = node.children.get(part);
    }
  }
  const lines = [`${rootName}/`];
  function visit(node, prefix) {
    const limit = prefix === '' ? rootMax : maxPerDir;
    let entries = [...node.children.values()].sort((a, b) => {
      if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
    let hidden = 0;
    if (entries.length > limit) {
      hidden = entries.length - (limit - 1);
      entries = entries.slice(0, limit - 1);
    }
    const all = hidden ? [...entries, { name: `… 其余 ${hidden} 项`, isMore: true }] : entries;
    all.forEach((child, idx) => {
      const last = idx === all.length - 1;
      lines.push(`${prefix}${last ? '└── ' : '├── '}${child.name}`);
      if (child.children && child.children.size && !child.isMore) {
        visit(child, prefix + (last ? '    ' : '│   '));
      }
    });
  }
  visit(root, '');
  return lines.join('\n');
}

function deriveSuggestions(ctx) {
  const { ecosystem, kind, frameworks, commands, requirement, files, keyFiles, name } = ctx;
  const fwNames = frameworks.map(f => f.name);
  const stack = [ECOSYSTEM_LABELS[ecosystem]?.runtime, ...fwNames].filter(Boolean).slice(0, 3);
  const stackZh = stack.length ? stack.join(' + ') : '原生代码';
  const featuresZh = [];
  const featuresEn = [];
  if (kind === 'cli') {
    const firstUsage = commands.usage[0];
    featuresZh.push(firstUsage ? `开箱即用的命令行工具，执行 \`${firstUsage}\` 即可开始使用` : '开箱即用的命令行工具，安装后即可开始使用');
    featuresEn.push(firstUsage ? `Ready-to-use CLI: run \`${firstUsage}\` to get started` : 'Ready-to-use CLI that works right after installation');
  } else if (kind === 'web-app') {
    const fw = fwNames.find(n => ['Next.js', 'Nuxt', 'React', 'Vue', 'Svelte', 'Astro', 'Angular', 'Streamlit', 'Gradio', 'Flutter'].includes(n));
    featuresZh.push(fw ? `基于 ${fw} 构建的现代 Web 界面，交互流畅、开箱即用` : '现代 Web 界面，交互流畅、开箱即用');
    featuresEn.push(fw ? `Modern web interface built with ${fw}, ready to use out of the box` : 'Modern web interface that is ready to use out of the box');
  } else if (kind === 'api') {
    const fw = fwNames.find(n => ['FastAPI', 'Django', 'Flask', 'Express', 'Fastify', 'Koa', 'NestJS', 'Hono', 'Gin', 'Echo', 'Fiber', 'Spring Boot', 'Laravel', 'Rails'].includes(n));
    featuresZh.push(fw ? `基于 ${fw} 提供清晰、可扩展的服务端接口` : '提供清晰、可扩展的服务端接口');
    featuresEn.push(fw ? `Clean, extensible server APIs powered by ${fw}` : 'Clean, extensible server APIs');
  } else if (kind === 'library' || kind === 'monorepo') {
    featuresZh.push(`基于 ${stackZh} 构建，结构清晰、易于集成`);
    featuresEn.push(`Built with ${stackZh}; clean structure and easy to integrate`);
  } else if (kind === 'desktop' || kind === 'mobile') {
    featuresZh.push(`使用 ${stackZh} 打造的跨平台应用体验`);
    featuresEn.push(`Cross-platform app experience built with ${stackZh}`);
  } else {
    featuresZh.push(`基于 ${stackZh} 构建，保持简单、易读、易扩展`);
    featuresEn.push(`Built with ${stackZh}; simple, readable and easy to extend`);
  }
  if (keyFiles.hasTests || commands.test.length) {
    featuresZh.push(`内置测试（\`${commands.test[0] || '测试脚本'}\`），关键路径可验证、改动更安心`);
    featuresEn.push(`Tested workflow (\`${commands.test[0] || 'test script'}\`) that keeps changes safe`);
  }
  if (keyFiles.hasCI) {
    featuresZh.push('配置 GitHub Actions 持续集成，每次提交自动验证');
    featuresEn.push('GitHub Actions CI verifies every push and pull request');
  }
  if (keyFiles.hasDocker) {
    featuresZh.push('提供 Docker 配置，支持一致的容器化运行与部署');
    featuresEn.push('Docker configuration for consistent containerized builds and deployment');
  }
  if (!keyFiles.hasTests && !keyFiles.hasCI && !keyFiles.hasDocker) {
    featuresZh.push('清晰的目录结构与模块边界，便于阅读和二次开发');
    featuresEn.push('Clear directory structure and module boundaries for easy reading and extension');
    if (requirement) {
      featuresZh.push('零额外服务依赖，本地即可运行和调试');
      featuresEn.push('Runs and debugs locally without extra services');
    }
  }
  while (featuresZh.length < 3) {
    featuresZh.push('配置简单，几分钟内即可上手');
    featuresEn.push('Simple configuration that gets you started in minutes');
  }
  return { zh: featuresZh.slice(0, 4), en: featuresEn.slice(0, 4) };
}

function analyzeProject(rootDir, options = {}) {
  const root = path.resolve(rootDir || process.cwd());
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`项目目录不存在: ${root}`);
  }
  const { files, skipped, dirs } = walk(root, { maxFiles: options.maxFiles || 8000 });
  const fileMap = new Map(files.map(f => [f.path, f]));
  const { languages, sourceFiles, sourceBytes } = computeLanguages(files);

  let ecosystem = 'unknown';
  if (fileMap.has('package.json')) ecosystem = 'node';
  else if (fileMap.has('pyproject.toml') || fileMap.has('requirements.txt') || fileMap.has('setup.py') || fileMap.has('Pipfile')) ecosystem = 'python';
  else if (fileMap.has('go.mod')) ecosystem = 'go';
  else if (fileMap.has('Cargo.toml')) ecosystem = 'rust';
  else if (['pom.xml', 'build.gradle', 'build.gradle.kts'].some(f => fileMap.has(f))) ecosystem = 'java';
  else if (fileMap.has('Gemfile') || files.some(f => f.ext === '.gemspec')) ecosystem = 'ruby';
  else if (fileMap.has('composer.json')) ecosystem = 'php';
  else if (files.some(f => f.ext === '.csproj' || f.ext === '.sln')) ecosystem = 'dotnet';
  else if (fileMap.has('pubspec.yaml')) ecosystem = 'dart';
  else if (fileMap.has('Package.swift')) ecosystem = 'swift';
  else if (fileMap.has('CMakeLists.txt') || fileMap.has('Makefile')) ecosystem = 'c';
  else {
    const top = languages[0]?.name;
    if (['JavaScript', 'TypeScript', 'Vue', 'Svelte'].includes(top)) ecosystem = 'node';
    else if (top === 'Python') ecosystem = 'python';
    else if (top === 'Go') ecosystem = 'go';
    else if (top === 'Rust') ecosystem = 'rust';
    else if (top === 'Java' || top === 'Kotlin') ecosystem = 'java';
    else if (top === 'Ruby') ecosystem = 'ruby';
    else if (top === 'PHP') ecosystem = 'php';
    else if (top === 'Dart') ecosystem = 'dart';
    else if (top === 'Swift') ecosystem = 'swift';
  }

  let info;
  if (ecosystem === 'node') info = detectNode(root, files, fileMap);
  else if (ecosystem === 'python') info = detectPython(root, files, fileMap);
  else if (ecosystem === 'go') info = detectGo(root, files, fileMap);
  else if (ecosystem === 'rust') info = detectRust(root, files, fileMap);
  else info = detectGeneric(root, files, fileMap);
  if (info.ecosystem === 'unknown' && ecosystem !== 'unknown') info.ecosystem = ecosystem;

  const name = info.name || path.basename(root);
  const slug = String(name).toLowerCase().replace(/^@[^/]+\//, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
  const licenseFile = detectLicenseFile(root, files, fileMap);
  const manifestLicense = info.license || detectManifestLicense(root, files, fileMap, ecosystem);
  const license = manifestLicense || licenseFile.license || null;

  const readmeFile = files.find(f => /^readme(\.(md|markdown))?$/i.test(f.base));
  const ciFiles = files.filter(f => /^\.github\/workflows\/[^/]+\.(ya?ml)$/i.test(f.path));
  let ciWorkflow = ciFiles.length ? ciFiles[0].path : null;
  if (ciFiles.length > 1) {
    const testCi = ciFiles.find(f => /test|ci|build|check/i.test(f.base));
    if (testCi) ciWorkflow = testCi.path;
  }
  const hasTestDir = files.some(f => /^(tests?|__tests__|spec|e2e)\//.test(f.path));
  const hasTestFiles = files.some(f => /(\.|_)(test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$|_test\.(go|rs|py)$/i.test(f.path));
  const keyFiles = {
    packageJson: fileMap.has('package.json'), pyproject: fileMap.has('pyproject.toml'), requirements: fileMap.has('requirements.txt'),
    goMod: fileMap.has('go.mod'), cargo: fileMap.has('Cargo.toml'), pom: fileMap.has('pom.xml'),
    readme: readmeFile ? readmeFile.path : null,
    license: licenseFile.file, licenseDetected: licenseFile.license,
    docker: files.some(f => /^(Dockerfile|docker-compose\.ya?ml|compose\.ya?ml)$/i.test(f.base)),
    dockerfile: files.find(f => /^Dockerfile$/i.test(f.base))?.path || null,
    ciWorkflow, hasCI: ciFiles.length > 0,
    hasTests: hasTestDir || hasTestFiles || (info.commands.test && info.commands.test.length > 0),
    envExample: files.some(f => /^\.env\.(example|sample|template)$/i.test(f.base)),
    contributing: files.some(f => /^contributing(\.md)?$/i.test(f.base)),
    changelog: files.some(f => /^changelog(\.md)?$/i.test(f.base)),
    hasDocs: files.some(f => /^docs\/.+\.(md|mdx)$/i.test(f.path)),
    makefile: fileMap.has('Makefile'), cmake: fileMap.has('CMakeLists.txt')
  };

  const kind = detectProjectTypeFromFiles(ecosystem, info, files, fileMap);
  const kindLabel = KIND_LABELS[kind] || KIND_LABELS.generic;
  const ecos = ECOSYSTEM_LABELS[info.ecosystem] || ECOSYSTEM_LABELS.unknown;

  const analysis = {
    root,
    name, slug,
    version: info.version || '',
    description: info.description || '',
    author: info.author || '',
    license,
    repoUrl: info.repoUrl || '',
    homepage: info.homepage || '',
    ecosystem: info.ecosystem,
    runtime: info.ecosystem === 'dart' && info.frameworks.some(f => f.name === 'Flutter') ? 'Flutter' : (ecos.runtime || null),
    requirement: info.requirement || ecos.defaultReq || null,
    languages, primaryLanguage: languages[0]?.name || null,
    frameworks: info.frameworks || [],
    dependencies: (info.dependencies || []).slice(0, 20),
    packageManager: info.packageManager || null,
    scripts: info.scripts || {},
    bin: info.bin || {},
    entryPoints: info.entryPoints || [],
    commands: info.commands || { install: [], dev: [], build: [], test: [], usage: [] },
    kind, kindLabel,
    features: { zh: [], en: [] },
    keyFiles,
    modules: [],
    treeLines: [],
    stats: { files: files.length, sourceFiles, sourceBytes, directories: dirs, skipped },
    generatedAt: new Date().toISOString()
  };
  analysis.modules = collectModules(files, kind, analysis.dependencies);
  analysis.features = deriveSuggestions(analysis);
  const treeRoot = /^[a-z0-9._-]+$/i.test(name) ? name : (slug || 'project');
  analysis.treeLines = buildTree(files, treeRoot, { maxDepth: 2, maxPerDir: 7, rootMax: 14 }).split('\n');
  analysis.filePaths = files.map(f => f.path); // used for local link validation; stripped from API payloads
  return analysis;
}

module.exports = {
  analyzeProject,
  LICENSE_BY_SPDX,
  KIND_LABELS,
  ECOSYSTEM_LABELS,
  EXT_LANG,
  SOURCE_EXTS,
  normalizeRepoUrl,
  detectLicenseFromText,
  parseAuthor,
  buildTree,
  IGNORE_DIRS
};
