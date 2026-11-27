# 开发规范、组件复用与换皮定制指南（第 3 册）

> **文档定位**：宏发路桥 OA 网页前端（`oa-web`）的日常研发实操手册，涵盖新增页面/流程表单标准作业规程（SOP）、上线前五大编码防御铁律、Rule-of-Three 克制复用边界（已沉淀底座清册 + 9 份异构自治反例表）以及双企业主题与新增第三套主题的完整换皮实战指南。  
> **数据核验基准**：全部文件路径、函数签名、令牌变量名与反例差异均逐一核对自本仓 `src/`、`eslint.config.mjs`、`scripts/check-hardcoded-colors.mjs` 与 `scripts/check-hardening-gates.mjs`。

---

## 第一部分：日常开发与新增页面 / 流程表单 SOP

### 1.1 标准目录组织与路由注册

#### 常规业务模块标准目录结构

```text
src/
  api/<domain>/
    index.ts             # 强类型接口函数（必须声明精确请求与响应泛型）
    types.ts             # 请求/响应 DTO 接口定义（严禁 any / Record<string, unknown>）
  modules/<domain>/
    routes.ts            # 模块路由表，统一在 src/app/router.ts 展开聚合
    types.ts             # 视图表单与筛选状态类型
    views/
      *View.vue          # 路由页面入口（单文件 <= 400 有效行）
    components/
      *Dialog.vue        # 模块内专属弹窗/子面板（严禁跨越模块直接被他人导入）
    composables/
      use*.ts            # 状态管理、接口编排、交互副作用
      *Pure.ts           # 纯函数：校验、格式化、初始表单工厂、金额/时长计算（优先单测）
```

#### 路由与权限接入规范

1. **下钻详情/配置路由必须挂载父级菜单权限守卫**：未独立配置在左侧后台菜单中的详情页、编辑页与子配置页，必须在 `routes.ts` 中接入 `src/core/permission/parentMenuAuthGuard.ts` 的 `createParentMenuAuthGuard(['/父菜单路径'])`。该函数直调 `isMenuRouteAuthed`（跳过白名单短路且要求 `state === 1`），无权限时自动跳转 `/auth/noauth`。
2. **按钮级权限统一收口**：模板中使用 `v-permission`，脚本中使用 `usePermission()`（`src/core/permission/index.ts`），权限码与后端 `@RequiresPermissions` 及旧系统严格一致。

### 1.2 `src/api/` 强类型防腐层开发规范

1. **严禁页面/组件直调 `axios` 或 `@/core/http`**：`eslint.config.mjs` 机器强制一切 HTTP 调用封装在 `src/api/**`。
2. **显式响应泛型零 `unknown`**：`scripts/check-hardening-gates.mjs` 规则 5（`api-unknown`）通过 TypeScript AST 拦截任何裸调用（如 `http.get('/xxx')`）以及 `Promise<unknown>` / `ApiResult<unknown>`。
   - 无返回值写接口使用公共空响应类型 `OaEmptyResult`；
   - 分页查询使用公共 `PageInfo<T>`；
   - 标准流程单 CRUD 优先使用 `createFlowFormApi`（四泛型 `<TInfo, TSavePayload = TInfo, TSaveResult = FlowSaveResult, TSubmitResult = TSaveResult>`：依次为详情响应、保存/提交载荷、保存响应与提交响应）；
   - 保留旧系统请求契约：`token` 请求头（非 `Authorization`）、`showError` / `skipInterceptor` / `preserveResultError` 三开关原样兼容。
3. **强制登记债务锚点与接口清单**：新增或修改 `src/api/**` 导出请求函数时，须同步维护对应业务域号段（`100~699`）的 `@backend-debt(BD-xxx)` / `@security-debt(SEC-xxx)` 注释及第 6 册《后端历史坏设计全景清算与新 REST 契约重写蓝图》接口台账，确保 `pnpm check:anchors`（`--strict`）0 违规。

### 1.3 新增流程表单标准 SOP

新建或改造 77 张流程表单中的任一表单，统一遵循「**独立 `View + Composable + Pure` + 公共 `FlowShell`**」范式：

1. **外壳与三页签**：页面根部使用 `FlowShell.vue`（`src/flow/components/FlowShell.vue`），自动获得页头状态徽标、表单/流程图/流程日志三页签、右侧章节进度轨、吸底动作栏、三大审批弹窗与反馈报错入口。
2. **六状态机与动作编排**：在 Composable 中调用 `useFlowState`（`src/flow/composables/useFlowState.ts`）计算 `isH` / `isFormEdit` / `isOprate` / `isCancel` / `isRecall` / `isAdmin`，再配合 `resolveFlowActions` 与 `useFlowActionController` 驱动保存、提交、办理、退回、撤回、撤销与打印动作。
3. **单份字段定义多态渲染**：使用 `FlowFieldGrid.vue` 渲染编辑/只读双态字段，**严禁写无参 `v-model="form"`**（触发 ESLint `vue/no-restricted-syntax` 报错），必须采用单向绑定配合写回事件：

