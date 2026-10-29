# Owner 决策记录（decisions）

> **用途**：记录 OA 网页前端重写项目的关键决策、选型结论与状态，供 Owner 拍板与后续阶段追溯。
> **唯一权威总纲**：`docs/MASTER-PLAN.md`（v2.1，2026-10-29）。本文与总纲不一致时，以总纲为准。
>
> **记录规则**：
> - 每条决策必须可追溯：结论 + 依据（总纲章节 / 阶段 0 专题文档章节 / 小样实测证据）。
> - 状态取值：`已定`（Owner 已确认）/ `待 Owner 确认`（阶段 0 已给出建议结论，等拍板）/ `后续追加`。
> - Owner 拍板后，由主控把对应条目状态改为 `已定` 并补记拍板日期；不删除历史表述。
> - 编号只用一次、不回收：总纲既有编号 D1~D12；D6 拆分为 D6.1~D6.6；D11 拆出 D11.1~D11.2；新决策从 D13 起顺序追加。
>
> **本文档状态更新（2026-10-29）**：第三、四部分全部阶段 0 待决项及新增细则 D13~D17 已获 Owner 拍板确认，阶段 0 完成标准第 3 条「Owner 确认」正式达成。

---

## 一、总纲核心决策记录（摘录自 MASTER-PLAN.md 第 1 节，v2.0）

| 日期 | 决策 |
|---|---|
| 2026-10-13 | **视觉基准**：采用已确认的静态样板，专业、简洁、美观、中文清晰；首页素材为公路图 |
| 2026-10-28 | **技术路线**：放弃在旧代码上改样式，改为新开仓库重写（Vue 3 + TypeScript + Vite + Element Plus + Pinia） |
| 2026-10-28 | **交付方式**：新仓独立开发，全部功能写完并通过验收后，再同域灰度发布；开发期间新旧前端互不依赖、不互相跳转、不修改旧前端 |
| 2026-10-28 | **与现有维护完全隔离**：重写工作在独立目录 `D:\hf-project\oa\oa-web` 进行，自带 `AGENTS.md` 轻量规则；不修改控制仓库的任何规则，不影响现有 OA 维护 |
| 2026-10-28 | **对齐策略（不做重度前期清点）**：不在开工前耗费精力做细枝末节的静态清点；改为「按模块即时对齐当前旧代码 + 主体写完后集中 diff 对齐增量更新」 |
| 2026-10-28 | **暂缓范围**：合同管理子系统（`localhost:5173` 相关对接与页面）正在改造中，本项目暂不处理，在台账中标「暂缓」 |

## 二、总纲决策总表 D1–D12（摘录自 MASTER-PLAN.md 第 10 节，v2.0）

| 编号 | 事项 | 决策结论 | 状态 |
|---|---|---|---|
| D1 | 开发控制与隔离方式 | 在 `D:\hf-project\oa\oa-web` 独立建仓并配置专属 `AGENTS.md`，采用第 9 节轻量流程；**不修改控制仓库任何规则文件** | 已定 |
| D2 | 新仓库名称与路径 | GitHub：`funzza/oa-web`（待阶段 1 建远端）；本地：`D:\hf-project\oa\oa-web` | 已定 |
| D3 | 旧前端维护与对齐策略 | 旧前端不冻结、不做重度前期清点；开发时即时对齐最新源码，阶段 4 用 `git diff` 集中补齐增量改动 | 已定 |
| D4 | 测试环境预览版 | 阶段 2 试点验收后部署一次测试预览版 | 已定 |
| D5 | 语言规范 | 代码注释、提交信息、PR 与文档统一使用中文 | 已定 |
| D6 | 富文本/流程图/动态表单/打印/接口类型 | 在阶段 0 做最小验证后定型（拆分见第三部分 D6.1~D6.6） | 已定（Owner 确认，2026-10-29） |
| D7 | 浏览器支持范围 | Chrome / Edge 新版 + 360 极速模式，放弃 IE 与兼容模式 | 已定 |
| D8 | 灰度期登录态 | 同域共享 `localStorage`（若验证有碍则退回各自登录） | 已定 |
| D9 | 合同管理子系统 | 本项目暂缓处理，台账标「暂缓」 | 已定 |
| D10 | 废弃页面范围 | 无路由引用的历史孤立文件（全部 22 个，见 D16）与 `/test` 演示页标「废弃」不迁移 | 已定（Owner 确认，2026-10-29） |
| D11 | 阶段 2 试点范围 | 请假流程（含 H5）+ 报销流程 `ReimburseApply` + 用户管理 `/system/user`（拆分见第四部分） | 已定（Owner 确认，2026-10-29） |
| D12 | 灰度路径与回退期 | 部署路径 `/next/`；先 5～10 人试用再切默认入口；旧版保留至少 1 个完整月度业务周期 | 已定 |

