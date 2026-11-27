# 任务核对表 T-0011：阶段 2 试点 ②——费用报销（ReimburseApply，`/flow/ReimburseApply`）复杂流程表单

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0011` |
| **所属阶段** | 阶段 2：公共框架与试点（试点 ② 复杂超千行流程表单，`D11.1`） |
| **任务分支** | `feat/T-0011-pilot-reimburse-apply` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0011` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |

说明：核对表严格对照旧前端 `ReimburseApply.vue`（2103 行）、`reimburseApply/` 下 9 个子组件与 5 个纯函数文件、`BuildModal.vue`（232 行）以及后端相关 Controller/DTO 源码，逐项记录 `文件:行` 依据并在实现完成后打勾。

---

## 二、HTTP 与业务接口契约（旧前端与后端对照）

- [x] **费用报销流程接口（`src/api/flow/reimburse.ts`，基于 `createFlowFormApi`）**：
  - 详情查询：`GET /reimburse/getInfo?wfInstId=...`；旧前端 `ReimburseApply.vue:788`，后端 `ReimburseController.java:73-79`；
  - 流程保存：`POST /reimburse/save`；旧前端 `ReimburseApply.vue:1510`，后端 `ReimburseController.java:47-51`；
  - 流程提交：`POST /reimburse/submit`；旧前端 `ReimburseApply.vue:1538`，后端 `ReimburseController.java:41-45`；
  - 账户更正：`POST /reimburse/updateAccount`；旧前端 `ReimburseApply.vue:1674`，后端 `ReimburseController.java:106-137`；
  - 保存/提交请求体契约：`ReimburseSaveSubmitPayload` 严格对照 `ReimburseApply.vue:1559-1592` 与 `WfReimbursementApply.java:15-26`：
    - `wfBaseMsg: { wfInstId, wfId, wfTitle, importance, isHide, nextStaffId }`；
    - `reimbursement: { wfInstId, wfId, wfCode: 'reimburseApply', wfTitle, importance, isHide, nextStaffId, applyMan, orgName, entId, orgId, taxpayer, isProject, isCorporateAccount, accountOwner, depositBank, accountNumber, invalid, totalAmount, remark, projectName, projectId }`（剥离 `applyManName` 与 `applyDate`）；
    - `reimbursementItems: ReimbursementItemDto[]`（每项 `expenseDate` 格式化为毫秒时间戳）；
    - `attaches: UploadedFileItem[]`。
- [x] **发票核验与财务/差旅基础数据接口（`src/api/flow/reimburse.ts`）**：
  - 发票核验：`POST /invoice/validateInvoice`（参数 `{ fileId, taxpayer }`）；旧前端 `ReimburseApply.vue:1032`，后端 `InvoiceController.java:71-200`；
  - 纳税人识别号下拉：`GET /taxpayerIdentification/getSelectList`；旧前端 `ReimburseApply.vue:1595`，后端 `TaxpayerIdentificationController.java:115-129`；
  - 银行账户列表：`GET /bankAccount/getAccounts`；旧前端 `ReimburseApply.vue:1603`，后端 `BankAccountController.java:33-36`；
  - 费用报销科目叶子节点：`GET /expenseCategories/getLeafList`；旧前端 `ReimburseApply.vue:1620`，后端 `ExpenseCategoryController.java:115-129`；
  - 近一年本人出差流程：`GET /busi/trip/getForLastYearByUser`；旧前端 `ReimburseApply.vue:1635`，后端 `TripController.java:78-81`。
- [x] **在建项目选择接口（`src/api/project/build.ts`）**：
  - 登记人列表：`GET /project/build/listRegistrant`；旧前端 `BuildModal.vue:157`，后端 `BuildProjectController.java:277-281`；
  - 在建项目分页：`POST /project/build/page`（请求体 `{ registrant, keyword, pageNo, pageSize, flag }`）；旧前端 `BuildModal.vue:175`，后端 `BuildProjectController.java:94-111`。