```html
<!-- 正确范式：单向 :model-value 配合 @change 单键写回 -->
<FlowFieldGrid
  :fields="basicFields"
  :model-value="form"
  :is-form-edit="flowState.isFormEdit"
  @change="onFieldChange"
/>
```

4. **章节进度与标题收敛**：复用 `src/flow/utils/flowProgress.ts` 的 `hasFlowFieldValue`、`requiredStatus`、`optionalStatus`、`missingOf` 计算各分节填写状态；只读界面标题去多余下划线使用 `formatDisplayWfTitle`（仅限展示层，严禁篡改提交给后端的 `wfTitle` 拼接协议）。

### 1.4 编码质量与五大防御铁律（零容忍红线）

#### 铁律 1：逻辑与视图分离，单文件严守 400 有效行

- 业务计算、联动校验、初始表单构造与载荷拼装全部抽入 `composables/` 或 `*Pure.ts` 纯函数；
- `eslint.config.mjs:107-118` 强制 `src/**/*.{ts,vue}` 单文件不超过 **400 有效行**（跳过空行与注释）；拆分必须按自然职责（视图 / 编排 / 纯函数 / 子弹窗），禁止机械碎拆，严禁使用注释指令规避检查。

#### 铁律 2：防御后端 `Jackson2Object` 全局 `null -> ""` 隐形陷阱

后端全局 Jackson 配置将所有 JSON `null` 值序列化为空字符串 `""`。以下两类常见写法会静默引发线上 Bug：

```ts
// 反例（危险）："" 被 Number() 静默转成 0，且 ?? 不会对 "" 触发兜底！
const amount = Number(row.amount)       // row.amount === "" -> 0
const days = row.days ?? 30             // row.days === "" -> ""
const date = new Date(Number(row.ts))   // row.ts === "" -> 1970-01-01

// 正例（推荐）：统一复用 src/core/utils/valueGuards.ts 与 dateFormat.ts
import { isEmptyScalar, isPositiveInteger, isNonNegativeInteger } from '@/core/utils/valueGuards'
import { formatDateYmd, isPageJumpOk } from '@/core/utils/dateFormat'

const amount = isEmptyScalar(row.amount) ? null : Number(row.amount)
const displayDate = formatDateYmd(row.ts, '—')
```

#### 铁律 3：弹窗重开与 `route.query` 切换全字段重置 + 请求序号防竞态

- 新增/编辑弹窗打开或路由查询参数切换时，严禁使用 `Object.assign(form, partialDefaults)` 做局部覆盖（极易残留上一条记录的主键 ID、明细行或附件列表）。
- 必须提供纯函数 `createInitialForm()` 全量重置全部状态字段；异步拉取详情时使用递增序号 `const seq = ++requestSeq` 拦截过期响应覆盖（参见 `OaBuildProjectSelectDialog.vue:152-175`）。

#### 铁律 4：严禁内联弹窗挂载与未净化 `v-html`

- **内联弹窗禁令**：全仓严禁 `:append-to-body="false"` 或 `appendToBody: false`（`check:hardening` 规则 2），彻底杜绝 SPA 切路由卸载时 Element Plus 触发 `parentNode` 空指针锁死 `<router-view />`；对应单测面向 `document.body` 或组件实例断言。
- **富文本安全闭环**：
  - 只读渲染富文本 `v-html` 必须经 `@/core/utils/sanitizeHtml` 的 `sanitizeHtml(...)` 净化（`check:hardening` 规则 3；内部自动剥离 `<script>`/`<iframe>`、`on*` 事件、全局 `id` 防 DOM Clobbering、`style url()` 外带、残留 `?token=` 查询参数，并将受保护 `/dlid/{id}` 图片转为 `data-file-id` 交由 `useProtectedRichHtmlHydrator.ts` 经 Header 鉴权水合为 `blob:` URL）。
  - 可编辑富文本统一接入 `src/components/rich-text/useSafeWangEditor.ts`：**`<Editor>` 严禁绑定 `v-model`**，仅由 `defaultHtml` 初始化并通过单通道 `syncFromModel` 同步，加载前经 `toSafeWangEditorHtml`（`quillHtmlToWangEditorHtml(..., { wrapTopLevelMedia: true })` + `sanitizeHtml`）规整顶层裸行内节点与裸 `<img>`，卸载时经 `safeDestroyEditor` 失焦清选区并主动取消 wangEditor 5.1.23 残留的 `onDOMSelectionChange` 与 `changeToolbarState` 防抖定时器。

#### 铁律 5：敏感隐私只读脱敏与浏览器平台解耦

