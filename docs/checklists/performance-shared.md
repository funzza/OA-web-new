# 核对表：绩效域横切错位统一（T-0043，信封/reason 口径公共层卡）

> 本专节由 T-0043 执行会话填写（worktree `D:\hf-project\oa-worktrees\oa-web-T-0043`，分支
> `feat/T-0043-envelope-reason-unify`）。任务卡 `docs/tasks/T-0043.md` 为范围/约束/验收唯一权威。
> 旧前端证据基准 `76d3468578c79a71bf2c14c58f364049fc76109a`（本卡为新仓横切修复，无旧页面迁移对照）。
> 新仓前置基准 `5354a85af0da28516f03147498f190d47747eb16`（T-0042 合入后）。

## 一、缺陷证据与修复口径逐项核对

| # | 缺陷（任务卡 §3） | 证据（文件:行，只读核实） | 修复口径 | 状态 |
|---|---|---|---|---|
| 1 | 失败形态错位：rejection 为 `BusinessError`（原始 Result 挂 `.raw`），谓词读 `.data` | `src/core/http/types.ts:35-45`（BusinessError.raw）、`instance.ts:152/160/166/172` reject；`performance-shared/resultReasons.ts:105-110`（reasonOf 读 `record.data.reasonCode`） | 共享层新增 `resultEnvelope.ts` 单一来源；`reasonOf`/`validationDetailsOf` 经 `failedResultRecordOf` 双形态读取（自身 `.data` 或 `.raw.data`）；`isUnknownResultError` 经 `carriesResultBody` 按 `.raw` 形状判别 | ☑ |
| 2 | 运行期分流退化：`handleLifecycleError` 直喂谓词 | `useSchemeLifecycle.ts:186-215`（:187/193/198/204/211 直喂）；直注路径 `DepartmentSchemesView.vue:320-324`；另有 `usePreflight.ts:288/342`、`useEmployeeConfigSave.ts:93/98`、`DepartmentSchemeEditorDialog.vue:395` | 谓词双形态兼容后直喂即正确分流，**上述文件逻辑零改动**；新增 `use-scheme-lifecycle.spec.ts` 以真实 BusinessError 锁定七类分支与 `onRefreshNeeded` 联动 | ☑ |
| 3 | 成功形态错位：api 剥壳返 `Result.data`，解析器按信封取 `.data` | `instance.ts:229`；`periodDiscovery.ts:252-257`；各 api 形态不一：`scheme.ts:54-72` 完整信封、`performance-v2-eval/periodDiscovery.ts:35-44` `{code,data}`、`performance-v1/v2-settings.ts:178-192` 裸载荷 | `parsePeriodDiscovery` 新增 `discoveryPayloadOf` 形状判别（顶层 items 为数组 → 剥壳载荷；否则 `.data` 为对象 → 信封）；各 entryClass 严格校验语义逐条不变 | ☑ |
| 3b | **useDepartments 双包装（T-0038 遗留真实运行期缺陷，开工即时对齐新发现）** | `useDepartments.ts:185-188` 对已返完整信封的 `discoverPeriods` 再 `asEnvelope` → `{data:{code,message,data:{items}}}` → 解析抛「周期发现响应无效」；单测 mock 裸载荷故假绿（`t0038-g3-departments-page.spec.ts:109-112`） | 去掉二次包装，discover 直传 api 结果；共享解析器双形态兼容保证既有 mock（裸载荷）与真实契约（信封）均解析；新增信封形态回归用例 | ☑ |
| 4 | 四适配器并存 + `preservedResultOf` 重复定义两处 | `useDepartmentEditor.ts:112`（preservedResultOf）、`:124`（asEnvelope）、`models/publication-group-errors.ts:40`（preservedResultOf 重复）、`usePersonalSchemes.ts:174`（unwrapResultError）、`models/template-write-error.ts:57`（normalizeTemplateWriteError，T-0041 合入 `41b93bc`） | 收敛为 `performance-shared/resultEnvelope.ts` 单一来源（`preservedResultOf`/`asEnvelope`/`normalizeWriteError`/`failedResultRecordOf`/`carriesResultBody`）；删除两个模块内适配器文件；17 个消费文件改引共享实现（清单见第二节） | ☑ |
| 5 | LI-142 #8 信封分页宽松兜底与 api 侧严格口径不一致 | 旧 `departmentReplaceModel.js:146-152`；新仓 `departmentReplaceEnvelope.ts:156-163` vs `api/performance-v2-hr/department-replace.ts:274-287`（assertDepartmentTargetsPage） | `parseDepartmentTargetsEnvelope` 末尾改严格 fail-closed（total 非负整数 / page 正整数 / pageSize 正整数 / hasNext 布尔 / hasNext 且空抛错）；**分页契约字段名/路径/返回结构零改动**；page 与 requestedPage 相等性校验留 api 层 | ☑ |
| 6 | LI-155 #19 `unwrapResultError` 以 `code>=400` 误判传输失败 | `usePersonalSchemes.ts:188`；后端 `BaseExceptionHandler.java:94/104/119/134/147/157/167/177/187`（HTTP 200 + 顶层 code 400/404/405/500 业务失败） | 公共后继 `normalizeWriteError` 按 `.raw` 形状判别：携带 Result 本体（无论 code 数值）→ 业务失败透传谓词；仅无 Result 本体的原始错误 → 「业务结果未知」（transportUnknown 依赖）；Owner 2026-11-12 裁定授权，单测锁定两形态 | ☑ |
| 7 | 首轮 inUse 单测覆盖失真（未验证项 5） | `use-template-lifecycle.spec.ts:355-362` 首轮用例以 disable+DRAFT 触发，写命令在域门被拦（failWrite 未触发），走域门分支假绿；第二轮 :442-444（enable+DRAFT 根放行）已真实覆盖 | 首轮改用 enable+DRAFT 根放行（写命令真实发出并收到 inUse rejection），断言 writes=1 + error + 关弹窗 + **onRefreshNeeded 联动**（与 stale/frozen 区分）；第二轮有效用例保留 | ☑ |

