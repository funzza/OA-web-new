# 总体架构与工程治理白皮书（第 1 册）

> **文档定位**：宏发路桥 OA 网页前端（`oa-web`）的长期权威架构与工程治理活文档，覆盖技术栈选型、目录分层拓扑、单向依赖约束、流程公共框架、全自动机器门禁体系、三角色隔离治理机制与 `D1`～`D26` 全量架构决策速查索引。  
> **适用读者**：后续接手迭代的前端/全栈工程师、架构评审人、运维与发布负责人。  
> **数据核验基准**：逐项核实自本仓 `package.json`、`eslint.config.mjs`、`scripts/check-hardening-gates.mjs`、`scripts/check-debt-anchors.mjs`、`src/flow/`、`src/core/`、`docs/decisions.md` 及 Phase 3 终极收官实测记录。

---

## 1. 项目定位、演进边界与仓库隔离红线

`oa-web` 是宏发路桥 OA 网页端从旧 Vue 2 工程向现代前端工程体系的完整重写项目，目标是在**不改动既有生产后端与旧前端**的前提下，全量承接在用业务功能、系统性清理历史技术债与安全隐患，并最终通过 `/next/` 同域灰度路径平滑切换默认入口（详见 `D12`）。

### 1.1 范围边界与明确不做清单

| 维度 | 纳入范围（已交付并验收） | 明确排除 / 暂缓范围 |
|---|---|---|
| **终端形态** | PC 桌面端 + 平板 + 手机 H5 响应式网页端；同时经 `src/core/platform/` 薄适配层预留未来独立桌面/移动 App 壳接入能力 | 不涉及微信小程序；**不引入 Electron / Tauri / Capacitor** 等重型跨端打包依赖 |
| **业务模块** | 全站 **36 个标准业务模块**（260 个独立业务视图 / 物理 270 个 `*View.vue` / 320 条运行时路由 / 77 张在用流程表单） | 合同管理子系统按 `D9` 标「暂缓」不迁；22 个无路由、无引用的历史孤立文件按 `D10` / `D16` 标「废弃」不迁 |
| **浏览器基线** | Chrome / Edge 新版 + 360 极速模式（按 `D7` 禁绝 `color-mix()` 与 `@container` 等低内核不兼容特性） | 正式放弃 IE 与双核兼容模式 |
| **前端依赖边界** | 轻量化现代栈（详见第 2 节） | 按 `D6.2`～`D6.6` 剔除 GoJS（商业闭源图库）、VForm3 废弃包、`xlsx`（Excel 导入导出全部走后端接口）与 `ag-grid`（统一由 Element Plus `el-table` / `OaTable` 承接） |

### 1.2 四大只读参考目录与环境安全红线

本仓库路径为 `D:\hf-project\oa\oa-web`（默认分支 `main`）。全生命周期内严守以下只读与安全底线：

1. **四大只读参考仓零修改**：旧前端（`D:\hf-project\oa\frontend`）、Java 后端（`D:\hf-project\oa\backend`）、控制仓库（`D:\hf-project\oa-worktrees\control-main-20260807`）与本机隔离验收栈目录（`D:\hf-project\oa-worktrees\v2-master-local-acceptance-20261011`）均严格只读，严禁修改其代码、配置或触发构建。
2. **生产零接触**：严禁直连生产环境或任何非隔离数据库，严禁运行内置 `pro` 配置的后端打包产物，严禁以 `pro` / `qjPro` profile 启动本地后端。
3. **离线单测与凭据零泄露**：`pnpm verify` 与全部 Vitest 单元测试 100% 离线运行（不依赖任何后端或数据库）；所有代码、文档、测试日志与截图中严禁出现账号口令、盐值、Token、连接串等敏感明文。

---

## 2. 技术栈与真实依赖版本清册

下表全部版本号逐项核对自 `package.json`（包管理器锁定 `pnpm@10.32.1`，`engines` 要求 `node >= 22`、`pnpm >= 10`）。

### 2.1 运行时核心依赖（`dependencies`）

| 依赖包 | 锁定版本 | 核心职责与选型依据 |
|---|---|---|
| `vue` | `3.5.44` | 前端响应式视图框架（Composition API + `<script setup lang="ts">`） |
| `vue-router` | `4.6.4` | 前端路由与菜单权限守卫（默认 Hash 模式，通过 `VITE_ROUTER_MODE` 支持 History 切换） |
| `pinia` | `2.3.1` | 轻量状态管理（`src/stores/auth.ts` 会话权限、`src/stores/setting.ts` 偏好与双主题） |
| `element-plus` | `2.14.7` | PC / 响应式基础 UI 组件库（配合 `unplugin-vue-components` 按需引入 + 命令式样式显式导入） |
| `@element-plus/icons-vue` | `2.3.2` | Element Plus 官方图标集 |
| `axios` | `1.21.0` | HTTP 底层客户端（仅限 `src/core/http/**` 导入；走 `token` 请求头而非 `Authorization`） |
| `@logicflow/core` | `2.2.5` | Apache-2.0 开源流程图引擎，替代旧商业图库 GoJS（支撑实例图、模板只读图与设计器，`D6.2`/`D6.3`） |
| `@wangeditor/editor` | `5.1.23` | 富文本编辑器核心（配合 `quillCompat.ts` 双向兼容旧 Quill `ql-*` HTML，`D6.1`） |
| `@wangeditor/editor-for-vue` | `5.1.12` | wangEditor 5 Vue 3 桥接组件（受控单通道驱动，严禁直绑 `v-model`） |
| `echarts` | `5.6.0` | 统计报表与绩效图表引擎（经 `OaChart.vue` 按需注册 `bar`/`line`/`pie` 与 Canvas/SVG 渲染器） |

