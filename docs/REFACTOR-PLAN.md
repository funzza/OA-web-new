# OA 网页前端上线前深度梳理与缺陷清剿收官规划（REFACTOR-PLAN）

> **编制时间**：2026-11-18 ｜ **最新更新**：2026-11-22 ｜ **当前代码基线**：`main` @ `0615521`（未 `git push`）
> **当前阶段结论**：**Stage 1～6 已 100% 收官完成**——Stage 1～3 流程与底座加固、Stage 4 绩效 3 分支（S4-1～S4-3）、Stage 5 全部 9 卡（`T-0062`～`T-0070`）及 **Stage 6 终极收官（`T-0071` 永久门禁固化 + `T-0073` 4 项 E2E 回归修复 + `T-0072` 双构建与 `14930` 全量真机 E2E 总回归）** 均已严审验证通过；七段 `pnpm verify`（313 单测文件 / 5,806 用例、`check:hardening` 1,394 文件零违规）、`/next/` 灰度构建（811 文件 / 7,822,434 字节）与 `14930` 全量真机 E2E（22 spec / 349 passed）100% 绿灯，详见证据报告 `docs/checklists/stage6-final-regression.md`。

---

## 一、 当前真实进度基线（截至 `main` @ `f757cbe`）

### 1. 已严审合入 `main` 的范围（Stage 1 ～ Stage 3，100% 完成）
- **提交范围**：`ddb4b1c` ～ `f757cbe`（共 10 个 commit，改动 401 个文件，`+11,825 / -5,684` 行）。
- **已闭环业务域**：
  1. **全部 77 张非暂缓在用流程表单**（报销与财务费用 `flow/reimburse` + `flow/fin-expense`、行政印章证照 `flow/admin-seal-licence`、行政通用 `flow/admin-general`、信息发布 `flow/publish-info`、工程与投标 `flow/project-bid`、人事考勤与请假 `flow/holiday` + `flow/hr-attendance` + `flow/hr-staff`）；
  2. **流程大厅与引擎表单配置全域**（`flow/center`、`flow/engine-manage`、`flow/fm-config`）；
  3. **证照管理全域**（`licence`）与 **绩效 V2 考评域**（`performance-v2-eval`）；
  4. **公共安全与渲染底座**（`sanitizeHtml.ts` 零依赖富文本净化、`VFormJsonRenderer` 双向绑定与回填、`print.scss` 打印截断修复、公共选人/选部门弹窗挂载修复）。
- **基线门禁状态**：`main` 上 `pnpm verify` 六段全绿（0 error，265 单测文件 / 5,158 用例通过），`pnpm build:gray`（`/next/`）构建通过；上述已加固区域伪类型与 `:append-to-body="false"` 已全部清零。

### 2. 前期抽检暴露出的五大共性病灶（后续 Stage 4/5 必查靶心）
1. **伪类型掩盖真实契约错误**：大量 `Record<string, unknown>`、`[key: string]: unknown`、`as unknown as` 让编译器失明，掩盖了 `http.get` 误套双层 `{ params }`、子组件事件名错配、提交静默丢字段等 P0 缺陷。
2. **后端 `Jackson2Object` 全局 `null -> ""` 隐形杀手**：后端将 JSON 中的 `null` 统一输出为 `""`，前端裸用 `Number(val)` 把空值变 `0`、裸用 `val ?? default` 失效，污染数值、枚举和下拉回填。
3. **`:append-to-body="false"` 致切路由白屏锁死**：页面内联挂载弹窗在 SPA 切换路由卸载时触发 Element Plus `parentNode` 空指针异常，锁死 `<router-view />`。
4. **弹窗重开与路由参数切换残留脏状态**：局部 `Object.assign` 未清空上一条记录的主键 ID、明细行或附件，导致“新增变覆盖”或数据串单。
5. **未净化动态 `v-html`**：直接渲染富文本存在 XSS 风险（须统一走 `sanitizeHtml`）。

---

## 二、 双轨推进策略与协作工作流