## 二、适配器收敛清单（四适配器 → 共享单一来源）

**共享层新增**：`src/modules/performance-shared/resultEnvelope.ts`（经 `index.ts` 聚合导出）。

**删除**（整文件仅为适配器定义+文档）：
- `src/modules/performance-v2-settings/models/publication-group-errors.ts`
- `src/modules/performance-v2-settings/models/template-write-error.ts`

**改引共享实现的消费文件**（17 个 src + 对应 tests，开工即时对齐核实全量）：

| 适配器 | 原定义 | 改引共享实现的消费文件 |
|---|---|---|
| `preservedResultOf` | `useDepartmentEditor.ts:112`、`models/publication-group-errors.ts:40`（重复定义已消除） | `useDepartmentEditor.ts`、`useDepartmentRelations.ts`、`useDepartmentDataLoader.ts`、`useRecoveryFlow.ts`、`useRecoveryCommands.ts`、`useGroupEditorSubmit.ts`、`useGroupList.ts`、`useCandidateStream.ts`（8） |
| `asEnvelope` | `useDepartmentEditor.ts:124` | `useDepartmentRelations.ts`、`useDepartmentDataLoader.ts`（`useDepartments.ts` 的周期发现双包装已移除，不再需要）（2+1） |
| `unwrapResultError` → `normalizeWriteError` | `usePersonalSchemes.ts:174` | `usePersonalSchemes.ts`、`usePersonalSchemeEditor.ts`、`components/schemes/PersonalSchemeMemberPanel.vue`、`components/schemes/PersonalSchemeTransferDialog.vue`（4） |
| `normalizeTemplateWriteError` → `normalizeWriteError` | `models/template-write-error.ts:57` | `useTemplateLifecycle.ts`、`useTemplateDesignerSubmit.ts`、`useTemplatePresets.ts`（3） |

**未纳入本卡范围（如实登记）**：`performance-v2-eval` 7 处模块内 `preservedResultOf` 副本
（`selfFormModel.ts:342`、`objectionHandleModel.ts:144`、`mutualWithdrawGuards.ts:30`、
`mutualEvaluationModel.ts:471`、`officialResultCommand.ts:260`、`finalRatingErrors.ts:20`、
`useDepartmentHistory.ts:65`）——按任务卡「v2-eval 仅验证回归不改其页面」，留待后续卡评估；
`performance-v1/composables/useGeneralSettings.ts:108-111` 本地 `{data}` 包装（行为等价，
解析器双形态兼容后亦可直传，留待后续卡清理）。

## 三、可观察行为差异（运行期，须 Owner 验收时复核）

