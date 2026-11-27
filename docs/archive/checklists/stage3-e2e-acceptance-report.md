# 阶段 3 全量真机 E2E 验收诊断报告（stage3-e2e-acceptance-report）

> **任务卡**：`docs/tasks/T-0056.md`（阶段 3 全量验收 · 全模块与 61 个流程表单真机 Playwright E2E 深度巡检，含写库闭环）
> **角色**：执行（Worker）
> **分支 / Worktree**：`feat/T-0056-stage3-full-e2e` / `D:\hf-project\oa-worktrees\oa-web-T-0056`
> **参照基线**：旧前端只读基准 `76d3468578c79a71bf2c14c58f364049fc76109a`；新前端工作基线 `main` = `9c6a2a2`（同步 `cf610f2` D25.1 授权后续作）
> **安全口径**：本报告全程不含任何账号密码、token、盐值、哈希或员工敏感隐私列表（D19/D25/D25.1）。

---

## 一、执行环境与覆盖总览

| 项 | 值 |
|---|---|
| 执行时间 | 首轮 2026-11-16 23:05 ～ 2026-11-17 04:15（CST）；审查退回修复轮 2026-11-17 09:30 ～ 10:11（CST） |
| 隔离验收栈 | `v2-master-local-acceptance-20261011`，`http://127.0.0.1:14930/oa`；backend 候选 `a577f72af912d8d96333417a13f234c65cc012cc`、frontend 候选 `eff91d227da17d3f5cf0ac0e254d322493a7b3cf`；`stack-control.ps1 -Action status` 全程 exit 0（首轮后端 PID 39420 / Redis 16381 PID 18580 / blackhole 19021 PID 11116，未执行 stop）；审查退回修复轮前该栈曾整体掉线，已按 D25.1 授权以 Windows PowerShell 5.1 宿主执行 `-Action start` 恢复（四组件 ready、HTTP 200，详见第十节） |
| 前端运行态 | Playwright 拉起 Vite dev server（`http://localhost:5174`，`/oa` 代理至 `14930`，经 `webServer.env` 显式透传）；Edge（msedge channel）；node v22.23.2 / pnpm 10.32.1 |
| 测试账号 | 隔离库 `oa_v2_realdata_uat_master_accept_20261011@127.0.0.1:13307` 账号（身份信息脱敏）；开跑前按 D25.1 完成无回显解锁与密码对齐：PRE `lock_state=1, curr_login_times=5` → POST `lock_state=0, curr_login_times=0, state=1, delete_mark=0, login_pwd 长度=64`，哈希公式自校验=1；临时配置文件 finally 删除，全程零明文输出 |
| 路由覆盖口径 | 台账 329 行中**非暂缓非废弃 313 条**（= 已验收 245 + 待验收 68；暂缓 11 / 废弃 5 不在范围）已由本套件实现**真实 100% 覆盖**（245 条已验收路由逐条挂载巡检 + 68 条待验收路由逐条真机结果表，见第二、三节；含本次审查退回后补齐的 7 条既往漏测已验收路由：/notLoginOnlineFilePreview、/notLoginOnlineFilePreview/index、/index、/flow、/personal、/system、/auth，见第十节）；E2E 套件 **347 个用例 / 21 个 spec 文件**（含 offline mock 冒烟 2 个） |
| 写库闭环表单 | 10 张跨业务域代表性表单（见第五节）；业务台账写库闭环 4 个（/car/cartype、/administrator/vegeTables 通过；/material/suppliers、/project/contract 受权限限制） |
| 结果统计（run10 最终轮，审查退回修复后） | **347 passed / 0 failed / 0 skipped / 0 flaky**（12.4m）；18 个用例以 `test.fail` 标注为已知预期失败（DEFECT-01～07，按通过计）且全部如期失败，无「Expected to fail, but passed」（run9 历史轮次的两个此类失败已按 7.2 定位修复） |

### 1.1 覆盖结构（21 个 spec 文件）

| 分片 | 文件 | 用例数 | 覆盖 |
|---|---|---|---|
| 共享层 | `tests/e2e/helpers/authSession.ts` / `pageProbe.ts` / `flowClosure.ts` / `perfV2.ts` | — | HTTP 登录+信封播种、页面探针、写库闭环助手、绩效 V2 基础设施 |
| A | `layer1-2-portal-and-system.spec.ts`(+part2～3) | 54 | 首页别名、个人中心 3、流程中心 7、`/system/*` 22、流程引擎配置 11、根重定向/免登路由补齐 7 |
| B | `layer3-business-ledgers.spec.ts`(+part2～5) | 145 | 第三层业务台账约 129 条路由 + 4 个台账写库闭环 |
| C | `layer3-stat-and-performance.spec.ts` / `layer3-performance-v1.spec.ts` / `part2` / `part3` | 73 | stat 19+2 alias、achieve、performance V1 21、V2 24、T-0041 与 T-0040 深测 |
| D | `layer4-flow-forms.spec.ts`(+part2～4) / `layer4-flow-write-closure.spec.ts`(+part2) | 72 | 61 条 `/flow/*` + `/404` 逐页巡检 + 10 张表单写库闭环 |
| 其他 | `stage1-real-backend.spec.ts` / `stage1-smoke.spec.ts` / `smoke.spec.ts` | 3 | 基线探针 1 + 离线 mock 冒烟 2 |
| **合计** | **21 个 spec 文件** | **347** | 与第一节结果统计（run10 最终轮）逐文件核对一致 |

> 用例数为全量真机日志（`e2e-final-run.log`，提交前最终轮，工作树根目录；修复轮 run10 数字同此，其 `test-results/` 日志已被 outputDir 轮换清空）逐文件实证值；A 分片由 47 增至 54（新增 `layer1-2-portal-and-system-part3.spec.ts` 7 条，审查退回阻塞缺陷 2 补齐，见第十节）。

### 1.2 探针与登录态设计（承接 T-0055 7.3 防泄密）

