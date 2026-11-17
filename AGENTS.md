# AGENTS.md — oa-web 仓库 Agent 工作规则

本文件是 `D:\hf-project\oa\oa-web`（OA 网页前端重写仓库）中所有 Agent（含单会话 Agent 与 Swarm 多智能体成员）的工作规则。
需求、边界與技术选型的权威背景见 **`docs/MASTER-PLAN.md`（v2.1）** 与 **`docs/decisions.md`**；工作流以本文最新规定为准。

> **工作流说明**：阶段 0～4 期间曾使用的手工三窗口角色卡（`docs/roles/*.md`）、`T-xxxx` 任务卡与手工 `oa-worktrees` 流程已归档停用。所有 Agent **无需**读取 `docs/roles/*.md`，**无需**输出角色认领回显口令，直接按 Owner 指令或 Swarm Brief 开展工作。

## 1. 项目定位与当前阶段

- OA 网页前端重写：Vue 3 + TypeScript + Vite + Element Plus + Pinia 新工程，完整承接在用业务功能，清理技术债，最终同域灰度切换。
- 仓库路径 `D:\hf-project\oa\oa-web`，默认分支 `main`。
- **只读参考（严禁任何修改）**：
  - 旧前端：`D:\hf-project\oa\frontend`（`master`）
  - 后端：`D:\hf-project\oa\backend`
  - 控制仓库：`D:\hf-project\oa-worktrees\control-main-20260807`
  - 本机隔离验收栈目录：`D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011`（仅允许调用其启停脚本，严禁改配置或代码）
  - 生产环境与非隔离数据库：严禁连接、严禁使用任何生产数据或凭据。
- 本项目只做网页前端，不涉及小程序；不做合同管理子系统（台账标“暂缓”）；不迁移无路由引用的历史废弃文件。
- 当前处于**上线前全仓深度梳理、缺陷清剿与质量加固阶段**：核心目标是彻底排查并修复功能偏差、前后端契约错位、伪类型隐患与交互/视觉瑕疵。

## 2. 协作模式与 Swarm 分工规则

支持单会话直接执行，或通过 **Native Swarm** 多智能体并行协作：

1. **Coordinator（协调主控）**：负责范围切分、调度 Worker、决策汇总与对接 Owner；不与 Worker 争抢改同一批文件。
2. **Auditor（只读体检员）/ Verifier（独立审查员）**：
   - 使用只读继承视角（`workspace: "inherit"`），**严禁修改任何文件**（防止与 Author 撞车）。
   - 必须执行**三方源码穿透核对**（`oa-web` 新代码 ↔ `D:\hf-project\oa\frontend` 旧前端源码 ↔ `D:\hf-project\oa\backend` 后端 Controller/Service/Entity/DTO），并亲自运行验证命令，严禁仅看表面 lint 走过场放行。
3. **Author（编码修复员）**：
   - 多人并行改代码时，每人必须使用独立工作区（`workspace: "share"` 或 `"branch"`），严格限制在分配给自己的目录/文件边界内修改并在各自工作区提交 commit。
   - 经 Verifier 复核通过后，再合入主工作区 `main`。

### 并行不重叠铁律

- **公共层串行**：涉及 `src/core/`、`src/components/`、`src/flow/`、`src/styles/`、`src/layouts/` 或构建/门禁配置（`eslint.config.mjs`、`vite.config.ts`、`package.json` 等）的修改，必须由单一指定成员**串行先行完成并落地**，严禁与业务模块并行混改。
- **业务模块物理隔离**：并行 Worker 按互不交叉的 `src/modules/<模块>/`、`src/api/<模块>/` 及对应 `tests/` 切分归属，严禁跨界触碰他人负责的文件。

## 3. 目录结构

```text
D:\hf-project\oa\oa-web\
  AGENTS.md                 # 本文件（当前生效规则）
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
    migration-ledger.md     # 页面迁移台账
    legacy-issues.md        # 旧代码疑似 bug 与问题登记表
    visual-baseline/        # 视觉基准文档与静态样板副本
    roles/                  # [历史归档] 阶段 0~4 角色卡，不再启用
    tasks/                  # [历史归档] 阶段 0~4 任务卡记录
    checklists/             # 模块迁移与回归核对记录
```

## 4. 编码与质量硬性规范

- **严禁页面直调 axios**：所有接口必须在 `src/api/` 定义函数与精确 TS 类型。
- **拒绝“伪类型安全”**：禁止用 `Record<string, unknown>` 或 `as unknown as` 糊弄 TypeScript 类型检查；梳理与修改模块时，应对照后端 Java DTO/Entity 与旧前端真实数据形态收敛为明确的 interface / type。
- **逻辑与视图分离**：业务计算、联动、复杂校验抽入 `composables/` 或纯函数，便于单测；单文件不超过 400 有效行（按自然职责拆分，禁止为了凑行数做机械碎拆）。
- **严禁硬编码样式与外部地址**：颜色、字号、间距一律使用 `src/styles/tokens.scss` 已定义的设计令牌（严禁引用未定义的 CSS 变量）；外部地址一律走环境变量。
- **权限统一**：统一使用 `usePermission()` 与 `v-permission`，权限码与旧系统严格一致。
- **接口契约零擅改**：调用路径、HTTP 方法、请求参数、字段名、序列化格式与旧前端及后端契约严格一致（即使旧参数看似冗余也原样保留）。

### 机器门禁（D18，常驻约束）

所有代码修改完成后必须跑通 `pnpm verify`（含 `typecheck`、`lint`、`format:check`、`check:colors`、`test:unit`、`build`）：

