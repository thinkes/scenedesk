# scenedesk

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Docs: CC BY 4.0](https://img.shields.io/badge/Docs-CC%20BY%204.0-lightgrey.svg)](LICENSE-DOCS)
[![Node >= 22](https://img.shields.io/badge/node-%3E%3D22-339933?logo=node.js&logoColor=white)](#环境要求)
[![Styles: 6](https://img.shields.io/badge/styles-6-0f766e)](#六种风格)
[![Library: 105 items](https://img.shields.io/badge/library-105%20items-2563eb)](#视听素材库)
[![Agent Skill](https://img.shields.io/badge/agent%20skill-Claude%20Code%20%7C%20Codex%20%7C%20Antigravity-6d28d9)](skill/README.md)
[![GitHub Stars](https://img.shields.io/github/stars/thinkes/scenedesk?style=flat&logo=github)](https://github.com/thinkes/scenedesk/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/thinkes/scenedesk)](https://github.com/thinkes/scenedesk/commits/main)

[English](README.md) | **简体中文**

scenedesk 让 AI Agent 用代码制作科普与叙事短片：从一个选题出发，自动完成旁白、画面、运镜、转场、光影天气、音效、原创配乐、混音母带、字幕、封面与片尾署名，并交付可直接播放的 MP4 成片。

> **开发进行中**：scenedesk 正处于活跃开发阶段，接口与风格规范尚未完全定型。

每一部影片都是一个独立文件夹：包含导演阐述（treatment）、脚本、根据真实配音测出的时间轴，以及每个镜头对应的一个 JavaScript 模块，并以六种视觉风格之一绘制（水墨适合历史与寓言、火柴人适合现代心理学与日常观念、手绘笔记适合书评与方法论、档案观片台适合史料考证、彩铅剖面适合自然与生命科学、机械剖视图适合拆解机器原理，详见下方[六种风格](#六种风格)）。一条 `scenedesk` 命令驱动整条管线：配音、美术、动画、渲染、音效、配乐、混音母带、字幕、封面、自动化质检与打包交付。每一帧都是时间的纯函数，因此在任何机器上都能像素一致地复现重建。

## 环境要求

**支持的操作系统：**

- **macOS**（Apple Silicon / Intel）：完整支持并已完成全链路实测。
- **Linux**（x86_64 / ARM64）与 **Windows（WSL2）**：代码层面已兼容（POSIX Shell、跨平台 Python 依赖锁、本地草稿语音使用 `espeak-ng`），目前全量测试主要在 macOS 上完成。
- **Windows 原生（PowerShell / CMD）**：**暂不推荐直接使用**——当前 `setup`、`doctor`、`bootstrap.sh` 等脚本仍有若干 POSIX 假设（如 `.venv/bin/python`、`sh` 入口等）。Windows 用户现阶段建议使用 **WSL2** 运行。

**所需系统软件：**

- Node.js 22 或更高版本
- ffmpeg 6 或更高版本（需包含 `libx264`）
- Python 3.11 或更高版本（用于词级时间对齐与语音核对）

scenedesk 会自动检查上述依赖并提示缺失项，**绝不会擅自安装系统软件**。它自身的运行环境（独立 Python 虚拟环境、npm 依赖、无头浏览器、字体与语音对齐模型）通过 `setup` 安装在项目自身目录内，并在下载前告知体积、等待 `--yes` 确认：

```sh
node cli/scenedesk.mjs doctor
node cli/scenedesk.mjs setup --yes
```

## 快速开始

克隆仓库并将 Skill 安装到你的 Agent 宿主中：

```sh
git clone https://github.com/thinkes/scenedesk.git && cd scenedesk
node cli/scenedesk.mjs skill install    # 安装到 ~/.agents/skills（Antigravity、Codex、Cursor 等）与 ~/.claude/skills
```

Claude Code 用户也可以直接作为插件安装：先执行 `/plugin marketplace add thinkes/scenedesk`，再执行 `/plugin install scenedesk@scenedesk`。两种入口、项目级安装及更新方式详见 [skill/README.md](skill/README.md)。安装完成后，只需对 Agent 说一句话：

> 用水墨风格做一个 60 秒的「塞翁失马」科普短片。

Agent 会确认或发掘选题，撰写导演阐述与脚本，合成旁白，绘制或检索画面，调用素材库中的运镜、光影、天气与转场执导分镜，编写配乐并完成混音母带，运行全部可量化质检，最终交付到 `out/` 目录。涉及付费配音或生图时，Agent 只会在你设定的单片预算内花费（首次会询问预算），并在交付时明确告知尚未经过人工审看——发布前请配合 `out/LISTENING.md` 试看试听。

即使不配置任何付费服务，整条链路依然可以完全免费地在本地跑通：使用本机系统语音（macOS 仅限个人非商用草稿，见下方[开源协议](#开源协议)）、代码绘制画面与博物馆开放馆藏素材、代码编曲配乐与代码合成音效。

给 Agent 阅读的规则入口在 [AGENTS.md](AGENTS.md)。给人阅读的完整文档如下：

| 文档 | 内容 |
|---|---|
| [directing.md](docs/directing.md) | 选题卡、问题链、开场钩子、导演阐述与叙事方法 |
| [film-language.md](docs/film-language.md) | 景别、剪辑、转场、运镜、时间控制、音效、光影与天气 |
| [library.md](docs/library.md) | 预设、配方、音效、预览与画廊、音效包与自录音效 |
| [technique.md](docs/technique.md) | 影片目录结构、锚点、镜头写法、绘制工具箱、渲染与混音 |
| [images.md](docs/images.md) | 代码绘图、博物馆检索、AI 生图与外部素材导入 |
| [checks.md](docs/checks.md) | 全部自动化检查项，以及只能由人判断的部分 |
| [profiles.md](docs/profiles.md) | 个人/频道私有配置（预算、口播词表、隐私词过滤等） |

## 六种风格

| 风格标识 | 名称 | 适用主题 | 视觉手法 | 规范 |
|---|---|---|---|---|
| `archive` | 档案观片台（Archive light table） | 基于史料与档案的历史、证据链与考证、事件时间线、发明发现、信件地图与老照片 | 对比、计数、关系图 | [STYLE.md](styles/archive/STYLE.md) |
| `coloured-pencil` | 彩铅插画（Coloured pencil） | 自然与生态原理、动植物、人体结构、地球圈层与水循环、天气季节、微观世界 | 对比、计数、关系图 | [STYLE.md](styles/coloured-pencil/STYLE.md) |
| `cutaway` | 线稿剖视图（Line-art cutaway） | 机器与装置原理、发动机/电机/水泵/涡轮、建筑桥梁结构、日常器物内部、能量与流体路径 | 对比、计数、关系图 | [STYLE.md](styles/cutaway/STYLE.md) |
| `ink-wash` | 水墨画（Ink wash） | 东方故事、寓言、历史人物、诗词、哲学、摄影术之前的历史 | 对比、计数、关系图 | [STYLE.md](styles/ink-wash/STYLE.md) |
| `sketchnote` | 手绘笔记（Sketchnote） | 书籍拆解与观点、方法论与教程、演讲笔记、思维模型、学习与工作习惯、一页纸总结 | 对比、计数、关系图 | [STYLE.md](styles/sketchnote/STYLE.md) |
| `stick-figure` | 火柴人讲解（Stick-figure explainer） | 现代心理学、人际关系、选择与习惯、日常决策、群体行为、餐巾纸就能讲清的观点 | 对比、计数、关系图 | [STYLE.md](styles/stick-figure/STYLE.md) |

## 视听素材库

| 类别 | 数量 | 覆盖风格 |
|---|---|---|
| `atmosphere`（天气与氛围） | 6 | archive 1, coloured-pencil 5, cutaway 1, ink-wash 6, stick-figure 4 |
| `camera`（运镜） | 13 | archive 12, coloured-pencil 12, cutaway 12, ink-wash 12, sketchnote 13, stick-figure 12 |
| `light`（光影） | 11 | archive 7, coloured-pencil 7, cutaway 7, ink-wash 11, sketchnote 7, stick-figure 9 |
| `recipe`（镜头配方） | 16 | archive 10, coloured-pencil 11, cutaway 10, ink-wash 12, sketchnote 10, stick-figure 10 |
| `sound`（代码合成音效） | 33 | 通用 33, ink-wash 1 |
| `transition`（转场） | 26 | archive 7, coloured-pencil 7, cutaway 6, ink-wash 11, sketchnote 7, stick-figure 7 |

运行 `npm run gen:index` 会重新生成 `library/index.json` 以及英文 README 中的统计表；运行 `scenedesk library gallery` 会为每个素材项生成演示短片（音效会生成试听与波形）及可浏览的画廊页面。

## 测试与检查

```sh
npm test
npm run test:py
node cli/scenedesk.mjs check --repo
```

## 开源协议

- 源代码采用 **MIT** 协议（见 [LICENSE](LICENSE)）。
- 文档与示例影片源码采用 **CC BY 4.0** 协议（见 [LICENSE-DOCS](LICENSE-DOCS)）。
- 代码合成的音效与配乐采用 **CC0 1.0** 协议。
- `setup` 下载的第三方依赖、模型与 SIL OFL 1.1 字体遵循各自原始许可（见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
- Apple macOS `say` 系统语音仅限个人非商用本地草稿使用（Apple macOS SLA 禁止公开分发），本仓库不包含任何系统语音音频文件。