| # | 差异 | 方向 | 依据 |
|---|---|---|---|
| 1 | 直注路径（部门方案生命周期页/完整性检查/员工配置保存/编辑器）stale/frozen/inUse/幂等不符/missingResource 从「全部退化为通用 error、弹窗不关不刷新」恢复为差异化引导与 `onRefreshNeeded` 联动恢复 | 新仓缺陷修复（T-0038 横切错位） | 任务卡 §5.2、D17 |
| 2 | 部门考核设置页周期发现：修复前运行期必抛「周期发现响应无效，请稍后重试」（双信封），修复后正常发现（真实运行期缺陷修复，此前被单测 mock 掩盖） | 新仓缺陷修复 | 本节 #3b |
| 3 | LI-155 #19：HTTP 200 + 顶层 code≥400 的业务失败（如参数校验失败族）从「误判业务结果未知 → 误入 transportUnknown / 写命令误冻结、用户须取消重来」改为「按业务失败透传谓词、正常 reason 分流」；真实传输失败仍判未知 | Owner 2026-11-12 裁定授权（LI-155 卡级裁定），单测锁定两形态 | 任务卡 §5.2 |
| 4 | `preservedResultOf` 收敛口径（`.raw` 形状判别，取 publication-group-errors/T-0041 已验证版）后，部门编辑器系路径遇纯传输失败时 `messageOf` 取 core 中文文案（如「网络请求异常！」）而非 axios 原始 message；分类语义（未知→冻结同键重放）不变 | 微差（同族已有口径统一） | T-0041 核对表 ⑧ #18 论证 |
| 5 | LI-142 #8：候选信封分页字段缺失/畸形从「宽松兜底（total=items.length、page=1、pageSize=20、hasNext=false）」改为「fail-closed 抛 PERF_INTERNAL_ERROR」；实际页面走 getAll 跨页聚合路径（api 侧合成信封恒含全字段），合法响应行为不变 | Owner 2026-11-12 裁定（信封口径统一） | LI-142 #8 |
| 6 | `normalizeWriteError` 判别改看 `.raw` 形状后，`BusinessError` 且 `.raw` 为「无数值 data 的 Result 形状对象」（如 `{code:500}`）时：旧 `unwrapResultError` 还原为普通 Error（判未知），新实现透传 `.raw`（判已知业务失败）。此为「code 量级不参与判别」的必然结果，方向为少误冻结（与 #19 同一授权族） | Owner 2026-11-12 裁定授权族 | 任务卡 §5.2 / LI-155 #19 |
| 7 | LI-142 #8 的 pageSize 收紧边界：本卡初版按正整数校验，经执行核查发现 api 层 getAll 对**空候选周期**合成 `pageSize=allItems.length=0`（旧前端 `departmentReplaceApi.js:216-222` 同行为），会被误拒；已回调为与 api 侧 assert 同口径的**非负整数**，空态放行（单测锁定） | 边界修正（保持与 api 侧 assert 严格口径一致） | 本节 #5 + api `department-replace.ts:274-287` |

## 四、单测锁定清单

| 单测 | 锁定内容 |
|---|---|
| `tests/unit/modules/performance-shared/result-envelope.spec.ts`（新增，16 例） | `preservedResultOf`/`normalizeWriteError`/`asEnvelope`/`failedResultRecordOf`/`carriesResultBody` 全路径；#19 两形态（HTTP 200+code≥400 业务失败不误判未知 / 传输失败仍未知）；谓词双形态（reasonOf/validationDetailsOf/五类 reason 谓词/isUnknownResultError） |
| `tests/unit/modules/performance-shared/period-discovery-envelope.spec.ts`（新增，7 例） | 剥壳载荷/完整信封/最小信封三形态解析；HANDLING fail-closed 降级与非 HANDLING 抛错语义不变；无效周期/非数组 items 抛错文案不变 |
| `tests/unit/modules/performance-v2-settings/use-scheme-lifecycle.spec.ts`（新增，8 例） | BusinessError 直喂（无适配器）下 stale/frozen/inUse/幂等不符/missingResource/传输未知/其余已知七类分流与 onRefreshNeeded 联动；code 500 业务失败按业务分流 |
| `use-template-lifecycle.spec.ts:355-372`（修正） | inUse 首轮用例真实覆盖（写命令真实发出 + onRefreshNeeded 联动）；第二轮 :442-444 有效用例保留 |
| `g1-personal-schemes.spec.ts:164-186`（改造） | `normalizeWriteError` 四路径 + 新增 HTTP 200+code≥400 业务失败用例（#19） |
| `t0038-g3-departments-page.spec.ts`（新增 1 例） | 发现注入收到完整信封时正常解析（双包装修复回归） |
| `department-replace-model.spec.ts`（改造） | 分页字段缺省/畸形逐条 fail-closed；合法信封全字段原值解析 |
| `use-candidate-stream.spec.ts`、`template-write-error.spec.ts`（迁移/改引） | `preservedResultOf`/`normalizeWriteError` 改引共享层，断言原样保留 |

