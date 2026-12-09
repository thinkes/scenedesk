# scenedesk

[![CI](https://github.com/thinkes/scenedesk/actions/workflows/ci.yml/badge.svg)](https://github.com/thinkes/scenedesk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Docs: CC BY 4.0](https://img.shields.io/badge/Docs-CC%20BY%204.0-lightgrey.svg)](LICENSE-DOCS)
[![Node >= 22](https://img.shields.io/badge/node-%3E%3D22-339933?logo=node.js&logoColor=white)](#环境要求)
[![Styles: 10](https://img.shields.io/badge/styles-10-0f766e)](#十种风格)
[![Library: 139 items](https://img.shields.io/badge/library-139%20items-2563eb)](#视听素材库)
[![Agent Skill](https://img.shields.io/badge/agent%20skill-Claude%20Code%20%7C%20Codex%20%7C%20Antigravity-6d28d9)](skill/README.md)
[![GitHub Stars](https://img.shields.io/github/stars/thinkes/scenedesk?style=flat&logo=github)](https://github.com/thinkes/scenedesk/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/thinkes/scenedesk)](https://github.com/thinkes/scenedesk/commits/main)

[English](README.md) | **简体中文**

scenedesk 让 AI Agent 用代码制作科普短片、商业广告/宣传片、电影美学短片与纪录片：从一个选题出发，自动完成旁白或节拍轴、代码绘图与实拍视频片段、运镜、转场、电影级调色与胶片质感、音效、原创配乐、混音母带、字幕、封面与片尾署名，并交付可直接播放的 MP4 成片。

> **开发进行中**：scenedesk 正处于活跃开发阶段，接口与风格规范尚未完全定型。

每一部影片都是一个独立文件夹：包含导演阐述（treatment）、脚本、根据真实配音测出的时间轴（或面向无旁白广告的 `--bpm` 节拍时间轴），以及每个镜头对应的一个 JavaScript 模块，目前内置 **10 种精雕视觉风格**（6 种科普与叙事风格 + 4 种商业广告/宣传片/对比标杆与数据可视化风格，详见下方[十种风格](#十种风格)，更多新风格将逐个打磨达标后陆续加入），还可通过 `scenedesk style fork` 派生个人/品牌私有风格、`scenedesk profile init` 沉淀频道档案。一条 `scenedesk` 命令驱动整条管线：配音、美术、视频片段导入与原生音轨混音（`scenedesk media`）、动画、增量分段缓存渲染、音效、配乐、混音母带、字幕、封面、自动化质检与打包交付。每一帧都是时间的纯函数，因此在任何机器上都能像素一致地复现重建。

## 环境要求

**支持的操作系统：**

- **macOS**（Apple Silicon / Intel）：完整支持并已完成全链路实测。
- **Linux**（x86_64 / ARM64）与 **Windows（WSL2）**：完整支持；CI 在 Ubuntu 上跑完整管线与全部测试（本地草稿语音使用 `espeak-ng`）。
- **Windows 原生（PowerShell / CMD）**：**实验性支持**——已适配 `.venv\Scripts\python.exe` 与 `PATHEXT` 可执行文件探测、npm `.cmd` 入口免 shell 调用、`taskkill` 结束整棵子进程树、PowerShell SAPI 本机离线语音草稿、原生浏览器预览与纯 Node 入口 `skill/bootstrap.mjs`；CI 在 `windows-latest` 上运行可移植测试，但完整管线尚未在原生 Windows 上端到端验证，推荐使用 WSL2。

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

Agent 会确认或发掘选题，撰写导演阐述与脚本，合成旁白，绘制或检索画面，调用素材库中的运镜、光影、天气与转场执导分镜，编写配乐并完成混音母带，运行全部可量化质检，最终交付到 `out/` 目录。涉及付费配音或生图时，Agent 只会在你设定的单片预算内花费（首次会询问预算），并在交付时明确告知尚未经过人工审看——发布前请配合 `out/LISTENING.md` 试看试听。任何时候运行 `node cli/scenedesk.mjs status films/<slug>`，都能看到这部片子进行到哪一步、下一步该做什么。

即使不配置任何付费服务，整条链路依然可以完全免费地在本地跑通：使用本机系统语音（macOS 仅限个人非商用草稿，见下方[开源协议](#开源协议)）、代码绘制画面与博物馆开放馆藏素材、代码编曲配乐与代码合成音效。

给 Agent 阅读的规则入口在 [AGENTS.md](AGENTS.md)。给人阅读的完整文档如下：

| 文档 | 内容 |
|---|---|
| [directing.md](docs/directing.md) | 选题卡、问题链、开场钩子、声画分工、时长预算、导演阐述与叙事方法 |
| [genres.md](docs/genres.md) | 四种类型各自的导演法：广告的 brief、剧情的前提、纪录片的信源与伦理，以及各类型的钩子、结尾与节奏 |
| [film-language.md](docs/film-language.md) | 景别、剪辑、转场、运镜、时间控制、音效、光影与天气 |
| [library.md](docs/library.md) | 预设、配方、音效、预览与画廊、音效包与自录音效 |
| [technique.md](docs/technique.md) | 影片目录结构、锚点、镜头写法、绘制工具箱、渲染与混音 |
| [images.md](docs/images.md) | 代码绘图、博物馆检索、AI 生图与外部素材导入 |
| [checks.md](docs/checks.md) | 全部自动化检查项，以及只能由人判断的部分 |
| [profiles.md](docs/profiles.md) | 个人/频道私有配置（预算、口播词表、隐私词过滤等） |

## 十种风格

### 科普与叙事（Explainers & Stories）

| 风格标识 | 名称 | 适用主题 | 规范 |
|---|---|---|---|
| `ink-wash` | 水墨画（Ink wash） | 东方故事、寓言、历史人物、诗词、哲学、古代史 | [STYLE.md](styles/ink-wash/STYLE.md) |
| `stick-figure` | 火柴人讲解（Stick-figure） | 现代心理学、人际关系、习惯与决策、群体行为 | [STYLE.md](styles/stick-figure/STYLE.md) |
| `sketchnote` | 手绘笔记（Sketchnote） | 书籍拆解、方法论、思维模型、演讲笔记、一页纸总结 | [STYLE.md](styles/sketchnote/STYLE.md) |
| `archive` | 档案观片台（Archive light table） | 基于史料与档案的历史考证、时间线、发明发现、信件与老照片 | [STYLE.md](styles/archive/STYLE.md) |
| `coloured-pencil` | 彩铅插画（Coloured pencil） | 自然与生态、动植物、人体结构、地球圈层、微观生命 | [STYLE.md](styles/coloured-pencil/STYLE.md) |
| `cutaway` | 线稿剖视图（Line-art cutaway） | 发动机/电机/泵机原理、建筑桥梁结构、日常器物内部剖析 | [STYLE.md](styles/cutaway/STYLE.md) |

### 商业广告、宣传片、多阵营对比与数据编年史（Commercial, Benchmark & Data）

| 风格标识 | 名称 | 适用主题 | 规范 |
|---|---|---|---|
| `kinetic-type` | 动感排版广告（Kinetic typography） | 苹果 *Don't Blink* 式节拍卡点快闪广告、新品预告、无声信息流、数据宣言 | [STYLE.md](styles/kinetic-type/STYLE.md) |
| `cinematic-postcard` | 电影明信片（Cinematic postcard） | 城市/文旅宣传片、品牌形象片、工艺美学与风光弧线视觉匹配快切（无旁白、加速鼓点、弧形极简排版） | [STYLE.md](styles/cinematic-postcard/STYLE.md) |
| `evolution-arena` | 演进竞技场（Evolution arena） | 大模型/产品/技术编年史多阵营同屏对比：3D 分栏极光蓝图开场、穿镜动态模糊、多栏 3D 弹簧翻牌齐步换代与零底噪纯音阶配乐 | [STYLE.md](styles/evolution-arena/STYLE.md) |
| `data-chronicle` | 数据编年史（Data chronicle） | 暗黑财经终端数据影院：一句话生成任意时序数据故事（各国/各省 GDP、企业市值、语言/份额变迁），内置 3 秒悬念开场、60fps PCHIP 丝滑横向排位赛、排名变迁丝带图、二维气泡漂移、100% 份额河流图与清爽零底噪原声室内乐 | [STYLE.md](styles/data-chronicle/STYLE.md) |

> 想要打造专属品牌视觉？运行 `scenedesk style fork <基础风格> <新风格名> --accent "#ff4d6d"` 将任意内置风格派生到 `~/.scenedesk/styles/` 自由定制，并用 `scenedesk profile init <频道名>` 沉淀长期片头片尾、词表与预算规则。

## 视听素材库

| 类别 | 数量 | 说明 |
|---|---|---|
| `atmosphere`（天气与氛围） | 6 | 尘埃光束、细雨、雪花、薄雾、烟霭、落花 |
| `camera`（运镜） | 16 | 推进建立、呼吸定镜、跟随、后拉揭示、拉焦（`rack-focus`）、荷兰倾角（`dutch-tilt`）、急推（`snap-zoom`）、画卷漫游等 |
| `light`（光影） | 11 | 逆光、晨光、暮色、暗角聚光、烛火闪烁、夜灯、闪电等 |
| `recipe`（镜头配方） | 31 | 科普、商业广告、剧情、纪录片、多阵营编年史对比（`evolution-chronicle`）与三幕数据编年史（`data-race-chronicle`）镜头配方 |
| `sound`（CC0 音效与电影音效包） | 43 | 33 个代码合成通用音效 + 10 个内置 CC0 电影级音效（`pack:cine-*`：转场呼啸、零底噪穿镜低频扫频 `cine-sub-whoosh`、纯音阶换代提示 `cine-step-chime`、4 秒张力上升、重低音落点、大锣、铃音、晨风；另内置 17 个 VSCO-2-CE 音乐厅 CC0 乐器采样，并支持 `scenedesk library audio-dir` 挂载本地私有音频库） |
| `transition`（转场） | 32 | 水墨晕染、纸页翻动、荧光笔扫过、卡点擦除、分屏揭幕、光学光晕（`light-bloom`）、地平线叠化（`horizon-dissolve`）、穿镜动态模糊（`portal-zoom`）、数据扫幕（`data-wipe`）等 |

运行 `npm run gen:index` 会重新生成 `library/index.json` 以及英文 README 中的统计表；运行 `scenedesk library gallery` 会为每个素材项生成演示短片（音效会生成试听与波形）及可浏览的画廊页面。

## 测试与检查

```sh
npm test
npm run test:py
node cli/scenedesk.mjs check --repo
```

在运行 `scenedesk setup` 之前，依赖 ffmpeg、无头浏览器或 Python 环境的测试会自动跳过并注明缺少什么；设置 `SCENEDESK_REQUIRE_TOOLS=1` 后这些跳过会变成失败（CI 的完整管线任务即如此设置）。

## 开源协议

- 源代码采用 **MIT** 协议（见 [LICENSE](LICENSE)）。
- 文档与示例影片源码采用 **CC BY 4.0** 协议（见 [LICENSE-DOCS](LICENSE-DOCS)）。
- 代码合成的音效与配乐采用 **CC0 1.0** 协议。
- `setup` 下载的第三方依赖、模型与 SIL OFL 1.1 字体遵循各自原始许可（见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
- Apple macOS `say` 系统语音仅限个人非商用本地草稿使用（Apple macOS SLA 禁止公开分发），本仓库不包含任何系统语音音频文件。