---

## 三、D6 拆分：阶段 0 技术选型尾项（已定，2026-10-29）

> D6 原文：「富文本/流程图/动态表单/打印/接口类型 —— 在阶段 0 做最小验证后定型（动态表单优先验证 VForm3，打印保留 C-Lodop 封装）」。
> 以下六项为阶段 0 四个专题小样实测 + 独立复核后的建议结论，已于 2026-10-29 获 Owner 确认定板。

### D6.1 富文本

- **建议**：编辑器选 **wangEditor 5**（`@wangeditor/editor@5.1.23` + `@wangeditor/editor-for-vue@5.1.12`）；**必须实现 quill 适配层**（加载：ql-* class → 内联样式；保存：内联样式 → ql-* class 回写，保证灰度期旧前端只读展示不丢格式）；只读展示页统一「纯展示 + quill 兼容 CSS」，顺带修复旧 `readonly` prop 失效问题（LI-034）。
- **备选**：Tiptap 3.32.0（需自行组装 text-style/缩进等 7+ 扩展，保存 HTML 有 `<li><p>` 等结构差异）。
- **依据**：`docs/phase0-print-and-globals.md` 第二部分（5 个渲染点实测；直接加载两者都丢格式、适配后均 15/15 格式标记保留；行 diff wangEditor 96/102、Tiptap 97/102）。
- **验证状态**：已实测并复核。前端渲染 `v-html` 时配合 HTML 净化兜底（后端入库净化责任不变）。
- **状态**：**已定：wangEditor 5 + quill 适配层（Owner 确认，2026-10-29）**

### D6.2 流程图只读展示（审批页实例图 / 模板图查看）

- **建议**：**@logicflow/core@2.2.5**（Apache-2.0）只读模式（`isSilentMode` + 状态色 + fitView）；旧 `actInfos/moveInfos` → LogicFlow GraphData 用纯函数转换并配单测；释放态=白底+红虚线等配色按旧渲染注释实现（LI-028 已登记命名矛盾）。
- **备选**：AntV X6 3.1.8（MIT，已放弃）。
- **依据**：`docs/phase0-flow-and-vform.md` 第二部分（14 个 Vitest 单测 + 5 张截图；去掉 GoJS 后体积 1.46MB → 412KB）。
- **验证状态**：已实测并复核。**视觉口径确认**：接受实例图与旧版的 5 项非语义视觉微差（节点、状态色、流转语义一致即可，不复刻旧 gif 图标）。
- **状态**：**已定：@logicflow/core@2.2.5 只读渲染，接受 5 项非语义视觉微差（Owner 确认，2026-10-29）**

### D6.3 流程模板设计器

