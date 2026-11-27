# 任务核对表 T-0035：公共层先行卡（ECharts 图表封装 + 动态表单渲染层 + 绩效共享基础）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0035` |
| **所属阶段** | 阶段 3 · 第三层第 6 组「统计报表与绩效管理」先行公共层（D24） |
| **任务分支** | `feat/T-0035-charts-dynamic-form` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0035` |
| **参照的旧前端基准 commit** | `76d3468578c79a71bf2c14c58f364049fc76109a`（开工实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD`，与任务卡记载一致） |
| **主工作区 main 起点** | `ec30559`（干净无脏改动） |

说明：本卡不迁移任何业务路由；核对表只勾选本次已对照旧源码 `文件:行` 与 POC 产物核实的条目。

---

## 二、交付物①：ECharts 图表封装（`src/components/charts/`）

- [x] **依赖新增**：`echarts@5.6.0`（5.x 最新稳定版，精确锁定，dependencies；本卡是本批唯一允许改 `package.json`/`pnpm-lock.yaml` 的卡）。
- [x] **按需引入**：`echarts/core` + `charts/{BarChart,LineChart,PieChart}` + 常用组件（Grid/Tooltip/Legend/Title/Toolbox/MarkLine/MarkPoint/DataZoom）+ Canvas/SVG 渲染器，不复刻旧全量 `import * as echarts from 'echarts'`（旧 `performance/charts/LineChart.vue:8` 为全量引入）。
- [x] **图表色盘令牌**：`src/styles/tokens.scss` 追加 `--chart-color-1..8`（8 个可区分色相，1/2/6 锚定品牌蓝/语义绿/语义红）+ `--form-table-border`（动态表单表格边框，替代 POC 硬编码 `#dcdfe6`）+ `--perf-muted-title/--perf-neutral-text/--perf-empty-icon/--perf-warning-hint`（绩效小部件灰阶与警示色）；色值仅存在于令牌文件（D18 门禁）。
- [x] **色盘运行时读取**：`chartPalette.ts` 经 `getComputedStyle` 读取 `--chart-color-N`，无样式环境回退 ECharts 内置默认色盘（确定性，落实 LI-118 随机色替代）；用户 option 显式 `color` 优先于令牌色盘。
- [x] **OaChart.vue 通用封装**：
  - [x] 完整 `option` 透传 + bar/line/pie 预设入口（`chartPresets.ts` 纯函数，承接旧 `stat/charts/BarChart.vue:15-24`（labels+datasets→bar）、`PieChart.vue:20-38`（labels+data→pie）、`performance/charts/LineChart.vue:40-104`（月度趋势 line，箭头轴线/toolbox saveAsImage；旧 yAxis min:60 硬编码与 animationEasing 错位为已登记旧问题不复刻，业务经 extra 显式传入））；
  - [x] `ResizeObserver` 自适应容器；卸载 `dispose()`；重复 option 更新走 `setOption` 不重复 `init`；
  - [x] loading 态（`echarts.showLoading/hideLoading`）与空数据态（`el-empty` 覆盖层，画布 `clear()`）；
  - [x] 容器高度 prop、零硬编码颜色、单文件 ≤400 行；暴露 `getChartInstance()` 供测试与高级用法；支持 `renderer: 'canvas' | 'svg'`。
- [x] **`src/components/index.ts` 具名导出** `OaChart`、chartPalette/chartPresets 纯函数。
- [x] 单测：`tests/unit/components/charts/`（9 例：色盘读取/回退、三预设形状、svg 渲染/色盘注入/更新不重复 init/dispose/empty/loading）。

## 三、交付物②：动态表单渲染层（`src/flow/dynamic-form/`，D6.4/D13/LI-119）

### 3.1 POC 生产化结构（输入：`oa-worktrees/oa-web-phase0-poc/dynamic-form/src/renderer/` 950 行原型）