```mermaid
flowchart LR
    subgraph Track1["轨道一：内部严审快收（Stage 4 现成 WIP 分支）"]
      S4["3 条本地 wip/stage4-* 分支\n（247 文件已改完，弱类型=0）"] --> R4["内部 Reviewer 三方穿透复核\n+ 跑通 pnpm verify"]
      R4 -- PASS / 微调闭环 --> M4["依次合入 main"]
    end

    subgraph Track2["轨道二：主控精卡 + 外部 Worker 3-Subagent + 内部铁门禁（Stage 5）"]
      C["主控会话（Controller）\n编制细颗粒度 T-0062~T-0070"] --> W["外部执行 Agent（Worker）\n独立 Worktree · 主 Agent 不写代码"]
      W --> P1["第一拍：最多 3 个 Slice-Coder\n正交分片并发编码+单测"]
      P1 --> P2["第二拍：全新只读 Self-Auditor\n硬指标脚本 + pnpm verify + 打假自检"]
      P2 -- "[READY_FOR_REVIEW]" --> RV["内部审查会话（Reviewer）\n三方 Java/旧前端穿透核查"]
      RV -- "[FAIL] 必改清单" --> W
      RV -- "[PASS] 绑定40位HEAD" --> MG["Squash 合入 main\n每完一域跑 14930 E2E 卡点"]
    end
```

- **角色与规程文件**：
  - 全局规则与五大必查铁律：`AGENTS.md`
  - 主控出卡规范：`docs/roles/controller.md`
  - 外部 Worker 两拍 3-Subagent 执行规程：`docs/roles/worker.md`
  - 内部 Reviewer 穿透打假与零容忍退回规程：`docs/roles/reviewer.md`

---

## 三、 Stage 4 收口计划：3 条封存绩效分支复核合入（轨道一）

昨晚 Swarm 已完成剩余 3 个绩效切片的代码重构并封存于本地分支（均基于 `e89cc08` 切出，**三分支修改文件两两交集为 `0`**，且目录内 469 处弱类型与内联弹窗已全部清零），仅缺独立 `Reviewer` 三方穿透复核与合入回归：

| 顺序 | 本地封存分支 | 当前 HEAD | 覆盖范围 | 改动文件数 | 待办动作 |
|---:|---|---|---|---:|---|
| **S4-1** | `wip/stage4-perf-v1-shared` | `5f9eba4` | `src/modules/{performance-v1,performance-shared}` + `src/api/performance-v1` | 68 | 挂载临时检出 worktree → 内部 `Reviewer` 按 `reviewer.md` 对照后端绩效接口与旧前端复核 + 实跑 `pnpm verify` → 合入 `main` |
| **S4-2** | `wip/stage4-perf-v2-hr` | `4cfc563` | `src/modules/performance-v2-hr` + `src/api/performance-v2-hr` | 62 | 同上独立穿透复核 + 实跑 `pnpm verify` → 合入 `main` |
| **S4-3** | `wip/stage4-perf-v2-settings` | `2fd0da5` | `src/modules/performance-v2-settings` + `src/api/performance-v2-settings` | 117 | 同上独立穿透复核 + 实跑 `pnpm verify` → 合入 `main`；清理 `wip/stage4-*` 与 `swarm-*` 历史临时分支，并做一轮 `14930` 绩效域 E2E 验证 |

> **并行说明**：由于 Stage 4 仅涉及 `performance-*` 目录，与下表 Stage 5 的全部 9 张任务卡**物理文件 100% 零交集**，因此轨道一（内部复核合入 Stage 4）与轨道二（向外部 Worker 派发 Stage 5 任务卡）**可同时推进、互不阻塞**！

---

## 四、 Stage 5 拆卡路线图：19 个常规管理模块清剿总表（轨道二，`T-0062` ～ `T-0070`）

全仓剩余 19 个常规业务模块 + 18 个 API 子目录（共 **500 个源文件 / 102,593 行代码**；实测存量：**605 处伪类型/强转**、**66 处 `:append-to-body="false"`**、**3 处未净化 `v-html`**）按目录正交性拆分为 **4 个战役批次、共 9 张标准任务卡**。