- `authSession.ts`：纯 Node HTTP 经 Vite 代理 `POST /oa/sm/login` 换取 token（凭据**全程不进入浏览器页面**，从根上杜绝 error-context.md 快照泄密），经 `page.addInitScript` 以 `_SW_PRODUCTION_*` 信封播种会话态；缓存于 git 忽略的 `test-results/.e2e-auth-state.json`；未配凭据时统一 `test.skip`（离线 345 skipped 实证）；套件复用同一 token 期间**严禁调用 `/sm/logout`**。
- `pageProbe.ts`：自动捕获 `pageerror`、`console.error`、`/oa/**` HTTP ≥ 400、后端业务 `code` 分布（只记端点路径名，不存响应体）；`gotoStage3Route` 三分支落定判定（mounted / noauth / login-redirect）；响应体解析带 3s 上限（防长连接挂起）。
- 真机实证：基线探针失败路径上 `error-context.md` 的 aria 快照账号/密码输入框均为空值（T-0055 防泄漏模式在失败路径上有效）。

---

## 二、68 条待验收路由逐条真机结果表

> 结论取值：`passed`（严格正向断言通过）/ `DEFECT-xx`（捕获待修真实缺陷，spec 内已用 `test.fail(true, '[DEFECT-xx] 根因')` 保留精确复现断言）/ `权限受限`（账号菜单未授权且非白名单，守卫软拦截至 /auth/noauth）/ `数据前置受限`（隔离库缺字典/流程定义等数据，如实记录）。

