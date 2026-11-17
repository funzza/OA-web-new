# T-0058 核对表：阶段 3 真机消缺（二）· 弹窗关闭契约修复、财务页异常降级与业务台账菜单穿透

> 任务号：`T-0058`｜任务分支：`feat/T-0058-dialog-fin-defects`
> 独立 Worktree：`D:\hf-project\oa-worktrees\oa-web-T-0058`
> 旧前端基准 commit：`76d3468578c79a71bf2c14c58f364049fc76109a`（只读参照 `D:\hf-project\oa\frontend`，开工时 `git rev-parse HEAD` 复核一致）
> 创建日期：2026-11-17

---

## 一、DEFECT-02：财务管理台账 `loadData` 异常降级

> 依据：`T-0056` 验收报告第四节 DEFECT-02（`/financialManagement/BankAccounts` `loadData` 无 `catch`，
> 隔离栈 AES 密钥长度配置异常 LI-171 触发后端业务错误 → 未捕获 pageerror「未知错误」）。
> 修复口径（任务卡 §3.2.1）：补 `catch` 分支将列表安全置空（HTTP 拦截器已统一弹错），
> 并顺手排查 `src/modules/financial/views/` 下其余视图，确保无同类漏 `catch`。

| # | 视图 / 路由 | 修复点 | 结果 |
|---|---|---|---|
| 1 | `src/modules/financial/views/BankAccountsView.vue`（`/financialManagement/BankAccounts`） | `loadData()` 补 `catch`：`bankAccountList = []`、`total = 0` | ✅ |
| 2 | `src/modules/financial/views/ReimbursementPaymentView.vue`（`/financialManagement/ReimbursementPayment`） | 同源排查：`paymentList = []`、`total = 0` | ✅ |
| 3 | `src/modules/financial/views/ExpenseCategoriesView.vue`（`/financialManagement/ExpenseCategories`） | 同源排查：`allCategories = []`、`categoryTree = []` | ✅ |
| 4 | `src/modules/financial/views/EnterpriseTaxNumberView.vue`（`/financialManagement/EnterpriseTaxNumber`） | 同源排查：`taxpayerList = []`、`total = 0` | ✅ |
| 5 | 单测 `tests/unit/modules/financial/financial-loaddata-catch.spec.ts`（7 条） | 4 视图异常降级 + `unhandledRejection` 零捕获断言 + 2 条正常回填回归；已做「临时破坏 catch → 用例转红」反向验证 | ✅ |

**排查记录**：`src/modules/financial/views/` 共 5 个视图，其中 `InvoiceVerificationView.vue`
（发票查验上传面板）无列表型 `loadData`（上传/查验走独立函数），其余 4 个全部存在漏 `catch`，已一并修复。
模块内 `composables/` 与 `components/` 无同类 `loadData` 模式。

---

## 二、DEFECT-04：4 处纯展示 `<OaDialog>` 补绑 `@confirm` 关闭

> 架构约束（任务卡 §3.2.2）：全仓 91 处表单编辑弹窗依赖 `<OaDialog @confirm="handleSubmit">`
> 在校验与接口保存成功后才手动置 `visible = false`，**严禁在公共层 `src/components/dialog/OaDialog.vue`
> 内自动关窗**。经主控全仓 AST/属性扫描，仅以下 3 个文件的 4 处纯展示弹窗漏绑，逐一补齐。

| # | 文件 | 位置 | 修复 | 结果 |
|---|---|---|---|---|
| 1 | `src/modules/flow/engine-manage/views/FlowApplyView.vue` | 配置说明弹窗 | 补 `@confirm="helpVisible = false"` | ✅ |
| 2 | `src/modules/flow/engine-manage/views/FlowApplyView.vue` | 查看流程图弹窗 | 补 `@confirm="diagramVisible = false"` | ✅ |
| 3 | `src/modules/bid-detection/components/DetectionAttachDialog.vue` | 报告附件弹窗 | 补 `@confirm="visible = false"` | ✅ |
| 4 | `src/modules/drp-material/components/GoodsQrCodeDialog.vue` | 二维码预览弹窗 | 补 `@confirm="visible = false"` | ✅ |

**公共层零改动核对**：`git diff main...HEAD -- src/components/ src/core/ src/flow/ src/styles/` 输出为空
（`OaDialog.vue` 的 `onConfirm()` 仍只 `emit('confirm')`，未加自动关窗逻辑）。
`tests/unit/modules/flow/engine-manage/flowApplyViewDialog.spec.ts` 第 3 条用例固化了该契约回归。

**单测**：
- `tests/unit/modules/flow/engine-manage/flowApplyViewDialog.spec.ts`（3 条）：两处弹窗确认键关闭 + 公共层契约回归。
- `tests/unit/modules/bid-detection/detectionAttachDialog.spec.ts`（4 条）：正常/空态确认键关闭。
- `tests/unit/modules/drp-material/goodsQrCodeDialog.spec.ts`（2 条）：正常/缺 goodsId 确认键关闭。

