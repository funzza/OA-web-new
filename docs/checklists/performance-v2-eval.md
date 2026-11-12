# 绩效 V2 考评链路迁移核对表（T-0039）

> 本文件由 `docs/checklists/performance-v2-eval-parts/` 下 01~09 九个分节核对表按序合并而成，各分节内容原样并入（保留勾选状态与 `文件:行` 依据），未做改写。

## 一、基本信息

| 项目 | 内容 |
| --- | --- |
| 任务卡号 | T-0039 |
| 任务分支 | feat/T-0039-perf-v2-eval |
| 任务 Worktree | D:/hf-project/oa-worktrees/oa-web-T-0039 |
| 参照的旧前端基准 commit | 76d3468578c79a71bf2c14c58f364049fc76109a（与任务卡基准一致） |
| 主工作区 main 起点 | 36cf51acf7d4d746ecdb5e3f9e0753883f8a4bd1 |
| 勾选口径 | D22：仅勾已对照旧源码实现的条目，差异来自任务卡授权或 Owner 裁定的条目可勾并注明依据 |

# 绩效 v2 员工自评表核对表（分节）

> 本节为「个人工作汇报」迁移核对表。旧源码基准：`D:/hf-project/oa/frontend`（只读参考）。
> 下文引用缩写（均相对旧前端 `src/`）：
> - `SelfForm.vue` = `views/performance/v2/selfForm/SelfForm.vue`（实测 1402 行）
> - `selfFormModel.js` = `views/performance/v2/selfForm/selfFormModel.js`（实测 368 行）
> - `selfFormEntries.js` = `views/performance/v2/selfForm/selfFormEntries.js`
> - `selfFormApi.js` = `api/performanceV2/selfFormApi.js`
> - `idempotencyKey.js` = `api/performanceV2/idempotencyKey.js`
> - `resultReasons.js` = `views/performance/v2/shared/resultReasons.js`
> - `scorePreview.js` = `views/performance/v2/shared/scorePreview.js`
> - `scoreFormValidation.js` = `views/performance/v2/shared/scoreFormValidation.js`
> - `vformDocumentAdapter.js` = `views/performance/v2/shared/vformDocumentAdapter.js`
> - `periodDiscovery.js` = `views/performance/v2/shared/periodDiscovery.js`
> - `entryClass.js` = `views/performance/v2/shared/periodDiscoveryEntryClass.js`
> - `templateModel.js` = `views/performance/v2/templates/templateModel.js`
> - `router` = `router/performance/index.js`；`interceptor` = `interceptor/index.js`

> **T-0039 执行核验注记（勾选口径：本节全部条目均已对照旧源码逐条实现并核实，D22）**
> - 新实现（src/modules/performance-v2-eval/）：composables/selfFormModel.ts（旧 selfFormModel.js 纯函数，含 preservedResultOf/isUnknownSelfFormResult/isSelfFormClosedByServer 传输层适配）、composables/selfFormEntries.ts、composables/selfFormTexts.ts（19 条 SELF_FORM_ERROR_TEXTS + formatDateTime）、composables/selfFormState.ts（旧 data 段）、composables/useSelfFormComputed.ts（旧 computed 段）、composables/useSelfFormDocument.ts（旧 :690-986 表单读写/渲染器绑定/冻结/读失败）、composables/useSelfFormEntries.ts（旧 :549-689 任务对账与切换守卫）、composables/useSelfFormCommands.ts（旧 :987-1237 保存/提交流与失败分类）、views/SelfFormView.vue（页面壳+权限门）、components/selfForm/{SelfFormTaskChooser,SelfFormSubmitDialog,SelfFormWorkArea}.vue（模板分块）。
> - 单测（tests/unit/modules/performance-v2-eval/）：selfFormModel.spec.ts、selfFormEntries.spec.ts、selfFormComputeds.spec.ts（liveScore INCOMPLETE/INVALID 分支、reconcile、只读原因、保存/提交门）、useSelfFormEntries.spec.ts（beforePeriodChange 四守卫、对账、冻结期 openEntry 静默拒绝）、selfFormView.spec.ts（vi.spyOn 整模块 + memory router + ElementPlus + Pinia：权限门零请求、单 pending 自动打开、渲染器 model 与总分行投影、dirty 编辑链、保存命令体 expectedVersion=7、未知结果同键重放、stale-version 复核、行级拦截零请求、先保存再提交 expectedVersion=save 响应版本、提交后冻结+reloadOpenedForm 对账）。合计 5 文件 82 用例全绿。
> - 传输层适配：新 core 以 BusinessError{code,message,raw=Result} reject（src/core/http/instance.ts:164-166），performance-shared 的 reasonOf 判定面是「保留失败 Result」，故统一先经 preservedResultOf 解 raw 再喂谓词；isUnknownSelfFormResult 解 raw 后与旧 resultReasons.js:196-198 逐分支等价（业务失败 false / 本地守卫错误 false / 传输失败 true）。
> - 「疑似旧问题」节各条均已对照旧源码核实并按「只登记不擅改」处理：死代码/死样式/生产未用导出未移植；isSelfFormReadOnly 未用的 period 参数以 _period 保留签名；幂等键 Math.random 回退经 api/idempotencyKey.ts 原样承接；finishApplyingForm 复位时序边界按旧序保真（selfFormView.spec「dirty 守卫」用例实测复现该边界：服务端总分不一致→投影改值→加载完成即 dirty→reconcile 提示被掩蔽）；openEntry 冻结期静默 return false 原样保留并有单测锁定；history 无浏览入口原样保留；PERF_TEMPLATE_VALIDATION_FAILED 前端自造诊断码原样保留。
> - 复核修复记录（换人复核两项）：① SelfFormWorkArea.vue 刷新按钮恢复 `:disabled="formLoading"` 门控（旧 SelfForm.vue:195 原样，新增 formLoading prop 由视图壳传入，selfFormView.spec 增加接线与 disabled 属性断言）；② isUnknownSelfFormResult 收紧：raw 为数值 code 对象时须同时满足「错误对象自身数值 code === raw.code」（core preserveResultError 分支才复制 resData.code，src/core/http/instance.ts:166）才判业务已知，否则（含 HTTP 层错误即使网关在非 200 响应回数值 code JSON）一律判未知并同键重放，与旧 resultReasons.js:196-198 在两种传输层下逐分支等价（selfFormModel.spec 增加该用例与业务同形对照）。
> - 自检记录（worktree D:/hf-project/oa-worktrees/oa-web-T-0039）：`pnpm exec eslint <17 个文件>` 通过；`pnpm exec prettier --check <17 个文件>` 通过；`pnpm exec vitest run <5 个 spec>` = 82 passed；`pnpm exec vue-tsc --noEmit` exit 0。未跑全量 `pnpm verify`（并行工友同仓在途文件未收口，非本卡范围）；未连真实后端联调（D19）。

## 01 个人工作汇报（/performance/my/report）

### 路由与权限

- [x] 路由注册：父级 `/performance` 下 `path: 'my/report'`，`name: 'PerfV2SelfForm'`，`meta.label: '工作内容及进度汇报'`，无 meta 权限码字段（router:325-332，组件懒加载 router:38）
- [x] 旧路由注释标明菜单能力为 `perfV2SelfForm`（router:324；菜单门禁走旧 OA `authMenuList`/menuUrl 链，interceptor:48-69）
- [x] 页面级读权限 `canRead = checkCurrActionAuthed('perf:self:read')`，填报权限 `canReport = checkCurrActionAuthed('perf:self:report')`，`created` 中判定且仅 `canRead` 时加载任务（SelfForm.vue:524-528）
- [x] `checkCurrActionAuthed` 实现：取 `authMenus.permissions` 数组做小写全等匹配（interceptor:71-79）——新工程须沿用 `usePermission()` 等价能力与相同权限码
- [x] `canRead === false`：整页替换为 `el-result`「无访问权限」+「返回」按钮（`$router.go(-1)`），不发起任何接口（SelfForm.vue:14-20）
- [x] `canReport === false`：`readOnly` 恒为 true，只读原因文案「无填报权限」（SelfForm.vue:416-431；selfFormModel.js:298-303）
- [x] 状态标签文案与颜色：`NOT_STARTED`未开始/info、`DRAFT`草稿/warning、`REJECTED`已驳回，可重新填报/danger、`SUBMITTED`已提交/success（selfFormModel.js:334-352）

### 状态机与显隐联动

- [x] 表单状态机 4 态：`NOT_STARTED` / `DRAFT` / `REJECTED` / `SUBMITTED`（selfFormModel.js:19-24）；`form.state === 'SUBMITTED'` 只读（selfFormModel.js:301）
- [x] 页面外层渲染链（互斥）：`!canRead` → entries 首次加载中 → 阻塞错误态（`entries.error && !entries.loaded && !activeEntry`，含重试）→ 正常区（SelfForm.vue:14-36, 398-400）
- [x] 正常区内非阻塞错误/说明条：`entries.error` 重试条、`entries.issues` 逐条 warning 条（标题取 `issue.message`，缺省「当前有一项任务说明需要查看」；可打开条目附周期标签）（SelfForm.vue:37-59, 537-544）
- [x] 任务选择器显隐：`entries.loaded && !showBlockingEntriesState && !activeEntry`（SelfForm.vue:401-404）；选择器仅渲染 **pending** 条目（`chooserEntries` 只 map `entries.pending`，SelfForm.vue:405-409, 61-92）
- [x] 单 pending 任务自动打开：`pending.length === 1 && isOpenableEntry` 时自动 `markEntry` 并 `loadForm`，不显示选择器（SelfForm.vue:627-631）；0 个可办理任务显示 `el-empty`「当前没有可办理的本人任务」（SelfForm.vue:62-66）
- [x] 任务行展示：周期标签（缺省「考核期未返回」）+ 状态 tag + `readOnlyReason` + `selfReportDeadlineAt` 填报截止（SelfForm.vue:75-81）；不可打开条目显示「该任务缺少考核期，暂不能打开」（SelfForm.vue:89）
- [x] 只读总开关：`readOnly = historyMode || postSubmitRefreshPending || closedByServer || isSelfFormReadOnly(form, period, canReport)`（SelfForm.vue:416-419）
- [x] 只读原因优先级：提交后冻结（非 history）→「提交已完成，正在读取最新任务」；historyMode → entry.readOnlyReason > SUBMITTED「已提交，不可再改」>「当前记录只可查看」；之后依次 SUBMITTED / closedByServer「本期填报已关闭或锁定」/ 无填报权限 / 任务不可办理（SelfForm.vue:420-431）
- [x] 提交成功冻结 `lockSubmittedSurface`：置 `postSubmitRefreshPending=true`、清 `dirty`/`reviewRequired`，以只读重建渲染文档（`prepareRuntimeDocument(snapshot, true)`）但不替换已填值（SelfForm.vue:719-734）
- [x] 冻结解除唯一路径 `confirmReturnedTask`：重新 GET `/forms/me` 且返回 `form.state === 'REJECTED'` 才解冻并 `applyFormEnvelope`；否则保持冻结与原绑定（SelfForm.vue:741-774）
- [x] 冻结期间「刷新/重试」改道：`loadForm({manual:true})` 在 `postSubmitRefreshPending` 时转调 `confirmReturnedTask`；内部重读走普通路径（SelfForm.vue:932-934）
- [x] 未知结果冻结 `unknownCommand`：`isUnknownResultError`（非数字 code 的 Result，即传输层失败，resultReasons.js:196-198）时保留原 command 与同一幂等键；顶部警示条「上次保存或提交结果未知，已冻结」+「重试这一次操作」（SelfForm.vue:96-105, 1149-1157, 1216-1222, 1178-1186）；`canSaveNow`/`canInvokeSubmit` 仅放行与 unknownCommand 同 action 的操作（SelfForm.vue:491-509）
- [x] 提交确认弹窗在 unknownCommand(action=submit) 时预勾选并禁用复选框，按钮文案变「重试提交」（SelfForm.vue:237-256, 1014-1019）
- [x] 版本过期 `reviewRequired`：`isStaleVersionError`（STALE_VERSION 族，resultReasons.js:25-32）时置 true、重读表单；顶部警示条「表单已被更新，请重新核对后再操作」+「我已重新核对」按钮解除（SelfForm.vue:107-117, 848-850, 1159-1165, 1224-1227）
- [x] 服务端关闭 `closedByServer`：`isFrozenError` 或 reason ∈ {PERF_PERIOD_CLOSED, PERF_HARD_LOCKED, PERF_ALREADY_COMPLETED, PERF_STAGE_CLOSED} 时置 true 并 `loadForm()`（保存与提交流各自错误处理均覆盖，SelfForm.vue:1170-1175, 1230-1235）
- [x] REJECTED 表单必须先保存再提交：服务端只接受对 DRAFT 的提交，保存使 REJECTED 转 DRAFT；`submitFlowWillSaveFirst = dirty || form.state==='REJECTED'`（SelfForm.vue:484-490, 1070；selfFormModel.js:305-319）
- [x] 切换/返回守卫 `beforePeriodChange`：postSubmitRefreshPending / unknownCommand / saving / submitting 各自 $message.warning 阻止；`dirty` 弹 `$confirm`「丢弃并切换」（确认文案「丢弃并切换」）（SelfForm.vue:664-689）
- [x] 读失败分类 `classifySelfFormReadFailure`：reason=PERF_FORM_NOT_FOUND → 展示「本期考核暂不可办理…」并保留屏幕上已有草稿（`preserveDraft`），不置 form=null（SelfForm.vue:949-959；selfFormModel.js:26-27, 359-368）
- [x] 错误文案映射表 `SELF_FORM_ERROR_TEXTS`（19 个 PERF_* reason → 中文指引，含 PERF_KPI_SCORE_INVALID/PERF_BONUS_INVALID/PERF_DEDUCTION_INVALID 边界文案），未映射原因回退 `pageErrorText` 的 fallback（SelfForm.vue:309-329；resultReasons.js:141-153）

### 字段与校验/默认值

- [x] 员工可编辑绑定白名单（其余控件一律 disabled）：`/^self_kpi_\d+_score$/`、`/^self_kpi_\d+_completion$/`、`self_bonus_score`、`self_bonus_reason`、`self_deduction_score`、`self_deduction_reason`（selfFormModel.js:31-39, 84-88）
- [x] 渲染文档制备 `prepareRuntimeDocument(document, readOnly)`：克隆 → `normalizeVFormDocument` 补缺失 vendored 元数据 → `omitUnboundRuntimeInputs` 删除未绑定 KPI_ADJUSTMENT_V1 的输入控件（静态文本/表格/容器保留）→ 非自身绑定全部 `options.disabled=true`；从不改快照原对象（selfFormModel.js:129-139；vformDocumentAdapter.js:251-266, 320-325, 190-205）
- [x] 模板快照解析 `parseSnapshotDocument`：接受 JSON 字符串或已解析对象；`isCompleteDocument`（widgetList+formConfig 结构，templateModel.js:83-91）+ `formConfig.performanceTemplateSchema === 'KPI_ADJUSTMENT_V1'` 双校验，失败返回 null（selfFormModel.js:29, 66-81）
- [x] 工作数据默认值 `buildFormData`：kpiItems 逐项 `score=integerOrEmpty`、`completion=textOrEmpty`（缺 key 跳过）；`self_bonus_score/self_bonus_reason/self_deduction_score/self_deduction_reason`；三个文档内总分行 `self_kpi_score_total`=computedScore.kpiScore、`self_adjustment_score_total`=bonus-deduction（有一侧 null 即 '—'）、`self_total_score`=computedScore.totalScore，服务端值缺失一律显示中性 '—'（selfFormModel.js:141-187）
- [x] 备注 `remark`：默认取 `selfContent.remark`（null → ''），textarea 3 行，placeholder「选填」，只读/冻结/待复核时 disabled（SelfForm.vue:167-177, 875-877）
- [x] 保存体字段（契约零改动，按快照 scoreKeys 顺序构造）：`period{periodType,periodKey}`、`templateVersion`（取 `form.templateVersion`）、`kpiItems[{key,score,completion}]`、`bonus`、`bonusReason`、`deduction`、`deductionReason`、`remark`、`expectedVersion`（= `form.version`）；无任何客户端推导字段（selfFormModel.js:211-234）
- [x] 数值解析 `toIntegerOrNull`：null/undefined/'' → null；整数 number 或 `/^-?\d+$/` 字符串 → 整数；其余 null。文本 `toTextOrNull`：'' → null（selfFormModel.js:189-205）
- [x] 本地完整性门槛 `isSelfFormComplete`：`self_bonus_score`、`self_deduction_score` 与每个 `self_kpi_*_score` 均须可解析为整数（completion/reason 等文本不设本地必填）；keys 为空视为完整（selfFormModel.js:277-292）
- [x] 行级问题分类 `classifyScoreForm`（与预览同一套冻结解析）：缺失→「考核项n分数未填写/加分未填写/减分未填写」、非整数→「需填写整数」、负数、`各项分数合计不能超过 100`、加分 `0 ~ 20`、减分非负；标签映射「考核项n/加分/减分」，内部 key 不外露（scoreFormValidation.js:115-123, 139-210）
- [x] 提交门槛执行点：`openSubmitModal` 与 `confirmSubmit` 双重检查 `liveScoreIssues.length > 0` → `$message.warning('存在 N 个未填写或无效的分数项…')` 且不发请求；按钮保持可点（disabled 仅由流程态决定），无效数据走行级提示而非静默禁用（SelfForm.vue:503-509, 1014-1029, 1039-1042, 826-829）
- [x] 服务端校验细节渲染：`actionableValidationDetails` 把失败 Result 的 `data.details`（字符串或 {message}）渲染为「校验未通过」列表；当前后端契约 details 恒缺省，渲染器为防御性预留（SelfForm.vue:213-224, 1150, 1217；resultReasons.js:297-333）

### 计算与联动

- [x] 实时总分预览 `liveScore = computeLiveScoreTotal({scoreKeys: collectSelfScoreKeys(snapshot), keyPrefix:'self_', formData})`：`total = max(0, kpiTotal + bonus - deduction)`，kpiTotal≤100，bonus∈[0,20]，deduction≥0；必填缺失=INCOMPLETE、越界=INVALID（均 total=null 且有中文 message）（SelfForm.vue:439-448；scorePreview.js:23-105）
- [x] 分数带展示：状态 OK 显示数字否则 '—'；INVALID 时显示 `liveScoreMessage`；`scoreReconcileNote` 仅在**非 dirty** 时对比 live 与服务端 `computedScore.totalScore`，不一致显示「当前总分与已保存的总分不一致（当前 X，已保存 Y）。请核对后再继续。」（SelfForm.vue:145-152, 449-483；scorePreview.js:126-131）
- [x] 渲染器联动 `handleFormChange(fieldName, newValue, oldValue, formModel)`：第四参 formModel（非 Promise）浅拷贝同步回 `this.formData` 并 `projectLiveTotals`；`newValue !== oldValue` 置 dirty；冻结/加载/回填期间忽略（SelfForm.vue:780-796）
- [x] 总分行投影 `projectLiveTotals`：`projectDocumentTotals` 产出「文档实际携带的总分行 → 预览值/‘—'」补丁（预览非 OK 全部置 '—'，绝不显示半推导数字）；`applyTotalPatch` 无变化返回 null 跳过渲染器写入；写入走 `writeDocumentTotals`（优先 renderer.setFieldValue，回退 widgetRef.setValue + fieldModel + 原生 textarea 直写，最后整表 setFormData），投影值仅展示、绝不进保存/提交体（SelfForm.vue:804-825；scoreFormValidation.js:219-295, 328-385）
- [x] 回环守卫：`projectLiveTotals` 写渲染器时临时置 `applyingForm`；`applyFormEnvelope` 全程 `applyingForm=true`，`finishApplyingForm` 在 `$nextTick` 里补 `bindAuthoritativeRenderer + projectLiveTotals` 再复位并强制 `dirty=false`（SelfForm.vue:819-824, 865-906, 907-922）
- [x] 表单套用 `applyFormEnvelope`：读 envelope.data 的 `form/templateSnapshot/selfContent/computedScore`；documentJson 解析失败或 prepareRuntimeDocument 抛错 → `formError='考核表无法显示'`（或 error.userMessage）+ `formErrorCode='PERF_TEMPLATE_VALIDATION_FAILED'`（客户端自造诊断码），renderReady=false，清 dirty（SelfForm.vue:865-906）
- [x] 渲染器重建：v-form-render 对 form-json/form-data 无 watch，每次接受的 GET 须手动 `setFormJson`/`setFormData`（`bindAuthoritativeRenderer`，带能力探测）；`rendererGeneration` 作 `:key` 强制重建实例（SelfForm.vue:155-164, 855-864, 901-903）
- [x] 竞态守卫：entries 用 `entries.requestSeq`、表单用 `formRequestSeq`，响应落地前再比对当前 period 键（`periodType+'|'+periodKey`）与序号，过期响应直接丢弃（SelfForm.vue:549-581, 582-632, 923-969）
- [x] 取值优先级 `collectWorkingFormData`：优先 `renderer.getFormData(false)`（同步对象、非 Promise 才接受，异常吞掉），失败回退 `this.formData`（SelfForm.vue:971-986）
- [x] 提交流 `runSubmitFlow`（一次确认动作内完成）：
  - [x] 确认时捕获 `capturedPeriod`，save 与 submit 两步都绑定该 period，中途切任务不会混周期（SelfForm.vue:1061-1068）
  - [x] `dirty || form.state==='REJECTED'` 时先 `saveSelfDraft`（新幂等键），从 save 响应取 `data.version` 作为 submit 的 expectedVersion；响应缺 number 版本 → `loadForm()` 后读 `form.version`（SelfForm.vue:1070-1095）
  - [x] 无需保存时直接用当前 `form.version`（SelfForm.vue:1096-1100）
  - [x] version 拿不到 → 不发提交，提示「内容已保存为草稿，但提交未完成：未能确认最新版本，请刷新后重试提交」（SelfForm.vue:1101-1109）
  - [x] submit 成功 → `lockSubmittedSurface` + 成功提示 + `loadEntries({reloadOpenedForm:true})`（SelfForm.vue:1115-1120）
  - [x] save 成功但 submit 失败 → 保持「已保存草稿」并给明确重试路径，绝不误报提交成功（SelfForm.vue:1089-1095, 1122-1133, 1149-1177）
- [x] save 响应采纳：`applySaveResponse` 把 `data.totalScore` 合并进 `computedScore`（权威总分展示源）（SelfForm.vue:1143-1148）
- [x] 独立保存 `handleSave`：unknownCommand(action=save) 时直接重放原命令（同键）；否则 `canSaveNow` 通过后 `executeCommand`，成功后 `loadForm()` 重读并提示「草稿已保存」（SelfForm.vue:1002-1013, 1187-1215）
- [x] 定位联动 `openLiveIssue`：`locateScoreField` 经 renderer.getWidgetRef 拿 widget → scrollIntoView 居中 + 持久高亮类 `perf-locate-highlight`（非 scoped 样式，作用于 vendor DOM）+ 尝试 focus()；定位失败 `$message.warning('未能自动定位到该位置…')`，绝不虚报（SelfForm.vue:198-211, 836-847, 1394-1402；scoreFormValidation.js:40-50, 69-107）
- [x] `optionData` 传给 v-form-render 恒为 `{}`（从未填充，SelfForm.vue:159, 370）——迁移时可按新渲染器等价空传

### 按钮清单

- [x] 「返回任务列表」：`showBackToTasks = activeEntry && !historyMode && pendingCount > 1`，点击走 beforePeriodChange 守卫后清 activeEntry（SelfForm.vue:9, 410-412, 646-654）
- [x] 「返回待办」：`historyMode && pendingCount > 0`；pending 恰 1 条时直接 openEntry，否则回选择器（SelfForm.vue:10, 413-415, 655-663）
- [x] 无权限页「返回」：`$router.go(-1)`（SelfForm.vue:16-18）
- [x] 任务加载失败「重试」（阻塞/非阻塞两处同调 `loadEntries`）（SelfForm.vue:33, 46）
- [x] 任务行「办理/查看」：`entryOpenable(entry)`（isOpenableEntry：periodType ∈ MONTHLY/QUARTERLY 且 periodKey 非空字符串）才显示，文案按 listKind 区分（SelfForm.vue:82-88；selfFormEntries.js:7, 16-21）
- [x] 未知结果条「重试这一次操作」：submit 类弹确认框（预勾选），save 类直接 executeCommand（SelfForm.vue:104, 1178-1186）
- [x] 「我已重新核对」：清除 reviewRequired（SelfForm.vue:116, 848-850）
- [x] 表单错误条「重试」：`loadForm({manual:true})`（冻结期改道 confirmReturnedTask）（SelfForm.vue:130, 932-934）
- [x] 操作栏「保存草稿」：`v-if="!readOnly"`，`type=primary`，loading=saving，disabled=`!canSaveNow`（canReport && !readOnly && !reviewRequired && !saving && !submitting && form+snapshot 就绪 && 有周期 && unknownCommand 兼容）（SelfForm.vue:180-187, 491-496）
- [x] 操作栏「提交填报」：`v-if="!readOnly"`，`type=success`，disabled=`!canInvokeSubmit`（同上但用 canInvokeSelfSubmit 流程门：state ∈ NOT_STARTED/DRAFT/REJECTED），点击 openSubmitModal（SelfForm.vue:188-194, 503-509；selfFormModel.js:313-319）
- [x] 操作栏「刷新」：恒显，disabled=formLoading，`loadForm({manual:true})`（SelfForm.vue:195）
- [x] 提交确认弹窗：不可点遮罩关闭；说明文案按 `submitFlowWillSaveFirst` 区分「先保存当前内容（含未保存的修改）再提交」/「确认当前已保存的完整内容」；复选框文案同区分；unknownCommand(action=submit) 时附「重试会再次提交刚才的提交」警示；footer 取消/确认提交（或「重试提交」）（SelfForm.vue:229-258, 1030-1046）
- [x] 待完善事项条（`liveScoreIssues.length && !readOnly`）：行级链接点击 openLiveIssue 定位（SelfForm.vue:198-211）
- [x] 校验未通过条（`serverValidationDetails.length`）：逐行只读展示（SelfForm.vue:213-224）

### 接口调用

> 新工程实现时一律从 `@/api/performance-v2-eval` 导入等价函数；路径/参数/字段名按下表零改动。

- [x] `listMyFormEntries()`：`GET /performance/appraisal/v2/forms/me/entries`，无业务查询参数、不带身份字段；`preserveResultError: true, showError: false`；无幂等键（selfFormApi.js:34-41, 16）
- [x] `getSelfForm(period)`：`GET /performance/appraisal/v2/forms/me`，params `{periodType, periodKey}`；`preserveResultError: true, showError: false`（保留 Result 以分类 PERF_FORM_NOT_FOUND / PERF_FORBIDDEN / PERF_DATA_SCOPE_DENIED）；无幂等键（selfFormApi.js:43-56）
- [x] `saveSelfDraft(body, idempotencyKey)`：`PUT /performance/appraisal/v2/forms/me/self`，头 `Idempotency-Key`（调用方缺省时 API 层才补生成，新逻辑命令一律页内生成传入）；body 见「字段与校验」（selfFormApi.js:69-79）
- [x] `submitSelfForm(body, idempotencyKey)`：`POST /performance/appraisal/v2/forms/me/self/submit`，头 `Idempotency-Key`；body `{period{periodType,periodKey}, expectedVersion, confirm: true}`，不含任何表单内容（selfFormApi.js:91-101；selfFormModel.js:237-246）
- [x] 幂等键生成 `generateIdempotencyKey`：优先 `crypto.randomUUID()`，回退 Math.random 模板 UUID（idempotencyKey.js:10-21）；一次逻辑命令一键，unknown-result 重放复用同一键（command.key 全程保留，SelfForm.vue:999, 1113, 1187-1198）
- [x] 响应用法·entries：`data.pending/history/issues` 三个数组（`isEntriesPayload` 结构校验，失败提示「本人任务响应无效，请稍后重试」）；entry 字段消费 `periodType/periodKey/formId/state/selfReportDeadlineAt/hardLockAt/readOnlyReason`（SelfForm.vue:560-571；selfFormEntries.js:9-39）
- [x] 响应用法·getSelfForm：`data.form`（state/templateVersion/version/submittedAt/selfReportDeadlineAt）、`data.templateSnapshot.document`（JSON 字符串或对象）、`data.selfContent`（kpiItems[{key,score,completion}]/bonus/bonusReason/deduction/deductionReason/remark）、`data.computedScore`（kpiScore/totalScore/bonus/deduction）（SelfForm.vue:865-878；selfFormModel.js:163-187）
- [x] 响应用法·save：`data.version`（提交流的 expectedVersion 来源）、`data.totalScore`（权威总分采纳）（SelfForm.vue:1080-1087, 1143-1148）
- [x] 响应用法·submit：仅消费成功/失败本身；成功后不读体，直接冻结+重载任务（SelfForm.vue:1115-1120）
- [x] 错误 Result 契约：HTTP 200 + 顶层数字 code（绩效域失败 -1）+ 顶层 message（唯一用户文案）+ `data.reasonCode`/`data.details`（resultReasons.js:1-21, 104-110）；判定谓词 `isPermissionError`（PERF_FORBIDDEN/PERF_DATA_SCOPE_DENIED）、`isStaleVersionError`、`isFrozenError`、`isUnknownResultError`（resultReasons.js:23-40, 159-198）
- [x] **expectedVersion 来源（唯一）**：`form.version`——独立保存取 GET 的 `form.version`（selfFormModel.js:232）；提交流优先取 save 响应 `data.version`（即最新 form 根版本），缺失才回退重读后的 `form.version`（SelfForm.vue:1080-1087, 1096-1100）；`templateVersion` 只是不可变快照引用，**绝不**作为 expectedVersion（selfFormModel.js:8-9, 225）

### 周期语义

- [x] 本页在旧路由表属 **HANDLING** 类：`ENTRY_CLASS_PATHS.HANDLING` 含 `'my/report'`（entryClass.js:35-45）——但页面**不调用** `GET /periods/discover`，也无周期选择器/下拉
- [x] 周期唯一来源是 `GET /forms/me/entries` 的任务投影：每条 pending/history entry 自带 `{periodType, periodKey}`；`isOpenableEntry` 仅放行 MONTHLY/QUARTERLY 且 periodKey 非空，缺失考核期的任务「暂不能打开」（fail-closed，不自造周期）（selfFormEntries.js:7, 16-26；SelfForm.vue:83-89）
- [x] **无 query 契约**：不从 route/query、时钟或旧别名推导周期（模块注释明示「The page decides when to read or write」，selfFormEntries.js:1-5；selfFormModel.js:294-297 注释「Period identity is never taken from the clock」）
- [x] pending=可办理（listKind 'pending'），history=只读查看（listKind 'history'，historyMode 恒只读）；打开中任务在对账时从 pending 消失则自动切换到对应 history 条目（SelfForm.vue:589-598, 413-415）
- [x] 周期显示标签 `formatHandlingPeriodLabel`：MONTHLY `YYYY-MM` → 「YYYY年M月考核」；QUARTERLY `YYYY-Qn` → 「YYYY年第n季度考核」；其余回退 entry.label / periodKey（periodDiscovery.js:160-173）
- [x] `hardLockAt` 随 entry 保留投影但页面未消费（仅 `selfReportDeadlineAt` 用于「填报截止」展示，SelfForm.vue:80, 140；selfFormEntries.js:35）

### 打印导出

- [x] **无**：旧页无打印、导出、下载逻辑（全文检索 SelfForm.vue 无 print/export/lodop/download 引用）

### 疑似旧问题（只登记，不修改）

- [x] 死代码：computed `authoritativeTotalDisplay`（SelfForm.vue:433-438）与 `liveSubtotalDisplay`（SelfForm.vue:465-475）模板从未引用；`parseScoreInteger` 导入（SelfForm.vue:274）仅被死代码 `liveSubtotalDisplay` 使用
- [x] 死样式：`.score-hint`、`.score-server-label`、`.score-server-value`、`.score-subtotals`、`.score-subtotal strong`（SelfForm.vue:1320-1337, 1367-1377）对应模板元素不存在
- [x] 生产未用导出：`selfFormModel.js` 的 `saveBodyHasDerivedField`（:249-254）与 `isSelfContentComplete`（:260-268）页面未导入，仅单测 `test/unit/specs/performance/v2/selfFormModel.spec.js` 引用（防御性断言辅助）
- [x] `isSelfFormReadOnly(form, period, canReport)` 的 `period` 参数从未使用（selfFormModel.js:298-303），与注释「Submitted, closed, expired, hard-locked…」列出的部分条件（closed/expired/hard-locked）实际靠页面级 `closedByServer`/`historyMode` 补齐，模型函数本身只判 canReport/空 form/SUBMITTED
- [x] 幂等键回退分支用 `Math.random` 生成 UUID（idempotencyKey.js:16-20）：非加密随机；`crypto.randomUUID` 仅安全上下文可用，HTTP 内网部署将恒走回退分支（浏览器支持 Chrome/Edge 新版时通常仍可用，D7 环境下风险低但存在）
- [x] 疑似边界缺陷：`finishApplyingForm` 在 `$nextTick` 内按 `projectLiveTotals() → dirty=false → applyingForm=false` 顺序复位（SelfForm.vue:907-922），但 formData 深度 watcher 异步触发（SelfForm.vue:386-393），触发时 `applyingForm` 已复位——当 `applyTotalPatch` 实际改值（如服务端 computedScore 缺失/与本地预览不一致导致总分投影从 '—' 变为数字）时，加载完成后 `dirty` 会被误置 true（后果：scoreReconcileNote 被掩蔽、提交弹窗恒显示「先保存当前内容」、切换任务弹丢弃确认）。仅边界场景，正常加载（服务端总分与预览一致）投影无变化不触发
- [x] `openEntry` 在 `postSubmitRefreshPending` 时静默 `return false` 无用户提示（SelfForm.vue:637），对比 `beforePeriodChange` 的同类拦截均有 $message.warning，交互不一致
- [x] history 任务无浏览入口：`entries.history` 全量加载并参与对账（SelfForm.vue:567, 589-621），但任务选择器只渲染 pending（SelfForm.vue:405-409），页面无任何列表/按钮可主动打开历史条目；historyMode 仅经「打开中的任务已移入 history」的提交后对账路径进入，出口仅「返回待办」
- [x] `formErrorCode = 'PERF_TEMPLATE_VALIDATION_FAILED'` 为前端自造诊断码（SelfForm.vue:885, 896），错误条「诊断码：」处（SelfForm.vue:129）可能显示非后端 reasonCode 的客户端码（仅当 formErrorCode 恰为该值时；该处 v-if 只匹配 PERF_FORM_NOT_FOUND，故实际不显示，逻辑冗余）


# 绩效 v2 员工绩效评分核对表（分节）

> 本节为「员工绩效评分」迁移核对表。旧源码基准：`D:/hf-project/oa/frontend`（只读参考），
> 实时读取 commit `76d3468578c79a71bf2c14c58f364049fc76109a`（2026-11-11）。
> 下文引用缩写（均相对旧前端 `src/`）：
> - `EvaluatorScore.vue` = `views/performance/v2/evaluatorScore/EvaluatorScore.vue`（实测 2470 行）
> - `model` = `views/performance/v2/evaluatorScore/evaluatorScoreModel.js`（实测 1046 行）
> - `mixin` = `views/performance/v2/shared/periodDiscoveryMixin.js`（实测 606 行）
> - `switch` = `views/performance/v2/shared/HandlingPeriodTypeSwitch.vue`（实测 214 行）
> - `periodDiscovery` = `views/performance/v2/shared/periodDiscovery.js`
> - `entryClass` = `views/performance/v2/shared/periodDiscoveryEntryClass.js`
> - `resultReasons` = `views/performance/v2/shared/resultReasons.js`
> - `scorePreview` = `views/performance/v2/shared/scorePreview.js`
> - `validation` = `views/performance/v2/shared/scoreFormValidation.js`
> - `adapter` = `views/performance/v2/shared/vformDocumentAdapter.js`
> - `templateModel` = `views/performance/v2/templates/templateModel.js`
> - `api` = `api/performanceV2/evaluatorScoreApi.js`；`schemeApi` = `api/performanceV2/schemeApi.js`
> - `idempotencyKey` = `api/performanceV2/idempotencyKey.js`
> - `router` = `router/performance/index.js`；`interceptor` = `interceptor/index.js`

## 02 员工绩效评分（/performance/evaluator/score）

