# 任务核对表 T-0052：阶段 3 · 财务费用、招待费、建造师与履约出场类流程表单（8 条 `/flow/*` 路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0052`（第四层并行卡 ⑦ + 卡内 Subagent 编排） |
| **所属阶段** | 阶段 3：业务模块批量迁移（`D24` 第四层「流程内部具体表单」7 卡并行批次 ⑦） |
| **任务分支** | `feat/T-0052-flow-fin-expense` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0052` |
| **参照的旧前端基准 commit** | `76d3468578c79a71bf2c14c58f364049fc76109a`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |
| **主仓起点 commit** | `6462419`（`docs(controller): T-0044/T-0045 合入收口…开启第四层 T-0046~T-0052 七卡并行`） |
| **卡内编排** | 主 Agent（Worker）建共享层 → 4 个分片 Subagent 并行（A 资金内转与通用费用 / B 招待费 / C 私车公用与履约出场 / D 建造师费用）→ 主 Agent 汇总路由与核对表、跑 `pnpm verify`、提交分支 |

说明：本核对表严格对照旧前端 `src/views/flow/form/fin_reimbursement/` 下 8 个 `.vue`（共 6,865 行）、`src/store/modules/flow/form/{project_manage,admin_office}/index.js`、`src/router/flow/index.js`、`src/Constant.js`、`src/common/js/utils/util.js` 与 `validator.js`，以及后端 `StmInterTransferApplyController.java` 等 Controller/DTO 源码，逐项记录 `文件:行` 依据。

---

## 二、共享层（主 Agent 先行建立，4 个分片只读复用）

### 2.1 接口层 `src/api/flow/fin-expense/`

- [x] **`types.ts`**：`FinExpenseDetailEnvelope`（`wfBaseMsg` + `attaches` + 索引签名）、`FinExpenseDetailResponse<TEntity>`、`FinExpenseSaveResult`、`FinExpenseWfBaseMsg`、`FinExpenseAttachItem`
- [x] **`project.ts`**：`pageBidProjectApi`（`POST /project/build/pageProjectAndBid`）。旧前端费用审批单用 `CachetProjectModal.vue:177` 走该接口（响应为 `PageInfo` 平铺，**不套 `pageInfo` 外层**，与 `/project/build/page` 不同）；`@/api/project/build` 为 T-0011 既有文件严禁修改，故在本目录定义
- [x] **`interTransfer.ts`**：`getInterTransferApi` / `saveInterTransferApi` / `submitInterTransferApi`；详情路径为旧代码的 `getintertransfer`（非 `info`）；详情响应为**扁平 DTO**（后端 `StmInterTransferApplyController.java:65-68` + `StmInterTransferApplyDto.java:14-17`）
- [x] **`expenseApproval.ts`**：`getExpApprovalApi` / `saveExpApprovalApi` / `submitExpApprovalApi`；详情实体键 `finexpense`、附件键 **`fileInfos`**（旧 `ExpenseApproval.vue:556`）
- [x] **`hotelExpense.ts` / `boardExpense.ts` / `privateCarUse.ts` / `constructorExpense.ts` / `constructorLicenceExpense.ts` / `performanceOfContract.ts`**：各自 `info`/`save`/`submit` 三件套；`constructorLicenceExpense.ts` 另挂 `getLicenceCostFlowByLicenceIdApi`（`GET /licence/cost/getCostFlow`，旧 :822）与 `getLicenceCostFlowByIdCardApi`（`GET /licence/cost/getCostFlowAll`，旧 :849）；`performanceOfContract.ts` 另挂 `updatePerformanceOfContractApi`（`POST /busi/performanceOfContract/update`，旧 :782）
- [x] **`index.ts`**：桶文件统一再导出；**未修改** `src/api/index.ts` 与任何既有 API 文件（任务卡 §4.1）

### 2.2 模块公共类型 `src/modules/flow/fin-expense/types.ts`

- [x] `FinExpenseFormBase`（12 个公共字段：`wfInstId`/`wfId`/`wfTitle`/`importance`/`isHide`/`nextStaffId`/`applyMan`/`applyManName`/`applyDate`/`orgName`/`entId`/`orgId`）
- [x] 8 个表单模型：`InterTransferFormModel`、`ExpenseApprovalFormModel`、`HotelExpenseFormModel`、`BoardExpenseFormModel`、`PrivateCarUseFormModel`、`PerformanceOfContractFormModel`、`ConstructorExpenseFormModel`、`ConstructorLicenceExpenseFormModel`（字段名与旧 `form.<key>.value` 逐一对应）
- [x] 明细行与常量：`PerformanceOfContractDetailItem`、`PERFORMANCE_OF_CONTRACT_FIELDS`（12 列）、`PERFORMANCE_CAUSE_OPTIONS`、`ConstructorLicenceRecordItem`、`CONSTRUCTOR_LICENCE_FIELDS`（13 列）、`PRIVATE_CAR_TYPE_OPTIONS`、`FinExpenseProjectItem`

### 2.3 公共纯函数 `src/modules/flow/fin-expense/utils/finExpensePure.ts`

- [x] `addAmount` / `subtractAmount`（两位小数精度，对齐新仓 `reimbursePure`）
- [x] `floatAdd`（**复刻旧 `util.js:744-750`，返回 `.toFixed(2)` 字符串**，供履约出场小计/总计保持旧值类型）
- [x] `isRequiredEmpty` / `isValidNumber` / `getNowDate`（旧 `util.js:544-556`）
- [x] `formatDateDisplay`（旧 `util.js:117-141`）/ `formatMonthDisplay` / `formatDateToTimeStamp`（旧 `util.js:172-175`，空值返回 `''`）
- [x] `toPercent`（旧 `ConstructorLicenceExpense.vue:873-877`）
- [x] `licencePayModeDays` / `computeLicenceDateEnd`（旧 `ConstructorLicenceExpense.vue:496-528`）
- [x] `computeStayDays`（旧 `HotelExpense.vue:437-444, 744-751`）
- [x] `verifyBankAccount`（**逐行复刻**旧 `util.js:702-741`，见问题专节 P-07）
- [x] `mapCarTypeName`（旧 `PrivateCarUse.vue:800-801`）/ `mapPublicTransportName`（旧 :798）
- [x] `formatAmountDisplay` / `amountToChinese`（人民币大小写，任务卡 §2.2 第 1 条要求）

### 2.4 公共组合式函数 `src/modules/flow/fin-expense/composables/useFinExpenseBase.ts`

- [x] `createFinExpenseBaseForm` 之外的 `initNewForm()`：新建态写入 `wfId`/`applyDate`/`applyMan`/`applyManName`/`orgName`/`orgId`/`entId`
- [x] `assignFinExpenseDetail(form, res, entityKey?)`：仅覆盖表单已声明的键（对齐旧 `for...of Object.entries` + `hasOwnProperty` 语义）；`entityKey` 缺省按扁平 DTO 处理（内转资金申请）
- [x] `buildWfBaseMsg(wfTitle?, { omit })`：默认 6 键；`omit` 对齐旧代码差异（内转资金申请 4 键、费用审批单/履约出场 5 键无 `isHide`）。后端 `WfBaseMsg.java:13-19` 虽声明 6 字段，但 `StmInterTransferApplyServiceImpl.java:57-59` 只读 `wfId`/`wfTitle`/`importance`/`nextStaffId`，剔除不影响行为
- [x] `loadTaskLog()`（`pageProcTaskLogApi`，`procInstId` 存在时）
- [x] `handleSave` / `handleSubmit` / `handleFinishProc` / `handleBackDirect` / `handleRecall` / `handleCancel` / `handlePrint`
- [x] `useFlowState()` 六状态（D15）+ `resolveFlowActions()` 派生 `shellActions`（打印常驻，对齐旧代码 8 表单打印按钮均不在 `v-if='!isH'` 内）

### 2.5 共享组件 `src/modules/flow/fin-expense/components/shared/`

- [x] `FinExpenseProjectSelectDialog.vue`（7 个表单用，`flag` 默认 6，对照旧 `views/project/show/ProjectList.vue`）
- [x] `FinExpenseBidProjectSelectDialog.vue`（仅费用审批单用，对照旧 `CachetProjectModal.vue`，走 `pageProjectAndBid`）
- [x] `FinExpenseBaseInfoSection.vue`（流程标题/申请人/申请日期/部门行 + 插槽；部门标签经 `orgLabel` prop 对齐旧代码：5 个表单「所在部门」、2 个表单「申请部门」，内转资金申请 `showOrg=false`）
- [x] `FinExpenseTaskLogSection.vue`（审批记录打印区）

---

## 三、逐表单核对

### 3.0 旧前端 placeholder 全量核实（`grep placeholder=` 于 `fin_reimbursement/*.vue`，共 32 处命中）

| 表单 | 字段 | placeholder（逐字） | 旧代码依据 |
|---|---|---|---|
| 内转资金申请 | 意见框 | `请输入您的意见..` | `InterTransferApply.vue:169` |
| 费用审批单 | 关联项目名称 | `点击选择项目` | `ExpenseApproval.vue:85` |
| 费用审批单 | 付款所属月份 | `请选择付款所属月份` | `ExpenseApproval.vue:141` |
| 私车公用 | 关联项目 | `如与项目相关请选择相应项目` | `PrivateCarUse.vue:140` |
| 私车公用 | 费用归属 | `（中心、部门/项目）` | `PrivateCarUse.vue:166` |
| 住宿费月结 | 关联项目 | `如与项目相关请选择相应项目` | `HotelExpense.vue:83` |
| 住宿费月结 | 入住天数 | `根据入住时间与离开时间自动计算` | `HotelExpense.vue:130` |
| 住宿费月结 | 预计费用 | `请填写费用明细及金额` | `HotelExpense.vue:137` |
| 住宿费月结 | 费用归属 | `（中心、部门/项目）` | `HotelExpense.vue:150` |
| 酒店签单 | 关联项目 | `如与项目相关请选择相应项目` | `BoardExpense.vue:83` |
| 酒店签单 | 预计费用 | `请填写费用明细及金额` | `BoardExpense.vue:119` |
| 酒店签单 | 费用归属 | `（中心、部门/项目）` | `BoardExpense.vue:131` |
| 建造师费用 | 意见框 | `请输入您的意见..` | `ConstructorExpense.vue:142` |
| 建造师证照费用 | 意见框 | `请输入您的意见..` | `ConstructorLicenceExpense.vue:203` |
| 履约出场 | 履约事由 | `请选择...` | `PerformanceOfContract.vue:74` |
| 履约出场 | 关联项目 | `请选择履约相应项目`（**与其余三表单不同**） | `PerformanceOfContract.vue:86` |

其余字段旧代码均无 placeholder；旧代码日期控件用 `vue-datepicker-local`（无 placeholder），新框架 `el-date-picker` 显式置 `placeholder=""` 以避免出现旧代码不存在的「请选择日期」默认文案。

### 3.1 内转资金申请（`/flow/InterTransferApply`，`fInterTransferApplyName`，702 行）

**路由**：旧 `src/router/flow/index.js:474-479`，`meta.label` 内转资金申请；不在 `Constant.js` 白名单 → `skipMenuAuth` 不置。

- [x] **字段与标签**（旧 :35-147）：`流程标题`(只读计算) / `申请人`(只读) / `申请日期`(只读) / 汇出块 `开户单位名称`(openAccountName) / `转出银行名称`(outBankName) / `账号`(outAccount) / `金额（元）`(outMoney) / 汇入块 `开户单位名称`(inOpenAccountName) / `转入银行名称`(inBankName) / `账号`(inAccount) / `金额（元）`(inMoney) / `用途`(purpose) / `备注`(remark，rows=3) / `附件区域`(attachs)
- [x] **必填校验**（旧 `data.form` :226-318 的 `rules:'required'` + `ruleTexts`，文案原样）：标题不能为空 / 汇出开户单位名称不能为空 / 转出银行名称不能为空 / 汇出账号不能为空 / 汇出金额必须为有效数字 / 汇入开户单位名称不能为空 / 转入银行名称不能为空 / 汇入账号不能为空 / 汇入金额必须为有效数字 / 用途不能为空 / 备注不能为空
- [x] **wfTitle 计算**（旧 `computed.ok` :346）：`${applyManName}_${inOpenAccountName}_金额:${inMoney}(元)_内转资金申请`
- [x] **详情**（旧 :443-462）：`GET /busi/intertransfer/getintertransfer?wfInstId=`；响应为扁平 DTO，先回填 `wfBaseMsg` 各键再回填响应顶层各键；`applyDate` 格式化 `yyyy-MM-dd`；附件取 `res.attachs`
- [x] **保存/提交载荷**（旧 `initformInfo` :521-539）：扁平表单值 + 内嵌 `wfBaseMsg`（4 键：`wfId`/`wfTitle`/`importance`/`nextStaffId`），`delete applyMan`、`delete applyDate`；附件键 `attachs`
- [x] **保存/提交**：`POST /busi/intertransfer/save`（旧 :589，经 store `project_manage/index.js:75`）、`POST /busi/intertransfer/submit`（旧 :574，经 :83）；保存成功回写 `form.wfInstId = res.data`
- [x] **打印**：常驻（旧 :13 不在 `v-if='!isH'` 内）
- [x] **附件**：上传/预览/下载/删除，`:readonly='!isFormEdit'`

### 3.2 费用审批单（不用于费用报销）（`/flow/finexpense`，`finexpenseName`，860 行）

**路由**：旧 `src/router/flow/index.js:481-488`；**唯一**在 `Constant.js:51` 白名单内 → `skipMenuAuth: true`。

- [x] **字段与标签**（旧 :38-181）：`流程标题`(只读计算) / `申请人`(只读) / `申请部门`(orgName，只读) / `申请日期`(只读) / `是否与项目关联`(isProject，是='1' 否='0'，默认 '1') / `关联项目名称`(projectName，弹窗选择，placeholder 点击选择项目) / `关联项目编号`(projectCode，弹窗回填) / `付款类型`(payTypes 多选) / `付款单位`(payCompanys 多选) / `付款金额(元)`(payMoney) / `付款所属月份`(payMonth，`YYYY-MM`) / `收款单位`(outName) / `收款单位账号`(outAccount) / `收款单位开户行`(outBank) / `备注`(remark，rows=3) / `附件区域`
- [x] **必填校验**（旧 :288-413）：标题不能为空 / 付款类型不能为空 / 付款单位不能为空 / 付款金额必须为有效数字 / 付款日期不能为空 / 收款单位不能为空 / 收款单位账号不能为空 / 收款单位开户行不能为空 / 备注不能为空 / `isProject` required / **`bidId` 仅当 `isProject==1` 时转必填**（旧 `computed.ok` :442 动态置 `rules`，为 0 时清空 `bidId`/`projectName`/`projectCode` 并删除 rules）
- [x] **wfTitle 计算**（旧 :441/447）：`isProject==1` → `${applyManName}_${projectName}_费用审批单（不用于费用报销）`；否则 `${applyManName}__费用审批单（不用于费用报销）`（**双下划线**）
- [x] **提交前额外校验**（旧 `onSubmit` :679-702，顺序不可变）：① `isProject==1` 且 `projectName` 空 → 「请选择项目！」② `payTypes` 空 → 「请选择付款类型！」③ `payCompanys` 空 → 「请选择付款单位！」④ 通用必填校验
- [x] **付款类型互斥**（旧 `handleCheckboxChange` :845-854）：已选值中同时含 `3` 或 `6` 且数量 > 1 → 「请先取消已选类别！(五险/在途类付款需单独申请)」并移除最后勾选项
- [x] **字典**（旧 :508-513）：`getDictValByKeyCode('payTypeList')`、`getDictValByKeyCode('payCompany')` → 均走 `GET /custom/dict/getDictValByKeyCode`（旧 `store/modules/system/dict/index.js:192-198`），新仓用 `getCustomDictValByKeyCodeApi`
- [x] **详情**（旧 :550-575）：`GET /busi/expapproval/getExpApproval`；实体键 `finexpense`，附件键 **`fileInfos`**，`payTypes`/`payCompanys` **顶层**返回；`isProjectName` 由 `isProject` 派生；`applyDate`→`yyyy-MM-dd`、`payMonth`→`yyyy-MM`
- [x] **保存/提交载荷**（旧 `initformInfo` :649-677）：`{ finexpense: {…扁平值, wfCode:'finexpense', payMonth:<毫秒时间戳>}（delete applyManName/applyDate）, wfBaseMsg: 5 键(无 isHide), fileInfos, payTypes, payCompanys }`
- [x] **项目选择**：`CachetProjectModal`（旧 :224）→ `POST /project/build/pageProjectAndBid`，回传 `{ bidId, projectCode, projectName }`（旧 `onProjectOk` :585-590）；仅 `isFormEdit && isProject==1` 可点选（旧 `doSelectProject` :576-581）
- [x] **打印 / 附件**：同 3.1

### 3.3 私车公用费用审批（`/flow/PrivateCarUse`，988 行）

**路由**：旧 `src/router/flow/index.js:640-647`；不在白名单。

- [x] **字段与标签**（旧 :38-189）：`流程标题`(只读计算) / `申请人` / `所在部门` / `申请日期` / `用车时间`(useDate) / `车辆类型`(carType，`'0'`油车/`'1'`纯电车/`'2'`油电混动车) / `起始地`(beginLocation) / `目的地`(endLocation) / `往返公里数`(miles) / `随行人员及人数`(colleague) / `关联项目`(projectName，placeholder `如与项目相关请选择相应项目`，含「清空」按钮) / `是否有公共交通`(havePublicTransport，单选 `0`无/`1`有) / `费用归属`(costOrg，placeholder `（中心、部门/项目）`) / `预计费用（不含过路过桥费）`(expense) / `用车事由`(reason，rows=5) / `附件区域`
- [x] **只读态派生字段**（旧 :798-801）：`havePublicTransportName = havePublicTransport===0 ? '无' : '有'`；`carTypeName = {'0':'油车','1':'纯电车','2':'油电混动车'}[carType] || ''`
- [x] **checkForm 十条**（旧 :919-961，顺序与文案不可变）：请填写用车时间！/ 请选择车辆类型！/ 请填写用车起始地！/ 请填写用车目的地！/ 请填写往返公里数！/ 请填写随行人员及人数！/ 请选择是否有公共交通！/ 请填写费用归属！/ 请填写预计费用！/ 请填写用车事由！
- [x] **「费用说明」区块**（旧 :211-261）：油车报销标准公式、油耗说明、职级补贴表（副总及以上 0.15/0.15/0.30；中层管理 0.10/0.10/0.20；基层员工 0.08/0.08/0.16）、当日油价说明、新能源车 `0.5元 × 往返公里数`、综合包干价说明。旧代码该区块含硬编码色值（问题专节 P-09），新实现改用设计令牌
- [x] **详情**（旧 :774-817）：`GET /busi/privateCarUse/info`；实体键 `privateCarUseExtend`，附件键 `attaches`；`applyDate`/`useDate` 格式化；`projectId` 非空时 `getProjectFormInfoApi` 回填 `projectName`
- [x] **保存/提交载荷**（旧 `initformInfo` :819-852）：`{ privateCarUseExtend: {…扁平值, wfCode:'privateCarUse', useDate:<毫秒时间戳>, isProject: projectId===''?1:0}（delete applyDate）, wfBaseMsg: 6 键, attaches }`
  - **注意 `isProject` 反直觉口径**（问题专节 P-01）：未选项目 → `1`
- [x] **打印 / 附件**：同 3.1

### 3.4 招待费-住宿费月结审批（`/flow/HotelExpense`，867 行）

**路由**：旧 `src/router/flow/index.js:648-655`；不在白名单。

- [x] **字段与标签**（旧 :39-169）：`流程标题`(只读计算) / `申请人` / `所在部门` / `申请日期` / `住宿地点`(location) / `关联项目`(projectName) / `招待人员`(guest) / `需用房间`(roomsNum) / `入住时间`(checkInDate) / `离开时间`(leftDate) / `入住天数`(days，计算只读) / `预计费用`(expense) / `费用归属`(costOrg) / `招待事由`(reason) / `附件区域`
- [x] **wfTitle**（旧 :433-435）：`${applyManName}_住宿费月结费用审批申请表`
- [x] **days 计算**（旧 :437-444、`getDays` :744-751）：`parseInt((leftDate - checkInDate)/86400000)`，任一侧为空返回 `undefined`
- [x] **checkForm 九条**（旧 :820-859，顺序与文案不可变）：请填写住宿地点！/ 请填写招待人员！/ 请填写需用房间数！/ 请填写入住时间！/ 请填写离开时间！/ 请正确填写入住及离开时间！（`checkInDate >= leftDate`）/ 请填写预计费用！/ 请填写费用归属！/ 请填写招待事由！
- [x] **详情**（旧 :670-705）：`GET /busi/hotelExpense/info`；实体键 `hotelExpenseExtend`，附件键 `attaches`；三个日期格式化；`projectId` 非空回填项目名
- [x] **保存/提交载荷**（旧 :707-742）：`{ hotelExpenseExtend: {…扁平值, wfCode:'hotelExpense', checkInDate/leftDate:<毫秒时间戳>, days:<计算值>}（delete applyDate）, wfBaseMsg: 6 键, attaches }`
- [x] **打印 / 附件**：同 3.1

### 3.5 招待费-酒店签单审批（`/flow/BoardExpense`，800 行）

**路由**：旧 `src/router/flow/index.js:656-663`；不在白名单。

- [x] **字段与标签**（旧 :39-150）：`流程标题`(只读计算) / `申请人` / `所在部门` / `申请日期` / `用餐地点`(location) / `关联项目`(projectName) / `招待人员`(guest) / `招待人数`(guestNum) / `用餐时间`(mealDate) / `预计费用`(expense) / `费用归属`(costOrg) / `招待事由`(reason) / `附件区域`
- [x] **wfTitle**（旧 :402-404）：`${applyManName}_酒店签单费用审批申请表`
- [x] **checkForm 七条**（旧 :762-792，顺序与文案不可变）：请填写用餐地点！/ 请填写招待人员！/ 请填写招待人数！/ 请填写用餐时间！/ 请填写预估费用！/ 请填写费用归属！/ 请填写招待事由！
- [x] **详情**（旧 :630-665）：`GET /busi/boardExpense/info`；实体键 `boardExpenseExtend`，附件键 `attaches`；`applyDate`/`mealDate` 格式化；项目名回填
- [x] **保存/提交载荷**（旧 :667-697）：`{ boardExpenseExtend: {…扁平值, wfCode:'boardExpense', mealDate:<毫秒时间戳>}（delete applyDate）, wfBaseMsg: 6 键, attaches }`
- [x] **打印 / 附件**：同 3.1

### 3.6 建造师费用审批（`/flow/ConstructorExpense`，750 行）

**路由**：旧 `src/router/flow/index.js:664-671`；不在白名单。

- [x] **字段与标签**（旧 :39-115）：`流程标题`(只读计算) / `申请人` / `所在部门` / `申请日期` / `姓名`(contractor) / `专业`(subject) / `聘用时间`(hiringDate) / `开户银行`(bank) / `银行账号`(account) / `备注`(remark，rows=5)
- [x] **wfTitle**（旧 :356-358）：`${applyManName}_建造师费用审批申请表`
- [x] **checkForm 六条**（旧 :716-742，顺序与文案不可变）：请填写建造师姓名！/ 请填写专业类别！/ 请填写聘用时间！/ 请填写开户银行！/ 请填写银行账号！/ 银行账号无效，请检查！（`verifyBankAccount`）
- [x] **详情**（旧 :584-619）：`GET /busi/constructorExpense/info`；实体键 `constructorExpenseExtend`，附件键 `attaches`；`applyDate`/`hiringDate` 格式化；`projectId` 非空回填项目名
- [x] **保存/提交载荷**（旧 :621-651）：`{ constructorExpenseExtend: {…扁平值, wfCode:'constructorExpense', hiringDate:<毫秒时间戳>}（delete applyDate）, wfBaseMsg: 6 键, attaches }`
- [x] **项目字段**：旧代码注册 `ProjectList`（:315）但模板未使用、`data.form` 未声明 `projectId`/`projectName`（问题专节 P-02）→ 新实现声明字段并保留项目名回填逻辑，**不渲染项目选择 UI**
- [x] **打印 / 附件**：同 3.1

### 3.7 建造师证照费用审批（`/flow/ConstructorLicenceExpense`，1031 行）

**路由**：旧 `src/router/flow/index.js:672-679`；不在白名单。

- [x] **字段与标签**（旧 :39-176）：`流程标题`(只读计算) / `申请人` / `申请部门`(orgName) / `申请日期` / `姓名`(ownerName) / `所属部门`(constructorOrg) / `身份证号`(idCard) / `证照费用明细如下：` / `费用总计：`(totalAmount) / `开户银行`(bank) / `银行账号`(bankAccount) / `备注`(remark，rows=5) / `附件区域`
- [x] **wfTitle**（旧 :492-494）：`${applyManName}_建造师费用审批申请表_${constructorOrg}_${ownerName}_${totalAmount}元`（**标题为"建造师"而非"证照"，旧代码原样**）
- [x] **明细表 13 列**（旧 `fields` :278-292）：证书类别 / 证书名称 / 标准金额（年） / 计费周期 / 是否为公司标准 / 公司标准 / 是否增项 / 增项标准 / 参考金额 / 实际金额 / 计费说明 / 计费起始时间 / 计费结束时间
- [x] **单元格映射**（旧 :117-152）：`payMode` 0→月 / 1→年 / 2→三年 / 3→五年；`isCompany` **0→是 / 1→否**；`addItems` **0→是 / 1→否**；`companyStandardPercent`/`addItemsStandardPercent` 按 `isCompany`/`addItems` 取值分色（旧用硬编码 red/gray，问题专节 P-09）；`dateEnd` 只读展示推导值
- [x] **百分比派生**（旧 :804-811、:837-842）：`companyStandardPercent = toPercent(companyStandard)`、`addItemsStandardPercent = toPercent(addItemsStandard)`，**仅展示，提交时剔除**
- [x] **dateEnd 推导**（旧 `getDateEnd` :496-528）：`dateStart` + 周期天数（0→30 天、1→365、2→3×365、3→5×365）
- [x] **`autoFill` 只读态**（旧 :73,83,89,101）：`ownerName`/`constructorOrg`/`idCard`/`totalAmount` 为 `:readonly="!isFormEdit || autoFill"`
- [x] **自动带出**（旧 `init` :563-586）：新建态且 `licenceId` 存在 → 硬编码 `wfId='995253183455232'`、`tacheCode='wfApply'`、`autoFill=true`、`GET /licence/cost/getCostFlow?licenceId=`；`idCard` 存在 → `GET /licence/cost/getCostFlowAll?idCard=`；响应 `{ ownerInfoDto, records, attaches }`，`totalAmount` 从 0 逐行累加 `realAmount`
- [x] **详情**（旧 :784-817）：`GET /busi/constructorLicenceCost/info`；实体键 `constructorLicenceCostExtend`，明细顶层 `records`，附件键 `attaches`
- [x] **checkForm 三条**（旧 :991-1023，顺序与文案不可变）：① 任一行 `dateStart===''` → 「请填写证照计费时间！」② `bank!==''` 且 `bankAccount===''` → 「请填写银行卡账号！」③ `bankAccount!==''` 且 `bank===''` → 「请填写开户银行！」（旧 :1009-1012 的 Luhn 校验被注释，**不启用**）
- [x] **保存/提交载荷**（旧 :879-918）：`{ constructorLicenceCostExtend: {…扁平值, wfCode:'constructorLicenceCost'}（delete applyDate）, wfBaseMsg: 6 键, records: [每行 dateStart/dateEnd 转毫秒时间戳并剔除两个百分比字段], attaches }`
- [x] **打印 / 附件**：同 3.1

### 3.8 履约出场审批（`/flow/PerformanceOfContract`，867 行）

**路由**：旧 `src/router/flow/index.js:712-719`；不在白名单。

- [x] **字段与标签**（旧 :39-106）：`流程标题`(只读计算) / `申请人` / `所在部门` / `申请日期` / `履约事由`(cause，0 约谈法定代表人 / 1 配合项目部履约检查 / 2 项目开销户及办理分公司) / `关联项目`(projectName) / `履约时间`(flowDate) / `费用总计`(totalCost，`:readonly="!editable || !isFormEdit"`)
- [x] **明细表 12 列**（旧 `fields` :372-385 + `onAddService` :677-689）：出场人姓名 / 费用标准 / 机票费用 / 火车票费用 / 打车费用 / 住宿费用 / 餐费 / 油费 / 其他费用 / 小计 / 备注 / 操作；小标题 `出场人员及费用明细` + 「添加」按钮（`v-if="isFormEdit"`）+ 行「删除」按钮（`v-if='isFormEdit'`）
- [x] **`editable` 硬编码白名单**（旧 :445-447）：`currentUserId === 424209072271360`（问题专节 P-03）
- [x] **单元格可编辑条件**（旧 :121-178）：`name` 列 `v-if='isFormEdit'`；七个费用列 + `subtotal` + `remark` 均 `v-if='editable && isOprate'`；`subtotal` `:readonly="true"`
- [x] **小计/总计**（旧 `input` :831-858）：七项经 `floatAdd` 嵌套累加得 `subtotal`（两位小数字符串）；`totalCost` 逐行 `floatAdd` 汇总
- [x] **wfTitle**（旧 :442-444）：`${applyManName}履约出场审批`（**无下划线**）
- [x] **额外的「提交(doUpdate)」按钮**（旧 :19）：`v-if='editable && isOprate'`，直接触发 `POST /busi/performanceOfContract/update`
- [x] **详情**（旧 :802-829）：`GET /busi/performanceOfContract/info`；实体键 `performanceOfContract`（内含 `details`），附件键 `attaches`
- [x] **保存/提交载荷**（旧 `getUploadData` :737-767）：`{ wfBaseMsg: 5 键(无 isHide), performanceOfContract: { wfInstId, wfCode:'PerformanceOfContract', projectId, cause, flowDate, details, applyDate:<毫秒时间戳> }, attaches }`（**只挑这些字段，其余表单键不入载荷**）
- [x] **更新载荷**（旧 `getUpdateDate` :770-777）：`{ wfInstId, totalCost, detailList }`
- [x] **调度前先落库**（旧 `doUpdate` :779-789 → `onFinishProc` :603-632）：`finishProcess` 的 `onFinish` 中先 `update` 再 `finishTask`
- [x] **打印 / 附件**：同 3.1

---

## 四、路由注册、单测与机器门禁

- [x] **`src/modules/flow/fin-expense/routes.ts`**：8 条路由，路径与旧 `src/router/flow/index.js` 严格一致；`/flow/finexpense` 置 `skipMenuAuth: true`（旧 `Constant.js:51`），其余 7 条不置
- [x] **`src/app/router.ts`**：仅追加 `import { flowFinExpenseRoutes }` 与 `...flowFinExpenseRoutes`（置于 `performanceV2HrRoutes` 之后、兜底路由之前），未做其他改动
- [x] **单测**：`tests/unit/modules/flow/fin-expense/fin-expense-shared.spec.ts`（共享层，主 Agent）+ 4 个分片 spec（`transfer-expense` / `hotel-board-expense` / `privatecar-performance` / `constructor-expense`），全部 mock、不依赖后端
- [x] **D18 机器门禁**：`pnpm verify`（typecheck + lint + format:check + check:colors + test:unit + build）退出码 0；零 `eslint-disable`、零新增第三方依赖、未触碰公共层
- [x] **D5 语言规范**：注释、UI 文案、提交信息全中文
- [x] **单文件 ≤ 400 有效行**：所有新增 `src/` 文件合规

---

## 五、任务卡与旧代码偏差专节（如实上报，未擅自"修正"）

| # | 任务卡表述 | 旧代码实际 | 本卡处理 |
|---|---|---|---|
| 1 | §2.2 第 2 条：住宿费月结/酒店签单"实现月结/签单**明细表动态增删**、金额自动合计" | `HotelExpense.vue` / `BoardExpense.vue` 全文件**无任何数据明细表**（仅附件列表一处 `v-for`；`data.form` 无明细数组） | 按旧现状实现为**单卡片表单，未新增明细表**；建议 Owner 裁定任务卡表述是否需修订 |
| 2 | §2.2 第 1 条：内转资金申请/费用审批单"付款/收款单位账户**联动**" | 两表单均为手工录入，无账户联动逻辑 | 按旧现状实现为手工录入；"账户联动"在旧代码中不存在 |
| 3 | §2.2 第 3 条：私车公用"**里程补贴计算**" | 旧代码无自动计算，仅「费用说明」静态标准表 + 手工填 `expense` | 按旧现状实现（含完整「费用说明」标准表），未增加自动计算 |
| 4 | §2.2 第 4 条：建造师证照"**收款账户校验**" | `checkForm` 仅校验 `bank`/`bankAccount` 成对非空；Luhn 校验被注释（:1009-1012） | 按旧现状实现，未启用被注释的 Luhn 校验 |
| 5 | §2.2 第 4 条：建造师证照"建造师证照/项目费用明细计算" | 无"项目费用"相关字段（项目选择 UI 为死代码） | 未实现项目费用；项目字段按旧现状保留回填逻辑 |
| 6 | §3 表「新前端目标视图」文件名 | — | 8 个视图文件名与任务卡完全一致 |
| 7 | 流程图名称 | `ConstructorExpense.vue:147-148`、`ConstructorLicenceExpense.vue:209`、`PerformanceOfContract.vue:211-212` 的 `wfName` 分别误写为「招聘申请」「招聘申请」「招待费-酒店签单审批」 | 新框架 `FlowShell` 以页面 `title` 作为 `wf-name`，自然纠正为正确标题（有意偏差，见 P-08） |
| 8 | §3 表未列附件区标题 | 旧 8 表单附件区行内标签均为「附件区域：」；新框架用 `FlowSection` 分节承载 | 8 个视图附件分节标题统一取「附件区域」（保真 + 卡内一致）；分节 `subtitle` 为框架化说明文案 |
| 9 | §2.2 未提及意见框 | 旧代码意见框为表单页内 `<b-card>` + `textarea`（placeholder `请输入您的意见..`） | 新框架由 `FlowShell` 统一承载意见填写（框架收口，非偏差） |
| 10 | §2.2 未提及填表说明 | 仅 `ExpenseApproval.vue:202-211` 有「填表说明」；其余 7 个旧表单无 | 费用审批单按旧文案逐字迁移；其余 7 表单为满足框架一致性新增自拟说明（`FlowInstructions`，仅编辑态显示），已在此登记待 Owner 复核 |
| 11 | §2.2 未提及保存校验 | 旧 8 表单 `onSave` 均不做业务校验（无规则字段 → `validateForm` 恒真；保存按钮 `:disabled='!ok'` 中 `ok` 恒真） | 8 表单统一「保存不拦、提交前拦」，并在单测中锁定该行为 |

---

## 六、旧代码疑似问题上报专节（只登记不擅改，待 Owner 裁定）

| # | 位置 | 问题描述 | 本卡处理 |
|---|---|---|---|
| P-01 | `PrivateCarUse.vue:835` | `formInfo.isProject = formInfo.projectId === '' ? 1 : 0` —— **未选项目反而标记为"与项目关联=是"**，与字段语义相反 | 原样实现以保持行为一致，上报待裁定 |
| P-02 | `ConstructorExpense.vue:315,576-577,607-611`；`ConstructorLicenceExpense.vue:448,776-777` | `ProjectList` 已注册但模板从未使用（死组件注册）；`data.form` 未声明 `projectId`/`projectName`，`getDetail` 却读 `this.form.projectId.value`，依赖 Vue 2 非响应式赋值兜底 | 新实现声明字段并保留项目名回填，不渲染项目选择 UI |
| P-03 | `PerformanceOfContract.vue:445-447` | `editable = currentUserId === 424209072271360` —— **硬编码用户 ID 白名单**控制明细表可编辑性与额外「提交」按钮 | 原样实现，上报待裁定（建议改权限码/角色） |
| P-04 | `PerformanceOfContract.vue:172` | 明细表 `remark` 单元格误用 `type='number'`，备注无法输入文本 | 新实现改用文本输入 |
| P-05 | `ConstructorLicenceExpense.vue:569,580` | 自动带出场景硬编码 `wfId = "995253183455232"` | 原样实现，上报待裁定 |
| P-06 | `ConstructorLicenceExpense.vue:107-115` | `isStaff`（公司人员/外聘人员）、`isFree`（需计费/不计费）两个 slot 已定义但 `fields` 13 列中无对应列 → 死代码 | 不迁移 |
| P-07 | `util.js:702-741` | `bankAccountVerification` 在 `forEach` 回调内写 `return false`，而 `forEach` 忽略回调返回值，非数字字符被跳过后下标整体左移、`bankAccountNumArr[18]` 取到 `undefined`，`sum` 变 `NaN` 后靠 `NaN % 10 !== 0` 判否 —— 结果巧合正确但实现脆弱 | `verifyBankAccount` 逐行复刻并加注释说明，上报待裁定 |
| P-08 | `ConstructorExpense.vue:147-148`、`ConstructorLicenceExpense.vue:209`、`PerformanceOfContract.vue:211-212` | 流程图 `wfName` 误写为「招聘申请」「招聘申请」「招待费-酒店签单审批」（复制粘贴错误） | 新框架以页面 title 作为 `wf-name`，有意纠正 |
| P-09 | `PrivateCarUse.vue:978,982`、`ConstructorLicenceExpense.vue:101,130,131,140,141` | 旧代码内联硬编码色值（`#dee2e6`、`#f2f4f7`、`color: red`、`color: gray`）与 `font-size: large` | 新实现一律改用 `src/styles/tokens.scss` 设计令牌（D18） |
| P-10 | `HotelExpense.vue:99,134`；`BoardExpense.vue:116` | 标签为「需用房间」「预计费用」，而校验提示为「请填写需用房间数！」「请填写预计费用！」/「请填写预估费用！」—— 标签与提示语不同名 | 标签与提示语均按旧代码逐字保留 |
| P-11 | `ExpenseApproval.vue:556` vs 其余表单 | 费用审批单详情/载荷的附件键为 `fileInfos`，其余 7 个表单为 `attaches`/`attachs` —— 同目录内键名不统一 | 按各表单旧键名分别实现 |
| P-12 | `InterTransferApply.vue:528-533` | `wfBaseMsg` 只发 4 键（缺 `wfInstId`/`isHide`），而同目录其他表单发 6 键 | 用 `buildWfBaseMsg(wfTitle, { omit })` 对齐各表单旧形状 |
| P-13 | `PerformanceOfContract.vue:709-718` | 该表单 `onSubmit` 只跑恒为真的 `validateForm`，**没有任何 `checkForm`**，可空着履约事由/履约时间、零明细行提交 | 新实现不放校验（保持旧行为）；红色星号与校验脱节的现象登记待 Owner 裁定 |
| P-14 | `PerformanceOfContract.vue:693-695` | `onDeleteItem` 只 `splice` 不重算 `totalCost`，删行后总计陈旧（而总计会被提交） | 新实现保持旧行为不重算，登记待 Owner 裁定是否修 |
| P-15 | `ExpenseApproval.vue:104` | 付款类型有一整行被注释的 `b-form-checkbox`（与 :105-117 的 `el-checkbox-group` 重复） | 注释代码未迁移 |
| P-16 | `ExpenseApproval.vue:408-411` | `practiceSeal`（执业印章）在 `data.form` 中声明但旧模板从未渲染 | 新实现保留字段并随载荷透传（保契约），不渲染控件 |
| P-17 | `fin_reimbursement/*.vue` 全部 8 个 | 附件上传为手写 `<input type="file">` + `util.uploadFile(Constant.apiBaseUrl + '/upload')`，`Constant.apiBaseUrl` 为硬编码外部地址 | 新实现统一用框架 `OaAttachmentUpload`（走 `@/api/file` 与 Vite 代理），属框架收口 |
| P-18 | `InterTransferApply.vue:427-429` 等 | 打印用 `document.all(...)`（IE 专有属性）操作 DOM 显隐 | 新实现统一用 `@media print` + `.print-none`/`.print-area`（MASTER-PLAN §3 打印决策） |
| P-19 | `ConstructorLicenceExpense.vue:784-817` | 该表单 `getDetail` 只格式化明细行 `dateStart`（:808），**未格式化 `form.applyDate`**，只读输入框直显毫秒时间戳（同目录其余 7 个表单均格式化 `applyDate`，如 `ConstructorExpense.vue:603-604`） | 按 **D17.1**「消除错显的纯前端最小修复」接纳（`loadDetail` 补 `formatDateDisplay`），不改变业务规则；请主控同步登记 `docs/legacy-issues.md` |

### 6.1 审查退回返工记录（独立审查退回项，HEAD `c80782b` 之后修复）

| # | 退回项 | 旧源码依据 | 修复文件 | 锁定单测 |
|---|---|---|---|---|
| R-01 | 【阻塞】私车公用 `handleSave` 传入 `validate` 拦截保存，与旧 `onSave` 不校验矛盾 | `PrivateCarUse.vue:854-875`（onSave 仅跑无 rules 的 `validateForm`，恒真）、`:888`（仅 onSubmit 调 `checkForm`） | `composables/usePrivateCarUseForm.ts`（删除 `handleSave` 的 `validate`） | `privatecar-performance.spec.ts`「空表单保存不拦截、提交拦截并提示」 |
| R-02 | 【阻塞】住宿费月结 / 酒店签单部门标签渲染为默认「申请部门」，旧为「所在部门」 | `HotelExpense.vue:55`、`BoardExpense.vue:55` | `views/HotelExpenseView.vue`、`views/BoardExpenseView.vue`（补 `org-label="所在部门"`） | `hotel-board-expense.spec.ts` 两个视图「新建模式」用例补 `所在部门` 断言 |
| R-03 | 【阻塞】履约出场「履约时间」擅改为 `el-date-picker`，旧为自由文本输入 | `PerformanceOfContract.vue:99`（`b-form-input type="text"`）、`:756` 原样透传、`getDetail:802-829` 不格式化；`StmPerformanceOfContract.java:63-64`（`String flowDate`） | `views/PerformanceOfContractView.vue`（改回 `<el-input :readonly>`） | `privatecar-performance.spec.ts`「履约时间为自由文本输入，非日期控件」 |
| R-04 | 【阻塞】费用审批单 `isProject` 后端为 Integer，`el-select` 选项为字符串，详情/只读态显示裸数字 | `StmExpApproval.java:36-39`（`Integer isProject`）、`ExpenseApproval.vue:71-75`（选项值 `'1'`/`'0'`） | `composables/useExpenseApprovalForm.ts`（回填时 `String(form.isProject ?? '1')`） | `transfer-expense.spec.ts` 后端返回数字 `1` / `0` 的回填两条 |
| R-05 | 【主控补充】建造师证照费用 `applyDate` 未格式化，只读输入框直显毫秒时间戳（按 D17.1 接纳） | `ConstructorLicenceExpense.vue:784-817`、`DefConstructorLicenceCost.java:37-38`（`Date applyDate`） | `composables/useConstructorLicenceExpenseForm.ts`（`loadDetail` 补 `formatDateDisplay`） | `constructor-expense.spec.ts`「13 列明细表渲染」补 `applyDate` 断言 |
| R-06 | 共享组件 `FinExpenseBaseInfoSection.vue` 注释中部门标签映射与旧代码不符（随 R-02 一并纠偏） | `ExpenseApproval.vue:53`（申请部门）、`InterTransferApply.vue` 无部门行 | 同文件注释 | — |

> **未改动**：§5 共 11 项偏差结论与 P-01~P-18 的既有处置本次返工**保持不变**（按主控裁定）。R-01~R-04 为恢复旧代码行为 / 消除新框架错显，R-05 为 D17.1 纯前端最小修复，均**未改变业务规则**。

---

## 七、验证结果（主 Agent 收口填写）

| 命令 | 退出码 | 关键输出 |
|---|---|---|
| `pnpm install` | 0 | `Done in 14.1s using pnpm v10.32.1` |
| `pnpm vitest run tests/unit/modules/flow/fin-expense` | 0 | `Test Files 5 passed (5)`，`Tests 153 passed (153)` |
| `pnpm verify` | 0 | `Test Files 227 passed (227)`，`Tests 4375 passed (4375)`；`vue-tsc -b` 无错误；`eslint .` 0 errors（19 条既有 warning 均在 `src/flow/dynamic-form`、`src/modules/info`、`tests/unit/modules/performance-*` 等与本卡无关的既有文件）；`prettier --check .` 全部通过；`check:colors` 通过（扫描 1130+ 文件）；`vite build` `✓ built in 45.92s` |
| `git -C D:\hf-project\oa\frontend rev-parse HEAD` | 0 | `76d3468578c79a71bf2c14c58f364049fc76109a`（与任务卡基准一致） |

**交付规模**：新增 45 个文件、11,391 行（含 5 个 spec 共 3,858 行）；`src/` 单文件有效行数最大 346（`types.ts`），全部 ≤ 400（D18）。
**分片单测分布**：共享层 29 + 分片 A 21 + 分片 B 51 + 分片 C 29 + 分片 D 23 = 153。
**门禁自查**：零 `eslint-disable`、零新增第三方依赖、零直调 `axios`/`@/core/http`（本卡外）、零十六进制/`rgb()`/`hsl()` 色值；`src/app/router.ts` 仅追加 2 行（import + spread）。

### 7.1 审查退回返工后复跑（HEAD `c80782b` 之后，12 个文件 +129/−27）

| 命令 | 退出码 | 关键输出 |
|---|---|---|
| `pnpm vitest run tests/unit/modules/flow/fin-expense` | 0 | `Test Files 5 passed (5)`，`Tests 156 passed (156)`（返工净增 3 条：分片 C +1、分片 A +2） |
| `pnpm verify` | 0 | `vue-tsc -b` 无错误；`eslint .` **0 errors**（19 条既有 warning 均在 `src/flow/dynamic-form`、`src/modules/info`、`tests/unit/modules/performance-*` 等与本卡无关的既有文件）；`prettier --check .` 全部通过；`check:colors` 通过（扫描 1152 个文件）；`Test Files 227 passed (227)`，`Tests 4378 passed (4378)`；`vite build` `✓ built in 38.55s` |

**返工改动范围**：仅 `src/modules/flow/fin-expense/**`（6 个源文件）、`tests/unit/modules/flow/fin-expense/**`（4 个 spec）与 `docs/checklists/flow-fin-expense.md`，共 12 个文件 +129/−27 行；未触碰 `src/api/**`、`src/app/router.ts` 与任何公共层，未新增依赖、未加 `eslint-disable`。

---

## 九、未验证说明（如实列明，严禁隐瞒）

1. **未连真实后端做运行时联调**：按 AGENTS.md §8（D19），联调后端须由 Owner 在本机启动，Agent 不启动/不构建后端。全部 156 个单测均以 `vi.spyOn` mock 接口，未覆盖真实 HTTP 往返、真实流程引擎（`checkManTask`/选人/回退/撤销/撤回）与真实附件上传下载。**建议 Owner 在本地联调环境按本核对表第三节逐表单走一遍「新建→保存→提交→审批→归档」链路。**
2. **`el-date-picker` 与旧 `vue-datepicker-local` 的交互差异**：旧控件清除后给出 `''`，Element Plus 给出 `null`。已在 `isRequiredEmpty` 与 `checkForm` 中兼容两种空值，但未在真实浏览器中逐控件验证清除行为。（返工说明：履约出场「履约时间」旧代码本就是自由文本输入，已按 R-03 改回 `el-input`，不涉及日期控件。）
3. **`PerformanceOfContract` 的 `editable` 白名单**：硬编码用户 ID `424209072271360`，需 Owner 提供该账号才能在联调环境验证"审批态补录费用"链路。
4. **`ConstructorLicenceExpense` 的 `licenceId`/`idCard` 自动带出入参**：需从证照计费页面带参跳转方可触发，未构造该跳转链路验证。
5. **打印效果**：仅验证 `@media print` 样式与 `.print-none`/`.print-area` 类名挂载，未在真实打印机/PDF 导出下核对分页与横向排版（旧代码用 `window.print()` + `@media print`，新框架同通道，见 MASTER-PLAN §3）。
6. **H5/平板适配**：旧 fin_reimbursement 8 表单本身无移动端专属适配，新框架 `FlowShell` 内置响应式外壳，未在真实平板/手机宽度下逐表单核对。

---

## 十、卡内 Subagent 编排执行情况（任务卡 §2.2 第 5 条收口记录）

| 分片 | 负责表单 | 交付文件数 | 单测 | 状态 |
|---|---|---|---|---|
| 主 Agent（Worker 统筹） | 共享层（API 11 文件 / 类型 / 纯函数 / 公共 composable / 4 个共享组件 / 路由 / 核对表） | 21 | 29 | 完成 |
| Subagent A | 内转资金申请 + 费用审批单 | 5 | 21 | 完成 |
| Subagent B | 住宿费月结 + 酒店签单 | 7 | 51 | 完成 |
| Subagent C | 私车公用 + 履约出场 | 7 | 29 | 完成 |
| Subagent D | 建造师费用 + 建造师证照费用 | 6 | 23 | 完成 |

编排方式：主 Agent 先建共享层并跑通（typecheck / lint / format / colors / 29 单测全绿）→ 4 个 Subagent 并行（`subagent` 工具，`cwd` 指向任务 worktree，文件集两两不相交）→ 主 Agent 复核并下发 12 轮修正（标签/placeholder/附件标题/保存校验口径/旧行为回退/共享组件 `orgLabel` 扩展）→ 统一跑 `pnpm verify` 并修复 1 处类型签名（`handlePayTypeChange` 入参对齐 `CheckboxValueType[]`）与 10 个文件格式。

---

## 十一、台账与旧问题上报说明

- **`docs/migration-ledger.md` 未更新**：任务卡 §4.1「允许修改的路径」清单**不含** `docs/migration-ledger.md`（该文件属主控独占文档，任务卡 §5 明确"不修改公共层与主控独占文档"）。本卡 8 条路由的台账状态（建议标「待验收」）与旧前端基准 commit `76d3468578c79a71bf2c14c58f364049fc76109a` 已在本核对表第一节记录，请主控依此更新台账。
- **`docs/legacy-issues.md` 未更新**：同上，属主控独占文档。本卡新发现 18 条旧代码疑似问题已全部列于第六节 P-01~P-18（含 `文件:行` 依据），请主控审核后决定收录与裁定。
- **提交信息**：`feat(T-0052): 迁移财务费用与专项审批 8 条流程表单及共享接口层`（本地 commit，不合并 `main`、不 push）。


