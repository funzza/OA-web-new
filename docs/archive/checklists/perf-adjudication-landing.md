# T-0044 核对表：绩效域裁定落地收尾（LI-123/134/135/142/146）

> **任务卡**：`docs/tasks/T-0044.md`（阶段 3 · D24 第三层「统计报表与绩效管理」裁定落地收尾卡）
> **任务分支**：`feat/T-0044-perf-adjudication-landing`
> **任务 Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0044`
> **新仓 main 基准 commit**：`0836ec30c84d7b341f5bf4d913068e2a884eae5c`（开工时最新 main）
> **旧前端基准 commit（只读参照）**：`76d3468578c79a71bf2c14c58f364049fc76109a`
> **卡内编排**：主 Agent（Worker 统筹）+ 3 个分片 Subagent 并行（A: stat；B: v2-settings；C: v2-hr + v2-eval），文件集合严格隔离，分片间零交叉改动
> **并行隔离声明**：本卡核对表固定写入本独立文件，不修改任何既有核对表文件；经任务卡 §1 核实，本卡涉及 `src/`、`tests/` 文件集合与并行卡 T-0045 100% 零交集

---

## 一、LI-123 — stat someYear 默认年统一改当前年（`src/modules/stat/`，Subagent A）✅

- **Owner 裁定（2026-11-12）**：统一改为当前年（不再硬编码 2018/2022），待跟进卡落地；后续实测有差异再改（`docs/legacy-issues.md` LI-123，状态：已裁定）。
- **开工全仓复核**：任务卡记载 13 处落点（缺省 1 + 显式 2018 十一处 + 2022 常量两处）**行号全部属实、无漂移**；`someYearList`（`useStatDateRange.ts:25-29` 当前年起推 20 年）确认无需改。另同步更新了注释性描述（useStatDateRange/useConstructorLicenceCost/usePerformanceOfContract/useSealUseStat/useLicenceBackStat 头部及 4 个 g2 视图行内注释）；测试侧 `g4-process-cost-pure.spec.ts` 等处经核实为 `buildXxxParam` 的 someYear **透传样本输入值**（非默认年断言），按"无多改"原则未动。

| # | 项目 | 结果 |
|---|---|---|
| 1 | `useStatDateRange.ts` 缺省 2018 → 当前年 | ✅ `:140` `options.defaultSomeYear ?? new Date().getFullYear()`（调用时求值，假计时器可锁定；附 LI-123 中文注释） |
| 2 | 11 处显式 2018 收敛 | ✅ 11 页删除 `defaultSomeYear: 2018` 显式传入改走缺省（useBidPayStatView/useBidResultStatView/useBidStatView/useDepositPayBackStatView/StatAttenAllegeView/useLicenceBackStat/StatOvertimeView/StatOutView/useSealUseStat/StatHolidayView/StatTripView） |
| 3 | 两页 2022 常量收敛 | ✅ 删除 `CONSTRUCTOR_COST_DEFAULT_SOME_YEAR`（useConstructorLicenceCost.ts）与 `PERFORMANCE_DEFAULT_SOME_YEAR`（usePerformanceOfContract.ts）常量及传入（全仓 grep 确认仅测试引用） |
| 4 | 既有单测断言更新 + 新增当前年锁定断言 | ✅ `useStatDateRange.spec.ts`：5 个用例的 2018/2022 字样更新为"传入默认年"参数机制表述；新增 3 个锁定用例（`vi.useFakeTimers`+`setSystemTime` 锁 2030-06-15：① 切 365 缺省即当前年 2030；② 跨年次日锁 2031 亦跟随，证明非写死年；③ 显式传入按传入值生效）；`g4-process-cost-pure.spec.ts` 删两常量 import 与 `.toBe(2022)` 断言（留 LI-123 注释指向锁定用例）。主 Agent 收口补 `beforeEach`/`afterEach` vitest import（分片在途遗漏），`vue-tsc --noEmit` 全绿 |
| 5 | `pnpm vitest run tests/unit/modules/stat` | ✅ 退出码 0；Test Files 13 passed / Tests **212 passed** |

**行为差异（D17/D17.1）**：唯一可观察差异——所有 stat 页 `dateMod==365` 时 `someYear` 默认年由硬编码 2018（11 页）/2022（2 页）统一为当前年（LI-123 裁定授权）。**契约零改动**：`someYear` 上送字段名、接口路径、参数键集/键序不变；`defaultSomeYear` 选项机制保留；默认年恒在 `someYearList`（当前年起 20 年）范围内。

## 二、LI-134 — v2-settings 删死代码（`src/modules/performance-v2-settings/`，Subagent B）✅

- **Owner 裁定（2026-11-12）**：删除死代码（D17），待跟进卡落地（`docs/legacy-issues.md` LI-134，状态：已裁定）。
- **核实方法**：ripgrep `validateDepartmentImpact|validateEmployeeConfig` 全仓（`src/` 生产 + 根目录含 tests/docs/e2e）。

| # | 项目 | 结果 |
|---|---|---|
| 1 | 两函数全仓零生产调用核实 | ✅ `src/` 仅定义文件自身命中（`:170` 定义、`:208` 定义、`:222` 内部互引——内部引用不算外部消费）；全仓其余命中仅专属单测（import + 两个 describe 共 8 个 it）与 docs 纯文字记载 |
| 2 | 删除两函数 + 移除专属 describe 单测块 | ✅ 删两函数含 JSDoc（-71 行）+ 文件头契约 bullet「季度员工不得关联月度部门绩效」（唯一实现即被删死函数，保留成误导文档）+ 单测 import 两行 + 两个 describe 块（-108 行）；文件 340→269 行 |
| 3 | 同文件其余 exports 生产调用核实 | ✅ 逐一 grep 均 live 保留：`validateEvaluators`（EmployeeConfigEditorView.vue:153/282/359）、`buildConfigPayload`（:390）、`departmentImpactDiffers`（useEmployeeConfigDetail.ts:37/231）、`buildBatchPayload`（useEmployeeConfigs.ts:61/424）、类型 `BatchOperation`/`ConfigError`/`EvaluatorInput`/`EmployeeConfigDraft`/`ValidationResult`/`DepartmentImpactInput`/`PeriodRef`/`EmployeeConfigFormState`/`EmployeeConfigPayload`/`EmployeeConfigBatchPayload` 均有生产消费或是 live 签名面 |
| 4 | `readOnlyVersion` 核实处置 | ✅ **行为保持简化**：核实恒 null（usePersonalSchemes.ts:202/351、DepartmentSchemesView.vue:275/383 仅 null，全仓无任何非 null 来源）→ 移除两抽屉 prop 声明 + `v-if="!readOnlyVersion"` 简化为恒显（与旧 `!null` 逐像素等效）+ 两侧恒 null ref/赋值/解构/`:read-only-version` 传参整体移除；`department-scheme-detail-drawer.spec.ts` 新增「版本选择器恒显」断言锁定；PersonalSchemeDetailDrawer 无既有单测，以同构改动 + 全仓 grep + vue-tsc/ESLint/Prettier 零问题 + v2-settings 全量套件绿佐证 |
| 5 | `pnpm vitest run tests/unit/modules/performance-v2-settings` | ✅ 退出码 0；Test Files 35 passed / Tests **600 passed**（基线 606：-8 死代码 it，+1 抽屉恒显，+1 迟到守卫） |

**行为差异**：无（两函数生产零调用；`readOnlyVersion` 恒 null 下版本选择器恒显与旧等效；删除均为纯死代码剔除）。

## 三、LI-135 — v2-settings 员工列表补迟到响应守卫（Subagent B）✅

- **Owner 裁定（2026-11-12）**：补齐迟到响应守卫（与 LI-132② 同型），待跟进卡落地（`docs/legacy-issues.md` LI-135，状态：已裁定）。

| # | 项目 | 结果 |
|---|---|---|
| 1 | 守卫实现方案 | ✅ **请求序号自增 + 周期快照双校验**：`listRequestSeq` 自增；`loadList` 入口取 `currentSelectedPeriod()` 快照；`acceptListResponse(seq, requestPeriod)` 判「序号最新 且 快照周期仍等于当前选中周期」；`.then`/`.catch` 双分支入口拒收过期响应（迟到失败静默丢弃），`listLoading` 归属最新请求不提前复位——与 `usePersonalSchemes.ts:271` `acceptSchemeListResponse`、`useDepartmentSchemes.ts:160` `acceptListResponse` 逐行同构 |
| 2 | 防串扰单测 | ✅ `use-employee-configs.spec.ts` 新增 it：双可写月度周期封套（A=2026-08 初始自动选中、B=2026-09）→ A 的加载挂起（可控 Promise）→ 切 B（B 先返回）→ 断言列表只反映 B → 放行 A 慢响应 → 断言仍只反映 B、不混入 A 行；全 `vi.fn` mock/fixture，零后端依赖（D19） |

**行为差异**：请求行为零改动（参数构造、`staffName` 附加、错误分流原样），仅丢弃过期响应——即任务卡授权的缺陷修复本身。

## 四、LI-142 — v2-hr 死代码/冗余清理（Subagent C）✅

- **Owner 裁定（2026-11-12）**：按 D17 清理 + 信封统一（`docs/legacy-issues.md` LI-142，状态：已裁定；#8 归 T-0043 已合入关闭，#7 架构差异知悉不动）。

| 核对表 §九 | 现象 | 新仓核实结论（文件:行 证据） | 处置 | 行为差异 |
|---|---|---|---|---|
| #9 | Progress 催办确认文案重复两次 | useReminderDispatch.ts:112-113 两句重复属实（旧 Progress.vue:825-828 同源，只读核对确认） | **清理**：去重为一句（确认弹窗 4 句→3 句） | **有（D17.1 注明）**：「实际待办对象与业务日期由系统按当前考核进度确定」并入范围括号仅出现一次；筛选不限定范围、待办由系统确定、不重复发送三条信息无一丢失 |
| #10 | Summary `listErrorCode` 死状态 | useSummaryList.ts 声明:42/初值:56/重置:66,90/写入:109-110；全仓（src+tests）零读取（SummaryView.vue 只读 listError/listDenied/listPeriodInvalid） | **清理**：删接口字段/初值/两处重置/catch 写入共 6 处 + 不再使用的 reasonOf import | 无（错误分类三态不变） |
| #11 | Summary 二次 `omitUnboundRuntimeInputs` | 新仓已收敛：summaryFormViewModel.ts:233-238 仅一次 prepareRuntimeDocument；evaluatorScoreSubset.ts:127 唯一一次 omit；全模块无第二次 omit（:230-231 注释已佐证） | 无需再动（保留注释佐证） | 无 |
| #12 | `summaryApi.maxContentLength:52428800` | 全仓 grep 仅命中 docs；`src/api/performance-v2-hr/summary.ts` 无该配置、无误导注释（T-0040 核对表 performance-v2-hr.md:140 已注明未保留） | 无需清理（docs 登记保留不动） | 无 |
| #16 | 旧 `GET /progress` 死解析面 | 旧解析面符号（parseProgressListEnvelope/isAbsentProgressRow/isSummaryTodoRow/progressStatusFilterOptions/progressRowDisplay/listProgress）全仓零命中；api/progress.ts:16-17 注释明示未迁移；新 progressParse.ts 只解析活端点 | 无需清理 | 无 |
| #19 | weight 校验双层嵌套冗余 | employeeReplaceModel.ts:159-162 已单层化（T-0040），`!= null` 覆盖 null/undefined 与旧外层等价 | 无需再动 | 无 |
| #20 | `unknownCommand` 的 `method/path` 死字段 | UnknownReplaceCommand（useEmployeeReplaceCommand.ts:40-49）仍带 method:'POST'/path:string；写入点 :294-295；全仓 `.method`/`.path` 读取零命中；employee-replace-retry.spec.ts:118-125 逐字段断言不含两字段 | **清理**：接口删两字段 + 冻结构造点删两行 | 无（重试走 executeEmployeeReplace(staffId,body,key) 重组请求，请求形状由 api 层单一来源承载） |
| #21 | DepartmentReplace disabled 中 `action!=='execute'` 死条件 | useDepartmentReplace.ts:339-341 条件恒假（DeptUnknownCommand.action 字面量 'execute'，唯一构造点 :384-393 恒写）；组件侧 T-0040 已重构无死条件 | **清理**：删不可达守卫，冻结分支收敛为 `if (unknownCommand.value)` | 无（不可达分支，行为零变化） |
| #7 | 七 api `discoverXxxPeriods` | 新仓统一经各 api discover 函数消费（progress.ts:219 等活代码） | 知悉不动 | 无 |
| #8 | 信封分页兜底口径 | T-0043 合入 `057f523` 关闭（LI-142 #8 与 LI-155 #19 落地） | 本卡不做 | 无 |

**回归**：`pnpm vitest run tests/unit/modules/performance-v2-hr` 退出码 0；22 files / **283 passed**（与改动前基线 283 一致，零回归）。

## 五、LI-146 — v2-eval 死导出清理（Subagent C）✅

- **Owner 裁定（2026-11-12）**：仍死导出按 D17 清理、HasDerivedField 自测面保留，归 T-0044 逐符号核实（扩卡已确认；`docs/legacy-issues.md` LI-146，状态：已裁定）。

| 符号 | 开工复核结论 | 处置 |
|---|---|---|
| `OFFICIAL_STATUS`（officialResultModel.ts:18-21） | 全仓（src 全部 + tests 全部，排除 docs）仅 3 处命中：定义处、finalRatingModel.ts:12 登记注释（指 finalRatingModel 自身旧副本不迁移，非消费）、docs；四个 import officialResultModel 的消费方（officialResultCommand.ts:16-24、useOfficialResultPage.ts:24-32、useOfficialResultCorrection.ts:24-30、OfficialListTable.vue:8）导入清单均不含；无 barrel 再导出；tests 零命中 | ✅ **按 D17 删除**（随删无测试断言需移除）；删除处留 LI-146 中文登记注释；status 行数据仍由 parseOfficialResultsEnvelope 原样透传（OfficialItemRow.status），契约零改动、行为零变化 |
| `HISTORY_CURSOR_REFRESH_CODES` / `isHistoryCursorRefreshError` / `isLegacyEmptyHistory` / `hasDistinguishableVersionPair` | T-0039 已剔除，新仓不存在，仅存 departmentHistoryModel.ts:13-15 登记注释 | 已剔除，无需再动（注释为 D17 佐证，保留） |
| `isSelfContentComplete`（selfFormModel） | T-0039 已剔除，仅存 selfFormModel.ts:5-6 登记注释 | 已剔除，无需再动（注释保留） |
| `saveBodyHasDerivedField` / `submitBodyHasDerivedField`（mutualEvaluationModel.ts:254/262） | 生产零调用，单测 mutualEvaluationModel.spec.ts:31-32/224-228 消费 | 自测面保留（Owner 裁定），不删 |
| `previewBodyHasDerivedField` / `executeBodyHasDerivedField`（officialResultCommand.ts:170/187） | 生产零调用，单测 official-result-model.spec.ts:25/31/544-548 消费 | 自测面保留（Owner 裁定），不删 |

**回归**：`pnpm vitest run tests/unit/modules/performance-v2-eval` 退出码 0；30 files / **600 passed**（与基线一致，零回归）。

## 六、改动文件清单（31 个，全部在任务卡授权范围内）

- **stat 分片（16）**：`src/modules/stat/**` 14 个（useStatDateRange.ts + 11 个显式 2018 页 + useConstructorLicenceCost.ts + usePerformanceOfContract.ts）+ `tests/unit/modules/stat/**` 2 个（useStatDateRange.spec.ts、g4-process-cost-pure.spec.ts）
- **v2-settings 分片（10）**：`src/modules/performance-v2-settings/**` 7 个（employee-config-validation.ts、useEmployeeConfigs.ts、usePersonalSchemes.ts、DepartmentSchemeDetailDrawer.vue、PersonalSchemeDetailDrawer.vue、DepartmentSchemesView.vue、PersonalSchemesView.vue）+ `tests/unit/modules/performance-v2-settings/**` 3 个（models-employee-scheme.spec.ts、department-scheme-detail-drawer.spec.ts、use-employee-configs.spec.ts）
- **v2-hr + v2-eval 分片（5）**：`src/modules/performance-v2-hr/**` 4 个（useReminderDispatch.ts、useSummaryList.ts、useEmployeeReplaceCommand.ts、useDepartmentReplace.ts）+ `src/modules/performance-v2-eval/composables/officialResultModel.ts` 1 个
- 未触碰：`src/api/**`（Subagent C 核实 api 层无需改动）、`performance-shared`、公共层、其他业务模块、任何既有核对表与 docs 既有文件

## 七、回归验证汇总（主 Agent 实跑）

| 命令 | 退出码 | 结果 |
|---|---|---|
| `pnpm verify`（typecheck + lint + format:check + check:colors + test:unit + build） | **0** | 全量单测 **222 files / 4222 tests 全过**（105.14s）；build 成功（37.56s）；jsdom `HTMLCanvasElement.getContext` 为 ECharts 既有噪音非失败 |
| `pnpm vitest run tests/unit/modules/stat` | 0（分片实跑 + 主 Agent 收口复跑） | 13 files / 212 passed |
| `pnpm vitest run tests/unit/modules/performance-v2-settings` | 0（分片实跑 + 主 Agent 收口复跑） | 35 files / 600 passed |
| `pnpm vitest run tests/unit/modules/performance-v2-hr` | 0（分片实跑 + 主 Agent 收口复跑） | 22 files / 283 passed |
| `pnpm vitest run tests/unit/modules/performance-v2-eval` | 0（分片实跑 + 主 Agent 收口复跑） | 30 files / 600 passed |

## 八、新发现疑似旧系统问题上报（候选，本卡按范围纪律未动）

1. **同型死条件（与 LI-142 #21 同类）**：`useDepartmentReplace.ts:407` `retryUnknownCommand`、`useEmployeeReplaceCommand.ts:248/319`、`usePublicationCommands.ts:182/276`、`useWithdrawExecute.ts:76/146` 的 `unknownCommand.action !== 'execute'` 早退分支，以及 `EmployeeReplaceExecuteDialog.vue:67` disabled 表达式——均为「action 字面量恒 'execute'」不可达分支，行为无影响；不在 LI-142 表列落点内，未动。
2. **method/path 死字段（与 LI-142 #20 同类，且有测试断言）**：`DeptUnknownCommand`（useDepartmentReplace.ts:54-55，department-replace-page.spec.ts:115-116 断言）、`PublicationUnknownCommand`（publicationState.ts:23-24，publication-page.spec.ts:286 断言）、`UnknownWithdrawCommand`（useWithdrawExecute.ts:124-125，score-withdraw-state.spec.ts:164-171 toEqual 断言）——删除需同步改测试，超出本卡授权，未动。
3. **`EmployeeConfigDraft._orgDetail` 字段 + `OrgDetailRef` 类型残留**（LI-134 删除 `validateEmployeeConfig` 后）：`_orgDetail` 全仓无读写点（仅 employee-config-validation.ts:53 字段声明）；任务卡仅授权删除两函数、未授权改 `EmployeeConfigDraft` 接口形状，原样保留，未动。
4. 以上三类如主控/Owner 认为应纳入 D17 清理，请另裁范围（涉及测试改动的需明确授权）。

## 九、待主 Agent / Owner 裁定事项

1. 第八节三类同型冗余是否扩大清理（#1/#2 涉及测试断言同步修改，#3 涉及接口形状），需明确授权后另卡或扩卡处理。
2. `models-employee-scheme.spec.ts` 删除专属 describe 后仍 1070 行（纯注释/空行占比高，ESLint `max-lines` 不覆盖 tests 故合规）——如认为应拆分需另行安排，本卡未擅拆。