每张卡规模严格控制在 **39～74 个文件**，且卡内均已预设好互不重叠的 `Slice A / B / C` 三分片，可直接喂给外部 Worker 启动 3-Subagent 并发编码：

### Batch 5A：门户、个人、信息公告与系统管理域（2 张卡，物理正交可并行）

| 任务号 | 卡片名称 | 严格独占文件范围（`src/`） | 卡内 3-Subagent 正交分片预设 | 基线指标（文件 / 弱类型 / 内联弹窗 / 裸 v-html） |
|---|---|---|---|---|
| **`T-0062`** | 门户认证、个人中心、资料委托与信息公告加固 | `src/modules/{auth,home,personal,info,profile-entrust}` + `src/api/{home,msg,info,profile-entrust}` | **Slice A**：`auth` + `home` + `personal` 及 `api/{home,msg}`（27 文件）<br>**Slice B**：`info` + `api/info`（20 文件，**必改 `InfoDetailView.vue:108,120,140` 3 处 `sanitizeHtml`**）<br>**Slice C**：`profile-entrust` + `api/profile-entrust`（11 文件，清零 6 处内联弹窗） | 58 文件 / 69 弱类型 / 7 内联弹窗 / 3 裸 `v-html` |
| **`T-0063`** | 系统管理全域（用户/组织/角色权限/菜单/字典）加固 | `src/modules/system` + `src/api/{sys,system,file}` | **Slice A**：`system` 下用户、组织机构、岗位、日志、日历子域 + `api/system`<br>**Slice B**：`system` 下菜单、角色授权（`role-auth`）、字典配置子域 + `api/sys`<br>**Slice C**：`api/file` 及系统模块公共弹窗组件（清零 9 处内联弹窗，核对 `LI-056~058` 保真） | 74 文件 / 95 弱类型 / 9 内联弹窗 / 0 裸 `v-html` |

- **【阶段卡点 Gate 5A】**：`T-0062`、`T-0063` 均获 `[PASS]` squash 合入 `main` 后，跑全量 `pnpm verify` + `14930` 登录/门户/信息详情/系统管理真机 E2E 抽检。

### Batch 5B：人事档案、考勤、行政、车辆、签章与物资域（3 张卡，物理正交可并行）

| 任务号 | 卡片名称 | 严格独占文件范围（`src/`） | 卡内 3-Subagent 正交分片预设 | 基线指标（文件 / 弱类型 / 内联弹窗） |
|---|---|---|---|---|
| **`T-0064`** | 人事档案管理（`crm-hr`）专项穿透加固 | `src/modules/crm-hr` + `src/api/crm/hr*.ts` + `src/api/staff` | **Slice A**：花名册、员工基础档案查询与编辑视图/composable + `api/staff` + `api/crm/{hr,hr-staff,hr-roster}.ts`<br>**Slice B**：员工合同、组织人事异动子域 + `api/crm/{hr-contract,hr-org}.ts`<br>**Slice C**：培训及其他人事子表/弹窗组件 + `api/crm/hr-training.ts` | 54 文件 / 112 弱类型 / 0 内联弹窗 |
| **`T-0065`** | 考勤管理、行政办公与电子签章加固 | `src/modules/{crm-attendance,administrator,signature}` + `src/api/crm/attendance*.ts` + `src/api/{administrator,signature}` | **Slice A**：`crm-attendance` + `api/crm/attendance*.ts`（23 文件）<br>**Slice B**：`administrator` + `api/administrator`（16 文件，清零 6 处内联弹窗）<br>**Slice C**：`signature` + `api/signature`（14 文件，清零 5 处内联弹窗，核对 `LI-011/022/025`） | 53 文件 / 56 弱类型 / 11 内联弹窗 |
| **`T-0066`** | 车辆资质与物资进销存（`car-qual` + `drp-material`）加固 | `src/modules/{car-qual,drp-material}` + `src/api/{car-qual,drp-material}` | **Slice A**：`car-qual` + `api/car-qual`（19 文件，清零 6 处内联弹窗）<br>**Slice B**：`drp-material` 类别设置/录入/查询/出库子域 + `api/drp-material`<br>**Slice C**：`drp-material` 物资维护盘点、新物资添加与出入库记录子域（清零 10 处内联弹窗） | 48 文件 / 43 弱类型 / 16 内联弹窗 |