- [x] `types.ts`：formJson document/widget/options 全量 TS 类型（索引签名透传旧文档键）；widgetRef 形状；formChange 四参签名；UploadWidgetItem。
- [x] `documentModel.ts`：自旧 `templateModel.js` 移植 `cloneTemplateDocument`（:71-74）、`isCompleteDocument`（:83-91）、`collectBusinessWidgets`（:190-208）——供 adapter 与绩效共享层共用；templateModel 其余设计器域函数归 T-0041 不移植。
- [x] `documentErrors.ts` + `documentSchemas.ts` + `documentAdapter.ts`：旧 `vformDocumentAdapter.js`（518 行）忠实移植并按 400 行门禁拆三文件：
  - [x] 三个错误码与触发条件（旧 :21-23,254-259,377-402,426-431,437-458,477-489,512-518）；`VFormDocumentError` name 固定 `'VFormDocumentError'`，`isVFormDocumentError` 按 name 判定（跨 realm 兼容口径不变）；
  - [x] `createVFormDocumentError`/`isVFormDocumentError`/`tryNormalizeVFormDocument`（:212-244，非适配层异常 rethrow）；
  - [x] `normalizeVFormDocument`（:251-266）：深拷贝 → formConfig 缺失键补齐（DEFAULT_FORM_CONFIG）→ 已用 id 收集（跳过 options 键）→ 递归 normalize；
  - [x] 容器补齐：table/行/cell id 与 options（colspan/rowspan=1、merged:false、cols/widgetList 缺省）、cell 隐式类型、grid/tab 泛容器 category+隐式子类型（tab-pane/grid-col）、id `-2/-3` 后缀去重；
  - [x] 字段 option 默认值（FIELD_SCHEMAS 8 种字段），未支持字段类型抛 TYPE_UNSUPPORTED；
  - [x] `isKpiAdjustmentBindingName`（14 固定 binding + 4 正则）与 `omitUnboundRuntimeInputs`（倒序 splice 剥离未绑定输入，输入不被修改）；
  - [x] 只补缺失不改已有值（applySchema/fillMissingKeys）；输入对象零修改有单测锁定。
- [x] `widgetRegistry.ts`：`WIDGET_SUPPORT` 35+1 项支持矩阵 + `convertRules`（requiredHint/validationHint→message 兜底）/`convertOptionItems`/`convertDateFormat`；修正 POC 三处偏差（核对表六-11）：
  - [x] `daterange` 别名与 `date-range` 同分支渲染；
  - [x] `alert/info/error` 收敛为 el-alert 真实分支（severity 映射），registry 与实现一致；
  - [x] `rich-editor`/`file-upload`/`picture-upload` 由 unsupported 升级为 mapped（本卡交付，复用既有上传链路，不引入七牛/又拍 SDK）；`sub-form/time/time-range/button(functions)/slot` 保留 gap/unsupported 醒目占位（不静默吞掉）。
- [x] `VFormJsonRenderer.vue` + `widgets/WidgetNode.vue`（递归分发器，修正 POC 容器套容器不渲染缺陷）：
  - [x] `el-form` 承载：`:model/:rules/:label-width/:label-position/:size/:disabled(globalDisabled)`；
  - [x] 根级 `visibleWidgets` 过滤 `options.hidden`；`compiledRules` 递归容器收集；
  - [x] `setFormJson`：清空 model → 按 `options.defaultValue` 深拷贝播种 + `formConfig.__seedData` 兜底播种（对齐旧 bundle `common.js:72625-72630`；真实 scaffold 实测播种 51 键 = 18 业务 textarea + 33 具名静态标签）；
  - [x] `provide(VFJ_CONTEXT_KEY)` 注入 model/formConfig/globalDisabled/optionData/registerWidgetRef/handleFieldChange/support（Symbol 键类型化）。
- [x] `widgets/FieldWidget.vue`：input/textarea/number/radio/checkbox/select/cascader/date(+range+daterange)/switch/rate/slider/color 分支 + static-text/text/html-text/divider/alert-info-error 展示分支 + rich-editor/upload/button + unsupported 兜底 alert；`fieldModel` 可写 computed 直读写 model 键（旧 `scoreFormValidation.js:340` 口径）；控件 ref 经 `useFieldCtrl` 登记/注销。
  - 实现注记：Element Plus 严格 prop 类型下，select/switch/date/rich-editor/upload 的 v-model 拆分为 `:model-value="xxxModel"` + `@update:model-value="onModelInput"`（组件族 computed 收窄），运行时语义与 v-model 完全一致。
