# 任务核对表 T-0024：阶段 3 第三层第 5 卡 —— 财务管理台账（/financialManagement/* 共 6 条路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0024` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第三层（各业务域顶层管理列表与台账页，`D24`） |
| **任务分支** | `feat/T-0024-financial-management` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0024`（唯一工作目录，自 `main@95143c4` 创建；开发期间 main 先后前进至 `c0084eb`（T-0020 合入）与 `32b100e`（T-0021 合入），本分支先快进对齐 `c0084eb`、提交后复变基至 `32b100e`，router.ts 并发冲突已按“双方新增行均保留”解决） |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 复核无误，与任务卡一致） |
| **新前端模块目录** | `src/modules/financial/`（`types.ts`、`routes.ts`、`composables/financialPure.ts`、`components/InvoiceUploadPanel.vue`、`components/InvoiceDetailDialog.vue`、`components/BankAccountDialog.vue`、`views/` 5 个视图） |
| **新前端接口文件** | `src/api/financial/index.ts`（本卡独占；**未修改** `src/api/index.ts` 及其他 API 文件） |
| **后端对照** | `InvoiceController.java`、`FileController.java`、`TaxpayerIdentificationController.java`、`ExpenseCategoryController.java`、`ReimburseController.java`、`ProcessTaskController.java`、`BankAccountController.java`（均为只读对照，接口契约零改动） |
| **本表编写与勾选方式** | 先经三路只读调研（旧前端 5 视图 + 路由、后端 11 组接口契约）整理行为基线，再按新实现逐项读取代码与旧源码比对勾选，条目后附新代码 `文件:行` 依据 |

> 勾选原则：旧源码与后端实际实现优先；任务卡与旧源码不一致处统一在「§九 差异说明」记录。

---

## 二、模块路由注册（公共项）

- [x] **`src/modules/financial/routes.ts` 导出路由数组**：导出 `financialManagementRoutes: RouteRecordRaw[]`，集中定义本卡 6 条路由，由 `src/app/router.ts` 在 `AppShell` children 内、兜底路由之前展开注册；新实现依据：`src/modules/financial/routes.ts:9-63`（6 条路由 + `export default`）。
- [x] **`src/app/router.ts` 改动最小化**：仅新增 1 行 import + 1 行中文注释 + 1 行展开（与 T-0014~T-0020 惯例一致）；新实现依据：`src/app/router.ts:21`（`import { financialManagementRoutes } from '@/modules/financial/routes'`）、`src/app/router.ts:191-192`（注释 + `...financialManagementRoutes`，展开于 `...systemDictMenuOrgRoutes` 之后、兜底路由之前）；`git diff --stat` 实测该文件仅 `3 insertions`。
- [x] **并发零冲突**：本任务分支内**未修改** `docs/migration-ledger.md` 与 `docs/legacy-issues.md`，未修改 `src/core/`、`src/components/`、`src/flow/`、`src/styles/`，未修改 `src/modules/` 非 financial 目录；`git status` 实测改动仅 `src/app/router.ts`、`src/components.d.ts`（构建自动生成的 `ElProgress` 声明，先例见 T-0020 合入提交）与三个新增目录。
- [x] **根路由重定向（LI-091）**：`/financialManagement` 重定向至 `/financialManagement/InvoiceVerification`（旧 `src/router/financialManagement/index.js:10` 误跳 `/filedown/index`）；新实现依据：`src/modules/financial/routes.ts:13-18`（`path: 'financialManagement'`、`name: 'FinancialManagementRoot'`、`redirect: '/financialManagement/InvoiceVerification'`、`meta.title` `财务管理`）。
- [x] **5 条子路由路径/名称/标题逐条对齐旧版**（大小写原样，无小写 alias——旧路径本身即大小写混合，旧系统书签依赖原样路径）：新实现依据：`src/modules/financial/routes.ts:20-49`；旧对照 `src/router/financialManagement/index.js:18-55`。

---

## 三、`/financialManagement/InvoiceVerification` 发票查验（`views/InvoiceVerificationView.vue` + `components/InvoiceUploadPanel.vue` + `components/InvoiceDetailDialog.vue`）

- [x] **路由与注册**：路径 `financialManagement/InvoiceVerification`、路由名 `FinancialInvoiceVerification`、页面标题 `发票查验`；旧对照 `src/router/financialManagement/index.js:19-25`、旧组件 `src/views/financialManagement/InvoiceVerification.vue`（700 行）；新实现依据：`routes.ts:20-24`。
- [x] **页面结构**：左侧「批量上传」卡片（拖拽上传区 + 文件队列 + 「清空队列」「开始处理」按钮）+ 「处理进度」卡片（总进度 + 上传/解析/核验三阶段进度）+ 右侧结果表格（4 列）+ 详情弹窗；旧对照 `InvoiceVerification.vue:2-160`；新实现依据：`components/InvoiceUploadPanel.vue:33-113`（上传与进度）、`views/InvoiceVerificationView.vue:231-320`（结果表）。上传面板按 D18 单文件门禁抽离（视图超 400 行），进度模拟净效果对齐旧 `batchProcessStage`（分组串行、组内并发推进至 100）。
- [x] **拖拽提示文案**：「拖放文件或点击选择」+「支持PDF/OFD/图片，单文件≤4MB」；旧对照 `InvoiceVerification.vue:27-31`；新实现依据：`InvoiceUploadPanel.vue:73-80`。
- [x] **文件校验（格式/大小/防重名）**：允许 `pdf/ofd/jpg/jpeg/png/bmp`，单文件 ≤ 4MB，防重名与**已入队文件名小写比较**，顺序为防重名 → 格式 → 大小；旧对照 `InvoiceVerification.vue:295-328`（`validTypes`/`maxFileSize`/`DOMPurify.sanitize`）；新实现依据：`composables/financialPure.ts:65-85`（`validateInvoiceFile`）、`types.ts` `INVOICE_VALID_TYPES`/`INVOICE_MAX_FILE_SIZE`（`src/modules/financial/types.ts`）。
- [x] **不支持文件分组提示**：按 `invalidType→格式不支持`、`sizeExceed→超过4MB限制`、`duplicate→存在同名文件` 分组，延迟 300ms 合并提示（对齐旧 `changeTimer` 批处理语义）；旧对照 `InvoiceVerification.vue:213-217,263-292`；新实现依据：`views/InvoiceVerificationView.vue:88-135`（`scheduleUnSupportMessage`/`flushUnSupportMessage`）。**LI-091**：旧版 `dangerouslyUseHTMLString` + dompurify 渲染 HTML 消息，新实现改纯文本 `ElMessage.warning`（duration 8000）。
- [x] **上传接口契约**：`POST /upload`（multipart，字段名 `file`），取响应 `[0]` 的 `fileId`/`fileName` 入队；旧对照 `InvoiceVerification.vue:252-261`（`util.uploadFile`）、后端 `FileController.java:114-115`；新实现依据：`src/api/financial/index.ts:63-69`（`uploadInvoiceFileApi` 委托 `src/api/file` 的 `uploadAttachmentApi`，不重复定义 `/upload`）。
- [x] **批量查验接口契约**：并发调用 `POST /invoice/validateInvoice`，请求体 `{ fileId }`（**不传 taxpayer**，与旧一致），响应 `code=0` 时按 `verificationResult` 判定；旧对照 `InvoiceVerification.vue:373-417`、后端 `InvoiceController.java:71-72`；新实现依据：`src/api/financial/index.ts:76-78`（`validateInvoiceApi`）、`views/InvoiceVerificationView.vue:180-212`（`batchVerify`）。
- [x] **结果表 4 列与值映射**：核验状态（成功/失败图标）、摘要信息（`发票文件：originalName`、`发票号码：invoiceNumber`、`发票类型：invoiceName｜consumptionType`、`购方识别号`）、金额信息（`合计：amountTotal`、`税额：taxAmount`，皆空显示 `/`）、核验结果（el-tag：`核验正确` success / `核验失败` danger，`effect="dark"`，tooltip「点击查看详细核验信息」）；旧对照 `InvoiceVerification.vue:79-124`；新实现依据：`views/InvoiceVerificationView.vue:234-300`。
- [x] **`originalName` 为前端自造字段**：后端 `ReimbursementInvoices` 无该字段，旧版取上传响应的 `file.fileName`；新实现依据：`views/InvoiceVerificationView.vue:190`（`originalName: file.fileName`）、`src/api/financial/index.ts:29-31`（契约注释）。
- [x] **详情弹窗结构**：标题「发票核验详情」width 680px，`el-descriptions :column="2" border` 11 项（查验结果 tag、发票类型、消费类型、发票号码、购方名称、购方税号、销售方、销售方税号、开票日期、税额、价税合计）；旧对照 `InvoiceVerification.vue:132-156`；新实现依据：`components/InvoiceDetailDialog.vue:26-52`。
- [x] **文件队列 key**：改用 `fileId`（旧 `:key="file.uid"` 对服务端返回对象恒为 `undefined`）；新实现依据：`InvoiceUploadPanel.vue:82`。
- [x] **清空队列**：文件、结果、阶段进度与不支持清单全部重置；旧对照 `InvoiceVerification.vue:339-344`；新实现依据：`views/InvoiceVerificationView.vue:143-150`。
- [x] **权限码**：旧页面零权限控制（全文无 `v-permission`），新实现同样不引入权限码；旧对照：`InvoiceVerification.vue` 全文。
- [x] **打印/导出行为**：**无**；旧 `InvoiceVerification.vue` 全文无打印/导出/下载代码；新实现依据：`views/InvoiceVerificationView.vue`、`components/InvoiceUploadPanel.vue`、`components/InvoiceDetailDialog.vue` 全文无打印导出入口。

---

## 四、`/financialManagement/EnterpriseTaxNumber` 公司税号管理（`views/EnterpriseTaxNumberView.vue`）

- [x] **路由与注册**：路径 `financialManagement/EnterpriseTaxNumber`、路由名 `FinancialEnterpriseTaxNumber`、页面标题 `公司税号管理`；旧对照 `src/router/financialManagement/index.js:26-32`、旧组件 `src/views/financialManagement/EnterpriseTaxNumber.vue`（279 行）；新实现依据：`routes.ts:26-30`。
- [x] **查询栏与初始参数**：关键词输入（placeholder「输入公司名称/税号搜索」，回车查询）；`{ pageNo: 1, pageSize: 8, query: '' }`；旧对照 `EnterpriseTaxNumber.vue:113-116`（`paramData` 无 `query` 键，仅搜索时赋值）；新实现依据：`views/EnterpriseTaxNumberView.vue:38-40`（`DEFAULT_ENTERPRISE_TAX_QUERY`）、`:161-171`（查询栏）。
- [x] **表格列（4 列）**：序号、公司名称 `companyName`、纳税人识别号 `taxNumber`、操作（编辑、删除）；旧对照 `EnterpriseTaxNumber.vue:19-64`；新实现依据：`views/EnterpriseTaxNumberView.vue:180-197`。
- [x] **工具栏**：「新增」按钮；旧对照 `EnterpriseTaxNumber.vue:15`；新实现依据：`views/EnterpriseTaxNumberView.vue:174-179`（OaTable `toolbar-left`）。
- [x] **分页**：`pageSize` 固定 8，翻页/跳页重新请求；旧对照 `EnterpriseTaxNumber.vue:66-75`；新实现依据：`views/EnterpriseTaxNumberView.vue:60-64` + `src/components/table/OaTable.vue:133-144`（每页条数选择器为仓库标准组件能力）。
- [x] **弹窗结构与表单**：标题凭主键（`新增企业税号信息`/`编辑企业税号信息`），width 550px，`close-on-click-modal=false`；表单：公司名称（必填）、税号（必填）；旧对照 `EnterpriseTaxNumber.vue:78-106,151-153`；新实现依据：`views/EnterpriseTaxNumberView.vue:199-211`（OaDialog 内联挂载 + `el-form`）。
- [x] **校验规则**：公司名称必填「公司名称不能为空」；税号必填「纳税人识别号不能为空」+ 正则 `/^[0-9A-Za-z]{15,18}$/`「纳税人识别号格式不正确」；旧对照 `EnterpriseTaxNumber.vue:130-142`；新实现依据：`composables/financialPure.ts:143-158`（`validateTaxpayerForm`，纯函数，提交前调用，仓库既定模式）。
- [x] **接口契约 —— 分页查询**：`POST /taxpayerIdentification/fuzzyPageQuery`，请求体 `{ pageNo, pageSize, query }`；响应 `PageInfo`（`list`/`total`），行字段 `identificationId/companyName/taxNumber/state/createMan/createDate/modifyMan/modifyDate/deleteMark`；旧对照 `EnterpriseTaxNumber.vue:168`、后端 `TaxpayerIdentificationController.java:102-103`；新实现依据：`src/api/financial/index.ts:120-124`。
- [x] **接口契约 —— 新增**：`POST /taxpayerIdentification/add`，请求体 `{ identificationId: null, companyName, taxNumber }`；旧对照 `EnterpriseTaxNumber.vue:226`、后端 `:30-31`；新实现依据：`src/api/financial/index.ts:130-132`、`views/EnterpriseTaxNumberView.vue:127-131`。
- [x] **接口契约 —— 修改**：`POST /taxpayerIdentification/update`，请求体 `{ identificationId, companyName, taxNumber }`；旧对照 `EnterpriseTaxNumber.vue:220`、后端 `:77-78`；新实现依据：`src/api/financial/index.ts:135-137`、`views/EnterpriseTaxNumberView.vue:120-124`。
- [x] **接口契约 —— 删除**：`POST /taxpayerIdentification/delete`，请求体为**整行对象**（后端逻辑删除 `deleteMark=1`）；旧对照 `EnterpriseTaxNumber.vue:205`、后端 `:94-95`；新实现依据：`src/api/financial/index.ts:140-142`、`views/EnterpriseTaxNumberView.vue:96-110`。
- [x] **确认与成功文案**：删除确认「确定要删除该公司信息吗？」（warning）；成功「删除成功」「修改成功」「新增成功」（旧原文已核 `:206,222,228`）；新实现依据：`views/EnterpriseTaxNumberView.vue:100,108,122,129`。
- [x] **LI-092 页码重置**：点击查询时 `pageNo = 1`（旧 `:160-164` 不重置，翻页后搜索结果可能为空页）；新实现依据：`views/EnterpriseTaxNumberView.vue:57-59`（`handleSearch`）。
- [x] **打印/导出行为**：**无**；旧 `EnterpriseTaxNumber.vue` 全文无打印/导出/下载代码；新实现依据：`views/EnterpriseTaxNumberView.vue` 全文无打印导出入口。

---

## 五、`/financialManagement/ExpenseCategories` 费用类别管理（`views/ExpenseCategoriesView.vue`）

- [x] **路由与注册**：路径 `financialManagement/ExpenseCategories`、路由名 `FinancialExpenseCategories`、页面标题 `费用类别管理`；旧对照 `src/router/financialManagement/index.js:33-39`、旧组件 `src/views/financialManagement/ExpenseCategories.vue`（371 行）；新实现依据：`routes.ts:32-36`。
- [x] **查询栏**：旧版查询输入框整段被注释（死代码），仅「新增根科目」按钮；新实现同样只有「新增根科目」，不引入查询栏；旧对照 `ExpenseCategories.vue:6-15`；新实现依据：`views/ExpenseCategoriesView.vue:186-196`。
- [x] **树形表格**：原生 `el-table`（`row-key="code"`、`:tree-props="{children:'children', hasChildren:'hasChildren'}"`、border、stripe），列：序号、科目编码 `code`、科目名称 `name`、操作（新增子级、编辑、删除）；旧对照 `ExpenseCategories.vue:19-63`；新实现依据：`views/ExpenseCategoriesView.vue:171-192`。**说明**：OaTable 未暴露 `tree-props` 且本页旧版无分页，故使用原生 `el-table`（先例见 `src/modules/flow/reimburse/components/InvoiceUploadSection.vue:56`）。
- [x] **树构建 `buildExpenseCategoryTree`**：平铺数据按点分编码（`6602` → `6602.01` → `6602.01.02`）按 `code` 建索引组装，`children` 由前端生成；旧对照 `ExpenseCategories.vue:212-242`（`buildExpenseCategoryTree`/`getParentCode`）；新实现依据：`composables/financialPure.ts:180-193`（`getParentCode`）、`:195-224`（`buildExpenseCategoryTree`）。行为兼容：父编码不在全量数据中的孤儿节点同样不入树（见 §十二-1）。
- [x] **接口契约 —— 全量查询**：`GET /expenseCategories/fetchAll`（无参数），响应为**裸数组**，行字段 `id/code/parentCode/name/leaf/childrenSize/state/createMan/createDate/modifyMan/modifyDate/deleteMark`（JSON 键为 `leaf`，后端 getter `isLeaf()`）；旧对照 `ExpenseCategories.vue:204-209`、后端 `ExpenseCategoryController.java:76-82`；新实现依据：`src/api/financial/index.ts:189-191`。
- [x] **接口契约 —— 新增**：`POST /expenseCategories/add`，请求体 `{ code, name, parentCode? }`（根级不带 `parentCode`，子级带）；旧对照 `ExpenseCategories.vue:306-308,311`、后端 `:29-30`；新实现依据：`src/api/financial/index.ts:194-196`、`views/ExpenseCategoriesView.vue:142-149`。
- [x] **接口契约 —— 修改**：`POST /expenseCategories/update`，请求体 `{ id, code, name, parentCode }`（任务卡 §4.1.3 口径；旧版传整行，新实现按任务卡收敛为四项）；旧对照 `ExpenseCategories.vue:311`、后端 `:59-60`；新实现依据：`src/api/financial/index.ts:199-201`、`views/ExpenseCategoriesView.vue:133-141`。
- [x] **接口契约 —— 删除**：`POST /expenseCategories/delete`，请求体 `{ id, code, parentCode }`（仅三项，后端级联删子科目）；旧对照 `ExpenseCategories.vue:286-290`、后端 `:84-85`；新实现依据：`src/api/financial/index.ts:204-206`、`composables/financialPure.ts:531-538`（`buildExpenseCategoryDeletePayload`）。
- [x] **弹窗判态（LI-092）**：标题凭主键 `Boolean(currentCategory.id)` 判断「编辑科目 / 新增科目」（旧 `:154` 凭 `Boolean(code)`，新增子级时因预设 `code = parentCode + '.'` 非空而误判为编辑科目）；新实现依据：`views/ExpenseCategoriesView.vue:49-52`（`isEdit`/`dialogTitle`）。
- [x] **编码占位提示（LI-092，任务卡 §4.2）**：新增子级为 `例如：${parentCode}.01`，根级为「请输入4位数字编码，如：6602」；旧对照 `ExpenseCategories.vue:146-152`（computed `codePlaceHolder` 返回 `'上级编码.' + parentCode`）；新实现依据：`views/ExpenseCategoriesView.vue:54-57`。
- [x] **编码唯一性校验（LI-092）**：凭 `id` 排除自身，新增态（无 id）任何重码均报「编码已存在」（旧 `:177-184` 以 `val` 与 `currentCategory.code` 恒等提前放行，唯一性校验实际不可达）；格式 `/^\d{4}(\.\d{2})*$/`「编码格式不正确。4位/以及每层两位数字，用点分隔」；子级前缀「子编码必须以前缀“${parentCode}.xx”填写xx为两位」；旧对照 `ExpenseCategories.vue:164-198`；新实现依据：`composables/financialPure.ts:227-253`（`validateExpenseCategoryCode`）、`:545-563`（`validateExpenseCategorySubmit`）。
- [x] **删除确认文案**：含子科目「含有子科目，确定要删除当前科目及其子科目？」（warning）；叶子科目「确定要删除当前科目？」（info）；旧对照 `ExpenseCategories.vue:274-284`；新实现依据：`views/ExpenseCategoriesView.vue:97-115`。
- [x] **成功文案**：「删除成功」「修改成功」「新增成功」（旧 `:293,314`）；新实现依据：`views/ExpenseCategoriesView.vue:113,140,148`。
- [x] **打印/导出行为**：**无**；旧 `ExpenseCategories.vue` 全文无打印/导出/下载代码；新实现依据：`views/ExpenseCategoriesView.vue` 全文无打印导出入口。

---

## 六、`/financialManagement/ReimbursementPayment` 报销费用付款（`views/ReimbursementPaymentView.vue`）

- [x] **路由与注册**：路径 `financialManagement/ReimbursementPayment`、路由名 `FinancialReimbursementPayment`、页面标题 `报销费用付款`；旧对照 `src/router/financialManagement/index.js:40-47`、旧组件 `src/views/financialManagement/ReimbursementPayment.vue`（410 行）；新实现依据：`routes.ts:38-42`。
- [x] **查询栏与初始参数**：关键词输入（placeholder「输入流程发起人/金额/报销类别搜索」）+ 付款状态下拉（`''` 请选择 / `0` 未付款 / `1` 已付款）；`{ pageNo: 1, pageSize: 10, query: '', finishState: '' }`；旧对照 `ReimbursementPayment.vue:5-27,186-190,203-207`；新实现依据：`views/ReimbursementPaymentView.vue:76-84`、`types.ts` `PAYMENT_STATE_OPTIONS`（下载项旧版即为数字 `0`/`1`，原样保留）。
- [x] **表格列（10 列）**：勾选列（`:selectable`）、序号、报销人 `applyManName`（sortable）、流程提交时间 `applyTime`（sortable）、单据递交时间 `submitTime`（sortable）、相关流程 `wfTitle`（链接）、报销总金额 `totalAmount`（`{{row.totalAmount}}元`，sortable）、付款状态 `finishState`（tag，sortable）、付款时间 `finishTime`（sortable）、操作（付款）；旧对照 `ReimbursementPayment.vue:31-143`；新实现依据：`views/ReimbursementPaymentView.vue:252-310`。
- [x] **付款状态映射**：`finishState=='0' && invalid=='0'` → 待付款；`finishState=='0' && invalid=='1'` → 待更正收款信息；否则已付款；tag type `finishState=='0' ? 'danger' : 'success'`；旧对照 `ReimbursementPayment.vue:105-122`；新实现依据：`composables/financialPure.ts:367-390`（`formatPaymentState`/`paymentStateTagType`）。
- [x] **勾选列可付款判定（LI-092）**：`:selectable` 严格限制仅 `finishState != 1 && String(curUserId) === String(row.cashier) && invalid != 1` 的行可被单选或表头全选（旧代码勾选列被自定义 checkbox slot 替换、行禁用状态不进入 el-table selection 账本，表头全选把非当前出纳/已付款行混入 `selectedRows` 的越权 bug）；旧对照 `ReimbursementPayment.vue:41-53,385-400`；新实现依据：`views/ReimbursementPaymentView.vue:111-113`（`handleSelectable`）、`:260`（`:selectable` 绑定）、`composables/financialPure.ts:256-273`（`isPayablePaymentRow`）。
- [x] **批量付款载荷收集（LI-092）**：`selection-change` 后经 `collectPayablePaymentRows` 过滤可付款行并按 `wfInstId` 去重（旧 `handleSelectionChange` 无去重、缺出纳判断）；旧对照 `ReimbursementPayment.vue:366-400`；新实现依据：`views/ReimbursementPaymentView.vue:116-119`、`composables/financialPure.ts:276-297`。
- [x] **翻页/查询清空选中（LI-092）**：`handlePageChange`/`handleSearch`/`handleReset` 及三类付款操作成功后均清空选中并 `clearSelection`；旧对照 `ReimbursementPayment.vue`（旧版无该行为）；新实现依据：`views/ReimbursementPaymentView.vue:83-108,150,169,188`。
- [x] **客户端排序（LI-092 补齐 submitTime）**：`applyManName` localeCompare、`applyTime`/`finishTime`/`submitTime` 时间差、`totalAmount`/`finishState` 数值差，`ascending/descending` 反向；旧对照 `ReimbursementPayment.vue:321-364`（switch 漏 `submitTime`，落入 default 无效果）；新实现依据：`views/ReimbursementPaymentView.vue:120-124`、`composables/financialPure.ts:315-365`（`sortPaymentRows`）。
- [x] **接口契约 —— 分页查询**：`POST /reimburse/getPayment`，请求体 `{ pageNo, pageSize, query, finishState }`；响应 `PageInfo<ReimbursementPayment>`，行字段 `wfInstId/procInstId/tacheCode/wfTitle/applyMan/applyManName/applyTime/finishTime/totalAmount/accountOwner/depositBank/accountNumber/submitTime/taskId/finishState/valid/invalid/cashier/accountId`（后端返回前解密 `accountNumber`、`accountOwner` 空则回填 `applyManName`）；旧对照 `ReimbursementPayment.vue:239`、后端 `ReimburseController.java:82-83`；新实现依据：`src/api/financial/index.ts:264-268`。
- [x] **接口契约 —— 单笔付款**：`POST /process/inst/finishTask`，请求体 `{ note: '已完成付款', taskId, wfInstId }`（`wfInstId` 后端不读，旧版原样传）；旧对照 `ReimbursementPayment.vue:265-271`、后端 `ProcessTaskController.java:640-642`；新实现依据：`src/api/financial/index.ts:271-273`、`views/ReimbursementPaymentView.vue:127-151`。
- [x] **接口契约 —— 批量付款**：`POST /process/inst/finishTaskBatch`，请求体为载荷数组（后端 `@RequestBody List<Map<String,String>>`）；旧对照 `ReimbursementPayment.vue:286`、后端 `:1152-1155`；新实现依据：`src/api/financial/index.ts:276-278`、`views/ReimbursementPaymentView.vue:154-170`。
- [x] **接口契约 —— 标记收款信息有误**：`GET /bankAccount/setInvalid`，参数 `{ accountId }`；旧对照 `ReimbursementPayment.vue:301`、后端 `BankAccountController.java:113-114`；新实现依据：`src/api/financial/index.ts:285-287`、`views/ReimbursementPaymentView.vue:173-190`。
- [x] **流程标题跳转**：`/flow/ReimburseApply?wfInstId=..&procInstId=..&tacheCode=..&isH=1`（直接字符串拼接，与旧一致）；旧对照 `ReimbursementPayment.vue:313-318`；新实现依据：`composables/financialPure.ts:403-411`（`buildReimburseFlowUrl`）、`views/ReimbursementPaymentView.vue:193-195`。
- [x] **待付款信息弹窗**：标题「待付款信息」width 550px，`el-descriptions :column="1" border` 四项（金额 `{{totalAmount}} 元`、收款人 `accountOwner`、账户 `accountNumber`、开户行 `depositBank`）；footer：取消 / 收款信息有误（warning）/ 已完成付款（primary）；旧对照 `ReimbursementPayment.vue:146-164`；新实现依据：`views/ReimbursementPaymentView.vue:312-338`。
- [x] **确认与成功文案**：单笔「确认已完成付款吗？（确认后流程会同步完结）」→「付款成功」；批量「确认已批量完成付款吗？（确认后流程会同步完结）」→「批量付款成功」；置无效「确认该收款账户信息有误么？」→「已标记该账号信息有误，请通知流程发起人:(`+applyManName+`)及时更正」（均 warning，confirmButtonText「确认」）；旧对照 `ReimbursementPayment.vue:259,281,296,272,287,302`；新实现依据：`views/ReimbursementPaymentView.vue:129,156,175,148,166,187`。
- [x] **当前用户 ID 来源**：`authStore.userInfo?.userId` 响应式读取（旧 `util.storage.local.get('userInfo').userId` 在 `data()` 一次性求值，多标签页切换用户后不刷新）；旧对照 `ReimbursementPayment.vue:214`；新实现依据：`views/ReimbursementPaymentView.vue:60-62`。
- [x] **确认框取消容错**：三处 `$confirm` 均 try/catch 接取消（旧版无 `.catch`，点取消产生 unhandled rejection）；新实现依据：`views/ReimbursementPaymentView.vue:131-137,158-164,177-183`。
- [x] **打印/导出行为**：**无**；旧 `ReimbursementPayment.vue` 全文无打印/导出/下载代码；新实现依据：`views/ReimbursementPaymentView.vue` 全文无打印导出入口。

---

## 七、`/financialManagement/BankAccounts` 银行账户信息管理（`views/BankAccountsView.vue` + `components/BankAccountDialog.vue`）

- [x] **路由与注册**：路径 `financialManagement/BankAccounts`、路由名 `FinancialBankAccounts`、页面标题 `银行账户信息管理`；旧对照 `src/router/financialManagement/index.js:48-55`、旧组件 `src/views/financialManagement/BankAccounts.vue`（462 行）；新实现依据：`routes.ts:44-48`。
- [x] **查询栏与筛选**：是否对公账户（是 `true`/否 `false`，clearable）、账号持有人（placeholder「请输入持有人名称」）、银行账号（placeholder「请输入银行账号(不支持模糊查询 需要完整账号)」）+「重置」；旧对照 `BankAccounts.vue:6-46`；新实现依据：`views/BankAccountsView.vue:132-170`。
- [x] **表格列（6 列）**：序号、是否对公账户 `isCorporateAccount`（`1`→是/否）、账号持有人 `accountOwner`、银行账号 `accountNumber`、开户行 `depositBank`、操作（编辑、删除）；旧对照 `BankAccounts.vue:53-110,273-275`；新实现依据：`views/BankAccountsView.vue:184-215`、`composables/financialPure.ts:416-419`（`formatAccountType`）。
- [x] **编辑/删除禁用条件**：`isRecordManually == 1 && valid != 1`（报销流程自动记录 `isRecordManually=0` 或已验证 `valid=1` 时禁用）；旧对照 `BankAccounts.vue:96,104`；新实现依据：`composables/financialPure.ts:421-427`（`canEditBankAccount`）、`views/BankAccountsView.vue:203,210`。
- [x] **分页与双参（LI-092/任务卡 §4.1.5）**：`pageSize` 固定 8；请求体同时携带 `pageNo` 与 `pageNum`（`pageNum = pageNo`）兼容后端（旧 `paramData` 用 `pageNum: 1` 而分页器与请求实际读 `pageNo`，首次进入 `pageNo` 为 `undefined`）；旧对照 `BankAccounts.vue:212-215,118,390`；新实现依据：`composables/financialPure.ts:509-528`（`buildBankAccountsQuery`）、`views/BankAccountsView.vue:38-52,57-66`。
- [x] **接口契约 —— 分页查询**：`POST /bankAccount/pageAccounts`，请求体 `{ pageNo, pageNum, pageSize, isCorporateAccount, accountOwner, accountNumber }`；后端只读 `pageNo`/`pageSize`，`isCorporateAccount` 为 `"0"/"1"`、`accountOwner` 模糊、`accountNumber` 精确（盲索引）；响应 9 列 `accountId/isCorporateAccount/accountByUserId/accountOwner/depositBank/accountNumber/isRecordManually/valid/invalid`（实体其余字段为 null）；旧对照 `BankAccounts.vue:297`、后端 `BankAccountController.java:38-39`、`BankAccountsMapper.xml:33-65`；新实现依据：`src/api/financial/index.ts:346-350`。
- [x] **接口契约 —— 新增/修改**：`POST /bankAccount/save`、`POST /bankAccount/update`，请求体 `{ accountId, isCorporateAccount, accountByUserId, accountOwner, accountNumber, depositBank }`（服务端强制 `isRecordManually=1/valid=0/invalid=0/deleteMark=0`）；旧对照 `BankAccounts.vue:379,371`、后端 `:61-62,83-84`；新实现依据：`src/api/financial/index.ts:353-361`、`components/BankAccountDialog.vue:88-95`。
- [x] **接口契约 —— 删除**：`POST /bankAccount/delete`，请求体为**整行对象**（软删）；旧对照 `BankAccounts.vue:341`、后端 `:98-99`；新实现依据：`src/api/financial/index.ts:363-365`、`views/BankAccountsView.vue:111-125`。
- [x] **弹窗结构与表单**：标题凭 `accountId`（`新增银行账户信息`/`编辑银行账户信息`），width 550px；表单：是否为对公账户（switch，`=== 1` 为开）、账号持有人（对公 `el-input` 手输公司名 / 对私只读输入 + 「选择员工」按钮）、银行账号、开户行；旧对照 `BankAccounts.vue:125-177`；新实现依据：`components/BankAccountDialog.vue:110-140`。
- [x] **选人弹窗**：标题「选择账户所有人」，复用公共组件 `OaStaffPickerDialog`（单选，不显示机构树）；确认回填 `accountOwner = staffName`、`accountByUserId = userId`（对齐旧 `staffDoRowClickHandler`）；**LI-092**：取消时**保留原值**（旧 `:312-316` 取消置 `null`）；旧对照 `BankAccounts.vue:179-202,308-316`；新实现依据：`components/BankAccountDialog.vue:74-86`、`:142-147`。
- [x] **账号校验规则（LI-092）**：对私（`isCorporateAccount == 0`）12~19 位数字 + Luhn 模 10；对公（`== 1`）8~32 位数字（化解旧 form 正则 `/^\d{16,32}$/` 与 `validateBankCard` 12~19 位 + Luhn 互相冲突、实际仅 16~19 位 Luhn 账号可保存的问题）；旧对照 `BankAccounts.vue:247,394-416`；新实现依据：`composables/financialPure.ts:435-482`（`luhnCheck`/`validateBankAccountNumber`）、`:485-506`（`validateBankAccountForm`）。
- [x] **关窗时序（LI-092）**：仅表单校验通过且 save/update 接口成功后才关闭弹窗并 `emit('saved')`（旧 `:353` 在校验前第一行即 `dialogVisible = false`，Luhn 或 form 校验失败时弹窗已关、只剩全局 toast）；旧对照 `BankAccounts.vue:352-387`；新实现依据：`components/BankAccountDialog.vue:89-116`。
- [x] **确认与成功文案**：删除确认「确定要删除该银行账户吗？」（warning，「提示」）；成功「删除成功」「修改成功」「新增成功」（旧 `:344,374,381`）；新实现依据：`views/BankAccountsView.vue:118,123`、`components/BankAccountDialog.vue:105,110`。
- [x] **LI-092 页码重置**：点击查询时 `pageNo = 1`（旧 `:277-283` 不重置）；新实现依据：`views/BankAccountsView.vue:55-58`。
- [x] **打印/导出行为**：**无**；旧 `BankAccounts.vue` 全文无打印/导出/下载代码；新实现依据：`views/BankAccountsView.vue`、`components/BankAccountDialog.vue` 全文无打印导出入口。

---

## 八、`LI-091` / `LI-092` 处置专节（Owner 已裁定，依据 `docs/legacy-issues.md:131-132`）

- [x] **LI-091-① 根路由误重定向**：旧 `src/router/financialManagement/index.js:10` 将 `/financialManagement` 误重定向到 `/filedown/index`；Owner 裁定：**修**；新仓落实：`routes.ts:16` 重定向至 `/financialManagement/InvoiceVerification`；单测锚点：路由表见 §二（根路由条目）。
- [x] **LI-091-② 购方识别号绑错字段**：旧 `InvoiceVerification.vue:92` 标签写为“购方识别号”却只绑 `buyerName`；新仓落实：`views/InvoiceVerificationView.vue:265-266` 绑定 `invoiceBuyerTaxIdText(row)`（`buyerTaxId || buyerName || '-'`，纯函数 `financialPure.ts:118-124`）；验收标准达成：`financial-views.spec.ts`「LI-091：购方识别号三级回退」用例（buyerTaxId 优先 / 仅 buyerName / 均无显示 `-`）。
- [x] **LI-091-③ 双重点击触发两次弹窗**：旧 `:109` 外层 div 与 `:115` 内层 el-tag 重复绑定 `@click="showDetail"`，点击经冒泡触发两次；新仓落实：`views/InvoiceVerificationView.vue:283` 仅外层单次绑定；验收标准达成：「LI-091：核验结果列点击打开详情弹窗」用例（单次点击打开唯一弹窗实例）。
- [x] **LI-091-④ 非法 tag 类型**：旧 `:140` 详情弹窗 `<el-tag :type="... ? 'success' : 'error'">`（`'error'` 非合法值）；新仓落实：`components/InvoiceDetailDialog.vue:24,36` 失败态 `type="danger"`；验收标准达成：「LI-091：查验失败态弹窗标签使用合法 type="danger"」用例（断言 class 含 `el-tag--danger`）。
- [x] **LI-091-⑤ 日期/金额过滤器多传参失灵**：旧 `:151-153` `dateFormat(currentDetail.issueDate, 'yyyy年MM月dd日')` 管道语义错位（format 被时间值占据，`/(y+)/.test(format)` 不成立，中文日期格式化完全失效）；新仓落实：`components/InvoiceDetailDialog.vue:45-47` 与 `views/InvoiceVerificationView.vue:288-290` 改用纯函数 `formatInvoiceDate`（`yyyy年MM月dd日`，目标格式对照旧“正确参照” `InvoiceDetailModal.vue:29,57-69`）/`formatInvoiceAmount`（`¥xx.xx`，对齐旧 `currency` 语义）；验收标准达成：纯函数用例（日期补零/无效值回退/金额尾零保留）+ 视图用例（弹窗渲染 `2026年01月05日`、`¥230.00`）。
- [x] **LI-091-⑥ 清空 unSupportFileList 赋空串**：旧 `:334-336` `this.unSupportFileList = ''`（数组字段被赋空串，破坏 `groupedErrors` 语义）；新仓落实：`views/InvoiceVerificationView.vue:148` 重置为 `[]`；验收标准达成：「清空队列重置文件、结果与不支持清单」用例。
- [x] **LI-091-⑦ dompurify 依赖**：旧 `:168` 引入 dompurify（用于 `:281` HTML 消息渲染、`:297` 文件名消毒）；新仓落实：`financialPure.ts:52-58` `sanitizeFileName` 纯函数净化 + 纯文本提示，**不引入 dompurify**；验收标准达成：纯函数用例（剥标签/尖括号/trim/空值）。
- [x] **LI-092-① 搜索不重置页码**：旧 `EnterpriseTaxNumber.vue:160-164`、`ReimbursementPayment.vue:231-235`、`BankAccounts.vue:277-283` 三页同款；新仓落实：三视图 `handleSearch` 均 `pageNo = 1`（`EnterpriseTaxNumberView.vue:58`、`ReimbursementPaymentView.vue:83`、`BankAccountsView.vue:56`）；验收标准达成：三个「翻页后点击查询 pageNo 重置为 1」用例。
- [x] **LI-092-② 费用类别新增子级误判编辑态**：旧 `ExpenseCategories.vue:267` 预设 `code = parentCode + '.'` + `:154` 凭 `Boolean(code)` 判态 → 标题误显示“编辑科目”且 `:177-184` 唯一性校验被跳过；新仓落实：`ExpenseCategoriesView.vue:49-52` 凭 `id` 判态、`financialPure.ts:227-253` 唯一性校验凭 id 排除自身（新增态重码必报）；验收标准达成：「新增子级标题为“新增科目”」「新增子级重码被唯一性校验拦截（旧代码跳过该校验）」用例 + 纯函数用例。
- [x] **LI-092-②b 编码占位提示**：任务卡 §4.2 要求修正为 `例如：${parentCode}.01`；新仓落实：`ExpenseCategoriesView.vue:54-57`；验收标准达成：「新增子级标题为“新增科目”且占位提示为 `例如：6602.01`」用例（断言 placeholder 与预填值 `6602.`）。
- [x] **LI-092-③ 报销付款全选越权**：旧 `:385-400` 表头全选把已付款/非当前出纳行混入 `selectedRows` 且重复入队；新仓落实：`ReimbursementPaymentView.vue:260` `:selectable` + `:116-119` `collectPayablePaymentRows`（过滤 + 按 wfInstId 去重）+ 翻页/查询清空；验收标准达成：「表头全选仅可付款行进入批量载荷」「选中行全部不可付款时批量付款按钮禁用」「翻页清空选中行」用例。
- [x] **LI-092-④ 排序漏 submitTime**：旧 `:327-348` switch 无 `case 'submitTime'`（列 `:80` 声明 sortable）；新仓落实：`financialPure.ts:315-365` 时间列集合含 `submitTime`；验收标准达成：「submitTime 排序生效（旧代码漏该分支）」用例。
- [x] **LI-092-⑤ 银行账户提前关窗**：旧 `:353` 校验前关窗；新仓落实：`BankAccountDialog.vue:89-116` 校验通过且保存成功后才关窗；验收标准达成：「Luhn 校验失败时不关窗且不提交」「Luhn 通过后保存成功才关窗」用例。
- [x] **LI-092-⑤b 选人取消清空**：旧 `:312-316` 取消置 `null`；新仓落实：`BankAccountDialog.vue` 不监听 picker `cancel` 事件、值不动；验收标准达成：「选人弹窗取消时保留原 accountOwner/accountByUserId」用例。
- [x] **LI-092-⑤c 对公账号校验冲突**：旧 form 正则 `/^\d{16,32}$/`（`:247`）与 Luhn 12~19 位（`:397,:415`）冲突；新仓落实：`financialPure.ts:457-482` 对私 12~19 位 + Luhn、对公 8~32 位数字；验收标准达成：纯函数对公/对私分支用例 + 「新增对公账户：8 位数字放行」视图用例。

---

## 九、任务卡 §4.1 与旧源码差异说明（取舍依据：`AGENTS.md` §6「接口契约零改动」与 §7 即时对齐规则）

- [x] **发票查验上传封装**：任务卡要求“上传封装”收敛至本卡 API 文件；实现为 `uploadInvoiceFileApi` 委托 `src/api/file` 的 `uploadAttachmentApi`（`POST /upload`），避免重复定义同一路径（委托模式先例：`src/api/system/auditBid.ts:276-287` 委托 `pageStaffApi`）；新实现依据：`src/api/financial/index.ts:63-69`。
- [x] **`validateInvoice` 请求体**：任务卡 §4.1.1 写参数 `{ fileId }`，与旧 `InvoiceVerification.vue:377` 一致（未传 `taxpayer`）；后端 `InvoiceController.java:71-72` `taxpayer` 可省；新实现依据：`src/api/financial/index.ts:71-78`。
- [x] **`fetchAll` 叶子字段键名**：后端 JSON 键为 `leaf`（getter `isLeaf()`），非 `isLeaf`；旧前端 `tree-props.hasChildren:'hasChildren'` 在后端数据中不存在（死配置）；新实现按真实键名定义 `leaf`，树完全由前端按 `code` 点分组装；新实现依据：`src/api/financial/index.ts:165-170`（契约字段）、`ExpenseCategoriesView.vue:174`（tree-props 保留旧配置但数据不依赖）。
- [x] **`pageAccounts` 双参**：任务卡 §4.1.5 要求同时携带 `pageNo` 与 `pageNum`；旧版仅 `pageNum`（且翻页后才写 `pageNo`）；新实现每次请求均带双参（`pageNum = pageNo`）；新实现依据：`financialPure.ts:509-528`。
- [x] **费用类别 update 请求体**：任务卡 §4.1.3 写 `{ id, code, name, parentCode }`；旧版传整行（含 `state/createMan/...`）；按任务卡口径收敛为四项（后端 `@RequestBody ExpenseCategory` 仅需主键与变更字段）；新实现依据：`ExpenseCategoriesView.vue:133-141`。
- [x] **查询交互统一为 OaSearchBar**：旧四页均为 `@input`/`@change` 即时触发（无防抖，每敲一字发一次请求）；新实现按仓库标准模式统一为 OaSearchBar 查询/重置按钮 + 回车查询（与 T-0014~T-0020 已合入模块一致）；placeholder 与筛选项全部保留；新实现依据：四视图查询栏。
- [x] **弹窗校验方式**：旧版依赖 el-form `rules` + `validate()`；新实现按仓库既定模式（`BidOpenStaffDialog.vue:104-109` 等先例）改用纯函数校验 + `ElMessage.warning`，OaDialog 以 `append-to-body=false` 内联挂载（保证作用域样式与可查询性）；el-form 仅保留结构与 `required` 星标；新实现依据：三表单视图/弹窗。
- [x] **批量查验逐项容错（行为改进）**：旧 `batchVerify` 用 `Promise.all` 且无 catch，任一请求 reject 即整体中断、进度停住；新实现逐项 try/catch，失败行以「核验失败」态入表，不影响其余结果；已在 §十二 登记为观察项。
- [x] **开始处理防重复提交（行为改进）**：旧版按钮点击期间不防重复提交；新实现 `processing` 期间禁用上传与按钮。
- [x] **文件队列 key（行为改进）**：旧 `:key="file.uid"` 对服务端返回对象恒为 `undefined`；新实现改用 `fileId`。
- [x] **进度权重统一（行为改进）**：旧 `startProcessing` 对 parse 传 `stageWeight: 0.4` 而 computed `stageWeights.parse = 0.3`（加权和 1.1）；新实现统一按 `0.3/0.3/0.4`（`types.ts` `INVOICE_STAGE_WEIGHTS`），仅影响进度条显示，不涉及接口契约。

---

## 十、单元测试覆盖清单（按两个 spec 实际用例勾选）

**`tests/unit/modules/financial/financial-pure.spec.ts`（实际 32 条用例，全部通过）**

- [x] 发票文件净化与校验：`sanitizeFileName`（剥标签/尖括号/trim/空值）、`validateInvoiceFile`（防重名大小写不敏感、格式、4MB 边界、六种合法格式）（`financial-pure.spec.ts:41-75`）
- [x] 日期/金额格式化（LI-091）：`formatInvoiceDate`（`yyyy年MM月dd日`、时间戳、无效值原样返回、空值空串）、`formatInvoiceAmount`（number 两位小数尾零、非 number 原样、空值空串）（`:77-111`）
- [x] `isInvoiceVerified` 与 `invoiceBuyerTaxIdText` 三级回退（LI-091）（`:102-111`）
- [x] 税号校验与查询构造：`validateTaxNumber`（15/18 通过、14/19/特殊字符/空值 失败）、`buildEnterpriseTaxQuery`（query 兜底）、`validateTaxpayerForm`（三档错误文案）（`:113-151`）
- [x] 费用类别树与编码校验（LI-092）：`getParentCode`、`buildExpenseCategoryTree`（多级/孤儿/空）、`validateExpenseCategoryCode`（格式/新增子级重码必报/编辑自身不报/前缀）、`buildExpenseCategoryDeletePayload`、`validateExpenseCategorySubmit`（`:153-294`）
- [x] 可付款行判定与批量收集（LI-092）：`isPayablePaymentRow`（三条件、字符串数字宽松比较、空行）、`collectPayablePaymentRows`（过滤 + wfInstId 去重 + 顺序）（`:296-329`）
- [x] 排序（LI-092）：`sortPaymentRows`（submitTime 升/降、文本列拼音序、数值列、状态列 Number 转换、空 prop/order 原样返回且不改入参）（`:331-389`）
- [x] 状态映射/查询构造/流程 URL：`formatPaymentState`、`paymentStateTagType`、`buildPaymentQuery`、`buildReimburseFlowUrl`（`:391-414`）
- [x] 银行账户校验（LI-092）：`luhnCheck`（12/16/19 位合法样例、非法样例、空值）、`validateBankAccountNumber`（对私 12~19 + Luhn、对公 8~32、位数边界、非数字、对公放行 Luhn 不符账号）、`formatAccountType`、`canEditBankAccount`、`validateBankAccountForm`（四档错误文案）（`:416-514`）
- [x] 银行账户查询构造：`buildBankAccountsQuery`（isCorporateAccount 三态、pageNo=pageNum、默认值）（`:516 起至文件末`）

**`tests/unit/modules/financial/financial-views.spec.ts`（实际 42 条用例，全部通过）**

- [x] 发票查验（9 条，LI-091，`:68-286`）：格式不支持拦截并分组提示；重名小写比较拦截；超 4MB 拦截；开始处理按旧契约调 `validateInvoice({fileId})` 并渲染结果（含购方识别号 buyerTaxId、金额两位小数）；购方识别号三级回退（buyerTaxId/仅 buyerName/均无 `-` + 金额列 `/`）；核验结果列点击打开唯一详情弹窗且日期金额经纯函数格式化；失败态弹窗 tag 合法 `danger`；批量查验逐项容错（一失败一成功）；清空队列重置（LI-091 `[]`）
- [x] 公司税号管理（7 条，LI-092，`:288-427`）：初始加载旧契约参数；翻页后查询 pageNo 重置为 1；新增按旧请求体提交 `{identificationId:null,companyName,taxNumber}`；税号格式不合法被纯函数校验拦截；公司名称为空被拦截；编辑凭 identificationId 走 update 并回填；删除确认后传整行对象
- [x] 费用类别管理（8 条，LI-092，`:429-611`）：平铺数据组装树形表格；新增子级标题“新增科目”且占位 `例如：6602.01` 与预填 `6602.`；新增子级重码被唯一性校验拦截；新增子级合法编码按 `{code,name,parentCode}` 提交且不带 id；新增根科目不带 parentCode；编码格式不合法被拦截；编辑凭 id 走 update 请求体四项；删除含子/叶子两种确认文案与请求体三项
- [x] 报销费用付款（9 条，LI-092，`:613-853`）：初始加载旧契约参数；表头全选仅可付款行进入批量载荷（过滤 + 去重，note 固定“已完成付款”）；选中全不可付款时批量按钮禁用；翻页清空选中；单笔付款确认后按旧请求体提交 finishTask（含待付款信息弹窗渲染）；标记收款信息有误调 setInvalid 并提示发起人；确认框取消不产生调用；submitTime 排序生效；流程标题按旧 URL 拼接跳转
- [x] 银行账户信息管理（9 条，LI-092，`:855-1080`）：初始加载 pageNo+pageNum 双参；翻页后查询 pageNo 重置为 1；对公筛选项映射 0/1；新增对私 Luhn 失败不关窗不提交；新增对私 Luhn 通过保存成功才关窗（请求体六字段）；新增对公 8 位数字放行；选人取消保留原值；编辑凭 accountId 走 update；删除传整行对象且自动记录行禁用编辑/删除

---

## 十一、门禁清单（在任务 worktree 内实跑回填）

- [x] `pnpm typecheck`：退出码 **0**（注：根 `tsconfig.json` 为 `files: []` + 项目引用，该命令实际纳入 0 个文件，真实类型门禁由 `pnpm build` 的 `vue-tsc -b` 承担，详见 §十二-6）
- [x] `pnpm lint`：退出码 **0**（0 error；3 个 warning 均为 T-0020 既有文件 `src/modules/info/views/InfoDetailView.vue` 的 `v-html` 提示，非本卡文件）
- [x] `pnpm format:check`：退出码 **0**
- [x] `pnpm check:colors`：退出码 **0**（未发现硬编码色值）
- [x] `pnpm test:unit`：退出码 **0**（62 个测试文件、**1005** 条用例全部通过，含本卡 `financial-pure.spec.ts` 32 条 + `financial-views.spec.ts` 42 条）
- [x] `pnpm build`：退出码 **0**（内含 `vue-tsc -b`；本卡 3 处 el-table 槽位 `row` 类型（TS2345）与 1 处 el-progress status 类型（TS2322）已修复后通过）
- [x] `pnpm verify`：退出码 **0**（串联 typecheck → lint → format:check → check:colors → test:unit → build 全绿）

---

## 十二、旧代码疑似问题候选、行为差异观察项与知识沉淀（只登记不擅改，供 Owner 裁定）

1. **费用类别孤儿节点静默丢弃**：旧 `ExpenseCategories.vue:228` 仅处理 `!parentCode` 入根，父编码不在全量数据中的节点被静默丢弃（数据在页面不可见）。新实现按“行为兼容”原则复现同一逻辑（`financialPure.ts:195-224`），未擅自改为挂到根级；如 Owner 裁定“孤儿节点挂根展示”，需另行处理。
2. **批量查验整体中断（已在本次迁移中改善）**：旧 `InvoiceVerification.vue:373-417` `Promise.all` 任一 reject 即整体中断且无 catch，用户看不到任何结果。新实现逐项容错（失败行显示“核验失败”），属行为改进，已在此登记备查。
3. **确认框取消未 catch（已在本次迁移中改善）**：旧 `ReimbursementPayment.vue:258-309` 三处 `$confirm().then()` 无 `.catch`，用户点“取消”产生 unhandled rejection。新实现三处均 try/catch。
4. **旧死代码/死 import（迁移时按“不搬运”处理，仅登记）**：`ExpenseCategories.vue:139/142/243-252`（`codePlaceholder` data 字段被 computed 遮蔽、`params` 死字段、`getNewLevelCode` 死代码）、`ReimbursementPayment.vue:227`（`showLoading` mapActions 映射未用）、`BankAccounts.vue:210-211/237`（`SignFlowDetailModal`/`SealSetting` 死 import、`isStaff` 死字段）、`InvoiceVerification.vue:34/167/169-173/190/498-505`（`file.uid` key、未用的 `mapActions`/`StatusColor`/`verifyMap`/`truncate`/`formatSize`）。
5. **旧分页参数名不统一（已按任务卡化解）**：`BankAccounts.vue:213` `paramData` 用 `pageNum` 而模板分页器与 `handlePageChange` 写 `pageNo`，首次进入 `pageNo` 为 `undefined`；新实现按任务卡 §4.1.5 双参兼容（`pageNum = pageNo`）。
6. **仓库工程配置问题（沿用 T-0017 登记，本轮复现）**：`pnpm typecheck`（`vue-tsc --noEmit`）因根 `tsconfig.json` 为 `files: []` + 项目引用而实际纳入 0 个文件（`--listFilesOnly` 实证），真实类型检查仅由 `pnpm build` 的 `vue-tsc -b` 承担；本卡 4 处类型错误即由 build 门禁捕获而非 typecheck。属工程配置层问题，建议单独成卡评估。
7. **BootstrapVue 混用（旧 `BankAccounts.vue:151-160`）**：旧对私持有人输入使用 `b-input-group`/`b-form-input`/`b-button`（全局 `Vue.use(BootstrapVue)`）；新实现改用 Element Plus 只读输入 + 「选择员工」按钮，功能等价（台账标注旧该页为“混用”框架）。
8. **el-form `validate()` 在本仓 jsdom 测试环境不生效（知识沉淀）**：实测 el-dialog（teleport 挂载）内 el-form-item 未注册到 form 字段表，`form.validate()` 直接 resolve（`fields.length === 0 → return true`），导致依赖 `rules` 的提交校验在单测中失效；本卡改按仓库既定模式（纯函数校验 + `ElMessage.warning` + OaDialog `append-to-body=false` 内联挂载）规避。建议后续弹窗统一沿用该模式。
9. **`src/components.d.ts` 为构建自动生成产物**：本卡引入 `el-progress` 后该文件新增 1 行 `ElProgress` 声明（`vite build` 的 unplugin-vue-components 生成），与 T-0020 合入提交同样携带该文件更新的先例一致；非手写改动。
10. **旧版权重不一致（已在本次迁移中统一）**：`InvoiceVerification.vue:355` parse 阶段传 `stageWeight: 0.4` 而 computed `stageWeights.parse = 0.3`；新实现统一 `0.3/0.3/0.4`，仅影响进度条显示。

> 本卡 5 个页面在旧源码中均无打印/导出能力，无需就此登记问题。
