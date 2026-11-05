# OA 网页前端重写：总体规划指导书（权威总纲）

版本：v2.1（2026-10-29，纳入阶段 0 实测事实修正与 Owner 定型结论）。决策人：Owner。执行环境：Antigravity。

本文是 OA 网页前端重写的**唯一权威总纲**。重写工程在独立仓库 `D:\hf-project\oa\oa-web` 中推进，与当前 OA 的日常维护（控制仓库、`oa-front`、`oa-backend`）完全隔离。后续所有参与重写的 Agent，均在 `oa-web` 工作区中按本文推进。

---

## 1. 核心决策记录

| 日期 | 决策 |
|---|---|
| 2026-10-13 | **视觉基准**：采用已确认的静态样板，专业、简洁、美观、中文清晰；首页素材为公路图 |
| 2026-10-28 | **技术路线**：放弃在旧代码上改样式，改为新开仓库重写（Vue 3 + TypeScript + Vite + Element Plus + Pinia） |
| 2026-10-28 | **交付方式**：新仓独立开发，全部功能写完并通过验收后，再同域灰度发布；开发期间新旧前端互不依赖、不互相跳转、不修改旧前端 |
| 2026-10-28 | **与现有维护完全隔离**：重写工作在独立目录 `D:\hf-project\oa\oa-web` 进行，自带 `AGENTS.md` 轻量规则；不修改控制仓库（`WORKFLOW-STATUS.md`、`AGENTS.md`）的任何规则，不影响现有 OA 维护 |
| 2026-10-28 | **对齐策略（不做重度前期清点）**：不在开工前耗费精力做细枝末节的静态清点；改为**“按模块即时对齐当前旧代码 + 主体写完后集中 diff 对齐增量更新”** |
| 2026-10-28 | **暂缓范围**：合同管理子系统（`localhost:5173` 相关对接与页面）正在改造中，本项目暂不处理，在台账中标“暂缓” |

本项目只做网页前端重写，不涉及小程序，不做工时估算和日历排期。

---

## 2. 目标与边界

### 2.1 目标

1. **完整承接在用业务功能**：页面、字段、校验、计算、权限、流程操作、打印、导出与旧前端一致。
2. **统一视觉与多端体验**：电脑端完整适配，平板轻量适配，手机 H5 优先支持流程表单的填写、查看和审批。
3. **清理技术债**：建立类型安全、统一组件、统一请求层、统一流程表单框架和自动化测试的清晰工程结构。
4. **平滑灰度切换**：全部完成后按用户范围灰度上线，旧前端保留为回退入口，稳定后下线。

### 2.2 本次不做

- **不改控制仓库、旧前端、后端和数据库**：控制仓库与旧前端、后端均为只读参考；重写中确实发现后端接口缺陷时单独登记，由 Owner 决定是否另开维护任务。
- **不擅自改变业务规则**：旧代码中发现的疑似 bug 统一记入 `docs/legacy-issues.md`，由 Owner 决定修还是保持原样，不在迁移中悄悄改动。
- **不做重度前期静态清点**：历史 `inventory/` 下的大体量 JSONL 清点产物不带入新仓库，以开发时直接读取旧前端最新源码为准。
- **不处理合同管理子系统对接**：`contractManage/`、`ContractApproval` 的外部嵌入查看、侧栏退出时的子系统联动均标“暂缓”。
- **不重做管理类页面的手机适配**（后续再议）。
- **不迁移无路由引用的历史废弃文件**（如 `Dashboard` 演示页、`Index20200331`、`test` 目录等）。

---

## 3. 旧系统关键事实（只读基线）

执行 Agent 在迁移具体模块时，以当时 `D:\hf-project\oa\frontend`（`master`）的实时源码为准；以下为全局架构事实：

- **参考仓库路径（只读）**：
  - 旧前端：`D:\hf-project\oa\frontend`（`funzza/oa-front`，主分支 `master`）
  - 后端：`D:\hf-project\oa\backend`（Spring Boot，接口前缀 `/oa`，已引入 `springfox-swagger2`）
  - 视觉基准与静态样板：`D:\hf-project\oa-worktrees\control-main-20260807\docs\development\ui-upgrade\OA-UI-VISUAL-BASELINE-20261013.md` 及同目录 `prototypes/controller-prototype/`（建仓时拷入新仓 `docs/visual-baseline/`）