### 路由与权限

- [x] 路由注册：父级 `/performance`（router:86）下 `path: 'evaluator/score'`、`name: 'PerfV2EvaluatorScore'`、`meta.label: '员工绩效评分'`，meta 无权限码字段（router:333-341，组件懒加载 router:41）
- [ ] 旧路由注释标明菜单能力为 `perfV2Scoring`（router:333）；菜单门禁走旧 OA `authMenuList`/menuUrl 链（interceptor:48-69）
- [x] 页面级 4 个权限码，`created` 中判定：`canRead='perf:score:read'`、`canSave='perf:score:save'`、`canReject='perf:score:reject'`、`canSubmit='perf:score:submit'`；仅 `canRead` 时发起周期发现（EvaluatorScore.vue:937-949）
- [x] `checkCurrActionAuthed` 实现：取 `authMenus.permissions` 数组做小写全等匹配（interceptor:71-79）——新工程须沿用 `usePermission()` 等价能力与相同权限码
- [x] `canRead === false`：整页替换为 `el-result`「无访问权限」+「返回」按钮（`$router.go(-1)`），不发起任何接口（EvaluatorScore.vue:24-30）
- [x] 周期类型切换器（月度/季度）与周期下拉仅 `canRead` 时渲染（EvaluatorScore.vue:8-21）
- [x] 按钮权限矩阵：「报送评分（N人待报）」`v-if="canSubmit && pendingSubmitCount > 0"`；占位「暂无可报送评分」（disabled）`v-else-if="canSubmit && overview.incomplete"`；无权限文案「您没有报送评分的权限」（EvaluatorScore.vue:131-144）
- [x] 操作栏三按钮权限：保存草稿 `disabled=!canInvokeSave`（含 `canSave` 权限，EvaluatorScore.vue:857-863）；驳回 `disabled=!canRejectNowVisible`（含 `canReject`，EvaluatorScore.vue:868-874）；报送 `disabled=!canInvokeSingleSubmit`（含 `canSubmit`，EvaluatorScore.vue:890-897）

### 状态机与显隐联动

- [x] 评分副本状态机 5 态：`NOT_STARTED` / `DRAFT` / `SUBMITTED` / `WITHDRAWN` / `INVALIDATED`（model:38-44）
- [x] 员工自评可见（可评分）规则：`employeeFormState ∈ {SUBMITTED, WAITING_EVALUATORS, COMPLETED}`（model:53-57, 277-279）；其余一律「等待员工自评」
- [x] 页面外层互斥渲染链：`!canRead` → 周期发现 loading → 周期发现 error（重试条）→ 无任何周期空态（提示「仅显示已分配给您的评分周期，不会按当前日期推断」）→ HANDLING 权威不可用空态（提示 + 重试）→ `!hasValidPeriod` → 正常区（EvaluatorScore.vue:24-62）
- [x] 未知结果冻结 `unknownCommand`：非数字 code 的传输层失败（resultReasons:196-198）时保留原命令与同一幂等键；顶部警示条「上次操作结果未知，已冻结」+「重试这一次操作」（submit/reject 弹窗打开期间不显示）（EvaluatorScore.vue:63-73, 2012-2024, 2086-2090）；各门控仅放行与 unknownCommand 同 action 的操作（EvaluatorScore.vue:862, 873, 888, 892）
- [x] 版本过期复核 `reviewRequired`：STALE_VERSION 族（resultReasons:25-32）置 true 并 `refreshAfterDrift`（重读任务+重开当前员工）；警示条三态文案（刷新中/刷新失败保持冻结/已就绪），「我已重新核对」仅当任务与详情两路刷新均成功才可点，点击才解冻（EvaluatorScore.vue:75-93, 842-849, 1398-1406, 2092-2095, 2149-2156）
- [x] 任务列表三态：loading → error（重试）→ 空任务 `el-empty`「当前周期没有分配给您评分任务」（EvaluatorScore.vue:95-112）
- [x] 列表/详情视图切换 `scoreViewOpen`；行按钮文案 `SUBMITTED` → 「查看评分」否则「打开评分」（EvaluatorScore.vue:115, 221, 209-215）
- [x] 详情互斥链：detailLoading → detailError（`PERF_NOT_ASSIGNED_EVALUATOR` 时按钮为「刷新任务」否则「重试」）→ `scoreUnavailable && evaluatorForm`（info 条「该员工尚未提交自评，暂不能评分」+「重新检查」）→ `score && evaluatorForm` 正常评分区（EvaluatorScore.vue:231-255, 241-242）
- [x] `scoreUnavailable` 只在 GET score 被拒 reason=`PERF_SCORE_NOT_VISIBLE` 时置 true，表单仍渲染员工上下文；两读独立 settle（form 失败即整体失败）（EvaluatorScore.vue:1228-1261）
- [x] 只读总开关 `readOnly = closedByServer || isScoreReadOnly(score, selectedPeriod, canSave)`；模型规则：无 canSave / 无 scoreCopy / `SUBMITTED` 即只读（EvaluatorScore.vue:680-683；model:973-978）
- [x] 列表筛选 `listFilter` 5 项（全部员工/待统一报送/尚未评分/等待员工自评/已报送）；`assignmentStageKey` 互斥优先级 等待自评→待统一报送→已报送→尚未评分→draftOrWithdrawn→unknown；**draftOrWithdrawn/unknown 行只在「全部员工」下可见**（EvaluatorScore.vue:120-128, 787-795；model:398-409）
- [x] 列表列标签：员工自评状态（已提交自评+提交时间 / 待员工提交自评 / 状态暂无法确认，model:283-292）；我的评分状态（可开始评分/评分草稿/已撤回待重评/已报送/等待员工自评/暂无法确认，model:300-308）；报送状态（待统一报送/已报送/尚未评分/已撤回待重新报送/已失效/暂无法确认，model:385-394）；等级列 PENDING 显示「待测算」、FINAL 显示存储等级并附「最终结果」角标（model:66-84, 363-377）
- [x] 详情顶部状态标签优先级：scoreUnavailable「等待员工自评」→ SUBMITTED「已报送」→ closedByServer「本期评分已关闭或锁定」→ 无 canSave「无评分保存权限」→ copyStatus 标签 →「状态暂无法确认」（model:497-516）
- [x] 周期切换守卫 `beforePeriodChange`：unknownCommand → warning 阻止；saving/rejecting/submitting → warning 阻止；`dirty` → `$confirm`「切换考核周期将丢弃未保存的修改」（按钮「丢弃并切换」）（EvaluatorScore.vue:983-1006）；返回列表 `backToList` 同类守卫（EvaluatorScore.vue:1601-1625）
- [x] 打开员工 `openAssignment`：unknownCommand 时 warning 阻止；重置详情面并 `loadTarget`（EvaluatorScore.vue:1185-1197）
- [x] 未保存草稿保护 `preserveDirtyTarget`：已打开且 dirty 的员工在任务刷新（成功/失败/空目录）中不重开、不重置，编辑保留并给出明确提示（EvaluatorScore.vue:1121-1160, 1161-1183）；save/reject 写成功与写失败均解除该保护（正常重开），排除型报送保持（EvaluatorScore.vue:2062-2065, 2081-2083）
- [x] 写失败恢复 `handleWriteError`：unknown-result → 冻结保留命令；stale → reviewRequired+刷新；frozen/in-use/`PERF_PERIOD_CLOSED`/`PERF_ALREADY_COMPLETED`/`PERF_ALREADY_SUBMITTED`/`PERF_SCORE_NOT_VISIBLE` → `closedByServer=true`+刷新；`PERF_NOT_ASSIGNED_EVALUATOR` → 仅重读任务（EvaluatorScore.vue:2073-2109）
- [x] 服务端结构化拒收渲染：`PERF_SCORE_INCOMPLETE`/`PERF_SCORE_EXPLANATION_REQUIRED` 的 `data.details`（`{staffId, scoreCopyIds, code, reason}`，staffId 可能是十进制字符串）经 `scoreIssueDetails` 以姓名解析渲染；`scoreCopyIds` 永不展示；有结构化条目时清空通用 detail 行（EvaluatorScore.vue:2119-2142；model:544-568；EvaluatorScore.vue:594-601）
- [x] 提交阻断条 `submitBlockers` 三类 source：`current`（当前员工行级问题）、`assignment`（已选中且必然阻塞的 NOT_STARTED）、`drift`（确认名单中有人已离开可报送集合，停止整个流程绝不静默缩减）；当前员工修分后即时清除 current 类（EvaluatorScore.vue:354-373, 1666-1675, 1681-1730, 1979-1994, 1383-1389）

### 字段与校验/默认值

- [x] 考核人可编辑绑定白名单：`/^evaluator_kpi_\d+_score$/`、`/^evaluator_kpi_\d+_remark$/`、`evaluator_bonus_score`、`evaluator_bonus_reason`、`evaluator_deduction_score`、`evaluator_deduction_reason`（model:86-94, 643-647）；其余控件（含员工自评回显）一律 disabled（model:736-746）
- [x] 渲染文档制备 `prepareRuntimeDocument`：克隆 → `normalizeVFormDocument` 补缺失 vendored 元数据（adapter:251-266）→ `omitUnboundRuntimeInputs` 删除未绑定 KPI_ADJUSTMENT_V1 的输入控件（adapter:320-325）→ 非 evaluator 绑定（readOnly 时含全部）`options.disabled=true`；从不改快照原对象
- [x] 快照解析 `parseSnapshotDocument`：接受 JSON 字符串或对象；`isCompleteDocument`（templateModel:83-91）+ `formConfig.performanceTemplateSchema === 'KPI_ADJUSTMENT_V1'` 双校验，失败返回 null（model:625-640）
- [x] 快照来源优先级：`score.templateSnapshot.document` 优先，缺失回退 `form.templateSnapshot.document`（EvaluatorScore.vue:1282-1285, 1292）
- [x] 工作数据默认值 `buildFormData(currentDraft)`：kpiItems 逐项 `score=integerOrEmpty`、配对 `_remark=textOrEmpty`；`evaluator_bonus_score/reason`、`evaluator_deduction_score/reason`；三个文档内总分行 `evaluator_kpi_score_total`=computedScore.kpiScore、`evaluator_adjustment_score_total`=bonus-deduction（有一侧 null 即 '—'）、`evaluator_total_score`=computedScore.totalScore，服务端缺值显示中性 '—'；总分键仅展示、绝不进保存体（model:756-795）
- [x] 自评只读回显 `mergeSelfReference`：self kpiItems 的 `_score`/`_completion`、`self_bonus_score/reason`、`self_deduction_score/reason`；参考总分 `self_kpi_score_total`/`self_total_score`/`self_adjustment_score_total`（有值才写）；evaluator 实时投影只覆盖 `evaluator_` 前缀、绝不覆写 self 总分行（model:805-828；EvaluatorScore.vue:1297-1301）
- [x] 整体备注 `remark`：默认 `currentDraft.remark`（null→''）；textarea 3 行；placeholder「选填；个人系数不等于1时需至少填写一条评分说明」；`readOnly || unknownCommand || reviewRequired` 时 disabled；`@input` 触发 dirty 同步（EvaluatorScore.vue:285-296, 1294-1296）
- [x] 保存体 `buildSaveBody`（契约零改动，按快照 scoreKeys 顺序构造）：`period{periodType,periodKey}`、`kpiItems[{key,score,remark}]`、`bonus`、`bonusReason`、`deduction`、`deductionReason`、`remark`、`expectedVersion`（=scoreVersion）；无任何客户端推导字段（model:848-874）；`DERIVED_SAVE_FIELDS` 黑名单佐证设计意图（model:96-116）
- [x] 驳回体 `buildRejectBody`：`period`、`staffId`、`reason`、`expectedVersion`（=form.version）；驳回原因 trim 后必填，空则 warning 且不发请求（model:877-887；EvaluatorScore.vue:1493-1500）
- [x] 报送体 `buildSubmitBody`：`period`、`assignmentSetVersion`（完整目录十进制文本原样）、`items[{staffId,scoreCopyId,expectedVersion}]`（确认子集、稳定服务端顺序、原身份不变）、`confirm: true`（model:889-914）
- [x] 数值/文本解析：`toIntegerOrNull`（null/''→null；整数 number 或 `/^-?\d+$/` 字符串→整数；其余 null）、`toTextOrNull`（''→null）（model:830-846）
- [x] 本地完整性门槛 `isScoreFormComplete`：每个 `evaluator_kpi_*_score` 与 bonus、deduction 均须可解析为整数（文本说明不设本地必填）；keys 为空视为完整；点击保存/报送时不通过 → `showScoreIssues` 行级提示，零请求（后端本就拒收不完整草稿 PERF_SCORE_INVALID）（model:938-955；EvaluatorScore.vue:1461-1477, 851-856, 1815-1818）
- [x] 行级问题分类 `classifyScoreForm`（与预览同一套冻结解析）：缺失→「考核项n分数未填写/加分未填写/减分未填写」、非整数→「需填写整数」、负数、`各项分数合计不能超过 100`、加分 `0 ~ 20`、减分非负；标签「考核项n/加分/减分」，内部 key 不外露（validation:115-123, 139-210）
- [x] 系数说明规则（服务端权威 PERF_SCORE_EXPLANATION_REQUIRED）：页面定位辅助 `emptyExplanationBinding` 按 KPI 评分说明 → `evaluator_bonus_reason` → `evaluator_deduction_reason` → 整体备注 顺序找第一个空说明（任一处填写即满足）（EvaluatorScore.vue:1762-1814）
- [x] 驳回弹窗 reason textarea 3 行必填，unknownCommand 非 reject 时 disabled（EvaluatorScore.vue:396-402, 401）
- [x] assignments 响应严格 fail-closed 校验：`assignmentSetVersion` 须 `/^[0-9]+$/` 十进制文本、`assignmentSetHash` 须非空字符串、items 逐项 staffId/scoreCopyId/expectedVersion 为 number、status 为 string、requiredForCurrentSubmission 为 boolean，任一不符抛「评分任务…无效，请刷新后重试」（model:118-128, 230-273）
- [x] 附加展示列原样保留：`employeeSelfScoreTotal`/`myScoreTotal`/`personalCoefficient`/`personalGrade` 缺键折叠 null（'—'），形状不可用显示「状态暂无法确认」，绝不本地重算/重分类（model:130-165, 261-266）；系数仅 FINAL 时按存储文本四舍五入两位显示（model:178-205, 337-355）

### 计算与联动

- [x] 实时总分预览 `liveScore = computeLiveScoreTotal({scoreKeys: collectEvaluatorScoreKeys(snapshot), keyPrefix:'evaluator_', formData})`：`total = max(0, kpiTotal + bonus - deduction)`，kpiTotal≤100，bonus∈[0,20]，deduction≥0；必填缺失=INCOMPLETE、越界=INVALID（scorePreview:23-105；EvaluatorScore.vue:714-723）
- [x] 总分带：状态 OK 显示数字否则 '—'，INVALID 时显示 `liveScoreMessage`（EvaluatorScore.vue:263-270, 724-729）
- [x] `scoreReconcileNote` 仅在**非 dirty** 时对比 live 与服务端 `currentDraft.computedScore.totalScore`，不一致显示「当前总分与已保存的总分不一致（当前 X，已保存 Y）。请核对后再继续。」（EvaluatorScore.vue:799-806；scorePreview:126-131）
- [x] 行级待完善条（`liveScoreIssues.length && !readOnly`）：链接点击 `openLiveIssue` → `locateScoreField`（scrollIntoView 居中 + 持久高亮类 `perf-locate-highlight` 非 scoped 作用于 vendor DOM + 尝试 focus）；定位失败 warning 不虚报（EvaluatorScore.vue:298-311, 1743-1754；validation:40-50, 69-107）
- [x] 总分行投影 `projectLiveTotals`：`projectDocumentTotals` 只对文档实际携带的 `evaluator_{kpi_score_total, adjustment_score_total, total_score}` 产出补丁（预览非 OK 全置 '—'，绝不显示半推导数字）；`applyTotalPatch` 无变化返回 null 跳过；写入走 `writeDocumentTotals`（优先 renderer.setFieldValue，回退 widgetRef.setValue + fieldModel + 原生 textarea 直写，最后整表 setFormData）；投影值仅展示、不进保存/提交体（EvaluatorScore.vue:1827-1848；validation:212-295, 317-385）
- [x] 渲染器联动 `handleFormChange(fieldName, newValue, oldValue, formModel)`：第四参 formModel（同步对象）浅拷贝整体同步回 formData 并投影；evaluator 可编辑绑定且值变化时单键 patch 替换；`applyingForm/detailLoading` 期间忽略（EvaluatorScore.vue:1368-1390）
- [x] dirty 语义 `editableSignature`：evaluator 分数键+配对说明键+固定 4 键+页面 remark；数值键折叠整数拼写（80 与 "80" 等价）；总分行投影与自评只读回显不计入（model:655-700；EvaluatorScore.vue:1062-1078）
- [x] 回填序列 `applyTargetEnvelopes`：`applyingForm=true` 全程 → 双 envelope 落 formData/remark/snapshot → documentJson 解析失败或 prepareRuntimeDocument 抛错 → `detailError='考核表无法显示'`（或 error.userMessage）+ `detailErrorCode='PERF_TEMPLATE_VALIDATION_FAILED'`（客户端自造诊断码）→ 成功路径 renderReady=true、`rendererGeneration+=1` 重建渲染器、基线采集、dirty=false（EvaluatorScore.vue:1279-1328, 1302-1321）
- [x] `finishApplyingForm` 两级 `$nextTick`：先 `bindAuthoritativeRenderer + projectLiveTotals`，再 `captureCleanEditable + dirty=false + applyingForm=false`；按 rendererGeneration 防过期回调（EvaluatorScore.vue:1339-1367, 1329-1338）
- [x] 渲染器重建：v-form-render 以 `:key="rendererGeneration"` 强制重建，`bindAuthoritativeRenderer` 带能力探测手动 `setFormJson`/`setFormData`（EvaluatorScore.vue:272-283, 1329-1338）
- [x] 取值优先级 `collectWorkingFormData`：优先 `renderer.getFormData(false)`（同步对象、非 Promise 才接受），失败回退 `this.formData`（EvaluatorScore.vue:1407-1422）
- [x] 保存响应采纳 `applyScoreSaveResponse`：`data.version`（number）→ `score.scoreVersion`；`data.totalScore` → `currentDraft.computedScore.totalScore`（权威总分展示源）（EvaluatorScore.vue:1443-1460）
- [x] 独立保存 `handleSave`：unknownCommand(action=save) 直接重放原命令（同键）；否则 `canInvokeSave` + 完整性通过后 `buildScoreSaveCommand`（scoreVersion 缺失或周期缺失返回 null 不发请求）→ `executeCommand`（EvaluatorScore.vue:1461-1477, 1423-1441）
- [x] 报送总流程 `runOverallSubmitFlow`（一次确认动作内完成）：捕获 period → 冻结确认名单 → 当前已选且 dirty 先校验（行级问题阻断零请求）再 `saveScoreDraft` → `loadAssignments()` 权威重读（重开当前目标、刷新每份 expectedVersion）→ `predictableSubmissionBlockers` 阻断 → `resolveConfirmedSubmissionItems` missing 即停（绝不自动缩集/重选）→ `executeCommand` submit；刷新失败绝不误报「无可报送」（EvaluatorScore.vue:1903-2010）
- [x] 单人报送 `openSingleSubmit`：mode='single'、selectedStaffIds=[当前 staffId]；仅当前员工在必报集合时可用（EvaluatorScore.vue:1544-1557, 890-897）
- [x] 批量报送 `openSubmitModal`：候选恒为完整必报集合（不受列表筛选影响），初始全选；弹窗内逐人勾选/全选；空选不能确认（EvaluatorScore.vue:1524-1543, 1631-1648, 809-832）
- [x] 竞态守卫：任务 `assignmentsRequestSeq`、详情 `detailRequestSeq`，过期响应直接丢弃（EvaluatorScore.vue:1115-1116, 1218, 1130, 1242）
- [x] 顶部进度句 `assignmentProgressLine(overview)`：`assignmentOverview` 按 staffId 去重（同人多行保留最阻塞阶段），互斥阶段计数恒等于总人数；完成句「本期评分任务已完成」仅在无人等待时追加（model:411-494；EvaluatorScore.vue:117, 753-759）
- [x] 员工姓名解析 `staffNameOf/formatAssigneeName`：assignments 响应 `staffName` 权威；未解析显示中性占位「未命名员工」，绝不按员工发 GET /forms 取名字或状态（EvaluatorScore.vue:1079-1097；model:212-216）
- [x] 底部操作栏固定定位 `placeScoreActionBar`：mounted 绑 resize + ResizeObserver，按页面 rect 设置 left/width，spacer 撑高；样式 `position:fixed; z-index:1010`（EvaluatorScore.vue:950-959, 1558-1600, 2400-2414）

### 按钮清单

- [x] 周期类型切换（月度/季度 radio-button，服务端不提供的类型 disabled）与周期下拉（活动类型的合法期，含合法扩展期）；pending 提示「正在切换考核周期…」、不可用 hint 文案（switch:1-34, 89-98；EvaluatorScore.vue:9-20）
- [x] 周期发现失败条「重试」→ `retryDiscovery`；权威不可用空态「重试」（EvaluatorScore.vue:42, 54, 971-982）
- [x] 「刷新任务」：任务头右侧，disabled=assignmentsLoading（EvaluatorScore.vue:118）
- [x] 列表筛选 select（EvaluatorScore.vue:122-128）
- [x] 「报送评分（N人待报）」/「暂无可报送评分」（disabled 占位）/「您没有报送评分的权限」（EvaluatorScore.vue:131-144）
- [x] 行操作「打开评分/查看评分」，disabled=unknownCommand||detailLoading（EvaluatorScore.vue:209-215）
- [x] 「返回列表」：scoreViewLocked（unknownCommand 或写操作进行中）时 disabled（EvaluatorScore.vue:223, 760-762）
- [x] 详情错误条「重试」/「刷新任务」（按 PERF_NOT_ASSIGNED_EVALUATOR 区分）；scoreUnavailable info 条「重新检查」（EvaluatorScore.vue:241-242, 254）
- [x] unknownCommand 警示条「重试这一次操作」：save 直接 `executeCommand` 重放（同键）；submit/reject 打开对应弹窗预确认（EvaluatorScore.vue:72, 2012-2024）
- [x] 「我已重新核对」：解除 reviewRequired（EvaluatorScore.vue:86-92, 1398-1406）
- [x] 操作栏「保存草稿」（type=primary，loading=saving）、「报送」（type=success，loading=submitting）、「驳回」（type=warning）（EvaluatorScore.vue:314-335）
- [x] 驳回弹窗：说明文案 + reason 输入 + 取消/「确认驳回」（unknownCommand 时文案「重试驳回」、输入回显冻结原因）（EvaluatorScore.vue:389-418, 1479-1488, 416）
- [x] 报送弹窗：范围说明（重试按冻结范围/单人/多人勾选）、候选全选与逐人 checkbox（含 `copyStatusLabel` 状态）、先保存提示 `submitFlowWillSaveFirst`、未选中员工的未保存修改不参与提示、确认复选框（文案按人数/mode/replay 区分）、取消/「确认报送」（replay 时「重试报送」）（EvaluatorScore.vue:421-484, 925-935）
- [x] serverScoreIssues 条目链接 `openServerIssue`：打开对应员工并定位第一个空说明字段（已打开则直接定位）（EvaluatorScore.vue:347-351, 1785-1798）
- [x] submitBlockers 条目：staffId 非空为链接 `openBlocker`，纯文本仅展示（EvaluatorScore.vue:363-371, 1731-1736）
- [x] 无权限页「返回」：`$router.go(-1)`（EvaluatorScore.vue:27）

### 接口调用

> 新工程实现时一律从 `@/api/performance-v2-eval` 导入等价函数；路径/参数/字段名按下表零改动。

- [x] `discoverPeriods(params)`：`GET /performance/appraisal/v2/periods/discover`，params 仅 `{entryClass:'HANDLING'}`（初始）或 `{entryClass:'HANDLING', periodType}`（切换类型）；`preserveResultError: true, showError: false`；无幂等键（schemeApi:39-56；mixin:212-216, 354-357）
- [x] `getScoreAssignments(period)`：`GET /performance/appraisal/v2/scores/assignments`，params `{periodType, periodKey}`；`preserveResultError:true, showError:false`；无幂等键（api:33-45）
- [x] 响应用法·assignments：`data.assignmentSetVersion`（不透明无符号 64 位十进制 TEXT，原样保留、绝不转 Number）、`data.assignmentSetHash`、`data.items[]`（staffId/staffName/employeeFormState/employeeSubmittedAt/scoreCopyId/status/expectedVersion/requiredForCurrentSubmission + 附加展示列 employeeSelfScoreTotal/myScoreTotal/personalResultState/personalCoefficient/personalGrade）；列表身份与 expectedVersion 永远取自本响应（model:206-273, 10-18）
- [x] `getEvaluatorForm(staffId, period)`：`GET /performance/appraisal/v2/forms/{staffId}`，params `{periodType, periodKey, view:'EVALUATOR'}`（view 参数看似冗余也必须保留）；`preserveResultError:true, showError:false`；无幂等键（api:59-72）
- [x] 响应用法·form：`data.form`（staffName/evaluatorDeadlineAt/version）、`data.templateSnapshot.document`、`data.selfContent`（kpiItems[{key,score,completion}]/bonus/bonusReason/deduction/deductionReason/remark）、`data.selfReferenceScore`（kpiScore/totalScore/bonus/deduction）、`data.assignment.canRejectEmployeeForm`（驳回按钮唯一数据源）（EvaluatorScore.vue:1279-1301；model:987-991）
- [x] `getScore(staffId, period)`：`GET /performance/appraisal/v2/scores/{staffId}`，params `{periodType, periodKey}`；`preserveResultError:true, showError:false`；无幂等键（api:84-96）
- [x] 响应用法·score：`data.scoreCopy.status`（只读判定）、`data.scoreVersion`（PUT expectedVersion 唯一来源）、`data.templateSnapshot.document`、`data.currentDraft`（kpiItems/bonus/bonusReason/deduction/deductionReason/remark/computedScore{totalScore,kpiScore,bonus,deduction}）（model:10-14, 848-874；EvaluatorScore.vue:1288-1301, 1424-1441, 1443-1460）
- [x] `saveScoreDraft(staffId, body, idempotencyKey)`：`PUT /performance/appraisal/v2/scores/{staffId}`，头 `Idempotency-Key`（新逻辑命令页内 `generateIdempotencyKey` 生成后随命令冻结；unknown-result 重放复用同一键；API 层缺省兜底生成仅防御）（api:110-120；idempotencyKey:10-21；EvaluatorScore.vue:1429-1440, 2032-2033）
- [x] `rejectScore(body, idempotencyKey)`：`POST /performance/appraisal/v2/scores/reject`，头 `Idempotency-Key`（同上冻结复用语义）；body 见「字段与校验」（api:130-140；EvaluatorScore.vue:1504-1514, 2034-2035）
- [x] `submitScores(body, idempotencyKey)`：`POST /performance/appraisal/v2/scores/submissions`，头 `Idempotency-Key`（同上）；body `{period, assignmentSetVersion, items[], confirm:true}`（api:156-166；EvaluatorScore.vue:2001-2006, 2036-2037）
- [x] expectedVersion 三个来源（模型头注释冻结约定，model:10-18）：save = score-copy 根 `scoreVersion`（GET /scores/{staffId}）；reject = 表单根 `form.version`（GET /forms/{staffId}）；submit 无根 expectedVersion，`items[]` 逐项携带 assignments 目录原样的 `expectedVersion`；`assignmentSetVersion` 绝不借作任何根 expectedVersion
- [x] 错误 Result 契约：HTTP 200 + 顶层数字 code（绩效域失败 -1）+ 顶层 message（唯一用户文案）+ `data.reasonCode`/`data.details`；本页映射表 `EVALUATOR_SCORE_ERROR_TEXTS` 覆盖 26 个 PERF_* reason，未映射回退 pageErrorText fallback（resultReasons:1-21, 104-110, 141-153；EvaluatorScore.vue:564-590, 971-982, 2073-2109）
- [x] 全部 6+1 个请求（含周期发现）均 `preserveResultError: true, showError: false`，页面自行分类并一次性展示文案（api 各函数；schemeApi:46-55）

### 周期语义（HANDLING 及 query 契约）

- [x] 本页为 **HANDLING** 办理页：`entryClassForPath` 路由表 `'evaluator/score'` ∈ HANDLING（entryClass:35-45, 62-85）
- [x] 初始加载 `loadDiscoveredPeriods`：`GET /periods/discover?entryClass=HANDLING`（不带 periodType）；HANDLING 下仅认 `serverDefault` 权威：能定位到 items 中项即 pin 为 `handlingPeriod`，否则 fail-closed 进 authorityUnavailable（无任何回退，绝不按当前日期推断）（mixin:193-256；periodDiscovery:247-257）
- [x] 同页月/季切换 `switchHandlingPeriodType`：显式切换才带 `periodType=MONTHLY|QUARTERLY` 重发 discover；只 pin 该类型合法 serverDefault；发请求前清空旧权威与全部周期作用域选择；单调 seq 丢弃过期响应；filtered 结果无该类型权威 → fail-closed 不可用（mixin:317-418）
- [x] 周期下拉（合法扩展期选择）`switchHandlingPeriod`：仅在活动类型 items 中查找；同周期幂等返回；走 `beforePeriodChange` 守卫后 `_commitPeriodSelection`（同步 handlingPeriod 并触发 `onPeriodChanged` → 重置任务面并 `loadAssignments`）（mixin:479-525, 461-471；EvaluatorScore.vue:1017-1030）
- [x] query 契约：HANDLING 页路由/query **永不**成为周期来源（`restorePeriodFromRoute` 在 HANDLING 下仅可恢复已列出的当前选择，不落请求参数）；所有读写的 periodType/periodKey 只来自 `pinnedHandlingPeriod(periodDiscovery)`（periodDiscovery:148-152；mixin:533-569, 593-603；EvaluatorScore.vue:1113, 1216, 1427, 1502, 1909）
- [x] 周期作用域请求 20s 有界超时 `PERIOD_REQUEST_TIMEOUT_MS`（periodDiscovery:30, 91-123；mixin:92）
- [x] 周期标签格式：MONTHLY `YYYY-MM` →「YYYY年M月考核」、QUARTERLY `YYYY-Qn` →「YYYY年第n季度考核」，绝不取本地时钟（periodDiscovery:160-173）
- [x] 页面周期错误文案自管：权限失败「无权限访问评分周期」，其余 `pageErrorText` + fallback「周期发现失败，请稍后重试」/「切换考核周期失败，请稍后重试」（EvaluatorScore.vue:971-982, 1007-1016）

### 打印导出

- [x] 无：旧页无任何打印、导出、下载能力（`EvaluatorScore.vue` 与 `evaluatorScoreModel.js` 全文 grep `print/导出/download/lodop/xlsx/excel` 零命中）

### 疑似旧问题（只登记，不修改）

- [x] 死代码 computed×4：`readOnlyReason`（EvaluatorScore.vue:684-693）、`authoritativeTotalDisplay`（:707-713）、`liveSubtotalDisplay`（:741-751）、`canSubmitNowVisible`（:898-903）——全文各仅定义处一次命中，模板与脚本均未引用
- [x] 死方法注册×4：`copyStatusTagType`/`formStateLabel`/`formStateTagType`/`overviewStageLabel` 注册为页面方法（EvaluatorScore.vue:961-965）但本页模板从未调用；模型内部与他页（SelfForm.vue:530-531、Summary.vue:346）走直接 import，与页面注册无关
- [x] 前端无调用方的模型导出：`saveBodyHasDerivedField`（model:917-922）、`isScoreContentComplete`（model:928-936）全前端无 import（finalRatingModel.js:404 另有一份同名副本）；`formStateLabel/formStateTagType`（model:1023-1045）的反向依赖：Summary.vue 从本页 model 跨页 import，模块边界耦合
- [x] 死样式一批：`.assignments-meta`（:2211）、`.assignments-done-hint`（:2220）、`.overview-*`（:2223-2252）、`.action-bar-hint`（:2273）、`.score-subtotals`（:2295）、`.status-band/.status-main/.status-side`（:2310-2329）、`.score-server-*`（:2349-2355）、`.reference-title/.reference-totals`（:2364-2368）、`.staff-id`（:2338）、`.set-version-hint`（:2455）模板均无对应元素（head -486 grep 零命中）
- [x] 硬编码色值与层级：scoped/非 scoped 样式含 `#909399/#606266/#303133/#c0c4cc/#409eff/#e6a23c/#67c23a/#f5f7fa/#ebeef5/#fff` 等十六进制色值（EvaluatorScore.vue:2161-2469）；操作栏 `z-index:1010` 且注释硬编码侧栏 1019/头部 1020（:2396-2414）——新工程颜色/间距必须走设计令牌
- [x] 列表筛选缺口：`assignmentStageKey` 可返回 `draftOrWithdrawn`（model:405-407），筛选下拉仅 5 项无对应选项（EvaluatorScore.vue:122-128），该阶段行（如未列入必报的 WITHDRAWN）只能以「全部员工」查看
- [x] 工具栏完成态空白：`canSubmit && pendingSubmitCount===0 && !overview.incomplete`（全员完成）时既无报送按钮也无占位文案（EvaluatorScore.vue:131-144 三分支均不命中）
- [x] `mixin.switchHandlingPeriod` 对 unknownCommand 静默 `return false`（mixin:487-489），周期下拉换期时用户无任何提示，与页面 `beforePeriodChange` 的 warning 拦截（EvaluatorScore.vue:984-987）交互不一致
- [x] `openSingleSubmit` 在 unknownCommand(action=submit) 时无条件置 `mode='single'`（EvaluatorScore.vue:1544-1548）：若冻结命令实为批量报送，mode 与实际命令不符；弹窗主体因 `isSubmitReplay` 分支优先仍正确显示冻结范围（:427, 439-445），无功能错误但字段语义混乱
- [x] `detailErrorCode='PERF_TEMPLATE_VALIDATION_FAILED'` 为前端自造诊断码（EvaluatorScore.vue:1306, 1317），非后端 reasonCode 词汇
- [x] 幂等键回退分支用 `Math.random` 生成 UUID（idempotencyKey:16-20）：非加密随机；`crypto.randomUUID` 仅安全上下文可用，HTTP 内网部署将恒走回退分支（与 01 节同源问题）
- [x] 权限码小写全等匹配抹平大小写差异（interceptor:74-76）：新工程 `usePermission` 若改大小写敏感匹配，行为将对旧系统产生差异，需对齐



# 绩效 v2 分册核对表 —— 03 我的异议处理

依据标注（均为旧前端只读实时源码）：
- VUE = `frontend/src/views/performance/v2/objectionHandle/ObjectionHandle.vue`
- MODEL = `frontend/src/views/performance/v2/objectionHandle/objectionHandleModel.js`
- API = `frontend/src/api/performanceV2/objectionHandleApi.js`
- SCHEME = `frontend/src/api/performanceV2/schemeApi.js`
- IDEM = `frontend/src/api/performanceV2/idempotencyKey.js`
- MIXIN = `frontend/src/views/performance/v2/shared/periodDiscoveryMixin.js`
- PD = `frontend/src/views/performance/v2/shared/periodDiscovery.js`
- EC = `frontend/src/views/performance/v2/shared/periodDiscoveryEntryClass.js`
- RR = `frontend/src/views/performance/v2/shared/resultReasons.js`
- ROUTE = `frontend/src/router/performance/index.js`

## 03 我的异议处理（/performance/employee/objections）

### 路由与权限

