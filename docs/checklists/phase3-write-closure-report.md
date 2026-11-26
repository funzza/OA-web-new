# Phase 3（T-0088）多角色隔离真写库闭环、跨账号流程五态、富文本零 `?token=` 与导出魔数实网验收报告

> **任务号**：`T-0088`（Phase 3 · Step 3.1）  
> **执行 Worktree**：`D:\hf-project\oa-worktrees\oa-web-phase3-T0088-T0091`（分支：`feat/phase3-T0088-T0091-acceptance`）  
> **实测日期**：2026-11-25（隔离验收栈模拟时刻：`2026-10-10T14:30:00+08:00`）  
> **隔离验收栈基线**：后端 `http://127.0.0.1:14930`（`/oa`，候选 `a577f72af912d8d96333417a13f234c65cc012cc`）、MySQL `127.0.0.1:13307`（库名 `oa_v2_realdata_uat_master_accept_20261011`）、专属 Redis `16381`、Blackhole `19021`、独立前端开发服 `http://localhost:5174`  
> **脱敏与合规声明**：本报告严禁包含任何账号口令、盐值、密码哈希、会话 Token、数据库连接串及真实员工 PII；本卡严格未修改任何 `src/**` 业务源码，未放宽任何断言掩盖实网缺陷。

---

## 一、执行总览与核心结论

- **14930 单会话原子实跑结果（终局轮）**：`tests/e2e/phase3/p3-multi-role-write-closure.spec.ts` 共 9 项用例，**8 passed / 1 failed（耗时 1.1m）**。
  - **8 项核心闭环全绿**：域 1 个人日程 CRUD + 弹窗重开零残留、域 2 财务费用科目 CRUD + 弹窗重开零残留、MF-2 跨账号流程五态全生命周期闭环、`<OaSensitiveText>` 屏幕/显隐/打印全生命周期、绩效 V2 配置/考评/汇总核心链路（含审批辅号跨角色考评路由）、P0 富文本真实 PNG 上传零 `?token=` 落库与跨账号零裂图、导出二进制魔数（XLS `D0 CF 11 E0`）与无 URL 凭据下载、辅助账号 `e2e_auto_staff` 低权隔离与安全主动登出守卫。
  - **1 项真实前端缺陷诚实曝光（`DEF-P3-001`）**：域 3 信息模板 `/info/mod` 全部 CRUD 写库、检索、编辑、预览读回、重开零残留与删除清理均已跑通并清理干净，但在列表/编辑态切换与富文本回填过程中稳定触发 `OaRichText` / `InfoModEditPanel` 未捕获 `pageerror`（`Can not get editor instance` + `Cannot resolve a DOM node from Slate node`），严格不放宽 `expectClean()` 断言，留交 `T-0091` 统一修复并回归复跑。
- **停栈态离线模式跳过验真**：`E2E_FORCE_OFFLINE='1'` 下实跑 `p3-multi-role-write-closure.spec.ts` → **9 skipped / 0 failed**（退出码 `0`）。
- **14930 隔离栈停栈与四端口释放复核**：`stack-control.ps1 -Action stop` 正常停止，`-Action status` 核验 `就绪: 否`，`14930 / 18096 / 16381 / 19021` 四专属端口监听状态均为 `NO`（共享 MySQL `13307` 与 MongoDB `27017` 未操作）。

---

## 二、D25.3 多角色隔离账号与基础设施验收摘要（脱敏）

1. **隔离库辅助账号与专属角色（零改动存量真实账号/角色/流程定义）**：
   - 公共归属：`ent_id = 1`、`org_id = 423836298366976`（有效活跃机构）、`state = 1`、`delete_mark = 0`、`lock_state = 0`、`curr_login_times = 0`、`user_type = 3`、`property = 2`、`chg_pwd_time = 2026-10-01 00:00:00`（相对隔离栈模拟时刻与当前时刻均 `< 90` 天，规避 `isTemporary = true`），用户名均不含 `"管理员"` 且非 `sys%` 前缀。
   - **低权普通员工 `e2e_auto_staff`**：`userId = 8800880000000001` / `staffId = 8800880000000001` / `roleId = 8800880000000001`（`role_type = 2`）；仅授基础门户/个人入口 2 条菜单，**管理菜单零命中核验 = 0**（不含 `/info/*`、`/bid/*`、`/project/*`、`/car/*`、`/system/*`、`/flow/*`、`/workflow/*`）。
   - **审批/考评辅号 `e2e_auto_approver`**：`userId = 8800880000000002` / `staffId = 8800880000000002` / `roleId = 8800880000000002`（`role_type = 2`）；授予流程中心大厅 + 绩效 V2 考评共 20 条完整祖先链菜单及 6 条流程按钮权限（`process:inst:finishTask`、`backDirect`、`toWfApply`、`cancelProcess`、`exportProc`、`urgeTask`）。
