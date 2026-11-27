# 任务核对表 T-0040：绩效 V2 人事管理迁移（`/performance/*` V2 人事 7 条路由）

> 本核对表由「核对表执笔人」对照旧前端源码逐页核实编写（全部 `文件:行` 均以基准 commit 实测为准）。
> **本阶段一律不勾选**：由页面迁移代理完成开发后对照源码逐项勾选。
> 旧前端源码根：`D:\hf-project\oa\frontend`（下文路径均相对此根，行号为基准 commit 实测）。

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0040` |
| **所属阶段** | 阶段 3 · `D24` 第三层第 6 组「统计报表与绩效管理」子集 ⑤ |
| **任务分支** | `feat/T-0040-perf-v2-hr` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0040` |
| **参照的旧前端基准 commit** | `76d3468578c79a71bf2c14c58f364049fc76109a`（执笔时实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 一致） |
| **主工作区 main 起点** | `36cf51acf7d4d746ecdb5e3f9e0753883f8a4bd1`（= T-0035 squash 合入提交 `36cf51a`） |

通用事实（逐页共用，均经源码核实）：

- **周期发现**：7 页全部 `mixins: [periodDiscoveryMixin]`（`src/views/performance/v2/shared/periodDiscoveryMixin.js`），mixin 内部实际使用 `schemeApi.discoverPeriods`（`periodDiscoveryMixin.js:27,213,355`；`src/api/performanceV2/schemeApi.js:39-55`）：`GET /performance/appraisal/v2/periods/discover`，可选 query `entryClass`（及切换类型时 `periodType`）。各 api 模块自己导出的 `discoverXxxPeriods`（如 `resultQueryApi.js:66-73`）**无任何页面引用**（全仓 grep 为空）——属死导出，新仓按 T-0035 口径由页面注入自身 discover 函数即可，接口路径/参数契约不变。
- **entryClass 路由表**（`src/views/performance/v2/shared/periodDiscoveryEntryClass.js:24-55`）：本卡 7 页中 `results`/`summaries`/`progress` → `HISTORY`（:48-50），`results/publication`/`scores/withdraw`/`assignment/employee-replace`/`assignment/department-replace` → `HANDLING`（:40-44）。注意 `results/publication` 命中 HANDLING 的 `results/publication` 精确项（:40），不落入 HISTORY 的 `results` 前缀。
- **幂等键**：`src/api/performanceV2/idempotencyKey.js:10-21`——`crypto.randomUUID` 优先，兜底 Math.random UUIDv4；提交类 POST 以请求头 `Idempotency-Key` 携带（各 api 见逐页）；传输结果未知（`isUnknownResultError`，`resultReasons.js:196`）时保留原键原 body 重试。
- **错误文案机制**：各页 `*_ERROR_TEXTS` 表 + `pageErrorText/reasonOf/messageOf/isPermissionError`（`src/views/performance/v2/shared/resultReasons.js:105,141,121,159`）。
- **权限检查**：`checkCurrActionAuthed`（`src/interceptor/index.js:71-79`，读 local `authMenus.permissions`）。7 页均不在 `Constant.ignoreAuthPage` 清单（`src/Constant.js:44-51` 无 performance 路径），菜单门禁走 authMenuList 的 menuUrl 精确匹配。
- **共享层只读复用（T-0035 已合入，严禁修改）**：`usePeriodDiscovery`/`periodDiscoveryTypes`/`periodDiscoveryState`（承接 periodDiscoveryMixin）、`resultReasons`、`orgCascaderTree`、`useHandlingTypeSwitch` 与 `components/HandlingPeriodTypeSwitch.vue`、`components/PerformanceStatusTag.vue`、`components/PerformanceEmptyState.vue`；动态表单 `src/flow/dynamic-form` 的 `VFormJsonRenderer`（承接旧 `v-form-render`，旧全局注册于 `src/main.js:37-38` 本地 UMD `../lib/vform/VFormDesigner.umd.js`）。

---

## 二、员工考核结果查询（/performance/results）

### 2.1 路由与旧文件（行数）

- [x] 路由 `path: 'results'`（父级 `/performance`，`src/router/performance/index.js:85-96`）→ 完整路径 `/performance/results`；`name: 'PerfV2ResultQuery'`（`router/performance/index.js:411-412`）；`meta.label: '员工考核结果查询'`（:415）；组件注释菜单能力 `perfV2ResultQuery`（:64-65）。
- [x] 旧文件：`src/views/performance/v2/resultQuery/ResultQuery.vue`（855 行，实测）+ `resultQueryModel.js`（318 行）+ `src/api/performanceV2/resultQueryApi.js`（173 行）+ 共享 `src/api/performanceV2/directoryApi.js`（41 行）。
- [x] 组件 `name: 'PerfV2ResultQuery'`（`ResultQuery.vue:400`）；新仓目标 `src/modules/performance-v2-hr/views/ResultQueryView.vue`。

### 2.2 筛选字段与默认值

- [x] 周期下拉：仅 `periodDiscovery.items`（`ResultQuery.vue:8-24`），`selectedPeriodValue` 为 `periodType|periodKey` 拼接串（:444-450）；页面绝不按当天推断周期（:48-56 空态文案）。
- [x] 部门：el-cascader，`checkStrictly: true, emitPath: false`，值即 `orgId`（:103-113,420-426）；选项来自 `GET /sm/org/tree` 经 `toOrgCascaderTree` 转树（:521-532；`orgCascaderTree.js`）；失败仅禁用部门筛选并给可重试内联错误（:526-531,180-189）。
- [x] 员工：el-autocomplete 联想 `listStaffCandidates({ staffName, pageSize: 20 })`（:606-628），映射 `{staffId, staffName}`（:616-623）；选中才置 `staffFilterId`，清空输入即清筛选（:629-640）。
- [x] 结果状态：下拉选项 `RESULT_QUERY_STATUS_FILTER_OPTIONS`——全部状态标签去掉 `INVALIDATED`（`resultQueryModel.js:83-87`，理由注释 :77-82）。
- [x] 个人等级：文本输入**精确匹配**，`normalizeGradeInput` trim 后为空则整个参数不发（`resultQueryModel.js:301-304`；`ResultQuery.vue:602-605`）；无等级目录，不得改为下拉。
- [x] 总分排序：`sortValue` 默认 `RESULT_QUERY_SORT.DEFAULT`（:431）；闭枚举 `DEFAULT/WEIGHTED_RAW_SCORE_ASC/WEIGHTED_RAW_SCORE_DESC`（`resultQueryModel.js:65-69`；api `SORT_ENUM` `resultQueryApi.js:26-30`），**DEFAULT 通过省略 sort 参数表达**（api :109-115）。
- [x] 默认 `pageSize: 10`（:406）；任一筛选变更都回第 1 页重查（:583-585 注释与实现）；重置按钮恢复全部默认（:641-648）。

### 2.3 状态机与汇总口径

- [x] `RESULT_QUERY_STATUS` 11 态（`resultQueryModel.js:19-31`）；`STATUS_LABELS`（:33-44，`CALCULATED_PENDING_PUBLICATION→已计算待发布` 等）；`STATUS_TAG_TYPES`（:46-57）；未知态兜底 `resultQueryStatusLabel/TagType`（:306-313）。
- [x] 行分类 `ROW_VIEWS = { UNPUBLISHED, PUBLISHED }`（:14-17），按服务端 `published === true` 判定（`classifyResultRow` :186-189）。
- [x] `INVALIDATED` 行为缺席行永不渲染（`isAbsentResultRow` :181-183；`resultRowDisplay` :263-268 返回 null 过滤，`ResultQuery.vue:694-696`）。
- [x] 未发布行只显示：身份/周期/状态/版本与已持久化计算分（`unpublishedRowDisplay` :206-226）；发布行含考核人评分/部门联动（剥离互评键 `MUTUAL_KEYS` :89-94,116-124）/综合参考/publishedAt（`publishedRowDisplay` :234-260）；服务端 `mappedScore` 兼容字段一律丢弃（:202-204,232 注释）。
- [x] 列表分页信封严格校验（page 须等于请求页、hasNext 不空转等，`parseResultQueryListEnvelope` :134-160）；详情信封须正整数 `resultId`（:166-175）。
- [x] `resultVersion` 为不可变内容版本仅展示（`ResultQuery.vue:291`）；`resultRowVersion` 是并发根版本、从不作写 `expectedVersion`（`resultQueryModel.js:8-11` 文件头注释）。
- [x] 详情弹窗双形态：UNPUBLISHED 提示文案三档（`unpublishedHint` `ResultQuery.vue:451-459`）+ 总分/等级/系数；PUBLISHED 另有发布时间、考核人评分表（displayName/weight/totalScore，:317-324）、部门联动（linked/orgName/finalGrade/coefficient，:326-334）、综合参考（value/displayValue/formula，:336-343）。

### 2.4 按钮与权限码