- **敏感字段只读展示**：身份证号、银行卡号、手机号、薪资等只读表格列与详情字段统一使用 `src/components/sensitive/OaSensitiveText.vue`（支持 `idCard` / `bankCard` / `phone` / `salary` 四类掩码与授权按需点击显隐，路由或值变化自动复位，打印生命周期自动同步明文，**严禁绑定任何编辑表单或查询栏 `v-model`** 污染入库数据）。
- **平台宿主 API 零直调**：业务层与接口层严禁直调 `window.open`、`window.print`、`localStorage`、`sessionStorage`、`document.cookie`、`document.title`、`URL.createObjectURL` 及 `<a download>`，持久化存储统一调用 `src/core/storage` 导出的 `swStorage`（底层由 `src/core/platform/storage.ts` 注入动态解析器），其余跨端能力统一调用 `src/core/platform/` 导出的 `sessionTempStorage`、`saveBlob`、`openProtectedFilePreview`、`openAppRoute`、`openExternalUrl`、`useProtectedFileObjectUrl`、`printWithFallback`、`setPageTitle`、`navigateBack`（受 ESLint 与 `check:hardening` 规则 9 双重守卫）。

---

## 第二部分：Rule-of-Three 克制复用边界

### 2.1 三项克制复用原则

1. **三处同构准入**：仅当跨模块重复代码达到 **≥ 3 处、三方契约（新前端 ↔ 旧前端 ↔ 后端）真正同构且变更同频**（或同域纯技术基础设施逐字拷贝）时才下沉公共底座。
2. **严格分层单向流**：同时被 `src/api/**` 与 `src/modules/**` 消费的工具函数必须落位 `src/core/utils/`，严禁为了复用制造反向依赖。
3. **拒绝黑盒抽象**：严禁发明「黑盒 JSON 万能表单配置引擎」或用 `if (scene === 'a' | 'b')` 硬塞两套完全不同后端接口的大一统上帝弹窗。2 处业务演进独立的同名组件必须保持模块自治。

### 2.2 全站已沉淀公共底座与业务组件清册（100% 实盘路径）

#### A. 通用业务组件库（`src/components/`）

| 组件 / 组合式真实路径 | 核心职责与使用场景 |
|---|---|
| `src/components/index.ts` | 通用组件聚合导出入口（具名导出 `BrandMark`、`OaSearchBar`、`OaTable`、`OaDialog`、`OaDictSelect`/`useDict`、`OaOrgTree`/`OaOrgSelectDialog`、`OaStaffPickerDialog`、`OaAttachmentUpload`、`OaChart`/`chartPalette`/`chartPresets`、`quillCompat`、`FeedbackDialog`/`useFeedbackForm`、`BrandBridgeArt`、`OaCheckCardGroup`/`sealShape`；其余组件按子路径直导） |
| `src/components/search-bar/OaSearchBar.vue` | 列表页统一查询筛选栏（支持默认筛选插槽与 `#extra` 扩展槽、回车触发查询；props 为 `showReset`/`searchLoading`/`searchText`/`resetText`，事件为 `search`/`reset`） |
| `src/components/table/OaTable.vue` | 统一标准分页表格（支持 `list`/`data` 双数据入参、`#toolbar-left`/`#toolbar-right` 工具栏、加载态、空态、分页器、`comfortable`/`compact` 双行高密度与 `.table-body` 窄屏横向滚动收敛） |
| `src/components/dialog/OaDialog.vue` | 统一标准弹窗外壳（默认 `appendToBody: true`、`destroyOnClose: true`、`closeOnClickModal: false`，提供 `#header`/默认/`#footer` 插槽与确认加载态/取消按钮） |
| `src/components/dict/OaDictSelect.vue` + `src/components/dict/useDict.ts` | 字典下拉组件与缓存查询 Composable（支持 `source: 'sm' \| 'custom'` 系统/自定义字典源、`entId` 分桶缓存与并发去重、`number \| string \| null` 归一化回显及 `readonly` 纯文本态） |
| `src/components/org/OaOrgTree.vue` + `src/components/org/OaOrgSelectDialog.vue` | 组织机构树面板（支持关键字过滤、停用机构切换与 `excludeVirtual` 透传）与基于 `OaDialog` 封装的部门单选弹窗（开关自动重置选中态） |
| `src/components/staff/OaStaffPickerDialog.vue` | 全站统一选人弹窗（支持单选/多选、已选标签与本页全选、左侧机构树联动、`hasUser`/`validOnly` 筛选与手机号脱敏展示） |
| `src/components/attachment/OaAttachmentUpload.vue` | 统一附件多选上传与列表组件（props 为 `modelValue`/`readonly`/`disabled`/`uploadTip`/`title`，事件为 `upload-success`/`delete`/`preview`/`download`；经 `openProtectedFilePreview` 零 `?token=` 打开在线预览与免登下载页，打印自动隐藏上传/删除操作） |
| `src/components/project/OaBuildProjectSelectDialog.vue` | **仅限施工立项阵营**项目选择弹窗（`POST /project/build/page` + `GET /project/build/listRegistrant`，通过 `visible`/`secondColumn`/`queryMode`/`flag`/`selectedProjectId`/`showReset` 受控适配 `projectCode` / `projectCateName` 与 5 键/11 键查询，内置递增序号防竞态） |
| `src/components/charts/OaChart.vue` + `chartPalette.ts` + `chartPresets.ts` | ECharts 按需封装组件（`bar`/`line`/`pie` + Canvas/SVG、`ResizeObserver` 自适应）、令牌化色盘/暗色饼图标注引擎与常用柱/折/饼图预设（内置 `escapeHtml` Tooltip 转义兜底与主题切换自动重绘） |
| `src/components/rich-text/useSafeWangEditor.ts` + `quillCompat.ts` + `editorToolbar.ts` + `useProtectedRichHtmlHydrator.ts` | wangEditor 5 单通道安全驱动与安全销毁、基于 DOMParser 的 Quill `ql-*` 双向兼容转换、工具栏白名单与受保护 `/dlid/` 图片 Blob 水合器 |
| `src/components/sensitive/OaSensitiveText.vue` | 敏感隐私字段只读脱敏组件（`idCard` / `bankCard` / `phone` / `salary`，导出纯函数 `maskSensitiveValue`，联动打印生命周期且路由/值变化自动复位） |
| `src/components/form/OaCheckCardGroup.vue` + `sealShape.ts` | 多选卡片组（`v-model` 兼容 `(string \| number)[]`，内置圆/方/椭圆印章图标、空态提示与只读胶囊态）与 `resolveSealShape` 印章形制映射纯函数 |
| `src/components/FeedbackDialog/FeedbackDialog.vue` + `useFeedbackForm.ts` | 双模式问题报错（6 枚快捷标签 + 可开关脱敏诊断上下文）/ 优化建议弹窗（默认不附带报错栈），支持 `initialMode`/`routePath`/`flowContext` 与 `createInitialForm()` 重开全字段重置 |
| `src/components/BrandMark.vue` + `src/components/brand/BrandBridgeArt.vue` | 企业品牌徽标（`logoUrl` 失败自动回退斜体红字 `HF` 字标，支持 `md`/`lg`）与双塔斜拉桥矢量插画（支持 `variant: 'login' \| 'hero'` 登录/首页双模式、`--art-*` 日夜令牌联动与 `visibilitychange` 后台暂停动画） |