## 五、回归结果（worktree 内实跑，退出码全 0）

| 命令 | 退出码 | 关键输出 |
|---|---|---|
| `pnpm install` | 0 | Done in 10.6s（仅内置构建脚本忽略告警，无错误） |
| `pnpm verify`（typecheck `vue-tsc -b --force` + eslint + prettier --check + check:colors + 全量 vitest + build） | 0 | `✓ built in 55.04s`；eslint 0 error / 19 warning（全部为既有 `vue/one-component-per-file` 容忍模式，T-0037/T-0041 名下 spec 同类，未加 disable 绕过）；prettier 全量通过；check:colors 通过 |
| `pnpm vitest run tests/unit/modules/performance-shared` | 0 | 6 spec / 111 例全绿（含新增 `result-envelope.spec.ts` 16 例、`period-discovery-envelope.spec.ts` 7 例） |
| `pnpm vitest run tests/unit/modules/performance-v2-settings` | 0 | 37 spec 全绿（含新增 `use-scheme-lifecycle.spec.ts` 8 例、inUse 修正用例、g1 #19 新增用例、迁移后的 `template-write-error.spec.ts` 10 例） |
| `pnpm vitest run tests/unit/modules/performance-v2-hr` | 0 | 全绿（含 #8 严格分页新增用例与空候选周期放行用例） |
| `pnpm vitest run tests/unit/modules/performance-v2-eval` | 0 | 共享层回归全绿（v2-eval 源码零改动） |
| 四组合计（单次实跑） | 0 | 94 spec / 1595 例全绿 |

**D18 门禁专项**：`src/**` 新增/修改文件逐一 ≤400 有效行（`resultEnvelope.ts` 118 行；删除两个适配器文件后原超标风险文件只减不增；`eslint.config.mjs:47-60` 的 max-lines 门禁作用域为 `src/**`，tests 不在其列，与 T-0041 交付口径一致）；零直调 axios；无色值；Prettier 全量通过；无 `eslint-disable` 新增。

## 六、新发现疑似问题（上报，不擅改）

| # | 问题 | 证据 | 处置建议 |
|---|---|---|---|
| 1 | v2-hr api 层 `normalizeRejection` 以 `code < 100` 判别「HTTP 状态码 vs 业务码」，与 LI-155 #19 同族：HTTP 200 + 顶层 code≥400 的业务失败在 v2-hr 仍会被还原为普通 Error → 误判「业务结果未知」→ 误冻结 | `src/api/performance-v2-hr/department-replace.ts:150-164`（:154 `error.code < 100`） | 本卡范围仅 LI-142 #8（v2-hr 仅信封分页），只登记；建议后续卡按共享层 `.raw` 形状口径统一（届时可改引 `normalizeWriteError`） |
| 2 | v2-eval 7 处模块内 `preservedResultOf` 副本未收敛（其中 `mutualEvaluationModel.ts:471` 等为「无条件解 raw」口径，与共享层形状判别口径存在语义差） | 见第二节清单 | 留待后续卡评估收敛（本卡任务卡明确 v2-eval 仅回归不改） |
| 3 | `performance-v1/useGeneralSettings.ts:108-111` 本地 `{data}` 包装在解析器双形态兼容后属可删冗余 | 同上 | 留待后续卡清理（本卡不触碰 v1 页面行为） |

## 七、未验证项（D19 运行时边界，如实上报）

1. 真实后端运行时未验证：后端未由本会话启动，全部单测 mock/fixture；「接口契约零改动」仅静态比对 + 单测断言，未经真实 HTTP 往返。需 Owner 起本机联调后端后人工走查。
2. 第三节可观察行为差异（尤其 #3 转移弹窗 transportUnknown 两形态、#1 差异化引导恢复）需运行期复核。