- [x] 表格容器布局（旧 TableWidget 职责并入 WidgetNode）：原生 table/tbody 渲染 rows/cols，colspan/rowspan/customClass 透传（fixture 实测 `td[colspan="2"]` 保真）；`cellWidth/cellHeight !important`、wordBreak→break-all；边框色走 `--form-table-border` 令牌。
- [x] Grid/Tab/Card 容器：el-row/el-col（gutter/span）、el-tabs/el-tab-pane、el-card 透传。
- [x] **API 兼容层**（expose 于 renderer，语义与旧 bundle 同构）：
  - [x] `setFormJson` / `setFormData`（**只覆盖 model 已存在键**，hasOwnProperty 守卫 + 值深拷贝，单测锁定）/ `getFormData(false)`（同步返回内部活引用）/ `getFormData(true)`（Promise + validate 通过才 resolve，失败 reject `表单校验未通过`）/ `getWidgetRef` / `setFieldValue`（同守卫）/ `getFieldWidgets` / `disableWidgets` / `enableWidgets` / `resetForm` / `validate`（透传 async-validator）/ `formChange`（emit 四参）/ `setGlobalDisabled`（el-form 级）；
  - [x] **修正 POC 缺陷**：`disableWidgets/enableWidgets` 经 reactive ctrl.disabled 真实生效（单测断言 textarea DOM disabled 翻转）；`widgetRef.fieldModel/setValue/getValue/$el/focus` 可用。
  - 环境注记：vitest/jsdom 下 EP 2.14.7 表单级 `form.validate()` 聚合对 required 空值判通过（纯 EP 最小复现同样如此；字段级 `item.validate('')` 正常拒绝），非本层缺陷；`getFormData(true)` 的 reject 路径留待真实浏览器联调验证，已列入汇报「未验证说明」。
- [x] `widgets/RichEditorWidget.vue`：wangEditor 5（既有依赖 5.1.23/5.1.12，D6.1）+ quill 双向兼容（复用公共层 quillCompat）；图片上传走 `uploadAttachmentApi` → `buildFileUrlById`；disabled 走 wangEditor disable/enable（不复刻 LI-034 旧 readonly 失效）；模型进出均为 Quill 兼容 HTML；工具栏白名单抽为 `src/components/rich-text/editorToolbar.ts` 与 OaRichText 共用。
- [x] `widgets/UploadWidget.vue`（file-upload/picture-upload）：复用 `uploadAttachmentApi` 既有链路（`src/core/http/transfer.ts`），el-upload 自定义 http-request，不新建上传通道；picture-card 缩略图/文件链接列表两形态；disabled 隐藏上传与删除；模型形态 `{ name, fileId, url }[]` 与旧七牛外链差异如实登记（真实模板 fixture 未用到这两类 widget）。
- [x] **窄屏策略**：表格容器外包 `div.vfj-table-scroll { overflow-x: auto }`（单测断言类存在），375px 视口可横向滚动填写。
- [x] `src/flow/index.ts` 追加 `export * from './dynamic-form'`；**未引入 `vform3-builds`**（LI-045）。
- [x] 渲染层不内嵌任何 HTTP 调用；全部文件 ≤400 行、颜色走令牌、注释中文。

### 3.2 widget 支持矩阵（实现与 registry 一致，单测覆盖）

| 状态 | widget 类型 | 本卡处理 | 单测 |
|---|---|---|---|
| mapped（字段） | input / textarea / number / radio / checkbox / select / date / date-range（含 `daterange`）/ switch / rate / slider / color / cascader | FieldWidget 分支渲染 | mixed fixture 挂载断言 + daterange 别名用例 |
| mapped（无表单项） | static-text / text / html-text / divider | FieldWidget 展示分支 | scaffold 标题文案断言 |
| mapped（展示增强） | alert / info / error | el-alert 真实分支（warning/info/error） | 3×el-alert 用例 |
| mapped（容器） | table / table-cell / grid / grid-col / tab / tab-pane / card | WidgetNode 递归分发 | scaffold/mixed 挂载 + colspan 用例 |
| mapped（本卡新增） | rich-editor / file-upload / picture-upload | RichEditorWidget / UploadWidget | 组件级（rich/upload 框架集成） |
| gap（醒目占位） | sub-form / time / time-range / button(functions) | unsupported 占位提示；button 仅展示 | slot 占位用例覆盖占位路径 |
| unsupported | slot | 醒目 unsupported 占位 | `未支持的 widget 类型: slot` 用例 |

### 3.3 fixture 验证素材

- [x] `tests/unit/flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json`：旧仓 `frontend/src/views/performance/v2/templates/kpi-adjustment-v1-scaffold.json` 原样拷贝（与 POC `scaffold-sanitized.json` 字节一致）。
- [x] `tests/unit/flow/dynamic-form/fixtures/mixed-v1-style.json`：POC 合成混合样本（radio/number/select/date/checkbox/textarea/static-text + colspan/rowspan + formConfig 全键）。

