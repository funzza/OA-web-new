# 阶段 3 真机消缺批一核对表：统计报表空串图表归一、异常降级、绩效终评捕获与统计菜单穿透（T-0057）

> 任务卡：`docs/tasks/T-0057.md`（DEFECT-01 / DEFECT-06 / DEFECT-03 + D25.2 菜单补授）
> 旧前端只读基准：`D:\hf-project\oa\frontend` HEAD `76d3468578c79a71bf2c14c58f364049fc76109a`（与任务卡一致）
> 分支 / worktree：`feat/T-0057-stat-perf-defects` / `D:\hf-project\oa-worktrees\oa-web-T-0057`
> 打勾口径（D22）：以「对照旧源码 + 任务卡授权」为标准；测试覆盖由任务卡单测清单另行约束。

## 一、D25.2 菜单补授（仅本机 127.0.0.1:13307 专属隔离库）

| # | 项目 | 结论 | 依据 / 证据 |
|---|---|---|---|
| 1.1 | 无回显内存脚本规程（JDBC 硬校验 127.0.0.1:13307 + 库名 oa_v2_realdata_uat_master_accept_20261011、临时 defaults-extra-file finally 清除、零凭据输出） | ✅ | 勘查/写入脚本均先硬校验后执行；输出仅含 id/计数/url，无账号密码哈希 |
| 1.2 | E2E 账号身份与授权面勘查 | ✅ | user_id=399010258685952、ent_id=1、无关联角色（走 sm_user_menu 路径）；统计父菜单 `/stat/index`（400769727770624）已授权；账号已具备 `rpt:sealUse:export`、缺 `rpt:busiOut:export` |
| 1.3 | `/stat/projectsealuse`（项目章使用统计）叶子菜单补授 | ✅ | sm_menu 新增 menu_id=99005701（menu_url `/stat/projectsealuse`，menu_type=1, is_leaf=1, state=1, upper=400769727770624）；sm_user_menu seq_id=99005701 授权（ent_id=1） |
| 1.4 | `/stat/out`（外出统计）叶子菜单补授 | ✅ | sm_menu 新增 menu_id=99005702（menu_url `/stat/out`，同上形态）；sm_user_menu seq_id=99005702 授权 |
| 1.5 | `/stat/out` 导出按钮权限（menu_type=2）补授 | ✅ | sm_menu 新增 menu_id=99005703（perms=`rpt:busiOut:export`，upper=99005702，state=1）；sm_user_menu seq_id=99005703 授权；`/stat/projectsealuse` 导出权限码 `rpt:sealUse:export` 账号已具备，按幂等规程不重复插按钮 |
| 1.6 | 父链授权（统计父菜单及其上级） | ✅ | 父菜单 400769727770624（upper_menu_id=0 根节点）已在账号授权列表，幂等校验通过后写入 |
| 1.7 | 预留号段独占性 | ✅ | menu_id 99005701..99005705 / seq_id 99005701..99005720 写入前校验全数空闲；T-0059 使用 990059xx 号段无冲突 |
| 1.8 | nav 可见性验仓 | ✅ | 复刻 `/sm/menu/nav` 的 queryUserMenu 口径：两条 url 均 state=1/menu_type=1 可见（nav_visible=2）；账号授权启用菜单 318→321 |
| 1.9 | 与任务卡 url 写法的等价性说明 | ✅ | 任务卡写 `#/stat/projectsealuse`（hash 路由形态）；DB 既有 318 条授权菜单均为无 `#` 形态，前端 `normalizeRoutePath`（src/core/permission/index.ts:23）剥 `#` 后全等匹配，故按数据惯例插无 `#` url，语义等价 |

## 二、DEFECT-01：统计报表空串图表归一（8 页）