- **建议**：与只读图**同一技术栈** @logicflow/core@2.2.5 + @logicflow/extension@2.3.1（阶段 3 安装验证）；与旧 GoJS `GraphLinksModel` 保存格式（五个 JSON 字符串字段）**双向转换已单测往返无损**；设计器能力**等价旧版**（节点+连线+tacheId 绑定+checkData 校验），连线条件/监听器继续不做（LI-029）。
- **备选**：X6（已放弃）。
- **依据**：`docs/phase0-flow-and-vform.md` 2.1.5/2.3（保存格式结构、checkData 规则、LogicFlow 与 X6 对比实测）。
- **验证状态**：核心（保存格式双向转换）已实测并复核；设计器交互扩展在阶段 3 实施时验证。
- **状态**：**已定：LogicFlow 同一栈 + 等价旧能力，不引入商业图库 GoJS（Owner 确认，2026-10-29）**

### D6.4 动态表单（绩效 VForm 兼容）

- **建议**：**不使用 VForm3**（实测 vform3-builds@3.0.10 在 Vue 3.5 + Element Plus 下仅渲染 el-form 空壳与未解析 `<table-widget>`，0 个表单控件；npm 无官方 Vue3 版、第三方 fork 停更；旧 vendored bundle 无法重新打包，LI-045），**改用自研轻量渲染层**（下沉至 `src/flow/dynamic-form/`，吸收 POC 942 行原型并在生产化时补齐 Vitest 单测）。
- **绩效模板设计器路线**：采用**路线 A——自研轻量结构化设计器**（阶段 3 实施，详见 D13）。
- **依据**：`docs/phase0-flow-and-vform.md` 第三部分（VForm3 挂载失败证据、9 张截图、DOM 统计、colspan/窄屏实测）。
- **验证状态**：原型已实测跑通；阶段 3 生产化时补齐自动化单测与旧 adapter 兼容测试。
- **状态**：**已定：自研轻量渲染层（`src/flow/dynamic-form/`）+ 绩效轻量结构化设计器（Owner 确认，2026-10-29）**

### D6.5 打印

- **建议**：流程表单在 `src/flow/` 框架动作栏统一走 **`window.print()` + `@media print`** 为主通道，保留轻量 C-Lodop 探测封装（`printWithFallback`）做可选双轨；**不移植旧 `PrintCore.js` 400 行 0 引用死代码坐标**；H5 端默认不展示打印按钮（详见 D14）。
- **事实修正（已写入总纲 v2.1）**：旧仓 Lodop 封装为零导入者死代码（LI-032），真实打印通道为 `winprint.doWinPrint` → `window.print()` + `@media print`（61 个 .vue 导入 / 59 处调用）。
- **依据**：`docs/phase0-print-and-globals.md` 第一部分（tsc/vite build 通过；C-Lodop 探测结构化失败；window.print 兜底链路实测；打印样式表 CSSOM 翻转前后成对截图）。
- **状态**：**已定：框架统一 `window.print()` 为主 + C-Lodop 可选兜底，不迁 `PrintCore.js`（Owner 确认，2026-10-29）**

### D6.6 接口类型（Swagger 类型生成）与依赖瘦身

- **建议**：以「**源码 + 旧前端 + 手工补齐**为主、dev/test swagger 快照（`pnpm api:gen`）为辅」；工具链 `swagger2openapi@7.0.8` → `openapi-typescript@7.13.0` → `tsc`（typescript@5.9.3）+ `axios@1.21.0`；`src/api/` **按后端模块分层**；生成层 `src/types/api/oa-api.ts` 只读；`ApiResult<T>` 泛型装配手工类型；令牌严格走 `token` 头（**不是** Authorization，LI-001）；`showError`/`skipInterceptor`/`preserveResultError` 三开关原样承接。**不引入 `xlsx`（SheetJS）和 `ag-grid`**（Excel 全走后端接口，唯一 1 个 ag-grid 页改用 `el-table`）。
- **依据**：`docs/phase0-api-and-types.md`（217 Controller/1281 方法扫描、注解覆盖率、Result 结构、鉴权与 anon 路径、上传下载方式、登录链 5 接口、小样流水线 exit=0 + 负向测试 exit=2）。
- **状态**：**已定：手工补齐为主 + 快照为辅，走 `token` 头，不引入 `xlsx`/`ag-grid`（Owner 确认，2026-10-29）**