### 2.2 工程构建、质量门禁与测试工具链（`devDependencies`）

| 工具分类 | 依赖包与版本 | 职责说明 |
|---|---|---|
| **语言与构建** | `typescript` `~5.7.3`（`package.json:67`）、`vite` `^6.1.0`、`vue-tsc` `^2.2.0`、`@vitejs/plugin-vue` `^5.2.1`、`sass-embedded` `^1.85.0`、`unplugin-vue-components` `^28.0.0` | 严格 TS 类型编译、Vite 极速开发与标准/灰度双构建、组件按需自动注册 |
| **代码规范与格式** | `eslint` `^9.20.1`、`@eslint/js` `^9.20.0`、`typescript-eslint` `^8.24.1`、`eslint-plugin-vue` `^9.32.0`、`@eslint-community/eslint-plugin-eslint-comments` `^4.4.1`、`eslint-config-prettier` `^10.0.1`、`prettier` `^3.5.1` | 扁平化 ESLint 9 门禁规则集、禁止注释绕过门禁、全仓统一格式化 |
| **自动化测试** | `vitest` `^3.0.5`、`@vue/test-utils` `^2.4.6`、`jsdom` `^26.0.0`、`@playwright/test` `^1.50.1` | 离线单元测试（421 文件 / 6,718 用例）与隔离栈端到端真机回归（27 份 spec / 378 用例） |
| **接口类型辅助** | `swagger2openapi` `7.0.8`、`openapi-typescript` `7.13.0` | 辅助脚本 `pnpm api:gen`（`scripts/gen-api-types.mjs`）生成只读参考类型 `src/types/api/oa-api.ts` |

### 2.3 安全覆盖锁定与零重型依赖原则

- **传递依赖安全锁定（`package.json:12-14`）**：工程未直接依赖 `uuid`，但在 `pnpm.overrides` 中显式锁定 `"uuid": ">=11.1.1"`，强制将底层传递依赖升级至安全版本，确保依赖安全审计零高危告警。
- **构建白名单（`package.json:15-18`）**：`pnpm.onlyBuiltDependencies` 仅放行 `esbuild` 与 `vue-demi`，收缩依赖安装阶段任意脚本执行面。
- **零重型冗余包**：全仓 **零 Electron / Tauri / Capacitor**（未来独立 App 由薄适配层 `src/core/platform/` 对接外部壳工程，详见第 5 册《独立桌面端 / 移动端 App 架构解耦与演进指南》）、**零 `xlsx` / SheetJS**、**零 `ag-grid`**、**零 GoJS**、**零 VForm3**。

---

## 3. 目录分层架构与单向依赖铁律

### 3.1 分层架构拓扑图

```mermaid
flowchart TD
  Main["src/main.ts (启动引导: 原生存储预热 / 样式顺序 / 主题冷启动)"]
  App["src/app/ (router.ts 路由总表 / guards.ts 全局守卫 / plugins.ts)"]
  Layouts["src/layouts/ (AppShell 响应式外壳 / AppTopbar / AppSidebar)"]
  Modules["src/modules/ (36 个业务模块 + performance-shared 共享层)"]
  Flow["src/flow/ (流程公共框架: FlowShell / FlowFieldGrid / useFlowState / diagram / dynamic-form)"]
  Components["src/components/ (通用业务组件库: OaTable / OaChart / OaSensitiveText / useSafeWangEditor)"]
  Stores["src/stores/ (Pinia 状态: auth.ts / setting.ts)"]
  Api["src/api/ (24 子目录 181 文件强类型接口防腐层)"]
  CorePlatform["src/core/platform/ (跨端薄适配层: runtime / storage / file / navigation / print / protectedMedia)"]
  CoreHttp["src/core/http/ (axios 唯一入口 / 拦截器 / 上传下载传输)"]
  CoreInfra["src/core/ (permission / watermark / feedback / polling / loading / lodop / crypto / utils)"]
  CoreStorage["src/core/storage/index.ts (纯叶子模块: _SW_ENV_ 本地存储信封)"]
  Base["src/types/ 与 src/styles/ (全局类型 / tokens.scss 唯一色值源)"]

  Main --> App
  Main --> Layouts
  Main --> Stores
  Main --> CorePlatform
  Main --> Base
  App --> Layouts
  App --> Modules
  App --> Stores
  App --> CoreInfra
  Layouts --> Components
  Layouts --> Stores
  Layouts --> CorePlatform
  Layouts --> CoreInfra
  Modules --> Flow
  Modules --> Components
  Modules --> Stores
  Modules --> Api
  Modules --> CorePlatform
  Modules --> CoreInfra
  Flow --> Components
  Flow --> Api
  Flow --> CorePlatform
  Flow --> CoreInfra
  Components --> Stores
  Components --> Api
  Components --> CorePlatform
  Components --> CoreInfra
  Stores --> Api
  Stores --> CoreStorage
  Stores --> CorePlatform
  Api --> CoreHttp
  Api --> CoreInfra
  CoreHttp --> CorePlatform
  CoreHttp --> CoreStorage
  CorePlatform --> CoreStorage
  Modules --> Base
  Flow --> Base
  Components --> Base
```

