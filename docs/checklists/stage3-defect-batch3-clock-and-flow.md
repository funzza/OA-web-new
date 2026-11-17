# T-0059 阶段 3 真机消缺（三）核对表：跨日单测时钟加固、D25.2 菜单补授与 /flow/news 富文本写库闭环（DEFECT-05）

> **任务号**：T-0059（阶段 3 实机验收消缺收口，与 T-0057 / T-0058 正交并行）
> **任务分支**：`feat/T-0059-unit-clock-and-flow-closure` ｜ **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0059`
> **旧前端基准 commit**：`76d3468578c79a71bf2c14c58f364049fc76109a`（只读参照 `D:\hf-project\oa\frontend`，严禁修改）
> **打勾口径**（D22）：以"对照旧源码 / 实测真实响应"为打勾标准；数据前置受限等环境限制条目如实记录，不伪造。
> **安全口径**：本文与全部改动不含任何账号、密码、token、盐值、哈希或连接串明文（D19 / D25 / D25.1 / D25.2）。

---

## 一、跨日单测时钟加固（任务卡 §3.1）

### 1.1 三处已复现失败（main 上因跨零点 2026-11-16 → 2026-11-17 漂移）

| # | 文件 | 行（修复前） | 失败断言 | 漂移原因 | 修复方式 | 结果 |
|---|---|---|---|---|---|---|
| 1 | `tests/unit/modules/flow/hr-attendance/resumption-return.spec.ts` | 502 | `payload.resumptionFromLeave.applyDate` 期望 `new Date(2026, 10, 16).getTime()` | 新建态默认 `applyDate = formatDateStr(new Date())`（`useResumptionFromLeaveForm.ts:293`，复刻旧 `util.getNowDate()`），硬编码"昨天" | `销假流程视图` describe 增补 `beforeEach`：`vi.useFakeTimers({ toFake: ['Date'] })` + `vi.setSystemTime(new Date(2026, 10, 16, 10, 0, 0))`，`afterEach`：`vi.useRealTimers()` | 已勾对 |
| 2 | `tests/unit/modules/flow/hr-attendance/unusual-overtime.spec.ts` | 510 | 新建态 `vm.form.applyDate` 期望 `'2026-11-16'` | 同上（`useAttendanceUnusualForm.ts:321`） | `视图：考勤异常申诉` describe 增补同一固定时钟 | 已勾对 |
| 3 | `tests/unit/modules/flow/hr-attendance/unusual-overtime.spec.ts` | 695 | 新建态 `vm.form.applyDate` 期望 `'2026-11-16'` | 同上（`useWorkOvertimeForm.ts:359`） | `视图：加班申请` describe 增补同一固定时钟 | 已勾对 |

- 修复口径对齐同目录标准做法 `travel-out.spec.ts:729-737`（`toFake: ['Date']` 仅伪造 Date，`setTimeout` 保持真实，`flushPromises` 微任务等待无死锁；已实证 57/57 通过）。
- 复现与回归实证：修复前 `pnpm vitest run` 两文件 3 failed / 54 passed；修复后 57 passed / 0 failed。

### 1.2 全仓单测跨日/跨月时钟漂移隐患排查（非兄弟卡目录）

排查方法：对 `tests/unit/` 全目录（256 个 spec 文件）检索 `'2026-11-17'`、`'2026-11-'`、`new Date(2026, 10, 16)`、`new Date()`、`.applyDate).toBe`、`.clockDate).toBe` 等模式，逐处判定"当天默认值断言 / 固定输入值 / 编辑态 mock / 动态相对计算"四类，排除任务卡指名的兄弟卡目录（`stat`、`performance-v2-eval`、`financial`、`project-bid`）。

| 排查对象 | 结论 | 依据 |
|---|---|---|
| `travel-out.spec.ts` 全部 `'2026-11-16'` / `'2026-11-17'` 命中 | 安全：或为固定 mock 数据，或所在 describe 已有 `useFakeTimers({ toFake: ['Date'] })` + `setSystemTime(2026-11-16 10:00)`（`:731-736`），且覆盖该 describe 全部用例（含 `:861`/`:900` 当天默认值断言） | 文件实测 |
| `unusual-overtime.spec.ts` 其余 `'2026-11-16'` 命中（`:88/108/240-273/355-463/487/529/703-804`） | 安全：表单工厂固定输入、纯函数显式入参、编辑态 API mock 回填值，均与真实时钟无关 | 逐处上下文核对 |
| `resumption-return.spec.ts` 其余命中（`:225/251/275/301/314/354/557/842`） | 安全：同上（纯函数入参与编辑态 mock） | 同上 |
| `admin-seal-licence/licence-flows.spec.ts:394/442/474`、`seal-common-flows.spec.ts:208/293` | 安全：载荷构造函数的固定 form 输入 | 同上 |
| `fin-expense/privatecar-performance.spec.ts:252/264/298/312`、`constructor-expense.spec.ts:560/580/623/708/711` | 安全：显式赋值入参与详情态 mock 回填 | 同上 |
| `admin-general/car-flows.spec.ts:613`、`tool-purchase-flows.spec.ts:450`、`finpay-stay-flows.spec.ts:435/749`、`hotel-board-expense.spec.ts:498/539` 的 `'2026-01-01'` | 安全：详情态 mock（`applyDate: 1767225600000`）经 `formatDateStr` 回填，非当天默认值 | 同上 |
| `admin-general-pure.spec.ts:55-61`（`buildNowDate`） | 安全：期望值由 `new Date()` 动态计算，与时钟解耦 | 同上 |
| `ent-config-views.spec.ts:967-968`（`CALENDAR_YEAR = new Date().getFullYear()`） | 安全：动态年份口径 | 同上 |
| `signature-views.spec.ts:789`、`performance-v1`、`performance-shared` 等 `new Date()` 命中 | 安全：相对日期动态计算（且 `performance-*` 属兄弟卡目录，仅确认无新增硬编码当天断言） | 同上 |
| 兄弟卡目录（`stat` / `performance-v2-eval` / `financial` / `project-bid`） | 未发现硬编码当天日期断言（`useStatDateRange.spec.ts` 已自带 `setSystemTime` 跨年用例）；按任务卡不在本卡范围 | 检索实证 |

**结论**：除 3 处已修复失败外，非兄弟卡目录无其他硬编码"当天"日期的脆弱断言；加固后相关套件与真实系统日期完全解耦（任意日期运行结果一致）。

---

## 二、D25.2 菜单补授（任务卡 §3.2，仅限本机 127.0.0.1:13307 专属隔离库）

### 2.1 安全规程执行

| 规程项 | 执行情况 |
|---|---|
| JDBC 身份硬校验 | 内存解析 `v2-master-local-acceptance-20261011\conf\application-dev.yml`，正则提取 `url/username/password`；断言 host 严格 `127.0.0.1`、port 严格 `13307`、schema 严格 `oa_v2_realdata_uat_master_accept_20261011`，不符立即中止（每次运行均通过） |
| 凭据传递 | 临时 `--defaults-extra-file`（`[client]` 段，`$env:TEMP` 随机 GUID 目录），`finally` 块立即递归删除；全程零账号/密码/盐值/哈希/连接串输出（脚本纯 ASCII，中文经 UNHEX 传递，规避 PS 5.1 ANSI 乱码） |
| 预留号段 | `menu_id 99005901..99005905`（用 3 个）、`seq_id 99005901..99005920`（用 6 个）；补授前查询确认三段全空闲，无冲突 |
| 事务与幂等 | 单事务 `START TRANSACTION … COMMIT`；全部 `INSERT … ON DUPLICATE KEY UPDATE`，重复执行结果一致 |

### 2.2 补授前库房勘查（实测）

| 项 | 实测值 |
|---|---|
| 3 条目标 `menu_url`（`/flow/stateOutApply`、`/flow/financialInvitationApply`、`/flow/ConstructorLicenceExpense`，两种前缀口径都查） | `sm_menu` 中均不存在 → 需插入 |
| 测试账号 | `user_id=399010258685952`，`user_name=内部系统管理员`（含"管理员"→ `/sm/menu/nav` 走 `getUserMenuList` → **`sm_user_menu`** 分支，`SysMenuController.java:54-55`）；`ent_id=1`；账号既有 321 条 `sm_user_menu` 授权全部 `ent_id=1` |
| 父菜单 | `394448421060608`「流程」（`menu_code=wf`，`upper_menu_id=0`，`is_leaf=0`，`state=1`），已在账号 `sm_user_menu` 中授权（`seq_id=639693707030528`）→ 父链齐备，无需新增父链行 |
| 账号角色 | `sm_user_role` 无该账号记录；`sm_role` 存在 `399010258702336`「系统管理员角色」（`ent_id=1`，`state=1`，6 个用户持有）→ 按任务卡"及关联 sm_role_menu"同步补授 |
| 按钮权限 | 3 张目标视图（`StateOutApplyView` / `financialInvitationApply` / `ConstructorLicenceExpense`）源码无 `v-permission` / `hasPermission` 使用 → 无需 `menu_type=2` 按钮菜单 |

### 2.3 补授落库结果（POST 校验实证）

| 表 | 行 | 关键字段 |
|---|---|---|
| `sm_menu` | 3 条（`menu_id` 99005901/02/03） | 入退宿申请 / 请款单申请 / 建造师证照费用审批；`menu_url`=`/flow/stateOutApply`、`/flow/financialInvitationApply`、`/flow/ConstructorLicenceExpense`；`upper_menu_id=394448421060608`；`menu_type=1`、`is_leaf=1`、`state=1`；`sort` 100/101/102；`menu_desc` 记 `T-0059 D25.2 补授` |
| `sm_user_menu` | 3 条（`seq_id` 99005901/02/03） | `user_id=399010258685952`，`ent_id=1`，与父链（`seq_id=639693707030528`）共同构成完整授权链 |
| `sm_role_menu` | 3 条（`seq_id` 99005904/05/06） | `role_id=399010258702336`（ent 1 系统管理员角色），`ent_id=1` |

生效校验（SQL 实证）：账号在父菜单下的可见启用菜单由 11 条增至 14 条，新增即上述 3 条。

---

## 三、DEFECT-05 修正与 /flow/news 富文本写库闭环（任务卡 §3.3）

### 3.1 根因与修复

| 项 | 内容 |
|---|---|
| 根因 | `RichEditorWidget.vue` 基于 `@wangeditor/editor-for-vue@5.1.12`（wangEditor **v5**），可编辑区 DOM 为 `.w-e-text-container [contenteditable="true"]`（`data-slate-editor`）；旧 spec 定位的 `.w-e-text` 是 **v4** 旧类名，永不命中（toolbar 已渲染即证明 `editorInstance` 创建完毕，编辑区实际存在——主控已核实库源码口径） |
| 修复 | `tests/e2e/stage3/layer4-flow-write-closure.spec.ts`：移除 `DEFECT-05` 的 `test.fail` 标注；改用 `.w-e-text-container [contenteditable="true"]` 定位；新增"可见"断言与"高度 > 80px"断言（`RichEditorWidget height=500`）；点击并 `pressSequentially('[E2E-AUTO] 信息内容巡检')`；新增输入落定断言（编辑区 `toContainText` 正文） |
| 真机结果 | 编辑区可见、高度 > 80px、输入落定均通过（测试走到提交步即证明）；`test.fail` 移除后无"Expected to fail, but passed" |

### 3.2 写库闭环与数据前置受限（先实测真实响应，后如实分支）

| 表单 | 保存/提交端点 | 真机响应 | 处置 |
|---|---|---|---|
| /flow/news 公司新闻 | `POST /busi/info/submit` | HTTP 200 / **code=-1** | 数据前置受限分支（见下） |
| /flow/stateOutApply 入退宿申请 | `POST /busi/stay/save` | HTTP 200 / **code=-1** | 数据前置受限分支 |
| /flow/financialInvitationApply 请款单申请 | `POST /busi/finPay/save` | HTTP 200 / **code=-1** | 数据前置受限分支 |
| /flow/ConstructorLicenceExpense 建造师证照费用审批 | `POST /busi/constructorLicenceCost/save` | HTTP 200 / **code=-1** | 数据前置受限分支 |

- **根因实证（后端日志 + 库表 + 源码三方印证）**：`spring.log` 中 4 个端点在本次 E2E 窗口（11:59～12:00）均抛 `java.lang.NullPointerException at InstWfInfoServiceImpl.doAdd(InstWfInfoServiceImpl.java:170)`（调用方分别为 `StmStayApplyServiceImpl.doSave:70`、`StmFinPayServiceImpl.doSave:84`、`ConstructorLicenceCostController.save:23`、`StmInfoServiceImpl.doSave:95`）；源码 `doAdd`（`InstWfInfoServiceImpl.java:153,170`）对 `defWfInfoService.findById(wfId)` 返回 null 直接 `getWfCode()` NPE。前端新建态直开（无 `?wfId=`）时 `form.wfId` 为空串（如 `usePublishInfoForm.ts:211`、`useAttendanceUnusualForm.ts:232`），隔离库 `def_wf_info` 虽有 366 条定义（含 `finpay` / `constructorLicenceCost` / `info` 等 `wf_code` 行，`stay` 则完全无定义行），但前端直开路径不发送 wfId、真实用户须经 `/flow/new`（`FlowNewView.vue:39-41` 以 `listFlowCateApi` 数据拼 `?wfId=`）进入——属**隔离环境数据前置受限**，与 T-0056 已接受的 `unusual` / `bidproject` / `projectFundsApply` / `finexpense` 完全同签名（T-0056 报告 §五/§六 已文档化），本项目不改后端。
- **处置**：3 处保存与 1 处提交按任务卡 §3.3 授权改用同文件 `unusual`/`bidproject` 已验证的数据前置受限分支（`saveAndGetInstId(..., true)` / `submitAndGetInstId(..., true)`，共享助手 `flowClosure.ts` 的 `submitAndGetInstId` 增补可选容忍参数，默认 false 不影响既有严格调用），`code=-1` 时 `console.warn('[E2E-DATA-LIMIT] …')` 登记并以 `probe.expectClean({ allowedNonZeroEndpoints: [...] })` 收尾，零伪造。
- **def_wf_info 数据佐证**：`stay` 无任何定义行；`finPay`（库内为 `finpay`，大小写不敏感排序规则命中）、`constructorLicenceCost`、`info` 有定义行但均非前端直开路径可解析（wfId 为空）——全部按数据前置受限如实记录。

---

## 四、3 张流程表单穿透实测（任务卡 §3.3 / §6.2）

| 用例 | spec | 结果 |
|---|---|---|
| 挂载巡检：`/flow/financialInvitationApply` | `layer4-flow-forms-part3.spec.ts` | **passed**（真实 mounted：填写中徽标、默认值回填、三页签、文档标题、空表单提交拦截、项目弹窗 200/0；不再是 noauth 早退） |
| 挂载巡检：`/flow/stateOutApply` | `layer4-flow-forms-part3.spec.ts` | **passed**（同上，真实 mounted） |
| 写库闭环：`/flow/stateOutApply` | `layer4-flow-write-closure.spec.ts` | **passed**（填写 → 保存 code=-1 数据前置受限分支收尾） |
| 写库闭环：`/flow/financialInvitationApply` | `layer4-flow-write-closure.spec.ts` | **passed**（选项目 → 填写 → 保存 code=-1 数据前置受限分支收尾） |
| 写库闭环：`/flow/ConstructorLicenceExpense` | `layer4-flow-write-closure-part2.spec.ts` | **passed**（填写 → 保存 code=-1 数据前置受限分支收尾） |
| 写库闭环：`/flow/news` | `layer4-flow-write-closure.spec.ts` | **passed**（DEFECT-05 修复后富文本填写落定 → 提交 code=-1 数据前置受限分支收尾） |
| 其余 19 条（holiday/unusual/usecarapply/bidproject/projectFundsApply/finexpense 等既有口径） | 同上 | **passed**（与 T-0056 文档化口径一致：字典空 / code=-1 数据前置受限） |

- `layer4-flow-forms-part3.spec.ts` 解锁后无需微调（两张表单真实 mounted 且全断言通过，`noauth` 分支代码保留为授权回退时的安全兜底）；**未触碰** `layer4-flow-forms-part4.spec.ts`（归 T-0058）。
- 真机运行互斥规程：两次实跑前均确认 `127.0.0.1:5174` 空闲，以 `$env:CI='1'` 独占本 worktree Vite dev server（`reuseExistingServer=false`，跑完自动关闭）；全程未调用 `/sm/logout`。

---

## 五、验证命令与结果（任务卡 §7）

| 命令 | 结果 |
|---|---|
| `pnpm install --frozen-lockfile`（worktree） | exit 0 |
| `pnpm verify`（六段：typecheck / lint / format:check / check:colors / test:unit / build） | 见第六节最终轮结果 |
| `$env:CI='1'; pnpm exec playwright test <三份定向 spec>` | **25 passed / 0 failed（1.6m），exit 0**（首轮 4 failed → 数据前置受限分支修订后复跑全绿） |
| `$env:E2E_FORCE_OFFLINE='1'; pnpm exec playwright test <write-closure + part2>` | 10 skipped，exit 0（离线安全跳过，D19） |

## 六、最终 pnpm verify 全量结果

| 段 | 结果 |
|---|---|
| typecheck（vue-tsc -b） | exit 0 |
| lint（eslint .） | exit 0 |
| format:check（prettier --check .） | exit 0 |
| check:colors | exit 0 |
| test:unit（vitest run） | exit 0 |
| build（vue-tsc -b && vite build） | exit 0 |
| **合计** | **六段 100% exit 0** |

## 七、遗留事项与上报

1. **无关脏改动（保留现场）**：主工作区 `D:\hf-project\oa\oa-web` 有未跟踪文件 `daily-report-20261116.txt`（与本任务无关，未清理、未提交）。
2. **环境观察（不影响本卡结论）**：`stack-control.ps1 -Action status` 在 pwsh 7.6.9 下因 `ConvertFrom-Json` 将 ISO 日期串转换为 DateTime 导致 `Assert-Instant` 误失败（只读仓库，未触碰）；已改用 HTTP 探针实证隔离栈健康（`127.0.0.1:14930/oa/sm/checkLogin` 200、监听 PID 与 `stack.state.json` 一致）。
3. **后端数据前置受限清单（不在本项目改后端，建议 Owner 知悉）**：隔离库对 4 张表单的流程定义解析链不完整（`stay` 无 `def_wf_info` 定义；前端新建态直开不发送 wfId），致 `doAdd:170` NPE；与 T-0056 §六 第 4 条同类。若后续需要完整写库闭环，需由 Owner 决定是否在隔离库补流程定义/走 `/flow/new` 带 wfId 的真实入口路径（超出本卡授权范围）。
4. **未验证说明**：3 张解锁表单与 /flow/news 的"保存→详情读回→撤销"完整闭环因上述后端数据前置受限未执行（如实走文档化分支）；其余 E2E 断言（挂载、默认值、探针健康度、富文本填写）均真实通过。