- [x] **接口聚合导出**：
  - 所有新接口在 `src/api/index.ts` 聚合导出，严守 D18 机器门禁。

---

## 三、纯函数与计算逻辑层（`src/modules/flow/reimburse/utils/reimbursePure.ts`）

- [x] **两位小数精度加减法**：
  - `addAmount(a, b)` 与 `subtractAmount(a, b)`；旧前端 `ReimburseApply.vue:1754-1761`。
- [x] **金额校验纯函数（对齐 `amountValidator.js:1-65`）**：
  - `isAmountNaN(amount)`：`null`、`''`、`undefined` 或非有限数字返回 `true`；
  - `isAmountNegative(amount)`：负数判定；
  - `validateAmountForSave(amount)`：非数字提示“报销金额不能为非数字”，负数提示“报销金额不能为负数”；
  - `validateAmountForSubmit(amount)`：空或空白提示“请填写报销金额”，其余同保存。
- [x] **日期格式化与提交转换（对齐 `dateFormatter.js:1-41`）**：
  - `formatExpenseDateForSubmission(dateValue)`：空或非法返回 `0`，有效返回毫秒时间戳；
  - `formatItemsForSubmission(items)`：不可变转换明细数组中的 `expenseDate`；
  - `normalizeDateDisplay(dateValue)`：毫秒时间戳或日期字符串格式化为 `YYYY-MM-DD`。
- [x] **发票状态映射与分配计算（对齐 `invoiceStatusMapper.js`、`manualVerificationAggregator.js`、`fileSizeFormatter.js`）**：
  - `mapInvoiceVerificationStatus(invoice)`：`manualVerificationRequired -> warning`，`requiredVerification === false -> danger`，`requiredVerification === true -> success`，`verificationResult === '核验正确' -> success`，其余 `danger`；
  - `isInvoiceUsable(invoice)`：`verificationStatus === true || manualVerificationRequired === true`；
  - `getInvoiceRemainingAmount(invoice, currentRowAllocated, isSelected)`：严格复刻已选（扣减其他行份额）与未选（扣减总已分配）口径；
  - `isInvoiceDisabledInSelection(invoice, selectedFileIds, currentRowAllocated, rowResidue)`：不可用置灰；已选中不置灰；未选中且 `rowResidue <= 0` 或剩余额度 `<= 0` 时置灰；
  - `aggregateManualVerification(invoices)`：汇总人工核验标记与数量；
  - `computeInvoiceUploadStats(invoices)`：汇总已上传/可用/需人工核验/不可用发票数量与金额；
  - `formatFileSize(bytes)`：人类可读大小，保护 `<= 0` 返回 `'0.0 B'`。
- [x] **动态流程标题生成 `buildReimburseWfTitle`**：
  - 对照旧前端 `ReimburseApply.vue:668-704`；
  - 格式：`${applicantName}_费用报销_(${科目1}￥${金额1}元,...)_总￥${totalAmount}元`；无金额仅拼接科目，无科目明细仅保留总金额或流程名。
- [x] **保存/提交/更正账户表单校验**：
  - 对照旧前端 `ReimburseApply.vue:1426-1504,1648-1666`；
  - `validateReimburseForSave`：逐行校验 `validateAmountForSave`；
  - `validateReimburseForSubmit`：严格保持 8 大步（单位、对公、项目、所有人、账号、开户行、明细空、逐行明细类型/金额/事由/发票金额覆盖报销金额）校验顺序与文案；
  - `validateAccountForUpdate`：更正账户时对公所有人、账号、开户行非空校验。
- [x] **详情回填转换纯函数 `normalizeReimburseDetailItems`（落实 `LI-061`）**：
  - 每行 `allocatedAmount` 按其 `reimbursementInvoices` 的 `amountUsed` 真实累加；
  - 顶层 `invoices` 按 `fileId` 去重合并，跨行绑定时累加 `allocatedAmount`，并重新计算 `fullAllocated`。
