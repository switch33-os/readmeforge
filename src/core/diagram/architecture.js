'use strict';

const { escapeXml } = require('../generate/badges.js');

const LAYER_META = {
  input: { title: { zh: '项目输入', en: 'Input' }, color: '#64748b' },
  interface: { title: { zh: '交互入口', en: 'Entry Points' }, color: '#d95a2b' },
  service: { title: { zh: '服务层', en: 'Services' }, color: '#3b5bdb' },
  core: { title: { zh: '核心模块', en: 'Core Modules' }, color: '#0f766e' },
  data: { title: { zh: '数据层', en: 'Data Layer' }, color: '#7c5cbf' },
  output: { title: { zh: '文档产物', en: 'Outputs' }, color: '#2f7d4f' }
};
const LAYER_ORDER = ['input', 'interface', 'service', 'core', 'data', 'output'];

const ROLE_PRIORITY = { analyze: 10, diagram: 20, generate: 30, license: 40, check: 50, export: 60, other: 70 };

function roleOf(base) {
  const b = String(base || '').toLowerCase();
  if (/analy|pars|scan/.test(b)) return 'analyze';
  if (/diagram|architect/.test(b)) return 'diagram';
  if (/generat|template|render/.test(b)) return 'generate';
  if (/quality|check|lint/.test(b)) return 'check';
  if (/license/.test(b)) return 'license';
  if (/export|zip|pack/.test(b)) return 'export';
  if (/server|backend/.test(b)) return 'server';
  if (/cli|command|cmd/.test(b)) return 'cli';
  if (/api|route|controller|handler|endpoint/.test(b)) return 'api';
  if (/service/.test(b)) return 'service';
  if (/web|studio|front|ui|component|page|view|client/.test(b)) return 'web';
  if (/store|db|model|schema|repositor|storage|data/.test(b)) return 'data';
  return 'other';
}

function sanitizeId(s) {
  return String(s).replace(/[^a-zA-Z0-9_]/g, '_');
}

function truncate(s, max) {
  const str = String(s == null ? '' : s);
  if (str.length <= max) return str;
  return str.slice(0, Math.max(1, max - 1)) + '…';
}

function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