- **旧技术栈与规模**：Vue 2（`index.html` 注入 2.5.3，依赖声明 2.6.14）、vue-router 3（hash 模式）、Vuex 3、webpack 3、axios 0.17；BootstrapVue 1.0.2 与 Element UI 2.15 混用；`vue-datepicker-local`（实测 118 个文件使用，其中 10 个未注册组件，见 `LI-024`；新前端统一用 `el-date-picker` 替代）。共 36 个 `.js` 路由文件（另 1 个 `AGENTS.md`）、329 条路由（293 条挂组件、31 条重定向、5 条占位）、`src/views/` 下 423 个 `.vue` 文件（全 `src/` 共 460 个）、33 个业务目录。
- **流程表单与流程图**：
  - `views/flow/form/` 下实测 83 个硬编码流程表单（其中合同子系统暂缓 6 个，非暂缓迁移范围 77 个；18 个超 1000 行），旧代码每个表单写编辑/只读两套模板（`isFormEdit`），含“表单 / 流程图 / 流程日志”三个页签；`query.isH=1` 表示已归档只读。
  - 审批公共件在 `views/flow/base/`：`WfInstShow` / `WfModShow`（流程图查看）、`FlowLog`（日志）、`BackDirect`（退回）、`SelDealMan`（选办理人）、`RelaProc`（关联流程）。
  - 流程图底层为 `static/js/workflow/go.js`（GoJS 商业库）+ `flow-instshow.js`（审批页自绘 SVG 只读查看）+ `flow-desinger.js`（仅用于 `views/flow/manage/mod/Index.vue` 流程模板管理页的流程设计器）。新前端只读图与设计器统一使用 `@logicflow/core@2.2.5`（Apache-2.0）。
  - 组件化拆分较好的参考范本：`views/flow/form/fin_reimbursement/ReimburseApply.vue`（报销，2103 行，15 个子组件）。
- **绩效动态表单**：绩效 V1/V2 旧代码共用 `lib/vform/VFormDesigner.umd.js`（3.05MB 定制包，无法打包进 Vite，且 `vform3-builds` 在 Vue 3 下不可用），表单结构 JSON 存于 `/performance/formBuilder/*`。新前端采用自研轻量 `formJson` 渲染层（`src/flow/dynamic-form/`）+ 绩效轻量结构化设计器；绩效 V2 在旧前端已有较完整的单测，迁移时作行为对照。
- **登录、存储与权限**：
  - 登录 `POST /sm/login`（返回 `token`、`jwtToken`、`isTemporary`、`days`）；会话校验 `GET /sm/checkLogin`；退出 `POST /sm/logout`；当前用户 `GET /sm/user/getCurrUser`。
  - **请求头（关键）**：`token: <token>`（后端 `OAuth2Filter.getRequestToken` **只读取 `token` 请求头或查询参数**；旧 `axios.js` 的 `Authorization: token <token>` 为无效代码，实际由 `httpAdapter.js` 注入 `headers.token` 生效，见 `LI-001`）。
  - 响应约定：`code == 0` 成功；`code == 1` 登录失效；`code == 2` 无权限（保留 `/auth/noauth`）；其他为业务错误。
  - 本地存储：`localStorage`，键名前缀 `_SW_` + 构建环境名大写 + `_`（生产为 `_SW_PRODUCTION_`），值格式为 `{value, expires, time}`（`src/common/js/utils/storage.js`），存有 `token`、`isLogend`、`userInfo`、`authMenuList`、`authMenus`（含按钮权限 `permissions`）；新前端登出只清本前缀，不调用 `localStorage.clear()`（`LI-009`）。
  - 菜单与路由权限：`GET /sm/menu/nav` 返回角色菜单，`menuUrl` 即 hash 路由（如 `#/flow/holiday`）。旧代码 `ignoreAuthPage`（46 条）为子串包含匹配且路由拦截被注释（`LI-042`）；新前端实施“菜单树 + 46 条白名单按 `/` 分段前缀匹配”软拦截。
- **硬编码回调路由（需保持路由路径兼容）**：
  - 电子签章回调：后端 `EsignServiceImpl.java` 硬编码跳回 `/#/index/mfindex`（新前端首页/门户固定承接该路由）。
  - 免登录文件预览：`/#/notLoginOnlineFilePreview/Index`（保持大小写不敏感匹配，仅提供授权下载，与旧现状一致）。