### 3.2 目录职责映射总览

| 目录 | 核心职责 | 关键边界说明 |
|---|---|---|
| `src/main.ts` | 应用冷启动引导 | 预热原生安全存储 → 注册文件名解析器 → 挂载插件 → 初始化 `useSettingStore()` 写 `html[data-theme]` → 注册路由与 HTTP 钩子 → 挂载应用 |
| `src/app/` | 路由总表、全局守卫与公共兜底视图 | 挂载 320 条运行时路由；实施客户端软鉴权（菜单树 `menuUrl` + 白名单精确校验）；承载免登文件预览与 404/兜底视图 |
| `src/layouts/` | 电脑 / 平板 / 手机 H5 响应式主外壳 | `AppShell.vue`、`AppTopbar.vue`（主题切换、消息、报错弹窗、头像受保护媒体加载）、`AppSidebar.vue`、`useNavTree.ts` |
| `src/modules/` | 业务模块层（36 个标准业务模块） | 26 个一级目录中展开 `flow/` 下 12 个业务子模块并剔除无路由的 `performance-shared/`：`26 - 1 - 1 + 12 = 36`（全景清单见第 2 册 `docs/handbook/02-business-modules-map.md`） |
| `src/flow/` | 流程公共框架与通用渲染层 | 承载 77 张流程表单共用的三页签外壳、六状态机、动作控制器、单份定义网格、LogicFlow 流程图画布与 `dynamic-form/` 轻量动态表单渲染层 |
| `src/components/` | 通用业务组件库 | 经 `src/components/index.ts` 具名导出品牌徽标/斜拉桥插画、查询栏、标准表格、弹窗、字典下拉、部门树/选部门、选人、附件上传、ECharts 图表、`quillCompat`、卡片选择组与双模式反馈弹窗；`rich-text/{useSafeWangEditor,editorToolbar,useProtectedRichHtmlHydrator}`、施工立项选择弹窗（`project/OaBuildProjectSelectDialog.vue`）与只读敏感脱敏组件（`sensitive/OaSensitiveText.vue`）按子路径直导 |
| `src/api/` | 强类型接口防腐层 | 按后端业务域拆分为 24 个子目录 + 根导出，全部请求显式声明精确泛型入参与响应 DTO，100% 登记入 `BD/SEC` 锚点体系 |
| `src/stores/` | 全局 Pinia 状态 | 仅保留 `auth.ts`（登录态、菜单树、权限码、登出清理）与 `setting.ts`（声音、弹窗、侧栏折叠、受控企业主题预设） |
| `src/core/` | 基础设施与跨端平台桥 | 涵盖 `http/`、`platform/`、`storage/`、`permission/`、`watermark/`、`feedback/`、`polling/`、`loading/`、`lodop/`、`crypto/`、`motion/`、`utils/` |
| `src/styles/` | 设计令牌与全局主题样式 | `tokens.scss`（全仓唯一色值声明源）、`element-theme.scss`、`wangeditor-theme.scss`、`print.scss`、`index.scss` |
| `src/types/` | 全局类型与只读生成参考 | `src/types/api/oa-api.ts` 由 `pnpm api:gen` 自动生成并受 SHA-256 指纹锁死，严禁手工修改 |

### 3.3 四条不可逾越的单向依赖铁律

1. **跨业务模块 `0` 乱 import**：
   - `src/modules/<A>/` 严禁直接导入 `src/modules/<B>/` 的内部组件、Composable 或类型。确需跨模块复用的纯函数或组件，遵循 Rule of Three 下沉至 `src/core/utils/`、`src/components/`、`src/flow/`，或在绩效域内经由无路由共享目录 `src/modules/performance-shared/index.ts` 统一出口。
   - **`src/api/**` 严禁反向导入 `src/modules/**`**（包含 `src/modules/performance-shared/**`）：凡同时被接口层与业务层消费的纯函数（如 `valueGuards.ts`、`idempotencyKey.ts`），物理实现必须落在 `src/core/utils/`，再由 `performance-shared` 重导出。
2. **页面与组件 `0` 直调 `axios` 与 `@/core/http`**：
   - `eslint.config.mjs:121-162` 经 `no-restricted-imports` 机器锁死：`axios` 仅允许在 `src/core/http/**` 内导入；`@/core/http` 仅允许在 `src/api/**` 与 `src/core/**` 内导入。所有业务页面与通用组件必须调用 `src/api/` 导出的具名强类型函数。
3. **`src/core/storage/index.ts` 纯叶子防 TDZ**：
   - `src/core/storage/index.ts:81-96` 明确声明为**零向上依赖纯叶子模块**：严禁导入 `src/core/platform/`，而是暴露 `setDefaultBackingResolver(resolver)` 由 `src/core/platform/storage.ts` 在初始化时向下注入动态后端解析器，且每次读写实时调用 `resolveActiveBacking()`，避免工厂闭包锁死导致原生安全存储镜像热切换失效。
   - 配套地，`src/core/platform/index.ts:1-60` 对 `activeAdapters` 采用**惰性单例初始化**（模块顶层不触发 `createWeb*Adapter()` 求值），彻底消除 ESM 循环引用在模块求值期的 TDZ（Temporal Dead Zone）崩溃风险。