| 规范 | 机器检查 |
|---|---|
| 严禁页面直调 axios | ESLint `no-restricted-imports`：`axios` 仅允许在 `src/core/http/` 内导入；`@/core/http` 仅允许在 `src/api/`、`src/core/` 内导入 |
| 严禁 FlowFieldGrid 裸 v-model | ESLint `no-restricted-syntax`：`FlowFieldGrid` 严禁无参 `v-model="form"`，须用 `:model-value="form"` 配合原地写回 |
| 单文件不超过 400 行 | ESLint `max-lines`（400，跳过空行与注释；自动生成的 `src/types/api/oa-api.ts` 除外） |
| 严禁硬编码色值与未定义令牌 | `pnpm check:colors`：`src/styles/tokens.scss` 之外出现十六进制/`rgb()`/`hsl()` 色值或未定义 `--xxx` 变量即失败 |
| 格式统一 | `pnpm format:check`（Prettier） |

- 严禁通过 `eslint-disable`、`@ts-ignore`、修改规则配置或扩大排除清单绕过检查。

### 流程表单公共框架约束（`src/flow/`）

77 个非暂缓流程表单统一由 `src/flow/` 框架驱动，严禁退回“编辑/只读两套模板”：

- **统一外壳**：封装“表单 / 流程图 / 流程日志”三页签，内置桌面端与手机 H5 自适应布局。
- **单份定义驱动多态**：通过同一份字段配置 + 定制插槽，基于 `useFlowState` 六状态量（`isH`、`isFormEdit`、`isOprate`、`isCancel`、`isRecall`、`isAdmin`，见 D15）自动切换编辑/只读展现。
- **统一审批动作栏**：内置保存、提交、撤销、退回（`BackDirect`）、选办理人（`SelDealMan`）、关联流程（`RelaProc`）、打印、意见填写及其按钮显隐逻辑。

## 5. 三方源码核对与旧系统缺陷处置原则

- **三方交叉核对标准**：审计或优化任一页面时，必须逐项核对旧前端与后端源码的：① 字段双向绑定（确保真实写入提交载荷而非静默丢弃）、② 必填与格式校验、③ 默认值与初始化顺序、④ `watch` 联动派生与清空逻辑（严防旧快照反向覆盖）、⑤ 明细子表增删与金额/时长精度计算、⑥ 详情回填（`?wfInstId=`）与归档只读态（`?isH=1`）、⑦ 权限码、打印与导入导出。
- **缺陷处置口径（D17 / D17.1）**：
  - **直接修复**：新前端迁移引入的 Bug，以及旧前端中消除 `undefined` 错显、防空指针崩溃、收敛 XSS 面、清理定时器泄漏等**不改变业务规则**的纯前端修复，直接修好并补单测。
  - **上报裁定**：若旧前端存在**改变业务规则、查询口径或后端接口协议**的疑似 Bug，严禁悄悄篡改，须附 `文件:行` 证据上报 Owner 裁定（记入 `docs/legacy-issues.md`）。
  - **后端缺陷**：本项目内严禁修改后端代码，发现后端问题单独汇总上报。

## 6. 安全底线（零妥协）

### 只读底线

- 严禁修改 `D:\hf-project\oa\frontend`、`D:\hf-project\oa\backend`、`D:\hf-project\oa-worktrees\control-main-20260807`、`D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011` 的任何受管代码和配置（包括生成临时文件、git 写操作、依赖安装、mvn 构建）。

### 本机联调与隔离验收栈底线（D19 / D25 / D25.1 / D25.2）

- 允许调用本机现成隔离验收栈 `D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011\runtime\stack-control.ps1 -Action status|start|stop` 启停隔离后端（监听 `http://127.0.0.1:14930`，context-path `/oa`，内置 `LoopbackOnlySecurityManager` 出站阻断、无定时调度入口与专属隔离库）。
- **严禁直接运行 `D:\hf-project\oa\backend\target\oa-app-1.0.0.jar`（内置 `pro` 配置）**；**严禁以 `pro` / `qjPro` 或默认 profile 启动任何进程**。
- 日常仅经 Vite 代理（`/oa` → `VITE_API_PROXY_TARGET`）访问隔离后端 HTTP 接口；除经明确授权按 `D25.1` / `D25.2` 规程（硬断言 `127.0.0.1:13307` 且库名严格为 `oa_v2_realdata_uat_master_accept_20261011`、临时文件 `finally` 立即清除、零凭据回显）维护隔离库测试账号/菜单外，**严禁直连任何数据库（严禁触碰 `3307` 源库、`13306` 及任何非回环地址）**。
- 测试账号仅存放于 `.env.local` 或会话环境变量（git 忽略）；**严禁向终端、日志、代码、文档、留言板（Swarm Board）、提交信息、截图与快照输出任何账号、密码、盐值、Token 或连接串明文**。
- 在 `14930` 隔离验收栈上执行写库 E2E 测试时，写入数据统一带 `[E2E-AUTO]` 前缀并在测试后尽量撤销/清理；单元测试一律使用离线 mock/fixture，`pnpm verify` 不得依赖后端。

### Git 底线

- 严禁未经 Owner 明确指令执行 `git push`，严禁 force push，严禁破坏性的 `reset --hard` / `clean -fd`。
- 保留现场：主工作区若存在与当前任务无关的未跟踪/脏文件（如日常文本记录），不清理、不覆盖、不提交。

## 7. 语言与其他约定

- 代码注释、提交信息、Swarm 汇报与文档统一使用**中文**（D5）；代码标识符、文件名、技术术语保留英文。
- 批量统计与扫描优先用只读脚本（Node/Python/PowerShell）完成并给出精确 `文件:行` 依据。
- 浏览器支持范围：Chrome / Edge 新版 + 360 极速模式（D7）；灰度子路径 `/next/`（D12）。