#### B. 跨层纯函数、权限与流程公共底座

| 底座真实路径 | 核心导出与职责 |
|---|---|
| `src/core/utils/valueGuards.ts` | `isPositiveInteger`、`isNonNegativeInteger`、`isNonblankString`、`trimToNull`、`trimToEmpty`、`isEmptyScalar`、`isPeriodIdentity`（全面防御后端 `null -> ""`） |
| `src/core/utils/idempotencyKey.ts` | `generateIdempotencyKey()`：统一收敛全仓 10 处副本的 RFC 4122 UUID v4 三级降级幂等键生成器（`crypto.randomUUID` → `crypto.getRandomValues` → 兜底） |
| `src/core/utils/dateFormat.ts` | `pad2`、`formatDateSafe`、`formatDateText`、`formatDateYmd`、`toDateInputValue`、`isPageJumpOk`（安全解析 10/13 位时间戳与日期串，拦截空串误转 `1970-01-01`） |
| `src/core/utils/sanitizeHtml.ts` + `escapeHtml.ts` | 无第三方依赖的原生 `DOMParser` HTML 净化器与实体转义纯函数 |
| `src/core/utils/safeArray.ts` + `safeRedirect.ts` | 数组空值安全守卫（防御后端空串替代空数组）与登录回调 `redirect` 开放重定向清洗 |
| `src/core/permission/parentMenuAuthGuard.ts` | `createParentMenuAuthGuard`：统一收敛 7+ 业务模块路由表的父级菜单权限继承守卫 |
| `src/flow/utils/flowProgress.ts` | `hasFlowFieldValue`、`formatDisplayWfTitle`、`requiredStatus`、`optionalStatus`、`missingOf`（统一收敛 8 个流程子模块 / 9 份进度文件的进度推导与标题收敛逻辑） |
| `src/modules/performance-shared/index.ts` | 绩效域共享聚合出口：重导出 `valueGuards`/`idempotencyKey`，沉淀 `periodDiscovery.ts`（`formatHandlingPeriodLabel` / `formatPeriodSuffixLabel` / `formatPeriodPrefixLabel`）、`previewAuthority.ts`、`snapshotDocument.ts`、`usePreviewExecuteCommand.ts`、`protocolHelpers.ts`、`resultEnvelope.ts` 与三只绩效公共小部件 |

### 2.3 异构自治反例表（9 份真实文件为何严禁强行合并）

以下 9 份组件与纯函数文件表面名称相似，但经三方源码穿透核实，其后端契约、业务语义或运行上下文存在本质异构。它们是 **Rule-of-Three 克制复用红线**的权威反例，后续迭代严禁强行抽成共享上帝组件：