---

## 三、DEFECT-07：`BuildProjectSelectModal` 回写 `update:visible`

> 依据：`T-0056` 验收报告第四节 DEFECT-07（4 张工程表单点「取消」或右上角「X」均无法关闭弹窗，
> 遮罩拦截后续「提交申请」点击）。受影响路由：`/flow/projectpayapply`、`/flow/projectFundsApply`、
> `/flow/finMonthPlan`、`/flow/ProjectContractApply`（其视图仅绑 `v-model:visible` 未处理 `@cancel`）。

| # | 修复项 | 实现 | 结果 |
|---|---|---|---|
| 1 | `onCancel()` | 同时 `emit('update:visible', false)` 与 `emit('cancel')` | ✅ |
| 2 | `onVisibleChange(val)` | `emit('update:visible', val)`，且 `!val` 时 `emit('cancel')` | ✅ |
| 3 | `handleConfirm` | 保持原样（仅 `emit('confirm', row)`），与既有 11 个父组件兼容 | ✅ |
| 4 | 单测 `tests/unit/modules/flow/project-bid/buildProjectSelectModal.spec.ts`（6 条） | 取消双通道、el-dialog 回写双通道、confirm 契约回归、禁用态、接口异常降级 | ✅ |

**父组件兼容性核对**：`src/modules/flow/project-bid/views/` 下 11 处 `<BuildProjectSelectModal>` 用法
（`AccountBusi`/`ForeignBusiCert`/`ForeignBusiCancel`/`LetterOfGuaranteeApply`/`ProjectProgressRegistration`
带 `@cancel`；`ProjectPayApply`/`ProjectFundsApply`/`FinMonthPlan`/`ProjectContractApply` 仅 `v-model`），
两种父组件形态在修复后均可正常关窗，未修改任何父组件文件。

---

## 四、D25.2 隔离库菜单补授（`#/material/suppliers`、`#/project/contract`）

> 依据：`docs/decisions.md` D25.2；安全规程同 D25.1（硬断言 `127.0.0.1:13307` +
> `oa_v2_realdata_uat_master_accept_20261011`、临时 `--defaults-extra-file` 于 `finally` 清除、
> 全程零凭据/账号明文输出）。执行过程见审查汇报「验证结果」节。

| # | 项目 | 结果 |
|---|---|---|
| 1 | 目标账号定位（`E2E_LOGIN_CODE` → `user_id` / `ent_id`） | ✅ |
| 2 | `sm_menu` 幂等补插两条叶子菜单（号段 `99005801..99005805`） | ✅ |
| 3 | `sm_user_menu` 幂等补授（含父链，号段 `99005801..99005825`） | ✅ |
| 4 | `sm_role_menu` 关联补授（按账号既有角色） | ✅ |
| 5 | 按钮权限（`menu_type = 2`）与视图 `v-permission` 权限码核对 | ✅（两页均无按钮级权限码，见下） |
| 6 | `.env.local` 复制至 worktree 且 `git add` 零命中 | ✅ |

**权限码核对记录**：
- `MaterialSuppliersView.vue`（供应商目录）：工具栏「添加供应商」与行内「编辑/完成/取消/删除」均无
  `v-permission` 指令（旧 `MaterialSuppliers.vue` 同源，旧页亦无按钮权限码）。
- `ProjectConbookView.vue`（合同项目台账 V1）：工具栏「导出/新增/批量删除/下载模板/导入」与行内操作
  均无 `v-permission` 指令（旧 `Contract.vue` 同源）。
- 故本卡不涉及按钮权限码补授；两页的写入权限由后端接口自身鉴权，与旧系统一致。

---

## 五、E2E 标注移除与真机验证

| # | Spec | 原标注 | 处理 | 结果 |
|---|---|---|---|---|
| 1 | `tests/e2e/stage3/layer3-business-ledgers-part2.spec.ts` | DEFECT-02 ×2 | 移除 `knownDefect` 参数与 `test.fail`；`BankAccounts` 用例改放行 `/bankAccount/pageAccounts` 非 0 code（LI-171 环境项），硬断言页面正常渲染且零未捕获 pageerror | ✅ |
| 2 | `tests/e2e/stage3/layer1-2-portal-and-system-part2.spec.ts` | DEFECT-04 ×1 | 移除 `test.fail`，保留正向断言（点「我知道了」弹窗隐藏） | ✅ |
| 3 | `tests/e2e/stage3/layer4-flow-forms-part4.spec.ts` | DEFECT-07 ×4 | 移除 `knownDefect` 字段与 4 处 `test.fail`，保留正向关窗断言 | ✅ |
| 4 | `tests/e2e/stage3/layer3-business-ledgers-part4.spec.ts` | — | 实跑：`/material/suppliers` 真实 `mounted`；写库闭环因隔离库缺表受阻，按数据前置受限如实收口 | ✅（见第七节） |
| 5 | `tests/e2e/stage3/layer3-business-ledgers-part5.spec.ts` | — | 实跑：`/project/contract` 真实 `mounted` 且登记弹窗开合正常；写库闭环因隔离库真实数据受阻，按数据前置受限如实收口 | ✅（见第七节） |

