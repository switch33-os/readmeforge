<div align="center">

# ReadmeForge

**Forge a beautiful README from your repository**

[简体中文](README.md) | **English**

[![License](https://img.shields.io/badge/License-MIT-2f7d4f)](LICENSE) [![Language](https://img.shields.io/badge/Language-JavaScript-f1e05a)](https://github.com/switch33-os/readmeforge) [![Version](https://img.shields.io/badge/Version-v0.1.0-2f6fb3)](https://github.com/switch33-os/readmeforge) ![Runtime](https://img.shields.io/badge/node-%3E%3D_18-339933) [![Tests](https://github.com/switch33-os/readmeforge/actions/workflows/ci.yml/badge.svg)](https://github.com/switch33-os/readmeforge/actions) [![GitHub Stars](https://img.shields.io/github/stars/switch33-os/readmeforge)](https://github.com/switch33-os/readmeforge) [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-e2582b)](https://github.com/switch33-os/readmeforge/pulls) ![dependencies](https://img.shields.io/badge/dependencies-0-2f7d4f)

</div>

A zero-dependency, local-first README generator and optimizer. Analyze a repository, then forge a bilingual README with badges, an architecture diagram, an open-source license and a quality report — all from static analysis and templates, with no LLM required and nothing leaving your machine.

## Features

- **Repository analysis** — detects Node.js, Python, Go, Rust, Java, Ruby, PHP, .NET, Dart, Swift and C/C++ projects, then infers project type, entry points, modules and runnable commands
- **Zero-dependency generation** — built-in bilingual README templates, badge catalog, Mermaid/SVG architecture diagrams and the full text of 7 SPDX licenses; runs straight from a clone with nothing to install
- **Live, WYSIWYG Studio** — preview, split and source views keep the form, the Markdown and the rendered README in sync, while still letting you edit Markdown by hand
- **15-point quality report** — a 100-point score with an A+ to D grade, per-rule findings and actionable fixes; fail CI with `--min` when quality drops
- **Offline preview, privacy first** — badges render as inline SVG, the server binds to `127.0.0.1` only, and your code is never sent to an LLM or any third party
- **Safe one-click export** — download a ZIP, copy a single file, or write straight into the project with automatic backups under `.readmeforge/backups/`

## Demo

![ReadmeForge preview](docs/screenshot.png)

Live demo: [https://switch33-os.github.io/readmeforge/promo/](https://switch33-os.github.io/readmeforge/promo/)

## Architecture

The diagram below shows how the main modules fit together:

```mermaid
%% ReadmeForge architecture diagram (en)
flowchart TB
  subgraph L_input["Input"]
    repo["Repository<br/>23 source files · 44 total"]
  end
  subgraph L_interface["Entry Points"]
    cli["CLI<br/>bin/readmeforge.js"]
  end
  subgraph L_core["Core Modules"]
    core_analyze["Project Analyzer<br/>src/core/analyze · 1 file"]
    core_diagram["Diagram Engine<br/>src/core/diagram · 1 file"]
    core_generate["README Generator<br/>src/core/generate · 2 files"]
    core_license["License Module<br/>src/core/license · 1 file"]
    core_check["Quality Check<br/>src/core/check · 1 file"]
    core_export["Exporter<br/>src/core/export · 1 file"]
  end
  subgraph L_output["Outputs"]
    output["Outputs<br/>README · LICENSE · diagrams"]
  end
  repo --> core_analyze
  cli --> core_analyze
  core_analyze --> core_diagram
  core_analyze --> core_generate
  core_analyze --> core_check
  core_diagram --> core_generate
  core_generate --> core_export
  core_license --> core_export
  core_export --> output
  classDef cls_input fill:#ffffff,stroke:#64748b,stroke-width:1px,color:#1c1f23
  class repo cls_input
  style L_input fill:#f7f4ee,stroke:#e3ddd2,color:#64748b
  classDef cls_interface fill:#ffffff,stroke:#d95a2b,stroke-width:1px,color:#1c1f23
  class cli cls_interface
  style L_interface fill:#f7f4ee,stroke:#e3ddd2,color:#d95a2b
  classDef cls_core fill:#ffffff,stroke:#0f766e,stroke-width:1px,color:#1c1f23
  class core_analyze,core_diagram,core_generate,core_license,core_check,core_export cls_core
  style L_core fill:#f7f4ee,stroke:#e3ddd2,color:#0f766e
  classDef cls_output fill:#ffffff,stroke:#2f7d4f,stroke-width:1px,color:#1c1f23
  class output cls_output
  style L_output fill:#f7f4ee,stroke:#e3ddd2,color:#2f7d4f
```

## Tech Stack

| Category | Details |
| --- | --- |
| Project type | CLI tool |
| Primary language | JavaScript · 66.3% (19 source files) |
| Runtime | Node.js >=18 |
| Testing | `npm test` |
| CI | GitHub Actions (`ci.yml`) |

## Project Structure

```text
readmeforge/
├── .github/
│   └── workflows/
├── bin/
│   └── readmeforge.js
├── docs/
│   ├── promo/
│   ├── architecture.mmd
│   ├── architecture.svg
│   ├── index.html
│   ├── PRODUCT.md
│   └── screenshot.png
├── src/
│   ├── core/
│   ├── server/
│   ├── web/
│   ├── cli.js
│   └── index.js
├── test/
│   ├── _helpers.js
│   ├── analyzer.test.js
│   ├── markdown.test.js
│   ├── render.test.js
│   ├── studio.test.js
│   └── zip.test.js
├── .gitignore
├── LICENSE
├── package.json
├── README.en.md
├── README.md
└── readmeforge.config.json
```

## Quick Start

### Requirements

- Node.js >=18

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/switch33-os/readmeforge
cd readmeforge
npm install
```

### Run

```bash
npm start
```

## Usage

Start the local Studio in your project directory (it defaults to `http://127.0.0.1:4321` and automatically picks the next free port if that one is taken):

```bash
node bin/readmeforge.js studio .
```

Day-to-day commands:

```bash
# Analyze the repository and print the stack, commands and structure
node bin/readmeforge.js analyze . --json

# Generate a bilingual README, LICENSE, config snapshot and architecture diagram
node bin/readmeforge.js generate . --lang both --license MIT

# Check an existing README and exit non-zero below 90 points
node bin/readmeforge.js check . --min 90

# List supported licenses, or export the full text of one
node bin/readmeforge.js license --list
node bin/readmeforge.js license Apache-2.0 --author "ReadmeForge Contributors" --out ./LICENSE
```

The generated files are `README.md` (primary language), `README.en.md` (or `README.zh-CN.md`), `LICENSE`, `readmeforge.config.json`, `docs/architecture.mmd` and `docs/architecture.svg`.

## Roadmap

- Parsers for more ecosystems and frameworks, including per-package detection inside monorepos
- Import and export of README templates and team style presets
- GitHub Action that comments README quality changes on pull requests
- Drag-and-drop diagram tweaking with PNG / PDF export

## Contributing

Issues and pull requests are welcome — let's make this project better together.

1. Fork the repository and clone it locally
2. Create a branch: `git checkout -b feat/your-feature`
3. Make your change and add tests or docs when needed
4. Commit your change: `git commit -m "feat: describe your change"`
5. Push the branch and open a pull request

## License

Released under the [MIT](LICENSE) license. See [LICENSE](LICENSE) for the full text.
