# 任务核对表 T-0007：流程表单公共框架（一）——6 状态机、多态表单外壳、审批动作栏、流程日志与审批公共弹窗

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0007` |
| **所属阶段** | 阶段 2：公共框架与试点（第 2 卡 / 公共层先行合并） |
| **任务分支** | `feat/T-0007-flow-shell-and-actions` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0007` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |
| **参照的后端基准 commit** | `94e9638b`（`ProcessTaskController.java`、`FmTaskLogServiceImpl.java` 等） |

说明：核对表严格对照旧源码 `文件:行` 与后端接口契约编写，并在开发/自测过程中逐项核实勾对。

---

## 二、流程公共接口契约（`src/api/flow/` 对照旧前端与后端源码）

- [x] **`pageProcTaskLogApi`（分页查询流程任务日志）**：
  - 旧前端：`src/store/modules/flow/index.js:78-80`
  - 后端：`ProcessTaskController.java:147-153`（`GET /process/inst/pageProcTaskLog`，入参 `procInstId, pageNo, pageSize`）
  - 响应类型：`PageResult<FlowTaskLogItem>`（含 `actName, dealUserName, actionName, createTime, dealTime, useTime, suggest`）
- [x] **`listActTaskLogApi`（获取单环节任务日志列表）**：
  - 旧前端：`src/store/modules/flow/manage/base/index.js:36-38`
  - 后端：`ProcessTaskController.java:161-167`（`GET /process/inst/listActTaskLog`，入参 `procInstId, actInstId`）
- [x] **`getRefundableActApi`（获取可回退活动节点列表）**：
  - 旧前端：`src/store/modules/flow/index.js:63-65`
  - 后端：`ProcessTaskController.java:693-698`（`GET /process/inst/getRefundableAct`，入参 `taskId`）
  - 响应类型：`Array<{ key: string | number; label: string }>`
- [x] **`backDirectApi`（回退到指定活动节点）**：
  - 旧前端：`src/store/modules/flow/index.js:58-60`
  - 后端：`ProcessTaskController.java:707-722`（`POST /process/inst/backDirect`，入参 `{ taskId, toActInstId, note }`）
- [x] **`finishTaskApi`（任务调度 / 提交审批）**：
  - 旧前端：`src/store/modules/flow/index.js:68-70`
  - 后端：`ProcessTaskController.java:640-666`（`POST /process/inst/finishTask`，入参 `{ taskId, note, nextStaffId? }`）
- [x] **`checkManTaskApi`（校验是否需要人工确认下一环节处理人）**：
  - 旧前端：`src/store/modules/flow/index.js:98-102`、`HolidayApply.vue:1301-1302, 1413-1414`
  - 后端：`ProcessTaskController.java:175-249`（`GET /process/inst/checkManTask`，入参 `{ taskId?, wfId? }`）
  - 归一化逻辑：返回值支持布尔与字符串 `'true'` 归一化为 `boolean`
- [x] **`cancelProcessApi`（撤销流程）**：
  - 旧前端：`src/store/modules/flow/index.js:50-53`
  - 后端：`ProcessTaskController.java:850-866`（`POST /process/inst/cancelProcess`，入参 `{ wfInstId, taskId?, note? }`）
- [x] **`recallProcessApi`（发起人撤回流程）**：
  - 旧前端：`src/store/modules/flow/index.js:54-56`
  - 后端：`ProcessTaskController.java:788-823`（`GET /process/inst/toWfApply`，入参 `{ taskId }`）
- [x] **`urgeTaskApi`（任务催办）**：
  - 旧前端：`src/store/modules/flow/index.js:73-75`
  - 后端：`ProcessTaskController.java:498-514`（`POST /process/inst/urgeTask`）
- [x] **关联流程查询接口**：
  - `pageRelaProcApi`：旧前端 `src/store/modules/flow/index.js:20-22`，`GET /process/inst/pageRelaProc`
  - `listBidProcApi`：旧前端 `src/store/modules/flow/index.js:83-85`，`GET /busi/bid/listBidProc`，入参 `{ bidId }`
  - `listProjectProcApi`：旧前端 `src/store/modules/flow/index.js:88-90`，`GET /project/build/listBidProc`，入参 `{ projectId }`
- [x] **表单工厂层（`src/api/flow/form-factory.ts`）**：
  - 对照 `docs/phase0-flow-and-vform.md` §1.1.4 表 B 与 `HolidayApply.vue:1118-1166`
  - 定义 `WfBaseMsgPayload`（`wfInstId, wfId, wfTitle, importance, nextStaffId`）与 `FlowSubmitPayload<TEntity, TKey>`
  - 提供 `createFlowFormApi<TInfo, TSavePayload>(basePath, options?)` 工厂函数（生成标准 `getInfo(wfInstId)`、`save(payload)`、`submit(payload)`）