| 序号 | 保持自治文件真实路径 | 对照组与精确异构原因（三方源码实证） | 为何严禁强行合并 |
|---:|---|---|---|
| **1** | `src/modules/financial/components/InvoiceDetailDialog.vue` | 财务发票验真域：承接 `InvoiceController.java` 实时税务/OCR 查验的**瞬态 DTO**；仅二态标签（`success`/`danger`，落实 `LI-091`），无人工核验流程态 | 与序号 2 分属不同实体与业务流，合并必然引入 `if (scene === 'reimburse')` 污染 |
| **2** | `src/modules/flow/reimburse/components/InvoiceDetailDialog.vue` | 报销审批流程域：承接 `ReimbursementInvoices.java` **入库明细发票实体**；独有顶部 `<el-alert v-if="invoice.manualVerificationRequired">` 人工核验告警横幅与三态映射（`warning` / `success` / `danger`）及 `verificationResultMsg` 兜底 | 审批人核验视角与实时查验视角独立演进，保持模块自治最清晰 |
| **3** | `src/modules/signature/components/SignFlowDetailDialog.vue` | 电子签章管理台账：按已知 `signFlowId` 调 `POST /esignFlow/signFlowDetail`；`wfInstName` 渲染为可点击 `<el-link>` 并上抛 `@open-flow` 跳转关联 OA 审批单（落实 `LI-104-②`） | 查询协议与导航交互高度绑定台账宿主 |
| **4** | `src/modules/flow/hr-staff/components/entry-contract-sign/SignFlowDetailDialog.vue` | 员工入职/合同签署流程域：父页按 `fileId` / `wfInstId` 经双路 `GET`（`signFlowDetailByFileId` / `signFlowDetailByWfInstId`）择一查询；**宿主本身就在该审批单内部**，`wfInstName` 仅纯文本回显，严禁渲染跳链以防递归自跳 | 强合会引入导航禁用开关与冗余事件，反而增加误用风险 |
| **5** | `src/modules/performance-v1/composables/useEmployeeConfigDetail.ts` | 绩效 V1 配置详情：调旧 `/performance/setting/*` 系列接口，依赖 `sessionStorage` 列表行缓存回填，等级方案只读且规则保存不发 `gradeScaleCode` | V1 与 V2 属于两代完全隔离的业务协议与权限模型 |
| **6** | `src/modules/performance-v2-settings/composables/useEmployeeConfigDetail.ts` | 绩效 V2 配置编辑器：通过必填依赖注入 `fetchDetail`/`discover` 对接 `GET /performance/appraisal/v2/employee-configs/{staffId}`，实施 `entryClass=CONFIG` 四重 `fail-closed` 只读闸门与跨周期类型防误填 | 强合两代状态机将破坏 V2 的严格 `fail-closed` 安全边界 |
| **7** | `src/modules/flow/admin-seal-licence/components/seal-common/CachetProjectSelectDialog.vue` | 项目章使用申请专用：调 `POST /project/build/pageProjectAndBid`（非施工立项的 `/project/build/page`），以 `bidId` 为勾选主键，回传 `ProjectAndBidItem` 供印章域回填 | **严禁并入施工立项阵营 `OaBuildProjectSelectDialog.vue`**（接口路径、分页外层结构与主键字段均不同） |
| **8** | `src/modules/flow/fin-expense/components/shared/FinExpenseBidProjectSelectDialog.vue` | 财务费用审批单专用：虽同调 `POST /project/build/pageProjectAndBid`（响应为平铺 `PageInfo`），但带独立「重置」按钮并经 `@/api/flow/fin-expense` 的 `pageBidProjectApi` 返回 `BidProjectItem` | 该接口阵营全仓仅此 2 处（未达 Rule of Three），且两域回填映射独立演化，保持自治收益更高 |
| **9** | `src/modules/licence/composables/licenceWarnPure.ts` | 证照归还预警校验：`isNonNegativeIntegerInput`（兼容别名 `isNonNegativeInteger`）面向输入框文本，使用 `/^\d+$/` 接受数字字符串 `'0'` / `'30'` | 与 `src/core/utils/valueGuards.ts` 的严格 `number` 守卫 `isNonNegativeInteger`（显式拒绝字符串）语义完全分叉，混用会导致表单校验或后端协议校验失效 |

> **补充边界说明**：除上述 9 份典型文件外，全仓同样保持自治的 2 处分化组件还包括首页轻量日程卡片/新建弹窗（`HomeScheduleCard.vue` / `ScheduleCreateDialog.vue`）与个人中心完整日历编辑弹窗（`ScheduleEditDialog.vue`），以及发文范围部门多选弹窗（`PublishInfoOrgModal.vue` / `RedHeadFileOrgModal.vue`）与系统组织架构维护弹窗（`OrgEditDialog.vue`）。同时，77 张流程表单严格拒绝黑盒 JSON 万能配置表单引擎，确保任意单据的个性化校验、子表联动与后端异构字段都能在对应模块内直观定位与独立演进。

---

## 第三部分：双企业主题换皮完整实战指南