4. **浏览器宿主全局 API 收口至 `src/core/platform/`**：
   - `eslint.config.mjs:164-280` 与 `scripts/check-hardening-gates.mjs` 规则 9 双重锁死：业务代码与接口层严禁直调 `window.open`/`close`/`print`/`localStorage`/`sessionStorage`/`location`/`history`、`document.cookie`/`title`、`URL.createObjectURL`/`revokeObjectURL`、`<a download>` 与动态 `<script>` 注入，全部收口至 `src/core/platform/` 适配器白名单。

---

## 4. 流程公共框架架构（`src/flow/`）

全站 **77 张非暂缓在用流程表单**统一运行于 `src/flow/` 公共框架之上。框架的核心原则是**「单份定义驱动多态 + 业务表单各自自治」**：既消灭旧系统“编辑页与只读详情页各写一套模板”的双份维护灾难，又坚决拒绝黑盒 JSON 万能配置表单引擎，保留每张流程表单独立清晰的 `View + Composable` 可维护性。

### 4.1 `useFlowState` 六核心状态量与状态机契约

`src/flow/composables/useFlowState.ts` 通过纯函数 `computeFlowState` 与响应式组合式 `useFlowState` 计算流程生命周期的全部状态，严格对齐旧系统权限语义并落实 `D15`（**不增设旧代码无依据的独立“草稿”态**）：

| 状态量 | 类型 | 精确判定逻辑（源码：`src/flow/composables/useFlowState.ts:51-79`） | 业务含义 |
|---|---|---|---|
| `isAdmin` | `boolean` | `userType === 1 \|\| userType === 2` | 系统/企业管理员身份判定 |
| `isH` | `boolean` | `String(query.isH) === '1'` | 是否已归档历史流程（只读终态） |
| `isFormEdit` | `boolean` | `!isH && isCreator && (!hasProcInstId \|\| tacheCode === 'wfApply')` | 表单是否处于可编辑态（新建或退回发起环节 `wfApply`） |
| `isRecall` | `boolean` | `!isH && hasProcInstId && isCreator && tacheCode !== 'wfApply'` | 发起人是否可撤回已离开起草环节的在途流程 |
| `isOprate` | `boolean` | `!isH && hasProcInstId && tacheCode !== 'wfApply' && (isAssignee \|\| isAdmin)` | 当前用户是否具备当前节点审批办理权 |
| `isCancel` | `boolean` | 四分支或判定：① `!isH && tacheCode === 'wfApply' && effectiveWfInstId > 0 && isCreator`；② `isOprate`；③ `!isH && !hasProcInstId && effectiveWfInstId > 0 && (isAssignee \|\| isAdmin \|\| isCreator)`；④ `isAdmin` 管理员兜底 | 是否允许撤销/终止流程 |

基于上述六状态量，框架进一步派生两项界面状态：
- **`statusBadgeText`**：`isH` → `'已归档'`；`isFormEdit` → `'填写中'`；`isOprate` → `'待办理'`；其余 → `'查看中'`。
- **`showOpinionBox`**：`switchType === 1 && !isH && (isCancel || isOprate)`，决定是否渲染内置「您的意见」分节。

### 4.2 `FlowShell.vue` 三页签外壳与桌面 / H5 自适应布局

`src/flow/components/FlowShell.vue` 统一接管所有流程页面的公共结构与交互编排：

1. **三页签切换（`FlowTabBar.vue`）**：
   - 页签 1（`switchType = 1`）：流程表单主区 + 内置「您的意见」分节 + 填表说明区（`FlowInstructions.vue`）+ 右侧粘性导航轨（`FlowNavRail.vue`）。
   - 页签 2（`switchType = 2`）：流程图只读视图，有 `wfInstId > 0` 时渲染运行实例图 `WfInstShow.vue`，否则按 `modId` / `wfId` 渲染模板图 `WfModShow.vue`（底层均基于 `FlowDiagramCanvas.vue` + LogicFlow `2.2.5` + `src/flow/diagram/convert.ts` 纯函数转换）。
   - 页签 3（`switchType = 3`）：流程日志面板 `FlowLogPanel.vue`（按 `procInstId` 加载流转审批历史）。
2. **统一审批动作栏与三大公共弹窗**：
   - 底部吸底操作栏 `FlowActionBar.vue` 与 `resolveFlowActions.ts`、`useFlowActionController.ts` 配合，统一处理保存、提交、办理通过、退回、撤回、撤销、打印（按 `D6.5`/`D14` 桌面端以 `window.print()` + `@media print` 为主通道，H5 端默认隐藏打印按钮）。
   - 外壳内置三大流程公共弹窗（`BackDirectDialog.vue` 退回指定节点、`SelDealManDialog.vue` 选下一环节办理人、`RelaProcDialog.vue` 关联项目/投标流程）与双模式问题反馈弹窗（`FeedbackDialog.vue`）。