- **打印与专项能力**：
  - 打印：阶段 0 实测确认旧仓 `PrintCore.js` 与 `LodopFuncs.js` 均为 0 引用死代码（`LI-032`），61 个表单实际均走 `winprint.doWinPrint` → 浏览器 `window.print()` + `@media print`。新前端在 `src/flow/` 框架动作栏统一封装 `window.print()` + `@media print` 为主通道，保留轻量 C-Lodop 探测封装（`printWithFallback`）做可选双轨，不迁移 `PrintCore.js` 死代码。
  - 其他：全站水印（重写为单例幂等，仅已登录区域挂载）、全局 Loading（150ms 防抖计数整页遮罩）、消息轮询（`App.vue` 6 秒 `/msg/getNewestMsg` composable 化，不迁死代码 `Job.js`）、quill 富文本（5 个编辑页 + 只读展示，新前端换 `wangEditor 5` + Quill 适配层）、`ag-grid`（仅 1 页，新前端用 `el-table` 替代，不装 `ag-grid`）、Excel 导入导出（全走后端接口，旧仓 `xlsx` 0 引用，新前端**不引入** SheetJS）。

---

## 4. 技术栈与选型

| 层级 | 选型 | 说明 |
|---|---|---|
| 框架 | Vue 3（`<script setup>`） | Composition API，业务逻辑抽离为 composables |
| 语言 | TypeScript（`strict: true`） | 接口请求/响应、表单模型、权限码全量类型化 |
| 构建与包管理 | Vite + pnpm | Node 版本写入 `.nvmrc` 与 `package.json#engines`，锁定依赖版本 |
| 路由与状态 | Vue Router 4（hash 模式）+ Pinia | 保持 `#/xxx` 路径与后端 `menuUrl` 及回调地址完全兼容 |
| 组件库 | Element Plus | 统一替代 BootstrapVue、Element UI 2 和 `vue-datepicker-local` |
| 样式体系 | SCSS + CSS 变量（设计令牌） | 集中定义颜色、字号、圆角、阴影、间距，覆盖 Element Plus 主题变量 |
| 网络请求 | axios 1.x 统一封装 | 统一发送 `token` 请求头（非 `Authorization`）、`code` 0/1/2 拦截、三开关（`showError`/`skipInterceptor`/`preserveResultError`）、上传下载与双编码文件名解析；接口类型以读源码+手工补齐为主、`pnpm api:gen` 快照为辅 |
| 图表与 Excel | ECharts 5（Excel 仅走后端接口） | 移除 chart.js 与 jQuery；**不引入** SheetJS（`xlsx`）与 `ag-grid` |
| 富文本 | wangEditor 5 + Quill HTML 双向适配层 | `@wangeditor/editor@5.1.23` + `@wangeditor/editor-for-vue@5.1.12`；只读页纯 HTML + Quill 兼容 CSS |
| 流程图 | `@logicflow/core@2.2.5`（Apache-2.0） | 只读实例图/模板图与阶段 3 流程模板设计器统一同栈，移除商业库 GoJS；实例图接受 5 项非语义视觉微差，设计器能力与旧版等价 |
| 动态表单 | 自研轻量 `formJson` 渲染层 + 结构化设计器 | 下沉 `src/flow/dynamic-form/`，API 同构兼容旧 VForm `formJson`；绩效模板管理采用自研轻量结构化设计器（不使用 VForm3） |
| 打印 | `src/flow/` 框架统一 `window.print()` + C-Lodop 可选兜底 | 主通道为浏览器 `@media print` 令牌化打印，保留轻量 C-Lodop `printWithFallback` 探测；不迁移 `PrintCore.js` 死代码，H5 默认隐藏打印入口 |
| 质量与测试 | ESLint + Prettier + `vue-tsc` + Vitest + Playwright | 单条命令 `pnpm verify` 跑完类型、lint、单测、构建 |
| 浏览器范围 | Chrome / Edge 新版 + 360 极速模式 | 不支持 IE 及双核浏览器兼容模式 |

---

## 5. 开发、对齐与灰度方案

### 5.1 独立开发

- 新前端在 `D:\hf-project\oa\oa-web` 独立开发，本地通过 Vite 代理访问本地后端 `/oa` 接口。
- 从阶段 1 起即为完整应用：包含登录、外壳布局、动态菜单、首页。尚未迁移的路由统一落到“建设中”占位页，不跳转旧前端。
- 阶段 2 试点完成后，可在测试环境部署一次预览版，供 Owner 和少数用户提前体验。

### 5.2 即时对齐 + 收口集中对齐（应对旧代码持续更新）

重写期间旧前端 `master` 仍会有日常维护提交，采用两步法保证不漏：

1. **迁移时即时对齐**：不在项目初期预先写死所有页面的细节清单。执行 Agent 开始迁移某个模块时，直接读取当时 `D:\hf-project\oa\frontend` 的最新代码，整理该模块各页面的核对表并完成开发，在 `docs/migration-ledger.md` 中记录**当时依据的旧前端 commit**。
2. **收口时集中 diff 对齐（阶段 4）**：全部模块写完后，按台账记录的各模块起始 commit，统一执行 `git log` / `git diff <起始commit>..master`，筛出重写期间旧前端发生过改动的页面，逐一补齐到新前端，清零后再进入灰度。