| # | 任务号 | 路由 | 页面 | 挂载状态 | 核心接口 HTTP/code | 写库回填结果 | 结论 |
|---|---|---|---|---|---|---|---|
| 1 | T-0046 | /flow/news | news / 公司新闻 | mounted | submit 未达（编辑区缺失） | 受阻 | DEFECT-05 |
| 2 | T-0046 | /flow/incom | incom / 收文流程 | mounted | 200/0 | — | passed |
| 3 | T-0046 | /flow/announce | announce / 公告 | mounted | 200/0 | — | passed |
| 4 | T-0046 | /flow/cahier | cahier / 会议记录 | mounted | 200/0 | — | passed |
| 5 | T-0046 | /flow/culture | culture / 企业文化 | mounted | 200/0 | — | passed |
| 6 | T-0046 | /flow/notice | notice / 通知 | mounted | 200/0 | — | passed |
| 7 | T-0046 | /flow/processexplain | processexplain / 流程说明 | mounted | 200/0 | — | passed |
| 8 | T-0046 | /flow/redheadfile | redheadfile / 红头文件 | mounted | 200/0 | — | passed |
| 9 | T-0046 | /flow/rules | rules / 规章制度 | mounted | 200/0 | — | passed |
| 10 | T-0046 | /404 | Page404（壳外免登） | mounted | — | — | passed |
| 11 | T-0051 | /flow/bidproject | bidproject / 公司投标项目立项 | mounted | save 200/-1 | 受阻 | 数据前置受限 |
| 12 | T-0051 | /flow/result | result / 公司中标结果反馈 | mounted | 200/0 | — | passed |
| 13 | T-0047 | /flow/unusual | unusual / 考勤异常申述 | mounted | save 200/-1 | 受阻 | 数据前置受限 |
| 14 | T-0047 | /flow/worktravel | worktravel / 出差流程申请 | mounted | 200/0 | — | passed |
| 15 | T-0047 | /flow/outapply | outapply / 外出申请 | mounted | 200/0 | — | passed |
| 16 | T-0047 | /flow/overtime | overtime / 加班申请 | mounted | 200/0 | — | passed |
| 17 | T-0051 | /flow/bailpayapply | flowBailPayApply / 保证金支付申请 | mounted | 200/0 | — | passed |
| 18 | T-0051 | /flow/bailbackapply | flowBailBackApply / 保证金返还申请 | mounted | 200/0 | — | passed |
| 19 | T-0049 | /flow/licencebackapply | flowLicenceBackApply / 证照归还申请 | mounted | 200/0 | — | passed |
| 20 | T-0051 | /flow/projectpayapply | flowProjectPayApply / 工程款支付申请 | mounted | 弹窗 200/0 | — | DEFECT-07 |
| 21 | T-0051 | /flow/projectFundsApply | flowProjectFundsApply / 工程项目请款申请 | mounted | save 200/-1 | 受阻 | DEFECT-07 + 数据前置受限 |
| 22 | T-0051 | /flow/foreignBusiCert | 外地经营证明审批申请 | mounted | 200/0 | — | passed |
| 23 | T-0051 | /flow/foreignbusicancel | ForeignBusiCancel / 外地经营证明注销审批申请 | mounted | 200/0 | — | passed |
| 24 | T-0050 | /flow/usecarapply | flowUseCarApply / 用车申请 | mounted | 字典空 | 受阻 | 数据前置受限 |
| 25 | T-0050 | /flow/officetoolapply | flowOfficeToolApply / 办公用品领取 | mounted | 200/0 | — | passed |
| 26 | T-0050 | /flow/financialInvitationApply | flowfinancialInvitationApply / 请款单申请 | noauth | — | 无法执行 | 权限受限 |
| 27 | T-0051 | /flow/ProjectContractApply | ProjectContractApply / 项目合同担保申请 | mounted | 弹窗 200/0 | — | DEFECT-07 |
| 28 | T-0051 | /flow/finMonthPlan | finMonthPlan / 自营项目月底资金使用计划申请表 | mounted | 弹窗 200/0 | — | DEFECT-07 |
| 29 | T-0052 | /flow/InterTransferApply | fInterTransferApplyName / 内转资金申请 | mounted | 200/0 | — | passed |
| 30 | T-0052 | /flow/finexpense | finexpenseName / 费用审批单 | mounted | save 200/-1 | 受阻 | 数据前置受限 |
| 31 | T-0049 | /flow/uselicenceapply | flowUseLicenceApply / 使用证照申请 | mounted | 200/0 | — | passed |
| 32 | T-0049 | /flow/usecachetapply | flowUseCachetApply / 公章使用申请 | mounted | 200/0 | — | passed |
| 33 | T-0049 | /flow/contractcachetapply | flowContractCachetApply / 合同用章申报审批备案 | mounted | 200/0 | — | passed |
| 34 | T-0049 | /flow/projectCachetApply | flowProjectCachetApply / 实验室项目合同用章申报审批备案 | mounted | 200/0 | — | passed |
| 35 | T-0049 | /flow/projectsealuse | ProjectSealUse / 项目章使用申请 | mounted | 200/0 | — | passed |
| 36 | T-0051 | /flow/accountbusi | AccountBusi / 项目开销续户申请 | mounted | 200/0 | — | passed |
| 37 | T-0051 | /flow/detectionPurchase | detectionPurchase / 检测采购申请 | mounted | 200/0 | — | passed |
| 38 | T-0050 | /flow/purchaseApply | purchaseApply / 采购申请 | mounted | 200/0 | — | passed |
| 39 | T-0049 | /flow/projectCachet | projectCachet / 南昌县分公司合同用章申报审批备案 | mounted | 200/0 | — | passed |
| 40 | T-0048 | /flow/jobapply | jobapply / 求职申请 | mounted | 200/0 | — | passed |
| 41 | T-0050 | /flow/stateOutApply | stateOutApply / 入退宿申请 | noauth | — | 无法执行 | 权限受限 |
| 42 | T-0048 | /flow/resignApply | resignApply / 离职申请 | mounted | 200/0 | — | passed |
| 43 | T-0051 | /flow/ProjectProgressRegistration | ProjectProgressRegistration / 项目进度登记 | mounted | 200/0 | — | passed |
| 44 | T-0048 | /flow/RegularWorkerApply | RegularWorkerApply / 员工转正申请 | mounted | 200/0 | — | passed |
| 45 | T-0048 | /flow/RecruitApply | RecruitApply / 招聘申请 | mounted | 200/0 | — | passed |
| 46 | T-0052 | /flow/PrivateCarUse | PrivateCarUse / 私车公用费用审批 | mounted | 200/0 | — | passed |
| 47 | T-0052 | /flow/HotelExpense | HotelExpense / 招待费-住宿费月结审批 | mounted | 200/0 | — | passed |
| 48 | T-0052 | /flow/BoardExpense | BoardExpense / 招待费-酒店签单审批 | mounted | 200/0 | — | passed |
| 49 | T-0052 | /flow/ConstructorExpense | ConstructorExpense / 建造师费用审批 | mounted | 200/0 | — | passed |
| 50 | T-0052 | /flow/ConstructorLicenceExpense | ConstructorLicenceExpense / 建造师证照费用审批 | noauth | — | 无法执行 | 权限受限 |
| 51 | T-0050 | /flow/CarSpotting | CarSpotting / 车辆调配申请 | mounted | 200/0 | — | passed |
| 52 | T-0049 | /flow/ProjectCachetSubjectReport | ProjectCachetSubjectReport / 检测业务报告出具审批 | mounted | 200/0 | — | passed |
| 53 | T-0047 | /flow/ResumptionFromLeave | ResumptionFromLeave / 销假流程 | mounted | 200/0 | — | passed |
| 54 | T-0052 | /flow/PerformanceOfContract | PerformanceOfContract / 履约出场审批 | mounted | 200/0 | — | passed |
| 55 | T-0049 | /flow/LicenceTransferApply | LicenceTransferApply / 证照转出、借调、注销申请 | mounted | 200/0 | — | passed |
| 56 | T-0048 | /flow/SocialSecurityTransfer | SocialSecurityTransfer / 社保增、减员申请 | mounted | 200/0 | — | passed |
| 57 | T-0048 | /flow/StaffEntryApply | StaffEntryApply / 员工入职流程 | mounted | 200/0 | — | passed |
| 58 | T-0048 | /flow/StaffContractSignApply | StaffContractSignApply / 员工合同签署 | mounted | 200/0 | — | passed |
| 59 | T-0047 | /flow/ReturnToWorkEarlyApply | ReturnToWorkEarlyApply / 【外出/出差】提前返岗 | mounted | 200/0 | — | passed |
| 60 | T-0051 | /flow/LetterOfGuaranteeApply | LetterOfGuaranteeApply / 项目保函开具申请 | mounted | 200/0 | — | passed |
| 61 | T-0041 | /performance/settings/templates | PerfV2Templates / 考核表模板管理 | mounted | 列表/详情 200/0 | — | passed（设计器入口权限门禁，见 6.7） |
| 62 | T-0040 | /performance/results | PerfV2ResultQuery / 员工考核结果查询 | mounted | 200/0 | — | passed |
| 63 | T-0040 | /performance/summaries | PerfV2Summary / 当期考核结果汇总 | mounted | 200/0 | — | passed |
| 64 | T-0040 | /performance/progress | PerfV2Progress / 考核进度 | mounted | 200/0 | — | passed |
| 65 | T-0040 | /performance/scores/withdraw | PerfV2ScoreWithdraw / 评分撤回 | mounted | 200/0 | — | passed |
| 66 | T-0040 | /performance/assignment/employee-replace | PerfV2EmployeeReplace / 员工考评人替换 | mounted | 编辑器路由 noauth | — | 权限受限（编辑器路由） |
| 67 | T-0040 | /performance/assignment/department-replace | PerfV2DepartmentReplace / 部门考评人替换 | mounted | 200/0 | — | passed |
| 68 | T-0040 | /performance/results/publication | PerfV2Publication / 结果待发布 | mounted | 200/0 | — | passed |

**汇总**：passed 55 / DEFECT-01～07 标注 5 / 权限受限 4 / 数据前置受限 4（另 1 条同时命中 DEFECT-07 与数据前置受限，计入 DEFECT 标注；55+5+4+4=68，与本表逐行结论一致）。