3. **桌面 / 平板 / H5 全断点自适应**：
   - 宽屏桌面（`> 1080px`）：主表单双列网格 + 右侧粘性章节进度导航轨 `FlowNavRail`；处于非编辑态（`isFormEdit === false`）时，外壳经 `provide(FLOW_READONLY_KEY, isReadonlyMode)` 自动切换为清爽的「章节导航」模式，不展示虚假填写百分比。
   - 小桌面 / 平板 / H5（`≤ 1080px`）：自动隐藏右侧导航轨并在顶部切换为紧凑进度条 `.form-mobile-progress`；`≤ 760px` 时 `FlowFieldGrid` 自动由 2 列折叠为单列布局。

### 4.3 `FlowFieldGrid.vue` 单向绑定门禁约束

`src/flow/components/FlowFieldGrid.vue` 通过泛型 `<script setup lang="ts" generic="T extends object">` 实现单份 `FlowFieldSchema[]` 在可编辑态与只读态（`.ro-val`）之间的无损切换，并在只读态内置对 `sensitiveType`（`idCard` / `bankCard` / `phone` / `salary`）自动委托 `<OaSensitiveText>` 脱敏渲染的能力。

**核心红线（`eslint.config.mjs:42-55` 机器拦截）**：严禁对 `<FlowFieldGrid>` 或 `<flow-field-grid>` 使用无参 `v-model="form"`。因为 Vue `reactive` 对象经子组件浅拷贝触发 `update:modelValue` 时会被静默丢弃或与 Composable 引用脱节。标准写法为：
- 单向传入 `:model-value="form"`；
- 配合 `@change="(key, val) => ..."` 单键写回，或 `@update:model-value="(next) => Object.assign(form, next)"` 原地合并。

### 4.4 `src/flow/dynamic-form/` 轻量动态表单渲染层

为落实 `D6.4` / `D13`（放弃无法在 Vue 3.5 + Element Plus 正常渲染的 VForm3），项目自研了轻量动态表单渲染层下沉至 `src/flow/dynamic-form/`（核心入口 `VFormJsonRenderer.vue`、`documentAdapter.ts`、`documentSchemas.ts`、`useFieldCtrl.ts`、`useFormDataModel.ts`），与流程六状态机完全解耦，专注承接绩效 V2 `KPI_ADJUSTMENT_V1` 等结构化表单与历史 JSON 文档兼容。

---

## 5. 八段全自动机器门禁与 `/next/` 灰度构建体系

项目落实 `D18` 常驻约束，将全部可机器判定的代码规范、安全红线、平台解耦约束与接口契约锚点收口至 `package.json:37` 的一键校验命令 `pnpm verify`。所有任务卡交付前必须离线跑通全部八段检查且退出码为 `0`。

### 5.1 八段 `pnpm verify` 流水线清单（`package.json:37`）

```text
pnpm verify =
  pnpm typecheck
  && pnpm lint
  && pnpm format:check
  && pnpm check:colors
  && pnpm check:hardening
  && pnpm check:anchors
  && pnpm test:unit
  && pnpm build:vite
```

| 阶段 | 命令与底层实现 | 门禁职责与强制边界 | Phase 3 终态实测基线 |
|---:|---|---|---|
| **1** | `pnpm typecheck`（`vue-tsc -b`） | 全仓 Vue SFC 与 TypeScript 严格类型检查 | `0 errors` |
| **2** | `pnpm lint`（`eslint .`） | `eslint.config.mjs`：单文件 `≤ 400` 有效行（跳过空行与注释，仅豁免自动生成的 `src/types/api/oa-api.ts`）、`axios` / `@/core/http` 导入隔离、`FlowFieldGrid` 禁无参 `v-model`、平台宿主 API 禁直调、禁止通过注释指令绕过受管规则 | `0 errors` |
| **3** | `pnpm format:check`（`prettier --check .`） | 全仓代码、样式与文档格式一致性校验 | 100% 匹配 |
| **4** | `pnpm check:colors`（`scripts/check-hardcoded-colors.mjs`） | 除唯一令牌源 `src/styles/tokens.scss` 外，禁绝 hex/`rgb()`/`hsl()`/具名色与未定义 `var(--xxx)`；全仓（含 `tokens.scss`）禁绝 `color-mix()` 与 `@container` | 扫描 `1,524` 文件，`0` 违规 |
| **5** | `pnpm check:hardening`（`scripts/check-hardening-gates.mjs`） | 九项防回退硬化门禁（详见 5.2 节） | 扫描 `1,964` 文件，`0` 违规 |
| **6** | `pnpm check:anchors`（`scripts/check-debt-anchors.mjs --strict`） | 双向债务锚点与 `src/api/**` 100% 导出接口登记校验（详见 5.3 节） | 扫描 `1,497` 源码，引用 `324` 锚点、台账 `381` 锚点、校验 `181` API 文件 / `1,167` 导出标识符，`0` 违规 |
| **7** | `pnpm test:unit`（`vitest run`） | 100% 离线单元测试套件（零后端/数据库依赖） | **`421` 文件 / `6,718` 用例 100% 通过** |
| **8** | `pnpm build:vite`（`vite build`） | 生产产物打包验证（因第 1 段已执行 `vue-tsc -b`，拆出 `build:vite` 避免重复编译，流水线提速约 35%） | `exit 0` |

### 5.2 `check:hardening` 九项防回退硬化门禁明细

`scripts/check-hardening-gates.mjs` 基于词法剥离与 TypeScript / Vue SFC AST 精准执行以下 9 项防回退扫描：

