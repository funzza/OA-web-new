# AGENTS.md — oa-web 仓库 Agent 工作规则

本文件是 `D:\hf-project\oa\oa-web`（OA 网页前端重写仓库）中所有 Agent 的工作规则。
本文只规定工作方式；需求、边界、技术选型与阶段路线的唯一权威来源是
**`docs/MASTER-PLAN.md`（权威总纲，v2.1）**。本文与总纲不一致时，以总纲为准，并提示
Owner 修订本文。

> 本仓库完全独立于控制仓库的 OA Native Core 流程，**不使用** Native Core 的
> `OA_TASK_CONTRACT_V1` / 审查标记 / merge-verify 机制。这里采用的是"任务卡定范围 +
> PR 审查看质量 + CI 机器把关 + 阶段验收控方向"的轻量机制（总纲第 9 节）。

## 1. 项目定位

- OA 网页前端重写：Vue 3 + TypeScript + Vite + Element Plus + Pinia 新工程，
  完整承接在用业务功能，清理技术债，最终同域灰度切换。
- 仓库路径 `D:\hf-project\oa\oa-web`，默认分支 `main`。
- **只读参考（严禁修改）**：
  - 旧前端：`D:\hf-project\oa\frontend`（`master`）
  - 后端：`D:\hf-project\oa\backend`
  - 控制仓库：`D:\hf-project\oa-worktrees\control-main-20260807`
  - 数据库与生产环境：禁止连接、禁止使用任何生产数据或凭据。
- 本项目只做网页前端，不涉及小程序；不做合同管理子系统（台账标"暂缓"）；
  不迁移无路由引用的历史废弃文件。
- 仓库已完成阶段 0～阶段 4（全仓 313 条在用路由已验收、增量对齐清零、`/next/` 灰度构建演练与 22 spec / 349 例真机 E2E 终极回归全绿），当前进入**阶段 5（灰度发布与切换，每一步由 Owner 明确授权后执行）**，以 `docs/MASTER-PLAN.md` 第 7 节
  的阶段路线图及 `docs/decisions.md` 推进。

## 2. 角色认领与角色卡（D21）

本仓库采用**三角色隔离机制**（细则拆分在 `docs/roles/` 独立角色卡中）。Agent **按当前实际要承担的工作内容自动认领角色**，不依赖固定口令，也不抠粘贴文本中的历史字眼：

| 角色 | 负责的任务内容（按要干的活判定） | 必读角色卡 | 职责禁区 |
|---|---|---|---|
| **Owner** | 拍板决策与待决事项；派发/授权任务；授权远端、分支保护与部署 | — | — |
| **主控（Controller）** | 全局规划、拆解与编写任务卡（`docs/tasks/`）、维护台账/决策/问题表、合入后核验与阶段小结 | `docs/roles/controller.md` | **严禁写业务代码；不做单卡代码放行审查** |
| **执行（Worker）** | 按任务卡开发代码与测试、按审查退回意见修复、在审查通过后执行 squash 合并与 worktree/分支清理 | `docs/roles/worker.md` | **严禁在主工作区改代码；严禁自审** |
| **审查（Reviewer）** | 对已提交的任务分支 / worktree / 执行完成汇报做独立代码复核与门禁实跑（例如直接收到一份执行汇报，不论汇报内措辞写的是“请审查”还是“请主控审查”，均属本角色任务） | `docs/roles/reviewer.md` | **纯只读：严禁改任何文件或执行 git 写操作** |

### 角色认领规则

1. **看活认领，直接干活**：只要从上下文能看出是要“规划写卡”、“写/改/合代码”还是“审代码”，直接认领对应角色，**第一个工具调用先读对应角色卡**，首条回复第一行回显 `【当前角色：<主控（Controller）|执行（Worker）|审查（Reviewer）>｜已读：docs/roles/<xxx>.md】` 后立即开展工作，**不要抠字眼机械反问**。
2. **单会话单角色**：同一会话内不跨角色兼任（写代码的会话不自审；审代码的会话不顺手代改代码或代合并）。
3. **仅真有歧义时简短确认**：仅当输入完全无法区分要干哪一类任务时，才向 Owner 简短确认一句。

## 3. 单个任务流转总览

1. **发卡（主控）**：主控编写 `docs/tasks/<任务号>.md`，经 Owner 确认后落盘。
2. **开发（执行）**：执行会话从最新 `main` 建分支 `feat/<任务号>-<简述>` 与独立 worktree `D:\hf-project\oa-worktrees\oa-web-<任务号>`，只读旧源码写核对表、编码、跑通 `pnpm verify`、本地分支 commit 并输出审查汇报（细则见 `docs/roles/worker.md`）。
3. **复核（审查）**：独立审查会话只读核查现场、`git diff main...HEAD`、`D18` 机器门禁与旧源码对照，亲自复跑验证命令，输出绑定分支与 40 位 `HEAD` 哈希的 `审查通过` 或 `退回`（细则见 `docs/roles/reviewer.md`）。
4. **合入与推进（执行 → 主控）**：获 `审查通过` 及 Owner 指示后，执行会话 squash 合并入 `main` 并清理 worktree 与任务分支；若 `退回` 则在原 worktree 修复重提。合入后由 Owner 通知主控更新台账、发布下一卡（细则见 `docs/roles/controller.md`）。