---

## 三、第一～三层已验收模块（245 条路由）回归抽检与全扫结果汇总

- **全扫**：245 条已验收路由全部逐条挂载巡检（mounted + 无兜底 + 页面级稳定容器 + 探针零噪音），最终轮（run10）347 passed 中含全部 245 条的通过记录；其中 7 条既往漏测的根重定向/免登路由（/notLoginOnlineFilePreview、/notLoginOnlineFilePreview/index、/index、/flow、/personal、/system、/auth）已于审查退回修复轮补齐（新增 `layer1-2-portal-and-system-part3.spec.ts` 7 条用例，见第十节），313 条非暂缓非废弃路由至此真实 100% 覆盖；D15 软拦截（noauth）路由按权限分支如实断言（见第六节清单）。
- **交互深测**：列表筛选/分页（flow 五合一、bid、info、staffContract、project 等）、新增/详情弹窗打开与关闭（system/user、sms、bidopen、vacationedit、BankAccounts、managementinfo 等）、三页签切换（FlowShell）、ECharts 图表切换与导出接口探针（19 页统计报表）、LogicFlow 画布渲染（/workflow/wfdraw、/flow/procmod 绘制流程）。
- **回归通过的代表性深测**：/system/rolemenu 角色菜单联动（`/sm/role/listRoleMenu` code=0）、/system/bidopen 选人弹窗（`GET /staff/base/page` code=0）、/flow/index 五合一筛选（`/process/inst/pageReqProc` code=0）、/stat 各页年份筛选与导出（HTTP 200；权限边界限定：/stat/projectsealuse、/stat/out 两页账号菜单未授权，守卫软拦截至 /auth/noauth，该两页的筛选/导出探针实际未执行，见第六节第 1 项）。
- **已知失败**（见第四节）：DEFECT-01（8 页统计图表装配）、DEFECT-02（BankAccounts ×2）、DEFECT-03（department/final）、DEFECT-04（/flow/apply）、DEFECT-05（news 富文本编辑区）、DEFECT-06（stat/licenceback）、DEFECT-07（4 条项目弹窗）。

---

## 四、真机捕获的待修缺陷明细表（DEFECT-01 起编号）

| 编号 | 所属模块/路由 | 复现步骤 | 前端报错栈或后端 code/msg（脱敏） | 初步根因定位 | 修复建议 |
|---|---|---|---|---|---|
| DEFECT-01 | stat 装配 8 页（/stat/bid、/stat/bidresult、/stat/depositpay、/stat/depositback、/stat/sealuse、/stat/attenallege、/stat/holiday、/stat/projectsealuse*） | 报表页按无数据年份查询后切「统计图表」页签即稳定触发（空年份 trendList 为 `''` 时；sealUse/attenAllege/holiday 为 computed 同步抛，bid/bidResult/depositPay/depositBack 为 loadTrend/loadPie 异步抛） | `TypeError: rows.map is not a function`（statChartAssembly.ts）；同步抛中断本次 DOM patch，致 `.el-radio-button` 的 is-active 类未落上（图表页签看似「未激活」，勿误诊为组件交互退化）；异步抛经未捕获 pageerror 收敛 | **新前端 Bug**：后端 `Result.success()`（无 data）序列化为 `data: ""`（空字符串，fetch 矩阵实证），而 `buildTrendBarInput`/`buildStatPieInput` 仅以 `items ?? []` 兜底（`??` 不挡空串） | `src/modules/stat/composables/statChartAssembly.ts:57` 等处改 `Array.isArray(items) ? items : []` 归一；占比装配同步处理 |
| DEFECT-02 | /financialManagement/BankAccounts（×2 用例） | 进入银行账户信息管理页 | 未捕获 pageerror「未知错误」← `BankAccountsView.vue:38` loadData；后端栈 `BankAccountsServiceImpl.decryptAccountNumber:110` → `AESGCMUtils.<init>:32` `IllegalArgumentException: 密钥长度为 32 字节限制` | **前端健壮性缺陷**（根因触发为隔离栈 AES 密钥配置不合法，见 6.5）：视图 loadData 无 try/catch，任何数据接口业务错误都成为未捕获 pageerror | 视图 loadData 补 try/catch 与错误态渲染；另请 Owner 核对隔离栈 AES 密钥配置 |
| DEFECT-03 | /performance/department/final | 进入部门最终评定页 | 未捕获 pageerror「the current final-evaluator scope does not cover the requested resource」（后端 `PerformanceV2ApiException: PERF_DATA_SCOPE`） | **前端健壮性缺陷**（根因触发为账号数据范围）：入口接口业务错误未捕获 | 同 DEFECT-02：loadData 补 try/catch + 错误态 |
| DEFECT-04 | /flow/apply（流程应用配置） | 点「配置说明」→ 点「我知道了」 | 弹窗仍可见（`getByRole('dialog')` 未隐藏，10s 超时） | **新前端 Bug**：`OaDialog.vue:57-59` `onConfirm()` 仅 `emit('confirm')` 不置 `visible.value = false`（`onCancel` 却会关）；FlowApplyView 只绑 `v-model` 未处理 `@confirm`，informational 弹窗无法经确认键关闭 | `OaDialog.onConfirm` 默认置 `visible.value = false`（或父组件补 `@confirm` 关闭） |
| DEFECT-05 | /flow/news（及 8 条信息发布类表单） | 进入公司新闻流程表单，定位富文本编辑区 | `.w-e-toolbar` 已渲染（1 个），`.w-e-text` 20s 轮询始终缺失；零 pageerror | **新前端 Bug**：`RichEditorWidget.vue:143-148` 拆分模式下 `<Toolbar v-if="editorInstance">` 在编辑器创建后才挂载，与 `@wangeditor/editor-for-vue` 5.x 拆分用法时序不匹配，编辑区未渲染（只读展示 `.publish-rich-body` 不受影响） | 调整 Toolbar/Editor 拆分挂载时序（Toolbar 先挂载或改用 Editor 内置工具栏），并补渲染层单测 |
| DEFECT-06 | /stat/licenceback | 进入证照返还统计并查询 | 未捕获 pageerror 25 次；后端 `BadSqlGrammarException: Unknown column 'sll.ent_id' in 'where clause'`（`StmLicenceBackMapper.listLicenceBack`，隔离库 `stm_licence_back_list` 缺列） | **前端健壮性缺陷**（根因触发为后端 schema 与 mapper 不一致，见 6.6）：业务错误反复触发未捕获 pageerror 且错误态反复重查 | 前端 loadData try/catch + 失败退避；后端侧核对隔离库 schema 与 mapper（不在本项目改后端） |
| DEFECT-07 | /flow/projectpayapply、/flow/projectFundsApply、/flow/finMonthPlan、/flow/ProjectContractApply | 点「点击选择项目」→ 弹窗点「取消」 | 弹窗仍可见（toBeHidden 10s 超时）；点击「提交申请」被模态遮罩拦截 | **新前端 Bug**：`BuildProjectSelectModal.vue:184-190` `onCancel()` 仅 `emit('cancel')` 未 `emit('update:visible', false)`；4 条父组件仅绑 `v-model:visible` 未处理 `@cancel`，「取消」与「X」均无法关闭弹窗（其余 7 条父组件有 `@cancel` 处理，不受影响） | `onCancel` 补 `emit('update:visible', false)`（或父组件补 `@cancel` 关闭） |