- **【阶段卡点 Gate 5B】**：`T-0064`～`T-0066` 审过合入 `main` 后，跑全量 `pnpm verify` + `14930` 人事/考勤/车辆/物资/签章真机 E2E 抽检。

### Batch 5C：工程项目、合同台账、投标检测与物业经营域（3 张卡，物理正交可并行）

| 任务号 | 卡片名称 | 严格独占文件范围（`src/`） | 卡内 3-Subagent 正交分片预设 | 基线指标（文件 / 弱类型 / 内联弹窗） |
|---|---|---|---|---|
| **`T-0067`** | 工程项目核心管理（`project-core`）加固 | `src/modules/project-core` + `src/api/project/{core*,build.ts}` | **Slice A**：`api/project/{core,coreTypes,coreDetailTypes,build}.ts`（收紧导出类型，保持对 `contract`/`ledger` 已有调用签名向后兼容）+ 项目列表与立项视图<br>**Slice B**：`project-core` 项目详情主视图与子项基础信息面板<br>**Slice C**：`project-core` 附件面板、成员/进度弹窗与辅助组件 | 43 文件 / 85 弱类型 / 0 内联弹窗 |
| **`T-0068`** | 项目合同台账与项目台账（`project-contract` + `project-ledger`）加固 | `src/modules/{project-contract,project-ledger}` + `src/api/project/{contract*,ledger*}` | **Slice A**：`api/project/contract*.ts` + `project-contract` 列表/查询/主表单子域<br>**Slice B**：`project-contract` 详情抽屉、明细子表与弹窗组件<br>**Slice C**：`api/project/ledger*.ts` + `project-ledger` 全域（清零 12 处内联弹窗） | 69 文件 / 27 弱类型 / 12 内联弹窗 |
| **`T-0069`** | 投标检测与物业经营管理（`bid-detection` + `management`）加固 | `src/modules/{bid-detection,management}` + `src/api/{bid-detection,management}` | **Slice A**：`bid-detection` 投标管理/日志/详情/编辑 + `api/bid-detection`<br>**Slice B**：`bid-detection` 检测相关页面与组件<br>**Slice C**：`management` 物业/租户经营管理全域 + `api/management`（清零 6 处内联弹窗，顺带核查测试路由空路径告警） | 39 文件 / 56 弱类型 / 6 内联弹窗 |

- **【阶段卡点 Gate 5C】**：`T-0067`～`T-0069` 审过合入 `main` 后，跑全量 `pnpm verify` + `14930` 项目/投标/经营真机 E2E 抽检。

### Batch 5D：财务管理与统计报表域（1 张收尾业务卡）

| 任务号 | 卡片名称 | 严格独占文件范围（`src/`） | 卡内 3-Subagent 正交分片预设 | 基线指标（文件 / 弱类型 / 内联弹窗） |
|---|---|---|---|---|
| **`T-0070`** | 财务管理与统计报表全域（`financial` + `stat`）加固 | `src/modules/{financial,stat}` + `src/api/{financial,stat}` | **Slice A**：`financial` + `api/financial`（12 文件，清零 5 处内联弹窗，核对 `LI-171` 银行卡解密异常降级保真）<br>**Slice B**：`api/stat` + `stat` 前半统计页与导出逻辑（核对 `LI-170/171` 空串归一与异常降级）<br>**Slice C**：`stat` 后半统计页与 `statChartAssembly` 图表组装纯函数 | 62 文件 / 62 弱类型 / 5 内联弹窗 |