- [x] 旧路由：父级 `path: '/performance'`（ROUTE:86）+ 子路由 `path: 'employee/objections'`、`name: 'PerfV2ObjectionHandle'`、`meta.label: '我的异议处理'`，meta 无权限码字段（ROUTE:347-354）
- [x] 新页路由保持 name 与 label 一致，路径灰度前缀按总纲处理，接口不新增（ROUTE:347-354）
- [x] 页面级权限门禁：`created` 中 `canHandle = checkCurrActionAuthed('perf:objection:handle')`（VUE:409）；门禁保持 `perf:objection:handle`，不得提升为 `perf:score:read`，不得发明新菜单码（ROUTE:342-346 注释冻结说明）
- [x] `checkCurrActionAuthed` 实现是从 `storage.local` 的 `authMenus.permissions` 数组做大小写不敏感匹配（`frontend/src/interceptor/index.js:71-79`），新页用 `usePermission()`/`v-permission` 承接同码
- [x] `canHandle === false` 时整页降级为「无访问权限」结果面板 + 「返回」按钮（`$router.go(-1)`），不渲染任何数据（VUE:27-33）
- [x] `handleWritesAvailable = canHandle === true`，单独控制表格「操作」列的显隐（VUE:174, 381-383）
- [x] `evaluatorStaffIdValid`（登录人 `userInfo.staffId` 为正整数，`created` 时一次性读取）为假时展示「无法确认本人考核人编号，页面只读」警告横幅，且全部写按钮 disabled（VUE:59-67, 180, 187, 384-389, 408-411, 427-435）
- [x] 周期发现权限失败（`PERF_FORBIDDEN`/`PERF_DATA_SCOPE_DENIED`）→ 周期区显示「无权限访问异议处理周期」可重试错误（VUE:37-46, 443-450；RR:23-25, 159-161）（复核修复：新 core 业务失败 reject 为 BusinessError{raw=Result}，须 preservedResultOf 解 raw 后再分类，见 objectionHandleModel.ts preservedResultOf；附 BusinessError 形状用例 objectionHandleWrites.spec/objectionHandleView.spec）
- [x] 处理项读取权限失败 → `itemsDenied` 「无访问权限」面板 + 返回按钮（VUE:110-116, 532-535）（复核修复：同上解 raw；loadItems 改回 .then().catch()，成功分支 fail-closed 解析抛错同样复位 loading 并给出可重试错误，附 view.spec「解析抛错不卡死」用例）

### 状态机与显隐联动

- [x] 页面顶层互斥分支（自上而下）：无权限 → 周期发现 loading → 周期发现 error → 无任何可办周期（`noPeriodsAvailable`）→ 未选中有效周期 → 主面板（VUE:27-58；MIXIN:98-107, 122-125）
- [x] 处理项状态 `ITEM_STATUS` 四值：`PENDING`/`MAINTAINED`/`CORRECTED`/`OVERDUE_UNRESOLVED`；中文标签「待处理/已维持/已更正/逾期未处理」；tag 色 warning/success/success/info（MODEL:21-26, 80-92）
- [x] 异议主状态 `MASTER_STATUS` 四值：`OBJECTION_PROCESSING`/`OBJECTION_OVERDUE_UNRESOLVED_LOCKED`/`OBJECTION_MAINTAINED`/`OBJECTION_CORRECTED`；标签「异议处理中/异议逾期未处理并锁定/全部维持/包含更正」（MODEL:28-33, 94-99）
- [x] 「处理」按钮显隐公式：`canOfferItemHandle = status==='PENDING' && objectionStatus==='OBJECTION_PROCESSING'`（MODEL:208-212）
- [x] 「补录线下处理说明」按钮显隐公式：`canOfferLateNote = status==='OVERDUE_UNRESOLVED' && objectionStatus==='OBJECTION_OVERDUE_UNRESOLVED_LOCKED' && resolutionNoteWritten !== true`（说明一次性、写入后不可再补）（MODEL:220-225）
- [x] `isItemReadOnly = 两者皆否`，对应说明列「已处理，只读」文案（MODEL:228-230；VUE:171）
- [x] 「处理说明」列：`resolutionNoteWritten ? '已填写' : '—'`（VUE:161-165）
- [x] 行「说明」列四档文案：可办理 → 「可维持原评分或更正本人 KPI/加分/减分/备注」；可补录 → 「逾期未处理：仅登记线下处理，不可更正锁定结果」；`OVERDUE_UNRESOLVED`（已有说明）→ 「逾期未处理：已补录线下处理说明（不可变更）」；只读 → 「已处理，只读」（VUE:166-173）
- [x] 异议主状态 tag：`OBJECTION_PROCESSING` 为 warning，其余 info（VUE:147-153）
- [x] `pendingWrite`（未知结果保留命令）存在 → 顶部横幅：标题区分 handle/late（含 objectionId 与动作），正文提示「用完全相同的内容重试，重试不会重复提交」，附「按原请求重试」（`retainedWriteReplayable` 才可用）与「放弃该命令」两按钮（VUE:69-82, 393-406, 897-933）
- [x] `retainedWriteReplayable`：保留命令的 period 与当前 selectedPeriod 完全一致才允许重试（VUE:401-406）；`handleWriteRetry` 发现周期已切换则作废保留命令并提示（VUE:898-906）
- [x] `outcome` 结果横幅：`kind==='late'` 用 info 否则 success，可关闭（close → `outcome=null`）（VUE:84-106, 779-789, 862-867）
- [x] `outcome.correction` 存在时渲染「更正前后差异」10 项 descriptions：更正前/后 KPI 合计、加分、减分、总分、评分版本（VUE:90-104）
- [x] 列表加载态：首次加载且列表为空 → loading 块「加载异议处理项...」（VUE:108, 505）
- [x] 列表错误 → 错误 alert + 「重试」（`loadItems()`）（VUE:118-127, 524-537）
- [x] 列表为空 → 空态「当前周期没有指向您的异议处理项」+ 提示「这里只显示需要您处理的异议」（VUE:129-133）
- [x] 处理对话框（640px，禁点遮罩关闭）：`handleDialog.open` 控制；CORRECT 动作下才渲染 KPI/加分/减分/备注/更正范围编辑区（VUE:200-206, 231-253）
- [x] 补录对话框（560px）：`lateDialog.open` 控制；含 info alert「仅登记线下处理，不可更正锁定结果」（VUE:264-279）
- [x] 写提交中（`writeSubmitting`）：周期下拉 disabled（VUE:14）、刷新/加载更多/处理/补录按钮 disabled（VUE:140, 176-189, 195）、对话框内全部控件 disabled（VUE:216-249）
- [x] 周期切换守卫 `beforePeriodChange`：写提交中直接否决并 warning「异议处理请求进行中，请等待完成后再切换考核周期」（VUE:462-468）
- [x] 打开对话框的前置拦截：处理对话框为 `writeSubmitting || pendingWrite || !evaluatorStaffIdValid` 时不可打开（VUE:549-552）；补录对话框仅 `writeSubmitting || pendingWrite`，无 evaluatorStaffIdValid 检查（VUE:568-570，补录入口靠按钮 disabled 拦截）；新代码如实承接，补录前置不含考核人编号检查

### 字段与校验/默认值

- [x] GET 行字段冻结 8 个：`itemId, objectionId, objectionStatus, employeeStaffId, employeeStaffName, status, itemVersion, resolutionNoteWritten`；缺失字段按 null 复制，`itemId/objectionId/itemVersion` 必须为正整数否则整页 fail-closed 解析错误（MODEL:48-57, 113-121, 129-167）（复核修复：解析发生在 loadItems 的 .then 成功分支内，其抛错经 .catch 接住——loading 复位、首页清空、itemsError 显示 fail-closed 文案并提供「重试」，不再出现加载态死锁；附 view.spec 用例）
- [x] `resolutionNoteWritten` 归一化为布尔（非 true/false 值 → `=== true` 结果，即 false）（MODEL:157-159）
- [x] `employeeStaffName` 仅展示用：非字符串/空串/纯数字一律渲染中性占位「未提供姓名」，绝不回退显示 `employeeStaffId`（MODEL:40, 183-201；VUE:417-422）
- [x] 处理对话框默认值：action `'MAINTAIN'`、resolutionNote `''`、kpiRows `[{key:'',score:null}]`、bonus `0`、deduction `0`、remark `''`；每次打开重置（VUE:356-365, 553-562）（复核修复：旧 element-ui 的 input-number 对 null 初值在 immediate watcher 中转为 0 并回写，旧页切到更正后得分即为 0 可直接提交；新 element-plus 对 null 保持为空会导致提交被拦，故新页 KPI 行 score 初值直接取 0 等价承接旧最终状态，用户清空仍被 normalizeCorrectionInput 拦截）
- [x] 处理说明：textarea rows=3、maxlength=500、必填（表单 required 标记 + 提交时 trim 非空校验「请填写处理说明后再提交」）（VUE:221-229, 612-619）
- [x] KPI 行：key 文本输入（提示「需覆盖考核表冻结的全部 KPI 键」）+ score `el-input-number` min=0 step=1 step-strictly；至少保留 1 行（删除按钮在 `kpiRows.length<=1` 时禁用）；可「添加 KPI」（VUE:233-238, 542-548）
- [x] 加分：`el-input-number` min=0 max=20 step=1 step-strictly（VUE:241-243）
- [x] 减分：`el-input-number` min=0 step=1 step-strictly（VUE:244-246）
- [x] 备注：textarea rows=2、maxlength=200、可空；提交时 trim，空白归一为 null（VUE:247-249；MODEL:375-378）
- [x] CORRECT 归一化校验（`normalizeCorrectionInput`）：kpiItems 非空数组、每项 key trim 非空且不得重复、score 非负整数；bonus 为 0~20 整数；deduction 非负整数；任何不满足直接 error 阻断提交（MODEL:335-379；VUE:621-628）
- [x] API 层二次校验（契约保护，不替代前端校验）：`requireCorrectionShape` 允许 score/bonus/deduction 取 0；MAINTAIN 携带 correction 直接拒绝（「维持原评分不携带任何更正内容」）（API:57-100, 191-193）
- [x] 补录说明：textarea rows=3、maxlength=500、必填（「请填写处理说明后再提交」）（VUE:285-294, 679-684）
- [x] `expectedVersion` 必须为正整数，页面与 API 双重校验，语义是「该处理项 itemVersion，不得借用异议主记录 version」（API:197-201, 261-265；MODEL:244-249, 271-273）
- [x] 处理动作单选固定两值：`MAINTAIN`（维持原评分）/`CORRECT`（更正本人评分），其他值 API 拒绝（VUE:216-219；API:185-187）

### 计算与联动

- [x] 前端绝不重算总分/等级/系数：correction 只含 kpiItems/bonus/deduction/remark，总分、等级、系数由服务器按原考核表重算（MODEL:330-334；VUE:239, 251, 581-585）
- [x] `outcome.correction` 原样渲染服务器返回的 previous/corrected 事实，绝不本地推导（VUE:787-789 注释与实现）
- [x] 成功详情文案联动：`waitingForOtherItemsLabel` —— `waitingForOtherItems===true` → 「等待其他处理项」，否则取 `finalConclusionLabel`；两者皆无 → 「处理完成」（MODEL:322-327；VUE:785）
- [x] `finalConclusionLabel`：`OBJECTION_MAINTAINED` → 「全部维持：不生成新结果版本，重新开启员工确认窗口」；`OBJECTION_CORRECTED` → 「包含更正：统一重算，新结果版本已回原发布组待发布」（MODEL:311-320）
- [x] 提交确认弹窗文案（$confirm，type warning）：MAINTAIN 与 CORRECT 各自固定文案，确认后二次校验周期快照一致，不一致作废提示「考核周期已切换，请重新处理/重新登记」（VUE:637-653, 692-707）
- [x] 幂等保留状态机：提交时生成一个 Idempotency-Key 并绑定快照（period/objectionId/evaluatorId/itemId/action/note/correction/expectedVersion）；unknown 传输失败保留 `pendingWrite` 等待同 key 重放；OBJECTION_HANDLE_REFRESH 家族确定性失败清命令并刷新列表；其余失败清命令仅报错不刷新（VUE:720-818, 819-896；RR:74-81, 196-198, 234-236）（复核修复：写链路改回 .then().catch()，成功应答 fail-closed 解析抛错同样进入统一失败落定（判未知 → writeSubmitting 复位 + 保留同键重放，不再卡死）；三类失败分类统一经 preservedResultOf 解 BusinessError.raw 后消费，附 writes.spec 的 BusinessError{raw=Result}/{raw=axios 错误}与解析抛错用例）
- [x] 重放严格性：保留命令存活期间唯一被接受的提交是「完全同 key 同内容」重放，任何字段不一致直接拒绝（`sameCorrection` 用 JSON.stringify 严格比较）；新 key 仅在无保留命令时生成（VUE:741-757, 830-843；MODEL:282-284）
- [x] 请求序号守卫：`itemsRequestSeq`/`writeRequestSeq` 单调递增丢弃过期响应，过期完成不触碰当前状态（VUE:504-513, 524-526, 772-776, 802-803, 854-859, 880-881）
- [x] 成功后刷新：`loadItems(捕获周期)` 显式传原周期，刷新失败（错误或无权限）提示「已提交，但刷新失败，请手动刷新查看」（VUE:791-801, 869-879）
- [x] 周期变更联动：`onPeriodChanged` → `resetItemsSurface`（清 items/total/hasNext/page/error/denied、递增两序号、复位 submitting、关闭两个对话框）→ `loadItems()`（VUE:469-486）
- [x] 分页联动：`loadMoreItems` 请求 `itemsPage+1` 并 concat 追加；首页失败清空列表，翻页失败保留旧数据（VUE:508-530, 539-541）
- [x] 员工展示名联动：`employeeIdentityLabel(row)` 在表格列、处理对话框、补录对话框三处统一使用（VUE:145, 209, 281）

### 按钮清单

- [x] 「返回」（无权限面板 & 列表无权限面板）：`$router.go(-1)`，无 disabled 条件（VUE:30, 113）
- [x] 「重试」（周期发现错误 alert 内）：→ `retryDiscovery`，无 disabled（VUE:45, 443-450）
- [x] 「考核周期」下拉：value 为 `periodType|periodKey` 拼串，@change → `handlePeriodSelectChange`（split 后 `applyPeriodFromDiscovery`）；disabled = `itemsLoading || writeSubmitting`（VUE:10-24, 374-380, 451-456）
- [x] 「刷新」：→ `loadItems()`；disabled = `itemsLoading || writeSubmitting`（VUE:140）
- [x] 「处理」（行内，type primary）：v-if `canOfferItemHandle(row)`；disabled = `writeSubmitting || Boolean(pendingWrite) || !evaluatorStaffIdValid`；→ `openHandleDialog(row)`（VUE:176-182）
- [x] 「补录线下处理说明」（行内，type warning）：v-if `canOfferLateNote(row)`；disabled 同上；→ `openLateDialog(row)`（VUE:183-189）
- [x] 「加载更多」：v-if `itemsHasNext`；→ `loadMoreItems()`；disabled = `itemsLoading || writeSubmitting`（VUE:194-196）
- [x] outcome alert 关闭按钮：close → `outcome=null`（VUE:85）
- [x] 「按原请求重试」（pendingWrite 横幅，type primary）：disabled = `writeSubmitting || !retainedWriteReplayable`；→ `handleWriteRetry`（VUE:79, 897-928）
- [x] 「放弃该命令」（pendingWrite 横幅）：disabled = `writeSubmitting`；→ `clearRetainedWrite`（VUE:80, 930-933）
- [x] 处理对话框「取消」：disabled = writeSubmitting；→ `closeHandleDialog`（VUE:257, 564-567）
- [x] 处理对话框「提交维持/提交更正」（文案随 action 切换）：loading = writeSubmitting；→ `submitHandleFromDialog`（VUE:258-261, 390-392, 605-668）
- [x] 处理对话框「添加 KPI」：disabled = writeSubmitting；→ `addKpiRow`（VUE:238, 542-544）
- [x] 处理对话框「删除」（KPI 行内）：disabled = `writeSubmitting || kpiRows.length <= 1`；→ `removeKpiRow(index)`（VUE:236, 545-548）
- [x] 补录对话框「取消」：disabled = writeSubmitting；→ `closeLateDialog`（VUE:298, 577-580）
- [x] 补录对话框「登记说明」（type warning）：loading = writeSubmitting；→ `submitLateFromDialog`（VUE:299, 674-719）

### 接口调用

（新仓实现一律从 `@/api/performance-v2-eval` 导入封装，禁止页面直调 axios；以下为旧契约，路径/参数/字段零改动）

- [x] `discoverPeriods` → GET `/performance/appraisal/v2/periods/discover`，query `entryClass=HISTORY`（本页路径命中 HISTORY 分类，见「周期语义」节）；`preserveResultError: true, showError: false`；无幂等键（查询）；响应 `data.items[]`（含 periodType/periodKey/label 等）+ `data.serverDefault`（SCHEME:39-56；MIXIN:193-278；PD:269-302）
- [x] `getMyHandlingItems(period, {page, pageSize})` → GET `/performance/appraisal/v2/objections`，query `periodType, periodKey, page, pageSize`（页面固定 pageSize=200，服务端封顶 200；query 另支持 `status` 过滤但页面从未传）；`preserveResultError: true, showError: false`；无幂等键（查询）；响应 `data.items = { items[], page, pageSize, total, hasNext }`，行字段见「字段与校验」节（API:102-141；VUE:335, 508-510；MODEL:129-167）
- [x] `handleMyObjectionItem(objectionId, evaluatorId, period, action, resolutionNote, correction, expectedVersion, idempotencyKey)` → POST `/performance/appraisal/v2/objections/{objectionId}/items/{evaluatorId}`；带 `Idempotency-Key` 请求头；body 精确为 `{ period:{periodType,periodKey}, action:'MAINTAIN'|'CORRECT', resolutionNote, expectedVersion, correction? }`（CORRECT 才带 correction；MAINTAIN 永不带）；`preserveResultError: true, showError: false`（API:143-223）
- [x] 处理响应字段（冻结 8 个）：`itemId, objectionId, state, processedByStaffId, processedAt, correction{previous,corrected}, waitingForOtherItems, finalConclusion`；页面用 state（区分「处理项已更正/已维持」）、waitingForOtherItems/finalConclusion（详情文案）、correction（前后差异表）（MODEL:60-69, 287-293；VUE:779-789）
- [x] `appendMyLateResolutionNote(objectionId, period, itemId, resolutionNote, expectedVersion, idempotencyKey)` → POST `/performance/appraisal/v2/objections/{objectionId}/late-resolution-note`；带 `Idempotency-Key` 请求头；body 精确为 `{ period:{periodType,periodKey}, itemId, resolutionNote, expectedVersion }`，该路由永不携带 action/correction；`preserveResultError: true, showError: false`（API:225-283）
- [x] 补录响应字段（冻结 5 个）：`itemId, objectionId, itemVersion, lateNoteByStaffId, lateNotedAt`（页面仅用于确认成功并刷新，不展示明细）（MODEL:72-78, 296-302；VUE:858-868）
- [x] expectedVersion 来源：全部写命令的 expectedVersion 唯一来源是对应 GET `/objections` 行的 `itemVersion`（`itemHandleCommand`/`lateNoteCommand` 快照构造），绝不借用异议主记录 version，缺失即 fail-closed（MODEL:8-12, 239-279；VUE:630-634, 686-691）
- [x] 幂等键生成：`generateIdempotencyKey()` UUID v4（crypto.randomUUID，老浏览器降级模板法），一个逻辑命令一个 key，unknown 结果重放复用原 key（IDEM:10-21；VUE:757, 843）
- [x] 错误分类消费：`isPermissionError`（周期/列表拒绝态）、`isUnknownResultError`（保留重放）、`isObjectionHandleRefreshError`（清命令+刷新，家族含 `PERF_OBJECTION_NOT_ASSIGNED/PERF_RESOLUTION_NOTE_REQUIRED/PERF_CORRECTION_FIELD_FORBIDDEN/PERF_HARD_LOCKED/PERF_STALE_VERSION/PERF_OBJECTION_NOT_OVERDUE`）；展示文案统一取 `Result.message`（`messageOf`，兜底「操作失败，请稍后重试」）（RR:74-81, 105-130, 196-198, 234-236；VUE:532-536, 802-817, 880-895）（复核修复：所有谓词入参一律经 objectionHandleModel.preservedResultOf 解 BusinessError.raw 成保留 Result 后消费——BusinessError.code 恒为数值，不解 raw 则三类分类恒失效；messageOf 直接读 rejection.message，业务失败时即 Result.message，等价旧口径）

### 周期语义

- [x] 本页 entryClass 为 **HISTORY**（非 HANDLING）：路由路径 `employee/objections` 在 `periodDiscoveryEntryClass` 的 HISTORY 清单中（EC:46-55, 73-85），周期发现请求带 `entryClass=HISTORY`
- [x] HISTORY 初始周期规则：serverDefault 优先且必须在 items 中，其次恢复仍在列表中的 route.query 周期（`chooseInitialPeriod`；页面未单独调 `restorePeriodFromRoute`，route.query 仅随初次发现消费一次）（PD:349-361；MIXIN:193-268）
- [x] HISTORY 下 `getPeriodParams()` 直接返回 `selectedPeriod`（非 pinned handlingPeriod），用户可在发现列表内自由切换周期（MIXIN:593-603；VUE:451-456）
- [x] 不提供同页 MONTHLY/QUARTERLY 类型切换：`switchHandlingPeriodType` 仅对 HANDLING 页生效，本页未调用（MIXIN:317-324；VUE 无该入口）
- [x] 周期选择必须来自发现列表：`applyPeriodFromDiscovery` 校验候选在 items 内，否则拒绝（MIXIN:432-459）
- [x] query 契约：`getMyHandlingItems` 要求显式 `periodType/periodKey`，缺失抛 `PERF_PERIOD_REQUIRED`（API:50-55, 118-132）；空态文案明示「请使用系统给出的异议处理周期，页面不会按今天自动选期」（VUE:48-52）
- [x] 周期快照防漂移：提交前捕获周期、$confirm 后重读校验、成功刷新显式传回捕获周期、写提交中禁止切换周期（VUE:462-468, 635-653, 692-707, 791）

### 打印导出

- [x] 无 —— 旧页无任何打印（Lodop）或导出代码，重写亦不提供（VUE 全文无相关调用）

### 疑似旧问题（只登记不修改）

- [x] 疑似旧问题：scoped 样式硬编码色值 `#909399/#606266/#fff/#ebeef5` 等 —— 依据 VUE:951-1027（`.page-subtitle`、`.period-selector`、`.result-panel` 等 class 直接写十六进制色值）；新页必须改走设计令牌，不得照搬（新页已全部改用 `--muted/--text/--card/--line/--radius-card` 等设计令牌，`pnpm check:colors` 通过）
- [x] 疑似旧问题：`selectedPeriodValue` 计算属性 setter 为空函数 —— 依据 VUE:374-380；v-model 写入被静默丢弃，实际选中链路是 @change → `handlePeriodSelectChange` → `applyPeriodFromDiscovery`（VUE:451-456），易被误读为双向绑定生效（新页用 `:model-value` 单向绑定 + `@change` 等价承接同一链路，无静默 setter）
- [x] 疑似旧问题：周期切换不清理上一周期的 `outcome` 横幅 —— 依据 VUE:473-486（`resetItemsSurface` 未置 `outcome=null`），切换周期后上一周期的处理结果提示残留显示，可能造成误读（新页按行为保真承接：`resetItemsSurface` 同样不清 `outcome`，待 Owner 裁定是否修复）
- [x] 疑似旧问题：写接口同步抛错路径会使 `writeSubmitting`/`pendingWrite` 卡死并被静默吞掉 —— 依据 VUE:759-773（`pendingWrite` 置位后才调 API，若 `handleMyObjectionItem` 同步 throw 则逃出 then 链，被 VUE:665-667 的 catch 静默吞掉）；因提交前双重预校验实际不可达，仅防御性登记（新页 objectionHandleWrites.ts 按行为保真原样承接，未加防御性 try/catch）
- [x] 疑似旧问题：`appendMyLateResolutionNote` 请求体对象缩进错位 —— 依据 API:270-278（data 内容在 4 格、闭合 `},` 在 2 格，整体少缩进两格）；纯格式瑕疵，无行为影响（复核修正缩进方向描述：是「少缩进」而非「多缩进」；新 api 文件已由地基重写，无此问题）
- [x] 疑似旧问题：GET `/objections` 的 `status` 查询过滤参数页面从未使用 —— 依据 API:124-126 vs VUE:508-510（页面只传 page/pageSize）；契约零改动保留，不擅自删除
- [x] 疑似旧问题：页面局部 `formatPeriodLabel` 与共享 `formatHandlingPeriodLabel` 口径不一 —— 依据 VUE:436-442（回退「YYYY-MM (月度)」）vs PD:160-173（「YYYY年M月考核」）；同一周期两种展示格式并存（新页按旧样保真保留页面局部口径 formatPeriodLabel，不擅自统一）
- [x] 疑似旧问题：处理对话框打开期间「刷新」按钮仍可点击 —— 依据 VUE:140（disabled 条件不含 `handleDialog.open`）；复核修正：旧 el-dialog 有遮罩（element-ui dialog component.vue:56-59 modal 默认 true），指针点击被遮罩拦截，实际仅剩键盘 Tab 聚焦的理论路径；刷新替换 items 数组后对话框仍持旧 row 引用提交，靠服务端 `PERF_STALE_VERSION`（RR:25-32）兜底（新页保持旧 disabled 条件不变，靠 expectedVersion 服务端兜底，待 Owner 裁定）


# 核对表 · performance-v2-eval 分片 04：个人考核结果

> 旧源码基准：`D:\hf-project\oa\frontend` @ `76d3468578c79a71bf2c14c58f364049fc76109a`（2026-11-01）。
> 本文行号未加路径前缀的均指以下文件：
>
> - `PersonalResult.vue` = `D:\hf-project\oa\frontend\src\views\performance\v2\personalResult\PersonalResult.vue`（实测 1365 行，任务卡记 1312 行为代码区行数）
> - `model` = `personalResultModel.js`（同目录）
> - `summaryModel` = `..\summary\summaryModel.js`
> - `api` = `D:\hf-project\oa\frontend\src\api\performanceV2\personalResultApi.js`
> - `schemeApi` = `D:\hf-project\oa\frontend\src\api\performanceV2\schemeApi.js`
> - `idem` = `D:\hf-project\oa\frontend\src\api\performanceV2\idempotencyKey.js`
> - `mixin` = `..\shared\periodDiscoveryMixin.js`
> - `period` = `..\shared\periodDiscovery.js`
> - `entryClass` = `..\shared\periodDiscoveryEntryClass.js`
> - `reasons` = `..\shared\resultReasons.js`
> - `router` = `D:\hf-project\oa\frontend\src\router\performance\index.js`
> - `interceptor` = `D:\hf-project\oa\frontend\src\interceptor\index.js`

## 04 个人考核结果（/performance/my/result）

### 路由与权限

- [x] 路由：父级 `/performance` 下 `path: 'my/result'`、`name: 'PerfV2PersonalResult'`、`meta.label: '考核结果'`，组件懒加载（router:357-362、47）；新工程对应 `PersonalResultView.vue`（任务卡 T-0039 §1 序号 4）
- [x] 路由 meta 仅 label、无路由级权限码；菜单能力注释为 `perfV2SelfForm`（router:355）；页面级权限码在 `created` 钩子用 `checkCurrActionAuthed` 判定三个：`perf:self:read`（可读整页）、`perf:self:confirm`（确认按钮）、`perf:self:objection`（异议按钮）（PersonalResult.vue:582-584）
- [x] `checkCurrActionAuthed` 从 localStorage `authMenus.permissions` 做大小写不敏感精确匹配（interceptor:71-79）；新工程等价走 `usePermission()` 与相同权限码
- [x] `canRead=false` → 整页唯一内容为 el-result warning「无访问权限 / 您没有查看个人考核结果的权限」+「返回」按钮（`$router.go(-1)`），且不发起周期发现（PersonalResult.vue:27-33、585）
- [x] 周期发现被拒（`PERF_FORBIDDEN`/`PERF_DATA_SCOPE_DENIED`，reasons:24、206-208）→ 周期区错误文案固定为「无权限访问个人考核结果周期」（PersonalResult.vue:686-690）
- [x] `GET /results/me` 被拒（同上 PERMISSION 码族）→ `resultDenied=true`，渲染 el-result「无访问权限 / 您没有查看该周期个人考核结果的权限」+「返回」（PersonalResult.vue:59-65、823-826）

### 状态机与显隐联动

- [x] 视图枚举 `RESULT_VIEWS = EMPTY | UNPUBLISHED | PUBLISHED`（model:22-26）；分类规则：`currentResult` 缺失或 `status === 'INVALIDATED'` → EMPTY，`published === true` → PUBLISHED，否则 UNPUBLISHED（model:242-248；PersonalResult.vue:796-804）
- [x] 页面主分支优先级（自上而下互斥）：`!canRead` → 周期发现 loading → 周期发现 error → `noPeriodsAvailable`（发现成功但 items 为空，el-empty「当前没有可查看的个人考核结果周期」）→ `!hasValidPeriod`（el-empty「请选择已发现的考核周期」）→ `resultLoading` → `resultDenied` → `resultPeriodInvalid` → `resultError` → `resultNotOpen`（el-empty「本期员工考核未开启，暂无考核结果」）→ EMPTY（el-empty「当前周期暂无个人考核结果」）→ UNPUBLISHED 卡片 → PUBLISHED 卡片（PersonalResult.vue:27-124）
- [x] 结果状态词表 11 种 + el-tag 类型：PENDING_DEPARTMENT_RESULT=待部门结果/warning、CALCULATED_PENDING_PUBLICATION=已计算待发布/warning、INVALIDATED=当前周期暂无个人考核结果/info、PUBLISHED=已发布/success、PUBLISHED_PENDING_CONFIRMATION=已发布待确认/success、CONFIRMED=已确认/success、CONFIRMED_LOCKED=已确认并锁定/info、OVERDUE_CONFIRMATION_LOCKED=逾期未确认已锁定/info、OBJECTION_PROCESSING=异议处理中/warning、OBJECTION_OVERDUE_UNRESOLVED_LOCKED=异议逾期未决已锁定/info、OVERDUE_AFTER_OBJECTION_LOCKED=异议后逾期已锁定/info；未知值原样显示 enum 文本、tag 兜底 info（model:28-68、305-308、337-339）
- [x] `PERF_EMPLOYEE_ASSESSMENT_DISABLED` 是业务空态而非失败：`resultNotOpen=true`、无 error 样式无重试按钮（PersonalResult.vue:816-822、90-94）
- [x] `resultPeriodInvalid`（`PERF_PERIOD_REQUIRED`/`PERF_INVALID_PERIOD`/`PERF_PERIOD_NOT_FOUND`，reasons:52-56、201-203）→ error alert + 「请重新选择考核周期。」+「重新发现周期」按钮（PersonalResult.vue:67-77、828-831）
- [x] 周期发现失败/结果加载失败兜底文案：「周期发现失败，请稍后重试」「加载个人考核结果失败，请重试」，已知 reasonCode 走页面映射表 `PERSONAL_RESULT_ERROR_TEXTS`（PersonalResult.vue:381-400、693、830、833），`pageErrorText` 仅映射稳定 reasonCode、其余回退 fallback（reasons:141-153）
- [x] UNPUBLISHED 卡片：状态 tag + 「结果待发布」+ 提示语 `unpublishedHint`（PENDING_DEPARTMENT_RESULT→「部门评定尚未完成，本期结果还未形成。」；CALCULATED_PENDING_PUBLICATION→「本期考核结果已计算完成，等待发布。」；其余→「结果待发布」）（PersonalResult.vue:102-122、470-478）
- [x] PUBLISHED 卡片：本期总分 + 个人等级 + 状态 tag + 重确认提示 + 确认截止 + 操作按钮区（PersonalResult.vue:124-172）
- [x] `reconfirmHint`：`published.status` 与 `confirmation.status` 均为 `PUBLISHED_PENDING_CONFIRMATION` 且 `roundNo > 1`（严格 number）→ 显示「结果已更新，请重新确认」（`data-test="reconfirmation-round-hint"`）（PersonalResult.vue:139、488-493）
- [x] `actionDeadlineText`：`published.actions.deadline` 经 `formatBusinessDateTime` 格式化，「暂无」转为空、不渲染（PersonalResult.vue:140、494-500）
- [x] `actionClosedNote`（`data-test="confirm-window-blocked"`）＝ `confirmBlockedReason`：确认与异议均不可提供时显示 `personalResultActionNote`（PersonalResult.vue:157、501-511；model:409-425）：后端 `canConfirm/canObject` 均非 true → 按 `closedReason` 映射 CONFIRMED→「本期结果已确认」、DEADLINE_PASSED→「已过确认时间，不能再确认或提出异议」、OBJECTION_PROCESSING→「异议处理中，暂不能确认或再次提出异议」、NOT_PENDING/未知→「当前不能确认或提出异议」；后端任一为 true 但权限不足 → 「您没有确认或提出异议的权限」（model:152-161）
- [x] 「确认结果」按钮显隐：`canOfferConfirm = canConfirm === true && published.actions.canConfirm === true`（严格布尔，结果状态与浏览器时钟均不做门槛）（PersonalResult.vue:141-149；model:431-434、388-406）
- [x] 「我有异议」按钮显隐：`canOfferObjection = canObject === true && published.actions.canObject === true`，且 `!objectionFormOpen`（PersonalResult.vue:150-155、515-517；model:556-559）
- [x] 确认保留命令恢复区：`pendingConfirmCommand && !confirmSubmitting` → 「重试确认（同一请求）」+「放弃该请求」+「上次确认没有得到结果，请再试一次」（PersonalResult.vue:158-162）
- [x] 异议保留命令恢复区：`pendingObjectionCommand && !objectionSubmitting` → 「重试提交异议（同一请求）」+「放弃该请求」+「上次异议没有得到结果，请再试一次」（PersonalResult.vue:163-167）
- [x] 异议表单区显隐：`objectionFormOpen && canOfferObjection`；表单输入禁用条件 `objectionInputDisabled = objectionSubmitting || Boolean(pendingObjectionCommand)`（PersonalResult.vue:174-217、518-520、595-598）
- [x] 本人异议进度区显隐：`showObjectionProgress = objectionsLoading || objectionsError || ownObjections.length > 0`；三态 loading/error/表格（PersonalResult.vue:219-243、521-524）
- [x] 评分详情弹窗：`formView.visible` 控制 el-dialog（PersonalResult.vue:245-320、610-613）；周期切换/重置时弹窗强制关闭并清空（PersonalResult.vue:747-753）
- [x] 写操作在途时禁止切换周期（`beforePeriodChange` veto）：`confirmSubmitting` → warning「确认请求处理中，请等待完成后再切换考核周期」；`objectionSubmitting` → warning「异议请求处理中，请等待完成后再切换考核周期」（PersonalResult.vue:702-718）
- [x] 周期切换成功（`onPeriodChanged`）→ `resetResultSurface()` 清空全部结果/确认/异议/进度/弹窗状态并递增 4 个请求序号（confirm/objection/objections/formView），再 `loadResult()`（PersonalResult.vue:719-754）
- [x] 异步防陈旧：5 个单调递增 seq（`resultRequestSeq`、`confirmRequestSeq`、`objectionRequestSeq`、`objectionsRequestSeq`、`formView.requestSeq`），过期响应一律丢弃不触达状态（PersonalResult.vue:429、440、444、448、458 及各 then/catch 首行守卫）

### 字段与校验/默认值