`oa-web` 已落地两套可即时切换并持久化的正式企业主题预设——默认 **澄空浅色（`chengkong`）** 与 **星夜深色（`dark`）**，覆盖 Element Plus、wangEditor 5、ECharts 图表、全站水印与矢量品牌插画全链路，且 100% 兼容 360 极速模式低内核。

### 3.1 语义令牌架构与 `tokens.scss` 单一事实源

全站样式体系以 `src/styles/tokens.scss` 为**唯一允许声明色值的文件**（受 `scripts/check-hardcoded-colors.mjs` 机器守卫）：

1. **三层隔离约束**：
   - `src/styles/tokens.scss` 之外的任何 `.vue` / `.ts` / `.scss` / `.css` 文件中严禁出现十六进制色值、`rgb()`/`rgba()`、`hsl()`/`hsla()` 及 CSS 具名色词（显式放行 `transparent` / `currentColor` / `inherit` / `initial` / `unset` / `none`）；
   - 一切 `var(--xxx)` 引用必须来自 `src/styles/tokens.scss` 已声明令牌、Element Plus 官方 `--el-*` 命名空间或当前文件自身局部声明（动态插值如 `var(--chart-color-${i})` 也会按静态前缀核验）；
   - **全仓（包括 `tokens.scss` 本身）严禁使用 `color-mix()` 与 `@container` 容器查询**，所有浅底色、柔描边、悬停色阶均采用**预计算高对比十六进制 / `rgba` 色值**，确保 360 极速模式低内核零视觉降级。
2. **主题属性挂载规范**：
   - 主题标识挂载于根元素 `<html>` 的 `data-theme` 属性（`document.documentElement.dataset.theme`）；
   - 默认 `:root` 声明澄空浅色（`chengkong`）全部令牌（品牌主色与 6 级色阶、表面/浮层/填充、边框/分割线、文本 4 级色阶、成功/警示/危险/信息/印章/红头语义色、8 组业务分类色 `--cat-1..8` 及其 `-soft`/`-line`、圆角、阴影、动效时长、水印、顶栏/侧栏、流程框架、流程图节点、ECharts 色盘 `--chart-color-1..8`、异形屏安全区 `--oa-safe-area-*` 与桌面壳标题栏避让 `--oa-titlebar-inset-*`）；
   - `html[data-theme='dark']` 仅覆写已在 `:root` 声明的语义令牌，不引入游离变量名。暗色模式下主色与语义色 `light-3..9` 向深底板收敛、`dark-2` 提亮，彻底避免浅态按钮与标签在深色底板上发白刺眼；同时将 `--art-stars-opacity` 从 `0` 切至 `1`，驱动登录页 `BrandBridgeArt.vue` 矢量斜拉桥自动切换为星夜模式。
   - `@media (prefers-reduced-motion: reduce)` 将全部 `--motion-*` 时长令牌归零并在 `src/styles/index.scss` 全局停用过渡动画。

### 3.2 第三方组件与可视化全链路联动机制

#### 1. Element Plus 主题映射（`src/styles/element-theme.scss`）

- 使用 **`:root:root`**（特异度 `0,2,0`）将 `--el-color-*`、`--el-bg-color*`、`--el-fill-color*`、`--el-border-color*`、`--el-text-color-*`、`--el-mask-color*`、`--el-border-radius-*`、`--el-box-shadow*` 全部映射至 `tokens.scss` 语义令牌，稳定压过按需加载组件动态注入的 `:root`（`0,1,0`）默认样式。
- **暗色 Tooltip 反色修正（`DEF-P3-006`）**：Element Plus 默认 `el-popper.is-dark` 使用 `--el-text-color-primary` 作为背景色，在暗色主题下会反色为刺眼浅底；`element-theme.scss:197-208` 通过 `html[data-theme='dark'] .el-popper.is-dark` 将其统一改回 `--toast-bg` / `--toast-text` / `--line-strong` 令牌，浅色主题保持原样。

#### 2. wangEditor 5 全部 16 项 `--w-e-*` 变量映射（`src/styles/wangeditor-theme.scss`）

`wangeditor-theme.scss` 同样采用 `:root:root`（特异度 `0,2,0`）压过 `@wangeditor/editor/dist/css/style.css` 的 `:root, :host`（`0,1,0`），完整覆盖编辑器全部 16 项自定义属性，切换 `html[data-theme='dark']` 时零 JS 干预自动生效：

