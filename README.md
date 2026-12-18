# My Skills

兼容 Agent Skills 格式的自定义 Skill 集合（Qwen Code、Grok CLI 等支持 Agent Skills 的工具通用），按用途分类组织。

> **仓库定位**：引导 AI 更好、更高效、更省 token 地完成工作（效率工具库）。
> 不收录 ACG 创作类技能；凡依赖 LLM API 或外部服务 API 才能完成工作的技能不入库。
> 融合自开源 bundled skills 的内容均保留来源与许可证标注。

## 目录

### [开发工具](./dev-tools/) — 提升编码效率和代码质量

| Skill | 用途 |
|-------|------|
| [codegraph](./dev-tools/codegraph/) | 代码知识图谱，五大能力：任务上下文/符号搜索/双向调用链/变更影响/受影响测试选择（affected），一次调用替代多轮 grep/read_file |
| [cbm](./dev-tools/cbm/) | codebase-memory-mcp fork 架构级图谱查询（低频重型）：架构概览/复杂度热点排行/commit 影响半径，与 codegraph 分工互补；CLI 全量 17 工具或 MCP 最小 4 工具面（同一份预索引图谱）；需安装 fork CLI（[release](https://github.com/daidaiJ/codebase-memory-mcp/releases) 提供 Windows amd64 二进制） |
| [graphify](./dev-tools/graphify/) | 代码知识图谱，架构级理解/社区结构/跨文件关系，含 Qwen Code 异步 hook 自动更新 |
| [ast-grep](./dev-tools/ast-grep/) | AST 级结构化搜索与批量重构：精确匹配调用点/函数声明、排除注释与字符串误报；实测记录 Go 选择器模式解析坑与 YAML 结构规则绕过 |
| [mermaid](./dev-tools/mermaid/) | mmdx 图表渲染导出：20 种 mermaid 图（含 kanban/radar/treemap）+ 表格/列表/卡片 → SVG+PNG，官方变量体系主题 + 中文字体 + ELK 布局，批量并发、--json/--profile agent 友好（[发布产物](https://github.com/daidaiJ/mmdx/releases)） |
| [code-review](./dev-tools/code-review/) | 双轴评审：Standards（极严格可维护性审查：code judo、1000 行红线、Fowler smells）+ Spec（忠实实现来源规格） |
| [improve-codebase-architecture](./dev-tools/improve-codebase-architecture/) | 架构改进扫描：找「浅模块→深模块」的 deepening 机会，产出可视化 HTML 报告（before/after 图），选定候选后进入 grill-me 决策树；依赖同目录 codebase-design 与 domain-modeling（来源：mattpocock/skills，MIT） |
| [codebase-design](./dev-tools/codebase-design/) | 深模块设计词汇表与原则（module/interface/depth/seam/adapter/leverage/locality、删除测试），设计或重构模块接口时使用（来源：mattpocock/skills，MIT） |
| [domain-modeling](./dev-tools/domain-modeling/) | 领域建模与上下文沉淀：维护 CONTEXT.md 词汇表与 docs/adr/ 决策记录，架构对话中即时落盘（来源：mattpocock/skills，MIT） |
| [use-modern-go](./dev-tools/use-modern-go/) | 现代 Go 编码规范（JetBrains 官方）：写/改 Go 代码前按 go.mod 版本拉取适用规范，避免生成过时写法；内置 Windows 二进制免下载（来源：JetBrains/go-modern-guidelines，Apache-2.0） |
| [defect-detective](./dev-tools/defect-detective/) | 缺陷侦探：设计+实现+工程三轴深度审查，产出带 file:line 证据的 P0/P1/P2 分级缺陷清单 |
| [diagnosing-bugs](./dev-tools/diagnosing-bugs/) | 疑难 bug 诊断：先建红绿反馈循环 → 最小化复现 → 假设 → 插桩 → 修复 + 回归测试 → 复盘 |
| [trace-to-plan](./dev-tools/trace-to-plan/) | 反向 wayfinder：.issue 线索链多轮重入调查，多边信号交叉收敛 → ROI 决策 → 业务对齐方案 → bench 闭环 |
| [github](./dev-tools/github/) | GitHub 平台操作：gh CLI 管理 issues / PR / CI |
| [self-verify](./dev-tools/self-verify/) | 自验证循环：派子智能体审计工作，PASS/FAIL 裁决，失败自动重试；含 ABC 闭卷知识验证回路与堆栈追踪调试（Go/JS/Python/Rust） |
| [excalidraw-diagram](./dev-tools/excalidraw-diagram/) | Excalidraw 图解生成：流程/架构/协议图，本地 Playwright 渲染 PNG 预览校验 |
| [mcp-builder](./dev-tools/mcp-builder/) | MCP 服务器开发指南：Python (FastMCP) / TypeScript (MCP SDK)，含评估体系 |
| [playwright-browser-automation](./dev-tools/playwright-browser-automation/) | 直接调用 Playwright API 的浏览器自动化：导航、交互、抓取、截图、PDF、录屏 |
| [mcp-registry-publish](./dev-tools/mcp-registry-publish/) | 发布 MCP server 到官方 MCP Registry：-registry 后缀 tag 显式触发、.mcpb 打包（[mcpb-tool-cli](https://github.com/daidaiJ/mcpb-tool-cli) 开源 CLI，go install 获取）、server.json 生成、OIDC 免密钥发布与验证闭环 |
| [verify-this](./dev-tools/verify-this/) | 可证伪验证主张：复述为可证伪形式 → baseline/treatment 同条件对比原始产物 → 三态裁决 VERIFIED / NOT VERIFIED / INCONCLUSIVE（来源：cursor/plugins，MIT） |
| [tdd](./dev-tools/tdd/) | Bug 修复先写失败测试再修：失败在前、最小修复在后，含「何时不该写测试」的清醒边界（来源：cursor/plugins，MIT） |
| [thermo-nuclear-review](./dev-tools/thermo-nuclear-review/) | 分支级安全与正确性审计：bug / 破坏性变更 / DevEx 回归（secrets、env、端口、脚本）/ feature-flag 泄漏，与 defect-detective（全仓三轴）互补（来源：cursor/plugins，MIT） |
| [blast-radius](./dev-tools/blast-radius/) | 上线前破坏半径分析：找「唯一安全事实」并用真实代码证明（5 级置信阶梯），前瞻视角与 defect-detective 互补（来源：cursor/plugins，MIT） |
| [control-cli](./dev-tools/control-cli/) | 本地 PTY/tmux harness 驱动交互式 CLI：确定性复现 bug、键盘流验证、启动/内存 profiling、终端录屏（Windows 走 PTY/WSL）（来源：cursor/plugins，MIT） |
| [control-ui](./dev-tools/control-ui/) | 本地 Playwright/CDP harness 驱动 Web/Electron UI：截图、无障碍快照、CPU profile / 堆快照取证（来源：cursor/plugins，MIT） |
| [cli-for-agents](./dev-tools/cli-for-agents/) | 面向 coding agent 的 CLI 设计/评审规范：非交互优先、分层 --help 带示例、stdin/管道、幂等、dry-run、机器可读成功输出（来源：cursor/plugins，MIT） |
| [model-params](./dev-tools/model-params/) | 模型参数与价格速查：curl + jq 查 OpenRouter 与 models.dev 两个公开目录，确认上下文/tool call/structured output/reasoning 档位与每 1M token 价格，支持按实时汇率折算人民币（四个国内外免 key 汇率源）；免安装免 key（[modelq](https://github.com/daidaiJ/modelq) 配套单 skill） |
| [principle-type-system-discipline](./dev-tools/principle-type-system-discipline/) | 工程原则卡：非法状态不可表示、brand 语义原语、外部数据边界解析、穷尽变体、从权威 schema 派生 |
| [principle-prove-it-works](./dev-tools/principle-prove-it-works/) | 工程原则卡：用真实产物验证（跑功能/读实际值/查 diff），不信代理指标与自我汇报 |
| [principle-laziness-protocol](./dev-tools/principle-laziness-protocol/) | 工程原则卡：偏向删除与最小变更，平坦调用层级，合并决策点，堵小泄漏 |
| [principle-encode-lessons-in-structure](./dev-tools/principle-encode-lessons-in-structure/) | 工程原则卡：重复指令编码为 lint/脚本/运行时检查等机制，而非更多文字 |
| [principle-foundational-thinking](./dev-tools/principle-foundational-thinking/) | 工程原则卡：先定数据结构再写逻辑，脚手架先行，并发共享先隔离 |
| [principle-sequence-verifiable-units](./dev-tools/principle-sequence-verifiable-units/) | 工程原则卡：拆成各自可验证的小单元串行推进，提交顺序即论证 |
| [principle-never-block-on-the-human](./dev-tools/principle-never-block-on-the-human/) | 工程原则卡：可逆工作不阻塞等人，事后纠偏；确认只留给不可逆操作 |
| [principle-boundary-discipline](./dev-tools/principle-boundary-discipline/) | 工程原则卡：校验与错误处理集中在系统边界，内部纯函数信任类型 |

> principle-* 8 张卡来源：cursor/plugins pstack（MIT），条件触发式原则卡，正文纯提示词零依赖。

### [网络优化](./network/) — 客户端配置规范化

| Skill | 用途 |
|-------|------|
| [network-optimizer](./network/network-optimizer/) | 客户端配置规范化与校验：整理规则顺序、网络解析参数与连接一致性，生成可重复安装的覆盖脚本模板（含假节点清理、目标组语义识别、多订阅校验）；含可执行脚本与备份安装器。 |

### [Agent 编排](./agent-orchestration/) — 多智能体团队协作

| Skill | 用途 |
|-------|------|
| [agent-team-orchestration](./agent-orchestration/agent-team-orchestration/) | 多智能体团队编排：角色定义、任务流转、交接协议与质量门禁 |

### [媒体处理](./media-tool/) — 音视频和图片处理

| Skill | 用途 |
|-------|------|
| [ffmpeg](./media-tool/ffmpeg/) | 视频/音频处理：合并、裁剪、转码、提取帧/音频、GIF、字幕；内置视频合并（merge_videos.py）与字幕烧录（burn_subtitles.py）脚本 |
| [imagemagick](./media-tool/imagemagick/) | 图片处理：调整大小、裁剪、格式转换、水印、合成、批处理 |
| [md2video-audio](./media-tool/md2video-audio/) | Markdown 一键转带真人配音的 MP4 口播视频：Marp 渲染幻灯片 + Edge-TTS 语音合成；串行流水线（优化稿→展示稿→口播稿）带分页校验与降级方案（来源：anthropics/skills PR #1703，非商业许可） |

### [办公工具](./office-tool/) — 文档处理全家桶

| Skill | 用途 |
|-------|------|
| [docx](./office-tool/docx/) | Word 文档创建、编辑、模板填写（.docx/.dotx） |
| [markdown-to-epub](./office-tool/markdown-to-epub/) | Markdown 转 EPUB 电子书，支持 Kindle |
| [pdf](./office-tool/pdf/) | PDF 读取、合并、拆分、表单填写、OCR、图片插入、表格创建；内置确定性脚本工具包（提取/合并/拆分/填表，详见 references/pdf-toolkit.md） |
| [pptx](./office-tool/pptx/) | PowerPoint 演示文稿，含 193 个预置模板和 QA 工具链 |
| [xlsx](./office-tool/xlsx/) | 电子表格处理，支持公式、图表、复杂表格填写 |
| [liteparse](./office-tool/liteparse/) | 轻量 PDF 文本提取，本地处理无依赖 |

### [规划与设计](./planning/) — 需求分析和方案设计

| Skill | 用途 |
|-------|------|
| [designer](./planning/designer/) | 多轮对话式项目规划，输出完整计划文档 |
| [grill-me](./planning/grill-me/) | 方案压力测试 + 内联文档维护：拷问设计决策，术语解析即写入 CONTEXT.md，满足条件提议 ADR |
| [sdd-brainstorm](./planning/sdd-brainstorm/) | 轻量需求头脑风暴 — 先查代码库再讨论 |
| [sdd-spec](./planning/sdd-spec/) | 将讨论结论转化为结构化规格文档 + 任务拆解 |
| [sdd-implement](./planning/sdd-implement/) | 按 Ticket 逐个实现，复用优先，内置进度追踪 |
| [tech-outline-planner](./planning/tech-outline-planner/) | 技术文章/系统设计大纲规划：C-I-S-T 叙事框架 + "Given before New" 原则，输出架构评审级大纲 |

### [上下文规范](./context-standards/) — 交互行为和上下文管理

| Skill | 用途 |
|-------|------|
| [caveman](./context-standards/caveman/) | 压缩通信模式，减少 ~75% token 消耗 |
| [concise-verify](./context-standards/concise-verify/) | 精要输出 + 验证兜底：先给最精简版本，细粒度标准逐条打分，低分即修（借鉴斯坦福 LLM-as-a-Verifier） |
| [i-have-adhd](./context-standards/i-have-adhd/) | ADHD 友好输出：首行给下一步行动、多步工作编号、跨轮次重述状态、压制岔题、具体时间预估、让成果可见 |
| [ste-zh](./context-standards/ste-zh/) | 简明技术中文：借鉴 ASD-STE100 的受控中文写作规则（一词一义、句长上限、一句一事、祈使句、条件在前），按中文歧义来源重写（名词化、长定语、「以上」端点、「可以」的许可与能力、省略主语）；给出与 i-have-adhd（结构层）、caveman（压缩层）的三层分工、冲突裁决顺序与不可压缩清单；含「事实与证据」一组规则（来源可定位、引用一字不改、区分未验证与未确认）（方法来源：ASD-STE100；句长阈值引用 mzopedia/simplified-technical-chinese 校准；事实与证据参考 dualface/ste-zh） |
| [show-me](./context-standards/show-me/) | 最小可视化形态选择器：按话题强制选伪代码/调用树/组件树/文件树/Mermaid/diff 之一，跳过铺垫直接上图（来源：humanlayer/skills 的 show-me，MIT） |
| [handoff](./context-standards/handoff/) | 会话交接：把进度固化为 `.handoff/` 双层记录（详情卡 + `AGENTS.md` ≤10 行摘要块），新会话自动接续；`.handoff/` 默认 gitignore，按需开启 git 同步即可跨设备接力 |
| [stop-slop](./context-standards/stop-slop/) | 移除 AI 写作模式，让文本更自然（支持中英文）；含 unslop 扩展目录（references/unslop-rules.md，稳定编号规则，来源：cursor/plugins，MIT） |
| [show-me-your-work](./context-standards/show-me-your-work/) | 长任务/无人值守运行的决策日志：TSV 一行一决策（决策/理由/证据指针/结果），追加式可审计，含日志-转录核对与跨模型审查回路（来源：cursor/plugins，MIT） |
| [improve-agent-md](./context-standards/improve-agent-md/) | 手动触发的指令文件优化：用 `<important if>` 条件块重写 AGENTS.md/CLAUDE.md/SKILL.md，对抗"相关性过滤"导致的指令被无视，配套四条精简原则（来源：humanlayer/skills 的 improve-claude-md，MIT） |

### [通用工具](./common/) — Skill 开发和管理

| Skill | 用途 |
|-------|------|
| [dir-organizer](./common/dir-organizer/) | 整理和优化项目目录结构 |
| [skill-creator](./common/skill-creator/) | 创建、编辑、优化 Skill，运行性能测试；评测与描述优化工作流见 references/ |
| [teach](./common/teach/) | 在工作区内教授用户新技能或概念 |

### [学术科研](./science/) — 科研全流程辅助

| Skill | 用途 |
|-------|------|
| [citation-management](./science/citation-management/) | 学术引用管理：搜索论文、提取元数据、验证引用、生成 BibTeX |
| [experimental-design](./science/experimental-design/) | 实验设计：随机化、区组、因子、交叉等方案规划 |
| [exploratory-data-analysis](./science/exploratory-data-analysis/) | 探索性数据分析：200+ 数据格式自动检测与综合 EDA |
| [data-visualization](./science/data-visualization/) | 数据可视化：按数据关系选图表（趋势/分布/相关/构成），Python 代码模式（matplotlib/seaborn/plotly）+ 配色与无障碍设计原则 |
| [hypothesis-generation](./science/hypothesis-generation/) | 假说生成：从观察/数据出发构建可检验假说和验证实验 |
| [paper-lookup](./science/paper-lookup/) | 论文检索：跨 10 个学术 API 搜索论文、预印本和开放获取全文；内置论文写作流水线（来源整理→提纲→引用规划→分节写作→整稿修订→摘要，详见 references/paper-pipeline.md） |
| [deep-research](./science/deep-research/) | 深度研究：多轮研究方法论、状态文件跟踪、逐条引用，产出可验证的综合报告 |
| [peer-review](./science/peer-review/) | 同行评审：基于清单的结构化评审，涵盖方法学和报告标准 |
| [scholar-evaluation](./science/scholar-evaluation/) | 学术评估：多维度定量评分与可操作反馈 |
| [scientific-brainstorming](./science/scientific-brainstorming/) | 科研头脑风暴：跨学科创意探索与研究空白识别 |
| [scientific-critical-thinking](./science/scientific-critical-thinking/) | 科学批判性思维：评估证据质量，应用 GRADE 等分级框架 |
| [scientific-schematics](./science/scientific-schematics/) | 科学示意图：AI 生成出版级科学图表 |
| [scientific-visualization](./science/scientific-visualization/) | 科学可视化：面向 Nature/Science/Cell 的出版级图表 |
| [statistical-analysis](./science/statistical-analysis/) | 统计分析：全流程引导式统计分析与 APA 格式报告 |
| [statistical-power](./science/statistical-power/) | 统计功效与样本量：研究规划的样本量和功效计算 |
| [paper-quick-reader](./science/paper-quick-reader/) | 论文速读：三档深度（裸读/引导/精读）+ 页码级 Provenance 防幻觉 + 多篇对比，输出结构化笔记 |

### [分析工具](./analyzer/) — Skill 质量和安全分析

| Skill | 用途 |
|-------|------|
| [skill-quality-analyzer](./analyzer/skill-quality-analyzer/) | Skill 质量分析：五维度评估（结构/安全/UX/代码/集成），支持综合报告、交互审查、认证三种模式 |
| [skill-security-analyzer](./analyzer/skill-security-analyzer/) | Skill 安全扫描：检测 40+ 恶意模式（命令注入、YAML 注入、数据泄露、时间炸弹、typosquatting 等） |
| [project-analyzer](./analyzer/project-analyzer/) | 项目架构深度分析：基于 codegraph 理解模块 + DevOps 扫描，生成 7 章中文白皮书（架构/模块/流程/质量/部署/二次开发） |
| [doc-reviewer](./analyzer/doc-reviewer/) | 技术文档四维评审：大纲 / 内容 / 资产链接 / 格式，独立运行、按需加载规则集 |
| [technical-writing](./analyzer/technical-writing/) | 四层技术写作标准：Diátaxis 模式选择 + Google developer style 句式 + STE 单句承载 + Global English 消歧，覆盖 docs/RFC/README/PR 描述/commit message（来源：cursor/plugins，MIT） |

## 安装

将 Skill 目录复制到所用工具的 skills 目录下即可使用：Qwen Code 为 `~/.qwen/skills/`，Grok CLI 为 `~/.grok/skills/`。

```bash
# 示例：安装 codegraph skill
cp -r dev-tools/codegraph ~/.qwen/skills/codegraph
cp -r dev-tools/codegraph ~/.grok/skills/codegraph
```

### 外部依赖

部分 Skill 需要额外安装：

```bash
# codegraph
npm i -g @colbymchenry/codegraph

# cbm（codebase-memory-mcp fork CLI，单文件二进制）
# 从 https://github.com/daidaiJ/codebase-memory-mcp/releases 下载
# （Windows amd64 资产 codebase-memory-mcp-windows-amd64.exe，改名放入 PATH）
# 安装细节见 dev-tools/cbm/SKILL.md 的「安装」一节

# github（GitHub 平台操作）
# Windows: winget install GitHub.cli
# macOS:   brew install gh
# Linux:   sudo apt install gh

# ast-grep（结构化搜索/重构）
# Windows: scoop install ast-grep，或到 GitHub Releases 下载单二进制
# macOS:   brew install ast-grep
# Linux:   cargo install ast-grep，或下载 release 二进制

# model-params（模型参数与价格速查）
# 仅需 curl 和 jq（一般已预装；Windows: scoop install jq，macOS: brew install jq）

# network-optimizer（FlClash 覆盖脚本安装；仅用 Python 3.8+ 标准库，校验可选 mihomo 二进制）
# 见 network/network-optimizer/README.md

# excalidraw-diagram（图解渲染）
# 需要 uv 和 Playwright，安装步骤见 SKILL.md

# playwright-browser-automation（浏览器自动化）
npm install -g playwright
npx playwright install chromium

# paper-quick-reader（论文速读，可选依赖；纯粘贴文本输入无需安装）
pip install pdfplumber pymupdf python-docx arxiv

# ffmpeg（视频/音频处理）
# Windows: scoop install ffmpeg  或  choco install ffmpeg
# macOS:   brew install ffmpeg
# Linux:   sudo apt install ffmpeg

# imagemagick（图片处理）
# Windows: scoop install imagemagick  或  choco install imagemagick
# macOS:   brew install imagemagick
# Linux:   sudo apt install imagemagick

# md2video-audio（Markdown 转口播视频；依赖 ffmpeg，见上）
pip install edge-tts moviepy markdown
npm install -g @marp-team/marp-cli
# 注意：Edge-TTS 依赖微软非官方免费端点，仅供个人非商业用途，可能失效
# 详见 media-tool/md2video-audio/SKILL.md

# skill-security-analyzer（安全扫描）
# 需要 Python 3.8+，依赖已内置（PyYAML）
python3 --version

# --- 学术科研系列 ---

# 统计分析 + 统计功效（共享核心依赖）
uv pip install "pingouin>=0.6" "scipy>=1.11" "statsmodels>=0.14.6" "numpy>=1.26" pandas matplotlib seaborn
uv pip install "pymc>=5.0" "arviz>=1.0"   # 贝叶斯统计
uv pip install lifelines                   # 生存分析

# 实验设计
uv pip install "numpy>=1.26" "pandas>=2.0" pyDOE3

# 引用管理
uv pip install requests bibtexparser biopython crossref-commons pylatexenc
uv pip install scholarly                   # Google Scholar（可选）
uv pip install selenium                    # Scholar 稳定抓取（可选）

# 科学可视化 + 数据可视化（共享依赖）
uv pip install matplotlib seaborn plotly

# 探索性数据分析（按数据格式按需安装）
uv pip install biopython                   # 生物信息学格式

# 科学示意图
pip install requests                       # AI 生成示意图

# 假说生成（LaTeX 报告）
# 需要 XeLaTeX 或 LuaLaTeX（TeX Live / MiKTeX）
# Windows: scoop install texlive  或  choco install miktex
# macOS:   brew install --cask mactex
# Linux:   sudo apt install texlive-full
tlmgr install tcolorbox xcolor fontspec fancyhdr titlesec enumitem booktabs natbib
```

#### 学术科研环境变量（可选）

以下 API Key 均为可选，未配置时 skill 仍可工作（降级或提示获取方式）：

| 环境变量 | 用途 | 获取地址 |
|----------|------|----------|
| `OPENROUTER_API_KEY` | 科学示意图、引用管理、假说生成等的 AI 增强功能 | https://openrouter.ai/keys |
| `NCBI_API_KEY` | PubMed 检索加速（3→10 req/s） | https://www.ncbi.nlm.nih.gov/account/settings/ |
| `NCBI_EMAIL` | NCBI Entrez 请求标识 | — |
| `S2_API_KEY` | Semantic Scholar 检索加速 | https://www.semanticscholar.org/product/api#api-key-form |
| `CORE_API_KEY` | CORE 全文获取 | https://core.ac.uk/services/api |
| `OPENALEX_API_KEY` | OpenAlex 检索加速 | https://openalex.org/settings/api |