---

## 三、6 状态机与动作编排（`src/flow/composables/`）

- [x] **`useFlowState.ts` 与 `computeFlowState`（严格对齐 `HolidayApply.vue:361-386`、`CarSpotting.vue:481-502`、`D15`）**：
  - `isAdmin`：`Number(userType) === 1 || Number(userType) === 2`（:362-364）
  - `isH`：`String(query.isH) === '1'`（:366-368）
  - `isFormEdit`：`!isH && String(currUserId) === String(creatorUserId) && (!procInstId || tacheCode === 'wfApply')`（:369-372）
  - `isRecall`：`!isH && hasProcInstId && String(currUserId) === String(creatorUserId) && tacheCode !== 'wfApply'`（:373-375）
  - `isOprate`：`!isH && hasProcInstId && tacheCode !== 'wfApply' && (String(currUserId) === String(query.userId) || isAdmin)`（:376-379）
  - `isCancel`：四分支或（① `!isH && tacheCode === 'wfApply' && wfInstId > 0 && currUser == creator`；② `isOprate`；③ `!isH && !hasProcInstId && wfInstId > 0 && (currUser == query.userId || isAdmin || currUser == creator)`；④ `isAdmin`）（:380-386）
  - **派生态与 D15 约束**：不设独立“草稿”态；状态徽标文案按状态优先级推导（`isH → 已归档`、`isFormEdit → 填写中`、`isOprate → 待办理`、其余 `查看中`）；意见框显隐 `showOpinionBox = switchType === 1 && !isH && (isCancel || isOprate)`（对齐 `HolidayApply.vue:158`）
  - 兼容创建人 ID 字段名（`applyMan`、`recMan` 等）及新建 URL（`wfId` / `wfModId` + `tacheCode=wfApply`）与审批态 URL（6 参数，无 `wfId`）
- [x] **`resolveFlowActions.ts`（操作按钮显隐判定）**：
  - 对照 `HolidayApply.vue:17-24` 与 `WorkflowActionBar.vue:10-19`
  - 计算 `showSave`、`showSubmit`、`showFinishProc`、`showBackDirect`、`showRecall`、`showCancel`、`showPrint`
  - 支持传入 `accountInvalidFlag`、`isCashier`、`canPrint`、`isSubmitPaperDocuments` 等业务扩展覆盖项
- [x] **`useFlowActionController.ts`（统一动作编排）**：
  - `save(onSaveHook)`：触发保存并反馈结果
  - `submit(onSubmitHook, onValidateHook)`：校验钩子 → `checkManTaskApi` → 人工选人弹窗回填 `nextStaffId` 或直接提交发起
  - `onFinishProc(params, onFinishHook)`：强制校验 `note.trim()` 非空，为空时提示“请填写您的审批意见或建议”并聚焦到意见框；非空则 `checkManTaskApi` → 选人或直接 `finishTaskApi`（对齐 `HolidayApply.vue:1394-1431`）
  - `cancelProcess(wfInstId, note)`：MessageBox 确认 → `cancelProcessApi` → 成功提示并返回（`window.history.go(-1)`）
  - `recallProcess(taskId)`：MessageBox 确认 → `recallProcessApi` → 成功提示并返回
  - `backDirect()`：唤起 `BackDirectDialog`
  - `print()`：调用 `@/core/lodop` 的 `browserPrint` / `printWithFallback`（桌面生效，H5 屏蔽，`D14`）

---

## 四、多态表单外壳与单份定义渲染器（`src/flow/components/`）

- [x] **`FlowShell.vue`（三页签外壳）**：
  - 对齐样板 `docs/visual-baseline/controller-prototype/index.html:95-126`、`styles.css:12,47-59,69-75`
  - 页头 `.form-heading`（eyebrow、主标题、状态徽标、顶部操作区插槽）
  - 三页签栏 `.form-tabbar`：`1 流程表单`、`2 流程图`（预留 `#diagram` 插槽与骨架占位）、`3 流程日志`（内置 `FlowLogPanel`）
  - 表单页签布局 `.form-layout`：左侧主卡片（分节槽位、内置意见分节、填表说明卡片）、右侧粘性填写导航 `.form-rail > .form-index`（响应式 `<=760px` 隐藏）
  - 底部吸底动作栏 `FlowActionBar`，自动挂载 `BackDirectDialog`、`SelDealManDialog`、`RelaProcDialog`
- [x] **`FlowSection.vue`（表单分节容器）**：
  - 带分节编号 `section-number`（如 `01`、`02`）、标题、副标题与内容槽