- [x] 周期下拉：option `label = formatPeriodLabel(period)`（period.label 优先；MONTHLY → `${periodKey} (月度)`；QUARTERLY → `${periodKey} (季度)`；其余原样 periodKey）、`value = ${periodType}|${periodKey}`、`:key` 同 value 拼接（PersonalResult.vue:8-24、640-646）；仅 `periodReady && items.length` 时渲染选择器（PersonalResult.vue:8）；禁用条件 `resultLoading || confirmSubmitting || objectionSubmitting`（PersonalResult.vue:14）
- [x] `selectedPeriodValue` 计算属性：get 拼接 `periodType|periodKey`，set 为空函数（change 事件显式处理）（PersonalResult.vue:463-469、696-701）
- [x] PUBLISHED 卡片字段：本期总分 = `formatResultScore(published.weightedRawScore)`（数值/数字串两位小数，null/空/非数字 → 「暂无」）（PersonalResult.vue:127-129；model:437-449）；个人等级 = `displayOrDash(published.personalGrade)`（null/空串 → 「暂无」）（PersonalResult.vue:131-133、647-650）
- [x] 异议原因输入：`el-input type="textarea"`，`:rows="3"`、`maxlength="500"`、`show-word-limit`、必填、placeholder「请填写对本期个人考核结果的异议原因」、初始值空串（PersonalResult.vue:179-187、446）
- [x] 异议考核人选择：`el-select multiple`（小尺寸）至少一名，label=`displayName`（null 转空串）、value=`evaluatorId`、`:key` 用 evaluatorId；候选= `published.evaluators` 中 `evaluatorId` 为正整数的服务器快照行，映射 `{evaluatorId, displayName}`，绝不客户端造人（PersonalResult.vue:189-206、512-514；model:526-550）
- [x] 提交前校验顺序：原因 trim 非空（失败 error「请填写异议原因后再提交」）→ 考核人至少一名（失败 error「请至少选择一名本期考核人」）→ 构造命令 `personalResultObjectionCommand`（失败 toast 其 message）（PersonalResult.vue:1085-1100）；API 层再防御校验 reason 非空、evaluatorIds 全为正整数（api:229-252）
- [x] form-view 响应字段消费：`period{periodType,periodKey}`、`published`（严格布尔）、`templateSnapshot{templateName,templateVersion,document}`、`selfContent{kpiItems[key,score,completion],bonus,bonusReason,deduction,deductionReason,remark}`、`selfScore{kpiScore,bonus,deduction,totalScore}`、`evaluators`（仅 `published===true` 时解析：evaluatorId/evaluatorName/score/content；未发布时即使载荷带了也丢弃）（model:714-753）；分数整数严格化（非法→null，model:642-657）
- [x] `GET /results/me` 的 `currentResult` 消费字段（publishedDisplay 全集）：resultId、status、published、resultVersion、resultRowVersion、evaluators[]、weightedRawScore、personalGrade、personalScheme、personalCoefficient、department（剔除 4 个 mutual 系字段）、comprehensiveReference、publishedAt、confirmation、objections、actions（model:270-292、203-211）；`resultVersion` 仅作不可变内容展示，`resultRowVersion` 才是写命令并发字段（model:4-13、470-484）
- [x] confirmation 投影 10 字段（有键才解析；缺失/null 诚实缺席，非对象 fail-closed）：confirmationId、roundNo、status、confirmationDeadlineAt、interactionDeadlineAt、applicableDeadline、resultDataLocked、hardLockAt、confirmedAt、confirmedByStaffId（model:139-150、353-369）
- [x] objections 投影行 3 字段：objectionId、status、submittedAt（model:171-175、503-523）；`GET /objections` 进度行 5 字段：objectionId、resultId、status、submittedAt、finalizedAt（model:177-184、588-610）；两者均不消费 itemVersion/reason/明细
- [x] envelope 解析 fail-closed：缺 `currentResult` 键抛「个人考核结果响应缺少 currentResult」；`data.period` 存在则必须是合法周期身份；`data.objections.items` 非数组抛「异议进度响应缺少 items」（model:218-239、588-610）
- [x] 评分详情弹窗规格：title「评分详情」、width 880px、top 6vh、`:close-on-click-modal="false"`、custom-class `form-view-dialog`；内部提示文案：未发布 info「结果待发布，这里只显示本人自评」、模板不可渲染 warning「考核表暂时无法按模板显示，以下仅展示已有的分数和备注。」、全空「本期暂无考核表内容」、自评缺失「本期尚未提交自评」（PersonalResult.vue:245-320、280-283）
- [x] 无周期时打开弹窗：不发请求，直接 error「请选择考核周期后再查看评分详情」（PersonalResult.vue:614-623）；form-view 错误映射表 `FORM_VIEW_ERROR_TEXTS` 兜底「评分详情加载失败，请稍后重试」（PersonalResult.vue:402-410、637）

### 计算与联动

- [x] `expectedVersion` 唯一来源：当前 `GET /results/me` 行的根并发字段 `resultRowVersion`（正整数），绝不使用不可变内容字段 `resultVersion`；确认命令 `personalResultConfirmCommand` 与异议命令 `personalResultObjectionCommand` 均从同一显示行取 `{resultId, expectedVersion}`，取不到即 fail-closed 抛中文错误（model:461-484、561-580；PersonalResult.vue:884-887、1095-1100）
- [x] 幂等键：每个逻辑命令一枚 UUID v4（`crypto.randomUUID` 或 hex fallback，idem:10-21）；确认/异议各自独立；提交时铸造（PersonalResult.vue:958、1156）；未知传输结果保留原命令原键重放（PersonalResult.vue:1004-1006、1187-1189、1036-1054、1223-1243）；`PERF_CONCURRENT_UPDATE` 允许且仅允许一次 same-key 重放，重放仍冲突则清除命令要求重新读取（PersonalResult.vue:1008-1019、1191-1199）；保留命令在途时主路径关闭，不可能铸造第二枚键（PersonalResult.vue:878、1080）
- [x] 确认交互链：点击「确认结果」→ 构造命令并冻结当轮 round 身份 `{confirmationId, roundNo}` → `$confirm`「请确认您已查看本期个人考核结果。确认后本轮确认不可撤回，是否继续？」（确认按钮「确认已查看」）→ 复核周期未切换（切换则 warning「考核周期已切换，请重新确认」并中止）→ 提交（PersonalResult.vue:873-919）
- [x] 确认提交成功：success「考核结果已确认」→ 用**原捕获周期**刷新 `loadResult(period)`；刷新失败 warning「考核结果已确认，但刷新失败，请手动刷新查看」，绝不把刷新失败误判为写失败（PersonalResult.vue:986-1000）
- [x] 确认提交失败分支（依次）：unknown 传输结果 → 保留命令 + warning「请求结果未知，请使用相同请求重试」；`PERF_CONCURRENT_UPDATE` → 保留命令 + warning「考核结果已被更新，请刷新后重试」+ 刷新原周期（重放后再冲突 → 清除 + 「确认请求仍未完成，请刷新后重新确认」）；`PERF_RESULT_WORKFLOW_DISABLED` → 清除 + 「本轮暂不办理结果确认和异议，历史记录仍可查看」+ 刷新；confirm-refresh 码族（reasons:57-63）→ 清除 + pageErrorText 映射 + 刷新；其余 → 清除 + 「操作未完成，请稍后重试」（PersonalResult.vue:1001-1033）
- [x] 确认重试按钮：先校验命令周期与当前选择一致（不一致 → 清除 + warning「考核周期已切换，原确认请求已作废，请重新确认」），然后以原 payload + 原 key 重放（PersonalResult.vue:1036-1054）；「放弃该请求」→ 清除命令 + warning「已放弃该确认请求。若结果已被确认，刷新后即可看到最新状态」+ 刷新（PersonalResult.vue:1056-1063）
- [x] 异议交互链：点击「提交异议」→ 前端校验 → 构造命令 → `$confirm`「提交后本期考核结果进入异议处理中，原确认倒计时暂停，是否继续？」（确认按钮「提交异议」）→ 复核周期未切换（warning「考核周期已切换，请重新填写并提交异议」）→ 提交（PersonalResult.vue:1074-1124）
- [x] 异议提交成功：success「异议已提交，等待考核人处理」→ 原周期刷新；刷新失败 warning「异议已提交，但刷新失败，请手动刷新查看」（PersonalResult.vue:1169-1183）
- [x] 异议提交失败分支：unknown → 保留命令 + warning（同确认）；`PERF_CONCURRENT_UPDATE` → 同确认语义（「异议请求仍未完成，请刷新后重新提交」）；`PERF_OBJECTION_DEADLINE` → 清除 + warning「异议窗口已结束或已在处理中，请刷新查看本人异议进度」+ 刷新（该码兼表“已在异议中”，刷新后由进度区呈现真实状态，PersonalResult.vue:1200-1208）；`PERF_RESULT_WORKFLOW_DISABLED` → 同确认；objection-refresh 码族（reasons:64-73）→ 清除 + 映射 + 刷新；其余 → 清除 + 兜底（PersonalResult.vue:1184-1220）
- [x] 异议保留命令匹配：重放必须同 key/resultId/reason/evaluatorIds（JSON 序列化全等、顺序敏感）/expectedVersion/周期，否则拒绝执行（PersonalResult.vue:415-417、1144-1154）；重试按钮同样先校验周期（PersonalResult.vue:1223-1243）
- [x] PUBLISHED 且 `canObject` 时自动拉取本人异议进度（`loadMyObjections`，仅传 period，不用 status/page/pageSize 过滤）（PersonalResult.vue:806-808、842-861）；进度加载失败为普通读失败：全局拦截器已展示一次后端 message，页面只显示固定「异议进度加载失败，请重试」+ 重试按钮（PersonalResult.vue:853-860、230）
- [x] 异议进度表 3 列：状态（`objectionMasterStatusLabel`，仅 4 个异议主状态词表有中文：OBJECTION_PROCESSING=异议处理中、OBJECTION_MAINTAINED=全部维持、OBJECTION_CORRECTED=包含更正、OBJECTION_OVERDUE_UNRESOLVED_LOCKED=异议逾期未处理并锁定；未知值一律「未知状态」，与结果根状态词表分开维护）、提交时间、完成时间（均 `formatBusinessDateTime`：正则截取 `YYYY-MM-DD HH:mm`，不按时区换算，不可解析 → 「暂无」）（PersonalResult.vue:232-242；model:78-90、320-323、455-461）
- [x] 评分详情模板渲染：`formViewRuntimeDocument` = `parseSnapshotDocument`（字符串 JSON.parse + 完整性校验 + `performanceTemplateSchema === 'KPI_ADJUSTMENT_V1'`）→ `prepareRuntimeDocument(doc, readOnly=true)` 深克隆并把全部业务控件置 disabled（summaryModel:489-495；evaluatorScore/evaluatorScoreModel.js:625-640、736-746）；本页再对所有 number 控件强制 `options.precision=2`（model:819-843）
- [x] 缺失分数降级：name 匹配 `/(?:^|_)score(?:_total)?$/` 的 number 控件值缺失/空 → formData 填占位符 `—` 并把控件改为禁用只读 text 输入（防止 vendored number 控件把空值显示为 0）；在值保留 number 控件使 0 显示 0.00（model:770-775、845-884）
- [x] 分数文本：`personalResultFormViewScoreText` 数值/数字串两位小数，缺失/占位符 → `—`（el-descriptions 四列 KPI分/加分/减分/总分）（PersonalResult.vue:285-290、305-310；model:759-768）
- [x] 自评区 form data：`formViewSelfFormData` = 自评绑定（`self_*` 键 + kpi item 键 + completion）+ 服务端自评合计（mergeSelfReference，evaluatorScoreModel.js:805-828；summaryModel:498-501）；考核人区 form data：自评引用 + 该考核人 content 绑定 + 服务端合计（`evaluator_*` 键，summaryModel:504-515）；每区独立对象、不共享引用（model:797-817）
- [x] 考核人标题：`formViewEvaluatorTitle` = evaluatorName 或「姓名未维护」，永不显示内部 ID（summaryModel:524-527）；v-for key 优先 evaluatorId，缺失退化 index（PersonalResult.vue:299-303、606-609）
- [x] 周期切换期间写请求完成回写保护：确认/异议成功后的刷新显式携带命令捕获的原周期，防止完成后覆盖到另一周期（PersonalResult.vue:990、1173 及注释 765-773）；`loadResult(periodOverride)` 对非周期身份实参（如裸方法引用转发的 DOM event）回退为当前周期（PersonalResult.vue:774-782）

### 按钮清单

- [x] 「返回」（无权限/读被拒视图）：`$router.go(-1)`，type primary（PersonalResult.vue:30、62）
- [x] 「重试」（周期发现失败）：`retryDiscovery()`，size mini（PersonalResult.vue:45）
- [x] 「重新发现周期」（resultPeriodInvalid）：`retryDiscovery()`，size mini（PersonalResult.vue:76）
- [x] 「重试」（resultError）：`loadResult()`，size mini（PersonalResult.vue:87）
- [x] 「查看评分详情」（resultNotOpen / EMPTY / UNPUBLISHED / PUBLISHED 四处）：`openFormView()`，size mini（PersonalResult.vue:92、98、118、169）
- [x] 「刷新」（UNPUBLISHED / PUBLISHED）：`loadResult()`，size mini，`:disabled="resultLoading"`（PersonalResult.vue:119、170）
- [x] 「确认结果」：v-if `canOfferConfirm`，type primary size small，`:loading="confirmSubmitting"`，`:disabled="Boolean(pendingConfirmCommand)"` → `handleConfirmClick`（PersonalResult.vue:142-149）
- [x] 「我有异议」：v-if `canOfferObjection && !objectionFormOpen`，size small，`:disabled="Boolean(pendingObjectionCommand)"` → `openObjectionForm`（PersonalResult.vue:150-155）
- [x] 「提交异议」（异议表单内）：type primary size small，`:loading="objectionSubmitting"`，`:disabled="Boolean(pendingObjectionCommand)"` → `handleObjectionClick`（PersonalResult.vue:207-215）
- [x] 「重试确认（同一请求）」：type warning size small → `handleConfirmRetry`（PersonalResult.vue:159）
- [x] 「放弃该请求」（确认区）：size small → `abandonConfirmCommand`（PersonalResult.vue:160）
- [x] 「重试提交异议（同一请求）」：type warning size small → `handleObjectionRetry`（PersonalResult.vue:164）
- [x] 「放弃该请求」（异议区）：size small → `abandonObjectionCommand`（PersonalResult.vue:165）
- [x] 「重试」（异议进度失败）：`loadMyObjections()`，size mini（PersonalResult.vue:230）
- [x] 「重试」（form-view 弹窗失败）：`loadFormView`，size mini（PersonalResult.vue:261）
- [x] 无打印按钮、无导出按钮（全模板无 print/download/export 调用）

### 接口调用

> 统一基址 `/performance/appraisal/v2`；除 `GET /objections` 外全部 `preserveResultError: true, showError: false`（失败 Result 原样保留供 reasonCode 分类，页面自行展示一次）。

- [x] `discoverPeriods()` → `GET /performance/appraisal/v2/periods/discover`，query `entryClass=HISTORY`（本页路由表归类，见「周期语义」），无分页游标（schemeApi:39-56；mixin:212-215）；响应消费 `data.items[]`（periodType/periodKey/label? 等）与 `data.serverDefault`（period:269-302）；失败经 `withBoundedTimeout` 20s 兜底（period:30、91-123）
- [x] `getMyResult(period)` → `GET /results/me`，query `{periodType, periodKey}`（api:59-70）；响应消费 `data.{staffId, period, currentResult}`（model:218-239）
- [x] `confirmMyResult(resultId, period, expectedVersion, idempotencyKey)` → `POST /results/{resultId}/confirmation`，body 恰为 `{period:{periodType,periodKey}, action:'CONFIRM', expectedVersion}`，header `Idempotency-Key`（api:129-161）；**带幂等键**；resultId 为路径参数、expectedVersion=该行 resultRowVersion；响应体不消费内容（成功即结算，PersonalResult.vue:986-1000）
- [x] `getMyResultFormView(period)` → `GET /results/me/form-view`，query `{periodType, periodKey}`（api:72-87）；period 非法同步抛 `PERF_PERIOD_REQUIRED`（api:73-76）；响应消费见「字段与校验/默认值」form-view 条目
- [x] `getMyObjections(period)` → `GET /objections`，query `{periodType, periodKey}`（页面不传 status/page/pageSize；api:177-202 支持）；默认 `showError`（全局拦截器展示一次，api:195-201 注释）；响应消费 `data.objections.items[]` 5 字段（model:588-610）；period 非法同步抛 `PERF_PERIOD_REQUIRED`
- [x] `submitMyObjection(resultId, period, reason, evaluatorIds, expectedVersion, idempotencyKey)` → `POST /results/{resultId}/objections`，body 恰为 `{period:{periodType,periodKey}, reason, evaluatorIds[], expectedVersion}`，header `Idempotency-Key`（api:227-270）；**带幂等键**；reason 提交前 trim（api:229）；evaluatorIds 深拷贝发送（api:263）
- [x] 员工身份（staffId/organizationId/actorId）一律服务端解析，前端任何请求不发送（api:24-27 注释）；页面对 route query 中 staffId/resultId/orgId/actorId 的读取函数从未被调用（见疑似旧问题）
- [x] 新工程接口一律从 `@/api/performance-v2-eval` 导入（任务卡 T-0039 §2），页面/composable 禁止直调 axios 或 `@/core/http`

### 周期语义（HISTORY）

- [x] 本页 entry class = **HISTORY**：`'my/result'` 在 `ENTRY_CLASS_PATHS.HISTORY` 冻结路由表中（entryClass:46-54），`GET /periods/discover` 携带 `?entryClass=HISTORY`（mixin:193-215）
- [x] 初始周期选择 `chooseInitialPeriod`（HISTORY 分支）：`serverDefault` 命中 discovered items 则选之；否则 route query 仅作恢复提示且必须命中 items；绝不从本地时钟/月份推断（period:349-361、7-9）
- [x] HISTORY 严格 wire 校验：items 含非法行即抛「周期发现响应包含无效周期」；serverDefault 非法或不在 items 中即抛错（不降级，区别于 HANDLING）（period:269-302）
- [x] `hasValidPeriod` = selectedPeriod 的 periodType 与 periodKey 均非空（mixin:123-125）；结果/进度/form-view 三类请求都有周期 guard，无周期不发包（PersonalResult.vue:783、845、618-623）
- [x] `getPeriodParams()`（HISTORY 分支）直接返回 `selectedPeriod`，无 pinned authority 概念（mixin:593-603）
- [x] 手动切换周期：下拉 change → 解析 `periodType|periodKey` → `applyPeriodFromDiscovery`（必须命中 items；`beforePeriodChange` veto 写在途）→ `onPeriodChanged` → 重置 + 重载（PersonalResult.vue:696-701、719-722；mixin:432-459、461-471）
- [x] 本页不使用 `switchHandlingPeriodType`/`handlingTypeCatalog`（仅 HANDLING 页语义，mixin:317-418），模板中无类型切换控件——迁移时勿带入

### 打印导出

- [x] 无：本页无打印（Lodop/ window.print）与导出（download/blob）行为；仅有上述「查看评分详情」弹窗的只读渲染

### 疑似旧问题（只登记不修改）

- [x] 大面积死代码（computed/方法定义后无任何消费者，已逐一 grep 模板与脚本确认）：`isCurrentPeriodPublished` computed（PersonalResult.vue:479-481）、`formViewSelfData`（534-536）、`dataLockedLabel`（542-547）、`schemeInterval`（548-552）、`departmentLinkedLabel`（553-557）、`departmentCoefficientDisplay`（558-561）、`departmentFinalGradeDisplay`（562-566）、`departmentHasCalculationCoefficient`（567-570）、`departmentReasonDisplay`（576-579）、方法 `evaluatorFormData`（599-601）、`schemeField`（651-654）、`departmentField`（655-658）、`referenceField`（659-663）、`evaluatorDetail`（664-683）、`ignoreRouteIdentity`（755-764，读 route query 却无调用者且命名与行为相悖）；新工程不应搬运，`department` 相关展示事实（系数/等级/原因标签等）以服务器投影字段保留在 model 层即可
- [x] `resultErrorCode` 状态（data:431；reset:725；赋值:788、815）赋值后从未被读取；且 815 行 `(error && error.data && error.data.reasonCode)` 手工取值与 `reasonOf()`（reasons:105-110）重复
- [x] 模板中每个考核人区对 `evaluatorScoreDetail(evaluator)` 独立调用 3 次（v-if:313、:form-json:314、:form-data:315），每次调用都深克隆 document 并返回全新对象（model:878-884 → 838-843），`:form-json` 与 `:form-data` 拿到的是两份不同 clone；每次重渲染整体重算、v-form-render 收到新引用可能整树重渲染——迁移时应改为一次计算（computed/方法缓存后解构使用）
- [x] API 层防御校验错误码语义错位：`confirmMyResult` 的 resultId 非法用 `PERF_WITHDRAW_SELECTOR_INVALID`（评分撤回选择器码，api:131-135）、`submitMyObjection` 同（api:230-234）；`submitMyObjection` 客户端 evaluatorIds 空校验用 `PERF_EVALUATOR_NOT_IN_SNAPSHOT`（服务端"考核人不在快照"码，api:242-247）。均属防御路径（页面已先行校验难触达），接口契约层不受影响，迁移时保留行为或按新 api 层约定如实映射
- [x] scoped 样式硬编码色值 `#909399`、`#606266`、`#f5f7fa` 等（PersonalResult.vue:1271-1273、1289-1293、1302、1333、1351-1355）——新工程一律替换为 `tokens.scss` 设计令牌（D18 门禁）
- [x] `el-descriptions` `:column="4"`（PersonalResult.vue:285、305）为 element-ui 组件；新工程用 Element Plus 等价组件并保持 4 列布局
- [x] `v-form-render` 为 vendored 全局组件：`lib/vform/VFormDesigner.umd.js` 经 `Vue.use(vForm)` 全局安装（旧 main.js:37-38、57，约 3.05MB 定制 Vue2 产物，参见 LI-119）；本页只做只读渲染，新工程走 `src/flow/dynamic-form/` 的 vformDocumentAdapter 渲染层（T-0035 已交付），勿引入 vendored 产物
- [x] model 导出但本页未消费的函数/常量：`hasObjectionsProjection`（model:492-495）、`confirmationStatusIdentifier`（342-344）、`unpublishedHasDerivedField`（612-617）、`displayHasClientDerivedField`（619-624）、`publishedAtDisplay`（626-629）、`OBJECTION_MASTER_STATUS` 枚举（78-83）——疑为对账/测试辅助；新工程按单测需要决定是否承接，页面逻辑不得依赖

### T-0039 实现核验备注（执行会话登记）

- [x] 上列 98 条均已对照旧源码（基准 76d3468）实现并经单测验证（tests/unit/modules/performance-v2-eval/ 4 个 spec，73 用例）后勾选。
- [x] 按钮尺寸等价映射：旧 element-ui `size="mini"` 在 Element Plus 无对应档位，统一映射为 `size="small"`（原 `size="small"` 不变）；无业务行为影响。
- [x] 「模板中每个考核人区对 evaluatorScoreDetail(evaluator) 独立调用 3 次」旧疑点已按核对表建议修复：PersonalResultFormViewDialog.vue 以一次 computed（evaluatorSections）完成每考核人 detail/标题/评语装配，渲染期不再重复深克隆。
- [x] 旧页死代码（ignoreRouteIdentity、departmentLinkedLabel、resultErrorCode、model 层 hasObjectionsProjection 对外导出等）未迁移；其中 hasObjectionsProjection 以模块内私有辅助形式保留（parseObjectionsProjection 内部使用）。
- [x] api 层差异登记（地基交付文件，本卡未改）：新 `getMyObjections` 统一走 `V2_REQUEST_OPTIONS`（preserveResultError:true, showError:false，src/api/performance-v2-eval/personalResult.ts:170），旧实现（personalResultApi.js:195-201）为默认 showError（全局拦截器展示一次后端 message）。页面侧固定文案「异议进度加载失败，请重试」不受影响，仅少一次全局 toast；是否恢复旧展示行为请主控/Owner 裁定。

### 复核修复记录（换人复核意见处置，执行会话登记）

- [x] 【high】本页 10 处 vue-tsc 类型错误已全部修复（实跑 `pnpm exec vue-tsc --noEmit -p tsconfig.app.json` 复核：本页文件 0 error；剩余 117 条 error 均位于并行任务文件，不在本卡范围）：el-tag :type 改返回 EP 五值联合（personalResultDisplay.ts 新增 ResultStatusTagType 类型）、invalidEnvelope/myFormViewError 的 code 改为 `Error & { code: string }`（字符串标记保留）、isSelectableEvaluator 空值收窄、确认/异议成功链 then 回调统一 Promise<boolean>、视图三处 el-alert :title 可空绑定补 `|| ''`、formatPeriodLabel 入参放宽为结构化最小面（接受 selectedPeriod 直传，对齐旧页传参）、spec 的 PersonalResultCommandContext 改从 personalResultCommandShared 导入。
- [x] 【low】copyWithoutMutual 数组入参防御分支已对齐旧实现（personalResultModel.js:203-211 仅 `!source || typeof source !== 'object'` 返回 null，数组按可枚举键复制），移除新增的 Array.isArray 分支。
- [x] 【medium】GET /objections 读失败全局提示差异：维持登记（api 层属地基交付、本卡无权修改；恢复旧行为需主控/Owner 裁定后另行走公共/接口层流程），页面固定文案与 fail-closed 行为与旧一致。
- [x] 【low】.result-card 背景取 var(--bg)（#f4f7fb）近似旧 #f5f7fa：tokens.scss 无等值令牌，D18 禁硬编码色值，新增公共令牌须单独成卡，维持合规取舍并登记。
- [x] 【low】11 处旧 size="mini" 映射为 EP size="small"：维持登记（EP 无 mini 档）。


# 绩效 v2 核对表 —— 05 部门互评

> 旧源码依据缩写（均在本会话实时读取）：
> 页面 = `D:/hf-project/oa/frontend/src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue`（808 行）
> 模型 = 同目录 `mutualEvaluationModel.js`（358 行）
> API = `D:/hf-project/oa/frontend/src/api/performanceV2/mutualEvaluationApi.js`
> 发现 = `D:/hf-project/oa/frontend/src/api/performanceV2/schemeApi.js`
> key = `D:/hf-project/oa/frontend/src/api/performanceV2/idempotencyKey.js`
> mixin = `.../v2/shared/periodDiscoveryMixin.js`；entryClass = `.../v2/shared/periodDiscoveryEntryClass.js`
> pd = `.../v2/shared/periodDiscovery.js`；switch = `.../v2/shared/HandlingPeriodTypeSwitch.vue`；rr = `.../v2/shared/resultReasons.js`
> 拦截器 = `D:/hf-project/oa/frontend/src/interceptor/index.js`；路由 = `D:/hf-project/oa/frontend/src/router/performance/index.js`

## 05 部门互评（/performance/department/mutual）

### 路由与权限

- [x] 新路由 path `department/mutual`（父级 `/performance`，路由:86），name `PerfV2Mutual`，meta.label `部门互评`（路由:364-372）
- [x] 路由 meta 不带权限码；页面在 created 里用 `checkCurrActionAuthed` 同步三个权限码：`perf:mutual:read`→canRead、`perf:mutual:save`→canSave、`perf:mutual:submit`→canSubmit（页面:367-371；checkCurrActionAuthed 从本地 `authMenus.permissions` 忽略大小写匹配，拦截器:71-80）；菜单能力来源标注为 perfV2Mutual（路由:364）
- [x] 无 canRead → 整页只渲染「无访问权限」el-result + 返回按钮，且不发起周期发现与互评读取（页面:24-30；created 仅 canRead 时 `loadDiscoveredPeriods`，页面:360-365）
- [x] 写操作按钮由 canSave/canSubmit 门控：periodAllowsSave=canSave&&hasValidPeriod、periodAllowsSubmit=canSubmit&&hasValidPeriod（页面:338-343）；canSaveCardNow/canSubmitBatchNow 再校验（模型:265-278）
- [x] 权限码与旧系统完全一致，不新增不改名

### 状态机与显隐联动

- [x] 页面主状态为一条 v-else-if 链（页面:24-55），顺序固定：无权限 → 周期发现 loading（「加载周期信息...」，页面:32）→ 周期发现 error（error alert + 重试按钮 `retryDiscovery`→`loadDiscoveredPeriods`，页面:34-43,373-375）→ 无任何可办理周期 `noPeriodsAvailable`（「当前没有可办理的互评周期」，页面:45-49；mixin:103-107）→ 未选中周期 `!hasValidPeriod`（「请选择已发现的考核周期」，页面:51-53；mixin:123-125）→ 主内容
- [x] 主内容分支横幅（页面:56-86）：`unknownCommand && !submitModal.visible` → 「上次操作结果未知，已冻结」warning + 「重试原命令」按钮（loading=savingCard||submitting，页面:65）；`reviewRequired` → 「互评任务或卡片已被更新，请重新核对后再操作」warning；`reviewRefreshFailed`（即 evaluationsError 非空）时标题切换为「刷新失败，页面保持冻结」；「我已重新核对」按钮 disabled=`!reviewConfirmEnabled`（=reviewRequired && 刷新未在途 && 无刷新错误，页面:350-358）
- [x] 互评任务状态链（页面:88-105）：evaluationsLoading → 「加载互评任务...」loading；evaluationsError → error alert + 重试（`loadEvaluations`）；批次空 → 「当前周期没有分配给您的互评任务」
- [x] 批次循环 `v-for batch in batches`，key=batchId（页面:108）；批次头：`evaluatingOrgName` 标题 + batchState 标签 + departmentCompletionState 标签 + `batchVersion` 文本（页面:109-123）
- [x] 批次已报送 `isBatchSubmitted`（batchState===SUBMITTED，模型:243-245）→ 批次上方 success alert「该互评批次已报送，处于只读状态」（页面:125-132）+ 底部文案「该批次互评已完成报送」（页面:205）
- [x] 行内等级下拉与评语 textarea disabled = `isBatchReadOnly(batch, selectedPeriod, canSave) || unknownCommand || reviewRequired`（页面:155,178）
- [x] `isBatchReadOnly` 判定（模型:251-262）：!canSave→true；batchState 为 SUBMITTED 或 OVERDUE_NOT_SUBMITTED→true；stageState 存在且 !== MUTUAL_OPEN→true；否则 false
- [x] 底部状态文案六分支优先级（页面:204-211）：已报送 → 无报送权限(!canSubmit) → 当前周期不可报送(!periodAllowsSubmit) → 未填完整(!isBatchComplete) → 存在未保存修改(isBatchDirty) → 可整体报送
- [x] 报送弹窗（页面:225-263）：确认复选框 disabled=!!unknownCommand（页面:248）；确认按钮 disabled=`!submitModal.confirmed && !(unknownCommand && unknownCommand.action==='submit')`（页面:257）；按钮文案 unknownCommand.action==='submit' 时为「重试报送」否则「确认报送」（页面:260）；unknown submit 时弹窗内另有「上次报送结果未知」warning（页面:236-244）

### 字段与校验/默认值

- [x] 评定等级 levelCode：el-select 绑定 `cardEdits[evaluatedOrgId].levelCode`，选项来自行数据 `card.gradeOptions`（页面:150-168）；解析时每项要求 code 非空字符串、name 字符串、coefficient 非 null，coefficient 统一 `String()` 化、description 缺省 `''`（模型:105-116）
- [x] 选项展示：按钮态 label `名称 (code) - 系数: coefficient`，下拉面板左名称右系数（页面:158-166）
- [x] 评语 comment：textarea rows=2、placeholder「请填写评语（必填）」、绑定 `cardEdits[evaluatedOrgId].comment`（页面:170-181）
- [x] 完整性校验 `isCardInputComplete`：levelCode 与 comment trim 后均非空（模型:213-217）；「保存草稿」disabled=`!canSaveCard`，输入不完整直接 false（页面:538-547）；canSaveCard 另要求无 unknownCommand、无 reviewRequired（页面:545）
- [x] 报送完整性 `isBatchComplete`：批次内每张卡以「当前活跃编辑优先于 currentDraft」判定完整（模型:232-240；isCardDraftComplete 模型:220-229）；批次无卡或空数组返回 false（模型:233-235）
- [x] 默认回填：`applyServerEvaluations` 用服务端 `currentDraft.levelCode/comment` 回填 cardEdits，缺省空串，currentDraft 为 null 时两空串（页面:474-515；模型:125-128）
- [x] 提交体字段：levelCode/comment 提交前 trim（模型:162-163,169-170）；body 仅含 period/levelCode/comment/expectedVersion，严禁夹带前端推导字段（DERIVED_FIELDS 清单 模型:38-52，校验函数 模型:197-210）
- [x] 版本展示：行内「版本」列 `v{cardVersion}`（页面:183-187）；批次头 `batchVersion`（页面:120）
- [x] 名称回退：evaluatedOrgName/evaluatingOrgName 缺省 `部门 {id}`（模型:120,135）
- [x] 响应结构校验失败（batches/cards/gradeOptions 缺失或类型不符）抛 MutualEvaluationResponseError（模型:54-59,88-108），由 loadEvaluations catch 展示（页面:455-472）

### 计算与联动

- [x] 服务端投影权威：前端不计算任何系数/平均/完成度/影响集；`gradeOptions[].coefficient` 与 `departmentCompletionState` 原样展示（模型:8-14）
- [x] 状态文案与标签映射（模型:280-332）：batch：NOT_STARTED=未开始(info)/SUBMITTED=已报送(success)/OVERDUE_NOT_SUBMITTED=逾期未报送(danger)；card：NOT_STARTED=未填写(info)/DRAFT=草稿(warning)/SUBMITTED=已报送(success)；completion：NONE_SUBMITTED=待报送(info)/AT_LEAST_ONE_SUBMITTED=部分报送(warning)/ALL_SUBMITTED=全部报送(success)；未知值回退原值/默认标签
- [x] 脏标记 dirtyMap：行内 @change/@input → `dirtyMap[evaluatedOrgId]=true`（页面:156,179,519-521）；hasDirtyCards 汇总（页面:344-349）；isBatchDirty 仅统计该批次卡的脏位（页面:531-537）
- [x] 刷新保留编辑：`loadEvaluations({preserveDirty:true})` 重载时保留脏卡片本地编辑（levelCode+comment），非脏卡片以服务端 currentDraft 覆盖（页面:474-515）
- [x] 请求竞态保护：loadEvaluations 先 `evaluationsRequestSeq+1` 并快照 requestPeriod（periodType/periodKey），响应到达时 seq 不一致或当前周期已变 → 丢弃响应/错误不落 UI（页面:431-450,455-464）
- [x] 切换周期守卫 `beforePeriodChange`（页面:386-409）：存在 unknownCommand → warning 拒绝切换；savingCard/submitting → warning 拒绝；存在脏编辑 → $confirm「存在未保存的互评修改…丢弃并切换」，取消则保留状态且不发请求
- [x] 周期切换后 `onPeriodChanged`：seq+1，清空 batches/cardEdits/dirtyMap/evaluationsError/reviewRequired，再按新周期 loadEvaluations（页面:410-421）
- [x] 冻结联动：unknownCommand 存在时，周期切换控件（页面:14）、刷新任务（页面:121）、行内编辑（页面:155,178）、弹窗复选框（页面:248）、canSaveCard/canSubmitBatch（页面:545,550）全部禁用
- [x] reviewRequired 联动：同样冻结行内编辑与保存/报送（页面:155,178,545,550）；「我已重新核对」→ reviewRequired=false + info「核对完成，可继续进行互评操作」（页面:683-686）
- [x] 保存流程 saveCard（页面:554-597）：门校验 → `buildSaveCardBody(selectedPeriod, card.cardVersion, levelCode, comment)` → 新生成幂等 key → 成功：清脏 + success「互评草稿已保存」+ preserveDirty:true 重载；未知结果 → 冻结 `{action:'save', evaluatedOrgId, body, key}`；stale → reviewRequired=true + warning + preserveDirty:false 重载；其余 → error messageOf
- [x] 报送流程 confirmSubmit（页面:603-650）：unknown submit 重试复用冻结 body+key，否则 `buildSubmitBatchBody(selectedPeriod, batch.batchId, batch.batchVersion)` + 新 key → 成功：unknownCommand=null、关弹窗、success「部门互评已成功报送」、preserveDirty:false 重载；未知结果 → 冻结 `{action:'submit', batchId, body, key}`；stale → 关弹窗 + reviewRequired + warning + 重载；其余 → error
- [x] 未知结果重试 retryUnknownCommand（页面:651-682）：save 分支以同一 body+同一 Idempotency-Key 重放 PUT；重放失败若非未知结果则解除冻结（stale 时另置 reviewRequired+重载）；submit 分支仅重开弹窗，由 confirmSubmit 复用
- [x] stale 判定家族（rr:25-33,164-166）：PERF_STALE_VERSION / PERF_CONCURRENT_UPDATE / PERF_PREVIEW_STALE / PERF_PREVIEW_EXPIRED / PERF_WITHDRAW_SET_MISMATCH / PERF_SUBMISSION_SET_MISMATCH
- [x] 未知结果判定 isUnknownResultError：拒绝值不是「顶层数值 code 的 Result 对象」即视为传输层失败、业务结果未知，必须保留原命令同 key 重放（rr:196-198）
- [x] 权限错误 isPermissionError（PERF_FORBIDDEN / PERF_DATA_SCOPE_DENIED，rr:23-24,159-161）：互评读取失败文案覆写「无权限访问当前周期互评任务」（页面:468-470）；周期类型切换失败覆写「无权限访问部门互评周期」（页面:379-382）
- [x] 错误文案以服务端 Result.message 为唯一展示文本（messageOf，rr:121-130）；周期切换失败经 pageErrorText 带默认兜底文案（页面:383）

### 按钮清单