- [x] `canRead = checkCurrActionAuthed('perf:result:read')`（`ResultQuery.vue:481`）；无权限整页 `el-result` 无访问权限（:27-33）。
- [x] 操作列「查看详情」仅对当前列表返回的 `resultId` 开放（:719-728）；周期错误态「重新发现周期」、列表错误「重试」、空态「重置筛选」（:78,89,95）。
- [x] 本页无导出、无任何写操作、无幂等键。

### 2.5 接口清单（方法、完整路径、参数逐个）

- [x] `GET /performance/appraisal/v2/periods/discover`（经 mixin → `schemeApi.js:39-55`；本页 entryClass=`HISTORY`）。
- [x] `GET /performance/appraisal/v2/results`（`resultQueryApi.js:91-142`）：query `periodType,periodKey`（必发）+ `staffId?`（正整数，0/负数客户端拒绝 :123-128）+ `orgId?`（正整数 :129-134）+ `status?`（非空才发 :102-104）+ `grade?`（trim 后非空才发 :105-108）+ `sort?`（闭枚举、DEFAULT 省略 :109-115）+ `page,pageSize`；`preserveResultError: true, showError: false`。
- [x] `GET /performance/appraisal/v2/results/{resultId}`（`resultQueryApi.js:155-166`）：路径参数仅正整数（:156-158 拒绝），无其他参数。
- [x] `GET /sm/org/tree`（`directoryApi.js:9-13`）：无业务参数，取 `response.data`。
- [x] `GET /staff/base/page`（`directoryApi.js:21-34`）：参数 `pageNo`（默认 1）,`pageSize`（默认 8，本页传 20）,`staffName`（关键词）,`state: 1`,`deleteMark: 0`,`valid: 0`,`hasUser: true`——**`valid: 0` 为旧契约原样保留，不得"修正"**。

### 2.6 幂等键与版本冲突语义

- [x] 无写接口 → 无幂等键、无乐观锁；冲突类 reason 走 `RESULT_QUERY_ERROR_TEXTS`（`ResultQuery.vue:384-393`：PERF_PERIOD_REQUIRED/PERF_INVALID_PERIOD/PERF_PERIOD_NOT_FOUND/PERF_PERIOD_SELECTOR_INVALID/PERF_EMPLOYEE_ASSESSMENT_DISABLED/PERF_RESULT_NOT_FOUND/PERF_FORBIDDEN/PERF_DATA_SCOPE_DENIED）。
- [x] 竞态守卫：`listRequestSeq`（:409,664,692,701）/`detailRequestSeq`（:436,731,740,749）丢弃陈旧响应；周期切换 `resetListSurface` 清列表+详情全部态（:555-567）。
- [x] 分类错误态：`isResultQueryDeniedError` → 无权限块（:706-710）；`isResultQueryPeriodError` → 周期失效块+重新发现（:711-715）；其余 `listError`（:716）。

### 2.7 导出与下载行为

- [x] 本页无导出/下载（源码无任何导出调用）。

> **实现备注（T-0040，员工考核结果查询）**：页面拆为 `views/ResultQueryView.vue`（路由 `/performance/results`，name `PerfV2ResultQuery` 由 routes.ts 承载）+ `components/ResultQueryFilterBar.vue`（筛选栏）+ `components/ResultQueryDetailDialog.vue`（详情弹窗双形态）；旧 model 纯函数迁 `composables/resultQueryModel.ts`（含旧页面 methods 纯显示函数 formatPeriodLabel/displayOrDash），页面状态/竞态/错误分类迁 `composables/useResultQuery.ts`；接口收口 `src/api/performance-v2-hr/result-query.ts`（周期发现注入共享 usePeriodDiscovery，entryClass=HISTORY 由路由解析）。适配两点：新仓统一 http 封装已解包 Result.data，信封解析函数直接校验 data（校验规则逐条不变）；BusinessError 统一在 api 层剥壳回旧原始 Result 形状（{code,message,data.reasonCode}），共享 resultReasons 谓词行为零改动。`listErrorCode` 死状态（核对表九-6）未复刻。

---

## 三、当期考核结果汇总（/performance/summaries）

### 3.1 路由与旧文件（行数）

- [x] 路由 `path: 'summaries'` → `/performance/summaries`；`name: 'PerfV2Summary'`（`router/performance/index.js:420-421`）；`meta.label: '当期考核结果汇总'`（:424）；菜单能力 `perfV2ResultQuery`（:67-68）。
- [x] 旧文件：`summary/Summary.vue`（**实测 934 行**，`wc -l`，文件以换行结尾；任务卡记 935，以实测为准）+ `summaryModel.js`（527 行）+ `summaryExportModel.js`（180 行）+ `src/api/performanceV2/summaryApi.js`（221 行）。
- [x] 组件 `name: 'PerfV2Summary'`（`Summary.vue:389`）；新仓目标 `SummaryView.vue`。

### 3.2 筛选字段与默认值

- [x] 查询条件**仅"考核周期"一个下拉**（`Summary.vue:9-25`）；列表请求只带 `{ page, pageSize }`（:681，注释 :679-680 明确不发任何选择器）。
- [x] 默认 `pageSize: 10`（:396）；分页 `total, prev, pager, next`（:218-225）。
- [x] 无部门/员工/状态/等级筛选（页面无这些控件）。

### 3.3 状态机与汇总口径

- [x] `SUMMARY_STATUS` 11 态 + `STATUS_LABELS`（如 `CALCULATED_PENDING_PUBLICATION→已计算待发布`）+ `STATUS_TAG_TYPES`（`summaryModel.js:34-72`）原样承接；`SUMMARY_ROW_VIEWS = { UNPUBLISHED, PUBLISHED }`（:29-32，`classifySummaryRow` :225-228）。
- [x] 列（`Summary.vue:129-215`）：展开列 + 员工 / 部门 / 结果状态(tag) / 加权原始分 / 个人等级 / 个人系数 / 部门最终等级 / 适用系数 / 综合参考 / 计算依据。
- [x] 员工单元格 `staffDisplay`：`姓名（staffId）` 拼接（:484-490）——**与结果查询页"只显示姓名"规则不同，按源码原样保留两页差异**。
- [x] 部门字段：未关联显示 `/`、finalGrade 未关联 `/` 已关联无值 `暂无`、coefficient 走 `absentDisplay`（displayValue→value→`/`，:494-513,`summaryModel.js:307-316`）。
- [x] 未发布行展开区：仅 `unpublishedHint` + 领导评语 + 查看考核表（`unpublishedSummaryRowDisplay` `summaryModel.js:246-263`——evaluatorComments 为 Owner 2026-10-27 放宽项，未发布行也展示）；发布行另含个人方案（schemeName+`（配置版本 N）`）、考核人评分表（displayName/weight/totalScore）、计算依据（`Summary.vue:132-145`，`publishedSummaryRowDisplay` :272-297）。
- [x] 领导评语 `evaluatorComments`：`parseEvaluatorComments` 容错解析（缺/畸形→空态；只留非空 text；:114-178）；`hasEvaluatorCommentEntries` 按条目判空（:139-149）；未报送 tag `warning`（`Summary.vue:164`）。
- [x] 「查看考核表」弹窗：`GET /summaries/form-view`（`summaryApi.js:125-150`，参数 `periodType,periodKey,staffId`；客户端拒绝非显式周期/非正整数 staffId :126-138）→ `parseSummaryFormViewEnvelope`（`summaryModel.js:456-482`：period/staffId/staffName/formState/templateSnapshot{templateName,templateVersion,document}/selfContent/selfScore/evaluators）；模板文档经 `formViewRuntimeDocument`（:489-495，`prepareRuntimeDocument(documentJson, true)` 只读）+ `omitUnboundRuntimeInputs`（`Summary.vue:347,431-434`）后交 `v-form-render` 渲染（:279-283 自评、:305-309 逐考核人）；自评分/考核人评分四项 KPI分/加分/减分/总分 + 整体评分备注（:270-304）。
- [x] 复用 `../evaluatorScore/evaluatorScoreModel`：`parseSnapshotDocument`(:625)/`prepareRuntimeDocument`(:736)/`mergeSelfReference`(:805)/`buildFormData`(:769)（`summaryModel.js:22-27`）与 `formStateLabel`(:1023)（`Summary.vue:346`）——**该模块属 T-0039 考评页范围，本卡只取这五个纯函数子集，不整文件移植、不修改**。
- [x] 模板无法渲染时警示条「考核表模板无法显示，以下仅展示分数与备注信息」（:249-256）；文件头注释声明该放宽仅限本页（`summaryModel.js:14-19`）。

### 3.4 按钮与权限码

- [x] `canRead = perf:result:read`（`Summary.vue:462`）；`canExport = canRead && perf:result:export`（:465，读权限单独不显示导出按钮）。
- [x] 「导出汇总表」按钮显隐 `v-if="canExport && hasValidPeriod"`（:28-35）；导出范围提示文案（:85-87：全部匹配人员按部门分 Sheet、不受分页限制、缺分留空以备注识别状态）。
- [x] 「查看考核表」在展开区每行（:178）；弹窗错误重试（:246）。