## 4. 并行不重叠规则

- 公共层（`src/core/`、`src/components/`、`src/flow/`、`src/styles/`）的修改
  **单独成卡、先行合并**，不与业务任务并行。
- 并行开发的业务任务只改各自的 `src/modules/<模块>/`，不得互相触碰。

## 5. 目录结构

```text
D:\hf-project\oa\oa-web\
  AGENTS.md                 # 本文件
  src/
    app/                    # 应用入口、路由总表、全局插件
    layouts/                # 响应式外壳布局（电脑 / 平板 / 手机 H5）
    styles/                 # 设计令牌（CSS 变量）、Element Plus 主题覆盖、全局样式
    api/                    # 按模块划分的接口函数与请求/响应类型
    core/                   # axios 封装、storage 兼容、权限指令/hook、水印、上传下载、Lodop 打印封装
    components/             # 通用业务组件（查询栏、标准表格、选人、选部门、字典下拉、附件上传）
    flow/                   # 流程公共框架（三页签外壳、操作栏、流程图查看、流程日志、退回、选办理人、关联流程）
    modules/                # 业务模块，按模块分目录（views、components、composables、types、routes）
    stores/                 # Pinia 状态管理
    types/                  # 全局公共类型
  tests/
    unit/                   # Vitest 单元测试
    e2e/                    # Playwright 端到端测试
  docs/
    MASTER-PLAN.md          # 权威总纲
    decisions.md            # Owner 决策记录
    migration-ledger.md     # 页面迁移台账（含基准 commit 与状态）
    legacy-issues.md        # 旧代码疑似 bug 与问题登记表
    visual-baseline/        # 视觉基准文档与静态样板副本
    roles/                  # 三角色操作细则卡（controller / worker / reviewer）
    tasks/                  # 任务卡（<任务号>.md）
    checklists/             # 按模块/页面整理的迁移核对表
```

## 6. 编码硬性规范

- **严禁页面直调 axios**：所有接口必须在 `src/api/` 定义函数与 TS 类型。
- **逻辑与视图分离**：业务计算、联动、复杂校验抽入 `composables/` 或纯函数，
  便于单测；单文件原则上不超过 400 行。
- **严禁硬编码样式与外部地址**：颜色、字号、间距一律使用设计令牌；
  外部地址一律走环境变量。
- **权限统一**：统一使用 `usePermission()` 与 `v-permission`，权限码与旧系统一致。
- **接口契约零改动**：调用路径、请求参数、字段名与旧页面保持严格一致
  （即使旧参数看似冗余也原样保留）。

### 机器门禁（D18，常驻约束）

上述硬性规范中可机器判定的部分，由 `pnpm verify` 自动执行，对所有阶段、所有任务长期有效：

| 规范 | 机器检查 |
|---|---|
| 严禁页面直调 axios | ESLint `no-restricted-imports`：`axios` 仅允许在 `src/core/http/` 内导入；`@/core/http` 仅允许在 `src/api/`、`src/core/` 内导入 |
| 单文件不超过 400 行 | ESLint `max-lines`（400，跳过空行与注释；自动生成的 `src/types/api/oa-api.ts` 除外） |
| 严禁硬编码颜色 | `pnpm check:colors`：`src/styles/tokens.scss` 之外出现十六进制色值或 `rgb()/rgba()/hsl()` 即失败 |
| 格式统一 | `pnpm format:check`（Prettier） |

- 严禁通过 `eslint-disable`、修改规则配置、扩大排除清单等方式绕过上述检查；确有必要的
  例外须在任务汇报中逐条列明理由，经独立审查（及必要时升级主控/Owner）同意后方可保留。
- 门禁规则本身的增删改属于公共层修改，须单独成卡并经 Owner 确认。
- 检查脚本与配置的具体实现由工程任务卡交付（首次落地为 `T-0001`）。

### 流程表单公共框架（`src/flow/`，阶段 2 重中之重）

77 个非暂缓流程表单严禁再写"编辑/只读两套模板"，统一由 `src/flow/` 框架驱动：

- **统一外壳**：封装"表单 / 流程图 / 流程日志"三页签，内置桌面端与手机 H5
  两种自适应布局。
- **单份定义驱动多态**：通过同一份字段配置 + 定制插槽，根据状态（`useFlowState`
  原样承接旧 6 状态量：`isH`、`isFormEdit`、`isOprate`、`isCancel`、`isRecall`、
  `isAdmin`；不设旧代码无依据的独立"草稿"态，见 D15）自动切换控件的编辑/只读展现。
- **统一审批动作栏**：内置保存、提交、撤销、退回（`BackDirect`）、选办理人
  （`SelDealMan`）、关联流程（`RelaProc`）、打印、意见填写及其按钮显隐逻辑。

## 7. 即时对齐与台账使用规则