### 3.4 已知行为边界（如实登记，不算缺陷）

- 真实业务 formJson 高度收敛：widget 仅 `type/id/options`，options 仅 `name/textContent`（`docs/phase0-flow-and-vform.md:494-500`）；adapter 与渲染器以该契约为主场景。
- 旧 bundle 文件上传走七牛/又拍云 SDK，新实现改走后端统一上传通道；真实模板未使用这两类 widget，模型形态差异不构成契约破坏。
- `html-text` 沿用 `v-html` 渲染（模板文档来自内部可信模板库，与旧 bundle 行为一致；lint warning 与既有 InfoDetailView 同类）。
- `classifyScoreForm` 的 `hasMissing` 为旧代码中只写不读的死标志（D17 总则剔除，行为零变化）。
- `useFieldCtrl` 登记对象的 `disabled` 初值取基础禁用态快照（global/options），此后作为 API 禁用专用通道；有效禁用 = globalDisabled || options.disabled || ctrl.disabled。

## 四、公共层结构调整（经 Owner 拍板）

- [x] `quillCompat.ts` 由 `src/modules/info/components/` 移入公共层 `src/components/rich-text/`（git mv 保历史，函数零改动，仅文件头补迁移说明）；
- [x] 同步更新引用：`src/modules/info/components/OaRichText.vue`、`tests/unit/modules/info/info-pure.spec.ts`（全仓仅此 2 处引用）；OaRichText 工具栏白名单抽为 `editorToolbar.ts` 共享；
- [x] info 模块其余文件零改动；info 既有单测全绿（94 个测试文件全过）。

## 五、交付物③：绩效共享基础（`src/modules/performance-shared/`）

逐文件对照旧源码移植、行为零改动（纯前端缺陷按 D17 总则修复并注明）；本目录无路由、无页面。

| # | 旧文件（只读，行数） | 新仓去向 | 状态 |
|---|---|---|---|
| 1 | `performance/shared/performanceStatus.js`（372） | `performanceStatus.ts` | [x] |
| 2 | `performance/shared/assessmentRule.js`（307） | `assessmentRule.ts` | [x] |
| 3 | `performance/shared/scoreDisplayHelper.js`（67） | `scoreDisplayHelper.ts` | [x] |
| 4 | `PerformanceEmptyState.vue`（69） | `components/PerformanceEmptyState.vue` | [x] |
| 5 | `PerformanceStatusTag.vue`（36） | `components/PerformanceStatusTag.vue` | [x] |
| 6 | `v2/shared/resultReasons.js`（362） | `resultReasons.ts` | [x] |
| 7 | `v2/shared/periodDiscovery.js`（402） | `periodDiscoveryTypes.ts` + `periodDiscovery.ts`（400 行门禁拆分） | [x] |
| 8 | `v2/shared/periodDiscoveryEntryClass.js`（90） | `periodDiscoveryEntryClass.ts` | [x] |
| 9 | `v2/shared/periodDiscoveryMixin.js`（605） | `periodDiscoveryState.ts` + `usePeriodDiscovery.ts` + `useHandlingTypeSwitch.ts`（composable 改写，三文件拆分） | [x] |
| 10 | `v2/shared/scorePreview.js`（137） | `scorePreview.ts` | [x] |
| 11 | `v2/shared/scoreFormValidation.js`（399） | `scoreFormValidation.ts` | [x] |
| 12 | `v2/shared/validation.js`（265） | `validation.ts` | [x] |
| 13 | `v2/shared/orgCascaderTree.js`（59） | `orgCascaderTree.ts` | [x] |
| 14 | `v2/shared/HandlingPeriodTypeSwitch.vue`（213） | `components/HandlingPeriodTypeSwitch.vue` | [x] |

核对要点（旧源码行号口径见任务卡 §3.3 表格，逐项已对照移植；差分单测见七）：