---

## 五、 Stage 6：全仓终极清零门禁与 `14930` 真机总回归（✅ 100% 完成）

Stage 4（3 分支：`f1cab91`、`63c9ff9`、`3e66b8c`）与 Stage 5（`T-0062`～`T-0070` 共 9 卡：`34293de` ～ `e101b4f`）合入 `main` 后，Stage 6 全部收官环节已 100% 闭环验证通过：

1. **全仓残余审计（✅ 已完成，`main` @ `e101b4f`）**：实测 `src/modules/`（1,130 文件）+ `src/api/`（177 文件）四项硬指标全 `0`；全仓 `src/`（1,394 源码文件）`:append-to-body="false"` = `0`、未净化 `v-html` = `0`、绕过注释 = `0`；仅 `src/core/`（1）、`src/components/`（3）、`src/flow/`（57）保留合法底层泛型/动态 JSON 边界；Stage 5 遗留问题已核实源码并统一编号登记入 `docs/legacy-issues.md`（`LI-180`～`LI-182`）。
2. **防回退永久门禁固化（✅ 已完成，`T-0071`，`main` @ `0334cc6`）**：新增 `scripts/check-hardening-gates.mjs`（含 `.d.mts` 与单测 `tests/unit/hardening-gates.spec.ts`）并接入 `pnpm verify` 第 5 段 `check:hardening`，永久机器锁死业务域零伪类型/强转与全仓零内联弹窗/零裸 `v-html`/零绕过注释。
3. **全量真机 E2E 首轮检出 4 项回归问题清剿（✅ 已完成，`T-0073`，`main` @ `0615521`）**：恢复 `flow/project-bid` 6 条路由旧前端真实 `meta.title` 并补单测锁定全部 14 条路由标题；移除 `ProjectConbookView.vue` `loadList` `catch` 重复 `ElMessage.error` 并补单测；补全 `/flow/purchaseApply` 弹窗巡检前置联动 `preselect`；按 `LI-171` 既有裁定仅对 `/flow/ReimburseApply` 放行 `/bankAccount/getAccounts` 非 0 `code`。
4. **七段门禁、`/next/` 双构建与 `14930` 全量真机 E2E 总回归验收（✅ 已完成，`T-0072`，详见 `docs/checklists/stage6-final-regression.md`）**：
   - **七段全仓机器门禁 `pnpm verify`**：7/7 段 exit `0`（`typecheck` 0 错误、`lint` 0 错误 13 既有告警、`format:check` 通过、`check:colors` 1,408 文件零违规、`check:hardening` 1,394 文件零违规、`test:unit` 313 文件 / 5,806 用例全部通过、`build` 55.47s）；
   - **`/next/` 同域灰度生产构建 `pnpm build:gray`**：exit `0`（33.33s），`hasNextAssets: true`，产物 811 文件 / 7,822,434 字节；
   - **`14930` 全量真机 Playwright E2E（`$env:CI='1'; pnpm test:e2e`）**：全部 **22 个 spec / 349 条用例 100% passed（13.1m，0 failed / 0 skipped / 0 flaky）**；结束即停栈并复核 `就绪: 否`；
   - **停栈态离线模式 E2E（`$env:E2E_FORCE_OFFLINE='1'; pnpm test:e2e`）**：exit `0`（`3 passed / 346 skipped / 0 failed`，1.4m）。

---

## 六、 新总控会话一键启动指南

开启新的**总控（Controller）**会话时，直接发送以下指令即可无缝启动：

> 请认领主控角色，读取 `AGENTS.md`、`docs/roles/controller.md` 与 `docs/REFACTOR-PLAN.md`。
> 1. 先检查当前 `git status` 与分支状态；
> 2. 为外部执行 Agent 生成 Batch 5A 的第一批任务卡 `docs/tasks/T-0062.md`（及并行卡 `docs/tasks/T-0063.md`），同时告诉我如何安排内部审查会话并行复核收口 Stage 4 的 3 条 `wip/stage4-*` 分支。
