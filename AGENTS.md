# AGENTS.md — oa-web 仓库 Agent 工作规则

本文件是 `D:\hf-project\oa\oa-web`（OA 网页前端重写仓库）中所有 Agent（含三角色单会话、外部编排 Agent 与原生 Swarm 成员）的权威工作规则。
需求、边界与技术选型的背景见 **`docs/MASTER-PLAN.md`（v2.1）** 与 **`docs/decisions.md`**；**当前收官阶段的任务路线图与工作流以本文、`docs/REFACTOR-PLAN.md` 及 `docs/roles/*.md` 为准**。

## 1. 项目定位与当前阶段

- OA 网页前端重写：Vue 3 + TypeScript + Vite + Element Plus + Pinia 新工程，完整承接在用业务功能，清理技术债，最终同域灰度切换。
- 仓库路径 `D:\hf-project\oa\oa-web`，默认分支 `main`。
- **只读参考（严禁任何修改）**：
  - 旧前端：`D:\hf-project\oa\frontend`（`master`）
  - 后端：`D:\hf-project\oa\backend`
  - 控制仓库：`D:\hf-project\oa-worktrees\control-main-20260807`
  - 本机隔离验收栈目录：`D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011`（仅允许按授权调用其启停脚本，严禁改配置或代码）
  - 生产环境与非隔离数据库：严禁连接、严禁使用任何生产数据或凭据。
- 本项目只做网页前端，不涉及小程序；不做合同管理子系统（台账标“暂缓”）；不迁移无路由引用的历史废弃文件。
- **当前阶段（上线前深度梳理、缺陷清剿与质量加固收官）**：
  - Stage 1～3（全部 77 张在用流程表单、流程引擎配置、证照管理、绩效 V2 考评、公共安全与渲染底座）已完成三方穿透加固并合入 `main`。
  - 当前聚焦完成 **Stage 4（绩效剩余 3 个 `wip/stage4-*` 分支独立严审合入）** 与 **Stage 5（19 个非流程常规管理模块深度梳理清零）**，详见 `docs/REFACTOR-PLAN.md`。

## 2. 三角色认领与协作机制

本仓库实行**三角色职责隔离**（操作细则见 `docs/roles/`）。任何 Agent 接到输入后，**按当前要干的活自动认领角色**，首条工具调用先读取对应角色卡，并在首条回复第一行输出认领回显：

`【当前角色：<主控（Controller）|执行（Worker）|审查（Reviewer）>｜已读：docs/roles/<controller|worker|reviewer>.md】`

| 角色 | 触发场景与核心职责 | 必读角色卡 | 角色禁区 |
|---|---|---|---|
| **主控（Controller）** | 全局进度把控、按 `docs/REFACTOR-PLAN.md` 编制细颗粒度任务卡 `docs/tasks/T-xxxx.md`、汇总阶段卡点与维护 `docs/legacy-issues.md` | `docs/roles/controller.md` | **严禁直接改 `src/`/`tests/` 业务代码；不兼任单卡代码放行审查** |
| **执行（Worker）** | 接收 `T-xxxx` 任务卡或 `[FAIL]` 返工单：建独立 worktree，**主 Agent 只做编排、不直接写业务代码**，调度**最多 3 个 Subagent** 完成分片编码、测试与卡内独立挑刺自审，全绿后输出 `[READY_FOR_REVIEW]`；获 `[PASS]` 与 Owner 指示后执行 squash 合入与清理 | `docs/roles/worker.md` | **严禁在主工作区 `main` 改代码；严禁主 Agent 越过 Subagent 直接糊大段代码；严禁自审放行或私自合并** |
| **审查（Reviewer）** | 接收 `[READY_FOR_REVIEW]` 汇报或待审分支（如 `wip/stage4-*` / `feat/T-xxxx-*`）：纯只读执行**三方源码穿透核对**与硬指标脚本实测，输出绑定 40 位 `HEAD` 哈希的 `[PASS]` 或 `[FAIL]` | `docs/roles/reviewer.md` | **纯只读：严禁修改任何文件，严禁执行任何 Git 写操作，严禁不查后端/旧前端源码走过场给 PASS** |

> **补充说明**：单会话内严禁跨角色兼任；若 Owner 在阶段卡点启动原生 Swarm 做并行只读审查或真机 E2E 巡检，Swarm 成员同样严格遵守上述 Author（独立工作区）与 Verifier（纯只读 `inherit`）隔离铁律。

### 并行不重叠铁律

- **公共层串行**：涉及 `src/core/`、`src/components/`、`src/flow/`、`src/styles/`、`src/layouts/` 或门禁配置（`eslint.config.mjs`、`vite.config.ts`、`package.json` 等）的修改，必须单独成卡、串行先行合入，严禁与业务模块卡并行混改。
- **业务卡与分片物理隔离**：并行任务卡以及同一任务卡内的多个编码 Subagent，必须按互不交叉的文件/目录集切分归属，严禁跨界触碰他人负责的文件。

## 3. 目录结构

