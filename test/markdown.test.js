'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const md = require('../src/web/markdown.js');

test('markdown: headings, paragraphs, emphasis and slug ids', () => {
  const html = md.render('# Hello World\n\nSome **bold**, *italic* and ~~gone~~ text.\n\n## 功能 特性\n\n### Third');
  assert.match(html, /<h1 id="hello-world">Hello World<\/h1>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>italic<\/em>/);
  assert.match(html, /<del>gone<\/del>/);
  assert.match(html, /<h2 id="功能-特性">功能 特性<\/h2>/);
  assert.match(html, /<h3 id="third">Third<\/h3>/);
});

test('markdown: links, images, autolinks and query strings survive escaping', () => {
  const html = md.render('[docs](https://example.com/a?b=1&c=2) and <https://example.org/x>\n\n![Logo](https://img.shields.io/badge/a-b-blue?style=flat&logo=git)');
  assert.match(html, /<a href="https:\/\/example\.com\/a\?b=1&amp;c=2">docs<\/a>/);
  assert.match(html, /<a href="https:\/\/example\.org\/x">https:\/\/example\.org\/x<\/a>/);
  assert.match(html, /<img src="https:\/\/img\.shields\.io\/badge\/a-b-blue\?style=flat&amp;logo=git" alt="Logo"/);
});

test('markdown: image map swaps shields.io URLs for inline SVG previews', () => {
  const svg = 'data:image/svg+xml;base64,AAAA';
  const html = md.render('![License](https://img.shields.io/badge/License-MIT-green)', { images: { License: svg } });
  assert.ok(html.includes(`src="${svg}"`));
  assert.ok(!html.includes('img.shields.io'));
});

test('markdown: resolveImage hook rewrites local paths', () => {
  const html = md.render('![shot](./docs/screen.png)', { resolveImage: (src) => '/project-file?path=' + encodeURIComponent(src.replace(/^\.\//, '')) });
  assert.match(html, /src="\/project-file\?path=docs%2Fscreen\.png"/);
});

test('markdown: fenced code blocks escape content and mermaid hook is honored', () => {
  const html = md.render('```js\nconst a = "<script>";\n```\n\n```mermaid\nflowchart TB\nA --> B\n```', {
    renderMermaid: () => '<svg class="diagram"><g></g></svg>'
  });
  assert.match(html, /<pre class="code-block" data-lang="js"><code class="language-js">const a = &quot;&lt;script&gt;&quot;;<\/code><\/pre>/);
  assert.match(html, /<div class="mermaid-diagram"><svg class="diagram"><g><\/g><\/svg><\/div>/);
  // without a mermaid renderer, the source stays a normal code block
  const raw = md.render('```mermaid\nflowchart TB\n```');
  assert.match(raw, /<code class="language-mermaid">flowchart TB<\/code>/);
});

test('markdown: tables, nested lists, task lists and blockquotes', () => {
  const html = md.render([
    '| Name | Role |',
    '| :--- | ---: |',
    '| Ada | Core |',
    '',
    '- parent',
    '  - [x] child done',
    '- [ ] second todo',
    '',
    '> quoted **text**'
  ].join('\n'));
  assert.match(html, /<table><thead><tr><th style="text-align:left">Name<\/th><th style="text-align:right">Role<\/th><\/tr><\/thead>/);
  assert.match(html, /<td style="text-align:left">Ada<\/td><td style="text-align:right">Core<\/td>/);
  assert.match(html, /<ul>[\s\S]*parent[\s\S]*<ul>[\s\S]*child/);
  assert.match(html, /<input type="checkbox" disabled checked>/);
  assert.match(html, /<input type="checkbox" disabled>/);
  assert.match(html, /<blockquote>[\s\S]*<strong>text<\/strong>[\s\S]*<\/blockquote>/);
});

test('markdown: dangerous HTML is sanitized (XSS)', () => {
  const html = md.render('<script>alert(1)</script>\n\n<img src=x onerror="alert(2)">\n\n<a href="javascript:alert(3)">x</a>\n\n[bad](javascript:alert(4))\n\n<iframe src="https://evil.example"></iframe>');
  assert.ok(!/<script/i.test(html));
  assert.ok(!/onerror\s*=/i.test(html));
  assert.ok(!/javascript:/i.test(html));
  assert.ok(!/<iframe/i.test(html));
  assert.ok(!/alert\(2\)/.test(html));
  assert.match(html, /<a href="#">bad<\/a>/);
  assert.match(md.render('[x](data:text/html,<script>alert(5)</script>)'), /<a href="#">x<\/a>/);
  const inline = md.render('text <span onclick="steal()">click</span> and <script>evil()</script>');
  assert.ok(!/onclick/i.test(inline));
  assert.ok(!/<script/i.test(inline));
  assert.equal(md.escapeHtml('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
});