### 5.3 登录兼容与同域灰度发布

1. **同域登录兼容**：新前端沿用旧前端 `localStorage` 的 `_SW_<ENV>_` 键名前缀和 `{value, expires, time}` 格式。同域部署下，新旧前端可共享登录态（验证若有阻碍则退回各自独立登录，不影响灰度）。
2. **小范围试用**：全部功能验收后，新前端部署到生产同域子路径 `https://oa.jxhflq.com:4890/next/`，旧前端默认入口不变；先由 5～10 名不同部门用户试用。
3. **切换默认入口**：常用流程稳定后，将默认入口切到新前端，旧前端保留在备用路径，至少保留一个完整的月度业务周期（覆盖报销、绩效等月度流程），随时可回退。
4. **旧版下线**：观察期结束且无回退需求后，由 Owner 确认下线旧前端。

---

## 6. 工程结构与核心框架规范

### 6.1 目录结构

```text
D:\hf-project\oa\oa-web\
  AGENTS.md                 # 本仓库 Agent 工作规则（见第 9 节）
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
    MASTER-PLAN.md          # 本文（权威总纲）
    decisions.md            # Owner 决策记录
    migration-ledger.md     # 页面迁移台账（含基准 commit 与状态）
    legacy-issues.md        # 旧代码疑似 bug 与问题登记表
    visual-baseline/        # 视觉基准文档与静态样板副本
    tasks/                  # 任务卡（<任务号>.md）
    checklists/             # 按模块/页面整理的迁移核对表
```

### 6.2 编码硬性规范

- **严禁页面直调 axios**：所有接口必须在 `src/api/` 定义函数与 TS 类型。
- **逻辑与视图分离**：业务计算、联动、复杂校验抽入 `composables/` 或纯函数，便于单测；单文件原则上不超过 400 行。
- **严禁硬编码样式与外部地址**：颜色、字号、间距一律使用设计令牌；外部地址一律走环境变量。
- **权限统一**：统一使用 `usePermission()` 与 `v-permission`，权限码与旧系统一致。

### 6.3 流程表单公共框架（阶段 2 重中之重）

77 个非暂缓流程表单（全仓 83 个减去合同暂缓 6 个）严禁再写“编辑/只读两套模板”，统一由 `src/flow/` 框架驱动：

- **统一外壳**：封装“表单 / 流程图 / 流程日志”三页签，内置桌面端与手机 H5 两种自适应布局。
- **单份定义驱动多态**：通过同一份字段配置 + 定制插槽，根据状态（`useFlowState` 六状态量：新建/发起节点编辑 `isFormEdit`、审批办理 `isOprate`、撤销 `isCancel`、撤回 `isRecall`、`isH=1` 归档只读等）自动切换控件的编辑/只读展现。
- **统一审批动作栏**：内置保存、提交、撤销、退回（`BackDirect`）、选办理人（`SelDealMan`）、关联流程（`RelaProc`）、打印、意见填写及其按钮显隐逻辑。

---

## 7. 分阶段推进路线图

不排日历工期，严格按阶段完成标准推进，前一阶段经 Owner 确认后进入下一阶段：