---

## 四、D11 拆分：阶段 2 试点名单（已定，2026-10-29）

> 总纲 D11 已定三个试点：① 请假流程 `HolidayApply`（含 H5）；② 1 个超 1000 行的复杂流程表单；③ 1 个标准列表管理模块。

### D11.1 阶段 2 第二试点（复杂流程表单）

- **结论**：**ReimburseApply（报销流程，`src/views/flow/form/fin_reimbursement/ReimburseApply.vue`，2103 行）**——非暂缓流程表单行数之首、15 个 import 子组件，覆盖明细表格动态增删/模态选单/附件上传/审批动作栏/打印，对 `src/flow/` 框架压测面最广。
- **依据**：`docs/migration-ledger.md` 第 9 节。
- **状态**：**已定：ReimburseApply（Owner 确认，2026-10-29）**

### D11.2 阶段 2 第三试点（标准列表管理模块）

- **结论**：**用户管理 `/system/user`**（覆盖查询栏、部门树联动、分页表格、新增/编辑/角色分配弹窗与按钮权限控制，代表性最强）。
- **状态**：**已定：`/system/user`（Owner 确认，2026-10-29）**

---

## 五、后续决策追加记录

**汇总台账**：

| 编号 | 日期 | 事项 | 决策结论 | 状态 | 依据 |
|---|---|---|---|---|---|
| D13 | 2026-10-29 | 绩效模板设计器路线与渲染层归属 | 选路线 A（自研轻量结构化设计器，阶段 3 实施）；渲染层归属 `src/flow/dynamic-form/` | 已定 | `phase0-flow-and-vform.md` 第三部分 |
| D14 | 2026-10-29 | 打印细则与旧收据套打去留 | `src/flow/` 统一 `window.print()` + C-Lodop 可选探测；不迁 `PrintCore.js` 死代码；H5 默认隐藏打印按钮 | 已定 | `phase0-print-and-globals.md` 第一部分、`LI-032` |
| D15 | 2026-10-29 | 全局行为与安全兼容口径 | 登出仅清 `_SW_<ENV>_` 前缀；菜单+46 条白名单分段前缀软拦截（`code=2` 跳 `/auth/noauth`）；保留 `#/index/mfindex` 与大小写兼容 `#/notLoginOnlineFilePreview/Index`（仅下载）；`useFlowState` 保留旧 6 状态判定（含 `isAdmin` 兜底），不设无依据“草稿”态 | 已定 | `phase0-summary.md` B1~B8 |
| D16 | 2026-10-29 | 台账 20 个无路由孤立文件裁定 | 全部 20 个（连同 2 个废弃候选共 22 个）标为「废弃」不建路由；后续即时对齐若新代码引用其中子组件则随模块带入 | 已定 | `migration-ledger.md` 5(a) |
| D17 | 2026-10-29 | 旧问题裁定总则、总纲 v2.1 修正与父仓 `.gitignore` | 纯前端 bug/死代码/死依赖在新仓直接修好或剔除；后端缺陷前端保持协议兼容并登记独立维护；更新总纲 v2.1；`D:\hf-project\oa\.gitignore` 忽略 `/oa-web/` 与 `/oa-wxcx/` | 已定 | `phase0-summary.md` C1~C5、`legacy-issues.md` |

### D13 绩效模板设计器路线与渲染层归属
- 日期：2026-10-29
- 背景/依据：`phase0-flow-and-vform.md` 第三部分、`phase0-summary.md` A6/A7。绩效 V2 `KPI_ADJUSTMENT_V1` 结构固定（`4n+14` + 14 个绑定字段）。
- 决策结论：采用**路线 A——自研轻量结构化设计器**（阶段 3 迁移绩效模块时实施），不回跳旧前端设计器、不降级为离线导入；动态表单渲染层下沉至 `src/flow/dynamic-form/` 供绩效与流程共用。
- 状态：已定（Owner 确认，2026-10-29）