```text
D:\hf-project\oa\oa-web\
  AGENTS.md                 # 本文件（全局权威规则）
  src/
    app/                    # 应用入口、路由总表、全局插件
    layouts/                # 响应式外壳布局（电脑 / 平板 / 手机 H5）
    styles/                 # 设计令牌（CSS 变量）、Element Plus 主题覆盖、全局样式
    api/                    # 按模块划分的接口函数与精确请求/响应 TS 类型
    core/                   # axios 封装、storage 兼容、权限指令/hook、水印、上传下载、Lodop、sanitizeHtml
    components/             # 通用业务组件（查询栏、标准表格、选人、选部门、字典下拉、附件上传）
    flow/                   # 流程公共框架（三页签外壳、操作栏、流程图查看、流程日志、退回、选办理人、关联流程）
    modules/                # 业务模块，按模块分目录（views、components、composables、types、routes）
    stores/                 # Pinia 状态管理
    types/                  # 全局公共类型
  tests/
    unit/                   # Vitest 单元测试
    e2e/                    # Playwright 端到端测试
  docs/
    REFACTOR-PLAN.md        # 当前上线前深度梳理收官总体规划与 T-0062~T-0070 拆卡路线图
    MASTER-PLAN.md          # 重写项目总纲（v2.1）
    decisions.md            # Owner 决策记录
    migration-ledger.md     # 页面迁移台账
    legacy-issues.md        # 旧系统与后端固有问题登记表（LI-001 起顺序编号）
    roles/                  # 当前生效三角色操作规程（controller.md / worker.md / reviewer.md）
    tasks/                  # 标准任务卡（T-xxxx.md）
    checklists/             # 模块核对与回归验证记录
```

## 4. 编码硬性规范与五大加固必查铁律

### 基础编码规范

- **严禁页面直调 axios**：所有接口必须在 `src/api/` 定义函数与精确 TS 类型。
- **逻辑与视图分离**：业务计算、联动、复杂校验抽入 `composables/` 或纯函数，便于单测；单文件不超过 400 有效行（按自然职责拆分，禁止机械碎拆）。
- **严禁硬编码样式与外部地址**：颜色、字号、间距一律使用 `src/styles/tokens.scss` 已定义的设计令牌（严禁引用未定义的 CSS 变量）；外部地址一律走环境变量。
- **权限统一**：统一使用 `usePermission()` 与 `v-permission`，权限码与旧系统严格一致。
- **接口契约零擅改**：调用路径、HTTP 方法、请求参数（`GET` query vs `POST` JSON/form）、字段名、序列化格式与旧前端及后端契约严格一致（即使旧参数看似冗余也原样保留）。

### 上线前加固五大必查铁律（所有任务卡与审查零容忍项）

1. **伪类型与暴力强转清零（严禁瞎编假接口）**：
   - 任务涉及范围内，`Record<string, unknown>`、`[key: string]: unknown`、`as unknown as`、`as never`、`any` 必须**清零**（合法的 `catch (err: unknown)` 与底层类型守卫函数入参 `raw: unknown` 除外）。
   - 收紧类型时，**必须亲自只读查阅 `D:\hf-project\oa\backend` 对应 Java `Controller/Service/Entity/DTO/Mapper.xml` 与 `D:\hf-project\oa\frontend` 旧页面源码**，按真实字段与可空性定义 `interface` / `type`；严禁不查源码凭猜测编造字段名糊弄编译器！
2. **内联弹窗挂载清零**：
   - 任务涉及范围内，`:append-to-body="false"` 与 `appendToBody: false` 必须**清零**（防止 SPA 切路由卸载时触发 Element Plus `parentNode` 空指针锁死 `<router-view />`），并将对应单元测试同步更新为面向 `document.body` / 组件实例断言。
3. **未净化动态 `v-html` 清零**：
   - 凡需只读展示富文本 HTML 之处，必须接入 `@/core/utils/sanitizeHtml`（`sanitizeHtml(...)`）净化后再渲染，严禁裸绑后端返回字符串到 `v-html`。
4. **后端 `Jackson2Object` 全局 `null -> ""` 隐形陷阱防御**：
   - 后端全局配置将 JSON 响应中的 `null` 序列化为空字符串 `""`！在数值计算、分页/主键判空、枚举/字典下拉回填时，严禁裸写 `Number(val)`（会把 `""` 变成 `0`！）或仅用 `val ?? fallback`（`""` 不会触发 `??`！），必须显式做 `val !== '' && val != null` 非空守卫。
5. **弹窗重开与路由切换全字段重置**：
   - 新增/编辑弹窗重开或 `route.query` 切换时，严禁只用 `Object.assign(form, partialDefaults)` 局部覆盖导致残留上一条记录的主键 ID、子表明细或附件列表；必须通过 `createInitialForm()` 全量重置全部状态字段。

### 机器门禁（D18，常驻约束）

所有代码修改完成后必须跑通 `pnpm verify`（含 `typecheck`、`lint`、`format:check`、`check:colors`、`test:unit`、`build`）：