- [x] 「返回」：无权限态，`$router.go(-1)`（页面:26-28）
- [x] 「重试」（周期发现失败）：retryDiscovery → loadDiscoveredPeriods（页面:42,373-375）
- [x] 「重试原命令」：冻结横幅，retryUnknownCommand，loading=savingCard||submitting（页面:65）
- [x] 「我已重新核对」：reviewRequired 横幅，acknowledgeReview，disabled=!reviewConfirmEnabled（页面:79-85）
- [x] 「重试」（互评任务读取失败）：loadEvaluations（页面:98）
- [x] 「刷新任务」：每批次头一个，loadEvaluations（无 preserveDirty，即丢弃本地编辑以服务端为准），disabled=evaluationsLoading||!!unknownCommand（页面:121）
- [x] 「保存草稿」：每行一个，saveCard(batch,row)，loading=savingOrgId===row.evaluatedOrgId，disabled=!canSaveCard（页面:190-198）
- [x] 「报送互评」：每批次底一个，openSubmitModal(batch)，type=success，disabled=!canSubmitBatch，loading=submitting（页面:212-218）
- [x] 弹窗「取消」：关闭弹窗，disabled=submitting（页面:253）
- [x] 弹窗「确认报送/重试报送」：confirmSubmit，loading=submitting，disabled 逻辑见状态机节（页面:254-261）
- [x] 办理周期类型切换组件（canRead 时渲染，页面:8-21）：月度/季度 radio + 考核周期下拉 + pending/不可用提示文案；页面传入 disabled=`!!unknownCommand || savingCard || submitting`、pending=handlingTypeBusy、monthly/quarterlyAvailable 取自未过滤发现目录、unavailableText 权威不可用/类型缺失文案（switch:1-33,85-126；mixin:137-158,288-292）
- [x] 页面无打印、无导出按钮

### 接口调用

> 新实现一律从 `@/api/performance-v2-eval` 导入接口函数，页面/composable 严禁直调 axios 或 `@/core/http`；以下路径、参数、字段名零改动保留。

- [x] `discoverPeriods(params)` — GET `/performance/appraisal/v2/periods/discover`；query：entryClass（本页恒为 HANDLING，见周期语义节），显式月/季切换追加 periodType=MONTHLY|QUARTERLY；options `preserveResultError:true, showError:false`（发现:21,39-56；mixin:212-215,354-356）；无幂等键
- [x] `getMutualEvaluations(period[, options])` — GET `/performance/appraisal/v2/mutual/evaluations`；query：periodType、periodKey（可选 evaluatedOrgId——页面从不传，契约原样保留，API:34-47）；options `preserveResultError:true, showError:false`（API:48-55）；无幂等键；本页调用仅传 selectedPeriod（页面:442）
- [x] `saveMutualCardDraft(evaluatedOrgId, body, idempotencyKey)` — PUT `/performance/appraisal/v2/mutual/evaluations/{evaluatedOrgId}`（路径参数为被评价部门 evaluatedOrgId，API:72-82）；body `{ period:{periodType,periodKey}, levelCode, comment, expectedVersion }`，expectedVersion=该行 `card.cardVersion`（模型:161-173；页面:562）；header `Idempotency-Key`：新命令 `generateIdempotencyKey()`（UUID v4，key:10-21），未知结果重放同一 key（页面:563,578-585,659）；options `preserveResultError:true, showError:false`
- [x] `submitMutualBatch(body, idempotencyKey)` — POST `/performance/appraisal/v2/mutual/submissions`；body `{ period:{periodType,periodKey}, batchId, expectedVersion, confirm:true }`，expectedVersion=`batch.batchVersion`、confirm 恒 true（模型:184-194；页面:615）；header `Idempotency-Key` 同上（页面:616,630-637）；options `preserveResultError:true, showError:false`（API:95-105）
- [x] 响应字段用法——discover：`data.items[]`（periodType/periodKey/label 等）、`data.serverDefault`；HANDLING 下 serverDefault 是唯一办理周期权威（pd:269-302,247-257；mixin:220-256）
- [x] 响应字段用法——getMutualEvaluations：`data.period`（可空，仅做周期标识校验，模型:82-84,146）、`data.batches[]`：evaluatingOrgId/evaluatingOrgName/batchId/batchVersion/batchState/stageState/departmentCompletionState/cards[]；card：evaluatedOrgId/evaluatedOrgName/itemId/cardVersion/itemVersion/state/currentDraft{levelCode,comment}/gradeOptions[]（模型:86-148）
- [x] 写接口 envelope 不取数：保存/报送成功后一律重拉 getMutualEvaluations 刷新投影（页面:573,626）
- [x] 失败 Result 形态：HTTP 200 + 顶层数值 code（绩效域失败为 -1）+ 顶层 message + `data.reasonCode`/`data.details`（rr:1-21）；reasonOf/messageOf 读取（rr:105-130）；三个接口均 preserveResultError 保留失败 Result 供页面分类

### 周期语义（HANDLING 或 HISTORY 及 query 契约）

- [x] 本页为 HANDLING 办理页：路径 `department/mutual` 在 entryClass 路由表 HANDLING 名单（entryClass:35-45，第 38 行）
- [x] 初次加载（canRead 时）：未过滤发现 GET `/periods/discover?entryClass=HANDLING`；以服务端 serverDefault 为唯一办理周期（resolveHandlingPeriod，pd:247-257；mixin:226-256），pin 后 handlingPeriod 与 selectedPeriod 同步（mixin:461-471）
- [x] fail-closed：发现成功但 serverDefault 缺失/畸形/不在 items → authorityUnavailable 态（mixin:249-254；pd:38,45），不选任何周期、不构建互评读写请求；列表为空 → 页面「当前没有可办理的互评周期」空态
- [x] 同页月/季切换：仅显式用户切换触发带 `entryClass=HANDLING&periodType=MONTHLY|QUARTERLY` 的重新发现，只 pin 该类型合法 serverDefault；发请求前先清空旧权威与全部周期选择（mixin:317-418）；过期/乱序响应按 seq 丢弃（mixin:337,363,402）
- [x] 周期下拉可切换同一 activeType 下的合法扩展周期：switch → `switchHandlingPeriod`（走 beforePeriodChange 守卫与 unknownCommand/authorityUnavailable 拒绝，mixin:479-525；switch:149-173）
- [x] 周期绝不取自本地时钟/路由：HANDLING 下路由 query 恢复被严拒（pd:1-19；mixin:533-546）
- [x] query 契约汇总：discover 带 `entryClass=HANDLING`（+切换时 `periodType`）；mutual 三接口带 `periodType`+`periodKey`（页面:442,562,615 直接取 selectedPeriod，与 handlingPeriod 由 _commitPeriodSelection 保持同步，mixin:461-471）

### 打印导出

- [x] 无：本页无打印、无导出、无 Lodop/下载调用（页面全文与 import 无相关引用，页面:267-307）

### 疑似旧问题（只登记不修改，迁移时保持原行为）

- [x] 死代码：`initCardEdits(batches)` 方法定义后页面内无任何调用点（页面:516-518）；实际初始化由 loadEvaluations → applyServerEvaluations（页面:452）完成
- [x] 死状态：`evaluationsErrorCode` 在 data 中声明（页面:320）并赋值（页面:440,466），但模板与其他逻辑从不读取，属无效诊断位
- [x] 硬编码色值：el-option 内联 `style="...color: #8492a6..."`（页面:165）；scoped style 多处十六进制色值（页面:707,713,717,726,750-751,763,772,789-790,796-799,802）——旧工程无设计令牌；新实现一律改走 tokens.scss 设计令牌，不视为需保留的样式
- [x] 参数面冗余：`getMutualEvaluations` 支持可选 evaluatedOrgId（number 或 `{evaluatedOrgId}`，API:34-47），页面从不传——按「接口契约零改动」在 API 层原样保留该可选参数
- [x] 页面未消费的模型导出：`STAGE_STATES` 常量（模型:28-30）已随页面:286-307 的 import 清单导入但未消费；`saveBodyHasDerivedField`/`submitBodyHasDerivedField`（模型:197-210）未导入——三者页面均未消费，属模型自测面，保留即可
- [x] 行为不一致（登记）：retryUnknownCommand 的 save 分支遇 stale 错误时仅置 reviewRequired+重载、不弹 warning（页面:670-673），与 saveCard 首次保存路径（页面:588-593 有 `$message.warning`）不一致；迁移按现有行为保持
- [x] 周期参数来源偏差（登记）：页面读/写互评时 period 直接取 `selectedPeriod`（页面:442,562,615），而 mixin 提供 pinned 权威取值 `getPeriodParams()`（mixin:593-603）未被本页使用；当前二者始终同步、无实际错配，新实现保持同效行为即可


# 绩效考核 v2 迁移核对表 — 部门最终评定

> 依据旧前端实时源码（`D:/hf-project/oa/frontend`，master）逐行核对整理；实现者逐项打勾。
> 旧源码：`src/views/performance/v2/finalRating/FinalRating.vue`（1095 行）+ `finalRatingModel.js`（524 行），
> 依赖 `src/api/performanceV2/finalRatingApi.js`、`idempotencyKey.js`、`schemeApi.js`（discoverPeriods）与
> `src/views/performance/v2/shared/`（periodDiscoveryMixin / HandlingPeriodTypeSwitch / periodDiscovery / periodDiscoveryEntryClass / resultReasons）。

## 06 部门最终评定（/performance/department/final）

### 路由与权限

- [x] 路由路径 `/performance/department/final`（父级 `/performance` + 子路径 `department/final`），name=`PerfV2FinalRating`，meta.label=`部门最终评定`，组件 `views/performance/v2/finalRating/FinalRating`（旧 `src/router/performance/index.js:85-90, 375-381`）
- [x] 页面动作权限三码：`canRead` ← `perf:final:read`、`canSave` ← `perf:final:save`、`canSubmit` ← `perf:final:submit`，经 `checkCurrActionAuthed()` 判定（读本地缓存 `authMenus.permissions` 忽略大小写比对）（旧 FinalRating.vue:518-522；旧 src/interceptor/index.js:71-79）
- [x] `created()` 先 `syncPermissions()`，仅当 `canRead` 才发起周期发现 `loadDiscoveredPeriods()`（旧 FinalRating.vue:511-516）
- [x] 无 `canRead` 时整页渲染「无访问权限」el-result（warning 图标 + 副标题「您没有查看部门最终评定任务的权限」）与「返回」按钮（`$router.go(-1)`），不渲染周期选择器（旧 FinalRating.vue:8, 24-30）
- [x] 周期选择器区域仅 `canRead` 时渲染（旧 FinalRating.vue:8-21）
- [ ] 旧路由注释标注菜单能力为 `perfV2DeptFinal`（旧 src/router/performance/index.js:373）

### 状态机与显隐联动

- [x] 顶层 v-if 状态链（互斥，顺序固定）：① `!canRead` 无权限块 → ② `periodDiscovery.loading` 加载块（「加载周期信息...」）→ ③ `periodDiscovery.error` 错误 alert + 「重试」→ ④ `noPeriodsAvailable` 空态（「当前没有可办理的最终评定周期」+ 提示「请使用系统给出的考核周期，页面不会按今天自动选期」）→ ⑤ `!hasValidPeriod` 空态（「请选择已发现的考核周期」）→ ⑥ 主体（旧 FinalRating.vue:24-55；mixin 计算属性见旧 periodDiscoveryMixin.js:98-124）
- [x] 主体内冻结警示：`unknownCommand && !submitModal.visible` 时显示 warning alert「上次操作结果未知，已冻结」，说明文案「重试不会重复执行」，按钮「重试原命令」（旧 FinalRating.vue:56-66）
- [x] 核对警示：`reviewRequired` 时显示「评定数据已被更新，请重新核对后再操作」；刷新中（`reviewRefreshInFlight = targetsLoading || drawerLoading`）提示进行中；刷新失败（`reviewRefreshFailed = targetsError || drawerError`）提示「刷新失败，页面保持冻结」；仅 `reviewConfirmEnabled`（reviewRequired 且非刷新中且非刷新失败）可点「我已重新核对」（旧 FinalRating.vue:68-86, 501-509）
- [x] 目标列表区状态链：`targetsLoading` 加载块（「加载目标部门...」）→ `targetsError` 错误 alert + 「重试」→ 空列表空态（「当前周期没有需要最终评定的目标部门」，提示「仅展示互评已关闭（MUTUAL_CLOSED）的目标部门，包括未评定与已生效部门」）→ 列表（旧 FinalRating.vue:88-167）
- [x] 列表列：目标部门（orgName 加粗）、互评阶段（stageState tag，缺省显示 `MUTUAL_CLOSED`）、评定状态（targetStatusLabel/targetStatusTagType tag）、当前草稿（draftRoot.exists 且 currentDraft 时显示「版本: {draftVersion}」+「完整/未完整」tag，否则「无草稿」）、正式结果（officialResult.exists 时「正式生效」+等级 levelCode+(v{deptResultVersion})，否则「未生效」）、操作（固定右侧，宽 140）（旧 FinalRating.vue:114-165）
- [x] 详情抽屉（el-drawer，rtl，size=650px，custom-class=`final-rating-drawer`，标题 `部门最终评定 - {orgName}`）：`drawerLoading` 加载块（「加载评定详情...」）→ `drawerError` 错误 alert + 「重试」（reloadOpenDraft）→ openDraft 内容（旧 FinalRating.vue:171-185）
- [x] 抽屉头部信息卡：orgName + 状态 tag；meta 行显示 `deptPeriod.version` 与 `草稿版本 draftVersion`（有 currentDraft 时）（旧 FinalRating.vue:187-198）
- [x] 抽屉内只读 alert 一：`isTargetOfficial(openDraft)` 时 success alert「该部门已有正式生效评定结果，处于只读状态」并显示生效等级（旧 FinalRating.vue:200-212）
- [x] 抽屉内只读 alert 二：非 official 且 `writeWindow.saveLegal=false && submitLegal=false` 时 info alert，标题取 `writeWindow.blockedReason || '当前评定窗口已关闭，只能查看'`（旧 FinalRating.vue:214-221）
- [x] 互评依据参考区：标题注明「具名互评卡片仅作为评定参考，系统不计算平均分或推荐等级」；`mutualEvidenceSummary` 无任何卡片与缺失来源时显示「暂无互评依据记录」；missingSources 非空时 warning alert「存在未提交互评的部门来源（不影响最终评定）」逐条显示 `{evaluatingOrgName||'部门 '+evaluatingOrgId} {evaluatorName} - {reason||'逾期未报送'}`；submittedCards 非空时渲染明细表（评价部门/评价人/评定等级/评价意见/提交时间）（旧 FinalRating.vue:223-278）
- [x] 评定表单：`isTargetReadOnlyForm` 时等级 select 与评语 textarea 均禁用（旧 FinalRating.vue:286-314；计算属性旧 FinalRating.vue:489-492）
- [x] 抽屉 footer 注意：旧 Element UI Drawer 只消费 title 与 default 插槽，操作行是 default body 内普通 div（不能放 footer 插槽，否则不渲染）；关闭按钮在 savingDraft/submitting 时禁用（旧 FinalRating.vue:318-340）
- [x] 请求竞态防护：`targetsRequestSeq` / `draftRequestSeq` 单调递增，过期响应直接丢弃不更新视图（旧 FinalRating.vue:597-637, 655-708）；`loadTargets` 响应落地时校验 periodType/periodKey 与请求时一致（旧 FinalRating.vue:612-615, 624-629）；`openTargetDetail` 额外校验 `periodDiscovery.periodGeneration` 未变化（旧 FinalRating.vue:657-674, 695-701）
- [x] 周期切换守卫 `beforePeriodChange`：存在 unknownCommand 拒绝（「存在结果未知的命令，请先重试原请求」）；savingDraft/submitting 拒绝（「最终评定操作处理中…」）；`isDrawerDirty` 时 `$confirm`「切换考核周期将丢弃未保存的修改」确认后才放行（旧 FinalRating.vue:546-569）
- [x] `onPeriodChanged` 重置：递增两个 seq、清空 targets/targetsError/openDraft/formLevelCode/formComment/isDrawerDirty/drawerVisible/drawerLoading/drawerError/reviewRequired，hasValidPeriod 时重新 loadTargets（旧 FinalRating.vue:570-587）
- [x] 抽屉关闭 `handleDrawerClose`（before-close）：dirty 且非保存/提交中时 `$confirm`「当前评定修改尚未保存，确认关闭吗？」；确认或无脏时递增 draftRequestSeq（使在途详情 GET 失效）、清 dirty 与 openDraft 后关闭（旧 FinalRating.vue:734-753）

### 字段与校验/默认值

- [x] 表单仅两个字段：`formLevelCode`（评定等级，el-select，label「评定等级」required，placeholder「请选择评定等级」，宽度 100%）与 `formComment`（评定评语，el-input textarea rows=4，label「评定评语」required，placeholder「请填写最终评定意见及评价说明」）；required 仅为 UI 星号，页面无强制前端校验（旧 FinalRating.vue:286-314）
- [x] 等级选项来源 `openDraft.gradeOptions`：{code, name, category, coefficient(字符串), description}，code 必须非空 string 否则 fail-closed 抛「评定等级选项无效」；选项文案 `formatGradeOptionLabel` = `name||code` + 有 coefficient 时追加「 (系数: {coefficient})」（旧 finalRatingModel.js:232-243；旧 FinalRating.vue:524-532）
- [x] 草稿允许不完整保存：levelCode/comment trim 后非空才携带进 body，二者可同时缺省（旧 finalRatingModel.js:354-369）
- [x] 目标列表行数据契约（parseFinalTargetsEnvelope，逐行 fail-closed 校验）：orgId（number 必填，缺失抛「目标部门数据无效，缺少组织标识」）、orgName（缺省「部门 {orgId}」）、deptPeriod{id, version 正整数必填}、stageState（缺省 ''）、draftRoot{exists,status,id}（缺省 {exists:false,status:''}）、currentDraft（存在时 draftVersion 必须正整数，否则抛「目标部门草稿版本标识无效」；completeness{levelComplete,commentComplete}，缺省回退按 levelCode/comment 布尔；levelCode/comment String 化或 null；updatedAt）、officialResult{exists,status,deptResultVersion,levelCode,comment,effectiveAt}、writeWindow{saveLegal,submitLegal,blockedReason}（缺省全关）；响应无效抛 FinalRatingResponseError(code=PERF_INTERNAL_ERROR)（旧 finalRatingModel.js:49-54, 71-162）
- [x] 列表 envelope 解析回退值：total 缺省 items.length、page 缺省 1、pageSize 缺省 20、hasNext 缺省 false（旧 finalRatingModel.js:155-161）
- [x] 详情响应契约（parseFinalDraftEnvelope）：deptPeriod.version 必须正整数否则抛「评定详情缺少有效的部门版本标识」；currentDraft{draftVersion, levelCode, comment, payloadSha256, createdAt}（draftVersion 非正整数抛「评定草稿版本标识无效」）；completeness 缺省回退 currentDraft 字段布尔；gradeOptions 同上；mutualEvidenceSummary.submittedCards（兼容旧字段 `items`，evaluatorName 回退 evaluatorStaffName）与 missingSources{evaluatingOrgId, evaluatingOrgName, evaluatorStaffId, evaluatorName, batchState, reason}；deadlines{mutualCloseAt, finalDeadlineAt}、hardLockAt；officialResult/writeWindow 优先取 final-targets 行上下文（targetContext），detail 无该字段时回退自身；stageState = target.stageState || data.stageStatus || data.stageState（旧 finalRatingModel.js:175-330）
- [x] 详情解析时表单回填：有 currentDraft 用 currentDraft.levelCode/comment；无草稿但 officialResult.exists 用 officialResult.levelCode/comment；否则空串（旧 FinalRating.vue:679-688）
- [x] 保存前置校验：`deptPeriod.version` 非正整数时 error「缺少权威部门版本标识，无法保存草稿」并发请求被拦（旧 FinalRating.vue:768-771）
- [x] 提交前置校验：`currentDraft.draftVersion` 非正整数时 warning「请先保存草稿后再提交正式结果」并拦截（旧 FinalRating.vue:832-836）；`deptPeriod.version` 非正整数时 error「缺少权威部门版本标识，无法提交正式结果」并拦截（旧 FinalRating.vue:837-840）
- [x] 提交确认弹窗内容：目标部门 / 考核周期 / 评定等级 / 评定意见 / 草稿版本 / 部门版本 六行摘要（等级与意见取 currentDraft，缺省回落表单值）；确认复选框「我已确认该部门评定等级与意见完整无误，确认正式提交」（旧 FinalRating.vue:344-407）

### 计算与联动

- [x] 版本来源铁律（实现必须原样保留）：`deptPeriod.version` 是 PUT 草稿与 POST 提交的 `expectedVersion` 唯一来源；`currentDraft.draftVersion` 是 POST 的 `draftVersion` 唯一来源；页面从不发明平均分/投票/建议等级/streak/系数等客户端计算，也从不提交这些字段（旧 finalRatingModel.js:8-13, 343-401；finalRatingApi.js:11-18）
- [x] 只读判定 `isTargetReadOnly`（驱动 isTargetReadOnlyForm）：canSave=false；officialResult.exists；stageState 存在且 ≠ MUTUAL_CLOSED；writeWindow.blockedReason==='PERF_ALREADY_COMPLETED'；saveLegal=false 且 submitLegal=false —— 任一命中即只读（旧 finalRatingModel.js:445-455）
- [x] 保存按钮门 `canSaveDraftNow`：canSave、非 busy（savingDraft||submitting）、非 official、stageState=MUTUAL_CLOSED、非 PERF_ALREADY_COMPLETED、period 有效（periodType+periodKey）、writeWindow.saveLegal !== false（旧 finalRatingModel.js:458-466）
- [x] 提交按钮门 `canSubmitFinalNow`：canSubmit、非 dirty（isDrawerDirty）、非 busy、非 official、MUTUAL_CLOSED、非 PERF_ALREADY_COMPLETED、period 有效、writeWindow.submitLegal !== false、currentDraft.draftVersion 为正整数、草稿完整（`isDraftComplete` 优先服务端 completeness 投影，回退 `isDraftInputComplete(levelCode, comment)` 即两者 trim 非空）（旧 finalRatingModel.js:469-478, 419-433）
- [x] 行状态标签 `targetStatusLabel`：officialResult.exists→「已评定」；draftRoot.exists→「草稿(完整)」（isDraftComplete）或「草稿(未完整)」；否则「未评定」；tag type：success / warning / info（旧 finalRatingModel.js:481-505）
- [x] 保存成功联动：清 dirty → 提示「评定草稿已保存」→ `refreshTargetsAndOpenDraft(orgId)`（重拉列表并按 orgId 重开详情，目标行消失时仍用 openDraft 重开）（旧 FinalRating.vue:778-782, 715-730）
- [x] 提交成功联动：清 unknownCommand → 关确认弹窗 → 清 dirty → 提示「部门最终评定正式结果已提交生效」→ refreshTargetsAndOpenDraft（旧 FinalRating.vue:850-856）
- [x] 未知结果冻结（幂等重试）：保存/提交被 `isUnknownResultError` 判定为传输层未知时，冻结 `unknownCommand={action, orgId, body, key}`（原 body + 原 Idempotency-Key）；重试走同 key 同 body 原样重放（保存重试直接执行，提交重试重新打开确认弹窗后再发）（旧 FinalRating.vue:786-794, 860-867, 888-922；语义见旧 resultReasons.js:191-198）
- [x] `PERF_ALREADY_COMPLETED`：清冻结、提示「该部门已有正式生效结果，已转为只读」、刷新转只读（保存路径旧 FinalRating.vue:796-800；提交路径 870-875；重试路径 905-908）
- [x] `isStaleVersionError || isConcurrentUpdateError`：清冻结、`reviewRequired=true`、warning（保存「评定数据已被更新，请核对后重试」/ 提交「部门版本已变更，请重新核对后再提交」）、刷新数据；reviewRequired 期间保存/提交按钮禁用，点「我已重新核对」解除（旧 FinalRating.vue:802-807, 877-883, 909-913, 923-926）
- [x] 提交确认弹窗按钮逻辑：「确认提交」在 `confirmed` 勾选后才可用；unknownCommand.action==='submit' 的重试场景免勾选（按钮文案变「重试提交」）；取消按钮 submitting 中禁用；弹窗不可点遮罩关闭（close-on-click-modal=false）且 append-to-body（旧 FinalRating.vue:344-407）
- [x] 表单任一输入触发 `onFormInputChanged` 置 `isDrawerDirty=true`；dirty 时提交按钮禁用（必须先存草稿），周期切换/关抽屉出现丢弃确认（旧 FinalRating.vue:288-313, 731-733, 337）

### 按钮清单

- [x] 周期类型切换（月度/季度 radio-button，仅 canRead 渲染）：`@switch` → `onHandlingTypeSwitch(periodType)`；失败时权限错误映射「无权限访问部门最终评定周期」，其余映射 pageErrorText 缺省「切换考核周期失败，请稍后重试」文案（旧 FinalRating.vue:9-20, 536-545）
- [x] 考核周期下拉（active 类型下 periods 过滤）：`@period-change` → `switchHandlingPeriod(found)`，经 beforePeriodChange 守卫（旧 FinalRating.vue:19；旧 HandlingPeriodTypeSwitch.vue:149-173；旧 periodDiscoveryMixin.js:479-525）
- [x] 无权限页「返回」：`$router.go(-1)`（旧 FinalRating.vue:27）
- [x] 周期发现失败「重试」：retryDiscovery → loadDiscoveredPeriods（旧 FinalRating.vue:42, 533-535）
- [x] 冻结警示「重试原命令」：retryUnknownCommand，loading 态 savingDraft||submitting（旧 FinalRating.vue:65, 888-922）
- [x] 核对警示「我已重新核对」：acknowledgeReview，disabled=!reviewConfirmEnabled（旧 FinalRating.vue:79-85, 923-926）
- [x] 目标列表错误「重试」：loadTargets（旧 FinalRating.vue:98）
- [x] 「刷新列表」：loadTargets，disabled = targetsLoading || unknownCommand（旧 FinalRating.vue:111）
- [x] 行操作「评定」/「查看详情」：isTargetOfficial 时文案「查看详情」且 type=info plain，否则「评定」primary；disabled=unknownCommand；点击 openTargetDetail(row)（旧 FinalRating.vue:152-164）
- [x] 抽屉错误「重试」：reloadOpenDraft（旧 FinalRating.vue:182, 710-714）
- [x] 抽屉「关闭」：drawerVisible=false，disabled=savingDraft||submitting（旧 FinalRating.vue:322）
- [x] 「保存草稿」（v-if=canSaveDraftButton，primary plain，loading=savingDraft）：disabled = submitting || unknownCommand || reviewRequired；点击 saveDraftAction（unknownCommand.action==='save' 时转重试）（旧 FinalRating.vue:323-331, 754-767）
- [x] 「提交正式结果」（v-if=canSubmitFinalButton，success，loading=submitting）：disabled = savingDraft || isDrawerDirty || unknownCommand || reviewRequired；点击 openSubmitModalAction（重置 confirmed 并打开弹窗）（旧 FinalRating.vue:332-339, 812-817）
- [x] 提交弹窗「取消」：关弹窗，disabled=submitting（旧 FinalRating.vue:397）
- [x] 提交弹窗「确认提交/重试提交」：点击 confirmSubmitAction（旧 FinalRating.vue:398-405, 818-886）

### 接口调用

> 新工程一律从 `@/api/performance-v2-eval` 导入（本页 5 个接口 + 周期发现）；严禁页面直调 axios/@/core/http。基址 `/performance/appraisal/v2`（旧 finalRatingApi.js:23, schemeApi.js:20）。全部调用 `preserveResultError: true, showError: false`（页面自行分类展示）。

- [x] 周期发现 `discoverPeriods` — GET `/performance/appraisal/v2/periods/discover`，query：首载 `entryClass=HANDLING`，类型切换 `{entryClass:'HANDLING', periodType}`；响应用 `data.items[]`（periodType/periodKey/label…）与 `data.serverDefault`（旧 schemeApi.js:39-55；旧 periodDiscoveryMixin.js:212-216, 354-357）
- [x] 目标列表 `getAllFinalTargets(period)`（内部逐页调 `getFinalTargets`）— GET `/departments/final-targets`，query `periodType`、`periodKey`、`page`（从 1 递增）、`pageSize=50`（固定）；列表场景 orgId 必须省略以取全量队列；逐页校验 items 数组/total 非负整数/page===请求页/hasNext 布尔/hasNext 时 items 非空，聚合长度必须恰等于 total（多、少、页不前进均 fail-closed 抛「最终评定目标分页响应无效」）；聚合后合成 envelope data{items 全量, total, page:1, pageSize:items.length, hasNext:false}（旧 finalRatingApi.js:37-67, 69-107, 120-160）
- [x] 评定详情 `getFinalDraft(orgId, period)` — GET `/departments/{orgId}/final-result/draft`，query `periodType`、`periodKey`；首次 GET 无副作用（不建行），可返回 draftRoot.exists=false 且 currentDraft=null；响应字段用法见「字段与校验/默认值」小节（旧 finalRatingApi.js:162-185；旧 finalRatingModel.js:175-330）
- [x] 保存草稿 `saveFinalDraft(orgId, body, idempotencyKey)` — **PUT** `/departments/{orgId}/final-result/draft`，body `{ period: {periodType, periodKey}, expectedVersion, levelCode?, comment? }`；**带幂等键**：请求头 `Idempotency-Key`（UUID v4，`crypto.randomUUID` 带降级）（旧 finalRatingApi.js:187-208；旧 idempotencyKey.js:10-21）；**expectedVersion 来源 = 详情 GET 返回的 `deptPeriod.version`**（旧 FinalRating.vue:773；旧 finalRatingModel.js:343-370）；body 组装在页面（buildSaveDraftBody）而非 api 层
- [x] 提交正式结果 `submitFinalResult(orgId, body, idempotencyKey)` — **POST** `/departments/{orgId}/final-result/submission`，body `{ period: {periodType, periodKey}, draftVersion, expectedVersion, confirm: true }`；**带幂等键**（同上 Idempotency-Key 头）（旧 finalRatingApi.js:210-231）；**draftVersion 来源 = 同一次详情 GET 的 `currentDraft.draftVersion`**、**expectedVersion 来源 = 同一次详情 GET 的 `deptPeriod.version`**（旧 FinalRating.vue:841-842；旧 finalRatingModel.js:382-401）
- [x] 失败 Result 契约：HTTP 200 + 顶层数字 code（绩效域失败 -1）+ 顶层 message（唯一用户文案）+ `data.reasonCode`/`data.details`；页面用 `reasonOf`/`messageOf`/`pageErrorText`/`isPermissionError`/`isStaleVersionError`/`isConcurrentUpdateError`/`isUnknownResultError` 分类（旧 resultReasons.js:1-21, 104-198）
- [x] 新 core 失败适配：api 层 reject 为 `BusinessError{code:数值, message, raw}`（src/core/http/types.ts:35-45；instance.ts:183-186 业务失败 raw=保留 Result、instance.ts:211-213 传输/HTTP 失败 raw=response.data??axios 错误），页面经 `composables/finalRatingErrors.ts` 的 `preservedResultOf`/`isUnknownFinalResult` 解 raw 后再喂上述旧谓词（与同模块 selfFormModel/objectionHandleModel/mutualEvaluationModel 的 preservedResultOf 范式一致，读路径 isPermissionError/pageErrorText 同款适配）；命令层链形用 `.then(成功).catch(失败)`（旧 FinalRating.vue:778-810 同款，成功期刷新失败进入同一分流）；已由 finalRatingModel.spec「finalRatingErrors 失败归一化」与 finalRatingView.spec 的 BusinessError 形状 mock 用例（冻结重放/STALE 复核/ALREADY_COMPLETED/刷新期失败再冻结）覆盖
- [x] 评估者身份不落任何参数：最终评定人身份由服务端从登录态与周期快照解析，请求从不携带 evaluatorId/staffId/enterpriseId 等身份字段（旧 finalRatingApi.js:11-14）

### 周期语义

- [x] 本页为 **HANDLING**（办理类）页面：`/performance/department/final` 在 entryClass 路由表 HANDLING 列表（旧 periodDiscoveryEntryClass.js:35-45）
- [x] 初始载入 `loadDiscoveredPeriods`：`GET /periods/discover?entryClass=HANDLING`（无 periodType 过滤），只认 discovered items 与 serverDefault；pinned serverDefault 为唯一权威，绝不按本地时钟/路由 query 猜周期；authority 缺失或不可用时 fail-closed（authorityUnavailable=true，提示「当前考核办理周期不可用，请稍后重试」），不发任何周期相关请求（旧 periodDiscoveryMixin.js:193-256, 448-452；旧 periodDiscovery.js:45）
- [x] 列表重载保留规则：重载时原选择若仍出现在 items 且与 serverDefault 同类型可保留，否则按合法 serverDefault 重新初始化或明确不可用（旧 periodDiscoveryMixin.js:232-254）
- [x] 同页 MONTHLY/QUARTERLY 切换：显式切换才重新 discover `{entryClass:'HANDLING', periodType}`，只认该类型的合法 serverDefault；请求前清空旧 authority 与全部周期选择，单调 seq 丢弃过期/乱序响应；过滤结果无权威周期时 fail-closed（不可用提示按类型区分「当前没有可办理的季度/月度考核周期」），绝不回退到别的周期（旧 periodDiscoveryMixin.js:317-418；旧 periodDiscovery.js:70-78）
- [x] 同周期下拉切换 `switchHandlingPeriod`：仅允许 discovered items 内选择；unknownCommand / authorityUnavailable / discovery 进行中一律拒绝（旧 periodDiscoveryMixin.js:479-525）
- [x] query 契约：HANDLING 页忽略路由 query 选期（路由/查询状态不能成为周期来源；mixin 的 `restorePeriodFromRoute` 在 HANDLING 下要求已 pin authority 且已有 selectedPeriod 才走守卫恢复，本页 created 未调用它——初始周期只来自 serverDefault）（旧 periodDiscoveryMixin.js:533-569；旧 FinalRating.vue:511-516）
- [x] 请求契约：所有业务请求显式携带周期身份 `{periodType, periodKey}`（列表 query、详情 query、PUT/POST body.period），页面直接使用 `selectedPeriod`；mixin `getPeriodParams()`（HANDLING 下返回 pinned authority）本页未使用（旧 FinalRating.vue:597-600, 662-665, 773, 841；旧 periodDiscoveryMixin.js:593-603）
- [x] 周期标签 `formatHandlingPeriodLabel`：MONTHLY `YYYY-MM` → `YYYY年M月考核`；QUARTERLY `YYYY-Qn` → `YYYY年第n季度考核`；其余回落 period.label 或 periodKey；从不用本地时钟（旧 periodDiscovery.js:160-176）
- [x] 周期切换控件状态：activeType 镜像 pinned authority（被否决/取消的切换自动回弹）；类型不可用时禁用并给解释文案；周期下拉仅在 active 类型有 items 时渲染（旧 HandlingPeriodTypeSwitch.vue:37-52, 89-126）

### 打印导出

- [x] 无：旧页无任何打印/导出/Lodop/下载逻辑（grep `print|Lodop|export|下载|导出|打印` 仅命中 Vue SFC 的 export default 语法，FinalRating.vue:446）

### 疑似旧问题（只登记不修改，迁移时保持契约原样）