| 序号 | 规则代号 | 作用域与豁免边界 | 检测内容与安全/质量目标 |
|---:|---|---|---|
| **1** | `weak-type` | `src/modules/**`、`src/api/**` | 禁绝 `Record<string, unknown>`、`[key: string]: unknown`、`as unknown as`、`as never` 及 `: any` / `as any` / `any[]` |
| **2** | `inline-dialog` | 全仓 `src/**` | 禁绝 `:append-to-body="false"` 与 `appendToBody: false`，防止 SPA 切路由卸载触发 Element Plus `parentNode` 空指针锁死视图 |
| **3** | `raw-v-html` | 全仓 `src/**/*.vue` | 拦截裸 `v-html` 或未直调/未导入经 `@/core/utils/sanitizeHtml` 净化的变量绑定 |
| **4** | `gate-bypass` | 全仓 `src/**`（豁免 `src/types/api/oa-api.ts`） | 对原始源码行（含注释）拦截所有 ESLint 禁用注释与 TypeScript 错误抑制指令，杜绝静默绕过门禁 |
| **5** | `api-unknown` | `src/api/**`（非 `.d.ts`/`.vue`） | TypeScript AST 检查 `Promise<unknown>`、`ApiResult<unknown>`，以及 `http.*`、`httpClient.*`、`uploadFiles`、`requestPreserving` 缺失类型实参或传入 `unknown` 的弱响应调用 |
| **6** | `test-cast` | `tests/**`（白名单仅限 `tests/helpers/**` 与 2 份门禁自测反例文件 `tests/unit/hardening-gates.spec.ts`、`tests/unit/flow/flow-field-grid-gate.spec.ts`） | TypeScript AST 禁绝测试代码内滥用 `as unknown as`、`as any`、`as never` 与 `: any` 掩盖真实契约漂移 |
| **7** | `oa-api-tamper` | `src/types/api/oa-api.ts` | 校验首部自动生成横幅与归一 LF 后的 SHA-256 指纹（`OA_API_EXPECTED_SHA256`），防止手改自动生成的只读接口定义文件 |
| **8** | `token-in-url` & `js-href-uri` | 全仓 `src/**`（`js-href-uri` 限 `.vue` 模板） | 拦截 JS/TS 字符串/模板字面量及 Vue 模板中拼接 `[?&]token=` 凭据（防止会话 Token 落库与日志泄露），拦截模板 `href` / `:href` 中的 `javascript:` 伪协议 |
| **9** | `platform-global` / `raw-download-anchor` / `dynamic-script-injection` | 全仓 `src/**`（`platform-global` 仅豁免 `PLATFORM_BRIDGE_ALLOWLIST`：`src/core/platform/`、`src/core/storage/index.ts`、`src/core/http/transfer.ts`、`src/core/lodop/index.ts`；`dynamic-script-injection` 仅豁免 `src/core/platform/print.ts`） | AST + 词法作用域跟踪拦截非白名单代码直调 `window`/`globalThis`/`document`/`URL` 受管成员、裸全局 API 与 `document.createElement('a')`；拦截模板原生 `<a download>` / `<a :download>` 与非门控 `document.createElement('script')` 注入 |

### 5.3 `check:anchors --strict` 双向债务锚点门禁

`scripts/check-debt-anchors.mjs` 在 `--strict` 模式下建立源码注解与权威活文档的强一致性校验：
- **语法与子目录防撞号段（`001~699`）**：源码中标注 `@backend-debt(BD-xxx)` 与 `@security-debt(SEC-xxx)` 必须符合严格三位编号格式，且归属在对应目录独占号段内（`001~099` 全局横切、`100~199` 高扇出公共支撑、`200~399` 流程全域、`400~499` 项目与招投标、`500~599` 人事资产财务行政、`600~699` 统计与绩效）。
- **台账双向零断链**：拦截未定义锚点（`undefined-anchor`）、同级台账重号（`duplicate-anchor`）、文档孤儿锚点（`orphan-anchor`）与号段越界（`range-out-of-bounds`）。
- **100% API 覆盖校验**：通过 TypeScript AST + 跨文件模块图传递闭包解析 `src/api/**/*.ts` 全部底层请求导出函数与 `*FlowApi` 实例，逐一比对后台重写契约台账，拦截任何漏登记的接口（`unregistered-api`）。

### 5.4 独立 `/next/` 灰度构建与本地验证命令

灰度子路径构建独立于默认 `pnpm verify`，用于在发版与灰度回归时生成带 `/next/` 资源前缀的同域部署包：

| 命令 | 底层脚本（`package.json`） | 用途与验真要点 |
|---|---|---|
| `pnpm build:gray` | `vue-tsc -b && vite build --base=/next/`（`package.json:24`） | 构建同域 `/next/` 灰度生产产物；须确认 `dist/index.html` 静态资源全部指向 `/next/assets/` 且 `src/components.d.ts` 零无意 diff |
| `pnpm preview:gray` | `node scripts/preview-gray-next.mjs`（`package.json:26`） | 本地启动 `/next/` 灰度预览静态服（支持配合反向代理与真实 HTTP CSP 响应头验证，详见第 7 册《全面破坏性验证报告与同域灰度发布运维手册》） |
| `pnpm build` | `vue-tsc -b && vite build`（`package.json:22`） | 默认根路径 `/` 完整生产构建（全量切流为默认入口后使用） |

