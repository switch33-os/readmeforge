/* ReadmeForge Studio client */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => window.RFMarkdown.escapeHtml(s == null ? '' : String(s));
  const clone = (obj) => JSON.parse(JSON.stringify(obj));
  const mdInline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

  const boot = window.__RF_BOOTSTRAP__;
  if (!boot) { document.body.innerHTML = '<p style="padding:40px;font-family:sans-serif">未找到启动数据，请通过 readmeforge studio 启动。</p>'; return; }

  const STEPS = {
    overview: { label: '项目概览', title: '先看懂项目，再写好 README', subtitle: '已自动读取项目清单、源码结构与关键配置' },
    content: { label: '文档内容', title: '把项目故事讲清楚', subtitle: '修改左侧信息，右侧的中英文 README 会同步更新' },
    badges: { label: '项目徽章', title: '一眼看懂的关键信息', subtitle: '勾选要在 README 顶部展示的徽章，自动适配 shields.io' },
    architecture: { label: '架构图', title: '让模块关系一目了然', subtitle: '根据目录与入口推断模块分层，同时生成 Mermaid 与 SVG' },
    license: { label: '开源许可证', title: '为项目选对开放方式', subtitle: '选择许可证，自动生成 LICENSE 全文并同步到 README' },
    quality: { label: '质量检查', title: '发布前，把细节打磨好', subtitle: '15 项规则、百分制评分，逐条给出可执行的改进建议' },
    export: { label: '导出交付', title: '把成果带走', subtitle: '下载 ZIP、复制单个文件，或直接写入项目（覆盖前自动备份）' }
  };

  const SECTION_LABELS = {
    badges: '徽章', demo: '演示与截图', features: '功能特性', architecture: '架构图', techStack: '技术栈',
    structure: '项目结构', quickstart: '快速开始', usage: '使用示例', roadmap: '路线图', contributing: '参与贡献', license: '许可证'
  };

  const ICON = {
    copy: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
    download: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 20h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7"/></svg>',
    fileText: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v5c0 4.4 2.9 8.2 7 10 4.1-1.8 7-5.6 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    braces: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4c-2 0-3 1-3 3v2c0 1.4-.6 2.3-2 3 1.4.7 2 1.6 2 3v2c0 2 1 3 3 3"/><path d="M16 4c2 0 3 1 3 3v2c0 1.4.6 2.3 2 3-1.4.7-2 1.6-2 3v2c0 2-1 3-3 3"/></svg>',
    branch: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="8" r="2.2"/><path d="M6 7.2v9.6"/><path d="M18 10.2c0 3.4-4 3.8-7.5 4.2-2.4.3-4.5 1-4.5 2.4"/></svg>',
    code: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 8-4 4 4 4"/><path d="m16 8 4 4-4 4"/><path d="m13.5 5-3 14"/></svg>',
    box: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5"/><path d="M12 12v9"/></svg>',
    cpu: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2"/></svg>',
    globe: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.7 2.5 4 5.5 4 9s-1.3 6.5-4 9c-2.7-2.5-4-5.5-4-9s1.3-6.5 4-9Z"/></svg>'
  };

  const state = {
    version: boot.version,
    root: boot.root,
    rootLabel: boot.rootLabel,
    rootDisplay: boot.rootDisplay || boot.root,
    configSource: boot.configSource,
    warnings: boot.warnings || [],
    catalog: boot.licenseCatalog || [],
    analysis: boot.analysis,
    config: clone(boot.result.config),
    result: boot.result,
    quality: boot.result.quality,
    docs: { zh: boot.result.docs.zh || '', en: boot.result.docs.en || '' },
    generated: { zh: boot.result.docs.zh || '', en: boot.result.docs.en || '' },
    manual: { zh: false, en: false },
    step: '',
    view: 'preview',
    activeLang: boot.result.layout.primary,
    contentLang: boot.result.layout.primary,
    archLang: boot.result.layout.primary,
    archView: 'diagram',
    qFilter: 'all',
    busy: {}
  };

  let renderSeq = 0;
  let renderTimer = null;
  let checkSeq = 0;
  let checkTimer = null;

  /* ------------------------------------------------------------------ utils */
  function toast(message, type) {
    const wrap = $('#toastWrap');
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 240); }, 3000);
  }

  async function copyText(text, okMessage) {
    const value = String(text == null ? '' : text);
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(value);
      else throw new Error('fallback');
      toast(okMessage || '已复制到剪贴板', 'success');
    } catch (err) {
      try {
        const ta = document.createElement('textarea');
        ta.value = value; ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (!ok) throw new Error('copy failed');
        toast(okMessage || '已复制到剪贴板', 'success');
      } catch (e2) {
        toast('复制失败，请手动选择文本复制', 'error');
      }
    }
  }

  async function api(path, body) {
    let res;
    try {
      res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    } catch (e) {
      throw new Error('无法连接本地服务，请确认 readmeforge studio 仍在运行');
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* ignore */ }
    if (!res.ok || !data || data.ok === false) throw new Error((data && data.error) || '请求失败（' + res.status + '）');
    return data;
  }

  function fmtBytes(n) {
    if (n < 1024) return n + ' B';
    return (n / 1024).toFixed(1) + ' KB';
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function getPath(obj, path) {
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  }
  function setPath(obj, path, value) {
    const keys = path.split('.');
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (o[keys[i]] == null || typeof o[keys[i]] !== 'object') o[keys[i]] = {};
      o = o[keys[i]];
    }
    o[keys[keys.length - 1]] = value;
  }

  function countWords(doc) {
    const cn = (doc.match(/[\u4e00-\u9fff]/g) || []).length;
    const en = (doc.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9_]+/g) || []).length;
    return cn + en;
  }

  function gradeClass(score) {
    return score >= 88 ? 'g-a' : score >= 78 ? 'g-b' : score >= 65 ? 'g-c' : 'g-d';
  }

  /* ------------------------------------------------------------- step / view */
  function ensureDocPanel(step) {
    const panel = $('#docPanel');
    const slot = step === 'badges' ? $('#slot-badges') : $('#slot-content');
    if (slot && panel.parentElement !== slot) slot.appendChild(panel);
  }

  function applyEditingWide() {
    $$('.workbench').forEach(w => w.classList.remove('editing-wide'));
    if ((state.step === 'content' || state.step === 'badges') && state.view !== 'preview') {
      const wb = $('[data-workbench="' + state.step + '"]');
      if (wb) wb.classList.add('editing-wide');
    }
  }

  function applyDocView() {
    const body = $('#docBody');
    if (body) body.className = 'doc-body view-' + state.view;
    $$('#viewSeg [data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === state.view));
    applyEditingWide();
  }

  function setStep(step) {
    if (!STEPS[step] || state.step === step) return;
    state.step = step;
    state.view = 'preview';
    $$('.panel').forEach(p => p.classList.toggle('active', p.dataset.panel === step));
    $$('.step-item').forEach(b => b.classList.toggle('active', b.dataset.step === step));
    const meta = STEPS[step];
    $('#crumbStep').textContent = meta.label;
    $('#pageTitle').textContent = meta.title;
    $('#pageSubtitle').textContent = meta.subtitle;

    if (step === 'content' || step === 'badges') {
      ensureDocPanel(step);
      applyDocView();
      renderDoc();
    } else {
      applyEditingWide();
    }

    if (step === 'overview') renderOverview();
    else if (step === 'content') syncContentForm();
    else if (step === 'badges') renderBadges();
    else if (step === 'architecture') renderArchitecture();
    else if (step === 'license') { syncFields(); renderLicense(); }
    else if (step === 'quality') renderQuality();
    else if (step === 'export') renderExport();
    window.scrollTo(0, 0);
  }

  /* -------------------------------------------------------- rendering: shell */
  function renderSidebar() {
    const a = state.analysis;
    const q = state.quality;
    $('#versionPill').textContent = 'v' + state.version;
    $('#sideProjectName').textContent = state.config.name || a.name;
    $('#sideProjectPath').textContent = state.rootDisplay;
    $('#sideProjectPath').title = state.rootDisplay;
    $('#sideKind').textContent = a.kindLabel ? a.kindLabel.zh : a.kind;
    $('#sideFiles').textContent = a.stats.files + ' 个文件';
    $('#sideLang').textContent = a.primaryLanguage || '—';
    const srcEl = $('#sideConfigSource');
    if (state.configSource) { srcEl.hidden = false; srcEl.textContent = '配置来源 · ' + state.configSource; }
    else { srcEl.hidden = true; }
    if (q) {
      $('#sideRing').style.setProperty('--p', q.score);
      $('#sideRingText').textContent = q.score;
      $('#sideScoreValue').textContent = q.score + ' 分 · 等级 ' + q.grade;
      $('#stepQualityChip').textContent = q.score;
    }
  }

  /* ----------------------------------------------------- rendering: overview */
  function renderOverview() {
    const a = state.analysis, c = state.config, r = state.result, q = state.quality;
    const descSource = c.description.zh || a.description || '';
    const desc = descSource.length > 190 ? descSource.slice(0, 190) + '…' : descSource;
    $('#ovHeroTitle').textContent = '已为 ' + c.name + ' 生成文档骨架';
    $('#ovHeroDesc').textContent = desc || ('这是一个基于 ' + (a.runtime || '原生代码') + ' 的' + (a.kindLabel ? a.kindLabel.zh : '开源项目') + '，已完成项目解析。');

    const chips = [];
    chips.push({ text: a.kindLabel ? a.kindLabel.zh : a.kind, accent: true });
    if (a.requirement) chips.push({ text: a.requirement });
    if (a.primaryLanguage) chips.push({ text: a.primaryLanguage });
    (a.frameworks || []).slice(0, 2).forEach(f => chips.push({ text: f.name }));
    chips.push({ text: 'License · ' + c.license });
    $('#ovHeroChips').innerHTML = chips.map(ch => '<span class="hero-chip' + (ch.accent ? ' accent' : '') + '">' + esc(ch.text) + '</span>').join('');

    const cmds = c.commands || {};
    const cmdCount = ['install', 'dev', 'build', 'test'].reduce((n, k) => n + ((cmds[k] && cmds[k].length) ? 1 : 0), 0);
    const langLabel = r.layout.active.length > 1 ? '中英双语' : (r.layout.primary === 'zh' ? '简体中文' : 'English');
    const stats = [
      [String(a.stats.sourceFiles), '源码文件'],
      [String((a.modules || []).length), '识别模块'],
      [String(cmdCount), '类可执行命令'],
      [String(q.score), 'README 评分 · ' + q.grade]
    ];
    $('#ovHeroStats').innerHTML = stats.map(s => '<div class="hero-stat"><strong>' + esc(s[0]) + '</strong><span>' + esc(s[1]) + '</span></div>').join('');

    const metrics = [
      { icon: ICON.code, cls: 'ember', main: a.primaryLanguage || '未识别', sub: a.languages && a.languages[0] ? a.languages[0].pct + '% · ' + a.languages[0].files + ' 个源码文件' : '未发现源码文件' },
      { icon: ICON.box, cls: 'teal', main: a.kindLabel ? a.kindLabel.zh : a.kind, sub: a.ecosystem === 'unknown' ? '技术生态未识别' : '技术生态 · ' + a.ecosystem },
      { icon: ICON.cpu, cls: 'blue', main: a.requirement || '无特殊要求', sub: a.runtime ? '运行时 · ' + a.runtime : '未检测到运行时' },
      { icon: ICON.globe, cls: 'amber', main: langLabel, sub: r.layout.active.map(l => r.layout.names[l]).join(' + ') }
    ];
    $('#ovMetrics').innerHTML = metrics.map(m => '<div class="metric-card"><span class="metric-icon ' + m.cls + '">' + m.icon + '</span><span class="metric-text"><strong>' + esc(m.main) + '</strong><span>' + esc(m.sub) + '</span></span></div>').join('');

    $('#ovEcosystemPill').textContent = (a.ecosystem || 'unknown') + (a.packageManager ? ' · ' + a.packageManager : '');
    const langs = a.languages || [];
    $('#ovLanguages').innerHTML = langs.length ? langs.slice(0, 5).map(l => {
      const width = Math.max(l.pct, 1.5);
      return '<div class="lang-row"><div class="lang-top"><span class="lang-name"><i class="lang-dot" style="background:' + esc(l.color) + '"></i>' + esc(l.name) + '</span><span class="lang-val">' + esc(l.pct) + '% · ' + l.files + ' 个文件</span></div><div class="lang-track"><div class="lang-fill" style="width:' + width + '%;background:' + esc(l.color) + '"></div></div></div>';
    }).join('') : '<div class="empty-line">未识别到可统计的源码语言。</div>';
    const fws = a.frameworks || [];
    $('#ovFrameworks').innerHTML = fws.length ? fws.map(f => '<span class="chip">' + esc(f.name) + '</span>').join('') : '<span class="chip muted">未检测到第三方框架</span>';

    const k = a.keyFiles || {};
    const sigList = [
      ['自动化测试', k.hasTests, (cmds.test && cmds.test[0]) || '已检测'],
      ['持续集成', k.hasCI, k.ciWorkflow ? k.ciWorkflow.split('/').pop() : '未配置'],
      ['Docker', k.docker, k.dockerfile || 'Dockerfile'],
      ['已有 README', Boolean(k.readme), k.readme || '新建'],
      ['开源许可证', Boolean(k.license || a.license || c.license), c.license],
      ['文档目录', k.hasDocs, k.hasDocs ? 'docs/' : '未配置'],
      ['环境变量示例', k.envExample, '.env.example'],
      ['变更日志', k.changelog, 'CHANGELOG']
    ];
    $('#ovSignals').innerHTML = sigList.map(s => {
      const ok = Boolean(s[1]);
      const ic = ok ? '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7"/></svg>' : '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      return '<div class="signal ' + (ok ? 'ok' : 'no') + '"><span class="sig-ic">' + ic + '</span><span class="signal-label">' + esc(s[0]) + '</span><span class="signal-val" title="' + esc(s[2]) + '">' + esc(s[2]) + '</span></div>';
    }).join('');

    const cmdDefs = [['安装', 'install'], ['启动', 'dev'], ['构建', 'build'], ['测试', 'test']];
    const rows = cmdDefs.filter(d => cmds[d[1]] && cmds[d[1]].length).map(d => {
      const list = cmds[d[1]];
      const shown = list.length > 1 ? list[0] + '  +' + (list.length - 1) : list[0];
      return '<div class="cmd-row"><span class="cmd-label">' + d[0] + '</span><code class="cmd-code">' + esc(shown) + '</code><button type="button" class="icon-btn" title="复制命令" data-copy="' + esc(list.join('\n')) + '">' + ICON.copy + '</button></div>';
    });
    $('#ovCommands').innerHTML = rows.length ? rows.join('') : '<div class="empty-line">暂未识别到可执行命令，可在「文档内容」中手动补充。</div>';
    const entries = a.entryPoints || [];
    $('#ovEntries').innerHTML = entries.length ? '<span>入口</span>' + entries.slice(0, 5).map(p => '<span class="chip">' + esc(p) + '</span>').join('') : '';
    $('#ovEntries').hidden = entries.length === 0;

    $('#ovFileCount').textContent = a.stats.files + ' 个文件 · ' + a.stats.directories + ' 个目录';
    $('#ovTree').textContent = (a.treeLines || []).join('\n');

    const diagLang = r.layout.active.includes(state.activeLang) ? state.activeLang : r.layout.primary;
    $('#ovDiagram').innerHTML = r.diagram && r.diagram.svg ? r.diagram.svg[diagLang] : '<div class="empty-line" style="padding:18px">暂无架构图</div>';
  }

  /* ------------------------------------------------------ fields & form sync */
  function syncFields() {
    $$('[data-bind]').forEach(el => {
      if (el === document.activeElement) return;
      const v = getPath(state.config, el.dataset.bind);
      const str = Array.isArray(v) ? v.join('\n') : (v == null ? '' : String(v));
      if (el.value !== str) el.value = str;
    });
    $$('[data-seg="langMode"] button').forEach(b => b.classList.toggle('active', b.dataset.value === state.config.languageMode));
    $$('[data-seg="primaryLanguage"] button').forEach(b => b.classList.toggle('active', b.dataset.value === state.config.primaryLanguage));
    $$('[data-seg="contentLang"] button').forEach(b => b.classList.toggle('active', b.dataset.lang === state.contentLang));
  }

  function renderSectionToggles() {
    const c = state.config;
    const hasDemo = Boolean(c.demoImage || c.demoUrl);
    const hasRoadmap = Array.from(new Set([...(c.roadmap.zh || []), ...(c.roadmap.en || [])])).length > 0;
    $('#sectionToggles').innerHTML = Object.keys(SECTION_LABELS).map(key => {
      let disabled = false, title = '';
      if (key === 'demo' && !hasDemo) { disabled = true; title = '先在「演示与截图」中填写截图路径或链接，此处才会生效'; }
      if (key === 'roadmap' && !hasRoadmap) { disabled = true; title = '在 readmeforge.config.json 的 roadmap 中配置路线图后生效'; }
      const checked = Boolean(c.sections[key]);
      return '<label class="toggle-item' + (disabled ? ' disabled' : '') + '" title="' + esc(title) + '"><input type="checkbox" data-section="' + key + '"' + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '><span>' + esc(SECTION_LABELS[key]) + '</span></label>';
    }).join('');
  }

  function syncContentForm() {
    const r = state.result;
    if (!r.layout.active.includes(state.contentLang)) state.contentLang = r.layout.primary;
    syncFields();
    $$('[data-lang-field]').forEach(el => { el.hidden = el.dataset.langField !== state.contentLang; });
    const bilingual = state.config.languageMode === 'bilingual';
    $('#primaryLangRow').hidden = !bilingual;
    const layout = r.layout;
    if (bilingual) {
      const other = layout.secondary;
      $('#nameHint').textContent = '主文档写入 README.md' + (other ? '，' + (other === 'en' ? '英文' : '中文') + '文档写入 ' + layout.names[other] : '') + '。切换主语言后文件名会自动调整。';
    }
    renderSectionToggles();
  }

  /* ------------------------------------------------------ rendering: document */
  function renderDocTabs() {
    const layout = state.result.layout;
    const tabs = layout.active.map(lang => {
      const label = lang === 'zh' ? '中文' : 'English';
      return '<button type="button" data-doc-lang="' + lang + '" class="' + (lang === state.activeLang ? 'active' : '') + '"><span>' + label + '</span><small>' + esc(layout.names[lang]) + '</small></button>';
    }).join('');
    $('#docTabs').innerHTML = tabs;
  }

  function docStatusInfo() {
    const lang = state.activeLang;
    const manual = Boolean(state.manual[lang]);
    const q = state.quality;
    return { manual, q };
  }

  function renderDocStatus() {
    const info = docStatusInfo();
    const status = $('#docStatus');
    status.className = 'doc-status ' + (info.manual ? 'manual' : 'auto');
    status.textContent = info.manual ? '手动编辑中' : '模板生成';
    $('#btnResetDoc').hidden = !info.manual;
    const banner = $('#manualBanner');
    banner.hidden = !info.manual;
    if (info.manual) banner.innerHTML = '<span>当前文档已手动编辑：配置改动不会覆盖它，导出时会以你编辑后的内容为准。</span><button type="button" class="link-btn" data-action="reset-doc">恢复模板</button>';
  }

  function renderPreview() {
    const lang = state.activeLang;
    const images = {};
    ((state.result.badges && state.result.badges.catalog) || []).forEach(b => { if (b.alt && b.svg) images[b.alt] = b.svg; });
    ((state.result.badges && state.result.badges.list) || []).forEach(b => { if (b.alt && b.svg) images[b.alt] = b.svg; });
    const html = window.RFMarkdown.render(state.docs[lang] || '', {
      images,
      resolveImage: function (src) {
        if (/^(https?:)?\/\//i.test(src) || /^data:/i.test(src) || src.startsWith('/')) return src;
        return '/project-file?path=' + encodeURIComponent(src.replace(/^\.\//, ''));
      },
      renderMermaid: function (code) {
        const d = state.result.diagram;
        const generated = ((d.mermaid && d.mermaid[lang]) || '').trim();
        if (d.svg && d.svg[lang] && code.trim() === generated) return d.svg[lang];
        return null;
      }
    });
    $('#mdPreview').innerHTML = html;
  }

  function updateDocMeta() {
    const lang = state.activeLang;
    const doc = state.docs[lang] || '';
    const headings = (doc.match(/^#{1,6}\s+/gm) || []).length;
    const lines = doc ? doc.split('\n').length : 0;
    $('#docStats').textContent = countWords(doc) + ' 字 · ' + headings + ' 个标题 · ' + lines + ' 行';
    const name = state.result.layout.names[lang] || 'README.md';
    $('#docFile').textContent = name;
    $('#previewFileName').textContent = name;
  }

  function renderDoc() {
    const layout = state.result.layout;
    if (!layout.active.includes(state.activeLang)) state.activeLang = layout.primary;
    const doc = state.docs[state.activeLang] || '';
    const editor = $('#mdEditor');
    if (editor.value !== doc) editor.value = doc;
    renderDocTabs();
    applyDocView();
    renderDocStatus();
    renderPreview();
    updateDocMeta();
  }

  function switchDocLang(lang) {
    if (!state.result.layout.active.includes(lang) || lang === state.activeLang) return;
    state.activeLang = lang;
    renderDoc();
  }

  function setView(view) {
    if (!['preview', 'split', 'source'].includes(view)) return;
    state.view = view;
    applyDocView();
    renderDoc();
  }

  function resetDoc() {
    const lang = state.activeLang;
    state.docs[lang] = state.generated[lang] || '';
    state.manual[lang] = false;
    const editor = $('#mdEditor');
    if (editor.value !== state.docs[lang]) editor.value = state.docs[lang];
    renderDoc();
    if (state.step === 'badges') renderBadges();
    scheduleCheck(0);
    toast('已恢复为模板生成的内容', 'success');
  }

  /* ------------------------------------------------------------- badges view */
  function badgeTitle(b) {
    const map = { license: '许可证 License', language: '主要语言 Language', version: '版本 Version', runtime: '运行环境 Runtime', tests: '测试状态 Tests', stars: 'GitHub Stars', prs: '欢迎 PR' };
    return b.custom ? '自定义 · ' + b.label : (map[b.id] || b.label);
  }

  function badgeDesc(b) {
    if (b.id === 'license') return '展示当前选择的 ' + b.message + ' 许可证，并链接到 LICENSE 文件';
    if (b.id === 'language') return '主要语言：' + b.message;
    if (b.id === 'version') return '清单文件版本：' + b.message;
    if (b.id === 'runtime') return '运行时要求：' + b.label + ' ' + b.message;
    if (b.id === 'tests') return 'GitHub Actions 工作流实时构建状态';
    if (b.id === 'stars') return 'GitHub Star 数量（动态获取）';
    if (b.id === 'prs') return 'PRs welcome，欢迎社区贡献';
    if (b.custom) return '自定义徽章：' + b.label + ' · ' + b.message;
    return b.label;
  }

  function renderBadges() {
    const badges = state.result.badges;
    const selected = new Set(badges.selectedIds || []);
    $('#badgeCountPill').textContent = selected.size + ' 个已选';
    $('#badgeCatalog').innerHTML = (badges.catalog || []).map(b => {
      const sel = selected.has(b.id) && b.available;
      const check = sel ? ICON.check : '';
      return '<button type="button" class="badge-item' + (sel ? ' selected' : '') + (b.available ? '' : ' disabled') + '" data-badge-id="' + esc(b.id) + '"' + (b.available ? '' : ' disabled') + ' aria-pressed="' + sel + '">'
        + '<span class="badge-check">' + check + '</span>'
        + '<span class="badge-body">'
        + '<span class="badge-preview-row">' + (b.svg ? '<img src="' + b.svg + '" alt="' + esc(b.alt) + '">' : '') + '<span class="badge-name">' + esc(badgeTitle(b)) + '</span></span>'
        + '<span class="badge-meta">' + esc(badgeDesc(b)) + '</span>'
        + (b.available ? '' : '<span class="badge-reason">' + esc(b.reason || '当前不可用') + '</span>')
        + (b.available ? '<span class="badge-md">' + esc(b.markdown) + '</span>' : '')
        + '</span></button>';
    }).join('');
    const wall = $('#badgeWall');
    wall.innerHTML = (badges.list && badges.list.length)
      ? badges.list.map(b => '<img src="' + b.svg + '" alt="' + esc(b.alt) + '" title="' + esc(b.alt) + '">').join('')
      : '<span class="empty-line">尚未选择徽章，勾选左侧徽章后会显示在这里。</span>';
    $('#badgeCode').textContent = badges.markdown || '// 未选择徽章';
  }

  function toggleBadge(id) {
    const b = (state.result.badges.catalog || []).find(x => x.id === id);
    if (!b || !b.available) return;
    let sel = (state.result.badges.selectedIds || []).slice();
    if (sel.includes(id)) sel = sel.filter(x => x !== id); else sel.push(id);
    state.config.badges = sel;
    queueRender(0);
  }

  /* ------------------------------------------------------- architecture view */
  function renderArchitecture() {
    const r = state.result;
    const d = r.diagram;
    const active = r.layout.active;
    if (!active.includes(state.archLang)) state.archLang = r.layout.primary;
    const lang = state.archLang;
    $$('#archLangSeg [data-arch-lang]').forEach(b => b.classList.toggle('active', b.dataset.archLang === lang));
    $$('#archViewSeg [data-arch-view]').forEach(b => b.classList.toggle('active', b.dataset.archView === state.archView));
    $$('[data-arch-toggle]').forEach(el => { el.checked = Boolean(state.config.architecture[el.dataset.archToggle]); });

    const canvas = $('#archCanvas');
    if (state.archView === 'mermaid') {
      canvas.innerHTML = '<pre class="mermaid-code">' + esc((d.mermaid && d.mermaid[lang]) || '') + '</pre>';
    } else {
      canvas.innerHTML = (d.svg && d.svg[lang]) ? d.svg[lang] : '<div class="empty-line" style="padding:20px">暂无架构图</div>';
    }

    const codeLayers = (d.layers || []).filter(l => ['interface', 'service', 'core', 'data'].includes(l.key));
    const nodes = [];
    codeLayers.forEach(l => l.nodes.forEach(n => nodes.push({ layer: l, node: n })));
    $('#archModulePill').textContent = nodes.length + ' 个节点 · ' + codeLayers.length + ' 层';
    $('#archModuleList').innerHTML = nodes.length ? nodes.map(item => '<div class="module-item"><span class="module-dot" style="background:' + item.layer.color + '"></span><span class="module-info"><span class="module-name">' + esc(item.node.label[lang]) + '</span><span class="module-path">' + esc(item.node.hint[lang]) + '</span></span></div>').join('') : '<div class="empty-line">没有识别到可展示的代码模块。</div>';

    $('#archLegend').innerHTML = (d.layers || []).map(l => '<span class="legend-item"><i style="background:' + l.color + '"></i>' + esc(l.title[lang]) + '</span>').join('');
    $('#archFootNote').textContent = state.archView === 'mermaid'
      ? 'Mermaid 源码会写入 README 的 mermaid 代码块（' + (lang === 'zh' ? '中文文档' : 'English README') + '）'
      : '自动推断 · 目录变化后点右上角「重新分析」刷新';
  }

  /* ------------------------------------------------------------ license view */
  function renderLicense() {
    const c = state.config;
    const r = state.result;
    $('#licenseList').innerHTML = state.catalog.map(l => {
      const sel = l.id === c.license;
      return '<button type="button" class="license-item' + (sel ? ' selected' : '') + '" data-license="' + esc(l.id) + '" aria-pressed="' + sel + '">'
        + '<span class="license-radio"></span>'
        + '<span class="license-info"><span class="license-name">' + esc(l.name) + '<code>' + esc(l.id) + '</code></span><span class="license-summary">' + esc(l.summary) + '</span></span>'
        + '</button>';
    }).join('');
    const meta = state.catalog.find(l => l.id === c.license) || state.catalog[0];
    if (meta) {
      const chips = (arr, cls) => arr.map(x => '<span class="meta-chip ' + cls + '">' + esc(x) + '</span>').join('');
      $('#licenseMetaCard').innerHTML = '<div class="eyebrow">GUIDE</div><h3>' + esc(meta.name) + '</h3>'
        + '<p class="meta-desc">' + esc(meta.useCases) + '</p>'
        + '<div class="meta-group"><span class="meta-group-label">允许</span><div class="meta-chips">' + chips(meta.permissions, 'allow') + '</div></div>'
        + '<div class="meta-group"><span class="meta-group-label">要求</span><div class="meta-chips">' + chips(meta.conditions, 'need') + '</div></div>'
        + '<div class="meta-group"><span class="meta-group-label">限制</span><div class="meta-chips">' + chips(meta.limitations, 'limit') + '</div></div>';
    }
    $('#licenseSpdx').textContent = r.license.id;
    $('#licenseText').textContent = r.license.text;
  }

  function selectLicense(id) {
    if (state.config.license === id) return;
    state.config.license = id;
    queueRender(0);
  }

  /* ------------------------------------------------------------ quality view */
  function renderQuality() {
    const q = state.quality;
    if (!q) return;
    $('#qualityScoreWrap').innerHTML = '<div class="score-ring" style="--p:' + q.score + '"><div><strong>' + q.score + '</strong><span>/100</span></div></div><span class="grade-pill ' + gradeClass(q.score) + '">' + esc(q.grade) + '</span>';
    const total = q.checks.length;
    let headline, summary;
    if (q.counts.fail > 0) {
      headline = '还有 ' + q.counts.fail + ' 项待改进';
      summary = '当前评分 ' + q.score + ' 分（' + q.grade + '）。先处理 ' + q.counts.fail + ' 项待改进' + (q.counts.warn ? '，再顺手优化 ' + q.counts.warn + ' 项提示' : '') + '，README 会更有说服力。';
    } else if (q.counts.warn > 0) {
      headline = '整体达标，还有 ' + q.counts.warn + ' 项可以更好';
      summary = '当前评分 ' + q.score + ' 分（' + q.grade + '）。核心章节完整、没有阻塞性问题，按提示继续打磨即可。';
    } else {
      headline = '全部通过，可以发布';
      summary = total + ' 项检查全部通过，当前文档结构清晰、信息完整，可以放心发布。';
    }
    $('#qualityHeadline').textContent = headline;
    $('#qualitySummary').textContent = summary;
    $('#qualityCounts').innerHTML = '<span class="count-pill pass">通过 ' + q.counts.pass + '</span><span class="count-pill warn">提示 ' + q.counts.warn + '</span><span class="count-pill fail">待改进 ' + q.counts.fail + '</span>';
    $$('#qualityFilter [data-qfilter]').forEach(b => b.classList.toggle('active', b.dataset.qfilter === state.qFilter));

    const list = q.checks.filter(c => state.qFilter === 'all' ? true : state.qFilter === 'pass' ? c.status === 'pass' : c.status !== 'pass');
    if (!list.length) {
      $('#qualityList').innerHTML = '<div class="card empty-line">这个筛选条件下没有检查项。</div>';
      return;
    }
    $('#qualityList').innerHTML = list.map(c => {
      const ic = c.status === 'pass' ? '✓' : c.status === 'warn' ? '!' : '×';
      return '<div class="check-item ' + c.status + '">'
        + '<div class="check-ic">' + ic + '</div>'
        + '<div class="check-body">'
        + '<div class="check-title-row"><span class="check-title">' + esc(c.title) + '</span><span class="check-score">' + c.earned + '/' + c.weight + '</span></div>'
        + '<div class="check-detail">' + mdInline(c.detail) + '</div>'
        + (c.fix ? '<div class="check-fix">' + mdInline(c.fix) + '</div>' : '')
        + (c.status !== 'pass' ? '<button type="button" class="check-go" data-step="' + esc(c.step) + '">去完善 →</button>' : '')
        + '</div></div>';
    }).join('');
  }

  function updateQualityDisplays() {
    renderSidebar();
    if (state.step === 'quality') renderQuality();
    else if (state.step === 'export') renderExport();
    else if (state.step === 'overview') renderOverview();
    if (state.step === 'content' || state.step === 'badges') renderDocStatus();
  }

  /* ------------------------------------------------------------- export view */
  function getExportFiles() {
    const r = state.result, layout = r.layout;
    const files = [];
    layout.active.forEach(lang => {
      files.push({ path: layout.names[lang], content: state.docs[lang] || '', type: 'readme', lang, desc: lang === 'zh' ? '中文 README' : 'English README' });
    });
    files.push({ path: 'LICENSE', content: r.license.text, type: 'license', desc: r.license.name + ' 许可证全文' });
    files.push({ path: 'readmeforge.config.json', content: (r.snapshot || '{}') + '\n', type: 'config', desc: '配置快照 · 可复现当前文档结构' });
    files.push({ path: 'docs/architecture.mmd', content: ((r.diagram.mermaid && r.diagram.mermaid[layout.primary]) || '') + '\n', type: 'diagram', desc: 'Mermaid 架构图（' + (layout.primary === 'zh' ? '中文' : 'English') + '）' });
    files.push({ path: 'docs/architecture.svg', content: ((r.diagram.svg && r.diagram.svg[layout.primary]) || '') + '\n', type: 'diagram', desc: 'SVG 架构图 · 可嵌入文档或幻灯片' });
    return files;
  }

  function fileIcon(type) {
    if (type === 'license') return ICON.shield;
    if (type === 'config') return ICON.braces;
    if (type === 'diagram') return ICON.branch;
    return ICON.fileText;
  }

  function renderExport() {
    const files = getExportFiles();
    const total = files.reduce((n, f) => n + new Blob([f.content]).size, 0);
    const layout = state.result.layout;
    $('#exportSummary').textContent = '共 ' + files.length + ' 个文件，ZIP 约 ' + fmtBytes(total) + ' · 文档：' + layout.active.map(l => layout.names[l]).join(' + ') + '。';
    $('#exportFileList').innerHTML = files.map((f, i) => {
      let tag = '';
      if (f.type === 'readme') tag = state.manual[f.lang] ? '<span class="tag amber">已手动编辑</span>' : '<span class="tag">模板生成</span>';
      else if (f.type === 'license') tag = '<span class="tag">' + esc(state.result.license.id) + '</span>';
      else if (f.type === 'config') tag = '<span class="tag">JSON</span>';
      else if (f.type === 'diagram') tag = '<span class="tag">' + (f.path.endsWith('.svg') ? 'SVG' : 'Mermaid') + '</span>';
      return '<div class="file-row">'
        + '<span class="file-ic">' + fileIcon(f.type) + '</span>'
        + '<span class="file-info"><span class="file-name">' + esc(f.path) + '</span><span class="file-desc">' + esc(f.desc) + tag + '<span class="file-size">' + fmtBytes(new Blob([f.content]).size) + '</span></span></span>'
        + '<span class="file-actions"><button type="button" class="icon-btn" title="复制内容" data-action="copy-export" data-index="' + i + '">' + ICON.copy + '</button><button type="button" class="icon-btn" title="下载此文件" data-action="download-export" data-index="' + i + '">' + ICON.download + '</button></span>'
        + '</div>';
    }).join('');

    const q = state.quality;
    const checkOf = (id) => (q.checks.find(c => c.id === id) || {});
    const items = [
      { ok: q.score >= 90, text: '质量评分达到 90 分以上', extra: '当前 ' + q.score + ' 分' },
      { ok: q.counts.fail === 0, text: '没有待改进项', extra: q.counts.fail ? q.counts.fail + ' 项待处理' : '全部通过' },
      { ok: checkOf('visual').status === 'pass', text: '演示截图或在线演示已就绪', extra: checkOf('visual').status === 'pass' ? '已检测到' : '尚未配置' },
      { ok: layout.active.length > 1 ? checkOf('bilingual').status === 'pass' : true, text: layout.active.length > 1 ? '中英文语言切换链接互相指向' : '文档语言已确认（单语模式）', extra: layout.active.length > 1 ? (checkOf('bilingual').status === 'pass' ? '正确' : '待修正') : '按设置跳过双语' }
    ];
    $('#exportChecklist').innerHTML = items.map(it => '<li><span class="mini-ic ' + (it.ok ? 'ok' : 'todo') + '">' + (it.ok ? ICON.check : '!') + '</span><span>' + esc(it.text) + '<br><small style="color:#9a948a">' + esc(it.extra) + '</small></span></li>').join('');
    $('#writeRoot').textContent = state.root;
  }

  function refreshExportIfNeeded() {
    if (state.step === 'export') renderExport();
  }

  function renderWriteResult(res, errorMessage) {
    const el = $('#writeResult');
    if (errorMessage) {
      el.className = 'write-result error';
      el.innerHTML = '写入失败：' + esc(errorMessage);
      return;
    }
    el.className = 'write-result';
    let html = '已写入 <strong>' + res.written.length + '</strong> 个文件';
    if (res.written.length) html += '：' + res.written.map(p => '<code>' + esc(p) + '</code>').join(' ');
    if (res.backups && res.backups.length) html += '<br>覆盖前已备份 ' + res.backups.length + ' 个原文件到 <code>' + esc(res.backupDir) + '</code>';
    else html += '<br>未覆盖任何已有文件，因此不需要备份。';
    if (res.skipped && res.skipped.length) html += '<br>跳过：' + res.skipped.map(s => esc(s.path) + '（' + esc(s.reason) + '）').join('；');
    el.innerHTML = html;
  }

  /* ------------------------------------------------------------- server sync */
  function applyResult(res) {
    state.result = res;
    state.config = clone(res.config);
    state.quality = res.quality;
    state.generated = { zh: res.docs.zh || '', en: res.docs.en || '' };
    const active = res.layout.active;
    ['zh', 'en'].forEach(lang => {
      if (active.includes(lang)) {
        if (!state.manual[lang]) state.docs[lang] = res.docs[lang] || '';
      } else {
        state.docs[lang] = '';
        state.manual[lang] = false;
      }
    });
    const primary = res.layout.primary;
    if (!active.includes(state.activeLang)) state.activeLang = primary;
    if (!active.includes(state.contentLang)) state.contentLang = primary;
    if (!active.includes(state.archLang)) state.archLang = primary;
  }

  function queueRender(delay) {
    const seq = ++renderSeq;
    clearTimeout(renderTimer);
    renderTimer = setTimeout(async () => {
      try {
        const res = await api('/api/render', { config: state.config });
        if (seq !== renderSeq) return;
        applyResult(res);
        refreshUI();
        if (state.result.layout.active.some(l => state.manual[l])) await refreshQuality();
      } catch (err) {
        if (seq === renderSeq) toast(err.message || '生成失败', 'error');
      }
    }, delay || 0);
  }

  async function refreshQuality() {
    const seq = ++checkSeq;
    try {
      const res = await api('/api/check', { config: state.config, docs: state.docs });
      if (seq !== checkSeq) return;
      state.quality = res.quality;
      state.result.quality = res.quality;
      state.result.layout = res.layout;
      updateQualityDisplays();
    } catch (err) {
      if (seq === checkSeq) toast(err.message || '质量检查失败', 'error');
    }
  }

  function scheduleCheck(delay) {
    clearTimeout(checkTimer);
    checkTimer = setTimeout(() => { refreshQuality(); }, delay == null ? 240 : delay);
  }

  function refreshUI() {
    renderSidebar();
    if (state.step === 'overview') renderOverview();
    else if (state.step === 'content') { syncContentForm(); renderDoc(); }
    else if (state.step === 'badges') { renderDoc(); renderBadges(); }
    else if (state.step === 'architecture') renderArchitecture();
    else if (state.step === 'license') { syncFields(); renderLicense(); }
    else if (state.step === 'quality') renderQuality();
    else if (state.step === 'export') renderExport();
  }

  /* ------------------------------------------------------------ config inputs */
  function onFieldInput(e) {
    const el = e.target.closest('[data-bind]');
    if (!el) return;
    const path = el.dataset.bind;
    const value = el.dataset.list ? el.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean) : el.value;
    setPath(state.config, path, value);
    queueRender(140);
  }

  function handleSegment(btn) {
    const seg = btn.closest('.segmented');
    if (!seg) return;
    const kind = seg.dataset.seg;
    if (kind === 'langMode') {
      const val = btn.dataset.value;
      state.config.languageMode = val;
      if (val !== 'bilingual') { state.config.primaryLanguage = val; state.contentLang = val; state.activeLang = val; state.archLang = val; }
      else {
        const p = state.config.primaryLanguage === 'en' ? 'en' : 'zh';
        state.contentLang = p; state.activeLang = p; state.archLang = p;
      }
      queueRender(0);
    } else if (kind === 'primaryLanguage') {
      state.config.primaryLanguage = btn.dataset.value;
      queueRender(0);
    } else if (kind === 'contentLang') {
      state.contentLang = btn.dataset.lang;
      syncContentForm();
    }
  }

  /* --------------------------------------------------------------- export ops */
  async function downloadZip(btn) {
    if (state.busy.zip) return;
    state.busy.zip = true;
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '正在打包…';
    try {
      let res;
      try {
        res = await fetch('/api/export', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ config: state.config, docs: state.docs, format: 'zip' }) });
      } catch (e) { throw new Error('无法连接本地服务'); }
      if (!res.ok) {
        let msg = '导出失败';
        try { const j = await res.json(); msg = j.error || msg; } catch (e) { /* ignore */ }
        throw new Error(msg);
      }
      const blob = await res.blob();
      downloadBlob(blob, 'readmeforge-' + (state.config.slug || 'project') + '.zip');
      toast('ZIP 已生成，包含 README、LICENSE、配置与架构图', 'success');
    } catch (err) {
      toast(err.message || '导出失败', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = original;
      state.busy.zip = false;
    }
  }

  async function doWriteProject() {
    const files = getExportFiles();
    setWriteBusy(true);
    try {
      const res = await api('/api/write', { config: state.config, docs: state.docs, paths: files.map(f => f.path) });
      renderWriteResult(res);
      toast('已写入 ' + res.written.length + ' 个文件' + (res.backups && res.backups.length ? '，原文件已备份' : ''), 'success');
      return true;
    } catch (err) {
      renderWriteResult(null, err.message || '写入失败');
      toast(err.message || '写入失败', 'error');
      return false;
    } finally {
      setWriteBusy(false);
    }
  }

  function setWriteBusy(busy) {
    const btn = $('#btnWriteProject');
    if (!btn) return;
    if (busy) { btn.dataset.label = btn.textContent; btn.disabled = true; btn.textContent = '正在写入…'; }
    else { btn.disabled = false; if (btn.dataset.label) btn.textContent = btn.dataset.label; }
  }

  async function doReanalyze() {
    const btn = $('#btnReanalyze');
    if (state.busy.reanalyze) return;
    state.busy.reanalyze = true;
    btn.disabled = true;
    try {
      const res = await api('/api/reanalyze', { config: state.config });
      state.analysis = res.analysis;
      if (res.rootDisplay) state.rootDisplay = res.rootDisplay;
      state.warnings = res.warnings || [];
      clearTimeout(renderTimer);
      clearTimeout(checkTimer);
      renderSeq++; checkSeq++;
      state.manual = { zh: false, en: false };
      applyResult(res.result);
      state.activeLang = state.result.layout.primary;
      state.contentLang = state.result.layout.primary;
      state.archLang = state.result.layout.primary;
      state.view = 'preview';
      refreshUI();
      toast('已重新分析项目目录', 'success');
    } catch (err) {
      toast(err.message || '重新分析失败', 'error');
    } finally {
      btn.disabled = false;
      state.busy.reanalyze = false;
    }
  }

  /* ----------------------------------------------------------- modal & actions */
  function showModal(opts) {
    const root = $('#modalRoot');
    root.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><h3>' + esc(opts.title) + '</h3><div class="modal-body">' + (opts.bodyHtml || '') + '</div><div class="modal-error" id="modalError" hidden></div><div class="modal-actions"><button type="button" class="btn ghost" data-modal="cancel">' + esc(opts.cancelText || '取消') + '</button><button type="button" class="btn primary" data-modal="confirm">' + esc(opts.confirmText || '确认') + '</button></div></div>';
    root.classList.add('open');
    const confirmBtn = root.querySelector('[data-modal="confirm"]');
    const close = () => { root.classList.remove('open'); root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    root.onclick = (e) => { if (e.target === root) close(); };
    root.querySelector('[data-modal="cancel"]').onclick = close;
    confirmBtn.onclick = async () => {
      if (confirmBtn.disabled) return;
      confirmBtn.disabled = true;
      const label = confirmBtn.textContent;
      confirmBtn.textContent = '处理中…';
      try {
        const ret = await opts.onConfirm();
        if (ret !== false) close();
        else { confirmBtn.disabled = false; confirmBtn.textContent = label; }
      } catch (err) {
        const box = $('#modalError');
        if (box) { box.hidden = false; box.textContent = err.message || '操作失败'; }
        confirmBtn.disabled = false; confirmBtn.textContent = label;
      }
    };
    confirmBtn.focus();
  }

  function confirmReanalyze() {
    if (['zh', 'en'].some(l => state.manual[l])) {
      showModal({
        title: '重新分析项目目录？',
        bodyHtml: '<p>重新扫描目录会刷新识别结果、重新生成文档，并<strong>覆盖当前手动编辑的内容</strong>。</p><p>表单中未保存到配置文件的改动会保留，但手动改过的 Markdown 正文会丢失。</p>',
        confirmText: '重新分析',
        onConfirm: async () => { await doReanalyze(); return true; }
      });
    } else {
      doReanalyze();
    }
  }

  function confirmWrite() {
    const files = getExportFiles();
    showModal({
      title: '写入项目目录？',
      bodyHtml: '<p>将把以下 <strong>' + files.length + '</strong> 个文件写入：</p><p><code>' + esc(state.root) + '</code></p><ul>' + files.map(f => '<li><code>' + esc(f.path) + '</code></li>').join('') + '</ul><p>已存在的同名文件会先备份到 <code>.readmeforge/backups/</code>，再写入新内容。</p>',
      confirmText: '确认写入',
      onConfirm: async () => { await doWriteProject(); return true; }
    });
  }

  function handleAction(action, el) {
    if (action === 'reset-doc') { resetDoc(); return; }
    if (action === 'copy-export') {
      const files = getExportFiles();
      const f = files[Number(el.dataset.index)];
      if (f) copyText(f.content, f.path + ' 已复制');
      return;
    }
    if (action === 'download-export') {
      const files = getExportFiles();
      const f = files[Number(el.dataset.index)];
      if (!f) return;
      const mimeMap = { readme: 'text/markdown', license: 'text/plain', config: 'application/json', diagram: f.path.endsWith('.svg') ? 'image/svg+xml' : 'text/plain' };
      downloadBlob(new Blob([f.content], { type: (mimeMap[f.type] || 'text/plain') + ';charset=utf-8' }), f.path.split('/').pop());
      toast('已开始下载 ' + f.path.split('/').pop(), 'success');
    }
  }

  /* ---------------------------------------------------------------- listeners */
  function bindEvents() {
    document.addEventListener('click', (e) => {
      const t = e.target;
      const stepEl = t.closest('[data-step]');
      if (stepEl) { e.preventDefault(); setStep(stepEl.dataset.step); return; }

      const docTab = t.closest('[data-doc-lang]');
      if (docTab) { switchDocLang(docTab.dataset.docLang); return; }

      const viewBtn = t.closest('#viewSeg [data-view]');
      if (viewBtn) { setView(viewBtn.dataset.view); return; }

      const qBtn = t.closest('#qualityFilter [data-qfilter]');
      if (qBtn) { state.qFilter = qBtn.dataset.qfilter; renderQuality(); return; }

      const badgeEl = t.closest('[data-badge-id]');
      if (badgeEl) { toggleBadge(badgeEl.dataset.badgeId); return; }

      const licEl = t.closest('[data-license]');
      if (licEl) { selectLicense(licEl.dataset.license); return; }

      const archLangBtn = t.closest('#archLangSeg [data-arch-lang]');
      if (archLangBtn) { state.archLang = archLangBtn.dataset.archLang; renderArchitecture(); return; }

      const archViewBtn = t.closest('#archViewSeg [data-arch-view]');
      if (archViewBtn) { state.archView = archViewBtn.dataset.archView; renderArchitecture(); return; }

      const copyEl = t.closest('[data-copy]');
      if (copyEl) { copyText(copyEl.dataset.copy, '已复制'); return; }

      const actEl = t.closest('[data-action]');
      if (actEl) { handleAction(actEl.dataset.action, actEl); return; }

      const segBtn = t.closest('.segmented button');
      if (segBtn) { handleSegment(segBtn); return; }
    });

    const content = $('#content');
    content.addEventListener('input', (e) => {
      if (e.target.matches && e.target.matches('[data-bind]')) onFieldInput(e);
    });
    content.addEventListener('change', (e) => {
      const t = e.target;
      if (t.matches && t.matches('[data-section]')) {
        state.config.sections[t.dataset.section] = t.checked;
        queueRender(0);
      } else if (t.matches && t.matches('[data-arch-toggle]')) {
        const key = t.dataset.archToggle;
        state.config.architecture[key] = t.checked;
        queueRender(0);
      }
    });

    const editor = $('#mdEditor');
    editor.addEventListener('input', () => {
      const lang = state.activeLang;
      state.docs[lang] = editor.value;
      state.manual[lang] = true;
      renderPreview();
      updateDocMeta();
      renderDocStatus();
      refreshExportIfNeeded();
      scheduleCheck(240);
    });
    editor.addEventListener('scroll', () => {
      if (state.view !== 'split') return;
      const pv = $('#mdPreview');
      const max = editor.scrollHeight - editor.clientHeight;
      const p = max > 0 ? editor.scrollTop / max : 0;
      pv.scrollTop = p * Math.max(0, pv.scrollHeight - pv.clientHeight);
    });

    $('#btnReanalyze').addEventListener('click', confirmReanalyze);
    $('#btnQuickExport').addEventListener('click', (e) => downloadZip(e.currentTarget));
    $('#btnDownloadZip').addEventListener('click', (e) => downloadZip(e.currentTarget));
    $('#btnWriteProject').addEventListener('click', confirmWrite);
    $('#btnCopyMd').addEventListener('click', () => copyText(state.docs[state.activeLang] || '', 'Markdown 已复制'));
    $('#btnResetDoc').addEventListener('click', resetDoc);
    $('#btnCopyBadges').addEventListener('click', () => {
      const md = state.result.badges.markdown || '';
      if (!md) { toast('还没有选择任何徽章', 'error'); return; }
      copyText(md, '徽章 Markdown 已复制');
    });
    $('#btnCopyMermaid').addEventListener('click', () => {
      const lang = state.archLang;
      copyText((state.result.diagram.mermaid && state.result.diagram.mermaid[lang]) || '', 'Mermaid 源码已复制');
    });
    $('#btnCopyLicense').addEventListener('click', () => copyText(state.result.license.text || '', '许可证全文已复制'));
    $('#btnGoExport').addEventListener('click', () => setStep('export'));
    $('#btnCopyConfig').addEventListener('click', () => copyText((state.result.snapshot || '{}') + '\n', '配置快照已复制'));
  }

  function init() {
    bindEvents();
    renderSidebar();
    renderDoc();
    setStep('overview');
    if (state.warnings && state.warnings.length) state.warnings.forEach(w => toast(w, 'error'));
  }

  init();
})();