- [x] 死代码：computed `periodAllowsSave` / `periodAllowsSubmit`（旧 FinalRating.vue:479-484）定义后无任何模板/方法引用（grep 全文件仅定义处命中）——新工程不迁移（不属接口契约）
- [x] 死状态：`targetsErrorCode`（旧 FinalRating.vue:457）4 处赋值（575/605/631）后从未被读取——新工程不迁移
- [x] 死导出：finalRatingModel.js 的 `saveBodyHasDerivedField` / `submitBodyHasDerivedField`（旧 finalRatingModel.js:404-417）与 `OFFICIAL_STATUS`（20-23）全仓库无引用方——属页面本地防御代码，非契约，不迁移
- [x] 冗余字段：parseFinalDraftEnvelope 返回对象同时携带 `stageState` 与 `stageStatus`（同值双字段，旧 finalRatingModel.js:315-316），页面只用 stageState；`deadlines` / `hardLockAt` / `payloadSha256` 解析后页面从未展示（323-327, 217）——解析逻辑可随模型精简，但响应字段契约不动
- [x] 硬编码样式：FinalRating.vue style 块大量十六进制色值（#ebeef5/#303133/#909399/#606266/#f8f9fa/#fff 等，旧 FinalRating.vue:935-1095）与 HandlingPeriodTypeSwitch.vue 的 #e6a23c 等（旧 HandlingPeriodTypeSwitch.vue:206-212）——新工程必须改走设计令牌（tokens.scss），不属接口契约
- [x] 参数兼容分支：`getFinalTargets(period, options)` 支持 options 为 number 或 {orgId,page,pageSize}（旧 finalRatingApi.js:37-58），本页只走 getAllFinalTargets（无 orgId）；orgId 显式传参属契约面（单部门查询），API 层签名需保留
- [x] 兼容映射：`mutualEvidenceSummary.submittedCards` 回退读旧字段 `items`、`evaluatorName` 回退 `evaluatorStaffName`（旧 finalRatingModel.js:257-268）——服务端兼容代码，保留与否由实现者按契约文档定，页面行为不变
- [x] 页面直用 `selectedPeriod` 而非 mixin 的 `getPeriodParams()`（HANDLING 下应返回 pinned authority）：正常流程二者一致，切换 pending 期间页面自身有守卫拦截，但理论上存在微小窗口差异（旧 FinalRating.vue:597-607；旧 periodDiscoveryMixin.js:593-603）——登记备查，实现时统一取周期入口即可
- [x] 表单无长度上限：评语 textarea / 等级 select 均未设 maxlength（旧 FinalRating.vue:286-314），长度约束完全依赖后端——保持原样，不自加前端限制


# 迁移核对表 —— 07 部门正式结果

> 依据旧前端 commit 时点源码核对（2026-11-11 实时读取）。
> 引用缩写：`OR.vue` = `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/OfficialResult.vue`；
> `model.js` = 同目录 `officialResultModel.js`；`api.js` = `src/api/performanceV2/officialResultApi.js`；
> `schemeApi.js` = `src/api/performanceV2/schemeApi.js`；`idem.js` = `src/api/performanceV2/idempotencyKey.js`；
> `mixin.js` = `src/views/performance/v2/shared/periodDiscoveryMixin.js`；
> `discovery.js` = `src/views/performance/v2/shared/periodDiscovery.js`；
> `entryClass.js` = `src/views/performance/v2/shared/periodDiscoveryEntryClass.js`；
> `reasons.js` = `src/views/performance/v2/shared/resultReasons.js`；
> `router` = `src/router/performance/index.js`；`interceptor` = `src/interceptor/index.js`。

## 07 部门正式结果（/performance/department/official）

### 路由与权限

- [x] 路由父级 `path: '/performance'`（router:86），子路由 `path: 'department/official'`，完整路径 `/performance/department/official`（router:384）
- [x] 路由 `name: 'PerfV2OfficialResult'`，`meta.label: '部门正式结果'`，meta 不带权限码字段（router:384-389）
- [ ] 菜单能力注释为 `perfV2DeptFinal menu capability`（router:55,382）；路由级无额外守卫
- [x] 页面内读权限自校验：`canRead = checkCurrActionAuthed('perf:final:read')`（OR.vue:519；checkCurrActionAuthed 读 localStorage `authMenus.permissions`，大小写不敏感精确匹配，interceptor:71-79）
- [x] 页面内更正权限自校验：`canCorrect = checkCurrActionAuthed('perf:final:correct')`（OR.vue:520）
- [x] `!canRead` 时整页渲染「无访问权限」el-result（icon warning）+「返回」按钮（`$router.go(-1)`），且 created 不再加载周期（OR.vue:27-33,511-516）
- [x] `!canCorrect` 时抽屉「版本化更正」区显示 info 提示「当前账号没有 perf:final:correct，只能查看正式结果」，三个更正输入禁用，「预览更正/确认执行」按钮随 canPreviewButton/canExecuteButton 隐藏（OR.vue:240-247,256-293,478-500；model.js:388-393）
- [x] 权限仅在 created 同步一次，无对路由/存储变化的监听（OR.vue:511-521）

### 状态机与显隐联动

- [x] 页面顶层互斥渲染链（依次 v-if / v-else-if）：`!canRead` → `periodDiscovery.loading`（loading 块）→ `periodDiscovery.error`（error alert+重试）→ `noPeriodsAvailable`（空态）→ `!hasValidPeriod`（空态）→ 主内容 template（OR.vue:27-58）
- [x] 周期发现错误 alert 显示 `periodDiscovery.error` 文案，「重试」按钮 → `retryDiscovery` → `loadDiscoveredPeriods()`（OR.vue:37-46,538-540）
- [x] 无可用周期空态文案「当前没有可查看的正式结果周期」，副提示「请使用系统给出的考核周期，页面不会按今天自动选期」（OR.vue:48-52）
- [x] 主内容区次级状态链：unknownCommand 冻结告警（`executeModal.visible` 时不显示）→ reviewRequired 告警 → `officialsLoading`（loading 块）→ `officialsError`（alert+重试）→ 空列表空态 → 表格（OR.vue:59-110）
- [x] 冻结告警标题「上次更正结果未知，已冻结」，说明文案含「重试不会重复更正」，按钮「重试原命令」（loading=executing → `retryUnknownCommand`）（OR.vue:59-69,846-851）
- [x] reviewRequired 告警标题二态：刷新中完成后正常态「正式结果已被更新，请重新预览后再更正」；刷新失败 `reviewRefreshFailed`（officialsError 或 drawerError）→「刷新失败，页面保持冻结」；说明文案三态（进行中/失败/已重读）（OR.vue:71-89,501-506）
- [x] 「我已重新核对」按钮 disabled = `!reviewConfirmEnabled`（= reviewRequired 且非刷新中且非刷新失败）（OR.vue:82-88,507-509）
- [x] 周期选择器仅在 `periodReady && periodDiscovery.items.length` 显示；disabled = `unknownCommand || officialsLoading || executing`；选中值变化 → `handlePeriodSelectChange`（OR.vue:8-24,541-550）
- [x] 无正式结果空态文案「当前周期没有已生效的正式部门结果」，副提示「本页只列出当期已经生效的正式结果，不是未评定部门的工作队列」（OR.vue:104-108）
- [x] 抽屉（`el-drawer` size 680px、direction rtl、title=drawerTitle `部门正式结果 - {orgName}`）：drawerLoading → drawerError（alert+「重试」→ `reloadOpenItem`）→ openItem 内容（OR.vue:173-196,692-697）
- [x] 抽屉动作行必须保留在默认 body 插槽内：旧 Element UI Drawer 2.15.10 仅消费 title 与默认插槽（源码注释 OR.vue:331-334）；新实现需保证动作行照常渲染
- [x] 三个更正输入 disabled = `!canCorrect || unknownCommand || reviewRequired`；任一输入变化 → `onCorrectionInputChanged` → `abandonPreviewRequest`（preview=null、previewRequest=null、previewSeq+1、previewing=false）（OR.vue:256-293,598-606,725-727）
- [x] 预览响应落地双守卫：`previewSeq` 未被更新且 `previewRequestMatchesPage`（周期+orgId+deptResultVersion+commandDraft 五字段全等）不满足时静默弃权（previewing=false + 弃预览权，不弹错）（OR.vue:750-763；model.js:443-464）
- [x] 等级选项加载竞态守卫 `draftSeq`：响应需同时满足 seq 未变、openItem 仍是同 orgId、同 deptResultVersion、同周期（OR.vue:610-617,660-690）
- [x] `loadOfficials` 周期身份守卫：请求前后 `selectedPeriod` 的 periodType/periodKey 不一致时丢弃响应（成功分支 resolve `{items: self.officials}`，失败分支原样 re-ject）（OR.vue:568-596）
- [x] 切换周期前 `beforePeriodChange`：`unknownCommand || executing` 时返回 false 拒绝切换；否则先 `resetCorrectionContext()`（清 openItem/表单/等级选项/预览/抽屉/确认框/reviewRequired）（OR.vue:551-555,618-634）
- [x] `onPeriodChanged`：再次 `resetCorrectionContext` 并在 `hasValidPeriod` 时 `loadOfficials()`（OR.vue:556-561）
- [x] 执行确认框（el-dialog 560px，close-on-click-modal=false，append-to-body）：`executeModal.visible/confirmed` 两状态；checkbox「我已核对预览影响范围，确认执行本次更正」disabled=unknownCommand；确认按钮 disabled = `!confirmed && (!unknownCommand || unknownCommand.action !== 'execute')`（OR.vue:356-397）
- [x] 预览返回 `executable !== true` 时仍落地展示（danger tag），并 warning「预览不可执行，不能提交更正」（OR.vue:297-299,764-766）
- [x] 执行失败分支一：传输层未知结果 `isUnknownResultError`（拒绝值不是数值 code 的 Result 对象，reasons.js:196-198）→ 冻结 `unknownCommand = {action:'execute', method:'POST', path, orgId, resultVersionId, body, key}`（OR.vue:826-837）
- [x] 执行失败分支二：版本陈旧族 `isCorrectionStaleError`（PERF_STALE_VERSION / PERF_CONCURRENT_UPDATE / PERF_PREVIEW_STALE / PERF_PREVIEW_EXPIRED，model.js:403-410）→ `handleStaleCorrection`（OR.vue:839-841）
- [x] `handleStaleCorrection`：清 unknownCommand 与确认框、弃预览权、`reviewRequired = true`、warning 提示（`messageOf(error, '正式结果或预览已过期，请刷新后重新预览')`）、随后 `refreshOfficialsAndOpenItem(orgId)`（OR.vue:713-724）
- [x] `refreshOfficialsAndOpenItem`：重拉列表后按 orgId `findOfficialItem` 重开抽屉项；找不到该部门 → `clearMissingOfficialTarget()` 全量重置（OR.vue:698-712,635-637；model.js:412-417）
- [x] `acknowledgeReview`：reviewRequired=false + 弃预览权 + info「核对完成，请重新预览后再执行更正」（OR.vue:852-856）
- [x] `retryUnknownCommand`：仅 `unknownCommand.action === 'execute'` 有效；重开确认框并直接 `confirmExecuteAction()`（复用冻结的 body/key/orgId/resultVersionId，OR.vue:793-799,846-851）

### 字段与校验/默认值

- [x] 打开抽屉默认值：`formLevelCode = item.levelCode || ''`、`formComment = item.comment || ''`、`formReason = ''`、gradeOptions 清空、gradeOptionsError 清空（OR.vue:666-671）
- [x] 三个表单项 label 均标 required（视觉）；真正校验在 `buildPreviewBody` 抛 codedError：等级空 → `PERF_LEVEL_INVALID`「请选择新的评定等级」；评语空 → `PERF_COMMENT_REQUIRED`「请填写新的评定评语」；原因空 → `PERF_REASON_REQUIRED`「请填写更正原因」；周期缺失 → `PERF_PERIOD_REQUIRED`「更正预览需要显式考核周期 (periodType, periodKey)」（OR.vue:737-742,802-807；model.js:306-333）
- [x] 校验均为 `trimNonblank`（trim 后非空字符串）判定（model.js:61-64,297-301）
- [x] 等级选项来自 draft GET `data.gradeOptions`，映射 `{code,name,category,coefficient,description}`；code 必须非空字符串否则抛「评定等级选项无效」；`data.gradeOptions` 缺失或非数组返回 `[]`（model.js:157-177）
- [x] 列表项响应解析（parseOfficialResultsEnvelope）：`orgId` 必须为 number、`deptResultVersion` 必须为正整数（否则整响应报错「正式结果缺少组织标识 / 缺少有效的 deptResultVersion」）；`orgName || '部门 ' + orgId`；levelCode/levelName/rawCoefficient/category/comment 字符串化；streakCount/versionNo 允许 null；status 缺省 ''；mutualEvidence 防御解析（model.js:109-149）
- [x] mutualEvidence 结构：`submittedCards` / `missingSources` 两数组；卡片字段规范化为 evaluatingOrgId/evaluatingOrgName/evaluatorStaffId/evaluatorName/batchState/levelCode/comment/submittedAt/reason（model.js:66-101）
- [x] 列表表格列（el-table size small border）：目标部门(orgName, 加粗)、等级(levelName||levelCode||'-')、系数(rawCoefficient||'-'，宽90)、类别(category||'-'，宽100)、连续月(streakCount，null→'-'，宽80)、评语(comment||'-')、状态(status||'EFFECTIVE'，success mini tag，宽100)、结果版本(deptResultVersion，宽120)、操作(宽120，fixed right)（OR.vue:117-168）
- [x] 抽屉头部卡：orgName + `status || 'EFFECTIVE'` success tag；meta 行显示 deptResultVersion，`versionNo` 仅在非 null 时显示（OR.vue:187-196）
- [x] 抽屉「当前正式结果」卡：等级/系数/类别/连续月/评语 五行摘要，空值展示 '-'（OR.vue:198-205）
- [x] 「互评依据参考」卡：标题附说明「（具名互评卡片仅作为更正参考，系统不计算平均分或推荐等级）」；无任何记录 → 「暂无互评依据记录」；missingSources 非空 → warning alert「存在未提交互评的部门来源」逐条 `{evaluatingOrgName || '部门 '+evaluatingOrgId} {evaluatorName} - {reason || '未报送'}`；submittedCards 表格列：评价部门(evaluatingOrgName)/评价人(evaluatorName)/等级(levelCode)/意见(comment)（OR.vue:207-236）
- [x] 预览卡展示：executable（success「可执行」/ danger「不可执行」tag）、reasonCode、`sourceVersions.deptPeriodVersion`、`sourceVersions.sourceResultVersion`、受影响员工 `affectedSet.affectedCount`、已锁定人数 `hardLockConflictSummary.lockedCount / anyLocked`、发布组/确认 `publicationGroups.length / confirmations.length`、更正后连续 `safePostStateSummary.streakAfter`（`category / streakCount`，无则 '-'）（OR.vue:295-327）
- [x] parsePreviewEnvelope 防御式解析：sourceVersions/affectedSet/hardLockConflictSummary/safePostStateSummary 任一缺省退化为零值对象；publicationGroups/confirmations 非数组为 []；previewAuthority 兼容字符串与 `{ref,action,expiresAt}` 对象两种形态（model.js:196-295）
- [x] 预览 sourceVersions 含 `streakVersion` 与 `affectedEmployeeResultVersions`（解析保留但页面不展示、不外发，model.js:208-220）

### 计算与联动

- [x] 前端不计算任何业务值：model 头注释声明客户端永不发明系数/连续月/平均分/受影响集合哈希（model.js:11-13）；`DERIVED_FIELDS` 黑名单防御函数 `previewBodyHasDerivedField/executeBodyHasDerivedField` 存在但页面未引用（model.js:21-37,369-381）
- [x] canPreviewNow（预览按钮可见性+可点性，OR.vue:478-488；model.js:388-393）：canCorrect && !busy(previewing||executing) && item 存在 && orgId/deptResultVersion 均为正整数 && 周期身份完整 && 三输入 trim 后全非空
- [x] canExecuteNow（执行按钮可见性+可点性，OR.vue:489-500；model.js:395-401）：canPreviewNow 全部成立，且 preview.executable===true、previewAuthority.ref 非空、preview.sourceVersions.deptPeriodVersion 为正整数、`item.deptResultVersion === preview.sourceVersions.sourceResultVersion`（pathResultVersionMatchesPreview，model.js:383-386）
- [x] expectedVersion 唯一来源 = `preview.sourceVersions.deptPeriodVersion`（model.js:337-338,348-351）；缺失或非正整数抛 `PERF_EXPECTED_VERSION_REQUIRED`；streakVersion 与受影响员工版本仅经 previewAuthority 绑定，绝不作为 expectedVersion 发送（model.js:7-9）
- [x] 路径参数 resultVersionId 唯一来源 = 列表行 `deptResultVersion`（model.js:4-6,383-386；OR.vue:809-810）
- [x] 执行 body 由 `buildExecuteBody` 组装：`{period:{periodType,periodKey}, newLevelCode, newComment, reason, expectedVersion, previewAuthority:{ref}}`；preview 非可执行抛 `PERF_CONFIG_STATE_INVALID`，缺 ref 抛 `PERF_PREVIEW_STALE`（model.js:340-367）
- [x] 预览请求上下文 `buildPreviewRequestContext` 绑定周期+orgId+deptResultVersion+commandDraft（model.js:420-437）；命令草稿 body 恰为 `{commandDraft:{period,newLevelCode,newComment,reason}}`（model.js:322-333）
- [x] 页面周期标签 `formatPeriodLabel`：`period.label` 优先，否则 MONTHLY → `'{periodKey} (月度)'`、QUARTERLY → `'{periodKey} (季度)'`，否则裸 periodKey（OR.vue:522-528）
- [x] 等级选项标签 `formatGradeOptionLabel`：`name || code`，`opt.coefficient` 真值时追加 ` (系数: {coefficient})`（OR.vue:529-537）
- [x] 执行成功后：清 unknownCommand、关确认框、弃预览权、success「部门正式结果更正已生效」、`refreshOfficialsAndOpenItem(targetOrgId)`（OR.vue:816-822）
- [x] 权限错误文案覆盖：列表读取被拒 → 「无权限访问当前周期正式部门结果」（OR.vue:592-594）；等级选项被拒 → 「无权限读取该部门等级选项」（OR.vue:686-688）；判定基于 reasonCode ∈ {PERF_FORBIDDEN, PERF_DATA_SCOPE_DENIED}（reasons.js:23-24,159-161）
- [x] 错误展示统一 `messageOf`：优先取保留 Result 的顶层 message（后端文案为唯一用户可见文本），字符串 rejection 原样，兜底「操作失败，请稍后重试」（reasons.js:121-130）
- [x] 全部接口调用带 `preserveResultError: true, showError: false`（页面自渲染单条错误；api.js:99-106,192-199,221-227,242-249；schemeApi.js:46-55）

### 按钮清单

- [x] 「返回」：无权限态，type=primary，`$router.go(-1)`（OR.vue:29-31）
- [x] 「重试」（周期发现错误态）：size=mini → `retryDiscovery`（OR.vue:45）
- [x] 「重试原命令」：冻结告警内，type=primary plain，loading=executing → `retryUnknownCommand`（OR.vue:68）
- [x] 「我已重新核对」：review 告警内，type=primary plain，disabled=`!reviewConfirmEnabled` → `acknowledgeReview`（OR.vue:82-88）
- [x] 「重试」（正式结果列表错误态）：size=mini → `loadOfficials`（OR.vue:101）
- [x] 「刷新列表」：列表工具栏，disabled=`officialsLoading || unknownCommand` → `loadOfficials`（OR.vue:114）
- [x] 「查看/更正」：表格行操作，type=primary，disabled=`unknownCommand` → `openOfficialItem(row)`（OR.vue:160-165）
- [x] 抽屉「关闭」：disabled=`previewing || executing` → `drawerVisible=false`（OR.vue:335）
- [x] 抽屉「预览更正」：v-if=`canPreviewButton`，type=primary plain，loading=previewing，disabled=`executing || unknownCommand || reviewRequired` → `previewAction`（OR.vue:336-344）
- [x] 抽屉「确认执行」：v-if=`canExecuteButton`，type=success，loading=executing，disabled=`previewing || unknownCommand || reviewRequired` → `openExecuteModalAction`（重置 confirmed 后开框，OR.vue:345-352,780-784）
- [x] 确认框「取消」：disabled=executing → `executeModal.visible=false`（OR.vue:388）
- [x] 确认框「确认执行 / 重试执行」：type=success，loading=executing，disabled=`!confirmed && 非重试态`；文案随 `unknownCommand.action === 'execute'` 切换为「重试执行」→ `confirmExecuteAction`（OR.vue:389-397）
- [x] 抽屉错误态「重试」：→ `reloadOpenItem`（OR.vue:182-184）
- [x] 所有按钮均无 v-permission 指令，显隐/禁用全部由 canRead/canCorrect 与状态量组合派生（canPreviewButton/canExecuteButton computed，OR.vue:478-500）

### 接口调用

- [x] `discoverPeriods`：GET `/performance/appraisal/v2/periods/discover`，query 仅 `entryClass=HISTORY`（本页路径命中 HISTORY 分类；schemeApi.js:39-56；entryClass.js:46-54,73-85；mixin.js:193-216）；响应用法 `data.items[]`（periodType/periodKey，可含 label/periodStatus/configWritable/windowStarted）与 `data.serverDefault`（mixin.js:220-223；discovery.js:269-302）；读接口无幂等键
- [x] `getOfficialResults` / `getAllOfficialResults`：GET `/performance/appraisal/v2/departments/final-results`，query `{periodType, periodKey, page, pageSize:50}`，本页固定省略 `orgId`（全集语义）；正数 orgId 才是单目标选择器，orgId=0/负值直接抛 `PERF_PERIOD_SELECTOR_INVALID`（api.js:65-107,137-177）；分页 fail-closed 校验：items 数组、total 非负整数、page 与请求页一致、hasNext 布尔、hasNext 时空页拒绝、聚合数与 total 不符拒绝（api.js:109-128,140-161）；读接口无幂等键
- [x] 列表响应字段用法：`data.items[]`（orgId/orgName/levelCode/levelName/rawCoefficient/category/streakCount/comment/status/deptResultVersion/versionNo/mutualEvidence{submittedCards,missingSources}）+ `data.total/page/pageSize/hasNext`（model.js:119-148）
- [x] `getOfficialDraftReference`：GET `/performance/appraisal/v2/departments/{orgId}/final-result/draft`，query `{periodType, periodKey}`；只读参考接口（单数 final-result 路径，永不保存/提交草稿，api.js:179-200）；响应仅消费 `data.gradeOptions`（model.js:157-177）；无幂等键
- [x] `previewCorrection`：POST `/performance/appraisal/v2/departments/{orgId}/final-results/{resultVersionId}/correction/preview`；body 恰为 `{commandDraft:{period:{periodType,periodKey}, newLevelCode, newComment, reason}}`（model.js:322-333；api.js:202-228）；**不得携带 Idempotency-Key**（A 类预览，api.js:11-12,209-219）
- [x] 预览响应字段用法：`data.executable/reasonCode/sourceVersions{deptPeriodVersion,sourceResultVersion,streakVersion,affectedEmployeeResultVersions}/affectedSet{affectedCount,affectedSetHash,staffIds,resultIds}/publicationGroups/confirmations/hardLockConflictSummary{lockedCount,lockedStaffIds,anyLocked}/previewAuthority/safePostStateSummary{nextDeptResultVersion,streakAfter,affectedEmployeeCount,invalidatedConfirmationCount,publicationGroupsReopenedCount}`（model.js:196-295）
- [x] `executeCorrection`：POST `/performance/appraisal/v2/departments/{orgId}/final-results/{resultVersionId}/correction`；body `{period, newLevelCode, newComment, reason, expectedVersion, previewAuthority:{ref}}`（model.js:356-366）；headers 携带 `Idempotency-Key`（UUID v4：crypto.randomUUID 优先、Math.random 兜底，idem.js:10-21）
- [x] expectedVersion 来源：`preview.sourceVersions.deptPeriodVersion`（model.js:348）；幂等键生命周期：每逻辑命令一枚，未知结果冻结重放复用同一 key（`unknownCommand.key`，OR.vue:795-799,826-836；idem.js:1-7）
- [x] 页面/模块永不发送 evaluatorId、staffId、enterpriseId、客户端推导系数、连续月、平均分、受影响人员列表或哈希（api.js:22-24）

### 周期语义

- [x] 本页为 **HISTORY** 入口类：`'department/official'` 列于 `ENTRY_CLASS_PATHS.HISTORY`（entryClass.js:46-54）；页面语义是查看已发现周期内已生效（EFFECTIVE）的正式部门结果并做版本化更正，不锁定当前办理期
- [x] discover query 契约：`GET /periods/discover?entryClass=HISTORY`（mixin.js:193-216 按 `$route.path` 解析）；初始选择 `chooseInitialPeriod` HISTORY 分支 = serverDefault 命中优先，否则接受 route.query 中仍列出的周期（discovery.js:349-361）；页面初始加载后不再调用 `restorePeriodFromRoute`（OR.vue 全文无引用）
- [x] 周期切换：el-select 列出全部 discovered items（value = `periodType|periodKey` 拼接字符串），`handlePeriodSelectChange` 拆分后 `applyPeriodFromDiscovery`（须在 items 中命中，mixin.js:432-459）；切换被 `beforePeriodChange` 拒绝的条件：unknownCommand 存在或 executing 中（OR.vue:551-555）
- [x] 正式结果列表仅在有有效周期时发起（`hasValidPeriod` 守卫，OR.vue:562-566）；空列表为诚实的无正式结果状态而非错误（model.js:103-108 注释「Empty items is the honest no-official-result state」）
- [x] 周期身份竞态守卫：列表请求期间切换周期则丢弃该响应（OR.vue:568-596）

### 打印导出

- 无（页面无打印、无导出功能；OR.vue 未引入 Lodop 或任何导出工具）

### 迁移适配说明（复核修正，2026-11-12）

> 新 core http（preserveResultError）失败 reject 为
> `BusinessError{code,message,raw}`（业务失败 raw=原始 Result，传输失败
> raw=axios 错误，src/core/http/instance.ts:164-167,205-211），`code` 恒为
> 数值——performance-shared 的 reasonOf/isPermissionError/isUnknownResultError
> 直接作用其上时旧语义失效。本页按兄弟页面（mutualEvaluationModel、
> finalRatingErrors、mutualWithdrawGuards）既有范式在
> composables/officialResultCommand.ts 增加 `preservedResultOf` 归一化：
> - 「传输层未知结果冻结 + 同 Idempotency-Key 重放」（:47,:112）：经
>   `isUnknownOfficialResult`（解 raw 后非数值 code Result 判未知）；
> - 「版本陈旧族 → handleStaleCorrection」（:48,:49,:52）：`isCorrectionStaleError`
>   解 raw 后读 reasonCode；
> - 「权限拒绝文案覆盖」（:82）：`isPermissionError(preservedResultOf(error))`。
> 以上均以真实 BusinessError 形状的用例验证（official-result-view.spec.ts
> 的 businessReject/transportReject 驱动 + model/api 纯函数用例）。
>
> 周期发现解析异常兜底（T-0035 共享适配器成功处理器内解析异常不进入其失败
> 处理器的缺陷，页面级兜底对齐旧 mixin catch 行为，共享层缺陷本体另报主控/
> Owner 裁定）：created 发现加载与 retryDiscovery 失败时，若
> periodDiscovery.error 为空则页面补齐 loading=false/discovered=true/error
> （`recoverDiscoveryFailure`），解析异常场景不再卡「加载周期信息...」。

### 疑似旧问题（只登记不修改）

> 迁移处置注记（T-0039 实现者，2026-11-12；复核后更新）：以上 LI 均未在迁移
> 中擅改行为。其中三条在新实现中的对应事实：
> LI「scoped 样式硬编码色值」——新组件样式已全部走 tokens.scss 设计令牌
> （`--line`/`--text`/`--muted`/`--card`/`--bg`/`--perf-neutral-text`/
> `--radius-card`/`--font-size-*`），该 LI 对新代码自然消解；
> LI「loadOfficials 无人捕获产生未处理 rejection 噪声」——三处页面级触发点
> （created 发现加载、retryDiscovery、onPeriodChanged 的列表重拉）补 `.catch`：
> 前两者接入周期发现解析异常兜底并 console.warn 留痕（见「迁移适配说明」），
> 列表重拉仅 console.warn（错误态已由 officialsError 承载，用户可见行为零
> 变化）；模板 @click 直调路径与 confirmExecuteAction → refresh 链的
> rejection 传播保持旧样未动。该消噪是否保留由 Owner 裁定；
> LI「formatGradeOptionLabel 系数真值判断边缘不一致」——按旧样保真未改
> （parse 后 '0' 为真值字符串仍显示系数后缀），单测已固化该行为。

- [ ] LI-?: `officialsErrorCode` 在 data 中声明并赋值（OR.vue:441,590）但模板与方法从未读取 —— 死代码
- [ ] LI-?: `selectedPeriodValue` computed setter 为空函数 `set: function () {}`（OR.vue:467-473），v-model 选中值不落 state，显示值全靠 `selectedPeriod` 反推，实际更新由 `@change` 手动解析拼接字符串 —— 模式可疑（功能可用）
- [ ] LI-?: `handlePeriodSelectChange` 以 `split('|')` 解析选择值，`parts.length !== 2` 时静默丢弃切换（OR.vue:541-550）；当前契约 periodKey 为 `YYYY-MM` / `YYYY-Qn` 不含 `|`，风险低
- [ ] LI-?: `formatGradeOptionLabel` 以真值判断 `opt.coefficient`（OR.vue:533），数值 0 不显示系数后缀（model.js:173 已字符串化，`'0'` 反而显示）——边缘不一致
- [ ] LI-?: scoped 样式硬编码色值 `#ebeef5 / #303133 / #909399 / #606266 / #f8f9fa / #fff` 等（OR.vue:871-1018）—— 新实现必须改走设计令牌（tokens.scss）
- [ ] LI-?: model 导出 `previewBodyHasDerivedField` / `executeBodyHasDerivedField` / `OFFICIAL_STATUS` 页面从未引用（model.js:16-19,369-381；OR.vue:418-430 仅导入其余 11 个成员）—— 疑似仅测试用的死导出
- [ ] LI-?: `parseMutualCard` 规范化 `batchState / submittedAt / evaluatorStaffId` 字段但页面从不展示（model.js:66-91 对照 OR.vue:212-234）—— 冗余规范化（防御性，无害）
- [ ] LI-?: `getAllOfficialResults` 聚合后伪造分页信封 `page: 1, pageSize: allItems.length`（api.js:162-173）—— 与真实分页语义不符，仅页面内部消费、无用户可见影响
- [ ] LI-?: `loadOfficials` 周期竞态守卫命中成功分支时 resolve `{items: self.officials}`（OR.vue:576-579），调用方 `refreshOfficialsAndOpenItem` 理论上会以旧列表执行 `findOfficialItem`（现有流程 `onPeriodChanged` 已先清 openItem，实际影响低）
- [ ] LI-?: `loadOfficials` 由模板 `@click`（OR.vue:101,114）与 `onPeriodChanged`（OR.vue:559）直接调用且函数尾 `return Promise.reject(error)`（OR.vue:595-596）无人捕获 —— 产生未处理的 promise rejection 噪声（功能不受影响）


# 部门正式结果历史核对表（T-0039 小节 08）

> 旧源码基准：`D:/hf-project/oa/frontend` commit `76d3468578c79a71bf2c14c58f364049fc76109a`（2026-11-01）。
> 旧页面：`src/views/performance/v2/departmentHistory/DepartmentHistory.vue`（666 行）+
> `departmentHistoryModel.js`（235 行）；伴生依赖 `shared/periodDiscoveryMixin.js`、
> `shared/periodDiscovery.js`、`shared/periodDiscoveryEntryClass.js`、`shared/resultReasons.js`、
> `api/performanceV2/departmentHistoryApi.js`、`api/performanceV2/schemeApi.js`。

## 08 部门正式结果历史（/performance/department/history）

### 路由与权限

- [x] 路由挂载：父级 `path: '/performance'`（旧 router/performance/index.js:86），子路由 `path: 'department/history'`，完整路径 `/performance/department/history`（旧 router/performance/index.js:393）
- [x] 路由 `name: 'PerfV2DepartmentHistory'`（旧 router/performance/index.js:394；组件 `name` 同名，旧 DepartmentHistory.vue:281）
- [x] `meta.label: '部门正式结果历史'`（旧 router/performance/index.js:396-398；meta 不含权限码字段）
- [ ] 旧路由组件为开发/生产双模式加载（dev 用 require、prod 用 () => import 懒加载）（旧 router/performance/index.js:59）
- [x] 页面级读权限：`created` 时 `syncPermissions()` → `checkCurrActionAuthed('perf:final:read')` 决定 `canRead`（旧 DepartmentHistory.vue:349-353, 356-358；权限码实现读本地 authMenus.permissions，旧 interceptor/index.js:71-79；该权限码在旧前端仅本页与部门正式结果/部门最终评定共用）
- [x] 无权限态：整页替换为 `el-result`「无访问权限」+「返回」按钮（`$router.go(-1)`），不发起任何数据请求（`created` 仅在 canRead 时 loadDiscoveredPeriods）（旧 DepartmentHistory.vue:27-33, 349-353）
- [x] 周期发现入口类：`/performance/department/history` 属 **HISTORY** 类，发现请求带 `entryClass=HISTORY`（旧 periodDiscoveryEntryClass.js:46-54 中 `'department/history'`，73-85 `entryClassForPath` 要求路径以 `/performance/` 开头）

### 状态机与显隐联动

- [x] 页面主分支优先级（template v-if / v-else-if 链）：`!canRead` → `periodDiscovery.loading` → `periodDiscovery.error` → `noPeriodsAvailable` → `!hasValidPeriod` → 主内容（旧 DepartmentHistory.vue:27-58）
- [x] 周期发现失败态：`el-alert type=error` 显示 `periodDiscovery.error` +「重试」按钮 `retryDiscovery`（旧 DepartmentHistory.vue:37-46；`retryDiscovery` = `resetHistoryContext()` + `loadDiscoveredPeriods()`，389-392；mixin 失败落 error 态，periodDiscoveryMixin.js:269-278）
- [x] 无可查看周期态 `noPeriodsAvailable`（发现成功且 items 为空，旧 periodDiscoveryMixin.js:103-107）：`el-empty`「当前没有可查看的正式结果历史周期」，副提示「页面不会按今天自动选期」（旧 DepartmentHistory.vue:48-52）
- [x] 未选中有效周期态 `!hasValidPeriod`：`el-empty`「请选择已发现的考核周期」（旧 DepartmentHistory.vue:54-56；`hasValidPeriod` 定义 periodDiscoveryMixin.js:122-125）
- [x] 周期选择失效态 `historyPeriodSelectorInvalid`：黄色告警标题「考核周期选择无效，请重新发现或选择有效周期」，提示「不会使用同一无效周期重新请求」+「重新发现周期」按钮（旧 DepartmentHistory.vue:59-69, 314-316；置位逻辑 492-498）
- [x] 游标失效态 `historyNeedsFirstPage`：黄色告警标题「历史分页游标已失效，请重新从首页加载」+「刷新首页」按钮；置位时先 `discardHistoryCursor()`（旧 DepartmentHistory.vue:71-81, 311-313, 499-505, 421-424）
- [x] 通用错误态 `historyErrorVisible`：error alert +「重试」（重新首页加载）；当 selectorInvalid 或 needsFirstPage 时该 alert 隐藏（旧 DepartmentHistory.vue:83-92, 324-328）
- [x] 首屏 loading：`historyLoading && historyItems.length===0` → v-loading「加载部门正式结果历史...」（旧 DepartmentHistory.vue:94）
- [x] 权威空态 `historyEmptyVisible`：仅「一次成功响应且 items=0、无 error/selectorInvalid/needsFirstPage」才显示 `el-empty`「暂无历史绩效数据」；权限/传输/超时/服务端/解析失败绝不落入该空态（旧 DepartmentHistory.vue:96-100, 329-341；Model 注释 131-137：`regime=LEGACY` 的空页也是合法空态）
- [x] 列表态：items>0 → 工具栏（已加载条数统计）+ 表格 + 分页行（旧 DepartmentHistory.vue:102-184，工具栏计数 105）
- [x] 周期选择器显隐：`periodReady && periodDiscovery.items.length`（旧 DepartmentHistory.vue:8；`periodReady` = discovered 且无 error，periodDiscoveryMixin.js:97-100），`historyLoading` 时禁用（旧 DepartmentHistory.vue:14）
- [x] 「已到末页」文本：`historyReachedLastPage`（有数据、无 hasNext、无失效态、无错误）（旧 DepartmentHistory.vue:174-182, 317-323）
- [x] 「加载下一页」按钮显隐 `historyCanLoadNext`：hasNext 且无 selectorInvalid/needsFirstPage/error（旧 DepartmentHistory.vue:175-180, 342-347）
- [x] 详情抽屉 `drawerVisible/openItem`：`resetHistoryContext()` 关闭抽屉并清 `openItem`（旧 DepartmentHistory.vue:418-419）；历史请求权限失败分支同样清列表并关闭抽屉（506-513）
- [x] 竞态防护 `historySeq`：首屏请求前 seq+1；响应/异常须 `isActiveHistorySeq(seq, periodType, periodKey)`（seq 一致且与当前选中周期一致）否则丢弃（旧 DepartmentHistory.vue:425-429, 450-459, 471-473, 487-489）；`resetHistoryContext` 也 seq+1 使全部在途响应失效（409-420）
- [x] 错误分类处置（fetchHistoryPage catch）：`PERF_PERIOD_SELECTOR_INVALID` → selectorInvalid 态 + 丢弃游标；`PERF_CURSOR_INVALID` → needsFirstPage 态 + 丢弃游标；`PERF_FORBIDDEN`/`PERF_DATA_SCOPE_DENIED`（isPermissionError，旧 resultReasons.js:23-24, 159-161）→ 清 items/抽屉 + 固定文案「无权限访问当前周期部门正式结果历史」；其余 → `historyError = messageOf(error)`（旧 resultReasons.js:121-130），续页失败额外丢弃游标（旧 DepartmentHistory.vue:486-519）
- [x] 失败 Result 约定：HTTP 200 + 顶层 code=-1 + message + `data.reasonCode`，`preserveResultError: true` 保留后 reasonOf 读 `data.reasonCode`（旧 resultReasons.js:3-21, 104-110）