### D14 打印细则与旧收据套打去留
- 日期：2026-10-29
- 背景/依据：`phase0-print-and-globals.md` 第一部分、`LI-032`。旧仓 `PrintCore.js` 六种纸型坐标代码与 `LodopFuncs.js` 全仓 0 引用。
- 决策结论：流程表单打印统一收口到 `src/flow/` 动作栏，以 `window.print()` + 令牌化 `@media print` 为主通道，`src/core/lodop.ts` 保留轻量 `printWithFallback` 可选双轨；**不迁移 `PrintCore.js` 400 行死代码**；H5 移动端默认不展示打印按钮。
- 状态：已定（Owner 确认，2026-10-29）

### D15 全局行为与安全兼容口径
- 日期：2026-10-29
- 背景/依据：`phase0-summary.md` B1~B8。
- 决策结论：
  1. **登出清理**：仅清理当前环境 `_SW_<ENV>_` 前缀键（`clearOwnPrefix`），严禁 `localStorage.clear()` 误清同域状态（`LI-009`）。
  2. **路由鉴权**：实施客户端软拦截（命中菜单树 `menuUrl` 或按 `/` 分段前缀命中 46 条 `ignoreAuthPage` 白名单放行，否则展示无权限/建设中提示；`code == 2` 保持跳 `/auth/noauth`；后端仍是真实安全边界）。
  3. **硬编码回调路由**：保留 `#/index/mfindex`（承接电子签章回调，固定为工作台首页别名之一）与 `#/notLoginOnlineFilePreview/Index`（Vue Router 关闭大小写敏感，免登预览页保持仅做授权下载）。
  4. **全局 Loading 与状态机**：阶段 1 全局 Loading 采用 150ms 防抖请求计数整页遮罩（轮询/下载豁免）；`useFlowState` 原样保留旧 6 状态判定（含 `isCancel` 的 `isAdmin` 兜底），不增设旧代码无依据的独立“草稿”态。
- 状态：已定（Owner 确认，2026-10-29）

### D16 台账 20 个无路由孤立文件裁定
- 日期：2026-10-29
- 背景/依据：`docs/migration-ledger.md` 第 5(a) 节（22 个 0 路由、0 import 文件，其中 2 个废弃候选、20 个待拍板）。
- 决策结论：20 个待拍板孤立文件全部裁定为**废弃（不单独建路由、不迁移）**。若后续模块开工即时对齐最新旧代码时，发现某新提交引用了其中某个子组件（如 `performance/shared/`），则按模块即时对齐规则随模块自然重写带入。
- 状态：已定（Owner 确认，2026-10-29）

### D17 旧系统问题裁定总则、总纲 v2.1 修正与父目录忽略配置
- 日期：2026-10-29
- 背景/依据：`phase0-summary.md` C1~C5、`docs/legacy-issues.md`（`LI-001`~`LI-048`）。
- 决策结论：
  1. `legacy-issues.md` 48 条问题：纯前端 bug（水印定时器泄漏、预览倒计时泄漏、10 个未注册日期选择器、Quill `:readonly` 失效、无效路由重定向等）在新前端直接按正确实现修复；死代码与死依赖（`Job.js`、`PrintCore.js`、`xlsx`、`ag-grid`、`html2canvas` 等）直接剔除不迁；涉及后端的问题（`LI-002`~`LI-005`、`LI-016`、`LI-025` 签章端口 8888 等）前端保持接口与路由协议兼容，不在前端项目内跨界改后端。
  2. 批准更新 `docs/MASTER-PLAN.md` 至 v2.1，修正 6 处实测数字与事实表述。
  3. 在父仓库 `D:\hf-project\oa\.gitignore` 增加 `/oa-web/` 与 `/oa-wxcx/`。
- 状态：已定（Owner 确认，2026-10-29）

> 规则：① 每条新决策从 D18 起先入汇总表再展开详情；② Owner 拍板后状态改「已定」并补日期；③ 本文档由主控维护。
