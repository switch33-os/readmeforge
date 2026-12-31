'use strict';

function codeBlock(lang, body) {
  return '```' + (lang || '') + '\n' + String(body).replace(/\s+$/, '') + '\n```';
}

function techStackRows(lang, data) {
  const { analysis, config, commands } = data;
  const zh = lang === 'zh';
  const rows = [];
  const kind = analysis.kindLabel ? analysis.kindLabel[lang] : analysis.kind;
  rows.push([zh ? '项目类型' : 'Project type', kind]);
  const top = analysis.languages && analysis.languages[0];
  if (top) {
    rows.push([zh ? '主要语言' : 'Primary language', zh
      ? `${top.name} · ${top.pct}%（${top.files} 个源码文件）`
      : `${top.name} · ${top.pct}% (${top.files} source files)`]);
  }
  if (analysis.requirement) rows.push([zh ? '运行时' : 'Runtime', analysis.requirement]);
  const fwNames = [];
  for (const fw of analysis.frameworks || []) {
    if (fw.category === 'language' && fw.name === analysis.primaryLanguage) continue;
    if (fwNames.includes(fw.name)) continue;
    fwNames.push(fw.name);
  }
  if (fwNames.length) rows.push([zh ? '核心框架' : 'Frameworks', fwNames.slice(0, 6).join(' · ')]);
  if (commands.test && commands.test.length) rows.push([zh ? '测试' : 'Testing', '`' + commands.test.join('` / `') + '`']);
  if (analysis.keyFiles.hasCI) {
    const wf = analysis.keyFiles.ciWorkflow ? analysis.keyFiles.ciWorkflow.split('/').pop() : '';
    rows.push([zh ? '持续集成' : 'CI', wf ? `GitHub Actions (\`${wf}\`)` : 'GitHub Actions']);
  }
  if (analysis.keyFiles.docker) rows.push([zh ? '容器化' : 'Containers', 'Docker']);
  return rows;
}

function contributingText(lang) {
  if (lang === 'zh') {
    return [
      '欢迎提交 Issue 和 Pull Request，一起把这个项目做得更好。',
      '',
      '1. Fork 本仓库并克隆到本地',
      '2. 创建分支：`git checkout -b feat/your-feature`',
      '3. 完成改动，并补充必要的测试或文档',
      '4. 提交改动：`git commit -m "feat: describe your change"`',
      '5. 推送分支并创建 Pull Request'
    ].join('\n');
  }
  return [
    'Issues and pull requests are welcome — let\'s make this project better together.',
    '',
    '1. Fork the repository and clone it locally',
    '2. Create a branch: `git checkout -b feat/your-feature`',
    '3. Make your change and add tests or docs when needed',
    '4. Commit your change: `git commit -m "feat: describe your change"`',
    '5. Push the branch and open a pull request'
  ].join('\n');
}

