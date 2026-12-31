'use strict';

function extractSection(doc, headingRegex) {
  if (!doc) return null;
  const lines = String(doc).split(/\r?\n/);
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^##\s+(.+?)\s*$/);
    if (m && headingRegex.test(m[1])) { start = i + 1; break; }
  }
  if (start < 0) return null;
  const out = [];
  for (let i = start; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n');
}

function subSection(section, headingRegex) {
  if (!section) return null;
  const lines = section.split(/\r?\n/);
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^###\s+(.+?)\s*$/);
    if (m && headingRegex.test(m[1])) { start = i + 1; break; }
  }
  if (start < 0) return null;
  const out = [];
  for (let i = start; i < lines.length; i++) {
    if (/^##(#)?\s+/.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n');
}

function countSectionHeadings(doc) {
  return (String(doc).match(/^##\s+\S/gm) || []).length;
}

function isPlaceholderTarget(target) {
  const t = String(target || '').trim();
  if (!t) return true;
  if (/^<.*>$/.test(t)) return true;
  if (/example\.(com|org|net)/i.test(t)) return true;
  if (/your-(name|org|repo|username)/i.test(t)) return true;
  return false;
}

function checkQuality(ctx) {
  const { docs = {}, config = {}, analysis = {}, names = {}, activeLangs = [], primaryLang = 'zh', secondaryLang = null, filePaths = [] } = ctx;
  const doc = docs[primaryLang] || '';
  const L = primaryLang;
  const zh = L === 'zh';
  const checks = [];
  const existsSet = new Set([...(filePaths || []), ...Object.values(names || {}), 'LICENSE', 'docs/architecture.mmd', 'docs/architecture.svg']);
  const existsRel = (rel) => {
    let p = String(rel || '').trim().replace(/^\.\//, '').split('#')[0].split('?')[0];
    try { p = decodeURIComponent(p); } catch { /* keep */ }
    if (!p) return false;
    if (existsSet.has(p)) return true;
    if (p.endsWith('/') && [...existsSet].some(f => f.startsWith(p))) return true;
    return false;
  };
  const add = (id, title, weight, status, detail, fix, step) => {
    const earned = status === 'pass' ? weight : status === 'warn' ? Math.round(weight / 2) : 0;
    checks.push({ id, title, weight, status, earned, detail, fix: fix || '', step: step || 'content' });
  };

  // 1. Description
  {
    const desc = String((config.description && config.description[L]) || '').trim();
    const min = zh ? 24 : 60;
    if (!desc) add('description', '项目简介', 8, 'fail', 'README 中没有项目简介。', '在「文档内容」填写一句到一段项目简介，说明它是什么、为谁解决什么问题。', 'content');
    else if (desc.length < min) add('description', '项目简介', 8, 'warn', `简介偏短（${desc.length} 字符），可以再具体一些。`, '补充目标用户、核心能力或使用场景，建议 40 字以上。', 'content');
    else add('description', '项目简介', 8, 'pass', '简介完整，读者能快速理解项目定位。', '', 'content');
  }

  // 2. Tagline
  {
    const tag = String((config.tagline && config.tagline[L]) || '').trim();
    if (!tag) add('tagline', '一句话定位', 5, 'fail', '缺少一句话定位（Slogan）。', '在标题下方补充一句 12–24 字的定位语，让人一眼记住项目价值。', 'content');
    else if (!doc.includes(tag)) add('tagline', '一句话定位', 5, 'warn', '项目信息中有定位语，但当前 README 正文未包含它（可能被手动修改）。', '将定位语加回标题下方，或点击「恢复模板」重新生成。', 'content');
    else add('tagline', '一句话定位', 5, 'pass', '标题下方有一句清晰的定位语。', '', 'content');
  }

  // 3. Badges
  {
    const count = (doc.match(/https?:\/\/img\.shields\.io\//g) || []).length;
    if (count >= 3) add('badges', '项目徽章', 6, 'pass', `已添加 ${count} 个徽章，关键信息一目了然。`, '', 'badges');
    else if (count >= 1) add('badges', '项目徽章', 6, 'warn', `目前只有 ${count} 个徽章，信息量偏少。`, '在「徽章」步骤再勾选 1–2 个徽章（如语言、运行时或 PRs Welcome）。', 'badges');
    else add('badges', '项目徽章', 6, 'fail', 'README 中没有徽章。', '在「徽章」步骤勾选许可证、语言、版本等徽章。', 'badges');
  }

  // 4. Features
  {
    const sec = extractSection(doc, /功能特性|features/i);
    const bullets = sec ? (sec.match(/^\s*[-*]\s+\S+/gm) || []).length : 0;
    if (bullets >= 3) add('features', '功能特性', 8, 'pass', `列出了 ${bullets} 项核心特性。`, '', 'content');
    else if (bullets >= 1) add('features', '功能特性', 8, 'warn', `只列出 ${bullets} 项特性，略显单薄。`, '建议用 3–6 条短句说明项目最值得使用的功能，每条以动词开头。', 'content');
    else add('features', '功能特性', 8, 'fail', '缺少「功能特性」章节或要点。', '在「文档内容 → 功能特性」填写 3 条以上要点。', 'content');
  }

  // 5. Installation
  {
    const qs = extractSection(doc, /快速开始|quick start/i);
    const inst = subSection(qs, /安装|installation/i);
    const installPattern = /npm install|pnpm install|yarn install|bun install|pip install|poetry install|uv sync|cargo (build|install)|go mod download|mvn |gradlew|bundle install|composer install|dotnet restore|flutter pub get|dart pub get|cmake |make\b|git clone/i;
    if (inst && (/```/.test(inst) || /无需|no (extra )?dependenc|no installation/i.test(inst))) {
      add('install', '安装说明', 10, 'pass', '安装步骤清晰，并提供了可直接复制的命令或明确说明。', '', 'content');
    } else if (installPattern.test(doc)) {
      add('install', '安装说明', 10, 'warn', '文档中有安装命令，但缺少独立的「安装」小节。', '使用「快速开始 → 安装」结构组织命令，读者更容易照做。', 'content');
    } else {
      add('install', '安装说明', 10, 'fail', '没有找到可执行的安装说明。', '在「文档内容 → 命令」中确认安装命令，或填写正确的清单文件后重新分析项目。', 'content');
    }
  }

  // 6. Usage
  {
    const usage = extractSection(doc, /使用示例|usage/i);
    if (usage && /```/.test(usage)) add('usage', '使用示例', 10, 'pass', '提供了可直接运行或参考的代码示例。', '', 'content');
    else if (usage && usage.trim().length > 20) add('usage', '使用示例', 10, 'warn', '有使用说明，但缺少代码块示例。', '补充一段最小可运行代码，比文字描述更有说服力。', 'content');
    else add('usage', '使用示例', 10, 'fail', '缺少「使用示例」章节或示例内容。', '在「文档内容 → 使用示例」填写一段真实的命令或代码片段。', 'content');
  }

  // 7. Architecture / structure
  {
    const arch = extractSection(doc, /架构|architecture/i);
    const struct = extractSection(doc, /项目结构|project structure/i);
    if (arch && /```mermaid/.test(arch)) add('architecture', '架构说明', 8, 'pass', '包含 Mermaid 架构图，模块关系清晰。', '', 'architecture');
    else if (struct && /```/.test(struct)) add('architecture', '架构说明', 8, 'warn', '只包含目录结构，没有架构图。', '在「架构图」步骤开启架构图并重新生成文档。', 'architecture');
    else add('architecture', '架构说明', 8, 'fail', '缺少架构图或项目结构说明。', '在「架构图」步骤开启架构图，帮助贡献者快速理解代码组织。', 'architecture');
  }

  // 8. Tech stack
  {
    const sec = extractSection(doc, /技术栈|tech stack/i);
    const rows = sec ? (sec.match(/^\|\s*[^|]+\s*\|/gm) || []).length - 2 : 0;
    if (sec && rows >= 2) add('techStack', '技术栈说明', 5, 'pass', `技术栈表格包含 ${rows} 行信息。`, '', 'content');
    else if (sec) add('techStack', '技术栈说明', 5, 'warn', '技术栈信息过少或格式不完整。', '确认语言、运行时与测试等基础信息已被识别。', 'content');
    else add('techStack', '技术栈说明', 5, 'fail', '缺少「技术栈」章节。', '在「文档内容 → 章节开关」中开启「技术栈」，或点击「恢复模板」。', 'content');
  }

  // 9. License
  {
    const sec = extractSection(doc, /许可证|license/i);
    if (sec && /MIT|Apache|BSD|GPL|MPL|ISC|Unlicense|license|许可证/i.test(sec)) add('license', '许可证声明', 9, 'pass', 'README 中清楚声明了开源许可证，并链接到 LICENSE 文件。', '', 'license');
    else if (sec) add('license', '许可证声明', 9, 'warn', '有许可证章节，但未明确写出许可证名称。', '在「许可证」步骤选择许可证，模板会自动写入名称与链接。', 'license');
    else add('license', '许可证声明', 9, 'fail', 'README 缺少许可证说明。', '在「许可证」步骤选择并生成 LICENSE，README 会自动补充声明。', 'license');
  }

  // 10. Contributing
  {
    const sec = extractSection(doc, /参与贡献|contributing/i);
    const steps = sec ? (sec.match(/^\s*\d+\.\s+\S+/gm) || []).length : 0;
    if (sec && steps >= 2) add('contributing', '贡献指南', 6, 'pass', '提供了分步贡献流程。', '', 'content');
    else if (sec) add('contributing', '贡献指南', 6, 'warn', '贡献指南内容较少。', '列出发分支、提交、创建 PR 的基本步骤，降低贡献门槛。', 'content');
    else add('contributing', '贡献指南', 6, 'fail', '缺少「参与贡献」章节。', '在「文档内容 → 章节开关」中开启「参与贡献」。', 'content');
  }

  // 11. Bilingual
  {
    if (config.languageMode !== 'bilingual') {
      add('bilingual', '中英文双语', 5, 'pass', '当前为单语文档模式，已按设置跳过双语检查。', '', 'content');
    } else {
      const other = secondaryLang || (primaryLang === 'zh' ? 'en' : 'zh');
      const otherDoc = docs[other] || '';
      if (!otherDoc.trim()) {
        add('bilingual', '中英文双语', 5, 'fail', zh ? '未生成英文文档。' : '未生成中文文档。', '在「文档内容 → 文档语言」选择「中英双语」，或点击「恢复模板」。', 'content');
      } else {
        const curName = names[primaryLang] || '';
        const otherName = names[other] || '';
        const linkA = doc.includes(`](${otherName})`);
        const linkB = otherDoc.includes(`](${curName})`);
        const headsA = countSectionHeadings(doc) >= 3;
        const headsB = countSectionHeadings(otherDoc) >= 3;
        if (linkA && linkB && headsA && headsB) {
          add('bilingual', '中英文双语', 5, 'pass', '中英文文档齐全，顶部语言切换链接互相指向正确。', '', 'content');
        } else {
          const issues = [];
          if (!linkA || !linkB) issues.push('缺少互相指向的语言切换链接');
          if (!headsA || !headsB) issues.push('其中一份文档章节过少');
          add('bilingual', '中英文双语', 5, 'warn', `双语文档已生成，但${issues.join('、')}。`, '检查文档顶部的语言切换行，或点击「恢复模板」重新生成两份文档。', 'content');
        }
      }
    }
  }

  // 12. Visual / demo
  {
    const images = [];
    for (const m of doc.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) {
      if (/img\.shields\.io/.test(m[1])) continue;
      images.push(m[1]);
    }
    for (const m of doc.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
      if (/img\.shields\.io/.test(m[1])) continue;
      if (!images.includes(m[1])) images.push(m[1]);
    }
    const valid = images.filter(src => /^https?:\/\//i.test(src) || /^data:image\//i.test(src) || existsRel(src));
    const missing = images.filter(src => !valid.includes(src));
    if (valid.length) add('visual', '演示与截图', 4, 'pass', `包含 ${valid.length} 张演示图片或截图。`, '', 'content');
    else if (missing.length) add('visual', '演示与截图', 4, 'warn', `演示图片路径不存在：${missing.map(s => '`' + s + '`').join('、')}。`, '把截图放到仓库对应路径（如 docs/screenshot.png），或在「文档内容」修正演示截图路径。', 'content');
    else if (config.demoUrl) add('visual', '演示与截图', 4, 'pass', '已提供在线演示链接。', '', 'content');
    else add('visual', '演示与截图', 4, 'warn', '还没有演示截图或在线演示链接，缺少直观的第一印象。', '添加一张产品截图（推荐 docs/screenshot.png）并在「文档内容 → 演示截图」填写路径，或补充在线演示链接。', 'content');
  }

  // 13. Structure / navigation
  {
    const h2 = countSectionHeadings(doc);
    const hasH1 = /^#\s+\S/m.test(doc);
    if (hasH1 && h2 >= 5) add('nav', '结构清晰', 4, 'pass', `包含 1 个主标题和 ${h2} 个二级章节，层次分明。`, '', 'content');
    else if (hasH1 && h2 >= 3) add('nav', '结构清晰', 4, 'warn', `仅有 ${h2} 个二级章节，信息组织略显简单。`, '按「定位 → 特性 → 快速开始 → 使用 → 贡献 → 许可」组织内容。', 'content');
    else add('nav', '结构清晰', 4, 'fail', '缺少清晰的标题层级。', '确保文档有且仅有一个一级标题，并使用二级标题划分章节。', 'content');
  }

  // 14. Placeholders
  {
    const re = /\b(?:TODO|TBD|FIXME)\b|your-name|your-org|your-repo|your-username|<your[-_ ]|待补充|lorem ipsum/gi;
    const hits = [];
    for (const lang of activeLangs.length ? activeLangs : [primaryLang]) {
      const text = docs[lang] || '';
      for (const m of text.matchAll(re)) hits.push(m[0]);
    }
    if (hits.length === 0) add('placeholders', '无占位内容', 6, 'pass', '没有遗留 TODO、示例链接等占位内容。', '', 'content');
    else {
      const uniq = [...new Set(hits.map(h => h.toUpperCase()))].slice(0, 4);
      add('placeholders', '无占位内容', 6, 'fail', `检测到 ${hits.length} 处占位内容（${uniq.join('、')}）。`, '将 TODO、your-name、example.com 等替换为真实内容后再发布。', 'content');
    }
  }

  // 15. Links
  {
    const stripped = doc.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
    const targets = [];
    for (const m of stripped.matchAll(/\]\(([^)]*)\)/g)) targets.push(m[1].trim());
    for (const m of doc.matchAll(/<a\b[^>]*\bhref=["']([^"']*)["']/gi)) targets.push(m[1].trim());
    const bad = [];
    const unresolved = [];
    const seen = new Set();
    for (const raw of targets) {
      const target = raw.replace(/\s+"[^"]*"$/, '').trim();
      if (seen.has(target)) continue;
      seen.add(target);
      if (isPlaceholderTarget(target)) { bad.push(target || '空链接'); continue; }
      if (target.startsWith('#') || target.startsWith('mailto:')) continue;
      if (/^https?:\/\//i.test(target)) continue;
      const clean = target.split('#')[0].split('?')[0];
      if (!clean) continue;
      if (!existsRel(clean)) unresolved.push(target);
    }
    if (bad.length) add('links', '链接完整性', 6, 'fail', `发现占位或空链接：${bad.slice(0, 3).map(s => '`' + s + '`').join('、')}。`, '替换为真实地址；导出时会同时生成 LICENSE 与语言版本文件。', 'content');
    else if (unresolved.length) add('links', '链接完整性', 6, 'warn', `有 ${unresolved.length} 个相对链接可能失效：${unresolved.slice(0, 3).map(s => '`' + s + '`').join('、')}。`, '确认目标文件已提交到仓库，或在导出时一并写入缺失文件。', 'content');
    else add('links', '链接完整性', 6, 'pass', '未发现空链接、占位链接或失效的相对链接。', '', 'content');
  }

  const score = Math.max(0, Math.min(100, checks.reduce((s, c) => s + c.earned, 0)));
  const grade = score >= 95 ? 'A+' : score >= 88 ? 'A' : score >= 78 ? 'B' : score >= 65 ? 'C' : 'D';
  const counts = { pass: checks.filter(c => c.status === 'pass').length, warn: checks.filter(c => c.status === 'warn').length, fail: checks.filter(c => c.status === 'fail').length };
  return { score, grade, checks, counts, weightsTotal: checks.reduce((s, c) => s + c.weight, 0) };
}

module.exports = { checkQuality, extractSection, subSection, countSectionHeadings };