| 阶段 | 核心任务 | 完成标准（验收门禁） |
|---|---|---|
| **阶段 0：建仓与技术定型** | 1. 创建 `D:\hf-project\oa\oa-web` 本地仓库，迁入本文与视觉基准，写好 `AGENTS.md`<br>2. 从旧前端 `src/router/` 与 `ignoreAuthPage` 自动提取路由级页面清单，生成 `docs/migration-ledger.md` 初稿<br>3. 完成富文本、流程图、动态表单（VForm3）、C-Lodop 打印、Swagger 类型生成的最小验证并定型 | 1. `oa-web` 仓库结构就绪，与控制仓隔离<br>2. 迁移台账初稿生成（标注模块、路由、旧文件、暂缓项）<br>3. 技术选型尾项结论写入 `docs/decisions.md`，Owner 确认 |
| **阶段 1：工程基座与外壳** | 1. 搭建 Vite + Vue 3 + TS + Pinia + Element Plus + ESLint/Prettier + Vitest + Playwright + GitHub Actions CI<br>2. 实现设计令牌、主题覆盖、axios 封装、`storage` 兼容层、权限控制、水印、全局 Loading、定时任务<br>3. 实现登录页、响应式外壳（侧栏动态菜单、顶部栏）、首页（公路图视觉基准）、未迁移路由“建设中”占位页<br>4. 准备本地 E2E 测试账号与可重复运行的登录/菜单测试 | 1. `pnpm verify`（类型、lint、单测、构建）全绿<br>2. 本地连后端可真实登录、渲染动态菜单、还原视觉基准，电脑/平板/手机宽度正常<br>3. 登录态与旧前端 `localStorage` 格式兼容<br>4. Playwright 基础用例通过，Owner 本地验收通过 |
| **阶段 2：公共框架与试点** | 1. 通用列表页组件（查询栏、表格、分页、导出）、通用详情与弹窗组件<br>2. 流程表单公共框架（三页签、审批动作栏、流程图查看、日志、选人、退回、H5 适配）<br>3. **三个试点**：① 请假流程 `HolidayApply` 全链路（含 H5）；② 1 个超 1000 行的复杂流程表单（参考或选用报销/高频大表单）；③ 1 个标准列表管理模块 | 1. 三个试点页面的迁移核对表逐项勾对通过<br>2. 同一测试账号下新旧页面并排操作结果一致<br>3. 试点 E2E 测试通过<br>4. Owner 本地验收框架设计通过（可选：部署测试环境预览版） |
| **阶段 3：业务模块批量迁移** | 按模块分批派发任务卡（每个模块开工时读取旧前端最新代码生成核对表）。**经 Owner 2026-11-05 拍板（`D24`），调整为「从高到低、从上到下」四层推进顺序**：<br>- **第一层（顶层入口）**：流程中心大厅（新建流程 + 我的请求/待办/已办/查询/监控）+ 顶栏个人中心（修改密码、个人信息、个人日程）<br>- **第二层（系统与流程配置）**：系统管理 `/system/*` + 流程引擎配置页 `/flow/*`、`/workflow/*`<br>- **第三层（各业务域顶层列表与台账）**：信息/资料、人事/考勤、财务台账、行政资产/证照/印章/物资、投标/项目管理、统计报表与绩效管理<br>- **第四层（流程内部具体表单）**：分批迁移剩余 75 个非暂缓 `/flow/*` 内部表单并统一收口细节 | 1. 每完成一个模块：核对表全过、`pnpm verify` 全绿、关键路径 E2E 通过，更新台账状态与基准 commit<br>2. 发现的旧代码疑似 bug 全部记入 `docs/legacy-issues.md`<br>3. 每完成一层/一批均经 Owner 人工介入验收；除明确“暂缓/废弃”外，台账全部页面达到“已验收” |
| **阶段 4：增量对齐与收口** | 1. 对照各模块台账记录的基准 commit 与旧前端最新 `master` 做 `git diff`，将重写期间旧前端的维护改动全部同步到新前端<br>2. 处理 Owner 已拍板的 `legacy-issues.md` 项<br>3. 全量回归测试、生产构建与子路径（`/next/`）部署演练 | 1. 旧前端增量变更追踪清零<br>2. 全量单测与 E2E 回归通过<br>3. Owner 确认具备灰度发布条件 |
| **阶段 5：灰度发布与切换** | 1. 部署至 `/next/`，5～10 名种子用户试用<br>2. 切换默认入口至新前端，旧前端保留回退至少 1 个月度周期<br>3. 观察期满后下线旧前端 | 每一步均由 Owner 明确授权后执行 |

---

## 8. 质量保障与防遗漏机制

1. **轻量迁移台账（`docs/migration-ledger.md`）**：阶段 0 自动生成路由表初稿；阶段 3 每做一个模块，记录当时读取的**旧前端 commit 哈希**、新页面路径、任务号、状态（未开始 / 开发中 / 待验收 / 已验收 / 暂缓 / 废弃）。
2. **即时页面核对表（`docs/checklists/<模块>.md`）**：每个模块写代码前，直接对照旧前端最新源码列出：字段、必填与校验规则、默认值、计算与联动、按钮与权限码、调用的接口与参数、打印/导出。开发完成后逐项打勾。
3. **接口契约零改动**：调用路径、请求参数、字段名与旧页面保持严格一致（即使旧参数看似冗余也原样保留）。
4. **旧系统问题清单（`docs/legacy-issues.md`）**：遇到旧代码疑似 bug（如参数传错、未注册组件、死代码），只登记不擅改，交 Owner 裁定。
5. **收口增量 diff（阶段 4）**：用 `git diff <台账commit>..master` 兜底重写期间的旧代码更新，确保上线时不落后于旧版。

