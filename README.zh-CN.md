# scenedesk

[![CI](https://github.com/thinkes/scenedesk/actions/workflows/ci.yml/badge.svg)](https://github.com/thinkes/scenedesk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Docs: CC BY 4.0](https://img.shields.io/badge/Docs-CC%20BY%204.0-lightgrey.svg)](LICENSE-DOCS)
[![Node >= 22](https://img.shields.io/badge/node-%3E%3D22-339933?logo=node.js&logoColor=white)](#环境要求)
[![Styles: 15](https://img.shields.io/badge/styles-15-0f766e)](#十五种风格)
[![Library: 114 items](https://img.shields.io/badge/library-114%20items-2563eb)](#视听素材库)
[![Agent Skill](https://img.shields.io/badge/agent%20skill-Claude%20Code%20%7C%20Codex%20%7C%20Antigravity-6d28d9)](skill/README.md)
[![GitHub Stars](https://img.shields.io/github/stars/thinkes/scenedesk?style=flat&logo=github)](https://github.com/thinkes/scenedesk/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/thinkes/scenedesk)](https://github.com/thinkes/scenedesk/commits/main)

[English](README.md) | **简体中文**

scenedesk 让 AI Agent 用代码制作科普短片、商业广告/宣传片、电影美学短片与纪录片：从一个选题出发，自动完成旁白或节拍轴、代码绘图与实拍视频片段、运镜、转场、电影级调色与胶片质感、音效、原创配乐、混音母带、字幕、封面与片尾署名，并交付可直接播放的 MP4 成片。

> **开发进行中**：scenedesk 正处于活跃开发阶段，接口与风格规范尚未完全定型。

每一部影片都是一个独立文件夹：包含导演阐述（treatment）、脚本、根据真实配音测出的时间轴（或面向无旁白广告的 `--bpm` 节拍时间轴），以及每个镜头对应的一个 JavaScript 模块，支持 **15 种内置视觉风格**（覆盖科普与叙事、商业广告与宣传片、电影美学与纪录片三大体系，详见下方[十五种风格](#十五种风格)），还可通过 `scenedesk style fork` 派生个人/品牌私有风格、`scenedesk profile init` 沉淀频道档案。一条 `scenedesk` 命令驱动整条管线：配音、美术、视频片段导入与原生音轨混音（`scenedesk media`）、动画、增量分段缓存渲染、音效、配乐、混音母带、字幕、封面、自动化质检与打包交付。每一帧都是时间的纯函数，因此在任何机器上都能像素一致地复现重建。

## 环境要求

**支持的操作系统：**

- **macOS**（Apple Silicon / Intel）：完整支持并已完成全链路实测。
- **Linux**（x86_64 / ARM64）与 **Windows（WSL2）**：完整支持，并已接入 Ubuntu CI 自动化测试（本地草稿语音使用 `espeak-ng`）。
- **Windows 原生（PowerShell / CMD）**：**已原生支持**——兼容 `.venv\Scripts\python.exe`、`PATHEXT` 可执行文件探测、PowerShell SAPI 本机离线语音草稿、原生浏览器预览、纯 Node 入口 `skill/bootstrap.mjs`，并纳入 GitHub Actions `windows-latest` CI 矩阵（若偏好 POSIX Shell 仍可选择 WSL2）。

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

## 十五种风格

### 科普与叙事（Explainers & Stories）

| 风格标识 | 名称 | 适用主题 | 规范 |
|---|---|---|---|
| `ink-wash` | 水墨画（Ink wash） | 东方故事、寓言、历史人物、诗词、哲学、古代史 | [STYLE.md](styles/ink-wash/STYLE.md) |
| `stick-figure` | 火柴人讲解（Stick-figure） | 现代心理学、人际关系、习惯与决策、群体行为 | [STYLE.md](styles/stick-figure/STYLE.md) |
| `sketchnote` | 手绘笔记（Sketchnote） | 书籍拆解、方法论、思维模型、演讲笔记、一页纸总结 | [STYLE.md](styles/sketchnote/STYLE.md) |
| `archive` | 档案观片台（Archive light table） | 基于史料与档案的历史考证、时间线、发明发现、信件与老照片 | [STYLE.md](styles/archive/STYLE.md) |
| `coloured-pencil` | 彩铅插画（Coloured pencil） | 自然与生态、动植物、人体结构、地球圈层、微观生命 | [STYLE.md](styles/coloured-pencil/STYLE.md) |
| `cutaway` | 线稿剖视图（Line-art cutaway） | 发动机/电机/泵机原理、建筑桥梁结构、日常器物内部剖析 | [STYLE.md](styles/cutaway/STYLE.md) |

### 商业广告与宣传片（Commercial Ads & Promos）

| 风格标识 | 名称 | 适用主题 | 规范 |
|---|---|---|---|
| `kinetic-type` | 动感排版广告（Kinetic typography） | 新品发布预告、无声信息流广告、数据亮点、品牌宣言 | [STYLE.md](styles/kinetic-type/STYLE.md) |
| `editorial-lookbook` | 杂志画册风（Editorial lookbook） | 服饰/咖啡/香氛/器物静物广告、精品酒店与建筑宣传片 | [STYLE.md](styles/editorial-lookbook/STYLE.md) |
| `cinematic-postcard` | 电影明信片（Cinematic postcard） | 文旅与城市宣传片、自然风光短片、实拍/空镜风景片 | [STYLE.md](styles/cinematic-postcard/STYLE.md) |
| `product-demo` | 产品与软件演示（Product & SaaS demo） | SaaS / App / AI 工具演示、光标点击与功能对比、产品发布会 | [STYLE.md](styles/product-demo/STYLE.md) |
| `vox-collage` | 混合拼贴数据风（Mixed-media collage） | Vox 式媒体短片、含数据图表佐证的品牌故事、行业解读 | [STYLE.md](styles/vox-collage/STYLE.md) |

### 电影美学与纪录片（Cinema & Documentary）

| 风格标识 | 名称 | 适用主题 | 规范 |
|---|---|---|---|
| `neon-hk` | 霓虹港风电影（Neon Hong Kong cinema） | 王家卫式霓虹雨夜、抽帧残影、前景框景、日期戳与独白短片 | [STYLE.md](styles/neon-hk/STYLE.md) |
| `diorama` | 对称微缩剧场（Symmetry diorama） | 韦斯·安德森式中心对称构图、粉彩房间、章节卡片与平拍物品清单 | [STYLE.md](styles/diorama/STYLE.md) |
| `film-noir` | 黑色电影（Film noir chiaroscuro） | 1940s 高反差黑白影调、百叶窗光影、雨窗剪影与侦探档案 | [STYLE.md](styles/film-noir/STYLE.md) |
| `documentary` | 纪实纪录片（Documentary） | 人物/历史/自然/企业微纪录片、漂白银盐影调、下三分之一字幕条与史料出处 | [STYLE.md](styles/documentary/STYLE.md) |

> 想要打造专属品牌视觉？运行 `scenedesk style fork <基础风格> <新风格名> --accent "#ff4d6d"` 将任意内置风格派生到 `~/.scenedesk/styles/` 自由定制，并用 `scenedesk profile init <频道名>` 沉淀长期片头片尾、词表与预算规则。

## 视听素材库

| 类别 | 数量 | 说明 |
|---|---|---|
| `atmosphere`（天气与氛围） | 6 | 尘埃光束、细雨、雪花、薄雾、烟霭、落花 |
| `camera`（运镜） | 13 | 推进建立、呼吸定镜、跟随、后拉揭示、缩放、画卷漫游等 |
| `light`（光影） | 11 | 逆光、晨光、暮色、暗角聚光、烛火闪烁、夜灯、闪电等 |
| `recipe`（镜头配方） | 16 | 开场建立、转折反转、对比对照、定格标注、蒙太奇、爆炸视图等 |
| `sound`（代码合成音效） | 33 | 通用合成音效与环境底噪，零版权风险 |
| `transition`（转场） | 35 | 水墨晕染、纸页翻动、胶片叠化、渐黑、抽帧叠化、甩镜滑移、荧光笔扫过、撕纸拼贴等 |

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