### 3.5 接口清单（方法、完整路径、参数逐个）

- [x] `GET /performance/appraisal/v2/periods/discover`（mixin；entryClass=`HISTORY`）。
- [x] `GET /performance/appraisal/v2/summaries`（`summaryApi.js:69-108`）：query `periodType,periodKey` + `staffId?,orgId?`（正整数否则拒绝，页面不发）+ `status?`（页面不发）+ `page,pageSize`；`preserveResultError: true, showError: false`。
- [x] `GET /performance/appraisal/v2/summaries/form-view`（`summaryApi.js:139-150`）：query `periodType,periodKey,staffId`。
- [x] `GET /performance/appraisal/v2/summaries/export`（`summaryApi.js:177-213`）：query 仅 `periodType,periodKey`（可选 `orgId`，页面未传）；`responseType: 'blob'`、`skipInterceptor: true`、`maxContentLength: 52428800`、`timeout: 120000`、**token 走请求头**（:196-198 `headers: { token: storage.local.get('token') }`）。
- [x] 模块注释明确：从不使用 legacy `POST /exports` 任务管线与 V1 URL 拼 token 下载（`summaryApi.js:17-19`）。

### 3.6 幂等键与版本冲突语义

- [x] 全页只读（列表/表单查看/导出均为 GET），无幂等键、无乐观锁。
- [x] `SUMMARY_ERROR_TEXTS`（`Summary.vue:361-369`）与 `FORM_VIEW_ERROR_TEXTS`（:375-382）逐条承接；`isSummaryDeniedError`/`isSummaryPeriodError`（`resultReasons.js:269,274`）分类无权限/周期失效块。

### 3.7 导出与下载行为

- [x] 响应分类（`Summary.vue:736-751`）：OOXML（`application/vnd...spreadsheetml.sheet`，`summaryExportModel.js:12,60-63`）→ 触发浏览器下载；`application/json`（:66-69）→ 从 Blob 读文本解析失败 Result（`readBlobText` FileReader UTF-8 :163-180）；其他 Content-Type 一律不落盘，走「导出服务响应异常」文案（`Summary.vue:746-751`）。
- [x] 文件名解析顺序：RFC 5987 `filename*`（UTF-8 百分号中文）> plain `filename` > 本地兜底 `绩效汇总表_<月度|季度>_<periodKey>.xlsx`（`summaryExportModel.js:91-131`）。
- [x] 失败文案 `EXPORT_ERROR_TEXTS`（`summaryExportModel.js:45-57`）：`PERF_EXPORT_NOT_READY`（本期考核尚未全部完成）/`PERF_EXPORT_EMPTY`/`PERF_EXPORT_FILTER_INVALID`/`PERF_EXPORT_SOURCE_INCOMPLETE`/`PERF_EXPORT_VERSION_CHANGED` + 周期/权限类。
- [x] `PERF_EXPORT_NOT_READY` 渲染 blockers 中文清单（九类固定目录 `EXPORT_BLOCKER_LABELS` :27-37；「类别 ×N」行 :139-156；`Summary.vue:780-782`）。
- [x] 失败 Result `code === 1`（登录失效）→ 与全局拦截器同文案登出流程；`code === 2`（无权限）→ msg.error + 跳 `/auth/noauth`（`Summary.vue:763-767,784-804`）。
- [x] 周期切换作废在途导出：`exportRequestSeq` 递增丢陈旧响应（`resetExportSurface` :631-639；投递期二次校验 :753-757,770-773）。
- [x] 新仓落点：统一改走 `downloadAndSaveBlob`（`src/core/http/transfer.ts`，D17 总则；本页迁移时以公共下载工具替代旧页手写 `triggerDownload` :805-816，鉴权仍是 Blob+header token，见第十节出入(1)）。

**实现备注（T-0040 执行，2026-11-11）**：3.1–3.7 已逐项对照旧源码落实；两处通道性差异如实注明：① 导出走 transfer.ts 同文件 `downloadBlob`+`saveBlobAsFile` 组合（同属 D17 公共下载通道、token 仍经请求头），未用 `downloadAndSaveBlob` 一步式，以保住「其他 Content-Type 一律不落盘」门禁；公共通道统一 60s 超时（旧 120s 与 maxContentLength 52428800 未保留，后者浏览器侧本不生效）；文件名解析由公共 `parseContentDispositionFilename` 承接（`filename*` 仅认 `UTF-8''` 前缀，较旧正则的任意 charset 略窄，plain 分支增补 % 解码与 GBK 兼容，均为公共通道既定行为）。② 失败 JSON 的 code 1/2 全局流程按 http 封装既有行为在 api 层触发（onUnauthorized / notifyError+onForbidden），非旧页 SWAPP 确认弹窗。evaluatorScore 五函数子集已本地移植至 `composables/evaluatorScoreSubset.ts`（共享层候选，待与 T-0039 汇合时上提）。

---

## 四、考核进度（/performance/progress）

> 注：本节原文在同批并发编辑中丢落，由考核进度迁移代理按执笔人原文恢复（内容逐字未改，仅按完成情况勾选）。

### 4.1 路由与旧文件（行数）

- [x] 路由 `path: 'progress'` → `/performance/progress`；`name: 'PerfV2Progress'`（`router/performance/index.js:429-430`）；`meta.label: '考核进度'`（:433）；菜单能力 `perfV2Preflight` via `perf:progress:read`（:70-71）。
- [x] 旧文件：`progress/Progress.vue`（**实测 1254 行**，任务卡记 1220，以实测为准）+ `progressModel.js`（1257 行）+ `src/api/performanceV2/progressApi.js`（343 行）。
- [x] 组件 `name: 'PerfV2Progress'`（`Progress.vue:481`）；页面标题「员工考核进度」（:5）。

### 4.2 筛选字段与默认值

- [x] 周期下拉同通用；entryClass=`HISTORY`。
- [x] 部门 select：选项来自 options 接口（`orgOptions`，非级联非目录树）（:139-156,764-766）。
- [x] 考核进度 select：五枚举 `CONFIG_INCOMPLETE/SELF_PENDING/SCORE_PENDING/COMPLETED/UNKNOWN`（`progressApi.js:63-69`；文案 `EMPLOYEE_PROGRESS_STATUS_LABELS` `progressModel.js:167-173`，如 `CONFIG_INCOMPLETE→考核配置待完善`）；下拉项内嵌 tag 预览（`Progress.vue:167-180`）。
- [x] 考核人 select：选项含完成情况 tag + 计数（`evaluatorOptionFullLabel` `progressModel.js:1255-1257`）；选中仅高亮该考核人，不改变员工整体进度与明细（:224-231,808-811）。
- [x] 三筛选全部"空=全集"哨兵：空串/0/负数一律不发（`Progress.vue:1001-1015`；api `appendPositiveIdFilter` `progressApi.js:117-123`、progressStatus 非法值客户端拒绝 :238-243）；筛选变化回第 1 页；周期切换清空三筛选（:722-727）。
- [x] `pageSize: 10` 默认（:494）。

### 4.3 状态机与汇总口径

- [x] 行 `progressStatus` 5 值（schemaVersion `employee-progress.v1`，`progressModel.js:125,128-134,798`）；`selfAssessmentState` 5 值 PENDING/DRAFT/RETURNED/SUBMITTED/UNKNOWN（:137-143）；考核人 `state` 6 值 WAITING_SELF/NOT_STARTED/DRAFT/SUBMITTED/WITHDRAWN/UNKNOWN（:146-153）；完成摘要 `completion` 3 值 COMPLETED/INCOMPLETE/UNKNOWN（:156-160）。
- [x] 标签视觉角色表 `ROLE`（:982-990：blocked=danger/wait=warning/evaluator=默认蓝/draft=warning+紫色自定义类 `progress-tag--draft`(:971)/done=success/unknown=plain info）；草稿紫色令牌样式在 `Progress.vue:1153-1160`（新仓须以设计令牌落地）。
- [x] 分数注记：`scoreTotalText`「总分 X」（:1183-1186）；`evaluatorSubmittedLabel` 已报送/未报送（:1189-1192）；缺分显示 `—`（:1178-1180）。
- [x] 展开区：员工整体进度/自评提交情况/考核配置情况（完整|不完整|暂无法确认）/尚欠事项（`pendingReasons` 顿号拼接 :668-671）+ 考核人评分明细表 + 关联部门考核结果（departmentMutual/finalResult 仅参考，:349-364）。
- [x] options 完成摘要校验：COMPLETED 需 expected==submitted>0；INCOMPLETE 需 submitted<expected；UNKNOWN 不得带计数（`requireCompletionCounts` `progressModel.js:845-869`）；非 COMPLETED 必须携带 reason 文案（:933-935）。
- [x] 严格解析失败 fail-closed：schemaVersion/周期/枚举/分页不符 → `ProgressResponseError` → 「进度信息暂无法确认，请刷新或联系管理员」（`Progress.vue:478,1067-1071`）。
- [x] 旧 `GET /progress`（`listProgress`，`progressApi.js:156-211`）**仍导出但本页未用**（页面只 import `listEmployeeProgress/listEmployeeProgressOptions/dispatchReminder`，`Progress.vue:438-442`）——**不迁移**，仅在此注明。

