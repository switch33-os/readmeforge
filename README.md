<div align="center">

# ReadmeForge

**把代码目录，锻造成一份漂亮的 README**

**简体中文** | [English](README.en.md)

[![License](https://img.shields.io/badge/License-MIT-2f7d4f)](LICENSE) [![Language](https://img.shields.io/badge/Language-JavaScript-f1e05a)](https://github.com/switch33-os/readmeforge) [![Version](https://img.shields.io/badge/Version-v0.1.0-2f6fb3)](https://github.com/switch33-os/readmeforge) ![Runtime](https://img.shields.io/badge/node-%3E%3D_18-339933) [![Tests](https://github.com/switch33-os/readmeforge/actions/workflows/ci.yml/badge.svg)](https://github.com/switch33-os/readmeforge/actions) [![GitHub Stars](https://img.shields.io/github/stars/switch33-os/readmeforge)](https://github.com/switch33-os/readmeforge) [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-e2582b)](https://github.com/switch33-os/readmeforge/pulls) ![dependencies](https://img.shields.io/badge/dependencies-0-2f7d4f)

</div>

零依赖的本地 README 生成与优化工具：自动解析项目结构，生成中英双语 README、徽章、架构图、开源许可证与质量报告。全程基于项目解析与模板推断，不需要大模型，代码不离开本机。

## 功能特性

- **自动解析项目目录**：识别 Node.js、Python、Go、Rust、Java、Ruby、PHP、.NET、Dart、Swift 与 C/C++ 生态，推断项目类型、入口、模块划分与可执行命令
- **零依赖生成文档**：内置中英双语 README 模板、徽章目录、Mermaid / SVG 架构图与 7 种 SPDX 许可证原文，克隆后无需安装任何依赖即可运行
- **实时所见即所得**：Studio 工作台提供预览、分栏、源码三种视图，左侧改文案、右侧立即刷新，也支持直接手动编辑 Markdown
- **15 项质量检查**：百分制评分与 A+ ~ D 等级，逐条指出问题并给出可执行的改进建议，可通过 `--min` 接入 CI 作为门禁
- **离线预览与隐私优先**：徽章使用内联 SVG 预览，服务只监听 `127.0.0.1`，不调用大模型、不上传任何代码
- **可控的一键导出**：下载 ZIP、复制单个文件或直接写回项目目录，覆盖已有文件前自动备份到 `.readmeforge/backups/`

## 演示

![ReadmeForge 界面预览](docs/screenshot.png)

在线体验：[https://switch33-os.github.io/readmeforge/promo/](https://switch33-os.github.io/readmeforge/promo/)

## 架构

下图展示了项目的模块划分与主要协作关系：

```mermaid
%% ReadmeForge architecture diagram (zh)
flowchart TB
  subgraph L_input["项目输入"]
    repo["项目仓库<br/>23 个源码文件 · 共 44 个文件"]
  end
  subgraph L_interface["交互入口"]
    cli["CLI 命令行<br/>bin/readmeforge.js"]
  end
  subgraph L_core["核心模块"]
    core_analyze["项目解析器<br/>src/core/analyze · 1 个文件"]
    core_diagram["架构图引擎<br/>src/core/diagram · 1 个文件"]
    core_generate["文档生成器<br/>src/core/generate · 2 个文件"]
    core_license["许可证模块<br/>src/core/license · 1 个文件"]
    core_check["质量检查<br/>src/core/check · 1 个文件"]
    core_export["导出打包<br/>src/core/export · 1 个文件"]
  end
  subgraph L_output["文档产物"]
    output["文档产物<br/>README · LICENSE · 架构图"]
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

## 技术栈

| 类别 | 内容 |
| --- | --- |
| 项目类型 | 命令行工具 |
| 主要语言 | JavaScript · 66.3%（19 个源码文件） |
| 运行时 | Node.js >=18 |
| 测试 | `npm test` |
| 持续集成 | GitHub Actions (`ci.yml`) |

## 项目结构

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

## 快速开始

### 环境要求

- Node.js >=18

### 安装

克隆仓库并安装依赖：

```bash
git clone https://github.com/switch33-os/readmeforge
cd readmeforge
npm install
```

### 启动

```bash
npm start
```

## 使用示例

在项目目录启动本地工作台（默认 `http://127.0.0.1:4321`，端口被占用时会自动顺延）：

```bash
node bin/readmeforge.js studio .
```

常用命令：

```bash
# 只分析项目，输出技术栈、命令与目录结构
node bin/readmeforge.js analyze . --json

# 生成中英双语 README、LICENSE、配置快照与架构图
node bin/readmeforge.js generate . --lang both --license MIT

# 检查现有 README 的质量，低于 90 分时以非零状态退出
node bin/readmeforge.js check . --min 90

# 列出全部支持的许可证，或导出指定许可证全文
node bin/readmeforge.js license --list
node bin/readmeforge.js license Apache-2.0 --author "ReadmeForge Contributors" --out ./LICENSE
```

生成的文件：`README.md`（主语言）、`README.en.md`（或 `README.zh-CN.md`）、`LICENSE`、`readmeforge.config.json`、`docs/architecture.mmd`、`docs/architecture.svg`。

## 路线图

- 更多生态与框架的解析器，包含 monorepo 工作区的逐包识别
- README 模板与团队风格预设的导入导出
- GitHub Action：在 Pull Request 中评论 README 质量变化
- 架构图手动拖拽微调，并支持导出 PNG / PDF

## 参与贡献

欢迎提交 Issue 和 Pull Request，一起把这个项目做得更好。

1. Fork 本仓库并克隆到本地
2. 创建分支：`git checkout -b feat/your-feature`
3. 完成改动，并补充必要的测试或文档
4. 提交改动：`git commit -m "feat: describe your change"`
5. 推送分支并创建 Pull Request

## 许可证

本项目基于 [MIT](LICENSE) 许可证开源。完整条款请查看 [LICENSE](LICENSE)。