**DEFECT-01 例外说明（\* /stat/projectsealuse）**：该页因账号菜单树未授权（`GET /sm/menu/nav` 菜单树 165 项、含 17 个 `/stat/*` 却独缺该页；白名单仅 `/flow/projectsealuse`，`src/core/permission/whitelist.ts:64`），被 D15 软拦截至 /auth/noauth、页面永不挂载；DEFECT-01 在该账号下于其余 7 页真机复现，该页按权限边界以显式如期失败收口（`layer3-stat-and-performance.spec.ts` 主循环对标注页的 noauth 早退增加「应已挂载」断言），杜绝「Expected to fail, but passed」式假通过。建议 Owner 评估补授权后自动回归真实复现。

---

## 五、写库闭环结果

| 表单 | [E2E-AUTO] 填写 | 保存端点与结果 | 读回断言 | 清理 |
|---|---|---|---|---|
| /car/cartype 车辆类型 | 类型名称 | `save/carType` 200/0 | 列表回显成功 | 删除成功（`batchRemove/carType`） |
| /administrator/vegeTables 菜系 | 菜系名称 | `vegetables/save` 200/0 | 列表回显成功 | 删除成功（`deleteVegetables`） |
| /material/suppliers 供应商 | 公司名称 | 未执行（noauth） | — | 权限受限 |
| /project/contract 合同台账 | 合同名称/编号/签约人/结算方式 | 未执行（noauth） | — | 权限受限 |
| /flow/holiday 请假申请 | 标题/事由/类型/起止/岗位 | `busi/holiday/save` 未达（请假类型字典空） | — | 数据前置受限 |
| /flow/stateOutApply 入退宿申请 | 入住人/宿舍/手机/性别/入退住/说明 | 未执行（noauth） | — | 权限受限 |
| /flow/financialInvitationApply 请款单申请 | 项目/金额/开户行/备注 | 未执行（noauth） | — | 权限受限 |
| /flow/news 公司新闻 | 标题/备注/富文本 | `busi/info/submit` 未达（编辑区缺失，DEFECT-05） | — | DEFECT-05 |
| /flow/unusual 考勤异常申述 | 日期/类别/原因 | `busi/atten/save` 200/**-1**（后端 doAdd NPE） | — | 数据前置受限 |
| /flow/usecarapply 用车申请 | 用途/目的地/时间/事由 | 未达（用途字典空） | — | 数据前置受限 |
| /flow/bidproject 投标立项 | 省市/名称/类别/造价/招标方式/招标人/开标时间/概况 | `busi/bid/save` 200/**-1**（后端 doAdd NPE） | — | 数据前置受限 |
| /flow/projectFundsApply 工程请款 | 项目 + 16 字段 | `busi/projectFunds/save` 200/**-1**（后端 doAdd NPE） | — | 数据前置受限 |
| /flow/finexpense 费用审批单 | 关联否/类型/单位/金额/月份/收款/备注 | `busi/expapproval/save` 200/**-1**（后端 doAdd NPE） | — | 数据前置受限 |
| /flow/ConstructorLicenceExpense 建造师证照费用 | 姓名/身份证/银行/账号/备注 | 未执行（noauth） | — | 权限受限 |

**结论**：2 个业务台账写库闭环完整通过（新增→列表回显→删除全链路）；10 张流程表单中 5 张受「账号菜单未授权」、4 张受「隔离库缺字典/流程定义数据」、1 张受 DEFECT-05 阻塞，均如实记录未伪造。后端 NPE 根因（`InstWfInfoServiceImpl.doAdd:170` `defWfInfo` 为 null，即隔离库 `def_wf_info` 缺对应表单的流程定义，366 条定义中不含这些表单）经后端日志实证。

---

## 六、受测试账号权限/数据前置条件限制项

| # | 限制项 | 证据 | 处置 |
|---|---|---|---|
| 1 | 5 条路由菜单未授权：/project/contract、/material/suppliers、/flow/stateOutApply、/flow/financialInvitationApply、/flow/ConstructorLicenceExpense；另 2 条已验收统计路由同样账号菜单未授权：/stat/projectsealuse、/stat/out | 守卫 500ms 内确定跳 /auth/noauth 且零非零 code（菜单树 165 项均不含这些 menuUrl，白名单亦未覆盖；`GET /sm/menu/nav` 菜单树 165 项含 17 个 `/stat/*` 却独缺 /stat/projectsealuse 与 /stat/out 两个 menuUrl）；sm_user_menu 24714 条中无对应授权 | 挂载用例如实走 noauth 分支；写库闭环记录为无法执行；/stat/projectsealuse 为 DEFECT-01 标注页，noauth 分支以「应已挂载」显式断言收口（如期失败）；/stat/out 为未标注用例，其筛选/导出探针实际未执行（如实登记的覆盖边界，非本任务引入） |
| 2 | /performance/settings/employees/:staffId 编辑器路由未授权 | 列表页点首行操作按钮后跳 /auth/noauth | 双路断言中按 noauth 收口 |
| 3 | holidayType 字典 0 条 | `sm_dict_value` join `sm_dict_key` 计数=0 | /flow/holiday 闭环记录数据前置受限 |
| 4 | def_wf_info 缺 4 张表单对应流程定义 | 后端 NPE 栈 `InstWfInfoServiceImpl.doAdd:170`（def_wf_info 366 条但不含这些表单） | unusual/bidproject/projectFundsApply/finexpense 保存按文档化数据前置受限收尾 |
| 5 | 隔离栈 AES 密钥配置不合法（非 32 字节） | 后端 `AESGCMUtils.<init>:32` IllegalArgumentException（BankAccounts 页触发） | BankAccounts 按 DEFECT-02 标注；请 Owner 核对栈配置 |
| 6 | 隔离库 `stm_licence_back_list` 缺 `sll.ent_id` 列 | 后端 `BadSqlGrammarException` ×3 | licenceback 按 DEFECT-06 标注；后端 schema 问题不在本项目修复 |
| 7 | /performance/settings/templates 设计器入口不可达 | 页面无「新建模板/新建标准母版」按钮渲染（账号无可写周期/写权限） | 深测记录门禁态；列表/详情/母版预设链已通过 |
| 8 | V2 周期/任务数据缺失 | 后端 `PerformanceV2ApiException: PERF_FORBIDDEN / PERF_DATA_SCOPE`；my/report 页面已优雅降级（错误提示+重试） | 入口/列表接口按文档化降级态断言 |
| 9 | /management 外部 PHP 代理本机无服务 | `/oa/management_select.php` 404 + 「请求地址出错」pageerror + 浏览器 console.error | 三处用例按文档化环境豁免（ignorePageErrorPatterns/allowedHttpFailureEndpoints/allowedNonZeroEndpoints/ignoreConsolePatterns） |
| 10 | 导出端点 octet-stream 转换异常 | 后端 `HttpMessageNotWritableException: No converter for Result with preset Content-Type 'application/octet-stream'`（控制器先流式写文件又 return Result.success()） | 导出功能可用（文件已下发、HTTP 200）；后端历史既有噪音，报告登记不建议前端改动 |
| 11 | 统计图表页签 is-active 类未落上（DEFECT-01 同步抛错表征，非 el-radio-button 交互退化） | 空年份数据使 trendList 为 `''`，切「统计图表」页签渲染求值 trendOption 时同步抛 `TypeError: rows.map is not a function`，中断本次 DOM patch 致 `.el-radio-button` 的 is-active 类未落上；原「el-radio-button 在查询重渲染后交互退化」为误诊，已删除 | 测试侧已按「导出探针(type=0)→筛选交互(await page+trend)→图表页签(最后)」重排并保留三手段兜底；产品侧修复建议见第四节 DEFECT-01 |

---

## 七、验证命令实跑记录（真实退出码）

| 命令 | 结果 |
|---|---|
| `git worktree add -b feat/T-0056-stage3-full-e2e ... main` | exit 0，HEAD `9c6a2a2`（后 ff 至 `cf610f2`） |
| `git -C D:\hf-project\oa\frontend rev-parse HEAD` | `76d3468578c79a71bf2c14c58f364049fc76109a`（只读） |
| `.env.local` 复制到 worktree | 3 键（仅核验键名），`*.local` 忽略命中，未 `git add` |
| `pnpm install --frozen-lockfile` | exit 0 |
| `stack-control.ps1 -Action status` | exit 0（就绪: 是；全程未 stop）；审查退回修复轮前该栈曾整体掉线，已按 D25.1 授权以 Windows PowerShell 5.1 宿主执行 `-Action start` 恢复（四组件 ready、HTTP 200），详见第十节 |
| D25.1 无回显解锁对齐（13307 隔离库） | exit 0；PRE `1/5` → POST `0/0/1/0/64`；哈希自校验=1；临时配置 finally 删除 |
| `pnpm exec playwright test tests/e2e/stage1-real-backend.spec.ts`（基线探针） | 第 1 次失败（账号锁定，熔断零重试）→ D25.1 解锁后第 2 次失败（测试侧点击时序）→ 修复后**第 3 次 passed（exit 0）**，T-0055 真机证据补齐 |
| `pnpm test:e2e`（真机全量，workers:1，共 10 轮） | run1 47 失败（首轮全貌）→ run2 16 → run3 14 → run4 7 → run5 4 → run6 4 → run7 4 → run8 5 → run9 338 passed / 2 failed（13.8min，两个「Expected to fail, but passed」，见 7.2）→ **run10 347 passed / 0 failed / 0 skipped / 0 flaky（12.4m）** → 提交前最终轮复跑 **exit 0、347 passed / 0 failed / 0 skipped（12.4m）**（日志 `e2e-final-run.log`） |
| 改动 spec 冒烟（审查退回修复后，workers:1） | 轮1 exit 1（唯一失败：/stat/projectsealuse 假通过）→ 测试侧增强修复 → 轮2 **exit 0（30 passed）** |
| `$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`（离线模式） | **exit 0**（345 skipped + 2 passed） |
| D18 六项门禁（typecheck / lint / format:check / check:colors / build / max-lines 400） | 全 **exit 0**（修复轮 build 36.36s；提交前复跑 38.53s，见第十节） |
| `pnpm exec eslint tests/e2e` | exit 0 |
| `pnpm exec prettier --check .` | exit 0 |
| `pnpm typecheck` | exit 0 |
| `pnpm verify` | **exit 1** —— typecheck/lint/format:check/check:colors/build 五段全过；`test:unit` Tests 3 failed / 5041 passed（Test Files 2 failed / 254 passed，见 7.1，main 上既有，与本任务无关） |

### 7.1 `pnpm verify` 未全绿说明（既有失败，非本任务回归）

- 失败用例：`tests/unit/modules/flow/hr-attendance/resumption-return.spec.ts`（1）、`tests/unit/modules/flow/hr-attendance/unusual-overtime.spec.ts`（2），均为日期边界断言失败（期望/实际相差 86400000ms 整 1 天）。
- **既有性实证**：在主工作区 `D:\hf-project\oa\oa-web`（main，未做任何修改）复跑同一批单测，**3 个失败完全复现**，证明与本任务改动无关（本任务未触碰 `src/**` 与 `tests/unit/**`）。
- 涉及文件不在 T-0056 授权修改范围（任务卡 §4 仅授权 `tests/e2e/**` 等），按 AGENTS.md「保留现场、原样报告」处置，建议主控另开维护卡修复日期边界单测。

### 7.2 run9 两个失败的性质与审查退回修复

- run9 两个「**Expected to fail, but passed**」失败（`/stat/attenallege`、`/stat/depositpay`）根因有二：①链式 statTrend 响应未在 expectClean 前等待（竞态：查询后 trend 响应仍在途，探针即收口，错误尚未触发）；②`/stat/holiday`、`/stat/projectsealuse` 未纳入 DEFECT-01 标注与标签匹配覆盖不全导致漏检。
- 本次修复（详见第十节）：并行登记 page+trend 双等待、label 正则 `/^时间段[：:]?$/`、8 页全标注、图表页签最后执行。
- 修复后修复轮 run10 与提交前最终轮两次全量均确定性 **exit 0**（各 347 passed / 0 failed / 0 skipped / 0 flaky，12.4m），18 个 test.fail 标注用例如期失败，无「Expected to fail, but passed」。

---

## 八、未验证说明（如实列明）

1. **真机 passed 覆盖**：**347/347 通过**（修复轮 run10 与提交前最终轮两次全量均 0 failed / 0 skipped / 0 flaky，各 12.4m）；其中 18 个用例以 test.fail 标注为已知预期失败（DEFECT-01×8、DEFECT-02×2、DEFECT-03×1、DEFECT-04×1、DEFECT-05×1、DEFECT-06×1、DEFECT-07×4），如期失败按通过计、不中断套件；无「Expected to fail, but passed」。
2. **写库闭环完成度**：2/4 业务台账闭环完整通过；10 张流程表单闭环受权限/数据/缺陷阻塞（第五节逐条记录），未伪造任何写库结果。
3. **基线探针历史**：第 1 次因账号锁定熔断（零重试）；第 2 次暴露测试侧点击时序问题（应用本身正常，经只读诊断实证）；第 3 次 passed。全程未发生锁号事故。
4. **`pnpm verify` 未全绿**：因 3 个 main 上既有的日期边界单测失败（见 7.1），不在本卡授权范围，未修改；其余五段全绿。
5. **隔离库数据完备性**：多表单写库闭环受隔离库字典/流程定义数据缺失限制（第六节），已在隔离库侧如实记录，未连接任何其他数据库实例。
6. **图表页签交互**（第 11 项限制）：原「el-radio-button 在查询重渲染后交互退化」系误诊，已删除；正解为 DEFECT-01 同步 `TypeError` 中断本次 DOM patch 致 is-active 类未落上，产品侧修复建议见第四节 DEFECT-01、测试侧重排与兜底见第六节第 11 项；无误诊残留。

---

## 九、新发现疑似问题上报专节（供主控/Owner 裁定）

| # | 问题 | 证据（文件:行） | 建议 |
|---|---|---|---|
| 1 | DEFECT-01～07 七项前端待修缺陷（详见第四节；DEFECT-01 影响 8 页） | 各 spec 内 `test.fail(true, '[DEFECT-xx] ...')` 标注与本报告第四节 | 按第四节修复建议另开修补卡；修复后同步移除对应 test.fail 标注 |
| 2 | 3 个日期边界单测在 main 上失败 | `tests/unit/modules/flow/hr-attendance/resumption-return.spec.ts`、`unusual-overtime.spec.ts`；主工作区复现同一失败 | 另开维护卡修复（不在本卡范围） |
| 3 | 统计图表页签 is-active 类未落上（原误记「el-radio-button 在查询重渲染后交互退化」，已纠正） | 实为 DEFECT-01 同步抛 `TypeError: rows.map is not a function` 中断本次 DOM patch 的表象（第四、六节第 11 项） | 并入第四节 DEFECT-01 修复建议，不单列疑似产品缺陷卡 |
| 4 | 隔离栈配置项：AES 密钥非 32 字节、隔离库缺 `stm_licence_back_list.ent_id` 列、多表单缺 def_wf_info 定义、holidayType 字典为空 | 后端日志栈（本报告第四、六节） | Owner 核对隔离栈/库配置（不在本项目改后端） |
| 5 | 后端导出控制器先流式写文件又 `return Result.success()` 触发 octet-stream 转换异常（功能可用、日志噪音） | `BidRptController.java:182-190` 等 12 处 `@GetMapping("/export")` | 登记后端历史既有问题，不在前端项目处理 |
| 6 | `.env.development` 的 `VITE_API_PROXY_TARGET=4890` 曾覆盖 `.env.local` 的 14930（Vite loadEnv 文件级顺序），导致手工 `pnpm dev` 代理到未启动后端 | 已按 D25.1 注释默认值并修正 `playwright.config.ts`/`.env.example` 优先级注释 | 已完成；提示团队勿在 `.env.development` 复位该键 |

---

## 十、审查退回与修复记录

### 10.1 退回结论与绑定

- 独立审查对任务分支 `feat/T-0056-stage3-full-e2e`（worktree `D:\hf-project\oa-worktrees\oa-web-T-0056`，HEAD `6ad3881ad6ab23fa93bf3ad64e09b5c0ef099c18`）出具**退回**结论，列 2 项阻塞缺陷：
  1. **阻塞缺陷 1（全量 E2E 非确定性失败）**：run9 出现两个「Expected to fail, but passed」（`/stat/attenallege`、`/stat/depositpay`），全量 E2E exit 1。
  2. **阻塞缺陷 2（覆盖缺口）**：245 条已验收路由漏测 7 条根重定向/免登路由，313 条非暂缓非废弃路由未达 100% 覆盖。
- 修复改动在工作树内完成、尚未 commit（HEAD 仍为 `6ad3881ad6ab23fa93bf3ad64e09b5c0ef099c18`），按退回修复流程重提审查。

### 10.2 阻塞缺陷 1 修复措施（测试侧，`tests/e2e/stage3/layer3-stat-and-performance.spec.ts`）

- 「时间段」label 改正则匹配 `/^时间段[：:]?$/`，兼容「时间段」与全角冒号「时间段：」两种写法；
- 查询链路并行登记 page + trend 双等待，消除 statTrend 在途竞态（未在 expectClean 前等待）；
- 用例内循环重排为「导出探针(type=0)→筛选交互(await page+trend)→图表页签(最后)」；
- DEFECT-01 标注扩至 8 页（补 /stat/holiday、/stat/projectsealuse）；/stat/projectsealuse 因账号菜单未授权永不挂载，主循环对标注页的 noauth 早退增加「应已挂载」显式断言收口；
- 删除「el-radio-button 交互退化」误诊注释（正确根因为 DEFECT-01 同步抛错中断 DOM patch，见第六节第 11 项）。

### 10.3 阻塞缺陷 2 修复措施（新增 `tests/e2e/stage3/layer1-2-portal-and-system-part3.spec.ts`，7 条用例）

补齐 7 条既往漏测已验收路由的真机导航与落定断言：/notLoginOnlineFilePreview、/notLoginOnlineFilePreview/index（壳外免登，`src/app/router.ts:76-78,293`）、/index（→ /index/mfindex，台账:65）、/flow（→ /flow/index，容忍 D15 软拦截，台账:135）、/personal（→ /personal/index 白名单路由，台账:271）、/system、/auth。

- **/system 真实落点为 /system/smdict（系统字典）**：证据 `src/modules/system/dict/routes.ts:11-17`（`redirect: '/system/smdict'`）与 `docs/migration-ledger.md:335`；审查文字所述落点 /system/user 与源码/台账不符，按真值 /system/smdict 断言。
- **/auth 已登录回跳链**：证据 `src/app/guards.ts:33-39`（token + isLogend 时 `next('/index/mfindex')`）；本套件 beforeEach 已播种会话，预期走回跳分支。