---

## 9. 开发控制方式（写入新仓 `AGENTS.md`）

本项目完全独立于控制仓库的 OA Native Core 流程，采用**“任务卡定范围 + PR 审查看质量 + CI 机器把关 + 阶段验收控方向”**的轻量机制：

### 9.1 角色分工

- **Owner**：确认阶段成果与待决事项；派发或授权启动任务；授权 GitHub 建仓、分支保护与一切生产部署操作。
- **主控会话（Controller）**：在 `D:\hf-project\oa\oa-web`（`main` 分支）打开；负责维护 `docs/` 台账与规划、编写任务卡（`docs/tasks/<任务号>.md`）、审查执行会话提交的 PR、出具阶段小结。**主控会话不写业务代码**。
- **执行会话（Worker）**：按任务卡启动，每个任务使用独立分支 `feat/<任务号>-<简述>` 和独立 worktree `D:\hf-project\oa-worktrees\oa-web-<任务号>`；负责按任务卡拉取核对表、编码、自测、提 PR，并在主控审查通过后执行 squash 合并与分支/worktree 清理。

### 9.2 单个任务流转

1. **领任务**：主控写好任务卡（含任务号、目标、涉及路由/页面、不做的事、完成标准、验证命令），经 Owner 确认后交给执行会话。
2. **独立开发**：执行会话从最新 `main` 创建分支和 worktree，读取 `D:\hf-project\oa\frontend` 当前代码整理核对表、完成开发并跑通 `pnpm verify`。
3. **提 PR**：PR 描述包含：任务号、改动说明、核对表完成情况、验证结果、“未验证”说明、台账更新（含旧前端 commit）。
4. **审查与合并**：CI 通过且主控在 PR 评论给出 `审查通过` 后，执行会话 squash 合并到 `main`，删除任务分支和任务 worktree。若主控给出 `退回`，按具体缺陷修改后重提。

### 9.3 并行与安全底线

- **并行不重叠**：公共层（`src/core/`、`src/components/`、`src/flow/`、`src/styles/`）的修改单独成卡、先行合并；并行开发的业务任务只改各自的 `src/modules/<模块>/`。
- **只读底线**：严禁修改 `D:\hf-project\oa\frontend`、`D:\hf-project\oa\backend`、`D:\hf-project\oa-worktrees\control-main-20260807` 的任何受管代码和配置，严禁修改数据库结构或使用生产数据。
- **Git 底线**：严禁直接 push `main`，严禁 force push，严禁使用破坏性的 `reset --hard` / `clean -fd`。

---

## 10. 决策总表（已达成共识）

| 编号 | 事项 | 决策结论 | 状态 |
|---|---|---|---|
| D1 | 开发控制与隔离方式 | 在 `D:\hf-project\oa\oa-web` 独立建仓并配置专属 `AGENTS.md`，采用第 9 节轻量流程；**不修改控制仓库任何规则文件** | 已定 |
| D2 | 新仓库名称与路径 | GitHub：`funzza/oa-web`（待阶段 1 建远端）；本地：`D:\hf-project\oa\oa-web` | 已定 |
| D3 | 旧前端维护与对齐策略 | 旧前端不冻结、不做重度前期清点；开发时即时对齐最新源码，阶段 4 用 `git diff` 集中补齐增量改动 | 已定 |
| D4 | 测试环境预览版 | 阶段 2 试点验收后部署一次测试预览版 | 已定 |
| D5 | 语言规范 | 代码注释、提交信息、PR 与文档统一使用中文 | 已定 |
| D6 | 富文本/流程图/动态表单/打印/接口类型 | 富文本 `wangEditor 5` + Quill 适配层；流程图只读与设计器统一 `@logicflow/core@2.2.5`；动态表单自研轻量渲染层 + 绩效结构化设计器；打印由 `src/flow/` 统一 `window.print()` + C-Lodop 可选兜底（不迁 `PrintCore.js`）；接口类型手工补齐为主 + Swagger 快照为辅（走 `token` 头，不装 `xlsx`/`ag-grid`） | 已定（2026-10-29） |
| D7 | 浏览器支持范围 | Chrome / Edge 新版 + 360 极速模式，放弃 IE 与兼容模式 | 已定 |
| D8 | 灰度期登录态 | 同域共享 `localStorage`（登出仅清 `_SW_<ENV>_` 本前缀；若验证有碍则退回各自登录） | 已定 |
| D9 | 合同管理子系统 | 本项目暂缓处理，台账标“暂缓” | 已定 |
| D10 | 废弃页面范围 | 无路由引用的 22 个孤立文件与 `/test` 演示页全部标“废弃”不迁移 | 已定（2026-10-29） |
| D11 | 阶段 2 试点范围 | ① 请假流程 `HolidayApply`（含 H5）+ ② 报销流程 `ReimburseApply`（2103 行）+ ③ 用户管理 `/system/user` | 已定（2026-10-29） |
| D12 | 灰度路径与回退期 | 部署路径 `/next/`；先 5～10 人试用再切默认入口；旧版保留至少 1 个完整月度业务周期 | 已定 |