### 4.4 按钮与权限码

- [x] `canRead = perf:progress:read`（:588）；`canDispatch = perf:reminder:dispatch`（:589）；催办面板 `v-if="canUrgeReminder"`（=canDispatch && hasValidPeriod，:60,525-527）。
- [x] 「发起催办」需先选六枚举之一（:77-83,867-871）；「重试同一催办」仅在 `reminderUnknown` 且非提交中显示（:84-90,528-530）。
- [x] 催办确认 `$confirm` 弹窗文案 `reminderScopeText`（:819-829：事件类型+周期+范围说明，页面筛选不影响催办范围）。

### 4.5 接口清单（方法、完整路径、参数逐个）

- [x] `GET /performance/appraisal/v2/periods/discover`（mixin；entryClass=`HISTORY`）。
- [x] `GET /performance/appraisal/v2/progress/employees`（`progressApi.js:228-258`）：query `periodType,periodKey`（必填，缺则客户端 PERF_PERIOD_REQUIRED 拒绝 :109-115）+ `currentOrgId?,evaluatorId?,staffId?`（正整数才发）+ `progressStatus?`（五枚举闭校验）+ `page,pageSize`。
- [x] `GET /performance/appraisal/v2/progress/employees/options`（`progressApi.js:274-286`）：query **仅** `periodType,periodKey`（任何筛选/分页参数不转发，保证全期考核人摘要）。
- [x] `POST /performance/appraisal/v2/reminders/dispatch`（`progressApi.js:309-333`）：body `{ period: { periodType, periodKey }, eventType }`（六枚举 `PENDING_PUBLICATION/PENDING_CONFIRMATION/PENDING_OBJECTION/PENDING_SELF_SUBMISSION/PENDING_SCORE_SUBMISSION/PENDING_MUTUAL_SUBMISSION`，:47-54，非枚举客户端拒绝 :315-317）；**请求头 `Idempotency-Key`**（:329）；从不发送 businessDate/obligation/recipient（:295-302 注释）。
- [x] 催办响应五计数严格解析 + failedSubjectCount/failedSubjects 全有或全无校验（`parseReminderDispatchEnvelope` + `parseReminderFailedSubjects` `progressModel.js:501-604`）；异常对象类型六类中文标签（:62-69）与原因两码（:78-81）。

### 4.6 幂等键与版本冲突语义

- [x] 催办为 create-like：**无 expectedVersion**（`progressApi.js:295` 注释）；一个逻辑催办一个键，确认弹窗通过后生成（`Progress.vue:892`），绑定 `{periodType,periodKey,eventType,idempotencyKey}` 存入 `pendingReminderCommand`（:893-898）。
- [x] 传输结果未知（`isUnknownResultError`）：置 `reminderUnknown` 冻结提示「催办结果未知（网络中断），请重试；不会重复发送新催办」（:101-108,945-947），**重试仅接受同键原 body 重放**（:904-914）；已知失败/成功都清命令（:940,949）。
- [x] `PERF_REMINDER_EVENT_INVALID`：弃命令、刷新读取、绝不虚报成功（:918-923 注释语义）。
- [x] `withBoundedTimeout` 20 秒防悬挂（`periodDiscovery.js:30` `PERIOD_REQUEST_TIMEOUT_MS = 20000`；`Progress.vue:427,521,756-759,1035-1038`）。
- [x] 竞态守卫：`listRequestSeq/optionsRequestSeq/reminderRequestSeq`；周期切换 `resetReminderSurface/resetOptionsSurface/resetListSurface`（:686-728）。

### 4.7 导出与下载行为

- [x] 本页无导出/下载。

**实现备注（T-0040 执行，2026-11-11）**：4.1–4.7 已逐项对照旧源码落实。接口收口 `src/api/performance-v2-hr/progress.ts`（discover/list/options/dispatch 四端点 + `generateIdempotencyKey`；旧 `GET /progress` 按注明不迁移）；旧 1257 行 model 拆为 `progressGuards/progressParse/progressReminderParse/progressLabels` 纯函数 + `useProgressList`/`useReminderDispatch` 状态机，页面拆 `ProgressView.vue` + 4 子组件（ReminderPanel/FilterBar/EmployeeTable/RowDetail），全部通过 400 行门禁。三处通道性适配如实注明：① 新 httpClient 失败形状在 api 层还原旧语义（BusinessError.raw 为数值 code 的完整 Result → 原样 reject 供 resultReasons 谓词；传输失败 → 仅含 message 的纯 Error，`isUnknownResultError` 判未知）；② 旧 element-ui `el-tag type:''`（默认蓝）等价映射 Element Plus `type='primary'`（EP 无空 type）；③ 草稿紫无逐值等价令牌（tokens.scss 属公共层不可扩），以最接近的既有靛紫令牌 `--icon-indigo-text/-bg` 落地，"丢样式退化为橙不退化为绿"语义保留。`withBoundedTimeout`/`PERIOD_REQUEST_TIMEOUT_MS` 直接复用共享层 `periodDiscovery.ts` 既有等价物（未在本模块重复实现）。单测 54 例（`progress-model.spec.ts` 27 + `progress-page.spec.ts` 27：五枚举映射/催办六枚举与幂等键保留重试/参数组装/分类错误态/挂载装配）。

---

## 五、评分撤回（/performance/scores/withdraw）

> 注：本节原文在并发编辑中被意外丢落后由评分撤回迁移代理按执笔人原文恢复（内容逐字未改，仅按完成情况勾选）；同批丢落的四/八/九/十节非本代理范围，未代恢复。

### 5.1 路由与旧文件（行数）

- [x] 路由 `path: 'scores/withdraw'` → `/performance/scores/withdraw`；`name: 'PerfV2ScoreWithdraw'`（`router/performance/index.js:438-439`）；`meta.label: '评分撤回'`（:442）；菜单能力 `perfV2ResultQuery` via `perf:score:withdraw`（:73-74）。
- [x] 旧文件：`scoreWithdraw/ScoreWithdraw.vue`（910 行）+ `scoreWithdrawModel.js`（556 行）+ `src/api/performanceV2/scoreWithdrawApi.js`（185 行）。
- [x] 组件 `name: 'PerfV2ScoreWithdraw'`（`ScoreWithdraw.vue:335`）；使用 `HandlingPeriodTypeSwitch`（:9-20,286,337）；entryClass=`HANDLING`。

### 5.2 筛选字段与默认值

- [x] 撤回范围 select：`ONE_COPY`(单条评分记录)/`BATCH_BY_EVALUATOR`(按考核人批次)/`WHOLE_EMPLOYEE`(按员工整表)（:96-100；`SCORE_WITHDRAW_SCOPES` `scoreWithdrawModel.js:22-26`）。
- [x] 目标编号 input：正整数（`canLookupNow` :373-379），按范围映射 scoreCopyId/submissionBatchId/staffId（:526-528）；重置按钮（:123-127）。
- [x] 撤回原因 textarea 必填（:172-181；`isWithdrawReasonPresent` trim 非空 `scoreWithdrawModel.js:240-242`）。
- [x] `unknownCommand`/`reviewRequired` 冻结期禁用全部输入（:96,109,178,220 等 `:disabled` 表达式）。

### 5.3 状态机与汇总口径

- [x] 候选条目状态标签 `withdrawStatusLabel`：NOT_STARTED 未开始/DRAFT 评分中/SUBMITTED 已报送/WITHDRAWN 已撤回/INVALIDATED 已失效（:426-435）。
- [x] 候选信封 `parseWithdrawalTargetEnvelope`：scope/selector 恰一匹配/scopeRoot{id,version}/items{staffId,scoreCopyId,assignmentNo,currentScoreVersion,scoreCopyRowVersion,status}（`scoreWithdrawModel.js:77-165`）。
- [x] 预览信封 `parsePreviewEnvelope`：executable/reasonCode/scope/selectorWithVersions/scopeRoot/affectedSetHash/items/previewAuthority{ref,action,expiresAt,...}/safePostStateSummary（:184-238）；`executable` 缺失即拒（:193-195）。
- [x] 预览卡片：executable tag、`撤回后状态：{safePostStateSummary JSON}`（:189-192,446-453）、将撤回记录表（:193-207）。

### 5.4 按钮与权限码

- [x] `canWithdraw = checkCurrActionAuthed('perf:score:withdraw')`（:417）；无权限整页块（:24-30）。
- [x] 「查询」「重置」「预览撤回」「确认执行」「重试原命令」「我已重新核对」及其禁用矩阵（:116-129,213-230,56-86）；执行确认弹窗勾选框（:262-267）与 `重试执行` 文案切换（:271-279）。

