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
- 仓库已完成阶段 0，当前进入**阶段 1（工程基座与外壳）**，以 `docs/MASTER-PLAN.md` 第 7 节
  的阶段路线图推进；每阶段完成标准（验收门禁）达成并经 Owner 确认后进入下一阶段。

## 2. 角色分工

| 角色 | 启动位置 | 职责 |
|---|---|---|
| **Owner** | — | 确认阶段成果与待决事项；派发或授权启动任务；授权 GitHub 建仓、分支保护与一切生产部署操作 |
| **主控（Controller）** | 常驻 `D:\hf-project\oa\oa-web`（`main` 分支）的会话 | 维护 `docs/` 台账与规划；编写任务卡 `docs/tasks/<任务号>.md`；审查执行会话的 PR；出具阶段小结。**主控不写业务代码** |
| **执行（Worker）** | 从 `oa-web` 启动，接卡后自建 worktree | 按任务卡创建独立分支与 worktree、生成/填写核对表、编码、自测、提 PR；审查通过后 squash 合并并清理 |

## 3. 单个任务流转

1. **领任务**：主控写好任务卡 `docs/tasks/<任务号>.md`，经 Owner 确认后交给执行会话。
   任务卡必备字段：
   - 任务号（如 `T-0003`）
   - 目标（一句话说明做什么）
   - 涉及路由 / 页面 / 模块目录
   - 不做的事（明确排除范围）
   - 完成标准（验收条件，含核对表全过、验证命令全绿）
   - 验证命令（至少包含 `pnpm verify`）
   - 参照的旧前端 commit（开工时记录当时 `D:\hf-project\oa\frontend` 的 `master` commit 哈希）
2. **独立开发**：执行会话从最新 `main` 创建分支 `feat/<任务号>-<简述>` 和独立
   worktree `D:\hf-project\oa-worktrees\oa-web-<任务号>`，**只在该任务 worktree 中
   修改代码**；先读任务卡，再读取旧前端当前最新源码整理核对表
   （`docs/checklists/<模块>.md`），完成开发并跑通验证命令。
3. **提交审查（本地分支或 PR）**：
   - 未绑定 GitHub 远端前：执行会话在任务分支本地 commit（**不切回/不合并 `main`、不 push**），向 Owner/主控提交审查汇报；已绑定远端并获授权后：推送分支并创建 PR。
   - 审查汇报 / PR 描述必备内容：
     - 任务号与分支名、HEAD commit 哈希
     - 改动说明
     - 核对表完成情况（逐项勾对结果）
     - 验证结果（执行过的命令与结果）
     - "未验证"说明（未覆盖的部分如实列出）
     - 台账更新（含本次参照的旧前端 commit 哈希）
4. **审查与合并**：验证通过且主控给出明确的 `审查通过`（绑定任务分支与 HEAD commit）后，执行会话将任务分支 **squash 合并**到 `main`（本地模式下在 `D:\hf-project\oa\oa-web` 执行 `git merge --squash <分支>` 并提交；远端模式下通过 PR squash 合并），随后删除任务 worktree 和已合并的任务分支。若主控给出 `退回`，在原任务 worktree 按具体缺陷修改后重提审查。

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
  例外须在任务汇报中逐条列明理由，经主控审查同意后方可保留。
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

### 本机联调底线（D19）

- 联调后端由 **Owner 在本机自行启动**（`http://127.0.0.1:4890`，context-path `/oa`），
  必须使用指向非生产库的 profile；后端 `application.yml` 默认 `active: pro`，
  **严禁以默认 profile 启动用于联调**。Agent 不启动、不构建后端。
- Agent 仅允许经 Vite 代理（`/oa` → `VITE_API_PROXY_TARGET`）访问该本机后端的 HTTP 接口；
  不读取、不复制后端配置中的数据库/Redis 等连接凭据。
- 测试账号由 Owner 提供，只存放于 `.env.local` 或会话环境变量（git 忽略）；
  严禁写入代码、文档、核对表、提交信息、截图与日志。
- 后端未启动时，单元测试一律使用 mock/fixture，`pnpm verify` 不得依赖后端。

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