---

## 11. 启动指令与日常双角色运转手册

### 11.1 第一步：阶段 0 启动指令（建仓、全面调查与技术定型，支持多 Subagent 并行）

执行这一步时，直接复制以下内容发给 Agent（明确授权它并行启动多个 Subagent 深入调查，汇总后提交）：

```text
请按照 OA 网页前端重写权威总纲，执行「阶段 0：建仓、全面调查与技术定型」任务。
本任务明确授权你启动多个并行 Subagent 分头调查，并结合脚本（Python/Node/PowerShell）提取全量数据，确保调查信息全面、准确、有源码依据。

1. 先完整阅读权威总纲：
   D:\hf-project\oa-worktrees\control-main-20260807\docs\development\frontend-rewrite\OA-WEB-REWRITE-MASTER-PLAN.md

2. 完善独立新仓库 D:\hf-project\oa\oa-web（若目录已存在则在其基础上补齐/覆盖，默认分支 main）：
   - 将最新权威总纲同步到 D:\hf-project\oa\oa-web\docs\MASTER-PLAN.md
   - 确保视觉基准 D:\hf-project\oa-worktrees\control-main-20260807\docs\development\ui-upgrade\OA-UI-VISUAL-BASELINE-20261013.md 及同目录下 prototypes/controller-prototype/ 已复制到 D:\hf-project\oa\oa-web\docs\visual-baseline\
   - 根据总纲第 6、9 节编写 D:\hf-project\oa\oa-web\AGENTS.md，并初始化 docs/decisions.md、docs/legacy-issues.md

3. 并行启动 Subagent 完成以下 4 个调查专题，并将结果写入 D:\hf-project\oa\oa-web\docs\：

   【专题 A：全量页面与路由迁移台账（写入 docs/migration-ledger.md）】
   - 只读扫描 D:\hf-project\oa\frontend（记录当前 master commit）的 src/router/（37 个路由文件）、src/Constant.js（ignoreAuthPage 白名单）、src/views/（全部 .vue 文件）及 D:\hf-project\oa\backend 中的菜单相关代码。
   - 生成完整的页面迁移台账：按业务模块分组，列出每个页面的路由路径、旧文件路径、代码行数、页面类型（流程表单/列表/详情/配置/报表/内嵌子组件）、使用的组件库（BootstrapVue/ElementUI/混用）、特殊依赖（Lodop打印/VForm/GoJS/Quill/ag-grid/xlsx/电子签章）、建议状态（待迁移 / 合同子系统暂缓 / 无路由孤立废弃）。
   - 对 64 个流程表单（特别是 18 个超 1000 行的复杂表单）做复杂度分级，推荐 1～2 个最具代表性的复杂流程表单作为阶段 2 试点候选。

   【专题 B：后端接口与类型生成方案调查（写入 docs/phase0-api-and-types.md）】
   - 只读检查 D:\hf-project\oa\backend 的 Controller 分布、Swagger（springfox-swagger2）配置与注解覆盖率、统一响应结构、鉴权拦截、文件上传下载与导出方式。
   - 对照旧前端 src/common/js/http/axios.js 及各模块的接口调用方式，给出新前端 src/api/ 的分层设计、请求封装规范，以及 TS 类型自动生成/补齐的具体落地方案。

   【专题 C：流程引擎、动态表单与流程图专项调查（写入 docs/phase0-flow-and-vform.md）】
   - 深入分析旧前端 views/flow/base/（WfInstShow、WfModShow、WfDraw、FlowLog、BackDirect、SelDealMan、RelaProc）和流程表单混入/公共逻辑，梳理新前端「流程表单公共框架（src/flow/）」需要承接的完整接口、状态机（新建/草稿/审批中/退回/归档 isH=1）与插槽设计。
   - 检查 static/js/workflow/（go.js、flow-display.js、flow-desinger.js）的数据结构（actInfos、moveInfos 等），给出审批页「只读流程图」和模板管理页「流程设计器」在 Vue 3 下的替代实现方案。
   - 检查旧前端绩效模块对 lib/vform 的使用方式及 formJson 结构特征，给出 Vue 3 下兼容渲染旧 formJson 的具体方案（VForm3 或自研渲染器评估）。

   【专题 D：打印、富文本、全局机制与旧代码问题初筛（写入 docs/phase0-print-and-globals.md 与 docs/legacy-issues.md）】
   - 分析 src/task/PrintCore.js、src/common/js/lodop/LodopFuncs.js 及典型表单中的打印调用方式，给出新前端封装 C-Lodop 与浏览器打印的具体方案。
   - 调查旧前端中 Quill 富文本（6 页）、ag-grid（1 页）、全站水印、定时任务（TASK_TIMER_SWITCH）、免登录预览、电子签章回调（/#/index/mfindex）的实现细节与新前端等价方案。
   - 将调查中发现的旧前端明显 bug、死代码、未注册组件、硬编码地址等汇总写入 docs/legacy-issues.md。

4. 汇总所有 Subagent 结论，在 D:\hf-project\oa\oa-web\docs\phase0-summary.md 写出阶段 0 总结与需要 Owner 拍板的决策建议清单。

硬性约束：
- 严禁修改 D:\hf-project\oa\frontend、D:\hf-project\oa\backend 和控制仓库 D:\hf-project\oa-worktrees\control-main-20260807 中的任何现有文件
- 不搬运控制仓库中前端重写的历史 inventory/ 大体量 JSONL 文件
- 完成后在 D:\hf-project\oa\oa-web 提交初始 git commit（本地提交，不推送远端），并汇报结果。
```