### 字段与校验/默认值

- [x] 纯只读历史查询页：无新增/编辑表单、无输入校验；仅周期选择与游标分页
- [x] 分页默认 `pageSize=20`（`HISTORY_PAGE_SIZE`，旧 departmentHistoryModel.js:19；页面固定传，DepartmentHistory.vue:460）
- [x] 表格列（旧 DepartmentHistory.vue:115-172）：目标部门 orgName（粗体）+ orgId 副行（116-121）、周期 formatItemPeriod（122-126）、状态 el-tag（127-131）、版本号 versionNo（null→'-'，132-136）、结果版本 deptResultVersion（137-141）、等级 levelName||levelCode||'-'（142-146）、系数 rawCoefficient||'-'（147-151）、类别 category||'-'（152-156）、连续月 streakCount（null→'-'，157-161）、评语 comment||'-'（162-166）、操作「详情」（167-171）
- [x] 行 key：`historyRowKey` = `orgId|deptResultVersion|versionNo|status` 字符串拼接（旧 departmentHistoryModel.js:218-221；表格 :row-key DepartmentHistory.vue:115, 383-385）
- [x] 状态枚举仅 `EFFECTIVE`/`INVALIDATED`：tag 分别 success/info，其余空 type；标签文本直接显示英文状态原值，未知状态显示 status 原值或 '-'（旧 departmentHistoryModel.js:14-17；DepartmentHistory.vue:127-131, 373-382）
- [x] 响应解析严格校验（不合法抛 DepartmentHistoryResponseError，code=PERF_INTERNAL_ERROR）：`envelope.data` 非对象 →「部门正式结果历史响应无效」；`data.items` 非数组 →「…列表无效」；item.orgId 非数字 →「历史结果缺少组织标识」；deptResultVersion 非正整数 →「历史结果缺少有效的 deptResultVersion」（旧 departmentHistoryModel.js:26-35, 138-155）
- [x] 字段归一默认值：orgName 缺省 `'部门 ' + orgId`；status 缺省 ''；versionNo/streakCount 缺省 null；levelCode/levelName/rawCoefficient/category/comment 统一 String 归一缺省 ''；regime 原样缺省 ''（旧 departmentHistoryModel.js:155-171）
- [x] period 归一四字段 periodType/periodKey/businessPeriodStart/businessPeriodEnd，缺省空串（旧 departmentHistoryModel.js:100-115；parseHistoryEnvelope 仅取 periodType/periodKey 用于展示，156）
- [x] mutualEvidence 解析：`submittedCards`/`missingSources` 两数组；卡片字段 evaluatingOrgId/evaluatingOrgName/evaluatorStaffId/evaluatorName/batchState/levelCode/comment/submittedAt/reason，非对象给全空默认（旧 departmentHistoryModel.js:37-62, 90-98）
- [x] missingSources 告警文案 `formatMissingSourceLabel`：evaluatingOrgName 优先，无则 `'部门 ' + evaluatingOrgId`（evaluatingOrgId 非空非 '' 才拼）；evaluatorName 优先，无则 `'evaluatorStaffId: ' + id`；reason 以 `' - '` 拼接；不虚构「部门 null」、不隐藏 staffId（backend#65 约定）（旧 departmentHistoryModel.js:64-88；UI 渲染 DepartmentHistory.vue:226-232, 386-388）
- [x] 互评依据子表 submittedCards 仅展示 4 列：evaluatingOrgName/evaluatorName/levelCode/comment（旧 DepartmentHistory.vue:233-244；模型归一的 batchState/submittedAt 未在 UI 展示）
- [x] correction 更正来源六字段：correctionId/correctionType/reason/processedBy/previousVersionId/createdAt，null 一律显示 '-'；correction 缺失显示「该版本不是更正产生的正式结果」（旧 departmentHistoryModel.js:117-129；DepartmentHistory.vue:248-259）
- [x] 抽屉标题：`'部门正式结果历史 - ' + orgName`（无 openItem 时为页面名）（旧 DepartmentHistory.vue:187-193, 307-310）
- [x] 抽屉头部卡：orgName + 状态 tag + meta 行 orgId / deptResultVersion / versionNo（versionNo 仅非 null 显示）（旧 DepartmentHistory.vue:195-205）
- [x] 周期展示 `formatItemPeriod`：periodType 与 periodKey 齐全时 `periodKey + ' / ' + periodType`，否则 periodKey 或 '-'（旧 DepartmentHistory.vue:366-372）
- [x] 选择器周期标签 `formatPeriodLabel`：item.label 优先；MONTHLY→`periodKey + ' (月度)'`；QUARTERLY→`periodKey + ' (季度)'`；否则 periodKey（旧 DepartmentHistory.vue:359-365）
- [x] 选中值编码：计算属性 `selectedPeriodValue` get 由 selectedPeriod 派生为 `periodType + '|' + periodKey`，set 为空函数（用户选择不落 v-model，靠 @change）（旧 DepartmentHistory.vue:8-24, 300-306）；`handlePeriodSelectChange` 按 `'|'` 拆分为 candidate 后 `applyPeriodFromDiscovery`（393-402）

### 计算与联动

- [x] 周期切换联动：选择器 @change → `applyPeriodFromDiscovery`（必须能在发现列表 `findDiscoveredPeriod` 找到，否则拒绝）（旧 periodDiscoveryMixin.js:432-459, 136-141）→ `_commitPeriodSelection`（periodGeneration+1、更新 selectedPeriod）→ `onPeriodChanged` → 页面覆写为 `resetHistoryContext()` + 有效期时 `loadHistoryFirstPage()`（旧 DepartmentHistory.vue:393-408；mixin 461-471）
- [x] HISTORY 类初始周期选择：`chooseInitialPeriod` 优先 `serverDefault`（须在 items 中），否则回退路由 query 恢复（仍须在 items 中；不按时钟推断）（旧 periodDiscovery.js:349-361；mixin 调用 258-266）
- [x] `retryDiscovery`：先重置全部历史上下文（seq+1、清 items/cursor/error、关抽屉）再重新发现周期（旧 DepartmentHistory.vue:389-392, 409-420）
- [x] 游标分页追加：续页响应 items concat 到 historyItems；`hasNext===true && nextCursor 非空` 才置 historyHasNext，否则清 nextCursor；nextCursor 仅非空字符串才有效（旧 DepartmentHistory.vue:475-481；departmentHistoryModel.js:174-179）
- [x] 续页守卫 `loadHistoryNextPage`：selectorInvalid / needsFirstPage / historyError / 无 hasNext / 无 cursor 任一直接返回不发请求（旧 DepartmentHistory.vue:434-440）
- [x] 首屏守卫 `loadHistoryFirstPage`：selectorInvalid 时直接返回（旧 DepartmentHistory.vue:430-433；fetchHistoryPage 内再查 hasValidPeriod 与 selectorInvalid，447-448）
- [x] 周期发现超时护栏 20s（`PERIOD_REQUEST_TIMEOUT_MS`，旧 periodDiscovery.js:30；`withBoundedTimeout` 91-123；mixin 212-215）→ 超时落 periodDiscovery.error 可重试态；**历史列表请求本身无超时包装**
- [x] 互评依据区提示「只显示与您有关的具名互评」——具名卡片/缺失来源均由服务端按当前用户过滤（旧 DepartmentHistory.vue:218-221；Model 注释 8-10）

### 按钮清单

- [x] 「返回」（无权限态 el-result extra）：`$router.go(-1)`（旧 DepartmentHistory.vue:30）
- [x] 「重试」（周期发现失败 alert）：`retryDiscovery`（旧 DepartmentHistory.vue:45）
- [x] 「重新发现周期」（selectorInvalid 告警内）：`retryDiscovery`，:loading=`periodDiscovery.loading`（旧 DepartmentHistory.vue:68）
- [x] 「刷新首页」（needsFirstPage 告警内）：`loadHistoryFirstPage`，:loading=`historyLoading`（旧 DepartmentHistory.vue:80）
- [x] 「重试」（通用错误 alert）：`loadHistoryFirstPage`（旧 DepartmentHistory.vue:91）
- [x] 「重新发现周期」（工具栏，selectorInvalid 时显示）：`retryDiscovery`，:disabled=`periodDiscovery.loading`（旧 DepartmentHistory.vue:106-111）
- [x] 「刷新首页」（工具栏，正常时显示）：`loadHistoryFirstPage`，:disabled=`historyLoading`（旧 DepartmentHistory.vue:112）
- [x] 「加载下一页」（分页行）：`loadHistoryNextPage`，:loading=`historyLoading`（旧 DepartmentHistory.vue:175-180）
- [x] 「详情」（每行操作列，固定右侧）：`openHistoryItem(row)` 置 openItem 并开抽屉（旧 DepartmentHistory.vue:167-171, 521-525）
- [x] 考核周期 `el-select` @change：`handlePeriodSelectChange`（旧 DepartmentHistory.vue:10-24）
- [x] 无任何写操作按钮（无保存/提交/更正/撤回/发布），页面纯只读

### 接口调用

- [x] `getDepartmentResultHistory(period, options)` — **GET** `/performance/appraisal/v2/departments/final-results/history`（旧 departmentHistoryApi.js:25, 116-122）
  - 请求参数：`periodMode`（MONTHLY→MONTH、QUARTERLY→QUARTER；其他 periodType fail-closed 抛错，api 63-67, 90）、`periodKey`（所选发现周期）；options 里 `status`/`regime` 非 null 才传（本页不传）、`cursor` 非空字符串才传（续页）、`pageSize`（固定 20）；`orgId` 仅正整数才作为单部门选择器发送，非正整数抛 `PERF_PERIOD_SELECTOR_INVALID`，全集必须省略 orgId，绝不发送 orgId=0/负值（api 46-54, 91-115, 28-44；页面 options 仅 pageSize/cursor，DepartmentHistory.vue:460-463）
  - 请求选项：`preserveResultError: true`、`showError: false`（api 116-122）
  - 响应字段用法：`data.items[]`（period/orgId/orgName/status/deptResultVersion/versionNo/levelCode/levelName/rawCoefficient/category/streakCount/comment/regime/mutualEvidence{submittedCards,missingSources}/correction）、`data.nextCursor`、`data.hasNext`、`data.pageSize`（仅解析未上 UI）（旧 departmentHistoryModel.js:138-180）
  - 幂等键：**无**（GET 只读）；expectedVersion：**无**（页面无写操作、无版本字段上送）
- [x] `discoverPeriods(params)` — **GET** `/performance/appraisal/v2/periods/discover`（旧 schemeApi.js:39-56），本页经 mixin 传 `entryClass=HISTORY`（无值时省略 entryClass 走 COMPAT）（旧 periodDiscoveryMixin.js:185-213）；响应字段用法：`data.items[]`（periodType/periodKey/label 等，isPeriodIdentity 过滤且过滤后数量不一致即抛「响应包含无效周期」）与 `data.serverDefault`（HISTORY 下畸形即抛「默认考核周期标识无效/不在当前可读周期中」）（旧 periodDiscovery.js:269-302）；`preserveResultError: true`、`showError: false`；无幂等键
- [x] 模块边界：本页永不调用 `GET /departments/final-results` 或 `GET /departments/final-targets`，从不预览/执行更正、从不绑定 `GET /results`；永不发送 evaluatorId/staffId/enterpriseId/虚构 orgId（旧 departmentHistoryModel.js:1-11；departmentHistoryApi.js:15-21）

### 周期语义

- [x] 本页为 **HISTORY** 语义：查看往期已发布的正式结果版本（EFFECTIVE + INVALIDATED），非 HANDLING；页面明确「不按今天自动选期」（旧 DepartmentHistory.vue:98 空态文案、50；periodDiscoveryEntryClass.js:53）
- [x] 周期发现 query 契约：`?entryClass=HISTORY`；HISTORY 下初始周期 serverDefault 优先、路由 query 仅作恢复提示且仍须命中 items（旧 periodDiscovery.js:349-361 注释 334-347）
- [x] 历史 query 契约：`periodMode=MONTH|QUARTER` + `periodKey` 来自所选发现周期；游标分页仅 cursor/pageSize（无 total）；`regime=LEGACY` 为授权合法空页（旧 departmentHistoryApi.js:4-13；departmentHistoryModel.js:131-137）；本页不传 status/regime/orgId
- [x] HANDLING 专属机制（`switchHandlingPeriodType` 同页月/季切换、`handlingPeriod` 后端钉选、`authorityUnavailable` fail-closed）在本页不生效——mixin 中均以 `entryClass === HANDLING` 为前提分支（旧 periodDiscoveryMixin.js:226-256, 317-418, 448-452, 593-603）

### 打印导出

- 无（旧页全文无 print/export/Lodop/下载引用，旧 DepartmentHistory.vue:1-666 无相关方法与按钮）

### 疑似旧问题（只登记不修改）

- [x] 死代码：`isHistoryCursorRefreshError` / `isLegacyEmptyHistory` / `hasDistinguishableVersionPair` / `HISTORY_CURSOR_REFRESH_CODES` 四个导出仅被 Model 自身 default 导出引用，全仓库 src 无其他调用方（grep 证据：排除 Model 自身后 0 命中）（旧 departmentHistoryModel.js:21-24, 190-216）
- [x] 死状态：`historyErrorCode` 仅在 data 初始化、reset、fetch 前清空与 catch 中赋值（旧 DepartmentHistory.vue:288, 417, 467, 491），模板/computed/方法从未读取
- [x] 同步 throw 防御缺口：`periodTypeToPeriodMode` 对非 MONTHLY/QUARTERLY 同步 throw（旧 departmentHistoryApi.js:63-67, 88），而 `fetchHistoryPage` 在置 `historyLoading=true`（旧 DepartmentHistory.vue:465）之后**同步**调用 `getDepartmentResultHistory`（469），一旦发现响应混入其他 periodType（`parsePeriodDiscovery` 的 isPeriodIdentity 只校验字符串非空，periodDiscovery.js:131-134），同步异常绕过 catch 分支导致 loading 永久挂起；当前后端仅回 MONTHLY/QUARTERLY 时不可达，属防御缺口
- [x] 过期响应占位返回值：过期成功分支 `return { items: self.historyItems }` 形状与正常 parse 结果不一致，依赖调用方忽略返回值（旧 DepartmentHistory.vue:471-473）；低风险仅登记
- [x] 选择器值静默忽略：`handlePeriodSelectChange` 按 `'|'` 拆分后 `parts.length !== 2` 直接 return，若 periodKey 含 `'|'` 会被静默丢弃（旧 DepartmentHistory.vue:393-402；当前契约 YYYY-MM / YYYY-Qn 不会出现，登记备查）
- [x] API 支持面与页面使用面不对等：api 支持 `status`/`regime` 过滤参数（旧 departmentHistoryApi.js:96-102）但页面无任何 UI 入口、从不传参——属有意收窄，仅登记


# 绩效 v2 核对表 —— 09 部门互评撤回

> 旧源码依据缩写（均在本会话实时读取，旧前端基线 commit `76d3468578c79a71bf2c14c58f364049fc76109a`）：
> 页面 = `D:/hf-project/oa/frontend/src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue`（884 行）
> 模型 = 同目录 `mutualWithdrawModel.js`（385 行）
> API = `D:/hf-project/oa/frontend/src/api/performanceV2/mutualWithdrawApi.js`
> 发现 = `D:/hf-project/oa/frontend/src/api/performanceV2/schemeApi.js`
> key = `D:/hf-project/oa/frontend/src/api/performanceV2/idempotencyKey.js`
> mixin = `.../v2/shared/periodDiscoveryMixin.js`；entryClass = `.../v2/shared/periodDiscoveryEntryClass.js`
> pd = `.../v2/shared/periodDiscovery.js`；switch = `.../v2/shared/HandlingPeriodTypeSwitch.vue`；rr = `.../v2/shared/resultReasons.js`
> 拦截器 = `D:/hf-project/oa/frontend/src/interceptor/index.js`；路由 = `D:/hf-project/oa/frontend/src/router/performance/index.js`

## 09 部门互评撤回（/performance/department/mutual-withdraw）

### 路由与权限

- [x] 旧路由 path `department/mutual-withdraw`（父级 `/performance`，路由:86），name `PerfV2MutualWithdraw`，meta.label `部门互评撤回`（路由:400-408）；组件懒加载注释标注菜单能力来源 perfV2Mutual（路由:62-63）；路由 meta 不带权限码
- [x] 权限码仅一个：页面 created 里 `syncPermissions` 执行 `canWithdraw = checkCurrActionAuthed('perf:mutual:withdraw')`（页面:419-424,426-428）；checkCurrActionAuthed 从本地 `authMenus.permissions` 忽略大小写匹配（拦截器:71-80）；权限码与旧系统完全一致，不新增不改名
- [x] 无 canWithdraw → 整页只渲染「无访问权限」el-result（warning，title「无访问权限」、subTitle「您没有部门互评撤回的权限」）+「返回」按钮 `$router.go(-1)`，且不发起周期发现与候选读取（页面:24-30；created 仅 canWithdraw 时 `loadDiscoveredPeriods`，页面:421-423）
- [x] 页面组件 name `PerfV2MutualWithdraw`，混入 periodDiscoveryMixin，注册 HandlingPeriodTypeSwitch 组件（页面:357-360）

### 状态机与显隐联动

- [x] 页面主状态为一条 v-else-if 链（页面:24-55），顺序固定：无权限（页面:24-30）→ 周期发现 loading（「加载周期信息...」，页面:32）→ 周期发现 error（error alert + 「重试」按钮 `retryDiscovery`→`loadDiscoveredPeriods`，页面:34-43,437-439）→ 无任何可办理周期 `noPeriodsAvailable`（「当前没有可撤回互评的考核周期」+ 提示「请使用系统给出的考核周期，页面不会按今天自动选期。」，页面:45-49；mixin:103-107）→ 未选中周期 `!hasValidPeriod`（「请选择已发现的考核周期」，页面:51-53；mixin:123-125）→ 主内容
- [x] 周期选择器（HandlingPeriodTypeSwitch）仅 `canWithdraw` 时渲染（页面:8-21）；控件 disabled=`!!unknownCommand || candidatesLoading || executing`（页面:14），月/季可用性来自未过滤发现的 catalog `handlingTypeAvailable('MONTHLY'|'QUARTERLY')`（页面:15-17；mixin:288-292）；@switch→`onHandlingTypeSwitch`，@period-change→`switchHandlingPeriod`（页面:18-19）
- [x] 主内容分支横幅（页面:56-86）：`unknownCommand && !executeModal.visible` → warning「上次互评撤回结果未知，已冻结」+ 提示「上次撤回结果未确认，重试不会重复撤回。在结果确认前，切换周期或修改内容不会另开一次撤回。」+「重试原命令」按钮（loading=executing，页面:56-66）；`reviewRequired` → warning，标题按 `reviewRefreshFailed` 切换：「刷新失败，页面保持冻结」/「互评批次或预览已更新，请重新预览后再撤回」（页面:68-74），提示三分支（刷新在途/刷新失败/候选已重读，页面:76-78），「我已重新核对」按钮 disabled=`!reviewConfirmEnabled`（页面:79-85）
- [x] `reviewRefreshInFlight` = candidatesLoading、`reviewRefreshFailed` = Boolean(candidatesError)、`reviewConfirmEnabled` = reviewRequired 且刷新不在途且无刷新错误（页面:409-417）
- [x] 候选列表状态链（页面:88-105）：candidatesLoading → 「加载可撤回互评批次...」loading；candidatesError → error alert + 「重试」按钮 `loadCandidates`（页面:98）；候选为空 → 「当前周期没有可撤回的已报送互评批次」+ 提示「本页只列出当期已报送且互评阶段仍开启的批次；已撤回、阶段关闭或已锁定的批次不会出现。」（页面:101-105）
- [x] 列表工具栏：「当期可撤回批次 (共 {{ candidates.length }} 个)」+「刷新列表」按钮 disabled=`candidatesLoading || !!unknownCommand`（页面:109-112）
- [x] unknownCommand 冻结面：周期类型切换与周期切换控件 disabled（页面:14）、`beforePeriodChange` 返回 false 拒绝切换（页面:450-454；mixin:479-525）、刷新列表 disabled（页面:111）、行内「撤回」disabled（页面:159）、原因输入 disabled（页面:203）、预览/执行 disabled（页面:268,276）、确认复选框 disabled（页面:307）、重试走「重试原命令」横幅或执行弹窗按钮文案「重试执行」（页面:65,319）
- [x] reviewRequired 冻结面：原因输入 disabled（页面:203）、预览/执行按钮 disabled（页面:268,276）；候选刷新在途/失败期间「我已重新核对」不可点（页面:83,415-417）；`acknowledgeReview`：reviewRequired=false、丢弃预览授权、`$message.info('核对完成，请重新预览后再执行撤回')`（页面:716-720）
- [x] 抽屉（el-drawer，visible.sync=drawerVisible、size 560px、direction rtl、custom-class mutual-withdraw-drawer）在 openCandidateItem 存在时渲染明细+表单，footer 关闭按钮 disabled=`previewing || executing`（页面:169-280,260-261）；旧库锁定注释：Element UI 2.15.10 Drawer 只消费 title 与 default body slot，action row 必须留在 default body（页面:257-259）
- [x] 执行确认弹窗（el-dialog「确认执行互评撤回」，width 560px、close-on-click-modal=false、append-to-body）在 openCandidateItem 且 preview 存在时渲染内容（页面:282-310）；warning 提示「撤回将把该批次退回草稿，考评人可在阶段结束前重新编辑并报送，请仔细核对」（页面:290-296）

### 字段与校验/默认值

- [x] 撤回原因 reason：textarea rows=3、placeholder「请填写撤回原因（必填）」、form-item 标记 required，绑定 `formReason`（初始 `''`，页面:197-206,370）；每次打开候选行/周期切换/执行成功重开后清空 `''`（页面:548,562,521）
- [x] reason 校验：`buildPreviewBody` 要求 trim 后非空，否则抛 `PERF_WITHDRAW_REASON_REQUIRED`「请填写互评撤回原因」（模型:231-241,47-50,222-224）
- [x] 目标标识校验：evaluatingOrgId 与 evaluatorId 必须为正整数，否则抛 `PERF_WITHDRAW_SELECTOR_INVALID`「互评撤回目标无效：需要正整数的评价部门与考评人标识，且必须来自撤回候选列表」（模型:236-238,34-36）；period 必须含非空 periodType/periodKey，否则 `PERF_PERIOD_REQUIRED`「互评撤回预览需要显式考核周期 (periodType, periodKey)」（模型:29-32,233-235）
- [x] 打开候选行前置校验：item 存在且 evaluatingOrgId/evaluatorId/batchId 均非 null 才开抽屉，否则静默返回（页面:538-545）
- [x] 候选列表行字段（服务端投影原样展示，不做客户端兜底命名）：evaluatingOrgId（正整数）/evaluatingOrgName（非空串）/evaluatorId（正整数）/evaluatorName（非空串）/batchId（正整数）/batchState（非空串）/batchVersion（正整数）/deptPeriod.id（正整数）/deptPeriod.version（正整数）/stageState（非空串）/memberCount（非负整数）；任一缺失即抛「互评撤回候选缺少有效的…」响应错误（模型:64-127,34-45）
- [x] 预览响应解析字段：executable（`=== true`）/reasonCode（缺省 null）/scope{evaluatingOrgId,evaluatorId}（缺省 null）/sourceVersions{deptPeriodVersion,batchVersion,currentItemVersions[]}/affectedCount（缺省 0）/deptCompletionStateBefore（缺省 null）/previewAuthority{ref,action,expiresAt}（对象或字符串两种形态，模型:155-220,138-147）/safePostStateSummary{batchStateAfter,deptCompletionStateAfter,withdrawnItemCount,obligationGenerationAction}（缺省 ''/null/0/''，模型:188-200）
- [x] 表格列与展示（页面:114-164）：评价部门（evaluatingOrgName 加粗 + 副文本 `orgId: {{evaluatingOrgId}}`）、考评人（evaluatorName + 副文本 `ID: {{evaluatorId}}`）、批次（batchId + 副文本 `v{{batchVersion}}`）、批次状态（batchState）、部门周期（deptPeriod.id + 副文本 `v{{deptPeriod.version}}`）、阶段状态（stageState）、成员数（memberCount）、操作（撤回按钮）
- [x] 抽屉头部明细卡：evaluatingOrgName 标题 + batchState 文本 + orgId / 考评人 name(id) / batchId / batchVersion / deptPeriod id / v version / stageState（页面:177-192）
- [x] 预览结果区（preview 存在时，页面:209-253）：可执行标签（executable ? success「可执行」: danger「不可执行」）、reasonCode 文本、受影响批次 affectedCount、批次版本 sourceVersions.batchVersion、部门周期版本 sourceVersions.deptPeriodVersion、部门完成状态（前）deptCompletionStateBefore、撤回后状态 safePostStateSummary（batchStateAfter / withdrawnItemCount / obligationGenerationAction）、部门完成状态（后）deptCompletionStateAfter、预览授权 previewAuthority（action / ref / expiresAt）；固定提示「预览仅为安全校验投影，不展示评语、成绩、卡片正文或哈希；执行将使用预览返回的批次版本。」（页面:250-252）
- [x] `formatDeptCompletionState`：null/undefined → '-'；原始标量 String()；对象 JSON.stringify（页面:430-436）

### 计算与联动

- [x] `canPreviewButton` = `canPreviewNow(openCandidateItem, canWithdraw, selectedPeriod, previewing||executing, formReason)`（页面:390-398）；canPreviewNow：canWithdraw 且非 busy 且 item 存在且两个 id 为正整数且 period 有 periodType/periodKey 且 reason trim 非空（模型:289-294）
- [x] `canExecuteButton` = `canExecuteNow(...)`：在 canPreviewNow 基础上追加 preview 存在且 executable===true、previewAuthority.ref 可提取、sourceVersions.batchVersion 为正整数、preview.scope 与当前目标一致（非 null 时逐项比对）（模型:296-306）
- [x] 预览请求绑定与失效（防止旧响应授权新命令）：发起前 `buildPreviewRequestContext` 绑定周期+目标+commandDraft，`previewSeq` 自增；响应到达时要求 seq 仍活跃且 `previewRequestMatchesPage`（周期/目标/原因逐项比对，原因经 buildPreviewBody 重建比对）通过，否则只结束 loading 并丢弃授权（页面:602-621,530-537,506-517；模型:327-369）
- [x] 原因输入即失效：`onReasonInputChanged` → `abandonPreviewRequest`（previewSeq 自增、previewing=false、丢弃 preview/previewRequest）（页面:583-585,510-514）；打开候选行、resetWithdrawContext 同样先 abandon（页面:546,522）
- [x] 候选加载防乱序：`candidatesRequestSeq` 自增比对 + 周期 periodType/periodKey 双重比对，过期响应直接丢弃不改 candidates（页面:461-505）
- [x] 执行成功联动：executing=false、unknownCommand=null、关弹窗、丢弃预览授权、`$message.success('互评批次已撤回，考评人可重新编辑报送')`、`refreshCandidatesAndReopen(evaluatingOrgId, evaluatorId)`（页面:680-686）
- [x] `refreshCandidatesAndReopen`：重拉候选后按 evaluatingOrgId+evaluatorId 在新列表 `findWithdrawalTarget` 找同一目标；找到 → 重开抽屉并清空 formReason；找不到（已被撤回/消失）→ `resetWithdrawContext` 关抽屉（页面:552-570；模型:319-324）
- [x] `resetWithdrawContext`：candidatesRequestSeq 自增、清 openCandidateItem/formReason、abandonPreviewRequest、关抽屉、重置 executeModal、reviewRequired=false（页面:518-529）；周期切换批准后（beforePeriodChange 放行）与 onPeriodChanged 均执行（页面:450-460）
- [x] 失败分类联动：`isPermissionError`（PERF_FORBIDDEN/PERF_DATA_SCOPE_DENIED，rr:24,159-161）→ 候选错误文案覆盖为「无权限访问当前周期互评撤回候选」（页面:500-502）；`isWithdrawStaleError`（PERF_STALE_VERSION/PERF_CONCURRENT_UPDATE/PERF_PREVIEW_STALE/PERF_PREVIEW_EXPIRED/PERF_STAGE_CLOSED/PERF_HARD_LOCKED，模型:308-317）→ `handleStaleWithdraw`：清 unknownCommand、关弹窗、弃预览、reviewRequired=true、`$message.warning`、刷新候选并尝试重开（页面:571-582）；`isUnknownResultError`（非数值 code 的 Result 对象即未知业务结果，rr:196-198）→ 保留 unknownCommand {action:'execute',method,path,evaluatingOrgId,evaluatorId,body,key} 冻结页面（页面:690-701）；其余 → `$message.error(messageOf(error))`（页面:707,635,598,669）
- [x] 月/季类型切换 `onHandlingTypeSwitch` → `switchHandlingPeriodType`，catch 中 isPermissionError → 「无权限访问部门互评撤回周期」；否则 `pageErrorText(error, null, '切换考核周期失败，请稍后重试')`（页面:440-449）

### 按钮清单

- [x] 「返回」（无权限态 el-result extra）：primary，`$router.go(-1)`（页面:26-28）
- [x] 「重试」（周期发现错误 alert 内）：size=mini，`retryDiscovery`→`loadDiscoveredPeriods`（页面:42,437-439）
- [x] 「重试原命令」（unknownCommand 横幅）：size=mini type=primary plain，loading=executing，`retryUnknownCommand`→仅 action==='execute' 时开弹窗并 `confirmExecuteAction`（同 body 同 key 重放）（页面:65,710-715）
- [x] 「我已重新核对」（reviewRequired 横幅）：size=mini type=primary plain，disabled=`!reviewConfirmEnabled`，`acknowledgeReview`（页面:79-85,716-720）
- [x] 「重试」（候选加载错误 alert 内）：size=mini，`loadCandidates`（页面:98）
- [x] 「刷新列表」（工具栏）：size=mini，disabled=`candidatesLoading || !!unknownCommand`，`loadCandidates`（页面:111,461）
- [x] 「撤回」（表格行操作列，fixed right）：size=mini type=primary，disabled=`!!unknownCommand`，`openCandidate(scope.row)`（页面:154-163,538-551）
- [x] 办理周期类型切换（HandlingPeriodTypeSwitch 内）：月度/季度 radio-button，disabled=`controlDisabled || !该类型可用`，@switch→`onHandlingTypeSwitch`；「考核周期」下拉仅 typePeriods 非空时渲染，@change→`switchHandlingPeriod`（页面:9-20；switch:3-33,142-173）
- [x] 「关闭」（抽屉 footer）：size=small，disabled=`previewing || executing`，`drawerVisible=false`（页面:261）
- [x] 「预览撤回」（抽屉 footer）：size=small type=primary plain，v-if=`canPreviewButton`，loading=previewing，disabled=`executing || !!unknownCommand || reviewRequired`，`previewAction`（页面:262-270,586-637）
- [x] 「确认执行」（抽屉 footer）：size=small type=success，v-if=`canExecuteButton`，loading=executing，disabled=`previewing || !!unknownCommand || reviewRequired`，`openExecuteModalAction`（重置 confirmed=false 后开弹窗）（页面:271-278,638-642）
- [x] 「取消」（执行弹窗 footer）：disabled=`executing`，关弹窗（页面:312）
- [x] 「确认执行/重试执行」（执行弹窗 footer）：type=success，loading=executing，disabled=`!executeModal.confirmed && (!unknownCommand || unknownCommand.action !== 'execute')`（unknown execute 重试时无需勾选即可点），文案按 unknownCommand.action==='execute' 切换，`confirmExecuteAction`（页面:313-320,316,319）；弹窗内复选框「我已核对预览影响范围，确认执行本次撤回」v-model=executeModal.confirmed，disabled=`!!unknownCommand`（页面:304-309）
- [x] 无打印、无导出按钮（见打印导出节）

### 接口调用

- [x] 全部走 `@/api/performanceV2/*`（页面:331-343），基路径 `/performance/appraisal/v2`（API:25）；四个接口 options 均为 `preserveResultError: true, showError: false`（失败 Result 保留由页面分类，页面不依赖全局错误提示）
- [x] `discoverPeriods(params)` — GET `/performance/appraisal/v2/periods/discover`；query：entryClass=HANDLING（初载，mixin:213），显式月/季切换追加 periodType=MONTHLY|QUARTERLY（mixin:355）；无幂等键（scheme:39-58；mixin:212-215,354-357）
- [x] `getAllWithdrawalTargets(period)` — GET `/performance/appraisal/v2/mutual/withdrawal-targets`；query 仅 `periodType`+`periodKey`（页面级调用省略全部 selector：不带 batchId/evaluatingOrgId/evaluatorId，绝不发 0/负值，API:39-56,95-103）；内部按 pageSize=50 逐页聚合（`getWithdrawalTargets(period,{page,pageSize:50})`，API:140-180,52-103），页校验 fail-closed：data.page 必须等于请求页、items/total/hasNext 严格一致（API:112-131,148-164）；返回组装 envelope 保留 code/message/requestId（API:165-176）；页面调用点 `loadCandidates`（页面:476）；无幂等键
- [x] `previewMutualWithdraw(body)` — POST `/performance/appraisal/v2/mutual/withdraw/preview`；body 恰为 `{commandDraft:{period:{periodType,periodKey},evaluatingOrgId,evaluatorId,reason}}`（模型:231-253；wrapPreviewBody 兜底包裹，API:182-187）；**不带 Idempotency-Key**（A 类预览，API:189-207）；页面调用点 `previewAction`（页面:596,608）
- [x] `executeMutualWithdraw(body, key)` — POST `/performance/appraisal/v2/mutual/withdraw`；body `{period:{periodType,periodKey},evaluatingOrgId,evaluatorId,reason,expectedVersion,previewAuthority:{ref}}`（模型:260-287）；header `Idempotency-Key: key`（API:217-227）；**expectedVersion 唯一来源 = preview.sourceVersions.batchVersion**（绝不用 deptPeriodVersion；previewAuthority 只传 {ref}，deptPeriodVersion/memberSetHash/affectedSetHash 经预览授权绑定、不发不展示，模型:1-13,268-285）；key=新命令 `generateIdempotencyKey()`（UUID v4，crypto.randomUUID 优先，key:10-21），未知结果重放同一 body 同一 key（页面:653-657,672-674,690-701）；API 层 key 缺省兜底 generateIdempotencyKey() 但页面恒显式传 key（API:218）
- [x] 响应字段用法——discover：`data.items[]`（periodType/periodKey）、`data.serverDefault`；HANDLING 下 serverDefault 是唯一办理周期权威（pd:247-257,269-302；mixin:220-256）
- [x] 响应字段用法——withdrawal-targets：`data.items[]`（字段见字段节，模型:64-136）+ data.total/page/pageSize/hasNext（仅聚合层一致性校验用，模型:129-135；页面只用 items）
- [x] 响应字段用法——preview：`data` 各投影字段见字段节（模型:155-220）；页面展示并消费 executable/sourceVersions.batchVersion/previewAuthority.ref
- [x] 响应字段用法——execute：成功不取数，直接 `refreshCandidatesAndReopen` 重拉候选（页面:680-686）
- [x] 失败 Result 形态：HTTP 200 + 顶层数值 code（绩效域失败 -1）+ 顶层 message + `data.reasonCode`/`data.details`（rr:1-21）；reasonOf/messageOf 读取（rr:105-130）

### 周期语义（HANDLING 或 HISTORY 及 query 契约）