- [x] **原生 Canvas 图片压缩纯函数 `compressInvoiceImage`（落实 `LI-062`）**：
  - 文件 `<= 3MB` 原样返回；
  - 超过 3MB 使用原生 `Image` + `HTMLCanvasElement`（限制最大宽高 1920×1920），以质量 0.85 递减至 0.3 压缩为 `File`，零第三方依赖。

---

## 四、组合式状态编排与子组件架构

- [x] **发票上传与选择组合式状态 `useReimburseInvoices.ts`**：
  - 未选纳税人时拦截提示“请先选择费用归属单位”；
  - 上传文件格式、大小、同名校验，过滤清单纯文本多行提示（落实 `LI-062`）；
  - 发票号码重复校验与弹窗状态机（分配额度 `min(rowResidue, invoiceResidue)`、全选/取消全选、单行发票删除时不误删号码池、清空本行发票）；
  - 删除无效发票与删除所有发票（已绑定时拦截）。
- [x] **报销表单主编排 `useReimburseForm.ts`**：
  - 接入 `useFlowState()` 6 状态，派生 `isCashier`、`isSubmitPaperDocuments`、`accountInvalidFlag`、`canUpdateAccount`；
  - 派生 `FlowShell` 的 `actions`（出纳/递交纸质单据显示打印、未归档编辑显示保存/提交、异常更正态控制）；
  - 明细行增删（有绑定发票时删除拦截）、凭证上传/删除、关联项目选择、保存/提交/更正账户流转及 `window.print()`。
- [x] **6 个子组件与主视图（单文件 ≤ 400 行，零硬编码颜色，使用设计令牌）**：
  - `PaymentInfoSection.vue`：基础信息、纳税人选择（有发票时禁用并带 Tooltip）、账户 3 项自动补全联想、更正红字告警、打印态只读区块；
  - `InvoiceUploadSection.vue`：拖拽上传区、在线压缩工具外链、删除无效/全部按钮、核验结果表与 4 项统计栏；
  - `ReimbursementItemsTable.vue`：明细表、报销类型选择、无发票高亮、报销金额（绑定发票时只读并带 Tooltip）、发票金额、出差流程切换与点击跳转、凭证管理、发票关联列表（落实 `LI-062` 空消费类型保护）；
  - `InvoiceSelectDialog.vue`：选择发票弹窗（全选、列表、剩余额度、标签、底部金额合计）；
  - `InvoiceDetailDialog.vue`：发票核验详情弹窗（告警横幅 + 11 项描述列表）；
  - `ProjectSelectDialog.vue`：在建项目选择弹窗（登记人筛选、关键词搜索、分页、单选）；
  - `ReimburseApplyView.vue`：组装 `FlowShell`、人工核验告警条、审批记录打印、填表说明、账户更正按钮、`@media print` 横向打印样式。

---

## 五、路由注册、单元测试与机器门禁

- [x] **路由注册（`src/app/router.ts`）**：
  - 注册 `flow/ReimburseApply`，路由名称 `FlowReimburseApply`，`meta: { title: '报销流程', skipMenuAuth: true }`。
- [x] **单元测试**：
  - `tests/unit/modules/flow/reimburse-pure.spec.ts`：覆盖纯函数计算、校验、回填转换（`LI-061`）与发票分配；
  - `tests/unit/modules/flow/reimburse-apply-view.spec.ts`：覆盖视图渲染、多态控制、子组件交互。
- [x] **D18 机器门禁**：
  - 运行 `pnpm verify` 退出码为 0（含 ESLint、TypeScript、Prettier、颜色令牌检查）；
  - 零新增第三方依赖，严禁触碰公共层。
- [x] **台账更新**：
  - 更新 `docs/migration-ledger.md` 第 213 行状态为“待验收”。