---

### 11.2 阶段 0 完成后：启动入口与双角色日常配合

阶段 0 跑完后，`D:\hf-project\oa\oa-web` 就已经建立并自带 `AGENTS.md`。**从这一刻起，彻底离开控制仓库，统一以 `D:\hf-project\oa\oa-web` 作为工作区启动入口**，分成两个角色运转：

| 维度 | 角色 A：主控（Controller 会话） | 角色 B：执行（Worker 会话） |
|---|---|---|
| **启动目录（Workspace）** | `D:\hf-project\oa\oa-web`（常驻 `main` 分支） | 从 `D:\hf-project\oa\oa-web` 启动，接卡后自建独立 worktree `D:\hf-project\oa-worktrees\oa-web-<任务号>` 并在其中编码 |
| **窗口生命周期** | 常驻窗口（整个阶段保持同一个会话即可） | 按任务卡开启（一张卡对应一个会话，合入清理后关闭或接下一张卡） |
| **核心职责** | 1. 按当前阶段拆解并编写任务卡 `docs/tasks/<任务号>.md`<br>2. 审查执行角色的分支/PR 代码、核对表和验证结果<br>3. 给出 `审查通过` 或 `退回` 意见，更新台账与阶段小结<br>4. **严禁自己写业务代码** | 1. 读取任务卡，建立独立分支与 worktree<br>2. 实时读取 `D:\hf-project\oa\frontend` 最新源码，生成核对表并完成编码<br>3. 跑通 `pnpm verify`（及必要的 E2E），提交分支/PR<br>4. 主控审查通过后，合并回 `main` 并清理分支和 worktree |

#### 给「主控角色」的启动口令（在 `D:\hf-project\oa\oa-web` 打开常驻会话）：

```text
你是 OA 网页前端重写项目的「主控（Controller）」。
请先阅读本仓库的 AGENTS.md、docs/MASTER-PLAN.md 和 docs/migration-ledger.md。
你的职责是：按阶段编写任务卡（docs/tasks/<任务号>.md）、审查执行会话提交的代码与核对表、维护台账与决策记录。你不直接编写业务代码。
请查看当前进度，给出下一张（或下一批可并行的）任务卡草案供我确认。
```

#### 给「执行角色」的派工口令（在 `D:\hf-project\oa\oa-web` 新开任务会话）：

```text
你是 OA 网页前端重写项目的「执行（Worker）」。
请先阅读本仓库的 AGENTS.md、docs/MASTER-PLAN.md，然后严格按照任务卡 docs/tasks/<任务号>.md 执行开发：
1. 从最新 main 创建分支 feat/<任务号>-<简述> 和独立 worktree D:\hf-project\oa-worktrees\oa-web-<任务号>，只在任务 worktree 中修改代码。
2. 对照 D:\hf-project\oa\frontend 当前最新源码生成或填写核对表（docs/checklists/），完成代码编写与测试。
3. 跑通验证命令后提交分支，向我汇报改动摘要、核对表结果、验证结果及当时参照的旧前端 commit，等待主控审查。
```
