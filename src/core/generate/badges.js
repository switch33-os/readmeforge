'use strict';

const { getLicenseMeta } = require('../license/licenses.js');
const { EXT_LANG } = require('../analyze/analyzer.js');

function escapeXml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function shieldsEscape(s) {
  return encodeURIComponent(String(s).replace(/-/g, '--').replace(/_/g, '__').replace(/ /g, '_'));
}

function staticBadgeUrl(label, message, color) {
  return `https://img.shields.io/badge/${shieldsEscape(label)}-${shieldsEscape(message)}-${String(color).replace(/^#/, '')}`;
}

function parseGithub(repoUrl) {
  if (!repoUrl) return null;
  const m = String(repoUrl).match(/^https?:\/\/github\.com\/([^/\s]+)\/([^/?#\s]+)/i);
  if (!m) return null;
  return { owner: m[1], repo: m[2].replace(/\.git$/, '') };
}

function textWidth(str) {
  let w = 0;
  for (const ch of String(str)) {
    const code = ch.codePointAt(0);
    if (code > 0x2e80) w += 11.2;
    else if ('iljI.,:;|!\'`'.includes(ch)) w += 3.4;
    else if ('mwMW@'.includes(ch)) w += 9.2;
    else w += 6.7;
  }
  return w;
}

/** Offline-friendly flat badge used in the Studio preview (not the exported README). */
function renderBadgeSvg({ label, message, color }) {
  const l = String(label == null ? '' : label);
  const m = String(message == null ? '' : message);
  const bg = '#' + String(color || '555555').replace(/^#/, '');
  const lw = Math.max(26, Math.ceil(textWidth(l) + 12));
  const rw = Math.max(26, Math.ceil(textWidth(m) + 12));
  const w = lw + rw;
  const lx = (lw / 2).toFixed(1);
  const rx = (lw + rw / 2).toFixed(1);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" viewBox="0 0 ${w} 20" role="img" aria-label="${escapeXml(l)}: ${escapeXml(m)}">`
    + `<linearGradient id="g" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>`
    + `<clipPath id="c"><rect width="${w}" height="20" rx="3" fill="#fff"/></clipPath>`
    + `<g clip-path="url(#c)"><rect width="${lw}" height="20" fill="#555555"/><rect x="${lw}" width="${rw}" height="20" fill="${bg}"/><rect width="${w}" height="20" fill="url(#g)"/></g>`
    + `<g fill="#fff" text-anchor="middle" font-family="Verdana,DejaVu Sans,Geneva,sans-serif" font-size="11">`
    + `<text x="${lx}" y="15" fill="#010101" fill-opacity=".28">${escapeXml(l)}</text><text x="${lx}" y="14">${escapeXml(l)}</text>`
    + `<text x="${rx}" y="15" fill="#010101" fill-opacity=".28">${escapeXml(m)}</text><text x="${rx}" y="14">${escapeXml(m)}</text>`
    + '</g></svg>';
}

function runtimeBadgeInfo(analysis) {
  const req = String(analysis.requirement || '');
  const eco = analysis.ecosystem;
  const table = {
    node: ['node', '>= 18', '339933'],
    python: ['python', '>= 3.9', '3776ab'],
    go: ['go', '>= 1.20', '00ADD8'],
    rust: ['rust', 'stable', 'b7410e'],
    java: ['java', '17+', 'b07219'],
    ruby: ['ruby', '>= 3.0', 'cc342d'],
    php: ['php', '>= 8.1', '777bb4'],
    dotnet: ['.net', '8.0', '512bd4'],
    dart: ['dart', '>= 3.0', '0175c2'],
    swift: ['swift', '>= 5.9', 'F05138']
  };
  if (!table[eco]) return null;
  const [label, fallback, color] = table[eco];
  let message = fallback;
  if (req) {
    const cleaned = req.replace(/^(Node\.js|Python|Go|Rust|Java|Ruby|PHP|\.NET|Dart|Swift|Flutter|JDK)\s*/i, '').trim();
    if (cleaned) message = cleaned.replace(/^>=\s*/, '>= ');
  }
  if (eco === 'dart' && analysis.runtime === 'Flutter') return { label: 'flutter', message: message || '>= 3.0', color: '02569b' };
  return { label, message, color };
}

function buildBadgeCatalog(analysis, config) {
  const gh = parseGithub(config.repoUrl || analysis.repoUrl);
  const catalog = [];
  const lic = getLicenseMeta(config.license) || getLicenseMeta('MIT');

  catalog.push({
    id: 'license', group: 'standard', label: 'License', message: lic.id, color: lic.color,
    alt: 'License', link: 'LICENSE', available: true,
    preview: { label: 'License', message: lic.id, color: lic.color }
  });

  if (analysis.primaryLanguage) {
    const color = (EXT_LANG[Object.keys(EXT_LANG).find(k => EXT_LANG[k][0] === analysis.primaryLanguage)] || [null, '2f6fb3'])[1].replace('#', '');
    catalog.push({
      id: 'language', group: 'standard', label: 'Language', message: analysis.primaryLanguage, color,
      alt: 'Language', link: config.repoUrl || '', available: true,
      preview: { label: 'Language', message: analysis.primaryLanguage, color }
    });
  }

  catalog.push({
    id: 'version', group: 'standard', label: 'Version', message: analysis.version ? `v${analysis.version}` : '0.1.0',
    color: '2f6fb3', alt: 'Version', link: config.repoUrl || '', available: Boolean(analysis.version),
    reason: analysis.version ? '' : '未在清单文件中找到版本号',
    preview: { label: 'Version', message: analysis.version ? `v${analysis.version}` : '0.1.0', color: '2f6fb3' }
  });

  const rt = runtimeBadgeInfo(analysis);
  catalog.push({
    id: 'runtime', group: 'standard', label: rt ? rt.label : 'runtime', message: rt ? rt.message : '', color: rt ? rt.color : '555555',
    alt: 'Runtime', link: '', available: Boolean(rt), reason: rt ? '' : '暂不支持为当前技术栈生成运行时徽章',
    preview: rt ? { label: rt.label, message: rt.message, color: rt.color } : null
  });

  const hasCiBadge = Boolean(analysis.keyFiles.ciWorkflow && gh);
  let testsBadge = null;
  if (hasCiBadge) {
    const wf = String(analysis.keyFiles.ciWorkflow).split('/').pop();
    const url = `https://github.com/${gh.owner}/${gh.repo}/actions/workflows/${encodeURIComponent(wf)}/badge.svg`;
    testsBadge = {
      id: 'tests', group: 'standard', label: 'Tests', message: 'passing', color: '2f7d4f', alt: 'Tests',
      link: `https://github.com/${gh.owner}/${gh.repo}/actions`, available: true, dynamic: true, url,
      preview: { label: 'tests', message: 'passing', color: '2f7d4f' },
      reason: ''
    };
  } else {
    testsBadge = {
      id: 'tests', group: 'standard', label: 'Tests', message: 'passing', color: '2f7d4f', alt: 'Tests',
      link: '', available: false, preview: { label: 'tests', message: 'passing', color: '2f7d4f' },
      reason: analysis.keyFiles.ciWorkflow ? '填写 GitHub 仓库地址后即可生成 CI 状态徽章' : '未检测到 CI 工作流，暂不生成测试徽章'
    };
  }
  catalog.push(testsBadge);

  catalog.push({
    id: 'stars', group: 'standard', label: 'Stars', message: 'GitHub', color: '24292f', alt: 'GitHub Stars',
    link: gh ? `https://github.com/${gh.owner}/${gh.repo}` : '', available: Boolean(gh), dynamic: true,
    url: gh ? `https://img.shields.io/github/stars/${gh.owner}/${gh.repo}` : '',
    reason: gh ? '' : '填写 GitHub 仓库地址后可生成 Star 数徽章',
    preview: { label: 'GitHub', message: 'stars', color: '24292f' }
  });

  catalog.push({
    id: 'prs', group: 'standard', label: 'PRs', message: 'welcome', color: 'e2582b', alt: 'PRs Welcome',
    link: gh ? `https://github.com/${gh.owner}/${gh.repo}/pulls` : '', available: true,
    preview: { label: 'PRs', message: 'welcome', color: 'e2582b' }
  });

  const custom = Array.isArray(config.customBadges) ? config.customBadges : [];
  custom.forEach((b, i) => {
    if (!b || !b.label) return;
    const label = String(b.label);
    const message = String(b.message == null ? '' : b.message);
    const color = String(b.color || 'e2582b').replace(/^#/, '').replace(/[^0-9a-fA-F]/g, '') || 'e2582b';
    catalog.push({
      id: `custom-${i + 1}`, group: 'custom', label, message, color, alt: label,
      link: b.link || '', available: true, custom: true,
      preview: { label, message, color }
    });
  });

  for (const b of catalog) {
    if (b.dynamic) {
      b.url = b.url || '';
    } else {
      b.url = staticBadgeUrl(b.label, b.message, b.color);
    }
    b.markdown = b.link ? `[![${b.alt}](${b.url})](${b.link})` : `![${b.alt}](${b.url})`;
    b.svg = b.preview ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderBadgeSvg(b.preview)) : '';
  }
  return catalog;
}

function defaultBadgeSelection(catalog) {
  const defaults = ['license', 'language', 'version', 'runtime', 'tests', 'prs'];
  const ids = catalog.filter(b => defaults.includes(b.id) && b.available).map(b => b.id);
  for (const b of catalog) if (b.custom) ids.push(b.id);
  return [...new Set(ids)];
}

function resolveBadges(analysis, config) {
  const catalog = buildBadgeCatalog(analysis, config);
  const wanted = Array.isArray(config.badges) ? config.badges : defaultBadgeSelection(catalog);
  const byId = new Map(catalog.map(b => [b.id, b]));
  const list = [];
  for (const id of wanted) {
    const b = byId.get(id);
    if (b && b.available && !list.includes(b)) list.push(b);
  }
  const selectedIds = list.map(b => b.id);
  return {
    catalog,
    selectedIds,
    list: list.map(b => ({
      id: b.id, label: b.label, message: b.message, color: b.color, alt: b.alt, url: b.url, link: b.link,
      markdown: b.markdown, group: b.group, custom: Boolean(b.custom), dynamic: Boolean(b.dynamic),
      preview: b.preview, svg: b.svg
    })),
    markdown: list.map(b => b.markdown).join(' ')
  };
}

module.exports = { buildBadgeCatalog, defaultBadgeSelection, resolveBadges, renderBadgeSvg, staticBadgeUrl, parseGithub, shieldsEscape, escapeXml };