2. **MF-3 多角色会话基础设施加固**：
   - `tests/e2e/helpers/authSession.ts`：`ensureStage3Session` 命中 `memoryCache` 时执行 TTL + `isSessionAlive` 实活校验，并将 `isSessionAlive` 升级为受 `OAuth2Filter` 保护的 `GET /oa/sm/user/getCurrUser`（规避后端 `/sm/checkLogin` 配为 `anon` 忽略 Header `token` 的历史契约陷阱）；`seedSession` 对齐 Phase 2 12h TTL 信封且清理旧 `jwtToken`。
   - `tests/e2e/helpers/flowClosure.ts`：`loadFlowWfIdMap` 优先读取当前 `page` `localStorage` 中 `_SW_PRODUCTION_token`，缓存改为按 token 隔离且仅缓存非空映射。
   - `tests/e2e/helpers/multiRoleAuth.ts`（新建）：提供 `main` / `staff` / `approver` 物理隔离 `BrowserContext`（`createIsolatedRoleContext`）与主动登出硬守卫（`assertSafeAuxiliaryLogout` 对 `main` 强制抛错拦截）。

---

## 三、9 项 E2E 实网用例执行明细表

| 序号 | 覆盖 DoD 场景 | 用例名称与路由 | 终局结果 | 耗时 | 实测核心证据与清理状态 |
|---|---|---|---|---|---|
| 1 | DoD-2 域 1 CRUD | `/personal/index` 个人日程 CRUD 闭环与弹窗连续重开零残留 | **PASS** | 6.5s | 新增→检索→编辑→取消后重开新增断言空值零残留→修改→详情读回→删除清理；`schId=1538340706889728` 已删 |
| 2 | DoD-2 域 2 CRUD | `/financialManagement/ExpenseCategories` 费用科目 CRUD 闭环与重开零残留 | **PASS** | 4.3s | 动态分配未占用 4 位编码 `9899`，新增→树表读回→编辑→取消后重开新增断言编码/名称零残留→修改→删除清理；`code=9899` 已删 |
| 3 | DoD-2 域 3 CRUD | `/info/mod` 信息模板 CRUD 闭环、预览读回与重开零残留 | **FAIL（捕获真实前端缺陷 `DEF-P3-001`）** | 3.5s | 新增→检索→编辑→返回后点添加断言名称/描述/删除按钮零残留→修改→`/info/detail` 预览读回正文→删除清理全部走通（`infoModId=1538340745453568` 已删）；末尾 `probe.expectClean()` 捕获 6 条 wangEditor Slate `pageerror`，如实报红交 T-0091 |
| 4 | DoD-3 MF-2 跨账号五态 | `/flow/culture?bigCate=6&wfId=400510404100096`（企业文化，避开 `ReimburseApply`） | **PASS** | 24.4s | 双独立 `BrowserContext`（主账号 `Context A` ↔ `e2e_auto_approver` `Context B`）严格按序跑穿：① 发起人选 `[E2E-AUTO]审批辅号` 提交（`wfInstId=1538340776824832`）且审批人待办可见 → ② 发起人撤回 `toWfApply` 回到 `wfApply` 可编辑态验真且审批人待办消失 → ③ 发起人改备注重提且审批人可见最新字段 → ④ 审批人 `backDirect` 退回且发起人流程日志可见退回原因并可编辑 → ⑤ 发起人再提 + 审批人 `finishTask` 通过 → ⑥ 发起人 UI 撤销清理在途流转态（零归档残留） |
| 5 | DoD-3 敏感字段脱敏 | `<OaSensitiveText>` 屏幕掩码 / 显隐 / 打印明文全周期 | **PASS** | 2.5s | `/financialManagement/BankAccounts` 受隔离环境既有后端 32 字节密钥限制（`BD-580/LI-171`），自动切至 `/crm/rosterManage` 完成 4 段硬断言：默认含 `*` 掩码且 `aria-pressed="false"` → 点击 `.oa-sensitive-toggle` 显露 → 复位掩码且 DOM 无明文副本 → `emulateMedia('print')` + `beforeprint` 切明文且按钮 `display: none` → `afterprint` + `screen` 恢复掩码与按钮可见 |
| 6 | DoD-4 绩效 V2 链路 | 绩效 V2 配置/考评/汇总核心链路（含审批辅号跨角色考评） | **PASS** | 9.4s | 主账号巡检 `templates`（含「考核模板」↔「标准母版」只读切换）、`preflight`、`evaluator/score`、`my/report`、`summaries`、`results` 共 6 路由 + `e2e_auto_approver` 独立 Context 巡检 `evaluator/score`、`my/report`，遵守 `V2_DATA_LIMITED_ENDPOINTS` 诚实降级口径，零 `pageerror`、零正式周期写操作 |
| 7 | DoD-5 P0 富文本零 `?token=` | `/flow/culture` 真实合法 PNG 魔数上传 + 跨账号零裂图（`SEC-001 ~ SEC-008`） | **PASS** | 5.8s | 真实上传合法 PNG（魔数 `89 50 4E 47 0D 0A 1A 0A`）并提交 `wfInstId=1538340920348672`：抓包硬断言 POST 载荷 0 `?token=`/`&token=` 且含 `<img`；发起人与审批辅号跨账号打开 `/info/detail?wfInstId=1538340920348672` 响应 0 `?token=`/`&token=`，DOM `<img>` 均为 `/dlfile/` 无凭据路径且 `naturalWidth > 0`；测试后已撤销清理 |
| 8 | DoD-6 导出二进制魔数 | `/flow/index?type=1` → `GET /oa/process/inst/exportProc`（`downloadAndSaveBlob`） | **PASS** | 2.4s | 硬断言请求 URL 零 `token=`、请求头携带非空 `headers.token`、HTTP 200 且 `Content-Type` 非 `application/json`、响应字节头命中 XLS 魔数 `D0 CF 11 E0`（110,592 bytes） |
| 9 | MF-3 辅号隔离与安全登出 | `e2e_auto_staff` 低权访问、主账号登出拦截、辅号 UI 主动退出 | **PASS** | 2.8s | `e2e_auto_staff` 正常挂载 `/index/mfindex`；`assertSafeAuxiliaryLogout(..., 'main')` 强制抛错拦截；`e2e_auto_staff` 经 UI 真实登出跳 `/#/auth/login` 且清空本地 token；登出后经 `isSessionAlive` 验真主账号共享会话毫发无损 |