function uniqEdges(edges) {
  const seen = new Set();
  const out = [];
  for (const e of edges) {
    if (!e || !e.from || !e.to || e.from === e.to) continue;
    const key = `${e.from}->${e.to}:${e.style || 'solid'}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ from: e.from, to: e.to, style: e.style || 'solid' });
  }
  return out;
}

function buildArchitecture(analysis, config) {
  const archCfg = (config && config.architecture) || {};
  const buckets = { input: [], interface: [], service: [], core: [], data: [], output: [] };

  if (archCfg.includeInput !== false) {
    const fileCount = analysis.stats.files;
    const srcCount = analysis.stats.sourceFiles;
    buckets.input.push({
      id: 'repo', role: 'input', path: '',
      label: { zh: '项目仓库', en: 'Repository' },
      hint: { zh: `${srcCount} 个源码文件 · 共 ${fileCount} 个文件`, en: `${srcCount} source files · ${fileCount} total` }
    });
  }

  const modules = Array.isArray(analysis.modules) ? analysis.modules : [];
  const sortedModules = [...modules].sort((a, b) => (ROLE_PRIORITY[roleOf(a.base)] || 70) - (ROLE_PRIORITY[roleOf(b.base)] || 70) || b.files - a.files);
  const usedIds = new Set(['repo', 'output', 'cli', 'output_node']);
  const layerCount = { interface: 0, service: 0, core: 0, data: 0 };
  for (const m of sortedModules) {
    const layerKey = ['interface', 'service', 'core', 'data'].includes(m.layer) ? m.layer : 'core';
    const role = roleOf(m.base);
    let id = sanitizeId(`${layerKey === 'interface' ? 'ui' : layerKey}_${m.base.replace(/[^a-zA-Z0-9]+/g, '_')}`);
    if (usedIds.has(id)) id = `${id}_${++layerCount[layerKey]}`;
    usedIds.add(id);
    const filesText = { zh: `${m.path} · ${m.files} 个文件`, en: `${m.path} · ${m.files} file${m.files === 1 ? '' : 's'}` };
    buckets[layerKey].push({
      id, role, path: m.path, files: m.files,
      label: { zh: m.label.zh, en: m.label.en },
      hint: filesText
    });
  }

  const hasCliModule = buckets.interface.some(n => n.role === 'cli' || /cli|command/i.test(n.path));
  const entry = (analysis.entryPoints || []).find(p => /(^|\/)(bin|cmd)\//.test(p)) || (analysis.entryPoints || [])[0];
  if ((analysis.kind === 'cli' || (analysis.bin && Object.keys(analysis.bin).length)) && !hasCliModule) {
    buckets.interface.unshift({
      id: 'cli', role: 'cli', path: entry || '',
      label: { zh: 'CLI 命令行', en: 'CLI' },
      hint: { zh: entry || '命令行入口', en: entry || 'command-line entry' }
    });
  }

  const caps = { interface: 4, service: 4, core: 6, data: 4 };
  for (const key of ['interface', 'service', 'core', 'data']) {
    const cap = caps[key];
    const nodes = buckets[key];
    if (nodes.length > cap) {
      const kept = nodes.slice(0, cap - 1);
      const rest = nodes.slice(cap - 1);
      kept.push({
        id: sanitizeId(`${key}_more`), role: 'other', merged: true, path: '',
        label: { zh: `其他 ${rest.length} 个模块`, en: `${rest.length} more modules` },
        hint: { zh: truncate(rest.map(n => n.label.zh).join('、'), 34), en: truncate(rest.map(n => n.label.en).join(', '), 34) }
      });
      buckets[key] = kept;
    }
  }

  const hasCodeLayer = buckets.interface.length + buckets.service.length + buckets.core.length + buckets.data.length > 0;
  if (!hasCodeLayer) {
    buckets.core.push({
      id: 'core_source', role: 'other', path: '.', files: analysis.stats.sourceFiles,
      label: { zh: '核心代码', en: 'Core Code' },
      hint: { zh: `${analysis.stats.sourceFiles} 个源码文件`, en: `${analysis.stats.sourceFiles} source files` }
    });
  }

  if (archCfg.includeOutput !== false) {
    buckets.output.push({
      id: 'output', role: 'output', path: '',
      label: { zh: '文档产物', en: 'Outputs' },
      hint: { zh: 'README · LICENSE · 架构图', en: 'README · LICENSE · diagrams' }
    });
  }

  const layerIndices = {};
  const layers = [];
  for (const key of LAYER_ORDER) {
    if (!buckets[key].length) continue;
    layerIndices[key] = layers.length;
    layers.push({ key, title: { ...LAYER_META[key].title }, color: LAYER_META[key].color, nodes: buckets[key] });
  }

  const loc = new Map();
  layers.forEach((layer, li) => layer.nodes.forEach(n => loc.set(n.id, { node: n, layer, li })));

  const edges = [];
  const addEdge = (from, to, style = 'solid') => {
    if (from && to && from !== to && loc.has(from) && loc.has(to)) edges.push({ from, to, style });
  };

  const have = (cond) => Boolean(cond);
  const iface = buckets.interface, service = buckets.service, core = buckets.core, data = buckets.data;
  const byRole = (role, arr) => arr.find(n => n.role === role);
  const analyzer = byRole('analyze', core) || core[0] || null;
  const generator = byRole('generate', core) || null;
  const diagram = byRole('diagram', core) || null;
  const checker = byRole('check', core) || null;
  const license = byRole('license', core) || null;
  const exporter = byRole('export', core) || null;
  const knownRoles = core.some(n => ['analyze', 'generate', 'diagram', 'check', 'license', 'export'].includes(n.role));

  const repo = buckets.input[0] || null;
  const output = buckets.output[0] || null;

  if (repo && analyzer) addEdge(repo.id, analyzer.id);

  for (const n of iface) {
    const targetsService = ['web', 'ui', 'client', 'api'].includes(n.role) && service.length > 0;
    if (targetsService) addEdge(n.id, service[0].id);
    else if (service.length > 0 && n.role === 'web') addEdge(n.id, service[0].id);
    else if (analyzer) addEdge(n.id, analyzer.id);
    else if (core[0]) addEdge(n.id, core[0].id);
    else if (service[0]) addEdge(n.id, service[0].id);
  }
  for (const n of service) {
    if (analyzer && n.id !== analyzer.id) addEdge(n.id, analyzer.id);
    else if (core[0]) addEdge(n.id, core[0].id);
    else if (data[0]) addEdge(n.id, data[0].id);
  }

  if (knownRoles) {
    if (analyzer) {
      if (diagram && diagram.id !== analyzer.id) addEdge(analyzer.id, diagram.id);
      if (generator && generator.id !== analyzer.id) addEdge(analyzer.id, generator.id);
      if (checker && checker.id !== analyzer.id) addEdge(analyzer.id, checker.id);
    }
    if (diagram && generator) addEdge(diagram.id, generator.id);
    for (const n of core) {
      if (!['analyze', 'generate', 'diagram', 'check', 'license', 'export'].includes(n.role)) {
        if (analyzer && analyzer.id !== n.id) addEdge(analyzer.id, n.id);
      }
    }
    if (data.length) {
      for (const d of data) {
        if (generator) addEdge(generator.id, d.id, 'solid');
        if (output && !exporter) addEdge(d.id, output.id);
      }
    }
    if (generator && exporter) addEdge(generator.id, exporter.id);
    if (license && exporter) addEdge(license.id, exporter.id);
    if (exporter) {
      if (output) addEdge(exporter.id, output.id);
      if (generator && !output) addEdge(generator.id, exporter.id);
    } else if (generator && output) {
      addEdge(generator.id, output.id);
    }
    if (checker && !generator && !exporter && output) addEdge(checker.id, output.id);
    if (!generator && !exporter && !checker) {
      for (const n of core) {
        if (n.role !== 'analyze' && n.role !== 'license') continue;
      }
    }
  } else if (core.length) {
    for (let i = 0; i < core.length - 1; i++) addEdge(core[i].id, core[i + 1].id);
    const tail = core[core.length - 1];
    if (output) addEdge(tail.id, output.id);
    if (data.length) {
      for (const d of data) {
        addEdge(tail.id, d.id);
        if (output) addEdge(d.id, output.id);
      }
    }
  } else if (repo && core.length === 0) {
    if (iface.length && output) addEdge(iface[0].id, output.id);
    if (service.length && !iface.length && output) addEdge(service[0].id, output.id);
  }
  if (data.length && !knownRoles) {
    for (const d of data) if (output && !exporter) addEdge(d.id, output.id);
  }
  if (core.length && !knownRoles && data.length) {
    for (const d of data) {
      if (generator) addEdge(generator.id, d.id);
      else if (core[0]) addEdge(core[0].id, d.id);
    }
  }

  const finalEdges = uniqEdges(edges).filter(e => {
    const s = loc.get(e.from), t = loc.get(e.to);
    if (!s || !t) return false;
    if (s.li > t.li) return false;
    return true;
  });

  const diagramModel = { layers, edges: finalEdges };
  const zh = renderMermaid(layers, finalEdges, 'zh');
  const en = renderMermaid(layers, finalEdges, 'en');
  const svgZh = renderArchitectureSvg(diagramModel, 'zh');
  const svgEn = renderArchitectureSvg(diagramModel, 'en');

  return {
    layers,
    edges: finalEdges,
    mermaid: { zh, en },
    svg: { zh: svgZh.svg, en: svgEn.svg },
    width: svgZh.width,
    height: svgZh.height
  };
}

function renderMermaid(layers, edges, lang) {
  const L = lang === 'en' ? 'en' : 'zh';
  const lines = [`%% ReadmeForge architecture diagram (${L})`, 'flowchart TB'];
  const idMap = new Map();
  for (const layer of layers) {
    lines.push(`  subgraph L_${layer.key}["${layer.title[L].replace(/"/g, "'")}"]`);
    for (const n of layer.nodes) {
      idMap.set(n.id, n.id);
      const text = `${n.label[L]}<br/>${n.hint[L]}`.replace(/"/g, "'").replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/&lt;br\/&gt;/g, '<br/>');
      lines.push(`    ${n.id}["${text}"]`);
    }
    lines.push('  end');
  }
  for (const e of edges) {
    if (!idMap.has(e.from) || !idMap.has(e.to)) continue;
    lines.push(`  ${e.from} ${e.style === 'dashed' ? '-.->' : '-->'} ${e.to}`);
  }
  for (const layer of layers) {
    const meta = LAYER_META[layer.key];
    lines.push(`  classDef cls_${layer.key} fill:#ffffff,stroke:${meta.color},stroke-width:1px,color:#1c1f23`);
    lines.push(`  class ${layer.nodes.map(n => n.id).join(',')} cls_${layer.key}`);
    lines.push(`  style L_${layer.key} fill:#f7f4ee,stroke:#e3ddd2,color:${meta.color}`);
  }
  return lines.join('\n');
}