| 分组 | wangEditor 原生变量（共 16 项） | 映射语义令牌（源自 `tokens.scss`） |
|---|---|---|
| **编辑区（8 项）** | `--w-e-textarea-bg-color` / `--w-e-textarea-color` / `--w-e-textarea-border-color` / `--w-e-textarea-slight-border-color` / `--w-e-textarea-slight-color` / `--w-e-textarea-slight-bg-color` / `--w-e-textarea-selected-border-color` / `--w-e-textarea-handler-bg-color` | `--fill-blank` / `--text` / `--line` / `--line-soft` / `--muted` / `--surface-2` / `--blue-light-5` / `--blue` |
| **工具栏（6 项）** | `--w-e-toolbar-color` / `--w-e-toolbar-bg-color` / `--w-e-toolbar-active-color` / `--w-e-toolbar-active-bg-color` / `--w-e-toolbar-disabled-color` / `--w-e-toolbar-border-color` | `--text-2` / `--surface-2` / `--blue` / `--blue-pale` / `--text-disabled` / `--line` |
| **弹窗按钮（2 项）** | `--w-e-modal-button-bg-color` / `--w-e-modal-button-border-color` | `--fill` / `--line-strong` |

同时将 `.w-e-drop-panel`、`.w-e-select-list`、`.w-e-modal` 等浮层阴影统一绑定 `var(--shadow-2)`，并关闭代码块 `pre > code` 的白色文字投影，消除暗底重影。

#### 3. ECharts 图表运行时重绘（`OaChart.vue` + `chartPalette.ts`）

Canvas / SVG 无法直接消费 CSS 变量，因此由 `src/components/charts/chartPalette.ts` 与 `OaChart.vue` 协同完成运行时联动：
- `readChartPalette()` 经 `getComputedStyle(document.documentElement)` 读取 `--chart-color-1` ～ `--chart-color-8` 确定性色盘；
- `readChartThemeTokens()` 读取坐标轴标签（`--muted`）、轴线（`--line-strong`）、网格线（`--line-soft`）、图例文字（`--text-2`）、Tooltip 背景/边框/文字（`--card`/`--line`/`--text`）、Loading 遮罩/主色（`--mask-bg`/`--blue`）以及 `isDark`（读取 `document.documentElement.dataset.theme === 'dark'`）；
- `applyPieLabelTheme` **仅在暗色主题（`tokens.isDark === true`）下**为未显式指定颜色的饼图外部标注注入 `--text-2` 文字色并关闭描边（`textBorderWidth: 0` / `textBorderColor: --card`），浅色主题原样保留 ECharts 扇区继承色，且业务方显式配置的任何颜色永远优先；
- `OaChart.vue:253-261` 监听 `settingStore.theme` 变化，实时调用 `applyOption()` 与 `syncLoading()` 无缝重绘，且 `settingStore.setTheme()` 保证先落 DOM `dataset.theme` 再更新响应式 `ref`，确保监听回调读到的一定是新主题计算样式。

#### 4. 全站单例水印自动重绘（`src/core/watermark/index.ts`）

- `getWatermarkStyleColor()` 运行时读取 `--watermark-color`（浅色 `rgba(150, 160, 175, 0.1)` / 暗色 `rgba(200, 215, 240, 0.08)`）绘制 Canvas 平铺背景；
- `setupThemeObserver()` 通过 `MutationObserver` 监听 `document.documentElement` 的 `data-theme` 属性变化，自动调用 `refreshWatermark()` 按新令牌重绘水印，无需业务层手动刷新。

### 3.3 冷启动主题生效与生产包样式导入铁律（`src/main.ts`）

`src/main.ts` 固化了两条在 Phase 3 实网验收中踩坑验证过的关键启动顺序，后续严禁随意调换：

1. **CSS 导入顺序铁律（`src/main.ts:11-19`，防范 `DEF-P3-005`）**：
   ```ts
   import 'element-plus/theme-chalk/base.css'
   import 'element-plus/theme-chalk/el-message.css'
   import 'element-plus/theme-chalk/el-message-box.css'
   import 'element-plus/theme-chalk/el-notification.css'
   import 'element-plus/theme-chalk/el-loading.css'
   import './styles/index.scss'
   ```
   - `unplugin-vue-components` 仅自动按需引入模板中出现的组件样式；命令式调用的 `ElMessage`、`ElMessageBox`、`ElNotification`、`ElLoading` 无模板标签，若不在 `main.ts` 显式导入，生产打包后 `ElMessage` 会丢失 `position: fixed` 而在 `<body>` 底部堆叠成全宽色块。
   - `./styles/index.scss` 必须置于 Element Plus 基础与命令式样式**之后**，其内部按 `@use './tokens.scss'` → `@use './element-theme.scss'` → `@use './wangeditor-theme.scss'` → `@use './print.scss'` 顺序加载，保证主题覆写拥有最高层叠优先级。
2. **Pinia 就绪后立即冷启动主题（`src/main.ts:39-42`，防范 `DEF-P3-003`）**：
   - 在 `registerPlugins(app)` 之后、`app.mount('#app')` 之前立即调用 `useSettingStore()`，同步将持久化存储中的主题写入 `document.documentElement.dataset.theme`，确保 `/auth/login`、`/notLoginOnlineFilePreview/Index`、`/404` 等不挂载 `AppShell` 的独立路由在冷启动首帧即呈现正确的暗色/浅色主题。
   - 登出或切岗时，`src/stores/auth.ts` 调用 `useSettingStore().resetToDefault()`，仅复位内存 `ref` 与 `document.documentElement.dataset.theme` 为 `chengkong`，不主动回写 `localStorage`，避免多标签被动登出时重复污染磁盘存储。