function generateReadme(lang, data) {
  const { analysis, config, commands, names, badgesMarkdown, diagram, license, usageMarkdown } = data;
  const zh = lang === 'zh';
  const L = zh ? 'zh' : 'en';
  const S = config.sections;
  const parts = [];

  // ---------- Header ----------
  const header = [];
  header.push('<div align="center">');
  header.push('');
  header.push(`# ${config.name}`);
  if (config.tagline[L]) {
    header.push('');
    header.push(`**${config.tagline[L]}**`);
  }
  if (data.switchLines && data.switchLines[L]) {
    header.push('');
    header.push(data.switchLines[L]);
  }
  if (S.badges && badgesMarkdown) {
    header.push('');
    header.push(badgesMarkdown);
  }
  header.push('');
  header.push('</div>');
  parts.push(header.join('\n'));

  if (config.description[L]) parts.push(config.description[L]);

  // ---------- Features ----------
  const features = (config.features && config.features[L]) || [];
  if (S.features && features.length) {
    parts.push([zh ? '## 功能特性' : '## Features', '', ...features.map(f => `- ${f}`)].join('\n'));
  }

  // ---------- Demo ----------
  if (S.demo && (config.demoImage || config.demoUrl)) {
    const demo = [zh ? '## 演示' : '## Demo', ''];
    if (config.demoImage) {
      demo.push(`![${config.name} ${zh ? '界面预览' : 'preview'}](${config.demoImage})`);
      demo.push('');
    }
    if (config.demoUrl) {
      demo.push(zh ? `在线体验：[${config.demoUrl}](${config.demoUrl})` : `Live demo: [${config.demoUrl}](${config.demoUrl})`);
      demo.push('');
    }
    parts.push(demo.join('\n').replace(/\n+$/, ''));
  }

  // ---------- Architecture ----------
  if (S.architecture) {
    const mm = diagram && diagram.mermaid && diagram.mermaid[L];
    if (mm) {
      parts.push([
        zh ? '## 架构' : '## Architecture',
        '',
        zh ? '下图展示了项目的模块划分与主要协作关系：' : 'The diagram below shows how the main modules fit together:',
        '',
        '```mermaid',
        mm,
        '```'
      ].join('\n'));
    }
  }

  // ---------- Tech stack ----------
  if (S.techStack) {
    const rows = techStackRows(lang, data);
    if (rows.length) {
      parts.push([
        zh ? '## 技术栈' : '## Tech Stack',
        '',
        zh ? '| 类别 | 内容 |' : '| Category | Details |',
        '| --- | --- |',
        ...rows.map(r => `| ${r[0]} | ${r[1]} |`)
      ].join('\n'));
    }
  }

  // ---------- Project structure ----------
  if (S.structure && analysis.treeLines && analysis.treeLines.length) {
    parts.push([
      zh ? '## 项目结构' : '## Project Structure',
      '',
      '```text',
      analysis.treeLines.join('\n'),
      '```'
    ].join('\n'));
  }

  // ---------- Quick start ----------
  if (S.quickstart) {
    const qs = [zh ? '## 快速开始' : '## Quick Start'];
    if (analysis.requirement) {
      qs.push('', zh ? '### 环境要求' : '### Requirements', '', `- ${analysis.requirement}`);
    }
    const installSteps = [];
    if (config.repoUrl) {
      installSteps.push(`git clone ${config.repoUrl}`);
      installSteps.push(`cd ${config.slug || analysis.slug || 'project'}`);
    }
    if (commands.install && commands.install.length) installSteps.push(...commands.install);
    if (installSteps.length) {
      qs.push('', zh ? '### 安装' : '### Installation', '');
      qs.push(config.repoUrl
        ? (zh ? '克隆仓库并安装依赖：' : 'Clone the repository and install dependencies:')
        : (commands.install && commands.install.length
          ? (zh ? '在项目目录中执行：' : 'From the project root, run:')
          : (zh ? '克隆或下载本仓库：' : 'Clone or download this repository:')));
      qs.push('', codeBlock('bash', installSteps.join('\n')));
    } else {
      qs.push('', zh ? '### 安装' : '### Installation', '');
      qs.push(zh ? '本项目无需额外安装依赖，克隆或下载仓库后即可使用。' : 'No extra dependencies are required — clone or download the repository and you are ready to go.');
    }
    if (commands.dev && commands.dev.length) {
      qs.push('', zh ? '### 启动' : '### Run', '', codeBlock('bash', commands.dev.join('\n')));
    }
    if (commands.build && commands.build.length) {
      qs.push('', zh ? '### 构建' : '### Build', '', codeBlock('bash', commands.build.join('\n')));
    }
    parts.push(qs.join('\n'));
  }

  // ---------- Usage ----------
  const usage = usageMarkdown && usageMarkdown[L];
  if (S.usage && usage) {
    parts.push([zh ? '## 使用示例' : '## Usage', '', String(usage).replace(/\s+$/, '')].join('\n'));
  }

  // ---------- Roadmap ----------
  const roadmap = (config.roadmap && config.roadmap[L]) || [];
  if (S.roadmap && roadmap.length) {
    const items = roadmap.map(item => {
      const s = String(item).trim();
      return s.startsWith('- ') || s.startsWith('* ') ? s : `- ${s}`;
    });
    parts.push([zh ? '## 路线图' : '## Roadmap', '', ...items].join('\n'));
  }

  // ---------- Contributing ----------
  if (S.contributing) {
    const lines = [zh ? '## 参与贡献' : '## Contributing', '', contributingText(lang)];
    parts.push(lines.join('\n'));
  }

  // ---------- License ----------
  if (S.license) {
    const licName = license ? license.name : config.license;
    const short = license ? license.id : config.license;
    const label = short === 'MIT' ? 'MIT' : licName;
    parts.push([
      zh ? '## 许可证' : '## License',
      '',
      zh
        ? `本项目基于 [${label}](LICENSE) 许可证开源。完整条款请查看 [LICENSE](LICENSE)。`
        : `Released under the [${label}](LICENSE) license. See [LICENSE](LICENSE) for the full text.`
    ].join('\n'));
  }

  return parts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

module.exports = { generateReadme, techStackRows, contributingText, codeBlock };