### 10.4 复跑证据（审查退回修复轮 + 提交前最终证据固化轮，2026-11-17 09:30 ～ 10:52 CST）

| 验证 | 结果 | 日志 |
|---|---|---|
| 全量真机 E2E 最终轮（run10） | **两次全量均 exit 0：347 passed / 0 failed / 0 skipped / 0 flaky（各 12.4m）**；18 个 test.fail 标注用例如期失败（计 passed），无「Expected to fail, but passed」、无 unexpected failure | `e2e-final-run.log`（提交前最终轮，工作树根目录）；修复轮 run10 同结果（其 `test-results/` 日志已被 outputDir 轮换清空，数字经验证与预审两轮独立复证） |
| 改动 spec 冒烟 | 轮1 exit 1（唯一失败：/stat/projectsealuse 假通过）→ 测试侧增强修复 → 轮2 **exit 0（30 passed）**；提交前复跑仍 exit 0（30 passed，1.8m） | `smoke-changed-specs.log`（提交前复跑，工作树根目录） |
| 离线模式（E2E_FORCE_OFFLINE=1） | **exit 0；345 skipped / 2 passed**；提交前复跑一致 | `e2e-offline.log`（工作树根目录） |
| D18 六项门禁 | typecheck / lint / format:check / check:colors / build（38.53s）/ max-lines(400) 全 **exit 0** | `d18-gates.log`（工作树根目录） |
| `pnpm verify` | **exit 1**（前四段全过；test:unit 仅 3 个 main 既有日期边界失败：unusual-overtime.spec.ts×2、resumption-return.spec.ts×1；Test Files 2 failed / 254 passed，Tests 3 failed / 5041 passed，均未修改） | `verify.log`（工作树根目录） |

> 证据日志一律留存于工作树根目录：Playwright `outputDir`（test-results/）每轮启动即清空，故运行日志不置于该目录；根目录 `*.log` 已被 `.gitignore` 忽略，不影响 git 工作树。

### 10.5 遗留事项

- **/stat/projectsealuse、/stat/out 菜单授权评估**：两页账号菜单树未授权（第六节第 1 项）；建议 Owner 评估补授权后自动回归——/stat/projectsealuse 为 DEFECT-01 标注页，授权后即可真机复现该缺陷，/stat/out 的筛选/导出探针方可真实执行。
- **3 个既有单测另开维护卡**：main 上既有的 3 个日期边界单测失败（7.1），不在本卡授权修改范围，建议主控另开维护卡。

### 10.6 环境注记

- 隔离验收栈曾在审查退回修复前整体掉线，已按 D25.1 授权以 Windows PowerShell 5.1 宿主执行 `stack-control.ps1 -Action start` 恢复（四组件 ready、HTTP 200）。
- 该栈控制脚本须由 5.1 宿主驱动：PS7 的 `ConvertFrom-Json` 会将 `business_instant` 转为 DateTime 致状态校验失败。