---

## 6. 三角色职责隔离治理与并行工程规范

为避免长会话上下文污染、自审放行与并发冲突，项目自阶段 0 定板实施**三角色职责隔离机制**（`D21`），细则分别固化于 `docs/roles/controller.md`、`docs/roles/worker.md`、`docs/roles/reviewer.md`：

| 角色 | 核心职责 | 严禁越界红线 |
|---|---|---|
| **主控（Controller）** | 全局进度与阶段路线把控、编制细颗粒度标准任务卡、汇总阶段卡点与维护 `docs/decisions.md` / `docs/legacy-issues.md` / `docs/migration-ledger.md` | 严禁直接修改 `src/` / `tests/` 业务代码；不兼任单卡代码放行审查 |
| **执行（Worker）** | 在独立 Git Worktree 内编排最多 3 个物理正交分片完成编码、单测与卡内独立挑刺自审，通过全套门禁后提交 `[READY_FOR_REVIEW]`；获 `[PASS]` 与 Owner 指示后执行 squash 合入与清理 | 严禁在主工作区 `main` 改代码；严禁自审放行或私自合并/推送 |
| **审查（Reviewer）** | 以全新纯只读上下文执行三方源码穿透核对（`oa-web` ↔ 旧前端 ↔ Java 后端）与硬指标命令实测，输出绑定 40 位 `HEAD` 哈希的 `[PASS]` 或 `[FAIL]` | 纯只读：严禁修改任何文件、严禁执行 Git 写操作、严禁走过场放行 |

### 并行不重叠与缺陷处置铁律

- **公共层串行先行**：凡修改 `src/core/`、`src/components/`、`src/flow/`、`src/styles/`、`src/layouts/` 或门禁配置（`eslint.config.mjs`、`vite.config.ts`、`package.json` 等），必须单独成卡、串行合入 `main` 后，才允许下游业务域任务卡并发切出。
- **业务分片物理正交**：并行任务卡及卡内多个分片按互不交叉的文件/目录集切分所有权，严禁跨界编辑他人文件。
- **缺陷处置双轨口径（`D17` / `D17.1`）**：新前端迁移引入的缺陷，以及旧前端中消除 `undefined` 错显、防空指针崩溃、收敛 XSS 面、清理定时器泄漏等**不改变业务规则**的纯前端最小修复，直接在 `oa-web` 修复并固化单测；凡涉及改变业务规则、查询口径或后端接口协议的疑似旧缺陷，保持协议兼容并登记入 `docs/legacy-issues.md` 上报 Owner 裁定；后端缺陷在 `oa-web` 内做好前端异常捕获与降级，同时经 `@backend-debt` / `@security-debt` 纳入后端重写蓝图与安全审计报告。

---

## 7. 关键架构决策速查索引（`D1`～`D26`）

下表汇总全部已定架构与治理决策，完整背景、证据与时间线以权威活台账 `docs/decisions.md` 为准。