3. **路由切场动画护栏（`src/styles/index.scss:143-161`，防范 `DEF-P3-004`）**：
   - `AppShell` 路由切场过渡 `.oa-page-*` 仅使用 `opacity`，**严禁叠加 `transform` / `filter` / `will-change`**，防止祖先元素形成新的 `position: fixed` 包含块，破坏流程页底部吸底操作栏 `.form-actionbar` 的视口定位。

### 3.4 新增第三套企业主题的 5 步实操模板

假设需要新增第三套企业主题（以深青商务浅色主题 `jade` 或高对比暗色主题 `midnight` 为例），只需严格执行以下 5 步即可实现全站 36 个模块、Element Plus、wangEditor、ECharts 与水印的零侵入联动：

#### Step 1：在 `src/styles/tokens.scss` 声明完整预计算令牌块

在 `tokens.scss` 末尾新增对应 `html[data-theme='<theme-id>']` 块，**仅覆写 `:root` 中已声明的语义令牌**，全部采用预计算十六进制/`rgba` 色值，严禁使用 `color-mix()`：

```scss
html[data-theme='jade'] {
  color-scheme: light;

  --blue: #0e7c7b;
  --blue-hover: #0a6362;
  --blue-pale: #e6f5f4;
  --pale: #e6f5f4;
  --blue-light-3: #4ea5a4;
  --blue-light-5: #7dc0bf;
  --blue-light-7: #b0dada;
  --blue-light-8: #cbe7e7;
  --blue-light-9: #e6f5f4;
  --blue-dark-2: #0a6362;
  --primary-light-2: #17a39e;
  --focus-ring: rgba(14, 124, 123, 0.16);
  /* 按需继续覆写表面、文本、侧栏、横幅、--watermark-color、--chart-color-1..8 等令牌 */
}
```

#### Step 2：在 `src/stores/setting.ts` 注册受控主题预设

扩展主题常量、`ThemePresetId` 联合类型与 `THEME_PRESETS` 清单；若新主题属于暗色系，同步扩展 `isDark` 判定集合：

```ts
export const JADE_THEME = 'jade' as const
export type ThemePresetId = typeof DEFAULT_THEME | typeof DARK_THEME | typeof JADE_THEME

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  { id: DEFAULT_THEME, label: '澄空浅色', description: '云端清朗明亮办公主题' },
  { id: DARK_THEME, label: '星夜深色', description: '低眩光深蓝石板护眼主题' },
  { id: JADE_THEME, label: '青岚商务', description: '沉稳青绿政企办公主题' }
] as const
```

#### Step 3：核对暗色极性适配点（仅当新主题为暗色系时需要）

- **Tooltip 反色**：在 `src/styles/element-theme.scss` 的 `html[data-theme='dark'] .el-popper.is-dark` 选择器组中追加 `, html[data-theme='<dark-id>'] .el-popper.is-dark`。
- **ECharts 饼图外部标注**：在 `src/components/charts/chartPalette.ts` 中将 `DARK_THEME_ATTR` 扩展为暗色主题集合 `DARK_THEME_ATTRS = new Set(['dark', '<dark-id>'])`，确保 `readChartThemeTokens().isDark` 正确识别。
- **wangEditor 与水印**：因 `wangeditor-theme.scss` 与 `watermark/index.ts` 完全基于语义令牌与 `data-theme` 变更观察器，**无需任何额外代码修改**。

#### Step 4：升级 `src/layouts/components/AppTopbar.vue` 主题切换交互

当前双主题使用单按钮 `settingStore.toggleTheme()` 切换；接入第三套及以上主题时，在 `AppTopbar.vue` 中消费 `THEME_PRESETS` 改为 `<el-dropdown>` 主题选择菜单（或在 `settingStore` 中按 `THEME_PRESETS` 索引循环切换并调用 `settingStore.setTheme(id)`），提示文案直接读取当前预设的 `meta.label`。

#### Step 5：补齐单测保护并执行全量门禁验证

1. 在 `tests/unit/styles/theme-tokens.spec.ts` 中新增对 `html[data-theme='<theme-id>']` 选择器与关键令牌的契约断言（注意保留原有 `checkbox-radius.spec.ts:16-22` 对 `--radius-checkbox` 落在 `2px～4px` 区间以及 `element-theme.scss` 映射行的既有断言，不可破坏）；
2. 在 `tests/unit/stores/` 补充 `setTheme('<theme-id>')` 持久化、非法值回退 `chengkong` 与 `resetToDefault()` 复位单测；
3. 依次运行 `pnpm check:colors` 与全量 `pnpm verify`，并在桌面（`1680` / `1280`）与 H5（`375`）三档视口目视确认登录页、列表页、流程表单页、富文本编辑区、ECharts 饼图/柱图与 `ElMessage` / `el-tooltip` 对比度达标。