- **即时对齐（总纲 5.2）**：不在项目初期预写全部页面细节清单。迁移某模块时，
  直接读取当时 `D:\hf-project\oa\frontend` 的最新代码，整理该模块核对表并完成
  开发，在 `docs/migration-ledger.md` 记录**当时依据的旧前端 commit**。
- **迁移台账（`docs/migration-ledger.md`）**：每做一个模块，记录当时读取的旧前端
  commit 哈希、新页面路径、任务号、状态（未开始 / 开发中 / 待验收 / 已验收 /
  暂缓 / 废弃）。
- **核对表（`docs/checklists/<模块>.md`）**：写代码前列出字段、必填与校验规则、
  默认值、计算与联动、按钮与权限码、调用的接口与参数、打印/导出；开发完成后
  逐项打勾。
- **问题登记（`docs/legacy-issues.md`）**：遇到旧代码疑似 bug（参数传错、未注册
  组件、死代码、硬编码地址等），**只登记不擅改**，由 Owner 裁定修还是保持原样，
  不在迁移中悄悄改动。
- **收口对齐（阶段 4）**：按台账记录的各模块起始 commit，统一执行
  `git log` / `git diff <起始commit>..master`，筛出重写期间旧前端发生改动的页面，
  逐一补齐，清零后才进入灰度。
- 发现后端接口缺陷：单独登记，由 Owner 决定是否另开维护任务，本项目内不改后端。

## 8. 安全底线

### 只读底线

- 严禁修改 `D:\hf-project\oa\frontend`、`D:\hf-project\oa\backend`、
  `D:\hf-project\oa-worktrees\control-main-20260807` 的任何受管代码和配置
  （包括在其中生成临时文件、执行 git 写操作、npm/pnpm install、mvn 构建）。
- 严禁修改数据库结构或使用生产数据；Agent 不直连数据库、不访问生产环境。

### 本机联调底线（D19 / D25 / D25.1 / D25.2）

- 联调后端可由 Owner 在本机自行启动（`http://127.0.0.1:4890`，非生产 profile），或**经任务卡授权由执行 Agent 调用本机现成隔离验收栈** `D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011\runtime\stack-control.ps1 -Action status|start|stop` 后台启动（监听 `http://127.0.0.1:14930`，context-path `/oa`，内置 `LoopbackOnlySecurityManager` 出站阻断、无定时调度入口与专属隔离库，见 `D25`）。
- **严禁直接运行 `D:\hf-project\oa\backend\target\oa-app-1.0.0.jar`（内置 `pro` 配置）**；后端 `application.yml` 默认 `active: pro`，**严禁以 `pro` / `qjPro` 或默认 profile 启动任何进程**；严禁构建或修改 `D:\hf-project\oa\backend` 与 `v2-master-local-acceptance-20261011` 内的配置和代码。
- Agent 日常仅经 Vite 代理（`/oa` → `VITE_API_PROXY_TARGET`）访问本机隔离后端 HTTP 接口；**除经任务卡按 `D25.1` / `D25.2` 明确授权仅针对本机 `127.0.0.1:13307` 专属隔离库（`oa_v2_realdata_uat_master_accept_20261011`）执行无回显测试账号解锁/密码对齐/测试菜单补授外**，严禁直连任何数据库（严禁触碰 `3307` 源库、`13306` 及任何非回环地址），严禁复制或打印后端配置（含 `conf\application-dev.yml`、`restricted\`）中的数据库/Redis 等连接凭据。
- 测试账号由 Owner 提供，只存放于 `.env.local` 或会话环境变量（git 忽略）；
  严禁向终端、日志、代码、文档、核对表、提交信息、截图与快照输出任何凭据明文。
- 在上述隔离验收栈（`14930`）上允许按任务卡执行含写库闭环的全面 Playwright E2E 测试（测试数据带 `[E2E-AUTO]` 前缀）；后端未启动时，单元测试一律使用 mock/fixture，`pnpm verify` 不得依赖后端。

### Git 底线

- 严禁直接 push `main`，严禁 force push，严禁破坏性的 `reset --hard` / `clean -fd`。
- 不在本仓库执行未经 Owner 授权的 commit / push；所有提交走 squash 合并流程。
- 保留现场：发现与本任务无关的脏改动，不清理、不覆盖，原样报告。

## 9. 语言规范（D5）

代码注释、提交信息、PR 与文档统一使用**中文**；代码标识符、文件名、技术术语
（API、composable 等）保留英文原样。

## 10. 其他约定

- 全量数据提取一律用只读脚本（Node/Python/PowerShell）完成并给出 `文件:行` 依据，
  不靠肉眼估算。
- 不搬运控制仓库历史 `inventory/` 下的大体量 JSONL 清点产物。
- 浏览器支持范围：Chrome / Edge 新版 + 360 极速模式；不支持 IE 及双核兼容模式（D7）。
- 灰度路径 `/next/`；旧版保留至少一个完整月度业务周期可回退（D12）。
- 本规则需要修改时，由 Owner 拍板后修订，并在 `docs/decisions.md` 留痕。
