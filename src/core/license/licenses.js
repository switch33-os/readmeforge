'use strict';

const fs = require('fs');
const path = require('path');

const LICENSE_CATALOG = [
  {
    id: 'MIT', spdx: 'MIT', name: 'MIT License', color: '2f7d4f',
    summary: '最宽松、最流行的许可证。保留版权声明即可自由使用、修改和分发。',
    useCases: '希望被最广泛采用：个人项目、开发库、CLI 工具，以及商业友好的开源项目。',
    permissions: ['商业使用', '修改', '分发', '私密使用', '再许可'],
    conditions: ['保留版权与许可声明'],
    limitations: ['不提供担保', '作者不承担连带责任']
  },
  {
    id: 'Apache-2.0', spdx: 'Apache-2.0', name: 'Apache License 2.0', color: '2f6fb3',
    summary: '宽松许可证，包含明确的专利授权与商标条款，适合企业级项目。',
    useCases: '企业参与、涉及专利风险的基础设施、框架与平台型项目。',
    permissions: ['商业使用', '修改', '分发', '专利授权', '私密使用'],
    conditions: ['保留版权、许可与 NOTICE 声明', '标明修改内容'],
    limitations: ['不提供担保', '不授予商标权', '作者不承担连带责任']
  },
  {
    id: 'BSD-3-Clause', spdx: 'BSD-3-Clause', name: 'BSD 3-Clause License', color: '2f6fb3',
    summary: '宽松许可证，在保留声明之外，禁止未经许可用作者名义为衍生产品背书。',
    useCases: '开发库、基础组件，以及不希望作者名义被用于营销的项目。',
    permissions: ['商业使用', '修改', '分发', '私密使用'],
    conditions: ['保留版权与许可声明', '不得用作者名义为衍生产品背书'],
    limitations: ['不提供担保', '作者不承担连带责任']
  },
  {
    id: 'ISC', spdx: 'ISC', name: 'ISC License', color: '2f7d4f',
    summary: '功能上与 MIT 等价的极简宽松许可证，条款更短、更直接。',
    useCases: '偏好极简文本的库、脚本与小工具。',
    permissions: ['商业使用', '修改', '分发', '私密使用'],
    conditions: ['保留版权与许可声明'],
    limitations: ['不提供担保', '作者不承担连带责任']
  },
  {
    id: 'GPL-3.0', spdx: 'GPL-3.0-only', name: 'GNU GPL v3.0', color: 'b5651d',
    summary: '强 Copyleft 许可证：分发衍生作品时，必须以相同许可证开放完整源代码。',
    useCases: '希望衍生作品持续保持开源的软件、桌面工具与系统项目。',
    permissions: ['商业使用', '修改', '分发', '专利授权', '私密使用'],
    conditions: ['衍生作品以 GPL-3.0 开源', '提供完整对应源码', '保留版权与许可声明', '标明修改内容'],
    limitations: ['不提供担保', '作者不承担连带责任', '不得附加额外限制']
  },
  {
    id: 'MPL-2.0', spdx: 'MPL-2.0', name: 'Mozilla Public License 2.0', color: '7b4fa3',
    summary: '文件级弱 Copyleft：被修改的 MPL 文件需保持 MPL，可与闭源代码组合分发。',
    useCases: '希望核心改进回馈社区，同时允许与闭源模块集成的项目。',
    permissions: ['商业使用', '修改', '分发', '专利授权', '私密使用'],
    conditions: ['修改的 MPL 文件以 MPL 开源', '保留版权与许可声明', '提供对应源码'],
    limitations: ['不提供担保', '作者不承担连带责任', '不授予商标权']
  },
  {
    id: 'Unlicense', spdx: 'Unlicense', name: 'The Unlicense', color: '3b7d7a',
    summary: '放弃全部著作权，将作品贡献至公有领域，不附加任何使用限制。',
    useCases: '希望零负担复用的代码片段、模板与示例项目。',
    permissions: ['商业使用', '修改', '分发', '私密使用', '无附加条件'],
    conditions: ['无需保留声明（建议保留）'],
    limitations: ['不提供担保', '作者不承担连带责任']
  }
];

const TEXT_FILES = {
  'MIT': 'mit.txt',
  'Apache-2.0': 'apache-2.0.txt',
  'BSD-3-Clause': 'bsd-3-clause.txt',
  'ISC': 'isc.txt',
  'GPL-3.0': 'gpl-3.0.txt',
  'MPL-2.0': 'mpl-2.0.txt',
  'Unlicense': 'unlicense.txt'
};

function getLicenseMeta(id) {
  return LICENSE_CATALOG.find(l => l.id === id) || null;
}

function licenseTemplate(id) {
  const file = TEXT_FILES[id];
  if (!file) return '';
  return fs.readFileSync(path.join(__dirname, 'texts', file), 'utf8');
}

function normalizeLicenseId(id) {
  if (!id) return null;
  const s = String(id).trim();
  if (getLicenseMeta(s)) return s;
  const lower = s.toLowerCase();
  const found = LICENSE_CATALOG.find(l => l.id.toLowerCase() === lower || l.spdx.toLowerCase() === lower || l.name.toLowerCase() === lower);
  return found ? found.id : null;
}

function buildLicense(config) {
  const id = normalizeLicenseId(config.license) || 'MIT';
  const meta = getLicenseMeta(id);
  const year = String(config.year || new Date().getFullYear());
  const author = String(config.author || `${config.name || 'Project'} contributors`);
  let text = licenseTemplate(id);
  text = text.replace(/\{\{YEAR\}\}/g, year).replace(/\{\{AUTHOR\}\}/g, author);
  if (!text.endsWith('\n')) text += '\n';
  return {
    id: meta.id, spdx: meta.spdx, name: meta.name, color: meta.color,
    year, author, text,
    summary: meta.summary, useCases: meta.useCases,
    permissions: meta.permissions, conditions: meta.conditions, limitations: meta.limitations
  };
}

/** All license texts, used by ZIP exports without re-reading disk. */
function loadAllLicenseTemplates() {
  const out = {};
  for (const l of LICENSE_CATALOG) out[l.id] = licenseTemplate(l.id);
  return out;
}

module.exports = { LICENSE_CATALOG, getLicenseMeta, licenseTemplate, normalizeLicenseId, buildLicense, loadAllLicenseTemplates };