| # | 项目 | 结论 | 依据 / 证据 |
|---|---|---|---|
| 2.1 | `statChartAssembly.ts` 三装配函数 `Array.isArray(items) ? items : []` 归一 + 类型签名放宽兼容空串 | ✅ | buildTrendBarInput / buildStatPieInput / toStatOptionList（statChartAssembly.ts:74,102,123）；新增 `EmptyDataString` 联合类型保持泛型推断 |
| 2.2 | 同类 `items ?? []` 假设收敛（赋值点归一） | ✅ | useSealUseStat（trendRows/orgRows/sealRows/两份字典）、StatAttenAllegeView、StatHolidayView、StatOutView、StatOvertimeView、attenAllegeReportShared（dateMod 字典）、useLicenceBackStat（dateMod 字典）、useBidResultStatView（listOpenBid）、useAdministrativeStay（decorateStayRptRows + getDetail） |
| 2.3 | 单测：空串 `""` / null / undefined / 非数组 → 空序列不抛错 | ✅ | statChartAssembly.spec.ts「DEFECT-01 空串/非数组 data 归一」5 例；stat-async-degradation.spec.ts sealuse 空串 trend/占比 2 例（trendOption 求值不抛、trendEmpty=true） |
| 2.4 | 真机 E2E：8 页 dc 图表页签正向通过（含新授权的 projectsealuse） | ✅ 49/49 passed（exit 0） |

## 三、DEFECT-06：统计页异步异常捕获降级

| # | 项目 | 结论 | 依据 / 证据 |
|---|---|---|---|
| 3.1 | `useLicenceBackStat` getPageInfo/onOutput 补 try/catch：失败落安全空列表、loading/exporting 落定、不 rethrow | ✅ | useLicenceBackStat.ts:198,277；根因：隔离库 `stm_licence_back_list` 缺 `sll.ent_id`（LI-171，后端 schema 不在本项目修） |
| 3.2 | 其余统计页加载/走势/占比/导出函数排查并一并收敛 | ✅ | useSealUseStat（getPageInfo/onOutput）、useBidStatView（loadDetail/loadTrend/loadPie/exportData）、useBidResultStatView（同 4 个）、useDepositPayBackStatView（同 4 个）、useBidPayStatView（loadDetail/exportData）、useAdministrativeStay（getDetail/onOk）、useConstructorLicenceCost（outputAccount）、useProcessRollbackStat（onOutput）、5 个视图 onOutput（attenAllege/out/overtime/holiday/trip） |
| 3.3 | 单测：失败 resolve 不抛、状态落定、零未捕获拒绝 | ✅ | stat-async-degradation.spec.ts 7 例（licenceback 查询/导出/挂载、sealuse 明细失败、bid 走势占比失败；process unhandledRejection 监听） |
| 3.4 | 真机 E2E：/stat/licenceback 页面正常渲染且零未捕获 pageerror | ✅ spec 放行 `/rpt/licenceBack/pageLicenceBack`、`/rpt/licenceBack/export` 非 0 code（LI-171），expectClean 硬断言零 pageerror；随 49/49 通过 |

## 四、DEFECT-03：/performance/department/final 入口异常捕获降级

| # | 项目 | 结论 | 依据 / 证据 |
|---|---|---|---|
| 4.1 | 入口周期发现 `.catch(recoverDiscoveryFailure)`（对齐 useOfficialResultPage 范式，错误态 + 重试，零泄漏） | ✅ | useFinalRating.ts:384（created 入口）与 retryDiscovery（:296） |
| 4.2 | onPeriodChanged 内 loadTargets `.catch` 收敛（targetsError 承载，零 pageerror） | ✅ | useFinalRating.ts:106 |
| 4.3 | 新增 retryLoadTargets 供模板重试/刷新；loadTargets 的 reject 语义不变（命令层冻结分流不受影响） | ✅ | useFinalRating.ts:309；FinalRatingView.vue:128,144 改指 retryLoadTargets；既有 finalRatingView.spec.ts 20+ 例全绿 |
| 4.4 | 单测：discover / final-targets 抛 PERF_DATA_SCOPE → el-alert + 重试、零未捕获拒绝、重试可恢复 | ✅ | finalRatingEntryDegradation.spec.ts 4 例 |
| 4.5 | 真机 E2E：优雅渲染错误/空态且零 pageerror | ✅ part2 spec 对 FINAL_RATING_PATH 显式断言 + perfV2.ts 数据前置受限放行（final-targets / discover）；随 49/49 通过 |

## 五、E2E test.fail 移除与真机实测