### 5.5 接口清单（方法、完整路径、参数逐个）

- [x] `GET /performance/appraisal/v2/periods/discover`（mixin；entryClass=`HANDLING`）。
- [x] `GET /performance/appraisal/v2/scores/withdrawal-targets`（`scoreWithdrawApi.js:72-130`）：query `periodType,periodKey` + **恰好一个** `scoreCopyId`/`submissionBatchId`/`staffId`（`presentCount !== 1` 拒绝 :117-119；显式拒绝 evaluatorId 批次猜测 :90-92；0/负数拒绝 :96-114）。
- [x] `POST /performance/appraisal/v2/scores/withdraw/preview`（:149-157）：body 恰 `{ commandDraft: { period, scope, selector, reason } }`，**无 Idempotency-Key**；selector 判别式 `{scoreCopyId}`/`{submissionBatchId}`/`{formId}`，**WHOLE_EMPLOYEE 用服务端 scopeRoot.id 作 formId、绝不用 staffId**（`scoreWithdrawModel.js:245-317,474-486`）。
- [x] `POST /performance/appraisal/v2/scores/withdraw`（`scoreWithdrawApi.js:168-178`）：body 见 5.6；**请求头 `Idempotency-Key`**。

### 5.6 幂等键与版本冲突语义

- [x] 幂等键在执行前生成（`ScoreWithdraw.vue:744` `generateIdempotencyKey()`），随 `executeScoreWithdraw(body, key)`（:751）。
- [x] 乐观锁按范围（`buildExecuteBody` `scoreWithdrawModel.js:330-413`）：ONE_COPY → `selector.expectedScoreCopyVersion`（:352-361）；BATCH → `submissionBatchId + expectedBatchVersion + expectedAssignmentSetVersion + expectedAffectedSetHash`（:362-382，且与顶层 affectedSetHash 交叉核对 :374-378）；WHOLE → `formId + expectedFormVersion + expectedAffectedSetHash`（:383-402）；全部附 `previewAuthority: { ref }`（:411）。
- [x] 冲突判定 `isWithdrawStaleError`：`PERF_STALE_VERSION/PERF_CONCURRENT_UPDATE/PERF_PREVIEW_STALE/PERF_PREVIEW_EXPIRED/PERF_HARD_LOCKED/PERF_WITHDRAW_SET_MISMATCH`（:449-458）→ `handleStaleWithdraw`：清 unknownCommand、关弹窗、弃预览、置 `reviewRequired` 冻结、warning 提示、重读候选（`ScoreWithdraw.vue:641-652`）。
- [x] 「我已重新核对」解锁（`reviewConfirmEnabled` 需刷新已完成 :405-407,789-793）。
- [x] 错误文案表 `SCORE_WITHDRAW_ERROR_TEXTS` 在旧页 **L318-332**（:318-332，逐条承接）。
- [x] unknownCommand 冻结：保留 `{action:'execute',method,path:'/scores/withdraw',scope,body,key}`（:764-774），重试原样重放（:783-788,725-728）；冻结期 `beforePeriodChange` 拒绝切周期（:478-482）。
- [x] 预览请求绑定 `buildPreviewRequestContext/previewRequestMatchesPage`：周期/范围/选择器/原因任一变化即弃预览授权（`scoreWithdrawModel.js:494-538`；`ScoreWithdraw.vue:653-655,677-708`）。

### 5.7 导出与下载行为

- [x] 本页无导出/下载。

**实现备注（T-0040 执行，评分撤回，2026-11-11）**：新仓落点 `src/api/performance-v2-hr/score-withdraw.ts`（接口收口；Idempotency-Key 头在 api 层注入；旧 httpCall 保留失败 Result 形状由 api 层自 BusinessError 还原，传输失败还原为无数字 code 的普通 Error 以维持 `isUnknownResultError` 语义；discover 返回 `{data}` 信封形状供共享 parsePeriodDiscovery）+ `views/ScoreWithdrawView.vue`（≤400 行）+ `components/ScoreWithdraw{ItemsTable,PreviewCard,ExecuteDialog,FrozenAlerts}.vue` + `composables/{scoreWithdrawModel,scoreWithdrawCommand,useScoreWithdraw,useWithdrawCandidate,useWithdrawExecute}.ts`；单测 `tests/unit/modules/performance-v2-hr/score-withdraw-{model,api,state}.spec.ts`（27 例：三范围 buildExecuteBody 乐观锁、恰一选择器校验、幂等键同键原 body 重放、冲突冻结状态机与刷新门禁）。行为兼容保留：created 直调 loadDiscoveredPeriods 不经 retryDiscovery 映射（九-1）、ONE_COPY/WHOLE 负数版本穿透（九-3）；死代码 findCandidateBySelector 与空 if 块未复刻（九-4/5）；候选/预览条目状态列保持本地 `withdrawStatusLabel` 纯文本，未套用 V1 枚举驱动的 PerformanceStatusTag/PerformanceEmptyState；新 http 层已解包 Result.data，信封解析直接校验 data（规则逐条不变）。

---

## 六、员工考评人替换（/performance/assignment/employee-replace）

### 6.1 路由与旧文件（行数）

- [x] 路由 `path: 'assignment/employee-replace'` → `/performance/assignment/employee-replace`；`name: 'PerfV2EmployeeReplace'`（`router/performance/index.js:447-448`）；`meta.label: '员工考评人替换'`（:451）；菜单能力 `perfV2Assignment` via `perf:assignment:replace`（:76-77）。
- [x] 旧文件：`employeeReplace/EmployeeReplace.vue`（**实测 1034 行**，任务卡记 1036，以实测为准）+ `employeeReplaceModel.js`（533 行）+ `src/api/performanceV2/employeeReplaceApi.js`（203 行）。
- [x] 组件 `name: 'PerfV2EmployeeReplace'`（`EmployeeReplace.vue:372`）；`HandlingPeriodTypeSwitch`；entryClass=`HANDLING`（`periodDiscoveryEntryClass.js:43`）。

### 6.2 筛选字段与默认值

- [x] 员工选择：el-autocomplete 联想（`fetchStaffCandidates` `listStaffCandidates({staffName,pageSize:20})`，:523-546），选中置 `selectedStaffId/selectedStaffName`；改名/清空自动清快照与替换上下文（watch :454-479, handleStaffSelect :571-591）。
- [x] 新考评人选择：第二处联想 `fetchToCandidates` 同一 directoryApi（:547-570,193-220）。
- [x] 被替换考评人：下拉来自快照 `snapshot.evaluators`（:183-190），或表格行「设为被替换」（:167-171,599-602）。
- [x] 替换原因 textarea 必填（:213-224）；`unknownCommand/reviewRequired` 冻结期禁用（各 `:disabled`）。

### 6.3 状态机与汇总口径

- [x] 快照信封 `parseSnapshotEnvelope`：`{staffId, form:{id,version,state}, evaluators:[{evaluatorId,evaluatorName,assignmentNo,weight,scoreCopyId,status,operable}]}`（`employeeReplaceModel.js:68-121`）；快照按服务端投影原样渲染，空/被拒为诚实表征（`EmployeeReplace.vue:173` 提示）。
- [x] 预览信封（executable 时强校验 `sourceVersions.formVersion/assignmentVersion` 与 `previewAuthority.ref`，`employeeReplaceModel.js:140-180`）；预览视图 `buildEmployeeReplacePreviewView`：影响摘要「将影响 N 名员工、M 条评分关系」只用服务端 affectedCount/affectedOpenItems（:326-414），缺失时显示 `missingEmployeeImpactSummary`（:326-328）；受影响员工标签仅当预览带名字段（:425-446），绝不以 id 充当姓名。
- [x] 继承权重 `inheritWeight` 服务端投影（:252,483）。

### 6.4 按钮与权限码

- [x] `canReplace = checkCurrActionAuthed('perf:assignment:replace')`（:499）；无权限整页块（:24-30）。
- [x] 「查询/重置/预览替换/确认执行/重试原命令/我已重新核对」按钮矩阵（:114-127,265-282,56-86,894-904）。

### 6.5 接口清单（方法、完整路径、参数逐个）

- [x] `GET /performance/appraisal/v2/periods/discover`（mixin；entryClass=`HANDLING`）。
- [x] `GET /performance/appraisal/v2/employee-configs/{staffId}/evaluators`（`employeeReplaceApi.js:93-112`）：query `periodType,periodKey`；staffId 路径参数正整数（:98-100）。
- [x] `POST /performance/appraisal/v2/employee-configs/{staffId}/evaluators/replace/preview`（:125-165）：body 恰 `{commandDraft:{period:{periodType,periodKey},fromEvaluatorId,toEvaluatorId,reason}}`，**无 Idempotency-Key**；`from==to` 拒绝（PERF_CONFIG_CONFLICT，`employeeReplaceModel.js:207-209`）；reason 非空（PERF_REASON_REQUIRED，:210-212）。
- [x] `POST /performance/appraisal/v2/employee-configs/{staffId}/evaluators/replace`（:179-196）：body 见 6.6；**请求头 `Idempotency-Key`**。
- [x] 选人 `GET /staff/base/page`（员工/新考评人两处联想，参数同 2.5）。