- [x] 本页为 HANDLING 办理页：路径 `department/mutual-withdraw` 在 entryClass 路由表 HANDLING 名单（entryClass:35-45，第 42 行）
- [x] 初次加载（canWithdraw 时）：未过滤发现 GET `/periods/discover?entryClass=HANDLING`；以服务端 serverDefault 为唯一办理周期（resolveHandlingPeriod，pd:247-257；mixin:226-256），pin 后 handlingPeriod 与 selectedPeriod 同步（mixin:461-471）；加载带 20s 有界超时（pd:30,91-123；mixin:212-215）
- [x] fail-closed：发现成功但 serverDefault 缺失/畸形/不在 items → authorityUnavailable 态（mixin:249-254；pd:38,45），不选任何周期、不构建撤回读写请求；列表为空 → 「当前没有可撤回互评的考核周期」空态（页面:45-49）
- [x] 同页月/季切换：仅显式用户切换触发带 `entryClass=HANDLING&periodType=MONTHLY|QUARTERLY` 的重新发现，只 pin 该类型合法 serverDefault；发请求前先清空旧权威与全部周期选择（mixin:317-418,340-352）；过期/乱序响应按 seq 丢弃（mixin:337,363,402）；不可用类型按钮置灰并给类型专属说明（pd:70-78；switch:89-98）
- [x] 周期下拉可在当前 activeType 的发现列表内切换合法周期：`switchHandlingPeriod` 走 beforePeriodChange 守卫，unknownCommand/authorityUnavailable/切换在途均拒绝（mixin:479-525,487-489；switch:149-173）
- [x] 周期绝不取自本地时钟/路由：HANDLING 下路由 query 不能成为办理周期来源；本页未调用 `restorePeriodFromRoute`（mixin:533-569；pd:1-19），无路由 query 参数契约
- [x] query 契约汇总：discover 带 `entryClass=HANDLING`（+显式切换时 `periodType`）；withdrawal-targets 带 `periodType`+`periodKey`（页面:468-469,476 直接取 selectedPeriod，与 handlingPeriod 由 _commitPeriodSelection 保持同步，mixin:461-471）；preview/execute 在 body.period 内传 periodType+periodKey（模型:242-252,276-280）

### 打印导出

- [x] 无：本页无打印、无导出、无 Lodop/下载调用（页面全文与 import 无相关引用，页面:326-355）

### 疑似旧问题（只登记不修改，迁移时保持原行为）

- [x] 死状态：`candidatesErrorCode` 在 data 中声明（页面:367）、loadCandidates 中重置与赋值（页面:474,498），但模板与其他逻辑从不读取，属无效诊断位
- [x] 冗余记录字段：unknownCommand 保留 `method:'POST'`、`path:'/mutual/withdraw'`（页面:693-694），但重试路径从不消费这两个字段（直接以保留的 body+key 调 `executeMutualWithdraw`，页面:653-657,680），纯诊断冗余
- [x] 参数面简化调用：`pageErrorText(error, null, '切换考核周期失败，请稍后重试')`（页面:447）textsByReason 恒传 null，reason→文案映射能力未被使用，实际仅剩 console.warn + fallback 作用（rr:141-153）
- [x] 硬编码色值：页面 scoped style 大量十六进制色值（#ebeef5/#303133/#909399/#606266/#f8f9fa/#fff/#e6a23c 等，页面:735,741,746,752,770,773,777,816,819,833,839,844,851,856,864-870,877,883）与 switch 组件样式（switch:187,194,207,211）——旧工程无设计令牌；新实现一律改走 tokens.scss 设计令牌，不视为需保留的样式
- [x] 旧 UI 库 API 依赖：el-result 使用 Element UI 旧 prop `subTitle`（页面:25）；el-drawer 受旧库 slot 限制，action row 须留在 default body（页面:257-261 注释）——迁移 Element Plus 时按新 API（sub-title、footer slot）等价实现，行为不变
- [x] 周期参数来源偏差（登记）：loadCandidates 的 period 直接取 `selectedPeriod`（页面:468-469,476），而 mixin 提供的 pinned 权威取值 `getPeriodParams()`（mixin:593-603）未被本页使用；当前二者由 _commitPeriodSelection 始终同步、无实际错配（mixin:461-471），新实现保持同效行为即可
- [x] API 层冗余导出（登记）：mutualWithdrawApi default export 再导出 discoverPeriods（API:229-235），页面全部走具名导入（页面:331-343）未用 default，保留即可

> 实现对照说明（T-0039 执行者，2026-11-12；复核修订 2026-11-12）：以上条目已全部对照旧源码实现并勾选。
> 实现位置：`src/modules/performance-v2-eval/composables/{mutualWithdrawModel,mutualWithdrawGuards,useWithdrawCandidates,useMutualWithdrawPage}.ts`、
> `components/mutualWithdraw/{WithdrawCandidatesCard,WithdrawPreviewPanel,WithdrawDetailDrawer,WithdrawExecuteDialog}.vue`、
> `views/MutualWithdrawView.vue`（defineOptions name=PerfV2MutualWithdraw）；接口层 `src/api/performance-v2-eval/`
> （mutualWithdraw.ts / internal.ts / idempotencyKey.ts 等，文件头自署 T-0039）为本卡并行地基分工先行交付的产物，
> 合并前仅存在于本 worktree（oa-web main 尚无该路径），契约零改动。
> 疑似旧问题 7 条保持登记：candidatesErrorCode 死状态未移植；unknownCommand 的 method/path 冗余字段照旧保留；
> pageErrorText textsByReason=null 照旧；硬编码色值改 tokens.scss 派生令牌（--perf-*、--text、--table-border、--table-header-bg、--card）；
> el-result subTitle / el-drawer footer slot 按 Element Plus 等价实现；loadCandidates 周期取 selectedPeriod（与 handlingPeriod 由 _commitPeriodSelection 同步）保持同效；
> 旧 API default 导出冗余不适用新具名导出结构。
> 测试：`tests/unit/modules/performance-v2-eval/{mutualWithdrawModel,mutualWithdrawView,mutualWithdrawDrawerSurface}.spec.ts` 共 84 用例全过（复核后新增真实 core 传输失败形态断言）。
> 视图编排层以同名 emit 契约的测试替身驱动（el-drawer/el-dialog 在 jsdom+VTU 视图内挂载为已知雷点，与同卡其他页实现者口径一致）；
> 真实 drawer/dialog 表面与 disabled 语义在 mutualWithdrawDrawerSurface.spec.ts 以弹层壳替身（透传 slot 的 ElDrawer/ElDialog stub）单独挂载覆盖。
> 失败分类口径（复核采纳，对齐 selfFormModel/mutualEvaluationModel 范式）：preservedResultOf 无条件解 raw，
> 未知结果走解 raw 后的本页谓词 isUnknownWithdrawResult——BusinessError.code 恒为数值，严禁直喂 shared isUnknownResultError。


## 新发现旧问题上报（候选，待 Owner 裁定）

> 以下为 T-0039 迁移对照过程中新发现的旧前端疑似问题（含 `文件:行` 与证据），仅登记上报，不在本任务内擅自修改，由 Owner 裁定修复或保持原样。

1. **个人工作汇报** — `D:/hf-project/oa/frontend/src/views/performance/v2/selfForm/SelfForm.vue:433-438,465-475,274`
   - 问题：死代码：computed authoritativeTotalDisplay 与 liveSubtotalDisplay 模板从未引用，parseScoreInteger 导入仅被死代码使用
   - 证据：全文仅定义处出现，模板（1-260 行）无引用
2. **个人工作汇报** — `D:/hf-project/oa/frontend/src/views/performance/v2/selfForm/SelfForm.vue:1320-1337,1367-1377`
   - 问题：死样式：.score-hint/.score-server-label/.score-server-value/.score-subtotals/.score-subtotal strong 无对应模板元素
   - 证据：grep 仅命中样式定义，模板无类名引用
3. **个人工作汇报** — `D:/hf-project/oa/frontend/src/views/performance/v2/selfForm/selfFormModel.js:249-254,260-268`
   - 问题：生产未用导出：saveBodyHasDerivedField 与 isSelfContentComplete 页面未导入，仅单测 selfFormModel.spec.js 引用
   - 证据：grep 全 src 仅命中定义处；test/unit/specs/performance/v2/selfFormModel.spec.js 命中
4. **个人工作汇报** — `D:/hf-project/oa/frontend/src/views/performance/v2/selfForm/selfFormModel.js:298-303`
   - 问题：isSelfFormReadOnly(form, period, canReport) 的 period 参数从未使用，函数实际只判 canReport/空 form/SUBMITTED，closed/expired/hard-locked 靠页面级 closedByServer/historyMode 补齐
   - 证据：函数体三行均未引用 period
5. **个人工作汇报** — `D:/hf-project/oa/frontend/src/api/performanceV2/idempotencyKey.js:16-20`
   - 问题：幂等键回退分支用 Math.random 生成 UUID（非加密随机）；crypto.randomUUID 仅安全上下文可用，HTTP 内网部署恒走回退
   - 证据：代码注释自述『Fallback for older browsers』用 Math.random
6. **个人工作汇报** — `D:/hf-project/oa/frontend/src/views/performance/v2/selfForm/SelfForm.vue:386-393,804-825,907-922`
   - 问题：疑似边界缺陷：finishApplyingForm 在 $nextTick 内按 projectLiveTotals→dirty=false→applyingForm=false 复位，但 formData 深度 watcher 异步触发时守卫已复位；当 applyTotalPatch 实际改值（服务端 computedScore 缺失/与预览不一致）时加载后 dirty 误置 true（掩蔽 scoreReconcileNote、提交弹窗恒显示先保存、切换弹丢弃确认）
   - 证据：watcher 无 sync:true；projectLiveTotals 的 this.formData=next(817) 先于 ownsGuard 置位(818-819)；正常加载（服务端总分与预览一致）投影无变化不触发
7. **个人工作汇报** — `D:/hf-project/oa/frontend/src/views/performance/v2/selfForm/SelfForm.vue:637`
   - 问题：openEntry 在 postSubmitRefreshPending 时静默 return false 无提示，与 beforePeriodChange 同类拦截均有 $message.warning 不一致
   - 证据：SelfForm.vue:637 直接 return Promise.resolve(false)；对比 664-688
8. **个人工作汇报** — `D:/hf-project/oa/frontend/src/views/performance/v2/selfForm/SelfForm.vue:405-409,567,589-621`
   - 问题：history 任务无浏览入口：entries.history 全量加载且参与对账，但选择器只渲染 pending，页面无入口主动打开历史条目；historyMode 仅经提交后对账进入，出口仅「返回待办」
   - 证据：chooserEntries 只 map entries.pending；模板无 history 循环
9. **个人工作汇报** — `D:/hf-project/oa/frontend/src/views/performance/v2/selfForm/SelfForm.vue:129,885,896`
   - 问题：客户端自造诊断码 PERF_TEMPLATE_VALIDATION_FAILED 会写入 formErrorCode，但「诊断码」p 元素 v-if 仅匹配 PERF_FORM_NOT_FOUND，该分支永不显示（逻辑冗余）
   - 证据：SelfForm.vue:129 v-if="formErrorCode === 'PERF_FORM_NOT_FOUND'"
10. **个人工作汇报** — `D:/hf-project/oa/frontend/src/views/performance/v2/selfForm/selfFormEntries.js:35`
    - 问题：entry.hardLockAt 随投影保留但页面从未消费（仅 selfReportDeadlineAt 用于填报截止展示）
    - 证据：模板仅引用 entry.selfReportDeadlineAt（SelfForm.vue:80）与 form.selfReportDeadlineAt（:140）
11. **员工绩效评分** — `frontend/src/views/performance/v2/evaluatorScore/EvaluatorScore.vue:684-693,707-713,741-751,898-903`
    - 问题：死代码 computed×4（readOnlyReason/authoritativeTotalDisplay/liveSubtotalDisplay/canSubmitNowVisible）模板与脚本均未引用
    - 证据：grep 全文各仅定义处一次命中，无任何引用
12. **员工绩效评分** — `frontend/src/views/performance/v2/evaluatorScore/EvaluatorScore.vue:961-965`
    - 问题：死方法注册×4（copyStatusTagType/formStateLabel/formStateTagType/overviewStageLabel）本页模板零调用
    - 证据：head -486 模板部分 grep 零命中；模型内部与他页（SelfForm.vue:530-531、Summary.vue:346）走直接 import
13. **员工绩效评分** — `frontend/src/views/performance/v2/evaluatorScore/evaluatorScoreModel.js:917-922,928-936`
    - 问题：无调用方导出 saveBodyHasDerivedField 与 isScoreContentComplete
    - 证据：全前端 grep 无 import；finalRatingModel.js:404 另有同名独立副本
14. **员工绩效评分** — `frontend/src/views/performance/v2/evaluatorScore/EvaluatorScore.vue:2211-2252,2273-2276,2295-2305,2310-2332,2338-2342,2349-2355,2364-2368,2455-2458`
    - 问题：死样式一批（.overview-*/.status-*/.score-server-*/.reference-*/.score-subtotals/.assignments-meta/.staff-id/.set-version-hint 等）
    - 证据：模板部分（head -486）grep 这些类名零命中
15. **员工绩效评分** — `frontend/src/views/performance/v2/evaluatorScore/EvaluatorScore.vue:2161-2469`
    - 问题：硬编码色值 10+ 种（#909399/#409eff/#f5f7fa 等）与硬编码层级 z-index 1010（注释另提 1019/1020）
    - 证据：scoped 与非 scoped 样式块逐行可见；新工程必须走设计令牌（只登记）
16. **员工绩效评分** — `frontend/src/views/performance/v2/evaluatorScore/EvaluatorScore.vue:122-128`
    - 问题：列表筛选缺 draftOrWithdrawn 选项：assignmentStageKey 可返回该阶段（evaluatorScoreModel.js:405-407），此类行仅「全部员工」可见
    - 证据：筛选下拉仅 5 个 el-option（ALL/pendingSubmit/notScored/waitingSelf/submitted）
17. **员工绩效评分** — `frontend/src/views/performance/v2/evaluatorScore/EvaluatorScore.vue:131-144`
    - 问题：工具栏完成态空白：全员完成时（canSubmit && 无待报 && !overview.incomplete）三分支均不渲染，无按钮也无文案
    - 证据：三个 v-if/v-else-if 条件互斥覆盖不完备
18. **员工绩效评分** — `frontend/src/views/performance/v2/shared/periodDiscoveryMixin.js:487-489`
    - 问题：switchHandlingPeriod 对 unknownCommand 静默 return false，周期下拉换期时用户无任何提示
    - 证据：与页面 beforePeriodChange 的 $message.warning 拦截（EvaluatorScore.vue:984-987）交互不一致
19. **员工绩效评分** — `frontend/src/views/performance/v2/evaluatorScore/EvaluatorScore.vue:1544-1548`
    - 问题：openSingleSubmit 冻结重放时无条件置 mode='single'，若冻结命令实为批量报送则 mode 字段与实际命令不符（弹窗主体因 isSubmitReplay 分支优先仍正确，无功能错误）
    - 证据：isSubmitReplay=true 时弹窗范围/文案均取自冻结 body（EvaluatorScore.vue:427,439-445,930-932）
20. **员工绩效评分** — `frontend/src/views/performance/v2/evaluatorScore/EvaluatorScore.vue:1306,1317`
    - 问题：detailErrorCode='PERF_TEMPLATE_VALIDATION_FAILED' 为前端自造诊断码，非后端 reasonCode 词汇
    - 证据：applyTargetEnvelopes 两处客户端赋值
21. **员工绩效评分** — `frontend/src/api/performanceV2/idempotencyKey.js:16-20`
    - 问题：幂等键回退分支用 Math.random 生成 UUID，非加密随机
    - 证据：crypto.randomUUID 仅安全上下文可用，HTTP 内网部署恒走回退（与 01 节同源问题）
22. **员工绩效评分** — `frontend/src/interceptor/index.js:74-76`
    - 问题：checkCurrActionAuthed 权限码做小写全等匹配，抹平大小写差异
    - 证据：permissionCode.toLowerCase() == item.toLowerCase()；新工程 usePermission 若改大小写敏感将产生行为差异
23. **我的异议处理** — `frontend/src/views/performance/v2/objectionHandle/ObjectionHandle.vue:951-1027`
    - 问题：scoped 样式硬编码色值（#909399/#606266/#fff/#ebeef5 等）
    - 证据：.page-subtitle/.period-selector/.result-panel 等直接写十六进制色值；新页必须走设计令牌，不得照搬
24. **我的异议处理** — `frontend/src/views/performance/v2/objectionHandle/ObjectionHandle.vue:374-380`
    - 问题：selectedPeriodValue 计算属性 setter 为空函数
    - 证据：v-model 写入被静默丢弃，实际选中走 @change→handlePeriodSelectChange→applyPeriodFromDiscovery（VUE:451-456）
25. **我的异议处理** — `frontend/src/views/performance/v2/objectionHandle/ObjectionHandle.vue:473-486`
    - 问题：周期切换重置列表但不清理 outcome 横幅
    - 证据：resetItemsSurface 未置 outcome=null，上一周期的处理结果提示残留到新周期视图
26. **我的异议处理** — `frontend/src/views/performance/v2/objectionHandle/ObjectionHandle.vue:759-773`
    - 问题：写接口同步抛错会使 writeSubmitting/pendingWrite 卡死且被静默吞掉
    - 证据：pendingWrite 置位后才调 handleMyObjectionItem，其同步 invalidHandleError throw 逃出 then 链被 VUE:665-667 catch 吞掉；因提交前双重预校验实际不可达，仅防御性登记
27. **我的异议处理** — `frontend/src/api/performanceV2/objectionHandleApi.js:270-278`
    - 问题：appendMyLateResolutionNote 请求体对象缩进错位
    - 证据：data 对象整体多缩进两格，纯格式瑕疵无行为影响
28. **我的异议处理** — `frontend/src/api/performanceV2/objectionHandleApi.js:124-126`
    - 问题：GET /objections 的 status 查询过滤参数页面从未使用
    - 证据：getMyHandlingItems 支持 params.status，页面只传 page/pageSize（VUE:508-510）；契约零改动保留
29. **我的异议处理** — `frontend/src/views/performance/v2/objectionHandle/ObjectionHandle.vue:436-442`
    - 问题：页面局部 formatPeriodLabel 与共享 formatHandlingPeriodLabel 口径不一
    - 证据：旧页回退「YYYY-MM (月度)」，共享实现为「YYYY年M月考核」（periodDiscovery.js:160-173）
30. **我的异议处理** — `frontend/src/views/performance/v2/objectionHandle/ObjectionHandle.vue:140`
    - 问题：处理对话框打开期间刷新按钮仍可点击
    - 证据：disabled 仅含 itemsLoading||writeSubmitting，不含 handleDialog.open；刷新替换 items 后对话框持旧 row 提交，仅靠服务端 PERF_STALE_VERSION 兜底（resultReasons.js:25-32）
31. **个人考核结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/personalResult/PersonalResult.vue:479-481,534-536,542-579,599-601,651-683,755-764`
    - 问题：15 处 computed/方法死代码（定义后无任何消费者）
    - 证据：grep 模板区(1-323行)与脚本区逐一验证 template=0：isCurrentPeriodPublished、formViewSelfData、dataLockedLabel、schemeInterval、departmentLinkedLabel、departmentCoefficientDisplay、departmentFinalGradeDisplay、departmentHasCalculationCoefficient、departmentReasonDisplay、evaluatorFormData、schemeField、departmentField、referenceField、evaluatorDetail、ignoreRouteIdentity（读 $route.query 却无调用者且命名与行为相悖）
32. **个人考核结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/personalResult/PersonalResult.vue:431,725,788,815`
    - 问题：resultErrorCode 状态赋值后从未读取；且 815 行手工取 error.data.reasonCode 与 resultReasons.reasonOf() 重复
    - 证据：grep resultErrorCode：data 定义 1 处 + reset 1 处 + loadResult 赋值 2 处，无任何读取点；resultReasons.js:105-110 已有同功能 reasonOf
33. **个人考核结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/personalResult/PersonalResult.vue:313-315`
    - 问题：模板每个考核人区对 evaluatorScoreDetail(evaluator) 独立调用 3 次，每次深克隆 document 返回新对象，:form-json 与 :form-data 拿到两份不同 clone，每次重渲染整树重算
    - 证据：PersonalResult.vue:313-315 三处调用；personalResultModel.js:878-884 → 838-843 每次 personalResultFormViewDocument 都经 prepareRuntimeDocument 克隆（evaluatorScoreModel.js:736-746）
34. **个人考核结果** — `D:/hf-project/oa/frontend/src/api/performanceV2/personalResultApi.js:131-135,230-234,242-247`
    - 问题：API 层防御校验错误码语义错位：confirm/objection 的 resultId 非法复用评分撤回码 PERF_WITHDRAW_SELECTOR_INVALID；evaluatorIds 空校验复用服务端码 PERF_EVALUATOR_NOT_IN_SNAPSHOT
    - 证据：personalResultApi.js:134、233 均 throw 'PERF_WITHDRAW_SELECTOR_INVALID'；246 行 throw 'PERF_EVALUATOR_NOT_IN_SNAPSHOT'；均属页面已先行校验的防御路径，接口契约不受影响
35. **个人考核结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/personalResult/PersonalResult.vue:1271-1355`
    - 问题：scoped 样式硬编码色值（#909399/#606266/#f5f7fa 等 7 处）
    - 证据：grep '909399|606266|f5f7fa' 计 7 处；新工程必须走 tokens.scss 设计令牌（D18 门禁）
36. **个人考核结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/personalResult/PersonalResult.vue:292-316`
    - 问题：v-form-render 为 vendored 全局组件（约 3.05MB 定制 Vue2 产物 VFormDesigner.umd.js），非局部注册
    - 证据：旧 main.js:37-38、57 Vue.use(vForm) 全局安装 lib/vform/VFormDesigner.umd.js；组件在本页无 import/注册（与 LI-119 同源问题）；新工程用 src/flow/dynamic-form 渲染层
37. **个人考核结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/personalResult/personalResultModel.js:78-83,342-344,492-495,612-629`
    - 问题：model 导出但本页未消费的函数/常量：hasObjectionsProjection、confirmationStatusIdentifier、unpublishedHasDerivedField、displayHasClientDerivedField、publishedAtDisplay、OBJECTION_MASTER_STATUS
    - 证据：PersonalResult.vue import 清单（330-373 行）不含上述名字；疑为对账/测试辅助导出
38. **部门互评** — `frontend/src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue:516-518`
    - 问题：死代码：initCardEdits(batches) 方法定义后页面内无任何调用点
    - 证据：实际初始化由 loadEvaluations→applyServerEvaluations（:452）完成，initCardEdits 全文无引用
39. **部门互评** — `frontend/src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue:320`
    - 问题：死状态：evaluationsErrorCode 声明并赋值但从不被读取
    - 证据：仅 :440/:466 写入，模板与其他方法均未消费
40. **部门互评** — `frontend/src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue:165`
    - 问题：硬编码色值：el-option 内联 style color:#8492a6，scoped style 多处十六进制色值
    - 证据：:707,713,717,726,750-751,763,772,789-790,796-799,802（旧工程无设计令牌，新实现一律走 tokens.scss）
41. **部门互评** — `frontend/src/api/performanceV2/mutualEvaluationApi.js:34-47`
    - 问题：参数面冗余：getMutualEvaluations 可选 evaluatedOrgId 页面从不传
    - 证据：页面 :442 仅传 selectedPeriod；按接口契约零改动在 API 层保留可选参数
42. **部门互评** — `frontend/src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue:670-673`
    - 问题：行为不一致：重试路径遇 stale 错误不弹 warning，与首次保存路径不一致
    - 证据：saveCard 首次保存 stale 时有 $message.warning（:588-593），retryUnknownCommand 仅置 reviewRequired+重载
43. **部门互评** — `frontend/src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue:442`
    - 问题：周期参数来源偏差：页面读/写直接取 selectedPeriod 而非 mixin 的 getPeriodParams()（pinned 权威）
    - 证据：mixin:593-603 提供 pinned 取值未被本页使用；二者由 _commitPeriodSelection 同步（mixin:461-471），当前无实际错配
44. **部门互评** — `frontend/src/views/performance/v2/mutualEvaluation/mutualEvaluationModel.js:197-210`
    - 问题：页面未消费的模型导出：saveBodyHasDerivedField/submitBodyHasDerivedField 页面未导入
    - 证据：页面 import 清单（页面:286-307）不含二者，属模型自测面，保留即可
45. **部门最终评定** — `旧 FinalRating.vue:479-484`
    - 问题：死代码：computed periodAllowsSave/periodAllowsSubmit 定义后无任何引用
    - 证据：grep 全文件（含模板与方法）仅定义处命中，无读取点
46. **部门最终评定** — `旧 FinalRating.vue:457`
    - 问题：死状态：targetsErrorCode 仅写不读
    - 证据：457 初始化、575/605/631 三处赋值后全文件无读取点
47. **部门最终评定** — `旧 finalRatingModel.js:404-417`
    - 问题：死导出：saveBodyHasDerivedField/submitBodyHasDerivedField 全仓库无引用；OFFICIAL_STATUS(20-23) 同样无引用
    - 证据：grep src/ 全仓库仅其他页面的同名本地副本（evaluatorScoreModel/mutualEvaluationModel/selfFormModel），finalRatingModel 的这份无 import 方
48. **部门最终评定** — `旧 finalRatingModel.js:315-316`
    - 问题：冗余字段：返回对象同时携带同值 stageState 与 stageStatus；deadlines/hardLockAt(323-327)/payloadSha256(217) 解析后页面未展示
    - 证据：grep FinalRating.vue 无 stageStatus/deadlines/hardLockAt/payloadSha256 命中
49. **部门最终评定** — `旧 FinalRating.vue:935-1095`
    - 问题：硬编码样式：style 块大量十六进制色值（#ebeef5/#303133/#909399/#606266/#f8f9fa/#fff 等）
    - 证据：style 块逐行可见；HandlingPeriodTypeSwitch.vue:206-212 另有 #e6a23c/#909399 —— 新工程须改走设计令牌，不属接口契约
50. **部门最终评定** — `旧 FinalRating.vue:597-607`
    - 问题：页面直用 selectedPeriod 构造请求而未走 mixin getPeriodParams()（HANDLING 下应返回 pinned authority）
    - 证据：loadTargets/openTargetDetail/saveDraft/submit 均用 self.selectedPeriod；periodDiscoveryMixin.js:593-603 的 getPeriodParams 在本页无调用（grep 无命中）
51. **部门最终评定** — `旧 finalRatingModel.js:257-268`
    - 问题：服务端兼容映射：mutualEvidenceSummary.submittedCards 回退读旧字段 items、evaluatorName 回退 evaluatorStaffName
    - 证据：245-279 逐字段回退代码；属契约兼容面，保留与否由契约文档定
52. **部门最终评定** — `旧 finalRatingApi.js:37-58`
    - 问题：getFinalTargets 的 options 多形态兼容（number 或 {orgId,page,pageSize}），本页只用无 orgId 的列表形态
    - 证据：页面唯一调用点 getAllFinalTargets(period)（FinalRating.vue:607）；orgId 显式形态为契约面需保留签名
53. **部门最终评定** — `旧 FinalRating.vue:286-314`
    - 问题：表单无长度上限：评语 textarea/等级 select 未设 maxlength，长度约束全依赖后端
    - 证据：el-input/el-select 属性无 maxlength；required 仅为 UI 星号无强制前端校验（草稿允许不完整保存，finalRatingModel.js:354-369）
54. **部门正式结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/OfficialResult.vue:441,590`
    - 问题：officialsErrorCode 赋值后从未被读取，死代码
    - 证据：data 中声明 officialsErrorCode，loadOfficials 中赋值 reasonOf(error)，但模板与方法均无引用
55. **部门正式结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/OfficialResult.vue:467-473`
    - 问题：selectedPeriodValue computed setter 为空函数，v-model 选中值不落 state
    - 证据：set: function () {}，实际更新靠 @change 手动 split('|') 解析拼接字符串，显示值全由 selectedPeriod 反推
56. **部门正式结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/OfficialResult.vue:541-550`
    - 问题：handlePeriodSelectChange 以 split('|') 解析选择值，解析失败静默丢弃切换
    - 证据：parts.length !== 2 时直接不动作；当前契约 periodKey 为 YYYY-MM/YYYY-Qn 不含 |，风险低
57. **部门正式结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/OfficialResult.vue:533`
    - 问题：formatGradeOptionLabel 以真值判断 opt.coefficient，数值 0 不显示系数后缀
    - 证据：model.js:173 已将 coefficient String() 化，'0' 为真值会显示，数字 0 不显示——边缘不一致
58. **部门正式结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/OfficialResult.vue:871-1018`
    - 问题：scoped 样式硬编码色值（#ebeef5/#303133/#909399/#606266/#f8f9fa/#fff 等）
    - 证据：旧页 `<style scoped>` 全部使用十六进制色值；新实现必须走设计令牌 tokens.scss
59. **部门正式结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/officialResultModel.js:16-19,369-381`
    - 问题：model 导出 previewBodyHasDerivedField/executeBodyHasDerivedField/OFFICIAL_STATUS 页面从未引用
    - 证据：OR.vue:418-430 仅导入其余 11 个成员；这三个疑似仅测试使用的死导出
60. **部门正式结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/officialResultModel.js:66-91`
    - 问题：parseMutualCard 规范化 batchState/submittedAt/evaluatorStaffId 但页面从不展示
    - 证据：OR.vue:212-234 互评卡仅展示 evaluatingOrgName/evaluatorName/levelCode/comment/reason——冗余规范化（防御性，无害）
61. **部门正式结果** — `D:/hf-project/oa/frontend/src/api/performanceV2/officialResultApi.js:162-173`
    - 问题：getAllOfficialResults 聚合后伪造分页信封 page:1/pageSize:allItems.length
    - 证据：合并信封的分页字段与真实分页语义不符；仅页面内部消费，无用户可见影响
62. **部门正式结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/OfficialResult.vue:576-579`
    - 问题：loadOfficials 周期竞态守卫命中成功分支时 resolve {items: self.officials}（旧列表）
    - 证据：调用方 refreshOfficialsAndOpenItem 理论上会以旧列表执行 findOfficialItem；现有流程 onPeriodChanged 已先清 openItem，实际影响低
63. **部门正式结果** — `D:/hf-project/oa/frontend/src/views/performance/v2/officialResult/OfficialResult.vue:101,114,559,595-596`
    - 问题：loadOfficers 由模板 @click 与 onPeriodChanged 直接调用且尾部 return Promise.reject 无人捕获
    - 证据：产生未处理的 promise rejection 噪声，功能不受影响
64. **部门正式结果历史** — `D:/hf-project/oa/frontend/src/views/performance/v2/departmentHistory/departmentHistoryModel.js:21-24,190-216`
    - 问题：HISTORY_CURSOR_REFRESH_CODES/isHistoryCursorRefreshError/isLegacyEmptyHistory/hasDistinguishableVersionPair 四个导出全仓库 src 无调用方，疑似死代码
    - 证据：grep 排除 Model 自身后 0 命中；DepartmentHistory.vue import 清单（266-278 行）不含这四项
65. **部门正式结果历史** — `D:/hf-project/oa/frontend/src/views/performance/v2/departmentHistory/DepartmentHistory.vue:288,417,467,491`
    - 问题：data.historyErrorCode 仅写不读，死状态
    - 证据：四处均为赋值/清空；模板、computed、方法中无任何读取点
66. **部门正式结果历史** — `D:/hf-project/oa/frontend/src/views/performance/v2/departmentHistory/DepartmentHistory.vue:465,469 + departmentHistoryApi.js:63-67,88`
    - 问题：periodTypeToPeriodMode 对非 MONTHLY/QUARTERLY 同步 throw，而 fetchHistoryPage 在 historyLoading=true 之后同步调用 api，同步异常绕过 catch 导致 loading 永久挂起（当前后端仅回 MONTHLY/QUARTERLY 时不可达，属防御缺口）
    - 证据：parsePeriodDiscovery 的 isPeriodIdentity（periodDiscovery.js:131-134）只校验字符串非空，不限制 periodType 枚举；fetchHistoryPage 465 行置 loading、469 行同步调 getDepartmentResultHistory
67. **部门正式结果历史** — `D:/hf-project/oa/frontend/src/views/performance/v2/departmentHistory/DepartmentHistory.vue:471-473`
    - 问题：过期成功响应提前 return { items: self.historyItems }，形状与正常 parse 结果不一致，依赖调用方忽略返回值
    - 证据：正常路径返回 parseHistoryEnvelope 的 {items,pageSize,nextCursor,hasNext}，过期分支仅两字段占位
68. **部门正式结果历史** — `D:/hf-project/oa/frontend/src/views/performance/v2/departmentHistory/DepartmentHistory.vue:300-306,393-402`
    - 问题：selectedPeriodValue 计算属性 set 为空函数，用户选择全靠 @change 按 '|' 手动拆分，parts.length!==2 时静默忽略（当前 periodKey 契约 YYYY-MM/YYYY-Qn 不会含 '|'，登记备查）
    - 证据：set: function () {}（305 行）；handlePeriodSelectChange 398 行 if (parts.length === 2) 才处理
69. **部门正式结果历史** — `D:/hf-project/oa/frontend/src/api/performanceV2/departmentHistoryApi.js:96-102`
    - 问题：api 支持 status/regime 过滤参数但页面无 UI 入口、从不传参，支持面与使用面不对等（属有意收窄，仅登记）
    - 证据：页面 fetchHistoryPage options 仅含 pageSize/cursor（DepartmentHistory.vue:460-463）
70. **部门互评撤回** — `D:/hf-project/oa/frontend/src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue:367,474,498`
    - 问题：死状态：candidatesErrorCode 声明、重置、赋值后模板与逻辑从不读取
    - 证据：data 定义 candidatesErrorCode:null（367），loadCandidates 重置（474）与赋值 reasonOf(error)（498），全文无任何读取点
71. **部门互评撤回** — `D:/hf-project/oa/frontend/src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue:693-694,653-657,680`
    - 问题：unknownCommand 冗余记录字段 method:'POST'/path:'/mutual/withdraw' 从未被消费
    - 证据：重试路径 confirmExecuteAction 直接用保留的 body+key 调 executeMutualWithdraw，method/path 两字段无任何读取点
72. **部门互评撤回** — `D:/hf-project/oa/frontend/src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue:447`
    - 问题：pageErrorText 以 textsByReason=null 调用，reason→文案映射能力未被使用
    - 证据：唯一调用点传 (error, null, '切换考核周期失败，请稍后重试')，映射表恒空，实际仅剩 console.warn+fallback 作用（resultReasons.js:141-153）
73. **部门互评撤回** — `D:/hf-project/oa/frontend/src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue:735-884; HandlingPeriodTypeSwitch.vue:184-213`
    - 问题：scoped style 与 switch 组件大量硬编码十六进制色值
    - 证据：#ebeef5/#303133/#909399/#606266/#f8f9fa/#fff/#e6a23c 等散布两文件 style 块，旧工程无设计令牌；新实现走 tokens.scss，不视为需保留样式
74. **部门互评撤回** — `D:/hf-project/oa/frontend/src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue:25,257-261`
    - 问题：旧 UI 库 API 依赖：el-result 旧 prop subTitle；el-drawer 受 Element UI 2.15.10 slot 限制 action row 须留在 default body
    - 证据：页面:25 subTitle；页面:257-259 英文注释明示旧库 Drawer 只消费 title+default slot；迁移 Element Plus 按 sub-title/footer slot 等价实现
75. **部门互评撤回** — `D:/hf-project/oa/frontend/src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue:468-469,476`
    - 问题：周期参数来源偏差（登记）：loadCandidates 直接取 selectedPeriod，未用 mixin 的 pinned 取值 getPeriodParams()
    - 证据：mixin:593-603 提供 getPeriodParams()，本页未调用；当前二者由 _commitPeriodSelection（periodDiscoveryMixin.js:461-471）始终同步，无实际错配
76. **部门互评撤回** — `D:/hf-project/oa/frontend/src/api/performanceV2/mutualWithdrawApi.js:229-235`
    - 问题：API 层冗余导出：default export 再导出 discoverPeriods，页面仅用具名导入
    - 证据：页面:331-343 全部具名导入，default 无消费者，按接口契约零改动原样保留