**实跑结果**：5 个定向 spec 共 **123 条用例全部 `passed`**（`workers: 1`、`$env:CI='1'`、独占本 worktree Vite 服务，5174 端口确认空闲后启动，跑完自动关闭）。其中
`/material/suppliers`、`/project/contract` 已从 `noauth` 早退分支转入**真实 `mounted`** 分支
（侧栏菜单项、面包屑、页面级稳定文案均已断言）。

**遗留标注核对**：`tests/e2e/stage3/` 下剩余 `test.fail` 均属兄弟卡范围
（`layer3-stat-and-performance*.spec.ts` 的 DEFECT-01/06、`layer4-flow-write-closure.spec.ts`），
本卡未触碰。

---

## 六、D18 机器门禁自检

| # | 门禁项 | 结果 |
|---|---|---|
| 1 | 单文件 ≤ 400 有效行（改动文件实测：`BankAccountsView` 198、`ReimbursementPaymentView` 367、`ExpenseCategoriesView` 207、`EnterpriseTaxNumberView` 197、`FlowApplyView` 335、`DetectionAttachDialog` 72、`GoodsQrCodeDialog` 62、`BuildProjectSelectModal` 210） | ✅ |
| 2 | 零 `eslint-disable`（新增/改动文件） | ✅ |
| 3 | 公共层（`src/core/`、`src/components/`、`src/flow/`、`src/styles/`）零改动 | ✅ |
| 4 | 中文注释（D5） | ✅ |
| 5 | 接口契约零改动（本卡未新增/修改任何 `src/api/` 文件） | ✅ |
| 6 | `pnpm typecheck` / `pnpm lint` / `pnpm format:check` / `pnpm check:colors` / `pnpm build` | ✅ 全部 exit 0 |

---

## 七、隔离栈数据/schema 前置受限（真机新查明，非新前端缺陷，建议主控登记）

补授菜单后两条台账首次真实挂载，暴露出**隔离验收库自身的数据/schema 缺口**（后端与库表结构按 `D17`
不在本项目修改，前端已做异常降级，故不影响本卡缺陷修复结论）：

| # | 路由 | 真机现象（后端日志证据） | 根因 | 前端表现 |
|---|---|---|---|---|
| 1 | `/material/suppliers` | `/materialSuppliers/pageList`、`/materialSuppliers/editSave` 均返回 `code=-1` | 隔离库 `oa_v2_realdata_uat_master_accept_20261011` **缺 `material_suppliers` 表**，后端 `MaterialSuppliersMapper.xml` 抛 `BadSqlGrammarException` | http 拦截器统一弹「未知错误」+ 列表空态渲染 + **零未捕获 pageerror**（DEFECT-02 同源治理生效） |
| 2 | `/project/contract` | `/project/conbook/pageConbook`、`/project/conbook/addConbook` 均返回 `code=-1` | 隔离库 `stm_conbook` 既有真实数据行 `contract_price` 为自由文本（如「以实际提货结算为准」、「7,520,000.00 \n2,856,000.00」），后端 `queryConbook` 映射 `BigDecimal` 抛 `TransientDataAccessResourceException` | 同上：错误提示 + 空态渲染 + 零未捕获 pageerror |

**处置**：两个写库闭环 spec 增加「数据前置受限」早退分支（与既有 `noauth` 早退分支同形），
如实断言前端降级行为并明确记录闭环无法执行，**未伪造闭环成功、未弱化任何挂载/pageerror 断言**；
补表/清洗数据后该分支自动走完整闭环。建议 Owner 裁定是否补建 `material_suppliers` 表并清洗
`stm_conbook.contract_price` 自由文本，以便闭环复测。

---

## 八、完成标准核对

| # | 验收条件 | 结果 |
|---|---|---|
| 1 | 独立 worktree 隔离开发，7 处 `test.fail` 全部移除且定向真机 E2E 100% 正向 `passed`（123/123） | ✅ |
| 2 | `/material/suppliers` 与 `/project/contract` 真机真实 `mounted`；写库闭环受隔离库数据/schema 缺口阻挡，已如实记录（见第七节） | ⚠️ 部分达成（挂载穿透 ✅ / 写库闭环受环境前置阻挡） |
| 3 | 本卡单测与 D18 全项门禁全绿（`pnpm verify` 仅剩 T-0059 负责的 3 条 T-0047 跨日单测，任务卡 §4.2 已预见） | ✅ || 4 | 独立审查通过后 squash 合入 `main` 并清理 worktree 与分支 | 待审查通过后执行 |