- [x] #9 接口适配（行为等价，汇报注明）：旧 mixin 内部 `import { discoverPeriods } from '@/api/performanceV2/schemeApi'`——新仓该 api 模块归 T-0037+ 交付，composable 改为**必填注入**（`discover` 参数），页面传自身 api 函数；路由依赖同理经 `route` 参数注入（页面传 `useRoute()`）；本卡未新增任何业务接口。
- [x] #9 `_applyingSwitchPin` 非响应式标志改闭包布尔（旧未在 data 声明挂实例，行为等价）。
- [x] #14 六-9 修复口径：新增可选结构化 prop `unavailableKind`（'authority'/'other-type'），未传时保持旧文案全等比较行为，props 契约向后兼容。
- [x] #4/#5/#14 element-ui 图标字体类/组件 → Element Plus（Warning/Clock/DocumentDelete/InfoFilled；el-radio-button label→value、el-radio-group @input→@change、el-select :value→:model-value）。
- [x] #4/#5/#14 硬编码色改令牌（--perf-muted-title/--perf-neutral-text/--perf-empty-icon/--perf-warning-hint）。
- [x] `vformDocumentAdapter` 归动态表单层，不在本目录重复放置（任务卡 §3.3）。
- [x] 单测：`tests/unit/modules/performance-shared/` 83 例差分用例（状态机决策表/考核规则校验与列配置/年度等级拼接/冻结算式边界/错误原因谓词与文案兜底/周期发现三入口与 fail-closed/entryClass 路由表/composable 权威钉死与类型切换 seq 守卫/KPI 校验投影/org 树归一/方案校验全覆盖边界）。

## 六、新发现旧代码疑似问题（只登记上报，不擅改 `docs/legacy-issues.md`）

1. `frontend/src/views/stat/charts/PieChart.vue:43`——`getRandomColor` 内引用未定义的 `_this`，随机色重复时抛 ReferenceError（LI-118 随机色缺陷的崩溃级表现；新封装以令牌确定性色盘替代）。
2. `frontend/src/views/stat/charts/BarChart.vue:7,11-12`、`PieChart.vue:6,10-13`——Array 类型 props 用 `default: []` 字面量而非工厂函数（Vue2 无效默认值）。
3. `frontend/src/views/performance/subordinatePerformanceMangement/Result.vue:166`——`import * as echarts from "echarts"` 全文件无使用，死导入；:305 `charts: ""` 死状态。
4. `frontend/src/views/performance/charts/LineChart.vue:33`、`BarChart.vue:38`——固定全局 DOM id 初始化 echarts，同页多实例互绑；组件不 watch props，依赖父级自增 `:key` 重建。
5. `frontend/src/views/performance/charts/LineChart.vue:79`——yAxis `min: 60` 硬编码，低于 60 分数无法呈现；:92 `animationEasing` 配置位置无效。
6. `frontend/src/views/performance/shared/assessmentRule.js:302-307`——`RESULT_FIELD_MAP` 仅存在于注释，从未定义/导出（注释性死代码，未移植）。
7. `frontend/src/views/performance/v2/shared/periodDiscoveryMixin.js:380,456,515`——`this._applyingSwitchPin` 未在 data 声明直接挂实例（非响应式；composable 改为闭包标志，行为等价）。
8. `frontend/src/views/performance/shared/PerformanceEmptyState.vue`、`PerformanceStatusTag.vue`——旧库中当前零页面引用（任务卡仍要求移植，供 T-0037~T-0041 使用）。
9. `frontend/src/views/performance/v2/shared/HandlingPeriodTypeSwitch.vue:99-107`——以 `unavailableText` 文案全等比较判定"另一类型不可用"状态，文案改动会静默改变逻辑分支（新组件改为显式结构化 prop 判定，对外 props 契约保持）。
10. `frontend/src/views/performance/v2/shared/scoreFormValidation.js:339-344`——`writeOneDocumentTotal` 只要 widgetRef 存在即置 `wrote=true`，实际未写入也报成功（移植保持行为等价，仅登记）。
11. POC 渲染层三处生产化缺陷（非旧系统问题，本卡修复）：容器嵌套不渲染（POC 四容器组件仅渲染 FieldWidget 子级）、`daterange` 别名漏判、`disableWidgets` 疑似无 DOM 生效（见三）。

## 七、验证命令与结果

- [x] `cd D:/hf-project/oa-worktrees/oa-web-T-0035 && pnpm install`（已完成，exit 0）
- [x] `pnpm verify`（typecheck / lint / format:check / check:colors / test:unit / build）退出码 0
- [x] `pnpm vitest run tests/unit/flow/dynamic-form tests/unit/components/charts tests/unit/modules/performance-shared` 定向复跑：8 个测试文件 119 用例全过，exit 0
- [x] 构建产物体积报告：echarts 按需引入增量列入汇报（基线 5207KB ↔ 交付 5236KB，详见汇报说明）