### 6.6 幂等键与版本冲突语义

- [x] 幂等键执行前生成（`EmployeeReplace.vue:852`）。
- [x] 乐观锁：`expectedVersion` = 预览 `sourceVersions.formVersion`；`expectedAssignmentVersion` = 预览 `sourceVersions.assignmentVersion`；附 `previewAuthority:{ref}`（`employeeReplaceModel.js:255-274`）；**注释强约束"不得把 assignmentVersion 当 expectedVersion 发送"**（:19-20,229-230；api :20-23）。
- [x] 冲突判定 `isReplaceStaleError`：`PERF_STALE_VERSION/PERF_CONCURRENT_UPDATE/PERF_PREVIEW_STALE/PERF_PREVIEW_EXPIRED/PERF_HARD_LOCKED`（:296-304）→ `handleStaleReplace` 冻结 reviewRequired + 重读快照（`EmployeeReplace.vue:752-763`）。
- [x] unknownCommand 保留 `{staffId,fromEvaluatorId,toEvaluatorId,body,key}`（:873-885）原样重试（:894-898）；冻结期 `beforePeriodChange` 拒绝切周期（:515-519）。
- [x] 预览绑定 `previewRequestMatchesPage`（period+staffId+from+to+reason，`employeeReplaceModel.js:491-511`）；任一输入变化 `abandonPreviewRequest`（watch/select/reason 各处）。

### 6.7 导出与下载行为

- [x] 本页无导出/下载。

> **实现备注（T-0040 执行，2026-11-11，员工考评人替换）**：本节按执笔权威原文重建（共享核对表并发写曾丢更新，四~十节暂缺，仅重建本节）。页面拆为 `views/EmployeeReplaceView.vue`（装配共享 usePeriodDiscovery，entryClass=HANDLING 经路由解析，冻结守卫闭包延迟绑定）+ `components/EmployeeReplaceQueryCard/SnapshotCard/ConfirmCard/ExecuteDialog`；旧 model 纯函数迁 `composables/employeeReplaceModel.ts`（状态机/校验/组包）与 `employeeReplacePreviewView.ts`（展示口径），页面状态与输入联动迁 `useEmployeeReplace.ts`、快照/预览/执行命令流迁 `useEmployeeReplaceCommand.ts`；接口收口 `src/api/performance-v2-hr/employee-replace.ts`（周期发现注入共享层；幂等键 api 层生成/注入请求头，重试同键透传）。适配：新 http 层已解包 Result.data，api 统一回 `{data}` 信封 + 把 BusinessError 剥壳回旧 Result 形状（数值 code + data.reasonCode 挂 Error 载体），共享 resultReasons 谓词行为零改动；传输失败还原为无数值 code 的 Error 以保持"结果未知"冻结语义。单测 25 例（model/api 21 + 幂等重试 4）。

---

## 七、部门考评人替换（/performance/assignment/department-replace）

### 7.1 路由与旧文件（行数）

- [x] 路由 `path: 'assignment/department-replace'` → `/performance/assignment/department-replace`；`name: 'PerfV2DepartmentReplace'`（`router/performance/index.js:456-457`）；`meta.label: '部门考评人替换'`（:460）；菜单能力 `perfV2Assignment` via `perf:assignment:replace`（:79-80）。
- [x] 旧文件：`departmentReplace/DepartmentReplace.vue`（989 行）+ `departmentReplaceModel.js`（601 行）+ `src/api/performanceV2/departmentReplaceApi.js`（321 行）。
- [x] 组件 `name: 'PerfV2DepartmentReplace'`（`DepartmentReplace.vue:377`）；`HandlingPeriodTypeSwitch`；entryClass=`HANDLING`（`periodDiscoveryEntryClass.js:44`）。

### 7.2 筛选字段与默认值

- [x] 无筛选条件：候选列表整页展示（当期可替换候选，含 NOT_STARTED/DRAFT/SUBMITTED 批次，空态文案 :101-105）。
- [x] 行操作「替换」打开右侧 el-drawer（:170-295,616-631）；drawer 内：新考评人联想（`fetchToCandidates` :548-571）+ 替换原因必填（:222-233）。
- [x] 「刷新候选」按钮（:109-112）。

### 7.3 状态机与汇总口径

- [x] 候选行字段（`parseDepartmentTargetsEnvelope` `departmentReplaceModel.js:76-153`）：`evaluatingOrgId/evaluatingOrgName/evaluatorId/evaluatorName/assignmentVersion/batchId/batchState/batchVersion/deptPeriod{id,version}/stageState/memberCount`；服务端多余字段（frozenTargetSet/hash 等）丢弃（:126-127）。
- [x] 预览信封（executable 强校验 `sourceVersions.deptPeriodVersion/assignmentVersion` + previewAuthority.ref，:178-231）；预览视图影响摘要「将影响 N 个部门、M 条评分关系」（:478-502）；受影响部门标签（:511-552）。
- [x] 候选表格列：评价部门/orgId/考评人+ID/分配版本/批次(batchId+v+batchState)/部门周期(id+v)/阶段状态/成员数（`DepartmentReplace.vue:114-165`）。

### 7.4 按钮与权限码

- [x] `canReplace = checkCurrActionAuthed('perf:assignment:replace')`（:476）；无权限整页块（:24-30）。
- [x] 「替换/刷新候选/预览替换/确认执行/重试原命令/我已重新核对/关闭」按钮矩阵（:111,155-164,275-294,802-812）。

### 7.5 接口清单（方法、完整路径、参数逐个）

- [x] `GET /performance/appraisal/v2/periods/discover`（mixin；entryClass=`HANDLING`）。
- [x] `GET /performance/appraisal/v2/departments/assignment-targets`（`departmentReplaceApi.js:104-149`）：query `periodType,periodKey` + `page?,pageSize?` + `evaluatingOrgId?` + `evaluatorId?`（**evaluatorId 必须伴随 evaluatingOrgId**，单独出现客户端拒绝 :138-140；0/负数拒绝 :125-135）。
- [x] 跨页聚合 `getAllDepartmentAssignmentTargets`（:187-227）：`pageSize=50` 从第 1 页递归取全（总数/推进一致性校验失败 fail-closed :200-210）；**页面实际调用的是它**（`DepartmentReplace.vue:518`）。
- [x] `POST /performance/appraisal/v2/departments/{orgId}/evaluators/replace/preview`（:240-280）：body 恰 `{commandDraft:{period,fromEvaluatorId,toEvaluatorId,reason}}`，无幂等键；orgId=候选行 evaluatingOrgId。
- [x] `POST /performance/appraisal/v2/departments/{orgId}/evaluators/replace`（:296-313）：body 见 7.6；**请求头 `Idempotency-Key`**。
- [x] 选人 `GET /staff/base/page`（同 2.5 参数）。

### 7.6 幂等键与版本冲突语义

- [x] 幂等键执行前生成（`DepartmentReplace.vue:760`）。
- [x] 乐观锁：`expectedVersion` = 预览 `sourceVersions.deptPeriodVersion`；`expectedAssignmentVersion` = 预览 `sourceVersions.assignmentVersion`；附 `previewAuthority:{ref}`（`departmentReplaceModel.js:307-326`）；**旧注释约束"不得把 assignmentVersion 当 expectedVersion、batchVersion 当两者"**（api :25-26,288-289；model :24-25,281-282）。
- [x] 冲突判定 `isReplaceStaleError`：`PERF_STALE_VERSION/PERF_CONCURRENT_UPDATE/PERF_PREVIEW_STALE/PERF_PREVIEW_EXPIRED/PERF_HARD_LOCKED/PERF_FINAL_STAGE_REQUIRED`（:349-358）——**比员工替换多 `PERF_FINAL_STAGE_REQUIRED`** → `handleStaleReplace` 冻结 + `refreshCandidatesAndReopen`（`DepartmentReplace.vue:654-665`）。
- [x] unknownCommand 保留 `{orgId,fromEvaluatorId,toEvaluatorId,body,key}`（:781-792）原样重试（:802-807）；冻结期 `beforePeriodChange` 拒绝（:492-496）。
- [x] 预览绑定 `previewRequestMatchesPage`（period+orgId+from+to+reason，:380-400）。

### 7.7 导出与下载行为

- [x] 本页无导出/下载。