| 编号 | 决策主题 | 核心结论摘要 | 状态 |
|---|---|---|---|
| `D1` | 开发控制与隔离方式 | 独立建仓 `D:\hf-project\oa\oa-web` 并配专属 `AGENTS.md`，不改动控制仓库规则 | 已定 |
| `D2` | 仓库名称与路径 | 远端 `funzza/oa-web`，本地 `D:\hf-project\oa\oa-web` | 已定 |
| `D3` | 旧前端对齐策略 | 旧前端不冻结，采用模块即时对齐 + 阶段收口 `git diff` 增量同步 | 已定 |
| `D4` | 测试环境预览版 | 阶段 2 试点验收后部署一次测试预览版 | 已定 |
| `D5` | 语言规范 | 代码注释、提交信息、审查报告与文档统一中文；代码标识符与术语保留英文 | 已定 |
| `D6.1` | 富文本选型 | wangEditor 5（`5.1.23`）+ `quillCompat.ts` 双向兼容层 + 只读 `sanitizeHtml` 净化 | 已定 |
| `D6.2` | 流程图只读展示 | `@logicflow/core@2.2.5` 只读渲染，替代 GoJS，接受 5 项非语义视觉微差 | 已定 |
| `D6.3` | 流程模板设计器 | 统一使用 LogicFlow 技术栈，保存格式与旧 GoJS 五字段 JSON 双向无损兼容 | 已定 |
| `D6.4` | 动态表单渲染层 | 放弃 VForm3，自研轻量渲染层下沉 `src/flow/dynamic-form/` | 已定 |
| `D6.5` | 打印方案 | `src/flow/` 统一 `window.print()` + `@media print` 为主，C-Lodop 可选兜底，不迁 `PrintCore.js` | 已定 |
| `D6.6` | 接口类型与依赖瘦身 | 源码+旧前端手工强类型为主、`pnpm api:gen` 为辅；走 `token` 头；不引入 `xlsx` 与 `ag-grid` | 已定 |
| `D7` | 浏览器支持范围 | Chrome / Edge 新版 + 360 极速模式，放弃 IE 与兼容模式 | 已定 |
| `D8` | 灰度期登录态 | 同域共享 `_SW_<ENV>_` 前缀 `localStorage` 信封格式 | 已定 |
| `D9` | 合同管理子系统 | 暂缓处理，台账标「暂缓」 | 已定 |
| `D10` | 废弃页面范围 | 22 个历史无路由孤立文件与 `/test` 演示页标「废弃」不迁移 | 已定 |
| `D11.1` / `D11.2` | 阶段 2 试点范围 | 请假流程 `HolidayApply`（含 H5）+ 报销流程 `ReimburseApply` + 用户管理 `/system/user` | 已定 |
| `D12` | 灰度路径与回退期 | 部署子路径 `/next/`；小范围试用后切默认入口；旧版保留至少 1 个完整月度周期 | 已定 |
| `D13` | 绩效模板设计器路线 | 路线 A：自研轻量结构化设计器，渲染层归属 `src/flow/dynamic-form/` | 已定 |
| `D14` | 打印细则与 H5 约束 | 不迁 `PrintCore.js` 400 行死代码；H5 移动端默认隐藏打印按钮 | 已定 |
| `D15` | 全局行为与状态机口径 | 登出仅清 `_SW_<ENV>_` 自有前缀；菜单+白名单软拦截；保留 `#/index/mfindex` 与大小写兼容免登预览页；`useFlowState` 保留旧 6 状态量不设无依据“草稿”态 | 已定 |
| `D16` | 孤立文件裁定 | 20 个待拍板无路由孤立文件连同 2 个废弃候选共 22 个全部裁定废弃 | 已定 |
| `D17` / `D17.1` | 旧问题与纯前端最小修复口径 | 纯前端 Bug/死代码直接修或剔除；消除 `undefined` 错显与收敛 XSS 面等不改业务规则的最小修复直接接纳并登记 `docs/legacy-issues.md`；改变业务规则须 Owner 裁定 | 已定 |
| `D18` | 机器门禁常驻约束 | `axios`/`@/core/http` 隔离、400 行上限、`check:colors`、Prettier 及后续硬化门禁全部并入 `pnpm verify` 常驻把关 | 已定 |
| `D19` | 本机联调与凭据底线 | 联调严禁 `pro` profile，Agent 不读凭据明文、不直连非隔离库；单测 100% 离线 | 已定 |
| `D20` | 预览部署频次 | 维持 `D4` 不按批次频繁部署，增量对齐风险由收口 diff 承担 | 已定 |
| `D21` | 三角色隔离机制 | 拆分主控/执行/审查三角色与独立角色卡 `docs/roles/{controller,worker,reviewer}.md` | 已定 |
| `D22` | 核对表打勾与兼容细则 | 裁定三项待决事项（`LI-052` 修复、`listInfoByBigCates` 对齐旧行为、文件缺省 token 不拼 `token=`）并确立对照旧源码打勾口径（共四项细则） | 已定 |
| `D23` | 水印视觉优化 | 水印仅挂主内容区（侧栏顶栏不铺）、加大单元格至 `380×210` 并淡化颜色 | 已定 |
| `D24` | 自顶向下四层推进 | 按「顶层入口 → 系统与流程配置 → 业务台账 → 75 个内部流程表单」分层交付与人工验收 | 已定 |
| `D25` | 本机隔离验收栈授权 | 授权通过 `stack-control.ps1` 启停 `127.0.0.1:14930` 隔离栈执行含 `[E2E-AUTO]` 写库闭环 E2E；严禁运行 `pro` JAR | 已定 |
| `D25.1` / `D25.2` / `D25.3` | `13307` 隔离库测试数据规程 | 硬断言 `127.0.0.1:13307` 与隔离库名、全程零明文输出；依次授权测试账号无回显解锁、补授 7 条缺失菜单、创建与收官清理 2 个 `[E2E-AUTO]` 多角色辅助账号及专属角色 | 已定 |
| `D25.4` | 隔离库清场规程收紧 | 正式裁定接纳 `13307` 隔离快照 `stm_msg_receive` 既有 `129,338` 条无主历史孤儿行清除结果；永久收紧清场规程——显式补列 `stm_msg_receive`，仅限按本轮 `[E2E-AUTO]` 及父表主键精确成对删除，严禁按孤儿/无主宽泛条件清理存量数据，清场前后必须先计数留档 | 已定 |
| `D26` | 收官专项五阶段总纲 | 批准覆盖代码质量、前后端安全、App 薄适配解耦、100% 接口后端重写蓝图、多角色破坏性实网验证与 7 册权威活文档的五阶段收官专项，全程执行 Rule of Three 与双门禁把关 | 已定 |

---

## 8. 延伸阅读索引

- **全站模块与路由维护地图**：见第 2 册 `docs/handbook/02-business-modules-map.md`
- **日常开发 SOP、组件复用边界与换皮实战**：见第 3 册 `docs/handbook/03-dev-guide-and-theming.md`
- **安全纵深防御与后端审计基线**：见第 4 册《前后端安全架构与全量安全审计报告》
- **独立 App 跨端薄适配架构**：见第 5 册《独立桌面端 / 移动端 App 架构解耦与演进指南》
- **后端历史坏设计与新 REST 契约重写蓝图**：见第 6 册《后端历史坏设计全景清算与新 REST 契约重写蓝图》
- **实网破坏性验证与灰度发布/1 分钟回退运维**：见第 7 册《全面破坏性验证报告与同域灰度发布运维手册》
