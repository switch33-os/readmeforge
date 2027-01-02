# ReadmeForge 宣传动画

50 秒自动播放的产品宣传动画：左侧叙事栏逐步讲解，右侧 3D 玻璃卡片轮播展示 ReadmeForge 的核心能力。

- **打开方式**：直接用浏览器打开 [`index.html`](./index.html)（单文件、零依赖，断网可用）
- **在线观看**：<https://switch33-os.github.io/readmeforge/promo/>
- **画面尺寸**：16:9，建议全屏播放后录屏，即可当作宣传短片

## 操作

| 操作 | 效果 |
| --- | --- |
| 自动播放 | 默认开启，每 5.6 秒翻到下一张，循环播放 |
| `←` `→` / 滚轮 / 拖拽 / 点击卡片 | 切换卡片 |
| `空格` | 暂停 / 继续自动播放 |
| `F` | 进入 / 退出全屏 |
| `L` 或左下角 `中文 / EN` | 切换中英文文案 |
| 左下角圆点 | 直接跳到任意一张 |

## 内容结构

10 张卡片：自动解析 → 中英双语 README → 功能徽章 → 架构图 → 开源许可证 → 质量检查 → Studio 工作台 → 一键导出 → 本地优先 · 零依赖 → 开始锻造（CTA）。

## 实现说明

- 单文件 HTML，内联 CSS / JS / SVG 图标，不依赖任何 CDN、字体或图片
- 风格基于 [AI_Animation](https://github.com/UncleCheng-li/AI_Animation) 技能库中的 `card-theater`（`apple-aurora-track` 模板：极光背景 + 液态玻璃卡片轨道 + 荧光笔高亮 + 侧边栏叙事），并按 ReadmeForge 的墨黑 / 暖橙品牌色重新设计
- 遵循 `prefers-reduced-motion`：系统开启减少动效时默认暂停自动播放
- 修改文案只需编辑文件内 `I18N` 对象中的 `zh` / `en` 两份 `cards` 数组