> **实现备注（T-0040 执行，2026-11-11，部门考评人替换）**：本节按执笔权威原文重建并逐项对照旧源码落实（共享核对表并发写曾丢更新，仅重建本节）。页面拆为 `views/DepartmentReplaceView.vue`（装配共享 usePeriodDiscovery，entryClass=HANDLING 经路由解析，beforePeriodChange/onPeriodChanged/unknownCommand 闭包延迟绑定；HandlingPeriodTypeSwitch 同页月/季切换）+ `components/DepartmentReplaceDrawer.vue`（候选详情/替换表单/预览卡）与 `DepartmentReplaceExecuteDialog.vue`（执行确认）；模型拆 `composables/departmentReplaceEnvelope.ts`（信封解析）+ `departmentReplaceModel.ts`（命令构造/谓词/预览绑定）+ `departmentReplacePreview.ts`（影响摘要与受影响部门投影）+ `useDepartmentReplace.ts`（页面状态机）+ `departmentReplaceCandidates.ts`（候选跨页聚合竞态：seq+周期快照双重复核）+ `departmentReplaceStaffSuggest.ts`（联想）；接口收口 `src/api/performance-v2-hr/department-replace.ts`（周期发现注入共享层；幂等键 api 层生成/注入请求头，结果未知重试同键透传；BusinessError 剥壳还原旧 Result 形状使共享 resultReasons 谓词零改动，传输失败还原为无数值 code 的 Error 保持"结果未知"冻结语义）。乐观锁映射（expectedVersion=deptPeriodVersion、expectedAssignmentVersion=assignmentVersion）与"不得混用"（batchVersion 绝不进执行体）以互异版本值 6/3/2 用单测锁死。单测 45 例（model 20 + api 16 + page 9）覆盖任务五类必测点。

---

## 八、结果待发布（/performance/results/publication）

> 注：本节在并发编辑丢更新中缺失，由结果待发布迁移代理（补位）对照旧源码重建并逐项核验勾选。

### 8.1 路由与旧文件（行数）

- [x] 路由 `path: 'results/publication'` → `/performance/results/publication`；`name: 'PerfV2Publication'`（`router/performance/index.js:468-469`）；`meta.label: '结果待发布'`（:471-473）；隐藏载体注释 `perfV2Publication hidden carrier`（:464-467，state=0 隐藏菜单，门禁 `perf:publication:read`，预览/执行另需 `perf:publication:publish`，不得借用 `perf:progress:read`/`perf:result:read`）。
- [x] entryClass=`HANDLING`：命中路由表 `results/publication` 精确项（`periodDiscoveryEntryClass.js:40`），不落入 HISTORY 的 `results` 前缀（核对表一·通用事实）。
- [x] 旧文件：`publication/Publication.vue`（**实测 1147 行**）+ `publicationModel.js`（880 行）+ `src/api/performanceV2/publicationApi.js`（202 行，注意不在 publication 目录下）；共享 `shared/HandlingPeriodTypeSwitch.vue`（213 行）。
- [x] 组件 `name: 'PerfV2Publication'`（`Publication.vue:421`）；新仓 `src/modules/performance-v2-hr/views/PublicationView.vue`。

### 8.2 筛选字段与默认值

- [x] 周期切换 `HandlingPeriodTypeSwitch`（`Publication.vue:8-21`；disabled 条件 `!!unknownCommand || previewing || executing` :14）；周期发现经 mixin（entryClass=HANDLING）；页面绝不按今天推断周期（:45-48 空态文案「请使用系统给出的考核周期，页面不会按今天自动选期」）。
- [x] 发布组 select：选项 `groupCandidateOptions`（:111-130），同名组 label 加「（同名 i/N）」序号提示、绝不出示内部 id（`publicationModel.js:294-314`）；**仅一个本人组时安全默认选中**（`Publication.vue:731-735`），就绪结果仍等显式点击（:135-140「加载就绪结果」）。
- [x] 发布模式默认 `SELECTED`（:439）；`ALL_READY` 隐藏复选框列（:217 `v-if="mode === 'SELECTED'"`）；加载 ready-set 后模式重置回 SELECTED、清空选择（:800-801）。
- [x] 冻结期禁用矩阵：unknownCommand/reviewRequired/previewing/executing 禁用组选择（:120）、加载/重置（:138,:143）、模式（:203）、复选框（`tableItemSelectable` :615-621）、异常原因输入（:278）。

### 8.3 状态机与汇总口径

- [x] ready-set 解析（`publicationModel.js:190-223`）：`publisherGroupId/publishGroupRootVersion/readySetVersion/readySetHash` + 逐条 `{resultId,staffId,resultRowVersion,publicationMode(NORMAL/ABNORMAL)}`；逐条四字段缺一即 `PublicationResponseError` fail-closed；`publicationMode` 原样渲染绝不本地推导（:7-9 文件头注释）。
- [x] 能力字段三态（:145-178,316-329）：仅精确 `simple-publication.v1` + `publicationEnabled===true` 可发布；DISABLED/UNKNOWN_CONTRACT_VERSION/CAPABILITY_MISSING 各自停用文案（`Publication.vue:462-473`），缺失/畸形为诚实不可用、不硬失败。
- [x] 组候选解析（:247-283）：`schemaVersion === 'publisher-publication-group-candidates.v1'` 精确匹配否则 fail-closed（:72-73）；零候选是合法结果（`Publication.vue:92-99` 提示）。
- [x] 预览解析（:348-397）+ `previewMatchesSimplePublication` 契约守卫（:421-439）：仅精确契约版本 + 自洽激活摘要（selectedCount==items.length==normal+abnormal==confirmationTaskCount==inSiteOutboxCount 且 statusAfter=`PUBLISHED_PENDING_CONFIRMATION`）可执行，退役形状一律重新预览。
- [x] 执行回执解析（:680-713）：`committed===true` 必须；激活提交（`PUBLISHED_PENDING_CONFIRMATION` + confirmDeadline）与历史幂等重放（旧 `PUBLISHED`）均为诚实终态，绝不向重放伪造新状态、绝不换新 key。
- [x] 页面汇总口径：就绪人数（`Publication.vue:171`）、已选 N 人含异常 M 人（:227-230）、预览影响人数/人员构成（:302-303,477-487）、重新发布提示（:173-181）、预览后名单变化整体拒绝提示（:321-323）。

### 8.4 按钮与权限码

- [x] `canRead = checkCurrActionAuthed('perf:publication:read')`、`canPublish = checkCurrActionAuthed('perf:publication:publish')`（`Publication.vue:607-610`）；无权限整页 `el-result` 块（:24-30）；无读权限不发周期发现（:600-605 created）。
- [x] 按钮矩阵：周期错误「重试」（:42）、组候选错误「重试」（:109）、「加载就绪结果/重置」（:119-146）、ready-set 错误「重试」（:163）、「发布预览」（:207-237）、对话框内「执行预览」（:285-295）/「确认发布|重试执行」（:344-354，需勾选确认 :326-331,:349）、冻结 alert「重试原命令」（:63-65）与「我已重新核对」（:77-86）。

### 8.5 接口清单（方法、完整路径、参数逐个）

- [x] `GET /performance/appraisal/v2/periods/discover`（mixin；entryClass=`HANDLING`）。
- [x] `GET /performance/appraisal/v2/publications/group-candidates`（`publicationApi.js:100-117`）：query 恰 `periodType,periodKey`（缺一即客户端 `PERF_PERIOD_REQUIRED` 同步拒绝 :50-55）；`preserveResultError: true, showError: false`。
- [x] `GET /performance/appraisal/v2/publication-groups/{groupId}/ready-set`（:132-151）：query `periodType,periodKey`；groupId 仅正整数（`PERF_CROSS_GROUP_PUBLISH` 拒绝 :57-62,:137-139）。
- [x] `POST /performance/appraisal/v2/publications/preview`（:165-173）：body 恰 `{commandDraft:{period,publisherGroupId,mode,resultIds,abnormalReason?},selection:{readySetVersion,readySetHash}}`（`buildPreviewBody` `publicationModel.js:516-548`，resultIds 去重升序冻结）；**无 Idempotency-Key**。
- [x] `POST /performance/appraisal/v2/publications`（:183-193）：body 见 8.6；**请求头 `Idempotency-Key`**。

### 8.6 幂等键与版本冲突语义