function layoutDiagram(layers) {
  const W = 860, padX = 30, layerW = W - padX * 2, topPad = 24, layerGap = 22;
  const NODE_H = 58, ROW_GAP = 34, NODE_W = 236, NODE_GAP = 18, HEADER_H = 44, BOTTOM_PAD = 20, FOOTER_H = 26;
  let y = topPad;
  const placed = [];
  layers.forEach((layer, li) => {
    const rows = chunk(layer.nodes, 3);
    const layerH = HEADER_H + rows.length * NODE_H + (rows.length - 1) * ROW_GAP + BOTTOM_PAD;
    rows.forEach((rowNodes, r) => {
      const rowW = rowNodes.length * NODE_W + (rowNodes.length - 1) * NODE_GAP;
      const startX = padX + (layerW - rowW) / 2;
      const rowY = y + HEADER_H + r * (NODE_H + ROW_GAP);
      rowNodes.forEach((n, c) => {
        placed.push({ node: n, layerIndex: li, layerKey: layer.key, x: startX + c * (NODE_W + NODE_GAP), y: rowY, w: NODE_W, h: NODE_H, row: r, col: c });
      });
    });
    y += layerH + layerGap;
  });
  const height = Math.ceil(y - layerGap + 16 + FOOTER_H);
  return { W, height, topPad, layerGap, layerW, padX, NODE_H, HEADER_H, FOOTER_H, placed };
}

