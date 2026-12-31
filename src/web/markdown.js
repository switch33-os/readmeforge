/* ReadmeForge Markdown preview renderer (browser + CommonJS for tests).
   Supports the subset used by READMEs: headings, paragraphs, emphasis, links, images,
   fenced code (with a Mermaid hook), blockquotes, nested/task lists, tables, HTML blocks. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RFMarkdown = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function escapeAttr(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  const ALLOWED_TAGS = new Set(['div', 'p', 'details', 'summary', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'a', 'img', 'picture', 'source', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'hr', 'center', 'kbd', 'sub', 'sup', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'span', 'strong', 'em', 'b', 'i', 'del', 's', 'small', 'figure', 'figcaption']);
  const BLOCK_TAG_RE = /^<\/?(div|p|details|summary|center|table|thead|tbody|tr|td|th|picture|figure|figcaption|h[1-6]|br|hr|img|ul|ol|li|blockquote|pre|kbd|sub|sup|a)\b[^>]*>/i;

  function sanitizeTag(tag) {
    const m = String(tag).match(/^<\/?\s*([a-zA-Z][a-zA-Z0-9-]*)/);
    if (!m) return escapeHtml(tag);
    const name = m[1].toLowerCase();
    if (!ALLOWED_TAGS.has(name)) return '';
    let out = String(tag).replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    out = out.replace(/\s(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, ' $1="#"');
    out = out.replace(/javascript:/gi, '');
    return out;
  }

  function sanitizeHtmlBlock(html) {
    return String(html)
      .replace(/<(script|style|iframe|object|embed|form|textarea|title|meta|link)\b[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<(script|style|iframe|object|embed|form|textarea|title|meta|link)\b[^>]*\/?>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, ' $1="#"');
  }

  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function safeUrl(url, allowImageData) {
    const raw = String(url == null ? '' : url).trim();
    const compact = raw.replace(/[\u0000-\u0020]/g, '');
    if (/^(javascript|vbscript):/i.test(compact)) return '#';
    if (/^data:/i.test(compact)) {
      if (allowImageData && /^data:image\/(png|jpe?g|gif|webp|avif|bmp|ico|svg\+xml);/i.test(compact)) return raw;
      return '#';
    }
    return url;
  }

  function slugify(text) {
    return String(text).toLowerCase().replace(/<[^>]+>/g, '').replace(/[`*_~]/g, '').replace(/[^\w\u4e00-\u9fff\s-]/g, '').trim().replace(/\s+/g, '-') || 'section';
  }

  function createRenderer(opts) {
    const options = opts || {};
    const imageMap = options.images || {};
    const resolveImage = typeof options.resolveImage === 'function' ? options.resolveImage : null;
    const renderMermaid = typeof options.renderMermaid === 'function' ? options.renderMermaid : null;
    const usedIds = new Map();
    let mermaidCount = 0;

    function inline(src) {
      const store = [];
      const keep = (html) => { store.push(html); return '\u0000' + (store.length - 1) + '\u0000'; };
      let text = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
      // inline code
      text = text.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (m, ticks, code) => keep('<code>' + escapeHtml(code.replace(/^ | $/g, '')) + '</code>'));
      // inline html tags
      text = text.replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?\/?>/g, (tag) => {
        const clean = sanitizeTag(tag);
        return clean ? keep(clean) : '';
      });
      // escape remaining html-significant chars
      text = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      // images
      text = text.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\s*\)/g, (m, alt, srcUrl, title) => {
        let url = srcUrl.replace(/&amp;/g, '&');
        if (imageMap && Object.prototype.hasOwnProperty.call(imageMap, alt) && /img\.shields\.io/.test(url)) url = imageMap[alt];
        else if (resolveImage) url = resolveImage(url, alt);
        return '<img src="' + escapeAttr(safeUrl(url, true)) + '" alt="' + escapeAttr(alt) + '"' + (title ? ' title="' + escapeAttr(title) + '"' : '') + ' loading="lazy">';
      });
      // links (inner may contain an <img> now)
      text = text.replace(/\[([^\]]+)\]\(\s*([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\s*\)/g, (m, label, href, title) => {
        return '<a href="' + escapeAttr(safeUrl(href.replace(/&amp;/g, '&'))) + '"' + (title ? ' title="' + escapeAttr(title) + '"' : '') + '>' + label + '</a>';
      });
      // autolinks
      text = text.replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g, '<a href="$1">$1</a>');
      text = text.replace(/&lt;([\w.+-]+@[\w.-]+\.[a-zA-Z]{2,})&gt;/g, '<a href="mailto:$1">$1</a>');
      // emphasis
      text = text.replace(/\*\*\*([^*\n]+)\*\*\*/g, '<strong><em>$1</em></strong>');
      text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      text = text.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
      text = text.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
      text = text.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
      // restore placeholders (html + code) — process code placeholders last so nested tokens survive
      text = text.replace(/\u0000(\d+)\u0000/g, (m, i) => store[Number(i)] || '');
      return text;
    }

    function isBlockStart(line, nextLine) {
      if (!line.trim()) return true;
      if (/^\s{0,3}(```|~~~)/.test(line)) return true;
      if (/^\s{0,3}#{1,6}\s+/.test(line)) return true;
      if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) return true;
      if (/^\s{0,3}>/.test(line)) return true;
      if (isHtmlBlockLine(line)) return true;
      if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) return true;
      if (isTableStart(line, nextLine)) return true;
      return false;
    }

    function isHtmlBlockLine(line) {
      const t = line.trim();
      if (!t.startsWith('<')) return false;
      if (/^<!--/.test(t)) return true;
      return BLOCK_TAG_RE.test(t);
    }

    function isTableStart(line, nextLine) {
      if (!line || line.indexOf('|') < 0 || !nextLine) return false;
      return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(nextLine) && nextLine.indexOf('|') >= 0;
    }

    function splitRow(line) {
      let s = line.trim();
      if (s.startsWith('|')) s = s.slice(1);
      if (s.endsWith('|')) s = s.slice(0, -1);
      return s.split('|').map(c => c.trim());
    }

    function renderList(lines, start) {
      const first = lines[start].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
      const baseIndent = first[1].length;
      const ordered = /\d/.test(first[2]);
      let html = ordered ? '<ol>' : '<ul>';
      let i = start;
      let guard = 0;
      while (i < lines.length && guard++ < 5000) {
        const line = lines[i];
        const m = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
        if (!m) {
          if (!line.trim()) {
            let j = i + 1;
            while (j < lines.length && !lines[j].trim()) j++;
            if (j < lines.length) {
              const mm = lines[j].match(/^(\s*)([-*+]|\d+[.)])\s+/);
              if (mm && mm[1].length >= baseIndent) { i = j; continue; }
            }
          }
          break;
        }
        const indent = m[1].length;
        if (indent < baseIndent) break;
        if (indent > baseIndent) {
          const sub = renderList(lines, i);
          html = html.replace(/<\/li>\s*$/, sub.html + '</li>');
          i = sub.next;
          continue;
        }
        let content = m[3];
        let task = '';
        const tm = content.match(/^\[([ xX])\]\s+(.*)$/);
        if (tm) { task = '<input type="checkbox" disabled' + (tm[1].toLowerCase() === 'x' ? ' checked' : '') + '> '; content = tm[2]; }
        const extra = [];
        let j = i + 1;
        while (j < lines.length) {
          const ln = lines[j];
          if (!ln.trim()) break;
          if (/^(\s*)([-*+]|\d+[.)])\s+/.test(ln)) break;
          if (/^\s{2,}\S/.test(ln) && !/^\s{0,3}(```|~~~)/.test(ln) && !/^\s{0,3}#{1,6}\s+/.test(ln)) { extra.push(ln.trim()); j++; continue; }
          break;
        }
        const inner = inline(content) + (extra.length ? '<br>' + extra.map(inline).join('<br>') : '');
        html += '<li' + (task ? ' class="task-item"' : '') + '>' + task + inner + '</li>';
        i = j;
      }
      html += ordered ? '</ol>' : '</ul>';
      return { html, next: i };
    }

    function renderBlocks(src) {
      const lines = String(src == null ? '' : src).replace(/\r\n?/g, '\n').split('\n');
      const out = [];
      let i = 0;
      while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) { i++; continue; }

        // fenced code
        const fence = line.match(/^\s{0,3}(```+|~~~+)\s*([^\s`]*)\s*$/);
        if (fence) {
          const marker = fence[1][0];
          const fenceLen = fence[1].length;
          const info = fence[2] || '';
          const lang = info.split(/\s+/)[0].toLowerCase();
          const buf = [];
          i++;
          while (i < lines.length) {
            const close = lines[i].match(/^\s{0,3}(`{3,}|~{3,})\s*$/);
            if (close && close[1][0] === marker && close[1].length >= fenceLen) { i++; break; }
            buf.push(lines[i]);
            i++;
          }
          const code = buf.join('\n');
          if (lang === 'mermaid' && renderMermaid) {
            const rendered = renderMermaid(code, mermaidCount++);
            if (rendered) { out.push('<div class="mermaid-diagram">' + rendered + '</div>'); continue; }
          }
          out.push('<pre class="code-block"' + (lang ? ' data-lang="' + escapeAttr(lang) + '"' : '') + '><code' + (lang ? ' class="language-' + escapeAttr(lang) + '"' : '') + '>' + escapeHtml(code) + '</code></pre>');
          continue;
        }

        // headings
        const h = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
        if (h) {
          const level = h[1].length;
          const raw = h[2];
          const plain = raw.replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]*)\*\*/g, '$1').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
          let id = slugify(plain);
          const count = usedIds.get(id) || 0;
          usedIds.set(id, count + 1);
          if (count) id += '-' + count;
          out.push('<h' + level + ' id="' + escapeAttr(id) + '">' + inline(raw) + '</h' + level + '>');
          i++;
          continue;
        }

        // horizontal rule
        if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

        // html block line (treated as raw, blank lines still close the html "block")
        if (isHtmlBlockLine(line)) {
          const t = line.trim();
          if (/^<!--/.test(t)) { out.push(sanitizeHtmlBlock(line)); i++; continue; }
          out.push(sanitizeHtmlBlock(line));
          i++;
          continue;
        }

        // blockquote
        if (/^\s{0,3}>/.test(line)) {
          const buf = [];
          while (i < lines.length && /^\s{0,3}>/.test(lines[i])) { buf.push(lines[i].replace(/^\s{0,3}>\s?/, '')); i++; }
          out.push('<blockquote>' + renderBlocks(buf.join('\n')) + '</blockquote>');
          continue;
        }

        // table
        if (isTableStart(line, lines[i + 1])) {
          const headers = splitRow(line);
          const aligns = splitRow(lines[i + 1]).map(s => /^:-+:$/.test(s) ? 'center' : /-+:$/.test(s) ? 'right' : 'left');
          i += 2;
          const rows = [];
          while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') >= 0) { rows.push(splitRow(lines[i])); i++; }
          let html = '<div class="table-wrap"><table><thead><tr>' + headers.map((c, idx) => '<th style="text-align:' + (aligns[idx] || 'left') + '">' + inline(c) + '</th>').join('') + '</tr></thead><tbody>';
          for (const r of rows) {
            html += '<tr>' + headers.map((_, idx) => '<td style="text-align:' + (aligns[idx] || 'left') + '">' + inline(r[idx] || '') + '</td>').join('') + '</tr>';
          }
          html += '</tbody></table></div>';
          out.push(html);
          continue;
        }

        // list
        if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
          const list = renderList(lines, i);
          out.push(list.html);
          i = list.next;
          continue;
        }

        // paragraph
        const buf = [line];
        i++;
        while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1])) {
          if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(lines[i])) break;
          buf.push(lines[i]);
          i++;
        }
        const joined = buf.map((l, idx) => l.replace(/\s{2,}$/, '').replace(/\\$/, '') + (idx < buf.length - 1 ? '\n' : ''));
        out.push('<p>' + inline(joined).replace(/\n/g, '<br>') + '</p>');
      }
      return out.join('\n');
    }

    return function renderMarkdown(src) {
      return renderBlocks(String(src == null ? '' : src));
    };
  }

  function render(src, opts) {
    return createRenderer(opts)(src);
  }

  return { render: render, escapeHtml: escapeHtml, escapeAttr: escapeAttr, sanitizeHtmlBlock: sanitizeHtmlBlock, slugify: slugify };
});