- [x] 幂等键执行前生成（`Publication.vue:941` `generateIdempotencyKey()`；`crypto.randomUUID` 优先兜底 UUIDv4，核对表一·通用事实）；传输结果未知（`isUnknownResultError`）时 `unknownCommand = {action:'execute',method:'POST',path:'/publications',body,key}` 冻结（:983-991），重试原命令**同 body 同 key 重放**（:1009-1014,:920-923），绝不为同一逻辑命令换新 key。
- [x] 乐观锁执行体 `buildExecuteBody`（`publicationModel.js:567-663`）：`items[]` 逐条 `{resultId, expectedVersion: 预览该条 resultRowVersion}`（:635-647）+ `expectedPublisherGroupVersion = 预览 sourceVersions.publishGroupRootVersion` + `readySetVersion/readySetHash = 预览 sourceVersions` + `previewAuthority:{ref}`（:649-662）；abnormalReason 同一 trim 后原因；预览后子集变化（:619-634）、组/周期漂移（:592-603）、契约不符（:583-591）、缺授权 ref（:615-618）一律编码拒绝。
- [x] 零发布刷新错误家族 `isPublicationRefreshError`（:799-811）：`PERF_ALREADY_PUBLISHED/PERF_PUBLICATION_SET_MISMATCH/PERF_RESULT_NOT_READY/PERF_ABNORMAL_REASON_REQUIRED/PERF_PREVIEW_STALE/PERF_PREVIEW_EXPIRED/PERF_STALE_VERSION/PERF_HARD_LOCKED/PERF_CROSS_GROUP_PUBLISH` → `handlePublicationRefresh`（`Publication.vue:999-1008`）：清 unknownCommand、关弹窗、弃预览、置 `reviewRequired` 冻结、重取 ready-set；**绝不自动重试发布、绝无部分成功**；「我已重新核对」需刷新完成才可点（:596-598,:1015-1019）。
- [x] 错误文案表 `PUBLICATION_ERROR_TEXTS`（`Publication.vue:400-418`，17 条逐字承接）+ 权限类映射（:622-632,:747-751,:815-817）。
- [x] 冻结期周期切换：`beforePeriodChange` 仅 `unknownCommand || executing` 否决（:644-647）；reviewRequired 不否决（切换触发 `onPeriodChanged` 全清解冻，:648-656）。
- [x] 预览请求绑定 `buildPreviewRequestContext/previewRequestMatchesPage`（`publicationModel.js:813-850`；`Publication.vue:836-848,877-887`）：周期/组/模式/选择/原因任一变化即弃预览授权回填。
- [x] 竞态守卫：`groupCandidatesRequestSeq/readySetRequestSeq/previewSeq` 三单调序号丢弃过期与跨周期响应（:434,:436,:444；各 loader 内双重复核）；周期切换全清 `clearGroupCandidateContext`（:687-696）。
- [x] 成功后刷新同周期同组 ready-set（:976-980）：已发布项离开就绪集；回执不可解析时 warning 兜底「以列表为准」（:956-961）。

### 8.7 导出与下载行为

- [x] 本页无导出/下载（源码无任何导出调用）。

**实现备注（T-0040 执行，补位续作，2026-11-11，结果待发布）**：本节按旧源码重建并逐项对照落实（共享核对表并发写曾丢更新，重建本节）。旧 880 行 `publicationModel.js` 拆为 `composables/publicationGuards.ts`（谓词/错误类/信封读取）+ `publicationModel.ts`（常量/ready-set/组候选解析）+ `publicationReceipts.ts`（预览/执行回执解析与契约守卫）+ `publicationCommands.ts`（选择校验与命令体构建）+ `publicationBlockers.ts`（blocker 描述子）+ `publicationRefresh.ts`（错误文案表与零发布刷新判定）六个纯函数文件；页面状态/计算属性/装配/命令面拆 `publicationState.ts`/`publicationComputeds.ts`/`usePublicationPage.ts`/`usePublicationCommands.ts`，视图拆 `views/PublicationView.vue` + `components/PublicationConfirmDialog.vue`（确认发布对话框）+ `components/PublicationReadyPanel.vue`（就绪结果呈现面板：四态/模式选择/就绪表格/已选汇总，自视图 400 行门禁下抽出），全部通过 400 行门禁。接口收口 `src/api/performance-v2-hr/publication.ts`：Idempotency-Key 头由 api 层注入（仅 execute；preview 严禁携带），`crypto.randomUUID` 兜底 UUIDv4；BusinessError→旧「保留失败 Result」形状由 `asPreservedResult` 还原（传输级失败还原为无数值 code 载体，保持 `isUnknownResultError` 冻结语义）。周期发现注入共享 `usePeriodDiscovery`（entryClass=HANDLING 经路由解析；冻结否决/切换回调闭包注入）。补位续作修复前一代理中断遗留四处断点：① `publicationReceipts.ts` 契约常量拼写引用错误（运行时 ReferenceError 致预览契约守卫连锁失败）；② computeds 缺 `previewMatchesContract` 导出；③ `usePublicationPage` 未透传共享周期计算属性（hasValidPeriod 等），视图模板解构为 undefined、主体永不渲染（视图挂载测试捕获）；④ 测试残留未定义引用（`void staleSetup`）与两处与旧语义不符的断言（reviewRequired 不否决周期切换按旧 :644-647 修正；reactive 深代理下 body 同体断言改 `toStrictEqual`）。单测 40 例（model 12 + commands 9 + refresh 9 + page 8 + view 挂载 2）覆盖任务五类必测点：ready-set 版本三件套映射、逐条 resultRowVersion→expectedVersion、abnormalReason 条件必填、stale 九 reason 冻结重核对状态机（含不自动重试）、幂等键保留原样重试。

---

## 九、新发现旧代码疑似问题（只登记不擅改）

> 以下条目仅登记待 Owner 裁定，迁移一律按原样承接（编号 1-9 为执笔阶段登记，10-21 为迁移期间各页新发现，编号续排）。

1. `ScoreWithdraw.vue:409-414`——created 直调 `loadDiscoveredPeriods()` 未走本页 `retryDiscovery` 映射，首查失败文案不映射。
2. `EmployeeReplace.vue:491-496,502-504`、`DepartmentReplace.vue:468-473,479-481`——`retryDiscovery` 仅原样转发无错误映射，四页行为不一致。
3. `scoreWithdrawModel.js:352-359,385-390`——ONE_COPY/WHOLE 的版本校验负数穿透。
4. `scoreWithdrawModel.js:349-351`——`if (!preview.affectedSetHash)` 空 if 死块。
5. `scoreWithdrawModel.js:488-492`——`findCandidateBySelector` 恒返 null 死代码。
6. `ResultQuery.vue:705`——catch 写 `listErrorCode` 但 data 未声明（死状态）。
7. 七个 api 模块的 `discoverXxxPeriods` 全仓无引用（mixin 用 schemeApi），死导出。
8. `departmentReplaceModel.js:146-152`——信封分页字段宽松兜底，与 api 侧 `assertDepartmentTargetsPage` 严格口径不一致。
9. `Progress.vue:819-828`——催办确认文案"实际待办由系统确定"语义重复出现两次。
10. `Summary.vue:401,696`——`listErrorCode` 已声明并写入但整页无读取（死状态写入）。（发现页：当期考核结果汇总）
11. `Summary.vue:431-434`——`formViewDocument` 对已 omit 过的文档再次 `omitUnboundRuntimeInputs`（幂等冗余二次克隆）。（发现页：当期考核结果汇总）
12. `summaryApi.js:203`——`maxContentLength:52428800` 在浏览器 axios 中不生效，相邻注释误导。（发现页：当期考核结果汇总）
13. `Progress.vue:664-667`——`evaluatorCellText` 死方法零引用。（发现页：考核进度）
14. `Progress.vue:838-840`——`reminderEventTypeText` 死方法零引用。（发现页：考核进度）
15. `Progress.vue:962-972`——`ignoreRouteIdentity` 死方法零引用。（发现页：考核进度）
16. `progressModel.js:245-447`——旧 `GET /progress` 配套解析面全仓仅本文件出现（死解析面）。（发现页：考核进度）
17. `scoreWithdrawModel.js:532-537`——`previewRequestMatchesPage` 仅比较 selector 首键，多键时比较错位键（单键下不可达）。（发现页：评分撤回）
18. `ScoreWithdraw.vue:274`——冻结重试态确认键禁用表达式退化为恒可点（不可达按钮态）。（发现页：评分撤回）
19. `employeeReplaceModel.js:95-100`——weight 校验双层嵌套冗余（内层恒真）。（发现页：员工考评人替换）
20. `EmployeeReplace.vue:877`——`unknownCommand` 的 `method/path` 死字段。（发现页：员工考评人替换）
21. `DepartmentReplace.vue:332`——执行确认按钮 disabled 中 `action !== 'execute'` 分支不可达（死条件）。（发现页：部门考评人替换）

---

## 十、与任务卡措辞出入说明

1. **V2 七页导出鉴权方式**：任务卡措辞为"改掉 URL 拼 token 下载"；经核对旧源码，V2 七页导出本就是 Blob + header token（旧 `summaryApi.js:191-204`，`headers: { token: storage.local.get('token') }` + `responseType: 'blob'`），全 v2 目录无 URL 直拼 token 写法——新仓统一改走 `downloadAndSaveBlob`/`downloadBlob`（`src/core/http/transfer.ts`）鉴权下载即满足 D17 总则，非"改掉 URL 拼 token"（汇总页实际落地见三·3.7 实现备注）。
2. **performance-shared/assessmentRule 的 `getSummaryColumnDefs` 复用范围**：该函数是 V1 汇总列（AgGrid 形状，仅旧 `resultManagement/Summary.vue:60,153` 引用），V2 七页零引用、V2 汇总列为页面自有模板列——本模块落实"复用"的方式是不重复移植/不修改共享层，V2 列配置就地在模块内定义（`composables/summaryDisplay.ts` 的 `SUMMARY_TABLE_COLUMNS`）。