| 规范 | 机器检查 |
|---|---|
| 严禁页面直调 axios | ESLint `no-restricted-imports`：`axios` 仅允许在 `src/core/http/` 内导入；`@/core/http` 仅允许在 `src/api/`、`src/core/` 内导入 |
| 严禁 FlowFieldGrid 裸 v-model | ESLint `vue/no-restricted-syntax`：`FlowFieldGrid` 严禁无参 `v-model="form"`，须用 `:model-value="form"` 配合原地写回 |
| 单文件不超过 400 行 | ESLint `max-lines`（400，跳过空行与注释；自动生成的 `src/types/api/oa-api.ts` 除外） |
| 严禁硬编码色值与未定义令牌 | `pnpm check:colors`：`src/styles/tokens.scss` 之外出现十六进制/`rgb()`/`hsl()` 色值或未定义 `--xxx` 变量即失败 |
| 格式统一 | `pnpm format:check`（Prettier） |

- 严禁通过 `eslint-disable`、`@ts-ignore`、`@ts-expect-error`、修改规则配置或扩大排除清单绕过检查。

### 流程表单公共框架约束（`src/flow/`）

77 个非暂缓流程表单统一由 `src/flow/` 框架驱动，严禁退回“编辑/只读两套模板”：封装“表单 / 流程图 / 流程日志”三页签与桌面/H5 自适应布局，基于 `useFlowState` 六状态量（`isH`、`isFormEdit`、`isOprate`、`isCancel`、`isRecall`、`isAdmin`）单份定义驱动多态及统一审批动作栏。

## 5. 三方源码核对与旧系统缺陷处置原则

- **三方交叉核对标准**：梳理任一页面时，必须逐项核对 `oa-web` ↔ 旧前端 ↔ 后端源码的：① 字段双向绑定（确保真实写入提交载荷而非静默丢弃）、② 必填与格式校验、③ 默认值与初始化/重置顺序、④ `watch` 联动派生与清空逻辑（严防旧快照反向覆盖）、⑤ 明细子表增删与金额/时长精度计算、⑥ 详情回填与只读态、⑦ 权限码、打印与导入导出。
- **缺陷处置口径（D17 / D17.1）**：
  - **直接修复**：新前端迁移引入的 Bug（如参数传错、事件失配、空串转 `0`、状态残留），以及旧前端中消除 `undefined` 错显、防空指针崩溃、收敛 XSS 面、清理定时器泄漏等**不改变业务规则**的纯前端修复，直接修好并补单测。
  - **上报裁定**：若旧前端存在**改变业务规则、查询口径或后端接口协议**的疑似 Bug，严禁悄悄篡改，须保持兼容并在汇报中附 `文件:行` 证据上报主控/Owner 登记入 `docs/legacy-issues.md`。
  - **后端缺陷**：本项目内严禁修改后端代码，发现后端问题做好前端异常捕获/空态降级并单独汇总上报。

## 6. 安全底线（零妥协）

### 只读底线

- 严禁修改 `D:\hf-project\oa\frontend`、`D:\hf-project\oa\backend`、`D:\hf-project\oa-worktrees\control-main-20260807`、`D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011` 的任何受管代码和配置（包括生成临时文件、git 写操作、依赖安装、mvn 构建）。

### 本机联调与隔离验收栈底线（D19 / D25 / D25.1 / D25.2）

- 仅在阶段验收或任务卡明确授权时，允许调用本机隔离验收栈 `D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011\runtime\stack-control.ps1 -Action status|start|stop`（监听 `http://127.0.0.1:14930`，context-path `/oa`）。
- **严禁直接运行 `D:\hf-project\oa\backend\target\oa-app-1.0.0.jar`（内置 `pro` 配置）**；**严禁以 `pro` / `qjPro` 或默认 profile 启动任何进程**。
- 除经明确授权按 `D25.1` / `D25.2` 规程操作 `127.0.0.1:13307` 专属隔离库外，**严禁直连任何数据库（严禁触碰 `3307` 源库、`13306` 及任何非回环地址）**。
- **严禁向终端、日志、代码、文档、提交信息、截图与快照输出任何账号、密码、盐值、Token 或连接串明文**。
- 写库 E2E 测试数据统一带 `[E2E-AUTO]` 前缀并在测试后清理；单元测试一律使用离线 mock/fixture，`pnpm verify` 不得依赖后端。

### Git 底线

- 严禁未经 Owner 明确指令执行 `git push`，严禁 force push，严禁破坏性的 `reset --hard` / `clean -fd`。
- 保留现场：主工作区若存在与当前任务无关的未跟踪个人文件（如 `daily-report-*.txt`），不清理、不覆盖、不提交；检查主工作区干净度时以受管跟踪文件（`git status --short --untracked-files=no`）为准。

## 7. 语言与其他约定

- 代码注释、提交信息、审查汇报与文档统一使用**中文**（D5）；代码标识符、文件名、技术术语保留英文。
- 批量统计与扫描优先用只读脚本（Node/Python/PowerShell）完成并给出精确 `文件:行` 依据。
- 浏览器支持范围：Chrome / Edge 新版 + 360 极速模式（D7）；灰度子路径 `/next/`（D12）。