function renderArchitectureSvg(diagram, lang) {
  const L = lang === 'en' ? 'en' : 'zh';
  const { layers, edges } = diagram;
  const lay = layoutDiagram(layers);
  const { W, height, padX, layerW, topPad, layerGap, NODE_H, HEADER_H } = lay;
  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" width="${W}" height="${height}" role="img" aria-label="${escapeXml('ReadmeForge architecture diagram')}" font-family="'Segoe UI','PingFang SC','Microsoft YaHei',Helvetica,Arial,sans-serif">`);
  parts.push(`<defs><marker id="rf-arrow" viewBox="0 0 10 10" refX="8.2" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#a29b8f"/></marker></defs>`);
  parts.push(`<rect x="0" y="0" width="${W}" height="${height}" rx="18" fill="#fbf9f5"/>`);

  let ly = topPad;
  for (const layer of layers) {
    const rows = chunk(layer.nodes, 3);
    const layerH = HEADER_H + rows.length * NODE_H + (rows.length - 1) * 34 + 20;
    const color = layer.color;
    parts.push(`<rect x="${padX}" y="${ly}" width="${layerW}" height="${layerH}" rx="16" fill="${color}" fill-opacity="0.05" stroke="${color}" stroke-opacity="0.2" stroke-width="1"/>`);
    parts.push(`<circle cx="${padX + 20}" cy="${ly + 24}" r="3.2" fill="${color}"/>`);
    parts.push(`<text x="${padX + 30}" y="${ly + 28}" font-size="11" font-weight="700" letter-spacing="0.6" fill="${color}">${escapeXml(layer.title[L])}</text>`);
    ly += layerH + layerGap;
  }

  const nodeById = new Map();
  for (const p of lay.placed) nodeById.set(p.node.id, p);

  for (const e of edges) {
    const s = nodeById.get(e.from), t = nodeById.get(e.to);
    if (!s || !t) continue;
    const dash = e.style === 'dashed' ? ' stroke-dasharray="5 5"' : '';
    let d = '';
    if (s.layerIndex === t.layerIndex) {
      if (s.row === t.row && t.col === s.col + 1) {
        const x1 = s.x + s.w, y1 = s.y + s.h / 2, x2 = t.x - 2, y2 = t.y + t.h / 2;
        const k = (x2 - x1) * 0.45;
        d = `M ${x1} ${y1} C ${x1 + k} ${y1}, ${x2 - k} ${y2}, ${x2} ${y2}`;
      } else if (s.row === t.row && t.col > s.col + 1) {
        const x1 = s.x + s.w / 2, yb = s.y + s.h, yR = yb + 16;
        const x2 = t.x + t.w / 2, sign = Math.sign(x2 - x1) || 1, dx = 16 * sign;
        d = `M ${x1} ${yb} C ${x1} ${yR}, ${x1} ${yR}, ${x1 + dx} ${yR} L ${x2 - dx} ${yR} C ${x2} ${yR}, ${x2} ${yR}, ${x2} ${t.y + t.h - 1}`;
      } else {
        continue;
      }
    } else {
      const sx = s.x + s.w / 2, sy = s.y + s.h, tx = t.x + t.w / 2, ty = t.y - 2;
      const dy = ty - sy;
      const off = Math.max(15, Math.min(56, dy * 0.42));
      d = `M ${sx} ${sy} C ${sx} ${sy + off}, ${tx} ${ty - off}, ${tx} ${ty}`;
    }
    parts.push(`<path d="${d}" fill="none" stroke="#a29b8f" stroke-width="1.4" stroke-linecap="round" marker-end="url(#rf-arrow)"${dash}/>`);
  }

  for (const p of lay.placed) {
    const layer = layers[p.layerIndex];
    const color = layer.color;
    const label = truncate(p.node.label[L], 18);
    const hint = truncate(p.node.hint[L], 34);
    parts.push(`<g>`);
    parts.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="11" fill="#ffffff" stroke="#e6e0d5" stroke-width="1"/>`);
    parts.push(`<rect x="${p.x}" y="${p.y + 15}" width="3" height="${p.h - 30}" rx="1.5" fill="${color}"/>`);
    parts.push(`<text x="${p.x + 16}" y="${p.y + 25}" font-size="13.5" font-weight="600" fill="#1c1f23">${escapeXml(label)}</text>`);
    parts.push(`<text x="${p.x + 16}" y="${p.y + 43}" font-size="10.5" fill="#7d776c">${escapeXml(hint)}</text>`);
    parts.push(`</g>`);
  }

  const footText = L === 'zh' ? '由 ReadmeForge 根据项目目录自动生成' : 'Auto-generated by ReadmeForge from the repository';
  parts.push(`<text x="${W - padX}" y="${height - 16}" text-anchor="end" font-size="10" fill="#a39c90">${escapeXml(footText)}</text>`);
  parts.push('</svg>');
  return { svg: parts.join(''), width: W, height };
}

module.exports = { buildArchitecture, renderMermaid, renderArchitectureSvg, LAYER_META };