| # | 项目 | 结论 |
|---|---|---|
| 5.1 | layer3-stat-and-performance.spec.ts：DEFECT-01（8 页）与 DEFECT-06（licenceback）共 9 处 test.fail 移除 | ✅ 已移除；真机 49/49 passed 中含全部 8 页 dc 图表断言与 licenceback 降级断言 |
| 5.2 | layer3-stat-and-performance-part2.spec.ts + helpers/perfV2.ts：DEFECT-03（department/final）1 处 test.fail 移除并增显式降级断言 | ✅ 已移除；part2 23+3 条用例随全套通过（final 页错误态/空态/列表落定 + 重试按钮断言） |
| 5.3 | /stat/projectsealuse 与 /stat/out 真实 mounted 走完筛选/导出/图表断言 | ✅ 两条均 ok（projectsealuse：按年份查询→最旧年份→查询→统计图表页签激活→图表容器/空态；out：时间段筛选→查询→导出探针；探针零 pageerror） |
| 5.4 | 定向真机 E2E 100% 正向 passed + 离线跳过验证 | ✅ `CI=1` 实跑 **49 passed / 0 failed / 0 skipped（1.8m，exit 0）**；`E2E_FORCE_OFFLINE=1` 复跑 **49 skipped（exit 0）**安全跳过 |
| 5.5 | 5174 互斥规程 | ✅ 两次跑前均确认 5174 空闲（兄弟卡 T-0058/T-0059 未占用窗口）；CI=1 自起自停开发服，跑完即释放；全程未调用 /sm/logout |
| 5.6 | licenceback 放行后缀修正记录 | 首跑 48/49：探针记录全路径 `/oa/rpt/licenceBack/pageLicenceBack`，原放行后缀 `/rpt/licenceBack/page` 匹配不上（T-0056 时期因 test.fail 掩盖未暴露）；已修正为 `/rpt/licenceBack/pageLicenceBack` + `/rpt/licenceBack/export`，复跑 49/49 |

## 六、D18 门禁与验证命令

| # | 命令 | 结论 |
|---|---|---|
| 6.1 | `pnpm vitest run tests/unit/modules/stat tests/unit/modules/performance-v2-eval` | ✅ **828 passed / 45 files**（含本卡新增 2 个 spec 与扩展 1 个） |
| 6.2 | `pnpm typecheck` / `pnpm lint` / `pnpm format:check` / `pnpm check:colors` / `pnpm build` | ✅ 逐段 exit 0（lint 0 errors / 25 既有 warnings 属他文件；build 43.2s 通过） |
| 6.3 | `pnpm verify` | ⚠️→✅ 按任务卡 §4.2 处置：T-0059 未合入 main，完整 verify 六段中前五段（typecheck/lint/format:check/check:colors/build）与 test:unit 均执行，结果 **3 failed | 5057 passed（5060 tests / 258 files）**；唯一 3 条失败为 T-0059 范围的跨日单测（`hr-attendance/resumption-return.spec.ts:502`、`unusual-overtime.spec.ts:510,695`，硬编码 `2026-11-16`  vs 今日 `2026-11-17`，与本次改动无关，T-0059 修复后 main 即恢复全绿）；本卡关联单测（stat + performance-v2-eval 共 828 条）与全部 D18 门禁单项全绿 |
| 6.4 | 单文件 ≤ 400 行、零 eslint-disable、零硬编码色值、中文注释 | ✅（src 改动均小步编辑；无新增 disable） |

## 七、旧问题上报（候选条目）

| # | 条目 | 说明 |
|---|---|---|
| 7.1 | LI-171（既有登记）：隔离库 `stm_licence_back_list` 缺 `sll.ent_id` 列，后端 `StmLicenceBackMapper.listLicenceBack` SQL 报错 | 前端已降级；后端 schema 修复不在本项目，维持既有登记 |
| 7.2 | menu_url 数据惯例：DB 存量菜单均无 `#` 前缀，任务卡 D25.2 文本写 `#/stat/...` | 按数据惯例插入无 `#` 形态，前端归一后等价；建议主控后续修订任务卡表述口径 |
| 7.3 | 主工作区未跟踪文件 `daily-report-20261116.txt` | 与本任务无关，保留现场未清理，已上报 Owner |
