# 阶段 0 专题 C：流程表单公共框架、流程图与动态表单

> 本文件对应总纲 `docs/MASTER-PLAN.md` 第 11.1 节「专题 C：流程引擎、动态表单与流程图专项调查」，
> 合并收录两个子专题的结论：
> - **专题 C1（流程表单公共框架 + 流程图）**：本文件第一、二部分；
> - **专题 C2（动态表单 VForm 兼容）**：本文件第三部分，结论原文并入
>   （来源报告 `D:\hf-project\oa-worktrees\oa-web-phase0-poc\dynamic-form\REPORT.md`，
>   2026-10-28 已经独立复核；结论未改动，证据/未验证项/未确认标注均保留）。
>
> 调查方式：只读分析 `D:\hf-project\oa\frontend`（旧前端）与 `D:\hf-project\oa\backend`（后端）源码 +
> 只读统计脚本（`D:\hf-project\oa-worktrees\oa-web-phase0-poc\scripts\`）+ 可运行小样
> （`D:\hf-project\oa-worktrees\oa-web-phase0-poc\flow-chart/`、`.../dynamic-form/`）。
> 旧前端当时工作区状态：`master` 分支，未做任何修改（只读）。

## 目录

- **第一部分：流程表单公共框架（新前端 `src/flow/`）**（1.1 现状事实 / 1.2 框架设计建议 / 1.3 H5 适配要点）
- **第二部分：流程图**（2.1 现状事实 / 2.2 小样做法与证据 / 2.3 LogicFlow 与 AntV X6 对比 / 2.4 GoJS 许可证收益 / 2.5 依赖精确版本）
- **第三部分：动态表单（专题 C2 结论并入）**（3.1 现状事实 / 3.2 小样做法与证据 / 3.3 推荐方案与依赖精确版本 / 3.4 风险 / 3.5 未验证项 / 3.6 待 Owner 确认 / 3.7 legacy-issues 待登记状态）
- **6. 风险**（C1 汇总；C2 见 3.4）
- **7. 未验证项**（C1；C2 见 3.5）
- **8. 待 Owner 确认**（C1；C2 见 3.6）
- 附录 A：本次实际执行的命令清单 / 附录 B：关键源码索引 / 附：独立复核处理记录（C1）

---

## 第一部分：流程表单公共框架（新前端 `src/flow/`）

### 1.1 现状事实

#### 1.1.1 规模与形态

- 总纲记载：`views/flow/form/` 下 64 个硬编码表单、18 个超 1000 行，每个表单写编辑/只读两套模板
  （`isFormEdit`），含"表单 / 流程图 / 流程日志"三个页签，`query.isH=1` 表示已归档只读
  （`docs/MASTER-PLAN.md:54`）。
- 本次实测（只读脚本 `scripts/stat-flow-forms.cjs`，对 `src/views/flow/form/**/*.vue` 全量扫描）：
  - `.vue` 文件共 **94 个**、合计 66721 行；按行数分桶：>1000 行 **18 个**、500-1000 行 42 个、
    300-500 行 4 个、<300 行 30 个。前 5 大：
    `contract_generate/LaborSubcontract.vue` 3044 行、`fin_reimbursement/ReimburseApply.vue` 2104 行、
    `contract_manage/ContractCachetApplyNew.vue` 1729 行、`human_resource/ResignApply.vue` 1701 行、
    `human_resource/HolidayApply.vue` 1520 行。
  - 含完整三页签外壳（`switchType` + 流程图组件 + 日志组件）的表单 **59 个**；
    使用 `isFormEdit` 的 **60 个**、读取 `$route.query.isH` 的 **60 个**；
    各自复制了 `isOprate`/`isCancel`/`isRecall` 计算的各 **60 个**。
- **没有任何 mixin 或公共基类**：全仓无 `mixins/` 目录，流程表单无一处 `mixins:` 声明
  （本次 grep 验证）。按钮显隐逻辑在每个表单里逐字复制，例如
  `human_resource/HolidayApply.vue:369-372` 与 `admin_office/CarSpotting.vue:488-491`
  的 `isFormEdit` 实现**一字不差**（创建者字段都用 `form.applyMan.value`）。
  部分表单创建者字段名不同：用 `form.recMan.value` 的是合同类表单
  （`grep -rln "form.recMan.value"` 实测 5 个，如
  `admin_office/ContractCachetApply.vue`、`contract_manage/ContractCachetApplyNew.vue`）。
  这正是总纲 6.3 节要求由 `src/flow/` 框架收敛的核心重复。

#### 1.1.2 三页签外壳与审批动作栏（以 `HolidayApply.vue` 为范本）

- 三页签：`src/views/flow/form/human_resource/HolidayApply.vue:9-13`
  （`switchType` 1=流程表单 / 2=流程图 / 3=流程日志）。
- 审批动作栏：`HolidayApply.vue:17-24`，整体置于 `<template v-if='!isH'>` 之下：
  - 撤销 `v-if='isCancel'` → `onCancelProc`（:1332）
  - 撤回 `v-if='isRecall'` → `onRecallProc`（:1348）
  - 回退 `v-if='isOprate'` → `onBackDirect`（:1433，弹 `BackDirect`）
  - 提交（调度）`v-if='isOprate'` → `onFinishProc`（:1394）
  - 保存 / 提交 `v-if='isFormEdit'` → `onSave`（:1155）/ `onSubmit`（:1280）
- 意见填写区：`HolidayApply.vue:158-160`
  （`v-show='switchType==1 && !isH && (isCancel || isOprate)'`，绑定 `opratParam.note`）。
- 弹窗组件挂载：`HolidayApply.vue:180-184`
  （`BackDirect` :taskId、`RelaProc` :wfInstId/:wfId、`SelDealMan`）。
- 已抽出 ActionBar 的范本：`fin_reimbursement/reimburseApply/components/WorkflowActionBar.vue:1-71`
  （props: switchType/isFormEdit/isCashier/isSubmitPaperDocuments/isH/isCancel/isRecall/isOprate/
  canUpdateAccount/accountInvalidFlag，事件 emit）。**新框架 ActionBar 可直接以其为原型泛化**。
- 更完整的拆分范本（总纲 6.3 点名）：`views/fin_reimbursement/reimburseApply/` 9 个子组件
  （`ReimburseApply.vue:315-323`）。

#### 1.1.3 按钮显隐规则（状态机的核心，逐条来自源码）

来源：`HolidayApply.vue:354-386`（注释 + computed 实现，60 个表单一致）：

| 状态量 | 规则（源码原文语义） | 源码位置 |
|---|---|---|
| `isH` | `$route.query.isH == 1`（已归档，全部动作隐藏、全只读） | HolidayApply.vue:366-368 |
| `isFormEdit` | 未归档 && 当前用户 userId == 表单创建者 `form.applyMan` && （`procInstId == ''` 即未发起 ‖ `tacheCode == 'wfApply'` 即在发起节点） | :369-372 |
| `isOprate` | 未归档 && `procInstId` 存在 && `tacheCode != 'wfApply'` && （当前用户 == 路由 `userId`（当前处理人）‖ `isAdmin`） | :376-379 |
| `isRecall` | 未归档 && `procInstId` 存在 && 当前用户 == 创建者 && `tacheCode != 'wfApply'`（发起人从后续节点撤回） | :373-375 |
| `isCancel` | 三个分支或：①未归档 && `tacheCode=='wfApply'` && `wfInstId>0` && 当前用户==创建者；②`isOprate`；③未归档 && `procInstId==''` && `wfInstId>0` && （当前用户==处理人 ‖ 管理员 ‖ 创建者）；④`isAdmin` | :380-386 |
| `isAdmin` | `userInfo.userType == 1 \|\| == 2` | :362-364 |

页面入参约定（路由 query）分两类入口，**均经源码核实**：

- **审批态入口**（待办/已办列表跳转 `src/views/flow/Index.vue:564`、关联流程跳转
  `src/views/flow/base/rela_proc/RelaProc.vue:141-147`）：两者都只传 **6 个参数**——
  `wfInstId / procInstId / tacheCode / taskId / isH / userId`，**不含 wfId**。
- **新建入口**（`src/views/flow/new/New.vue:109-113`）：`wfId` + `tacheCode=wfApply`；
  另一个新建入口 `src/views/flow/new/NewMod.vue:105-109` 用 **`wfModId`** + `tacheCode=wfApply`
  （按模板 ID 新建，与按流程应用 ID 新建两条路径并存）。

因此新框架 `useFlowState` 的输入应定义为：6 个审批态参数为审批 URL 的稳定集合，
`wfId`/`wfModId` 仅可能出现于新建 URL（且必带 `tacheCode=wfApply`），不得假设审批态 URL 总有 `wfId`。

字段级编辑/只读：每个字段写两套控件（如 `HolidayApply.vue:70-73` 只读 input 与
`v-else` 下拉；`:81-88` 只读 input 与 datepicker），由 `isFormEdit` 切换。
新框架按总纲 6.3「单份定义驱动多态」收敛为字段配置 + 只读/编辑渲染器。

#### 1.1.4 接口清单（新前端 `src/api/` 需要承接的部分）

**A. 公共流程接口**（`src/store/modules/flow/index.js:15-103`、`manage/base/index.js:16-38`，
后端 `modules/process/controller/ProcessTaskController.java` 均已验证存在）：

| 方法 | 路径 | 参数 | 用途 | 前端位置 / 后端位置 |
|---|---|---|---|---|
| GET | `/wf/list` | 流程应用查询 | 新建表单可选流程列表 | flow/index.js:16 |
| GET | `/process/inst/pageWaitDealTask` | 分页 | 待办事务 | flow/index.js:34 |
| GET | `/process/inst/pageDealedTask` | 分页 | 已办事务 | flow/index.js:26 |
| GET | `/process/inst/pageReqProc` | 分页 | 我发起的流程 | flow/index.js:40 |
| GET | `/process/inst/pageProcAct` | 分页 | 流程活动 | flow/index.js:30 |
| GET | `/process/inst/getProcess` | `wfInstId` | **实例流程图数据** | flow/index.js:45 / 后端 :877-878 |
| GET | `/process/inst/pageProcTaskLog` | `pageSize,pageNo,procInstId` | 流程日志分页 | flow/index.js:78 / 后端 :161 |
| GET | `/process/inst/listActTaskLog` | `procInstId,actInstId` | 单环节任务日志 | manage/base/index.js:36 / 后端 :161-167 |
| GET | `/process/inst/getRefundableAct` | `taskId` | 可回退节点列表 | flow/index.js:63 / 后端 :693-697 |
| POST | `/process/inst/backDirect` | `taskId,toActInstId,note` | 回退 | flow/index.js:58 / 后端 :707-721 |
| POST | `/process/inst/finishTask` | `taskId,note,nextStaffId?` | 任务调度（提交审批） | flow/index.js:68 / 后端 :640-666 |
| GET | `/process/inst/checkManTask` | `taskId` 或 `wfId` | 是否需人工选下一处理人 | flow/index.js:98 / 后端 :175-249 |
| POST | `/process/inst/cancelProcess` | `wfInstId` | 撤销流程 | flow/index.js:50 |
| GET | `/process/inst/toWfApply` | `taskId` | 发起人撤回 | flow/index.js:54 / 后端 :788-790 |
| POST | `/process/inst/urgeTask` | — | 催办 | flow/index.js:73 |
| GET | `/process/inst/pageRelaProc` / `getProcByWfInstId` / `/busi/bid/listBidProc` / `project/build/listBidProc` | `wfInstId`/`bidId`/`projectId` | 关联流程 | flow/index.js:20/93/83/88 |
| GET | `/process/mod/infoDetail` | `modId` | **模板流程图数据** | manage/base/index.js:21 |
| GET | `/process/mod/infoDetailByWfId` | `wfId` | 模板流程图（按流程应用） | manage/base/index.js:26 |
| POST | `/process/mod/saveDetail` | 见 2.1.5 | 设计器保存模板图 | manage/base/index.js:16 |
| GET/POST | `/process/app/*`、`/process/tacherule/*`、`/process/tache/*`、`/process/mod/add\|update\|page\|delete\|enable\|disable` | — | 流程应用/环节规则/模板管理 | manage/apply、manage/tache、manage/mod store |

**B. 业务表单接口模式**（脚本 `scripts/stat-flow-apis.cjs` 对 94 个表单全量提取，共 170 个不同调用）：

- 每个流程表单固定"三件套"：`GET busi/<模块>/info?wfInstId=`（详情）、
  `POST busi/<模块>/save`（保存，含未发起的暂存，旧代码无独立"草稿"状态，见 1.2 第 3 条）、
  `POST busi/<模块>/submit`（提交发起）。
  保存/提交参数结构为 `{ <业务实体>: {...}, wfBaseMsg: { wfInstId, wfId, wfTitle, importance, nextStaffId }, attachs: [...] }`
  （`HolidayApply.vue:1118-1154`）。**新框架应把这套约定做成类型与 composable，表单只提供实体字段。**
- 抽样清单（不同复杂度）：
  - `HolidayApply.vue`（1520 行，12 个直连接口）：`busi/holiday/info|save|submit`、
    `/staff/base/infoDetail`、`/sm/org/info`、`sm/exceptionDays/get/thisYear/festival|weekendWorkDay`、
    `/staff/hol/get*VacationResidue` ×5。
  - `ReimburseApply.vue`（2104 行，9 个）：`reimburse/getInfo|save|submit|updateAccount`、
    `taxpayerIdentification/getSelectList`、`bankAccount/getAccounts`、
    `expenseCategories/getLeafList`、`invoice/validateInvoice`、`/busi/trip/getForLastYearByUser`。
  - `admin_office/CarSpotting.vue`（991 行，4 个）：`busi/carSpotting/info|save|submit`、
    `/busi/carSpotting/subCompanyList`。
  - `detection/detectionPurchase.vue`（776 行，3 个）：`/detection/purchase/getDetectionPurchase|save|submit`。
- 高频公共依赖：`project/detail/get/formInfo`（8 个表单）、`esignSettingController/getEnableStatus`（5 个，
  电子签章）、节假日接口（各 5 个）。
- 附件上传：`Constant.apiBaseUrl + '/upload'`，下载/预览 `util.downLoadFile(fileId)` /
  `util.previewFile(fileId)`（`HolidayApply.vue:1462-1480`），52 个表单使用。

#### 1.1.5 其他必须承接的行为

- **打印**：58 个表单调用打印；封装在 `src/task/PrintCore.js`、`common/js/lodop/LodopFuncs.js`
  （总纲 `MASTER-PLAN.md:69`）。打印前隐藏按钮区/意见区、打印后恢复
  （`HolidayApply.vue:1363-1381`）。动作栏打印按钮归属 `src/flow/` 框架（见 1.2 第 2 条），
  **底层 Lodop/浏览器打印封装由专题 D 负责**，本文只登记依赖关系。
- **成功后的导航**：保存/提交/撤销/撤回/回退成功后一律 `window.history.go(-1)`
  （如 `HolidayApply.vue:1114`、`:1340`、`:1427`）。
- **提交前人工选处理人**：`onSubmit`/`onFinishProc` 先调 `checkManTask`，返回 true 时弹
  `SelDealMan` 选人，把 `nextStaffId` 带入 `finishTask`/`submit`
  （`HolidayApply.vue:1280-1311`、`:1394-1431`、`selDealManOk` :1383-1392）。
- **退回**：`BackDirect` 弹窗内 `getRefundableAct(taskId)` 拉可选节点，
  提交 `{ toActInstId, taskId, note }`（`BackDirect.vue:52-71`）。
- **H5 现状**：旧前端流程表单基本无移动端适配（仅零星 `isMobile` 判断，如
  `StaffEntryApply.vue`）。新前端 H5 为增量要求（总纲 2.1），见 1.3。

### 1.2 新前端 `src/flow/` 框架设计建议（供阶段 2 任务卡采纳）

1. **三页签外壳 `FlowShell`**：props 注入审批态 6 个参数
   （`wfInstId/procInstId/tacheCode/taskId/isH/userId`，见 1.1.3）
   与当前用户，内部管理 `switchType`，插槽：`form`（字段配置渲染区）、`actions`（扩展按钮）、
   `legend`。桌面/移动两套布局由外壳 media query 切换。
2. **审批动作栏 `FlowActionBar`**：以 `WorkflowActionBar.vue` 为原型，显隐规则实现为纯函数
   `resolveFlowActions({ isH, isFormEdit, isOprate, isCancel, isRecall, isAdmin, ...扩展位 })`
   并配单测（规则即 1.1.3 表，允许表单通过插槽/配置追加按钮，如报销的"更正账户信息"）。
   **打印按钮归属框架**：总纲 6.3 要求动作栏内置"打印"，旧原型
   `WorkflowActionBar.vue:10` 即含 print 按钮（`v-if="isCashier || isSubmitPaperDocuments"`，
   emit `print`）。新框架 ActionBar 内置打印按钮与"打印前隐藏动作栏/意见区、打印后恢复"
   的编排（`HolidayApply.vue:1363-1381` 的 beforefn/afterfn 模式），
   **底层 Lodop/浏览器打印封装由专题 D 产出**（`src/core/` 打印模块），按钮本身在框架内。
3. **状态机 composable `useFlowState`**：输入 = 审批态 6 个 query 参数
   （`wfInstId/procInstId/tacheCode/taskId/isH/userId`，见 1.1.3；`wfId`/`wfModId` 仅新建入口出现）
   + userInfo + 表单创建者字段，
   输出 `isH/isFormEdit/isOprate/isCancel/isRecall/isAdmin` 与派生态。
   **与旧规则逐条对齐并留单测。**
   关于派生状态命名：旧代码**没有显式"草稿"概念**——`isFormEdit` 同时覆盖"未发起"
   （`procInstId == ''`）与"发起节点编辑中"（`tacheCode == 'wfApply'`），
   新建与已存草稿在 URL 层不可区分（可借 `wfInstId` 是否存在间接判断，但旧代码未如此做）。
   本文档早期版本列的"新建/草稿"拆分属**设计推断、无旧代码依据（未确认）**，
   是否保留待阶段 2 迁移核对表确认；"退回待改"在旧代码同样无独立标志
   （退回后 URL 回到 `tacheCode=wfApply` 的编辑态，与新建编辑态同构）。
4. **字段配置驱动多态**：字段定义 `{ key, label, type, rules, editableIn, ... }`，
   由 `isFormEdit`/节点可编辑字段决定编辑或只读渲染器，消灭"两套模板"。
5. **公共件迁移清单**：`FlowChart`（只读流程图，见第二部分）、`FlowLog`（日志分页）、
   `TaskLog`（环节日志弹窗）、`BackDirectDialog`、`SelDealManDialog`、`RelaProcDialog`、
   打印入口（按钮在 ActionBar，实现在 `src/core/` 打印模块，依赖专题 D 结论）。
6. **接口层**：`src/api/flow/inst.ts`（上表 A 全部）、`src/api/flow/mod.ts`、
   业务表单统一 `createFlowFormApi(module)` 生成 info/save/submit 三件套（表 B 约定）。

### 1.3 H5 适配要点（阶段 2 落地）

- 页签改为底部/顶部横滑，动作栏固定底部（主按钮"提交"突出）。
- 流程图只读渲染：容器高度 240-320px，`fitView` 自适应 + 双指缩放
  （LogicFlow 只读模式已禁交互，需显式开启 `stopMoveGraph:false` 或自implement 缩放；
  见第 7 节未验证项）。
- 日期/选人控件在 H5 用 Element Plus 移动端形态；意见框常驻可折叠。
- 打印入口在 H5 隐藏（旧版同样仅桌面打印）。

---

## 第二部分：流程图

### 2.1 现状事实

#### 2.1.1 技术栈与引用面

- 底层为 **GoJS**：`static/js/workflow/go.js`，实测 **1460 KB**（`du -k`），
  由 `index.html` 全局引入（商业授权软件，见 2.4）。
- 三个自制封装（均为全局脚本，无模块化）：
  - `static/js/workflow/flow-instshow.js`（1059 行）：`flowdraw.initDraw(panel, events)` +
    `flowdraw.flowDraw(piid, actInfos, moveInfos)`，**审批页实例流程图的实际实现**。
    注意它并不使用 GoJS Diagram，而是自绘 SVG（`drawPanelTemplate` :83-87，
    `document.createElementNS('http://www.w3.org/2000/svg','line')` :776-784），
    GoJS 仅随包引入。
  - `static/js/workflow/flow-display.js`（408 行）：`new FlowDisplay(divId)` +
    `loadFlow(flowValue)` / `animateFlowPath(strStepKeys, isCompleted)`，
    **模板流程图只读查看**（`WfModShow.vue:159-167`），基于 `go.Model.fromJson`。
  - `static/js/workflow/flow-desinger.js`（728 行）：`new FlowDesigner(divId, events)`，
    **模板设计器**（`WfDraw.vue:217-225`），基于 `go.Palette` + `go.Diagram`，
    含右键菜单（编辑/剪切/复制/删除 :526-549）、4 连接端口（:467-473）、
    撤销重做（`undoManager.isEnabled` :395）。
- 引用方（精确 grep 验证：`new FlowDisplay` 全仓仅 `WfModShow.vue:159` 一处、
  `new FlowDesigner` 仅 `WfDraw.vue:217` 一处、`flowdraw.` 仅 `WfInstShow.vue:130,140` 两处）：
  - `views/flow/base/show/WfInstShow.vue`（审批页实例流程图，flowdraw）
  - `views/flow/base/show/WfModShow.vue`（模板流程图只读查看，FlowDisplay）
  - `views/flow/base/draw/WfDraw.vue`（模板设计器，FlowDesigner）
  - `views/flow/manage/mod/Index.vue`（模板管理页，经 WfDraw 间接引用）
  - **更正说明**：`fm_config/fm_cate/CateModSelector.vue` 与 `fm_config/fm_info/FlowModSelector.vue`
    并非流程图引用方——二者是流程类型/模板双选弹窗，仅有 `name: 'flowdraw'` 组件名残留
    （`FlowModSelector.vue:45`、`CateModSelector.vue:49`），无任何 FlowDisplay/FlowDesigner/
    flowdraw 调用或 wf-mod-show 引用（本文档初版曾误列，特此更正）。

#### 2.1.2 数据来源与结构

| 图 | 接口 | 返回结构 |
|---|---|---|
| 实例流程图 | `GET /process/inst/getProcess?wfInstId=`（`WfInstShow.vue:134-140`） | `{ procInstId, wfInstId, flowInfo: { id, type, actInfos[], moveInfos[] } }` |
| 模板流程图（查看） | `GET /process/mod/infoDetail?modId=` 或 `/infoDetailByWfId?wfId=`（`WfModShow.vue:123-149`） | `{ modId, modName, nodeDataArray: "<JSON字符串>", linkDataArray: "<JSON字符串>" }` |
| 模板流程图（设计器加载/保存） | `GET /process/mod/infoDetail?modId=` / `POST /process/mod/saveDetail`（`WfDraw.vue:138-149`、`:338`） | 同上；保存 params 见 2.1.5 |

- **`actInfos[]`**（实例节点，结构见 `WfInstShow.vue:33` 的 mock）：
  `actId, actTplId, actNodeId, actType, actName, actState, compensate, subInfos[], backNum, xvalue, yvalue`。
  其中 `xvalue/yvalue` 恒为 0（无坐标，布局由前端算）。
- **`moveInfos[]`**（实例跳转）：`moveId, fromActId, toActId`。
- **`nodeDataArray[]`**（模板节点，`WfModShow.vue:172-198`）：
  `key, stepType, text, tacheId, figure(Circle/Diamond), fill, loc("x y"), remark`。
- **`linkDataArray[]`**（模板连线）：`lineId, from, to, text`。

#### 2.1.3 状态与颜色语义（小样已照此实现）

- 节点类型常量 `WfConstants.ACT_TYPE_*`：0 开始 / 1 结束 / 2 任务 / 3 自动 / 4 分支 / 5 汇聚 /
  6 子流程 / 10 联接 / 20 子流程启动 / 21 子流程停止（`flow-desinger.js:4-28`）。
- **实例图状态渲染**（`flow-instshow.js:854-944` + `static/js/workflow/sw/flowdraw.css:19,68-111`）。
  注意 `.WFNODE` 基类底色为**白色 `#FFFFFF`**（`flowdraw.css:19`），各状态类只覆盖背景色或边框：

  | actState | 语义（渲染注释） | 背景色 | 其他 | 文字 |
  |---|---|---|---|---|
  | 1 | 已过 | `#4fba4f` | — | 白 |
  | 2 | 正处理（当前节点） | `#ff9001`（旧版还加闪烁动画 `flow-display.js:283-289`） | — | 白 |
  | 3 | 跳过 | `#A4AAB0` | — | 白 |
  | 4 | 取消 | `#777777` | — | 白 |
  | 5 | 释放 | **白底不变**（`.FREEED` 不加背景色，`flowdraw.css:98-101`） | 红色虚线边框 `#ff0000 dashed 2px` | 白 |
  | 6 | 未过 | `#7e7e7f` | — | 白 |
  | 7 | 补偿等待 | `#FFCC66` | — | 白 |

  另：`compensate == 1` 也加红色虚线边框（`flow-instshow.js:880-882`）。
  图例文字：已完成步骤 / 待处理步骤 / 未经过步骤（`WfInstShow.vue:9-14`）。
- **模板图配色**（`WfDraw.vue:161-177`、`flow-desinger.js:56-62`）：
  开始=Circle `#4fba4f`、结束=Circle `#CE0620`、分支/汇聚=Diamond `#D8D8D8`、
  工作节点默认 RoundedRectangle `#7e7e7f`。
- **旧代码不一致（已登记 legacy-issues，见第 8 节 LI-028）**：`flow-desinger.js:20-26` 的
  `ACT_STATE_*` 命名与 `flow-instshow.js:856-878` 的实际渲染注释互相矛盾，
  矛盾面共 4 项：命名 1 就绪 vs 渲染 1 已过、命名 2 运行 vs 渲染 2 正处理、
  命名 4 完成 vs 渲染 4 取消、命名 7 活动取消 vs 渲染 7 补偿等待
  （`WfInstShow.vue:153-171` 的日志拦截判断按命名取值但语义与渲染注释一致，
  如 actState=2 判"正在处理无日志"）。
  以 mock 数据（`WfInstShow.vue:33`：申请人处理 actState=6 而办公室主任审批 actState=2）
  可证**实际渲染语义以渲染注释为准**。新框架按渲染注释实现。

#### 2.1.4 设计器约束（checkData，`flow-desinger.js:106-343`）

保存前校验：必须有开始/工作/结束节点；开始节点唯一且只有 1 个出口、无入口；
结束节点唯一且只有 1 个入口、无出口；工作节点恰好 1 入 1 出；
分支节点 1 入多出；汇聚节点多入 1 出；所有工作节点必须绑定 `tacheId`
（双击节点弹 `TacheSelector` 选环节，`WfDraw.vue:362-382`）。
**开始/结束/分支/汇聚节点不可编辑；连线条件编辑未实现**（`WfDraw.vue:282-284`
`layer.msg('暂不支持连线条件编辑')`——legacy issue 候选）。

#### 2.1.5 设计器保存回后端的格式

`WfDraw.vue:297-347`：`fwDesigner.getFlowData()` 取 GoJS model JSON →
`POST /process/mod/saveDetail`，params 为**五个各自 JSON.stringify 的字段**：

```json
{
  "class": "\"go.GraphLinksModel\"",
  "modelData": "{\"position\":\"-5 -5\"}",
  "modId": "<字符串>",
  "nodeDataArray": "[{\"key\":\"...\",\"stepType\":\"2\",\"text\":\"...\",\"tacheId\":\"...\",\"loc\":\"270 140\"}]",
  "linkDataArray": "[{\"lineId\":\"...\",\"from\":\"...\",\"to\":\"...\"}]"
}
```

即：数据库存的是 GoJS `GraphLinksModel` 的 JSON 字符串，`key` 为前端生成的 GUID
（`flow-desinger.js:415-421`）。**新旧设计器必须能读写同一格式**（见 2.3 双向转换）。

### 2.2 小样做法与证据

小样位置：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\flow-chart\`（Vite 8.3.5 + Vue 3.5.44 +
TypeScript 5.9.3 + Vitest 3.2.7 + Playwright 1.64.1；**依赖全部锁定精确版本，无 `^` 范围**，
见 `package.json` 与 `pnpm-lock.yaml`）。

#### 2.2.1 做了什么

1. **旧模型 → LogicFlow GraphData 纯函数**（`src/flow/convert.ts`，无框架依赖、可单测）：
   - `instFlowToGraphData(InstFlowData)`：`actInfos/moveInfos` → `{nodes, edges}`；
     内置 BFS 分层自动布局（旧实例数据无坐标）；`actType` → 节点形状
     （0/1=circle、4/5=diamond、其余=rect）；`actState` → `properties.style.fill`
     （按 2.1.3 配色表）；`compensate=1` → 红色虚线 `strokeDasharray`。
   - `modFlowToGraphData(ModFlowData)`：模板图 JSON 字符串解析 + `loc` 坐标映射。
   - `graphDataToModSavePayload(graphData, modId)`：**反向**生成 2.1.5 的保存载荷
     （五个 JSON 字符串字段，开始/结束带 `figure/fill`，工作节点保留 `tacheId`）。
   - LogicFlow 2.x 的两个关键适配（均经读包源码验证）：
     节点级样式走 `properties.style`（`RectNodeModel.getNodeStyle` 读取，
     `lib/model/node/RectNodeModel.js:79-86`）；尺寸走 `properties.width/height`
     （rect）、`properties.r`（circle，`CircleNodeModel.js:66-71`）、
     `properties.rx/ry`（diamond，`DiamondNodeModel.js:72-81`）；
     文字白色必须写 `properties.textStyle.fill`（`BaseNodeModel.getTextStyle` :361-366；
     SVG 的 `color` XML 属性不参与渲染，`fill:currentColor` 会继承成黑色）。
2. **只读渲染组件**（`src/components/FlowChartView.vue`）：
   `new LogicFlow({ isSilentMode: true, stopMoveGraph: true, grid: false })`
   （只读选项见 `@logicflow/core@2.2.5 lib/options.d.ts:53,56`），
   渲染后 `lf.fitView()`；图例照抄旧版三色。
3. **三页签外壳演示**（`src/App.vue`）：表单/流程图/日志三页签 + 审批动作栏
   （按 1.1.3 规则显隐）+ 390px 窄屏视口。
4. **样例数据**（`src/flow/sampleData.ts`）：按 `WfInstShow.vue:33` 的旧格式构造——
   开始 → 填写申请单 → 部门经理审批 → 金额分支 →（项目经理审批 / 财务总监审批）→
   汇聚 → 总经理审批 → 结束，共 9 节点 9 连线；状态覆盖已过(1)/当前(2)/未过(6)。

#### 2.2.2 实际跑过的命令与结果（2026-10-28，本机 Windows/Git Bash，Edge headless）

| 命令 | 结果 |
|---|---|
| `pnpm install` | 成功；`@logicflow/core@2.2.5`、`vue@3.5.44`、`vite@8.3.5`、`vitest@3.2.7`、`playwright@1.64.1`、`typescript@5.9.3`、`vue-tsc@3.3.13`、`jsdom@30.1.3` 精确锁定 |
| `pnpm test`（vitest run） | **1 个测试文件 14 个用例全部通过**（实例转换/状态样式/模板解析/反向保存/往返一致性） |
| `pnpm build`（vue-tsc --noEmit && vite build） | **通过**；产物 `dist/assets/index-*.js` **452.18 kB（gzip 124.47 kB）**（含 Vue + LogicFlow） |
| `pnpm screenshot`（node scripts/screenshot.mjs） | **成功**；vite preview(127.0.0.1:5198) + Playwright `chromium.launch({ channel:'msedge', headless:true })`，等待 `.lf-container svg .lf-node >= 9` 后截图 |

#### 2.2.3 截图证据（绝对路径）

- `D:\hf-project\oa-worktrees\oa-web-phase0-poc\flow-chart\screenshots\01-流程图-审批中.png`
  （1200×900@2x：三页签 + 图例 + 动作栏；绿色已办、**橙色当前节点"汇聚"高亮**、灰色未过；
  开始 circle、分支/汇聚 diamond、分支双路清晰）
- `...\screenshots\02-流程表单-审批中.png`（表单页签 + 审批中状态说明）
- `...\screenshots\03-流程日志.png`（日志页签表格）
- `...\screenshots\04-流程图-画布细节.png`（画布局部：节点白字与状态色）
- `...\screenshots\05-流程图-H5窄屏390.png`（390px 窄屏：fitView 生效但仅显示前 3 节点，
  窗口变化后未重算——见第 7 节未验证项）

#### 2.2.4 转换正确性的自动化验证

`tests/convert.test.ts`（14 例，全部通过）覆盖：节点/连线数量、形状映射、文本、
状态色（已过 `#4fba4f`/当前 `#ff9001`/未过 `#7e7e7f`/**释放=白底 `#FFFFFF`+红虚线**）、
`properties.style/textStyle/尺寸`、分层布局层序、
悬空连线过滤、空数据兜底、模板 JSON 解析与非法 JSON 容错、反向保存载荷五字段格式、
**开始/结束（Circle）/分支/汇聚（Diamond）均带 `figure/fill`、工作节点不带**、
模板→LF→保存**往返不丢失** key/stepType/tacheId/loc。
（释放态填充色与分支/汇聚反向断言为复核后补充，已重跑通过。）

#### 2.2.5 小样与旧版实现的差异（阶段 2 迁移核对表必须逐项对齐）

以下差异经独立复核确认存在，**在"新旧并排操作一致"验收前必须逐项处理**：

1. **布局算法不同（非旧版复现）**：旧版 `flow-instshow.js` 是自研拓扑推算——
   从来源节点 `x + 宽 + 20` 向右推进（`:326`）；分支的**首个目标与来源同 y、其余目标
   `ndlowy + 30`**（`:318-322`）；回退节点/子流程有特殊分支（x 与来源对齐或换行缩进，
   `:332-360`）。小样是 **BFS 严格分层**（`convert.ts:135-197`，同层节点等距纵排）。
   两者的坐标、节点间距、回退线走向均不同。
2. **分支/汇聚形态不同**：旧版实例图中分支/汇聚是**普通矩形节点 + FORK/JOIN 16×16 gif 图标**
   （`flow-instshow.js:886-933` 的 imgCls 映射、`flowdraw.css:125-134`），
   节点本体为 80×35 白底圆角矩形（`flowdraw.css:14-26`）；小样画成 **diamond 菱形**。
3. **画布行为不同**：旧版容器定高 520px + `overflow:auto` 横向滚动
   （`WfInstShow.vue:20`）；小样用 `lf.fitView()` 首屏自适应（`FlowChartView.vue`），
   且 resize 后不重算（见第 7 节）。
4. **实例图开始/结束形态不同**：旧版为 16×16 gif 图标且不显示文字
   （`flow-instshow.js:840-848` tdFlag 分支、`flowdraw.css:113-124`）；
   小样为带"开始/结束"文字的 circle。
5. **连线样式不同**：旧版 SVG 直线 + 棕色箭头（`flow-instshow.js:776-784`）；
   小样为 LogicFlow 默认折线/箭头。

> 处理建议：阶段 2 第一个流程表单（请假）迁移时，将上述 5 项写入
> `docs/checklists/` 逐项勾对；若 Owner 认为"视觉完全一致"优先，则小样的 BFS/diamond 方案
> 需按 1/2 两项改为复现旧算法与形态（预计 1-2 天，含单测）。

### 2.3 LogicFlow 与 AntV X6 对比及推荐（模板设计器选型）

实测数据（本机，2026-10-28）：

| 维度 | **LogicFlow**（@logicflow/core 2.2.5） | **AntV X6**（@antv/x6 3.1.8） |
|---|---|---|
| 许可证 | **Apache-2.0**（`npm view license` 实测） | **MIT**（实测） |
| 维护活跃度 | 2.2.5 发布于 2026-07-30（dist-tags: latest=2.2.5，仍在发版） | 3.1.8 为 latest；配套 `@antv/x6-vue-shape@3.0.2` 2025-12 发布 |
| Vue 3 支持 | 与框架无关（内部 preact 渲染）；`@logicflow/vue-node-registry@1.2.5` 提供 Vue 节点注册 | `@antv/x6-vue-shape@3.0.2` 官方 Vue 渲染形状（X6 3.x 配套） |
| 包体积（UMD min 实测） | **412 KB**（`du -k node_modules/@logicflow/core/dist/index.min.js`） | **572 KB**（`npm pack` 后 `du -k package/dist/x6.min.js`），另有 lodash-es/mousetrap/dom-align 等依赖 |
| 只读渲染 | 本小样已验证：`isSilentMode` + 状态色 + fitView，14 单测 + 5 截图 | 未做小样（本次只读调研） |
| 拖拽/连线/属性面板 | `@logicflow/extension@2.3.1`（dnd、菜单、对齐线等）；属性面板需自建 | 生态更全：`@antv/x6-plugin-dnd@2.1.1`、`-stencil@2.1.5`、`-transform/-selection/-snapline/-minimap` 等，属性面板也需自建 |
| 与旧保存格式双向转换 | **本小样已实现并单测**（2.1.5 五字段载荷往返一致；形状/颜色/tacheId/loc 全保留） | 理论可行但未验证；X6 数据模型（nodes/edges + ports）与 GoJS GraphLinksModel 差异更大，属性面板绑定端口（port）概念，而旧格式无端口 |
| 风险点 | 2.x 较新（1.x 时代 1.2.28 为最后旧线）；节点级样式必须走 `properties.style`（无文档明示，读源码得出） | 体积更大、概念更多（port/edge tools）；MIT 更宽松 |

**推荐：模板设计器同样选 LogicFlow（与审批页只读图同一技术栈）**，理由：

1. **双向转换难度**：旧保存格式 = GoJS `GraphLinksModel` 的扁平 `nodeDataArray/linkDataArray`。
   LogicFlow 的 `{nodes,edges}` 与之几乎同构（key↔id、from/to↔source/target、loc↔x/y），
   本小样已用 14 个单测证明往返无损；X6 引入 port/edge tools 等额外概念，转换层更厚。
2. **一个栈覆盖两个场景**：审批页只读图（60 个表单在用）+ 模板设计器（仅流程模板管理页），
   避免引入两套图引擎。
3. **体积与依赖**：412 KB vs 572 KB+额外依赖；对总纲"轻量 SVG/Canvas 或 LogicFlow 只读"
   （`MASTER-PLAN.md:87`）的倾向一致。
4. 设计器所需能力（开始/结束/分支/汇聚/工作节点、连线、右键菜单、checkData 等价校验）
   均为 LogicFlow 扩展可覆盖范围；`flow-desinger.js:106-343` 的校验规则可 1:1 移植为纯函数单测。

保留 X6 为备选：若阶段 3 需要复杂端口/泳道/子流程嵌入视图，再评估迁移成本。

### 2.4 去掉 GoJS 的许可证收益

- **法律/合规**：GoJS 是 Northwoods Software 的**商业软件**（非开源免费商用），
  正式使用需付费授权。旧前端 `static/js/workflow/go.js`（1460 KB）随包分发但授权状态不明，
  属于潜在合规风险。替换为 Apache-2.0 的 LogicFlow 后**彻底消除该风险**。
- **体积**：1.46 MB → 0.41 MB（-72%）。且旧代码中审批页实例图实际由 `flow-instshow.js`
  自绘 SVG 完成（2.1.1），GoJS  Diagram 仅用于模板图查看与设计器，替换面比想象小。
- **可维护性**：GoJS 为全局脚本 + jQuery 风格闭包 API，无法 tree-shaking、无法类型检查；
  LogicFlow 为 ESM + TypeScript 类型（`lib/index.d.ts`），可单测（本小样 14 例即证据）。

### 2.5 依赖精确版本（建议写入阶段 1 `package.json`）

| 包 | 精确版本 | 用途 | 依据 |
|---|---|---|---|
| `@logicflow/core` | **2.2.5** | 只读流程图 + 模板设计器 | 小样实际安装运行通过；latest dist-tag |
| `@logicflow/extension` | 2.3.1 | 设计器 dnd/菜单/对齐线（阶段 3 设计器任务再装） | npm latest，本次未安装验证 |
| `playwright` | 1.64.1 | E2E/截图（驱动系统 Edge） | 小样实际运行通过 |
| `vue` / `vite` / `vitest` / `typescript` / `vue-tsc` | 3.5.44 / 8.3.5 / 3.2.7 / 5.9.3 / 3.3.13 | 工程基座 | 小样实际运行通过（总纲已定 Vue3+TS+Vite+Vitest+Playwright） |

> 注：LogicFlow 1.x 最后版本为 1.2.28；若阶段 1 基线要求"更保守的社区存量版本"，
> 可退 1.2.28，但其 `properties.style` 节点级定制路径不同（1.x 用 `lf.setTheme` + 自定义节点），
> 转换函数需相应调整——**此项未验证，列为待确认**。

---

## 第三部分：动态表单（专题 C2 结论并入）

> 本节由专题 C2 调查报告（`D:\hf-project\oa-worktrees\oa-web-phase0-poc\dynamic-form\REPORT.md`，
> 2026-10-28，已经独立复核并逐条修订）整理并入，**结论原文未改动**；其证据、未验证项与
> "未确认"标注均保留。小样与取证脚本位于
> `D:\hf-project\oa-worktrees\oa-web-phase0-poc\dynamic-form\`（pnpm 锁定精确版本，保留）。
> 以下"文件:行"未注明仓库根时，旧前端均指 `D:\hf-project\oa\frontend`。

### 3.1 现状事实（只读调研，均带 文件:行）

- **vendored bundle 构成**：旧前端绩效 V1/V2 共用 `lib/vform/VFormDesigner.umd.js`（总纲
  `MASTER-PLAN.md:58`）。实测该目录 10 个文件合计 17,974,561 B（约 17.14 MiB）：
  `umd.js` 3,198,430 B、`umd.min.js` 1,423,815 B、`common.js` 3,197,937 B、css 92,059 B、
  两个 `.map` 各约 4.09MB、三个 `*-report.html`、`demo.html`
  （`scripts/vform-dir-size.txt`）。bundle 为 **VForm3（Vue 2 + element-ui 2.15.7 +
  vue2-editor）**，且是 **OA 定制 fork**：内置 4 个 `/performance/template/get*Template`
  模板入口（`formTemplatesConfigs.js`）、`install` 支持注入 `apiBaseUrl`/`httpCall`、
  提供 `loadExtension` 自定义 widget API（`src/main.js:37-38,57` 仅 `Vue.use`，无自定义 widget）。
- **widget 计数口径**（`scripts/widget-count-audit.txt` 复核厘清）：bundle type 字面量
  **34 种**（`date-range` 与 `daterange` 并存，后者为旧别名残留）；`sub-form`/`slot`
  仅存在于 sourcemap 源码路径（`sub-form-item.vue`、`slot-widget.vue`）无 type 字面量；
  `WIDGET_SUPPORT` 覆盖 35 项（27 mapped + 4 gap + 4 unsupported）。
- **渲染器行为**（`lib/vform/VFormDesigner.common.js:72625-72630,72636-72639,72797-72799`）：
  `:form-data` 深拷贝进内部 `formDataModel`；`formChange` 第 4 参为内部 model；
  `getFormData(false)` 同步返回、`getFormData()` 返回 Promise 且 validate 通过才 resolve。
- **设计器/渲染器调用点**：`setting/FormDesigner.vue:2`、`setting/FormRender.vue:3`、
  `v2/templates/TemplateEditor.vue:143-147`、`v2/selfForm/SelfForm.vue:174-182`、
  `v2/evaluatorScore/EvaluatorScore.vue:321-329`、
  `myPerformanceManagement/Report.vue:44,95`、
  `resultManagement/EmployeeAssessmentResult.vue:136`。
- **formBuilder 存取接口**：`/performance/formBuilder/getForm`（`FormDesigner.vue:49`）、
  `saveForm`（:118）、`getFormListByOrg`（:84）、`getTemplateTypeByStaffId`（:35）、
  `getJson`（`FormRender.vue:40`；`EmployeeAssessmentResult.vue:491`）。
- **真实业务 formJson**（`v2/templates/kpi-adjustment-v1-scaffold.json`）：1 个顶层 table，
  业务 widget 全是 `textarea`（18=4n+14），标签全是 `static-text`，`formConfig` 仅
  `modelName/rulesName/performanceTemplateSchema`，widget 仅 `type/id/options`、
  options 仅 `name/textContent`。旧绩效 V2 单测 fixture（`selfFormPage.spec.js:19-50`、
  `evaluatorScorePage.spec.js:18-51`）业务 widget 为 `number+textarea`；54 个绑定名含
  `self_kpi_<n>_score/completion`、`evaluator_kpi_<n>_score/remark` 与 14 个固定绑定
  （`templateModel.js:40-46`）。
- **旧 bundle 无法重新打包进现代构建**：`test/unit/specs/performance/v2/templateEditorVendorLayout.checks.js:16-19`
  与 `karma.vform-normalization.conf.js:11-16` 均要求 `<script>` 原生加载 UMD。
- **npm 生态实测**（2026-10-28）：`vform3-builds` latest=3.0.10（2023-02-15 最后发布，
  main `dist/designer.umd.js`，keywords 含 element-ui），**无官方 Vue3 版**；唯一
  vue3-form/element-plus 关键词的 `xmgo-vform@1.4.0` 为 2022-09 停更第三方 fork。

### 3.2 小样做法与证据

小样工程：`D:\hf-project\oa-worktrees\oa-web-phase0-poc\dynamic-form\`
（自研渲染层原型 942 行 + VForm3 取证挂载 + 真实结构 fixture）。

- **安装与锁定**：`pnpm install` 成功——element-plus 2.13.5 / vform3-builds 3.0.10 /
  vue 3.5.18 / @vitejs/plugin-vue 5.2.4 / vite 6.3.5 / playwright-core 1.55.0，
  `pnpm-lock.yaml` 锁定 `vform3-builds@3.0.10`。
- **构建**：`pnpm build` 退出码 0，存档 `scripts/final-build-output.txt`
  （✓ built in 10.75s；dist: `index.html` 0.42kB + `index-DPOZ0ZpT.js` 1,060.08kB +
  `index-CyaMzCLY.css` 353.98kB + `designer.umd-CnVtYxpk.js` 1,464.34kB）。
- **VForm3 直接挂载失败证据**：import 成功导出 `default/install/VFormDesigner/VFormRender`，
  但 Vue 3 渲染结果仅为 `<form class="el-form ... render-form">` 空壳 + 未解析的
  `<table-widget>` 元素，**0 input / 0 table / 0 label**（`scripts/vform3-dom-check.json`、
  `scripts/vform3-mount-state.txt`、截图 `01-initial.png`）。
- **自研渲染层通过证据**：`node scripts/screenshot-poc.mjs`（playwright-core + 系统
  Chrome headless，本机 vite preview 127.0.0.1:4173）共 9 张截图、页面 JS 错误 0；
  DOM 统计 tables=2/td=34/static-text=41/textarea=19/radio=4/select=1/date=1/checkbox=2/
  number=1/form-item=24/unsupportedAlerts=0（`scripts/poc-dom-stats.json`）。
- **复核补跑（2026-10-28）**：
  1. `getWidgetRef`+`setFieldValue`：实点按钮写入 `self_kpi_1_score=95`，当前值 `"95"`
     （**字符串，非数字**；`scripts/poc-page-logs.txt`、截图 `03b-scaffold-setfieldvalue.png`）；
  2. `formChange`：无头浏览器向第一个 textarea 真实键入"复核补录输入"，页面日志
     `formChange: self_kpi_1_score = "95复核补录输入"`（model 键数 51）
     （截图 `03c-formchange-typing.png`）；
  3. 窄屏 375×812：`scrollWidth=417>375` 横向溢出 42px、table 父容器 overflow-x=visible
     （`scripts/poc-narrow-viewport.json`、截图 `07-narrow-viewport-375.png`）；
  4. colspan：`mixed-v1-style.json:21` 第一个 table-cell options 含 `colspan:2/rowspan:1`，
     DOM 实测该 td `colspan="2"`、其余 13 个 td 均为 1（`scripts/poc-colspan-check.json`）。
- **fixture 字节一致性**：`scripts/verify-fixture-copy.cjs` 输出 byte-identical: true，
  `scaffold-sanitized.json` sha256=`9804697f…3d590e` 与旧前端源文件一致。
- **截图绝对路径**：`D:/hf-project/oa-worktrees/oa-web-phase0-poc/dynamic-form/screenshots/`
  下 `01-initial.png`、`02-scaffold-setformdata.png`、`03-scaffold-readonly.png`、
  `03b-scaffold-setfieldvalue.png`、`03c-formchange-typing.png`、`04-mixed-filled.png`、
  `05-mixed-readonly.png`、`06-support-matrix.png`、`07-narrow-viewport-375.png`（共 9 张）。

### 3.3 推荐方案与依赖精确版本

**结论（C2 原文，未改动）：不使用 VForm3 到生产依赖，改用自研轻量渲染层。**

理由：① VForm3 官方包只有 Vue 2 + Element UI 构建产物，Vue 3 + Element Plus 下渲染不出
表单（3.2 实测）；② 无官方 Vue 3 版本，第三方 fork 停更；③ 旧 vendored bundle 是 OA 定制
fork 且无法重新打包进现代构建（`templateEditorVendorLayout.checks.js:16-19`）；
④ 真实 formJson 结构极度收敛（业务 widget 仅 `textarea/number` 等、容器仅
`table/table-cell`、options 键仅 `name/textContent`），自研映射面小，942 行原型已通过
全部 API 兼容验证。

**推荐落地形态**（阶段 3 绩效模块迁移时，`src/flow/dynamic-form/` 或
`src/modules/performance/form/`）：
1. 渲染层：`VFormJsonRenderer` + `widgets/*` + `widgetRegistry`（原型生产化：补 TS 类型、
   Vitest 单测、Element Plus 按需引入）；
2. API 兼容层：`setFormJson/setFormData/getFormData(false|true)/getWidgetRef/
   setFieldValue/getFieldWidgets/disableWidgets/enableWidgets/resetForm/validate/formChange`
   与旧 bundle 同构——绩效页面迁移代码可近乎原样复用；
3. 文档适配层：移植旧 `shared/vformDocumentAdapter.js`（纯函数、可单测），渲染前补齐缺失
   widget schema，保留 `VFORM_DOCUMENT_INVALID` 等错误码语义。

**与专题 C1 的衔接（3.4 原文建议，待确认项之一）**：动态表单渲染层解决"表单结构从哪来"
（只依赖 Element Plus，不依赖流程状态）；`src/flow/` 框架解决"表单状态怎么变"
（三页签/动作栏/节点可编辑字段/isH=1），其编辑-只读切换可经渲染层
`setGlobalDisabled`/逐 widget `options.disabled`（旧模式见 `selfFormModel.js:129-139`）实现。
**建议渲染层下沉 `src/flow/dynamic-form/`（或 `src/components/dynamic-form/`）公共能力**，
绩效与未来流程表单共用；绩效特有 KPI 绑定投影（`scoreFormValidation.js`）留在绩效模块；
64 个硬编码流程表单**不改造**为 formJson（总纲 6.3 的"字段配置"是配置对象而非 VForm formJson）。

**依赖精确版本**（小样锁定，可直接带入阶段 1 基座评估）：

| 包 | 精确版本 | 说明 |
|---|---|---|
| vue | 3.5.18 | 小样锁定（latest 3.5.44 可用，建议阶段 1 统一取当时最新稳定版） |
| element-plus | 2.13.5 | 小样锁定 |
| vite | 6.3.5 | 小样锁定 |
| @vitejs/plugin-vue | 5.2.4 | 小样锁定 |
| vform3-builds | 3.0.10 | **仅小样取证用，不进入 oa-web 生产依赖** |
| playwright-core | 1.55.0 | 小样截图取证用 |

**工作量评估（复核修正版）**：渲染层核心可控（原型已证明可行），但"测试框架 + 类型体系"
是先行的固定成本（Vitest + @vue/test-utils 接入、旧 fixture 快照/行为对照、CI 接线），
绩效模块迁移排期应单列；sub-form 容器为最大单点（约 300–500 行），上传/富文本按新方案
对接约 200–400 行，H5 窄屏适配约 150–300 行 + 视觉回归用例。

### 3.4 风险（C2 原文保留）

1. **V1 formJson 真实结构未知（最大风险）**：V1 模板文件在后端服务器
   `D:/OA/performance/template`（`PerformanceProperties.java:14`），本次不可访问；
   V1 可能用到 fixture 外 widget 类型/属性。缓解：迁移 V1 前全量 dump
   `/performance/formBuilder/getJson` 做统计。
2. **校验语义差异**：rules 与 Element Plus 同源 async-validator 可透传，但 trigger 时机、
   required 提示、radio/checkbox int↔string 回填（`EmployeeAssessmentResult.vue:537-543`）
   需按旧行为回归。
3. **`setFormData` 只覆盖已存在键的语义**必须与旧 bundle 严格对齐
   （`selfFormPage.spec.js:116-123`），改成新增键会改变绩效页面数据装配。
4. **旧 bundle 定制功能需等价重建**：模板选择面板（4 个 `get*Template` 入口 +
   `widgetPanelRef.setFormList`）、`@loadTemplate/@saveForm` 契约、`designerConfig`。
5. **设计器缺口**：V1（`setting/FormDesigner.vue`）与 V2（`templates/TemplateEditor.vue`）
   都依赖 v-form-designer，Vue 3 下无替代物，需 Owner 拍板过渡方案。
6. **停更依赖风险（选自研则无此风险）**：vform3-builds 官方 2023-02 停更；第三方 Vue3 fork
   停更且未审计。
7. **窄屏/H5 溢出（实测）**：375px 视口表格型 formJson 横向溢出 42px、无 overflow-x 容器
   （截图 07）；KPI_ADJUSTMENT_V1 为 6 列表格，总纲 2.1 要求 H5 支持绩效表单填写，
   渲染层必须设计窄屏策略（堆叠/横滚/列隐藏）。
8. **原型无测试债**：942 行原型零 Vitest、零类型检查，"API 同构"仅靠 bundle 行号 +
   旧 spec stand-in + 浏览器点击三重佐证，生产化需先补测试框架与差分用例。

### 3.5 未验证项（C2 原文保留，均如实标注）

1. V1 绩效 formJson 真实 widget 分布与属性（后端模板文件在服务器本地路径，未获取）。
2. `/performance/formBuilder/*` 与 `/performance/template/*` 接口在线行为（未调用）。
3. sub-form、file-upload、picture-upload、rich-editor、button(functions)、slot 的旧数据
   兼容（小样未实现，矩阵标注 gap/unsupported，无实测数据）。
4. 旧绩效 V2 karma 单测（真实 vendored UMD）在新前端技术栈下的对照运行（未运行；
   未在旧前端执行任何安装/构建）。
5. Element Plus 版本升级（如 2.14+）对渲染层的影响（小样锁定 2.13.5）。
6. 与旧 bundle 的自动化差分测试（未做，小样无测试框架）。
7. 平板宽度（768px）下表格型 formJson 渲染（仅验证 375px 与 1360px）。

### 3.6 待 Owner 确认（C2 原文保留）

1. **绩效模板设计器路线（关键决策）**：A 自研轻量结构化设计器（KPI_ADJUSTMENT_V1 结构固定
   4n+14 + 14 绑定，可结构化配置生成 formJson）／B 迁移期临时保留旧设计器页面（与总纲
   "新旧前端互不依赖、不互相跳转"有张力，需明确豁免）／C 放弃在线设计、模板离线生成导入。
2. **rich-editor 替代选型**（wangEditor 5 / Tiptap），与富文本专题协同定型。
3. **上传方案**：file-upload/picture-upload 旧绑七牛云/又拍云，新上传组件是否承接、
   历史文件 URL 是否可访问。
4. **V1 formJson 获取方式**：Owner 协调后端导出 V1 模板 JSON（脱敏），或按总纲 5.2
   即时对齐策略迁移时直接读接口。
5. **动态表单渲染层归属**：C2 报告 3.4 建议下沉 `src/flow/dynamic-form/` 或
   `src/components/dynamic-form/` 公共层——**与专题 C1 的边界待确认（未确认项）**：
   即"流程表单字段配置"与"动态表单 formJson 渲染"在 `src/flow/` 内的最终分层。

### 3.7 legacy-issues 待登记状态（编号冲突说明）

C2 报告 §七列有 4 条疑似问题，按其流程说明**未直接写入** `docs/legacy-issues.md`
（授权范围仅 poc 目录 REPORT.md；统一落账由 Controller 在 phase0 汇总时分配编号）。
本次并入时**未代为写入**，原因：`legacy-issues.md` 头部已注明 D1 有 7 条待编号条目、
且 C1 已占用 LI-028~LI-031，C2 的 4 条应与 D1 一起由 Controller 从 **LI-032 起**统一编号，
避免多头分配。四条内容（建议编号占位）：

| 建议编号 | 位置 | 问题 | 建议处置 |
|---|---|---|---|
| LI-C2-01 | `lib/vform/VFormDesigner.umd.js` + `test/unit/specs/performance/v2/templateEditorVendorLayout.checks.js:16-19` | 3.05MB 未压缩定制 bundle 无法重新打包进现代构建链，只能 `<script>` 原生加载 | 登记为迁移阻塞事实（新前端不复用） |
| LI-C2-02 | `src/views/performance/resultManagement/EmployeeAssessmentResult.vue:537-543` | 等级字段 Mongo int vs radio optionItems string，直接 setFormData 不回填，靠页面 String() 兜底 | 新前端统一字符串契约或渲染层自动转换；是否回改后端由 Owner 定 |
| LI-C2-03 | `src/views/performance/v2/templates/kpi-adjustment-v1-scaffold.json` + `shared/vformDocumentAdapter.js:1-18` | 存储快照缺 VForm widget schema 元数据，渲染前必须适配补齐，vendored renderer 会把 table 当字段并崩溃 | 新渲染层容忍两种形态，登记为数据契约缺口 |
| LI-C2-04 | `src/views/performance/setting/FormDesigner.vue:49-79` | getForm 用 code=-1 隐式约定 + err.response.data 回退路径区分"无数据/网络错误"，错误分支重复调用 restoreTemplateType | 新前端按显式错误码重构，旧代码不擅改 |

> 更完整的取证细节（widget 兼容矩阵、DOM 统计、fixture sha256、C2 自己的独立复核处理记录）
> 见 `D:\hf-project\oa-worktrees\oa-web-phase0-poc\dynamic-form\REPORT.md` 全文。

---

## 6. 风险

> 本节汇总第一~三部分中**专题 C1（流程框架/流程图）**的风险；
> 专题 C2（动态表单）的 8 条风险见 3.4（原文保留），此处不重复。

1. **LogicFlow 2.x 节点级样式无文档**：`properties.style` / `textStyle.fill` / 尺寸参数
   均通过读 `node_modules` 源码得出（已注明文件路径）。升级 minor 版本前需重跑小样单测+截图。
2. **fitView 与窗口 resize**：小样中改窄视口后未自动重算（截图 05 只显示前 3 节点）。
   生产需监听容器 resize 重算，或在 H5 用横向滚动 + 固定缩放。
3. **旧设计器保存格式的"隐性字段"**：旧 GoJS model 可能带 `loc`、`remark`、`text`（连线文字）、
   节点 `size` 等字段，反向转换目前只保证 key/stepType/text/tacheId/loc/lineId/from/to
   与 figure/fill 规则（2.1.5）。**未用真实历史模板数据验证**（需连库或导出样例，本次未做）。
4. **连线条件/监听器未实现**：旧设计器本身不支持（`WfDraw.vue:282-284`），
   新设计器若补齐属"新增能力"，需 Owner 确认是否做（避免范围蔓延）。
5. **64/94 表单口径差异**：总纲记 64 个流程表单，实测 `views/flow/form/` 下 94 个 `.vue`
   （含未被路由引用的历史文件与子组件目录文件）。以专题 A 的路由级台账为准。
6. **按钮显隐规则的边界 case**：`isCancel` 含 `isAdmin` 兜底分支（`HolidayApply.vue:385`），
   管理员在任何未归档页面都能撤销——迁移时保持原样，但建议 Owner 确认是否有意为之。
7. **GoJS 授权状态未知**：无法从代码判断旧前端是否购买过 GoJS 授权；
   "许可证收益"按"未授权即风险"陈述，请 Owner 知悉。
8. **实例图形态/布局与旧版存在 5 项差异**（布局算法、分支汇聚形态、画布行为、
   开始结束形态、连线样式，详见 2.2.5）：小样证明的是"数据与状态语义正确"，
   不是"像素级复现"。若阶段 2 验收要求新旧并排视觉一致，需按 2.2.5 处理建议追加工作。

## 7. 未验证项（明确说明，未写成已验证）

> 本节为**专题 C1**的未验证项；专题 C2 的 7 条见 3.5（原文保留）。

- 未启动后端、未连数据库、未访问生产环境（遵守本次任务硬性约束）；
  `/process/*` 接口的**真实返回字段**依据旧前端消费代码与后端 Controller 签名推断，
  未做在线请求验证。
- 未用真实流程模板数据（数据库中的 `nodeDataArray/linkDataArray`）做往返转换验证；
  小样用的是按旧格式手工构造的数据（`src/flow/sampleData.ts`）。
- **释放态（actState=5）与补偿等待（actState=7）只有单测覆盖、无截图样例**：
  样例数据未含这两个状态的节点，截图仅覆盖已过/当前/未过三态。
- `@logicflow/extension`（设计器 dnd 等）本次未安装、未验证。
- X6 方案未做小样，对比结论中"双向转换难度更高"为基于数据模型差异的推断，非实测。
- H5 深联（双指缩放、横滑）未实现。
- 动态表单（VForm 兼容）不在本文范围：C2 同事报告已完成
  （`oa-web-phase0-poc/dynamic-form/REPORT.md`），并入动作见文首说明。
- 截图 05 暴露的 fitView resize 问题未修复（小样范围外，已记入第 6 节风险 2）。
- Playwright 使用系统 Edge（channel: 'msedge'），未执行 `playwright install`，
  未验证 Chromium/Firefox 通道。

## 8. 待 Owner 确认

> 本节为**专题 C1**待确认项；专题 C2 的 5 条（含绩效设计器路线关键决策）见 3.6。

1. **流程图定型**：审批页只读图 + 模板设计器均采用 `@logicflow/core@2.2.5`（Apache-2.0），
   写入 `docs/decisions.md`（D6 尾项）。是否同意放弃 X6 备选？
2. **GoJS 移除**：确认旧前端 GoJS 授权状态口径（是否曾购买），以及"重写版不再引入商业图库"的决策。
3. **设计器范围**：新设计器是否只需等价旧能力（节点+连线+tacheId 绑定+checkData 校验），
   连线条件/监听器继续不做？
4. **状态机口径**：`isCancel` 的管理员兜底分支、`isRecall`/`isOprate` 的判定是否原样保留
   （见风险 6）？
5. **目录口径**：任务指令中同时出现小样目录 `oa-web-phase0-poc/flow-chart/`（截图绝对路径要求）
   与 `oa-web-phase0-poc/flow/`；本次按截图路径要求建于 `flow-chart/`，
   统计脚本在 `oa-web-phase0-poc/scripts/`，均在 POC 目录内未外溢。如需统一到 `flow/` 请告知。
6. **legacy-issues 登记项**：以下 4 条 C1 候选**已写入 `docs/legacy-issues.md`
   （LI-028～LI-031，2026-10-28，状态"待裁定"）**，总纲 8.4"只登记不擅改"机制闭环：
   - LI-028 `WfConstants.ACT_STATE_*` 命名与实际渲染语义 4 项矛盾
     （1 就绪/已过、2 运行/正处理、4 完成/取消、7 活动取消/补偿等待，2.1.3）；
   - LI-029 设计器连线条件编辑未实现（`WfDraw.vue:282-284`）；
   - LI-030 60 个表单复制同一套按钮显隐 computed，无公共抽取（维护风险）；
   - LI-031 `flow-instshow.js` 自绘 SVG 与 GoJS 包（1460KB 商业软件）共存，
     GoJS 对实例图实属冗余且授权状态不明。

---

## 附录 A：本次实际执行的命令清单（可复现）

```bash
# 只读统计（脚本位于 D:\hf-project\oa-worktrees\oa-web-phase0-poc\scripts\）
node scripts/stat-flow-forms.cjs    # 94 个流程表单的公共模式重复度、行数分布、isFormEdit 抽样
node scripts/stat-flow-apis.cjs     # flow store 全部 action 接口 + 表单直连接口频次与抽样清单

# 小样（D:\hf-project\oa-worktrees\oa-web-phase0-poc\flow-chart\）
pnpm install       # 退出码 0；精确版本锁定
pnpm test          # 退出码 0；Test Files 1 passed / Tests 14 passed
pnpm build         # 退出码 0；vue-tsc --noEmit 通过；452.18 kB / gzip 124.47 kB
pnpm screenshot    # 退出码 0；5 张截图写入 screenshots/（Edge headless, 127.0.0.1:5198）
# 注：以上四条于 2026-10-28 执行两轮——初版后按独立复核意见修正
# （释放态白底、反向分支/汇聚断言、引用方清单），修正后重跑结果同上。

# 体积与许可证实测
du -k node_modules/@logicflow/core/dist/index.min.js        # 412 KB
npm pack @antv/x6@3.1.8 && du -k package/dist/x6.min.js     # 572 KB
du -k D:/hf-project/oa/frontend/static/js/workflow/go.js    # 1460 KB
npm view @logicflow/core license   # Apache-2.0
npm view @antv/x6 license          # MIT

# 动态表单小样（D:\hf-project\oa-worktrees\oa-web-phase0-poc\dynamic-form\，专题 C2 执行）
pnpm install                        # 退出码 0；vform3-builds@3.0.10 等精确锁定
pnpm build                          # 退出码 0；存档 scripts/final-build-output.txt
node scripts/screenshot-poc.mjs     # 退出码 0；9 张截图 + 页面 JS 错误 0
node scripts/verify-fixture-copy.cjs  # byte-identical: true
```

## 附录 B：关键源码索引

| 主题 | 文件:行 |
|---|---|
| 三页签/按钮区/意见区/流程图页签/日志页签/弹窗 | `src/views/flow/form/human_resource/HolidayApply.vue:6-13, 17-24, 158-160, 168-175, 180-184` |
| 按钮显隐规则（isH/isFormEdit/isOprate/isRecall/isCancel/isAdmin） | 同上 `:354-386`；复制件 `admin_office/CarSpotting.vue:481-502` |
| 保存/提交/选处理人/撤销/撤回/调度/回退 | 同上 `:1107-1167, 1280-1311, 1332-1362, 1383-1444` |
| 业务接口三件套与参数结构 | 同上 `:1071, 1111, 1118-1154` |
| ActionBar 原型 | `src/views/flow/form/fin_reimbursement/reimburseApply/components/WorkflowActionBar.vue:1-71` |
| 公共流程接口 store | `src/store/modules/flow/index.js:15-103`；`src/store/modules/flow/manage/base/index.js:16-38` |
| 实例流程图组件与 mock 结构 | `src/views/flow/base/show/WfInstShow.vue:33, 108-174` |
| 模板流程图组件与数据整理 | `src/views/flow/base/show/WfModShow.vue:104-215` |
| 设计器组件与保存 | `src/views/flow/base/draw/WfDraw.vue:152-195, 297-347` |
| 设计器页面 | `src/views/flow/manage/mod/Index.vue:7-9, 80-82` |
| 流程常量 | `static/js/workflow/flow-desinger.js:4-28` |
| 实例图状态→颜色 | `static/js/workflow/flow-instshow.js:854-944`；`static/js/workflow/sw/flowdraw.css:19（白底基类）,68-111` |
| 旧版实例图布局推算 | `static/js/workflow/flow-instshow.js:295-360`（x=来源x+宽+20、分支首目标同 y 其余+30）、`:1009` |
| 待办/已办跳转 query（6 参，无 wfId） | `src/views/flow/Index.vue:564`；`src/views/flow/base/rela_proc/RelaProc.vue:141-147` |
| 新建入口 query | `src/views/flow/new/New.vue:109-113`（wfId+tacheCode=wfApply）；`src/views/flow/new/NewMod.vue:105-109`（wfModId+tacheCode=wfApply） |
| 模板图只读渲染 | `static/js/workflow/flow-display.js:1-60, 222-233` |
| 设计器校验规则 | `static/js/workflow/flow-desinger.js:106-343` |
| 后端流程实例接口 | `backend/src/main/java/com/hongfa/oa/app/modules/process/controller/ProcessTaskController.java:161-167, 175-249, 640-666, 693-721, 788-790, 877-878` |
| LogicFlow 2.x 节点级样式/尺寸 | `node_modules/@logicflow/core/lib/model/node/RectNodeModel.js:79-86`、`CircleNodeModel.js:66-71`、`DiamondNodeModel.js:72-81`、`BaseNodeModel.js:361-366`；只读选项 `lib/options.d.ts:53,56` |
| 动态表单（C2）旧前端索引 | `lib/vform/VFormDesigner.common.js:72625-72630,72636-72639,72797-72799`（渲染器行为）；`src/views/performance/setting/FormDesigner.vue:2,35,49,84,118`、`setting/FormRender.vue:3,40`、`v2/templates/TemplateEditor.vue:143-147`、`v2/selfForm/SelfForm.vue:174-182`、`v2/evaluatorScore/EvaluatorScore.vue:321-329`、`myPerformanceManagement/Report.vue:44,95`、`resultManagement/EmployeeAssessmentResult.vue:136,491,537-543`；完整索引见 C2 报告 §一 |

---

*文档状态：第一~三部分已完成并附证据（第三部分为专题 C2 结论原文并入，未改动其结论）。
所有"已验证"均来自 2026-10-28 本机实际执行；未执行项已在第 7 节（C1）与 3.5（C2）列明。
遗留动作：① C2 的 4 条 legacy-issues 待 Controller 从 LI-032 起统一编号（3.7）；
② decisions.md 的 D6 定型（流程图 LogicFlow 2.2.5 + 动态表单纯自研渲染层）由主控收口。*

---

## 附：独立复核处理记录（C1，2026-10-28）

| # | 复核意见 | 核实结论 | 处理 |
|---|---|---|---|
| 1 | CateModSelector/FlowModSelector 非流程图引用方 | **成立**。二者仅 `name:'flowdraw'` 组件名残留（`FlowModSelector.vue:45`、`CateModSelector.vue:49`）；精确 grep：`new FlowDisplay` 仅 WfModShow.vue:159、`new FlowDesigner` 仅 WfDraw.vue:217、`flowdraw.` 仅 WfInstShow.vue:130,140 | 2.1.1 已更正引用方清单并加更正说明 |
| 2 | 释放态(actState=5)填充色与旧版不符且未申报 | **成立**。`.WFNODE` 白底 `#FFFFFF`（flowdraw.css:19），`.FREEED` 仅加红色虚线边框（:98-101）；小样原给 `#7e7e7f` 灰底 | convert.ts 改为白底+红虚线；补 fill/strokeDasharray 单测断言；2.1.3 表格改为背景色/其他两列并注明基类白底；未验证项补"释放/补偿等待无截图样例" |
| 3 | 实例图布局是新算法非旧版复现，差异未分析 | **成立**。旧版 x=来源x+宽+20（:326）、分支首目标同 y 其余+30（:318-322）、回退/子流程特殊分支（:332-360）；FORK/JOIN 为 16×16 gif 图标+矩形本体（flowdraw.css:125-134、:14-26）；旧容器定高 520px 横滑（WfInstShow.vue:20） | 新增 2.2.5"小样与旧版实现的差异"5 项及处理建议；风险新增第 8 条 |
| 4 | "7 个 query 参数"来源归属不准确 | **成立**。Index.vue:564 与 RelaProc.vue:141-147 均只传 6 参（无 wfId）；wfId 仅 New.vue:109-113；NewMod.vue:105-109 用 wfModId | 1.1.3 重写为"审批态 6 参 + 新建入口 wfId/wfModId"；1.2 第 1/3 条同步 |
| 5 | 复制样例举歪（CarSpotting 用 applyMan 非 recMan） | **成立**。CarSpotting.vue:490 用 `form.applyMan.value`，与 HolidayApply 一字不差；`form.recMan.value` 用于 ContractCachetApply.vue 等 5 个合同类表单 | 1.1.1 已更正 |
| 6 | 反向保存描述漏分支/汇聚 | **成立**。convert.ts 反向对分支/汇聚也写 `figure='Diamond'/fill='#D8D8D8'`（与旧行为一致），初版描述与测试只覆盖开始/结束 | 2.2.4 描述改为"开始/结束(Circle)/分支/汇聚(Diamond)均带、工作节点不带"；测试补分支节点断言 |
| 7 | legacy-issues 断头 | **成立**。原文件仅 LI-001~LI-027 | 已追加 LI-028~LI-031 四条 C1 候选；同步更新头部编号说明（D1 建议从 LI-032 起） |
| 8 | 动态表单未并入且无并入时点 | **部分成立**。C2 报告已完成（dynamic-form/REPORT.md，2026-10-28；结论 VForm3 不可用于 Vue3、推荐自研渲染层） | 文首补充 C2 状态与并入机制（主控收口、结构预留第三部分）；未验证项同步 |
| 9 | 框架设计缺打印一环 | **成立**。旧 WorkflowActionBar.vue:10 有 print 按钮（isCashier||isSubmitPaperDocuments，emit print）；总纲 6.3 要求动作栏内置打印 | 1.2 第 2 条补打印按钮归属与 beforefn/afterfn 编排；第 5 条迁移清单补打印入口；1.1.5 打印条目补充说明 |
| 10 | "草稿"派生状态无旧代码依据 | **成立**。旧代码无显式草稿概念，isFormEdit 同时覆盖未发起与发起节点编辑态；退回态亦无独立标志 | 1.2 第 3 条改为如实描述并标注"设计推断、未确认，待阶段 2 核对表确认" |
| 11 | ACT_STATE 矛盾面比文档写的更广 | **成立**。矛盾共 4 项：1 就绪/已过、2 运行/正处理、4 完成/取消、7 活动取消/补偿等待 | 2.1.3 与 LI-028 均写全 4 项 |
| 12 | 两处行数口径差 1 | **成立**。`wc -l` 实测 flow-display.js=408、flow-desinger.js=728 | 2.1.1 数字已修正 |