- [x] **`FlowFieldGrid.vue`（单份定义多态字段渲染器）**：
  - 消除编辑/只读双模板重复（`LI-030`）
  - 接收 `fields: FlowFieldSchema[]`、`modelValue`、`isFormEdit`
  - 自动切换可编辑输入控件（文本、文本域含字数统计、数字含单位后缀、下拉、字典选择、日期选择、插槽）与只读文本展示（支持 `displayKey`）
- [x] **`FlowActionBar.vue`（统一审批动作栏）**：
  - 桌面端与移动端自适应吸底栏（含 `safe-area-inset-bottom`）
  - 内置保存、提交、审批提交、回退、撤回、撤销、打印按钮与扩展插槽
  - 打印介质 `@media print` 自动隐藏，移动端 H5 默认不展示打印按钮（`D14`）

---

## 五、流程日志与三大审批公共弹窗（`src/flow/components/`）

- [x] **`FlowLogPanel.vue`（流程任务日志面板）**：
  - 对照旧 `src/views/flow/base/log/FlowLog.vue:1-136`
  - 基于 `OaTable` 展示 7 列：活动节点 `actName`、操作人 `dealUserName`、操作状态 `actionName`、接收时间 `createTime`、操作时间 `dealTime`、操作耗时 `useTime`、操作建议 `suggest`
  - 分页联动，`procInstId > 0` 时调用 `pageProcTaskLogApi`
- [x] **`TaskLogDialog.vue`（环节任务日志弹窗）**：
  - 对照旧 `src/views/flow/base/log/TaskLog.vue:1-126`
  - 基于 `OaDialog` 展示当前任务单环节日志详情表格与处理意见
- [x] **`BackDirectDialog.vue`（流程回退弹窗）**：
  - 对照旧 `src/views/flow/base/back_direct/BackDirect.vue:1-77`
  - 打开时调 `getRefundableActApi({ taskId })` 获取退往节点
  - 修复旧代码 `:67-68` 先 emit 再请求的缺陷，在 `backDirectApi` 成功后提示并触发成功回调
- [x] **`SelDealManDialog.vue`（选下一环节处理人弹窗）**：
  - 对照旧 `src/views/flow/base/sel_deal_man/SelDealMan.vue:1-184`
  - 筛选条件（全部/上线 `isOnLine`、姓名 `staffName`）、左侧 `OaOrgTree` 联动 + 右侧员工单选
  - 未选人提交时提示“请选择处理人！”
- [x] **`RelaProcDialog.vue`（关联流程弹窗）**：
  - 对照旧 `src/views/flow/base/rela_proc/RelaProc.vue:1-157`
  - 展示 6 列关联流程表格，支持 `bidId > 0` 或 `projectId > 0` 加载
  - 点击行跳转按 `row.baseUrl` + 6 个审批态参数跳转，进行 `?? ''` 空值保护（`D22`）

---

## 六、样式令牌与设计系统（`src/styles/tokens.scss`）

- [x] **表单与流程专属设计令牌**：
  - 补充状态徽标背景/边框/文字令牌（`--status-badge-*`）
  - 补充分节编号色令牌（`--section-number`）
  - 补充页签下划线与激活态令牌（`--tabbar-*`）
  - 补充只读纯文本展现令牌（`--readonly-*`）
  - 补充吸底操作栏背景/边框/阴影令牌（`--form-actionbar-*`）
  - 补充填写导航与填表说明区令牌（`--form-index-*`、`--form-instructions-*`）
  - 补充流程面板与提示令牌（`--process-panel-*`、`--action-hint-*`）
  - 严守 D18 颜色门禁：组件样式零硬编码 hex/rgb/hsl，全部通过 `var(--...)` 引用

---

## 七、单测验证与门禁检查

- [x] `tests/unit/flow/use-flow-state.spec.ts`：全覆盖 6 状态量、四分支、参数边界与意见框计算
- [x] `tests/unit/flow/resolve-flow-actions.spec.ts`：覆盖按钮显隐与业务扩展项覆盖
- [x] `tests/unit/flow/flow-field-grid.spec.ts`：覆盖编辑/只读多态切换、`displayKey` 与自定义插槽
- [x] `tests/unit/flow/flow-action-controller.spec.ts`：覆盖提交前选人分支、审批意见必填拦截、回退/撤销/撤回
- [x] `tests/unit/flow/flow-dialogs-and-log.spec.ts`：覆盖日志与三大弹窗核心交互
- [x] 单文件 ≤ 400 行检查（ESLint `max-lines`）
- [x] 零 `eslint-disable` / `@ts-ignore` / `@ts-expect-error`
- [x] 零越层导入（`axios` 仅限 `src/core/http/`，`@/core/http` 仅限 `src/api/`、`src/core/`）
- [x] `pnpm verify` 全部通过，退出码为 0