---

## 四、新发现前端实网缺陷清单（交 `T-0091` 统一修复，本卡未改 `src/**`）

### `DEF-P3-001`（P1）：`/info/mod` 信息模板编辑与卸载切换期间 `OaRichText` 抛出未捕获 wangEditor Slate `pageerror`

- **复现路由与操作**：`/info/mod`（`InfoModView.vue` + `InfoModEditPanel.vue` + `OaRichText.vue`），连续执行「添加模板并输入正文 → 保存返回列表 → 点击编辑回填 → 返回列表 → 再次点击添加/编辑」在多轮 14930 实跑中 **100% 稳定复现**（终局轮捕获 6 条未捕获 `pageerror`）。
- **异常现场（去敏原样）**：
  1. `Error: Can not get editor instance`（堆栈：`@wangeditor/editor-for-vue` `HTMLDocument` 全局选区事件监听器回调）；
  2. `Error: Cannot resolve a DOM node from Slate node: {"text":"[E2E-AUTO] 模板正文-..."}`（堆栈：`Object.toDOMNode` → `toDOMPoint` → `toDOMRange`）。
- **源码根因定位（只读核查）**：
  1. `src/modules/info/components/OaRichText.vue:108-129`：`watch(() => props.modelValue)` 在检测到内容差异时**同时**调用 `editor.setHtml(nextWangHtml)` 与写回 `innerValue.value = nextWangHtml`，而模板 `<Editor v-model="innerValue">` 内部监听 `innerValue` 变更会触发第二次 `editor.setHtml` 重写，破坏 Slate 选区与 DOM 节点映射；
  2. `src/modules/info/views/InfoModView.vue:72-83`：`onEdit` 先将 `isEdit.value = true` 挂载空白 `InfoModEditPanel` / `OaRichText`，待异步 `getInfoModApi` 返回后再整体替换 `currRowMod.value`，直接放大上述双写重入；
  3. `src/modules/info/components/OaRichText.vue:144-150`：`v-if="!isEdit" / v-else` 切换卸载时，若焦点尚在编辑区内，销毁前未先 `editor.blur()` / 清理浏览器 Selection，导致 `document` `selectionchange` 异步落到已销毁实例并抛出 `Can not get editor instance`。
- **对 `T-0091` 的修复与回归建议**：
  - 在 `OaRichText.vue`（并同步排查 `RichEditorWidget.vue`）消除 `editor.setHtml` 与 `v-model="innerValue"` 双重驱动，并在 `onBeforeUnmount` 销毁前先安全失焦/清空选区；`InfoModView.vue` `onEdit` 宜在拉取完详情或用 `:key` 稳定生命周期后再渲染编辑面板；
  - 修复后在 `T-0091` 复跑 `tests/e2e/phase3/p3-multi-role-write-closure.spec.ts` 用例 3，确认 `pageErrors = []` 达到 9/9 全绿。

---

## 五、`[E2E-DATA-LIMIT]` 隔离库数据边界与后端观察项

| 类别 | 接口 / 路由 | 现象与根因 | 处置口径 |
|---|---|---|---|
| 已有后端限制（`BD-580 / LI-171`） | `POST /oa/bankAccount/pageAccounts`（`/financialManagement/BankAccounts`） | 隔离环境 AES 密钥长度不足 32 字节，后端 `BankAccountsServiceImpl.java:110` 抛 `IllegalArgumentException: 密钥必须为 32 字节长度` 返回非 0 code | 前端按 `DEFECT-02` 安全降级无 `pageerror`；`<OaSensitiveText>` 实测改在 `/crm/rosterManage`（131 条真数据）完成全量 4 段硬断言 |
| 新发现后端契约特性 | `GET /oa/sm/checkLogin`（`ShiroConfig.java:64`、`SysLoginController.java:258-271`） | `/sm/checkLogin` 配置为 `anon` 绕过 `OAuth2Filter`，不读取请求头 `token`，仅读 Shiro Cookie Session Subject；无 Session Cookie 时恒返 `Result.success(false)` | 本卡 Slice A 已将 `tests/e2e/helpers/authSession.ts` 的 `isSessionAlive` 切至受 `OAuth2Filter` 保护的 `GET /oa/sm/user/getCurrUser`；供后续阶段统一遵循 |
| 已有后端日志告警（`BD-201`） | `GET /oa/process/inst/exportProc` | 写出 XLS 二进制流后仍返回 `Result` 触发后端日志 `HttpMessageNotWritableException`，但 HTTP 200 与完整 110,592 字节 XLS 二进制流正常到达浏览器 | 仅作后端既有问题记录，不改后端 |
| 既有绩效数据范围限制 | `/performance/my/report` 等（`V2_DATA_LIMITED_ENDPOINTS`） | 隔离库主账号无员工绑定或无开放自评任务时后端返回 `PERF_FORBIDDEN` / 业务拒绝 | 按 `tests/e2e/helpers/perfV2.ts` 既定诚实降级口径核验零 `pageerror` |

---

## 六、`[E2E-AUTO]` 数据落库与清理台账（含 `T-0091` 清场基线）

### 6.1 本卡实跑写入且已当场清理完毕的主键清单

| 轮次 | 业务表 / 模块 | 主键 / 标识 | 清理方式 | 状态 |
|---|---|---|---|---|
| 终局轮 | `stm_schedule_info`（个人日程） | `schId = 1538340706889728` | 页面删除按钮 → `GET /busi/index/removeSchedule` | **已清理** |
| 终局轮 | `expense_category`（费用科目） | `code = 9899` | 页面删除按钮 → `POST /expenseCategories/delete` | **已清理** |
| 终局轮 | `def_info_mod`（信息模板） | `infoModId = 1538340745453568` | 页面删除按钮 → `POST /busi/info/removeMod` | **已清理** |
| 终局轮 | `inst_wf_info` / `stm_info`（五态流程） | `wfInstId = 1538340776824832` | 发起人 UI 撤销按钮 → `POST /process/inst/cancelProcess` | **已清理** |
| 终局轮 | `inst_wf_info` / `stm_info`（富文本 PNG 流程） | `wfInstId = 1538340920348672` | `finally` 撤销清理 → `POST /process/inst/cancelProcess` | **已清理** |
| 前置调试轮次 | `expense_category` / `def_info_mod` / `stm_schedule_info` / `inst_wf_info` | `code=9899`、`infoModId=1538330927480832` / `1538333418115072` / `1538335467376640`、`schId=1538333376851968` / `1538335426039808`、`wfInstId=1538333451870208` / `1538333608960000` / `1538335501275136` / `1538335678156800` | 同上当场删除/撤销清理 | **已清理** |

### 6.2 待 `T-0091` 统一清场与基线对照清单

- **本卡新增单节点办结归档待清理 `wfInstId`**：**0 条**（企业文化通过首步审批后停留在并行在途节点 `isH = 0`，均已于本卡当场撤销清理）。
- **用例 4 富文本 PNG 上传文件登记（随 `T-0091` 清场删除 `sm_file` 与物理文件）**：后端无受控附件删除接口（`GET /deleteFile` 属 `SEC-059` 待下线端点，严禁调用），用例 4 上传的 `[E2E-AUTO]zero-token-<tag>.png` 已在日志输出 `[E2E-UPLOADED-FILE] spec=p3-multi-role-write-closure fileId=<id> fileName=... relaPath=<相对路径>`（仅 `POST /oa/upload` 响应的 `fileId` 与相对存储路径），随 `T-0091` 统一清场删除对应 `sm_file` 行与物理文件。
- **清理闭环加固说明**：用例 4 现于流程撤销 `cancelProcess` 之外同步对 `GET /busi/info/info` 读回的 `infoId` 执行 `POST /busi/info/removeInfo`，并强断言 `cancelOk === true` 与 `removeInfoOk === true`；域 1/2/3 与 `2A` 的 `finally` 兜底清理失败一律抛错（不再 `.catch(() => undefined)` 吞错），主异常与清理失败聚合上报。
- **本卡落地的多角色隔离账号/角色（供 `T-0089` / `T-0090` 复用，于 `T-0091` 按规程收口）**：
  - `e2e_auto_staff`：`userId/staffId/roleId = 8800880000000001`（`sm_role_menu.seq_id = 8800880000001001..1002`）
  - `e2e_auto_approver`：`userId/staffId/roleId = 8800880000000002`（`sm_role_menu.seq_id = 8800880000002001..2026`）
- **历史存量与豁免基线（建号前由 13307 只读盘点）**：
  - 历史豁免项：`wfInstId = 1537304693055488`（仍在 `inst_wf_info` 在途，`wf_id = 1344314817044480`）；
  - 前置 `[E2E-AUTO]` 残余基线：`inst_wf_info = 6`、`his_wf_info = 47`、`stm_info = 16`、`def_info_mod = 1`、`stm_schedule_info = 0`、`expense_category = 0`、`def_goodsbase_info = 0`。

---

## 七、离线跳过验真、静态门禁与停栈复核结论

- **停栈态离线模式跳过验真（`E2E_FORCE_OFFLINE='1'`）**：`9 skipped / 0 failed`（退出码 `0`）。
- **全量八段 `pnpm verify`（离线零后端依赖）**：`typecheck` / `lint`（0 errors） / `format:check` / `check:colors`（1523 文件） / `check:hardening`（1951 文件） / `check:anchors`（1496 源码） / `test:unit`（`417 passed / 6670 passed`） / `build:vite` 八段退出码全 `0`。
- **边界与行数核查**：变更文件严格限定于 `tests/e2e/helpers/{authSession,flowClosure,multiRoleAuth}.ts`、`tests/e2e/phase3/{p3-write-helpers,p3-crud-helpers,p3-multi-role-write-closure.spec}.ts` 与本报告，`src/**`（含 `src/components.d.ts`）零变更；本卡三份 `.ts` 有效行数分别为 `p3-write-helpers.ts` 398 行、`p3-crud-helpers.ts` 286 行、`p3-multi-role-write-closure.spec.ts` 378 行，全部严格 `<= 400` 行。
