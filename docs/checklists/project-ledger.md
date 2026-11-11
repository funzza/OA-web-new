# 项目财务、结算与法务台账迁移核对表（T-0033）

> **任务卡**：`docs/tasks/T-0033.md`
> **任务分支**：`feat/T-0033-project-ledger`
> **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0033`
> **参照旧前端基准 commit**：`87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（只读路径 `D:\hf-project\oa\frontend`，开工实测 HEAD 一致）
> **新仓基线 commit**：`6584516bcbc6223d808d907730c105a802b0e8d4`（`main`）
> **路由范围**：`/project/deposit`、`/project/account`、`/project/invoicepay`、`/project/equipmentRental`、`/project/materialPurchase`、`/project/legal`，共 **6 条**（旧 `src/router/project/index.js:63-107`）
> **后端对照（只读）**：`ProjectFinanceController.java`、`ProjectInvoicePayController.java`、`ProjectEquirementRetalController.java`、`ProjcetGoodsPurController.java`、`ProjectLegalController.java`、`ProjectContractController.java`
> **打勾口径**（`D22`）：以「对照旧源码」为打勾标准；差异来自任务卡授权或 Owner 裁定的条目可打勾并在备注写明依据；测试覆盖由任务卡单测清单另行约束。

---

## 一、路由与页面清单

| # | 路由路径 | 旧路由名（实测） | 页面标题 | 旧前端文件（实测路径:行） | 新前端目标组件 | 打勾 |
|---|---|---|---|---|---|---|
| 1 | `/project/deposit` | `projectDeposit` | 项目保证金 | `src/views/project/Deposit.vue`（589 行） | `src/modules/project-ledger/views/ProjectDepositView.vue` | [x] |
| 2 | `/project/account` | `projectAccount` | 项目资金台账 | `src/views/project/Account.vue`（1142 行） | `src/modules/project-ledger/views/ProjectAccountView.vue` | [x] |
| 3 | `/project/invoicepay` | `projectInvoicePay` | 发票付款台账 | `src/views/project/InvoicePay.vue`（1576 行） | `src/modules/project-ledger/views/ProjectInvoicePayView.vue` | [x] |
| 4 | `/project/equipmentRental` | `projectEuipmentRental`（旧拼写错误） | 设备租赁费结算单 | `src/views/project/EquipmentRental.vue`（1188 行） | `src/modules/project-ledger/views/EquipmentRentalView.vue` | [x] |
| 5 | `/project/materialPurchase` | `projectMaterialPurchase` | 物资采购结算单 | `src/views/project/MaterialPurchase.vue`（1244 行） | `src/modules/project-ledger/views/MaterialPurchaseView.vue` | [x] |
| 6 | `/project/legal` | `projectLegal` | 法务台账 | `src/views/project/LegalStanding.vue`（1227 行） | `src/modules/project-ledger/views/LegalStandingView.vue` | [x] |

**路由命名说明**：新仓路由名按仓库既有惯例（对照 `financialManagementRoutes`/`drpMaterialRoutes`）采用 PascalCase：`ProjectDeposit`、`ProjectAccount`、`ProjectInvoicePay`、`ProjectEquipmentRental`（修正旧 `projectEuipmentRental` 拼写）、`ProjectMaterialPurchase`、`ProjectLegal`；菜单鉴权按路径匹配（`src/core/permission/index.ts`），路由名不影响鉴权，拼写修正登记于第九节。

**规模说明**：旧 6 页 589~1576 行，全部拆分为 ≤400 行组件（去空行注释口径，与 ESLint `max-lines` 一致），拆分方案见各节。

---

## 二、项目保证金（`/project/deposit` → `ProjectDepositView.vue`）

对照旧 `src/views/project/Deposit.vue:1-589` + `src/store/modules/project/index.js:61-79` + `ProjectFinanceController.java:55-187`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 查询栏 | `:82-101` | 项目名称（`depositParam.projectName`，placeholder「输入关键字查询」）、登记日期起/至（`type=date`，回车触发查询）、查询/重置按钮 | [x] |
| 查询参数 | `:169-176` `:295` | `{pageNo:1, pageSize:10, projectName:'', projectId:'', startTime:'', endTime:''}`（`projectId` 旧版无 UI 绑定，作为冗余字段保留） | [x] |
| 查询日期转换 | `:410-411` | 旧版仅本页将 `startTime/endTime` 经 `util.formatTimeStamp` 转毫秒时间戳后再请求（其余 5 页原样传字符串）——新仓按页复刻（`toLegacyTimestamp`） | [x] |
| 工具栏 | `:106-108` | 导出（`onOutputDeposit`）、新增、批量删除（`seqIds.length==0` 禁用） | [x] |
| 表格列 | `:299-314` | 勾选/序号/登记日期/项目名称/保证金类型/提交业主保证金/业主归还金额/公司审批支付金额/提供保函金额/收取保证金/保函归还银行退回保证金/备注/登记人/操作，共 14 列 | [x] |
| 序号 | `:414-416` | `orderNum = (pageNo-1)*pageSize + index + 1` 前端计算 | [x] |
| 项目名链接 | `:121-123` `:580-584` | 点击跳 `/project/detail?projectId=`（关联 T-0032 路由，路径式跳转） | [x] |
| 行操作 | `:127-130` | 修改、删除（确认文案「您确认删除该条数据?」） | [x] |
| 批量删除 | `:499-522` | 确认文案「您确认要删除选中的数据?」，成功后回第 1 页、清空勾选、刷新 | [x] |
| 分页 | `:133-150` | `limit=10`、`per-page=pageSize`、页码跳转（`isGoOk` 禁用逻辑）、「N条/页 \| 共 M 条」统计 | [x] |
| 编辑弹窗 | `:6-76` `:222-291` | 新仓改为弹窗（任务卡 §3.3）：项目名称（点击选项目，placeholder「点击选择项目」）、保证金类型（字典 `depositType`，含「请选择」空项）、提交业主保证金/业主归还保证金/公司审批支付金额/提供保涵金额/收取保证金/保函归还银行退回金额（均为 number，万元）、备注（rows=5） | [x] |
| 表单校验 | `:239-290` `:547-558` | `depositType` required；6 个金额字段 `required\|is_positive`（ruleTexts 旧文案原样，如「提交业主保证金必须为有效的数字」）；保存前全量校验，未过提示旧文案 | [x] |
| 选项目弹窗 | `:155` `show/ProjectList.vue:1-283` | 收敛为 `LedgerProjectPickerDialog`，回填 `projectId/projectName` | [x] |
| 保存分支 | `:565-577` | `seqId` 有值走 `updateDeposit`，否则 `saveDeposit`；成功提示「修改成功！」/「保存成功！」并回列表刷新 | [x] |
| 接口·分页 | `store:61-63` | `POST /project/finance/pageDeposit`（body=查询参数；后端 `filter` 支持 `pageNo/pageSize/projectName/depositType/projectId/startTime/endTime`） | [x] |
| 接口·新增/修改 | `store:65-71` | `POST /project/finance/saveDeposit`、`POST /project/finance/updateDeposit`（body=表单 11 字段平铺） | [x] |
| 接口·删除 | `store:73-79` | `GET /project/finance/removeDeposit?seqId=`；`POST /project/finance/removeDepositBatch`（body=seqId 裸数组） | [x] |
| 接口·导出 | `:448-451` | `GET /project/finance/outPutDeposit`；旧为 `window.open` 拼 `?token=`，新仓改 `downloadAndSaveBlob` 带鉴权头 Blob 下载（LI-112④） | [x] |
| 接口·字典 | `:397-399` | `GET /custom/dict/getDictValByKeyCode?keyCode=depositType` → `[{keyValue,valueName}]`（新仓 `OaDictSelect source="custom"`） | [x] |
| 五位数提示 | `:157-159` `:319-369` | 旧 watch 全部监听不存在的 `addAccountForm`（本组件为 `addDepositForm`），提示弹窗永不触发——按行为兼容不迁移，登记第九节 | [x] |
| 权限码 | 全文 grep | 旧页 0 处权限指令；新仓同样不引入 `v-permission`（沿用 D15 菜单软拦截，先例 T-0027 核对表） | [x] |
| 死代码 | `:293` `:380-382` `:163` | `showDepositModal`、computed `ok`、`VueDatepickerLocal` 死导入不迁移 | [x] |

---

## 三、项目资金台账（`/project/account` → `ProjectAccountView.vue`）

对照旧 `src/views/project/Account.vue:1-1142` + `store/modules/project/index.js:81-100` + `ProjectFinanceController.java:197-418`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 查询栏 | `:302-347` | 项目名称、登记日期起/至、查询/重置 | [x] |
| 查询参数 | `:503-510` `:691` | `{pageNo:1, pageSize:5, projectName:'', projectId:'', startTime:'', endTime:''}`（**pageSize 固定 5**，新仓 OaTable `page-sizes=[5]` 保持固定） | [x] |
| 查询日期 | `:814-815` | 旧版注释掉时间戳转换，原样传 `yyyy-MM-dd` 字符串——新仓按旧实现 | [x] |
| 工具栏 | `:351-359` | 导出、新增、批量删除 | [x] |
| 表格列 | `:696-716` | 勾选/序号/操作/日期/项目名称/业主本次计量/业主累计计量/业主本次支付/业主累计支付/应收管理费(万元)/实收管理费(万元)/累计实收管理费(万元)/收取母体资质费(万元)/收取派驻人工资(万元)/收取外经证费用(万元)/其他/公司审批后支付/备注/登记人，共 19 列 | [x] |
| 序号链接 | `:387-389` | 序号点击进详情（只读态） | [x] |
| 项目名链接 | `:393-398` `:1135-1139` | 跳 `/project/detail?projectId=` | [x] |
| 行操作 | `:399-407` | 修改、删除、附件 | [x] |
| 分页 | `:410-445` | `limit=5`、页码跳转、统计 | [x] |
| 表单字段 | `:568-685` `:22-265` | 项目名称（选项目）、项目承包人（选项目回填）、到款日期（`vue-datepicker-local` YYYY-MM-DD，新仓 `el-date-picker value-format="YYYY-MM-DD"`）、业主本次计量/业主累计计量/业主本次支付/业主累计支付/应收管理费/实收管理费/累计实收管理费/收取母体资质费/收取派驻人工资/收取外经证费用/其他费用/公司审批后支付金额/备注，共 16 字段 | [x] |
| 表单校验 | `:576-684` | `projectName` required（ruleTexts「请选择项目」）；`currOwnerMeasure/totalOwnerMeasure/totalOwnerPay/receivableManageFee/finalManageFee/totalManageFee/parentFee/collectPayroll/externalFee` 为 `is_positive`（ruleTexts 旧文案原样）；`otherFee` 无 rules（maxlength 50 由模板控制） | [x] |
| 选项目联动 | `:950-965` | 选中项目后回填 `projectId/projectName/contractor`，并调 `GET /project/finance/getBaseAccount?projectId=` 回填「业主累计计量/业主累计支付/累计实收管理费」三项（后端返回 3 个 BigDecimal，无数据为 0） | [x] |
| 附件（表单内） | `:267-296` `:968-1019` | 编辑态上传（`OaAttachmentUpload` 复用）、预览/下载、本地删除；保存时 `fileIds` 随表单提交；附件经 `GET /project/finance/getAccountAttachs?accountId=` 加载（响应 `List<FileInfo>`：fileId/fileName/filePath） | [x] |
| 附件弹窗（列表） | `:451-474` `:1022-1046` | 「项目资金台账附件」弹窗：勾选批量删除（`POST /project/finance/removeAccountAccount`，body=attachId 裸数组，保留后端原路径名）、预览/下载；确认文案「您确认要删除选中的数据?」 | [x] |
| 保存分支 | `:1088-1133` | `seqId` 有无走 update/save；`regDate` 转毫秒时间戳；`fileIds` 随提交；成功提示后刷新 | [x] |
| 五位数提示 | `:478-491` `:724-774` | 本页 watch 正确指向 `addAccountForm`，6 个金额字段输入满 5 位整数弹「金额单位为万元，您确定输入金额正确吗？」——新仓以 `shouldWarnAmountDigits` 纯函数 + `ElMessageBox.alert` 复刻 | [x] |
| 接口 | `store:81-100` `:873` `:957` `:1036` | `POST /project/finance/pageAccount`、`POST /project/finance/saveAccount`、`POST /project/finance/updateAccount`、`GET /project/finance/removeAccount?seqId=`、`POST /project/finance/removeAccountBatch`、`GET /project/finance/getBaseAccount?projectId=`、`GET /project/finance/getAccountAttachs?accountId=`、`POST /project/finance/removeAccountAccount`、`GET /project/finance/outPutAccount`（Blob） | [x] |
| 查询缓存 | `:550-554` `:809-824` | 旧 `projectUtil` 查询参数/列表数据缓存（页面返回保留）为新仓无对应设施的遗留能力，不迁移，登记第九节 | [x] |
| 权限码 | 全文 grep | 0 处，不引入 `v-permission` | [x] |

---

## 四、发票付款台账（`/project/invoicepay` → `ProjectInvoicePayView.vue`）

对照旧 `src/views/project/InvoicePay.vue:1-1576` + `ProjectInvoicePayController.java:33-171`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 查询栏 | `:417-442` | 项目名称、签约方、登记日期起/至、查询/重置 | [x] |
| 查询参数 | `:583-592` `:919` | `{pageNo:1, pageSize:10, projectName:'', signatory:'', taxShopName:'', projectId:'', startTime:'', endTime:''}`（`taxShopName/projectId` 无 UI 绑定但随请求体发送，后端支持 `taxShopName` 过滤——冗余字段按旧契约保留） | [x] |
| 汇总条 | `:450-459` `:1066-1068` | 「发票台账汇总数据」：发票总额/结算总额/付款总额，取响应 `res.data.invoiceData.{invoiceAccount,finalAccount,payMoney}` | [x] |
| 工具栏 | `:445-449` | 导出（**移除**，见下）、新增、批量删除 | [x] |
| 表格列 | `:923-953` | 勾选/序号/操作/登记日期/项目名称/应税服务（商品）名称/合同编号/合同价/结算方式/签订时间/签约方/发票金额/结算金额/付款金额/税率（%）/付款日期/备注/登记人，共 18 列（旧多列被注释，不迁移） | [x] |
| 应税服务名称链接 | `:487-489` `:1160-1181` | 点击进详情（只读态） | [x] |
| 行操作 | `:508-512` | 修改、删除、附件 | [x] |
| 删除 | `:1456-1486` | 单行与批量均 `POST /project/invoice/delInvoice`（body=id 裸数组；单行时 `param=[id]`）；确认文案区分单条/批量 | [x] |
| 分页 | `:516-533` | `limit=10`、页码跳转、统计 | [x] |
| 表单主字段 | `:775-915` `:17-112` | 台账登记人（只读，当前用户 userName）、登记日期（只读，当天）、项目名称（选项目，required）、应税服务（商品）名称（required）、合同名称（选合同）、签约方/签订时间/合同编号/结算方式/合同暂估价款（选合同回填，只读）、发票金额（只读，汇总）、付款金额（只读，汇总）、税率、不含税金额、结算单金额（只读，汇总）、备注，共 20 字段 | [x] |
| 选合同回填 | `:1091-1100` | 回填 `contractId/contractName/contractNo/contractDate/signatory/contractPrice/contractAppoint` 7 字段 | [x] |
| 发票明细表 | `:660-676` `:119-133` | 列：序号/发票种类/发票号码/本次发票金额/本次不含税金额/税金/开票月份/本次付款金额/本次付款月份/发票内容/单位/数量/付款银行/结算单金额/操作，共 15 列；行操作修改/删除（`isEdit` 显示） | [x] |
| 明细弹窗 | `:317-391` `:685-758` | 发票种类（字典 `invoiceCate`）、发票号码、本次发票金额、本次不含税金额、本次税金、开票月份（`YYYY-MM`）、本次付款金额、付款月份（`YYYY-MM`）、发票内容（字典 `metericalType`）、数量、单位、付款银行、结算单金额；保存时字典反查补 `invoiceTypeName/specificationName`；`makInoiveMon/currPayMon` 格式化为 `yyyy-MM` | [x] |
| 汇总计算 | `:971-1001` | 旧为带副作用的 computed（`dealInvoiceAccount`=Σ本次发票金额、`dealCurrPayMony`=Σ本次付款金额、`dealFinalAccount`=Σ结算单金额、`dealFinalnum`=Σ结算单数量），模板经非标准事件绑定（永不触发）——新仓改显式纯函数 `calcInvoiceTotals/calcStatementNumTotal`，在明细增删改与详情加载后调用，行为等价 | [x] |
| 税率/税额 | `:183-199` `:336-344` | 旧版税率、不含税金额、税金均为**手工录入，无联动公式**（任务卡 §6.3「联动计算」与实测不符，按旧实测实现并登记第九节） | [x] |
| 结算单 | `:226-242` `:393-411` `:1349-1400` | 旧版「结算单情况」入口按钮与表格被注释、用户不可达；`statementList` 仍随详情加载并保存回传——新仓保留数据回传、不迁移增删改 UI，登记第九节待 Owner 裁定 | [x] |
| 附件 | `:287-316` `:1228-1237` `:1260-1284` `:1402-1428` | 表单内上传/预览/下载/本地删除；列表附件弹窗经 `GET /project/invoice/getInvoiceAttachs?invoiceId=` 加载（`List<FileInfo>`），批量删除 `POST /project/invoice/romoveInvoiceAttach`（**保留后端 `romove` 少一个 e 的拼写**，body=attachId 裸数组） | [x] |
| 详情 | `:1150-1157` `:1170-1176` | `GET /project/invoice/getInvoiceById?id=` → `attach/invoiceList/statementList` | [x] |
| 保存 | `:1509-1564` | `formInfo` = 主单全字段 + `invoiceList` + `statementList` + `fileIds`；`registerTime/payDate/contractDate` 转毫秒时间戳；`seqId` 有无走 `modInvoice`/`saveInvoice` | [x] |
| 导出 | `:1119-1122` | 旧「导出」误调 `/project/finance/outPutDeposit`（保证金导出）且后端无发票导出接口——**移除导出按钮**（LI-112③），登记第九节 | [x] |
| 死方法 | `:1022-1046` | `getDetail()`（调 `busi/jobApply/info`、引用不存在的 `this.form`，全文无调用）——不迁移（LI-112③；任务卡所述 `jobApply('/hr/jobapply/save')` 与实测不符，以实测为准，登记第九节） | [x] |
| debugger | `:1062` | `getPageInvoice` 成功回调内残留裸 `debugger`——不迁移（LI-112④） | [x] |
| 打印 | `:578` | `winprint` 为死导入（全文无打印按钮/模板）——不迁移、不新增打印功能，登记第九节 | [x] |
| 接口 | `:1057` `:1151` `:1171` `:1231` `:1274` `:1477` `:1548` `:1557` | `POST /project/invoice/getInvoice`、`GET /project/invoice/getInvoiceById`、`GET /project/invoice/getInvoiceAttachs`、`POST /project/invoice/romoveInvoiceAttach`、`POST /project/invoice/delInvoice`、`POST /project/invoice/modInvoice`、`POST /project/invoice/saveInvoice` | [x] |
| 字典 | `:1014-1019` | `invoiceCate`、`metericalType` 两个 keyCode（`GET /custom/dict/getDictValByKeyCode`） | [x] |
| 权限码 | 全文 grep | 0 处，不引入 `v-permission` | [x] |

---

## 五、设备租赁费结算单（`/project/equipmentRental` → `EquipmentRentalView.vue`）

对照旧 `src/views/project/EquipmentRental.vue:1-1188` + `ProjectEquirementRetalController.java:29-171`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 查询栏 | `:249-278` | 承租方名称、登记日期起/至、查询/重置 | [x] |
| 查询参数 | `:408-416` `:639` | `{pageNo:1, pageSize:10, projectName:'', projectId:'', tenantryName:'', startTime:'', endTime:''}`（起止日原样传字符串） | [x] |
| 路由参数 | `:702` `:709` | `init` 读取 `$route.query.projectId/projectName`（旧页支持带项目进入）——新仓保留 | [x] |
| 工具栏 | `:282-290` | 导出（**移除**，见下）、新增、批量删除 | [x] |
| 表格列 | `:650-668` | 勾选/序号/操作/案号/项目名称/承租方名称/合同名称/合同编号/出租方名称/发票号码/本次结算金额/开累结算金额)/截至本次结算已付金额/截止本次结算欠付金额/截止本次结算发票到位金额/本期结算扣款事由明细/登记人，共 17 列（案号/合同名称/合同编号三列后端不返回，按旧绑定保留） | [x] |
| 项目名链接 | `:313-315` `:924-928` | 跳 `/project/detail?projectId=` | [x] |
| 行操作 | `:316-325` | 修改、删除（`v-show="data.item.isState==0"`，提交后锁定）、附件、详情 | [x] |
| 删除 | `:1046-1085` | 单行与批量均 `POST /project/equirementRetal/delEqument`（body=id 裸数组；单行 `param=[id]`）；确认文案「确定要删除吗？」/「确定要删除选择的合同台账吗？」 | [x] |
| 分页 | `:328-364` | `limit=10`、页码跳转、统计 | [x] |
| 表单字段 | `:539-636` `:23-159` | 台账登记人/登记日期（只读）、项目名称（选项目，required）、承租方名称、合同编号（选合同）、出租方名称、发票号码、设备信息明细表、本期结算金额、开累结算金额、截止本次结算已付金额、截止本次结算欠付金额、截止本次结算发票到位金额、本期结算扣款事由明细（rows=5）、附件，共 16 字段 | [x] |
| 选合同回填 | `:1107-1111` | 回填 `contractNo/contractId` | [x] |
| 设备明细表 | `:473-487` `:92-101` | 列：序号/设备内管号/设备名称/规格型号/合同金额/本次结算时间起/本次结算时间止/租赁方式数量/动力燃油费扣款（元）/其他扣款/本期结算金额(元)/备注/操作，共 13 列 | [x] |
| 明细弹窗 | `:180-242` `:489-538` | 设备内管号、设备名称（字典 `equipment`，保存反查 `cEquipmentName`）、规格型号、合同金额、本次结算时间起/止（`YYYY-MM-DD`）、租赁方式数量、动力燃油费扣款、其他扣款、本期结算金额(元)、备注，共 12 字段 | [x] |
| 金额计算 | `:677-695` | 旧 watch 为空对象，**明细与主单金额全部手工录入、无自动计算**（任务卡 §6.4「金额小计自动汇总」与实测不符，按旧实测实现并登记第九节） | [x] |
| 附件 | `:152-179` `:833-842` `:844-864` `:896-923` | 表单内上传/预览/下载/本地删除；列表附件弹窗 `GET /project/equirementRetal/getEquipmentAttachs?equipmentId=`（`List<FileInfo>`），批量删除 `POST /project/equirementRetal/removeEquirementRetalAttach` | [x] |
| 详情 | `:999-1006` `:1021-1026` | `GET /project/equirementRetal/getEquById?id=` → `attach/mrList`（实测 DTO 字段为 `mrList`，见 `StmProjectEquipmentRentalDto.java:19`） | [x] |
| 保存 | `:1135-1185` | `formInfo` = `mrList` + 主单全字段 + `fileIds` + `registerTime` 时间戳；`seqId` 有无走 `modEquirementRetal`/`addEquirementRetal`；**不沿用旧 L1164-1165 用空实例属性覆盖表单项目值的缺陷**（直接用表单值，登记第九节） | [x] |
| 提交审核 | `:810-831` | `POST /project/equirementRetal/controllerSubmit`（body=裸 Long `seqId`）；确认文案「确定提交数据吗，提交数据后将无法修改数据！」；成功后刷新；**移除旧 `:822` `alert(sqlId)` 调试残留** | [x] |
| formatField 缺陷 | `:1115-1134` | 旧 `formatField` 引用未声明变量 `field`（取值代码被注释），可编辑态一输入即 ReferenceError——新仓按正确意图实现校验，登记第九节 | [x] |
| 导出 | `:965-970` | 旧「导出」误调 `/project/conbook/exportConbook`（合同台账导出）且后端无设备租赁导出接口——**移除导出按钮**，登记第九节 | [x] |
| debugger | 全文 grep | 旧页 0 处 `debugger`（任务卡 §5 所述 `:884,1045` 实测不存在，登记第九节） | [x] |
| 接口 | `:824` `:835` `:858` `:934` `:1000` `:1022` `:1055` `:1076` `:1168` `:1177` | 见上（含 `POST /project/equirementRetal/pageEqument`、`GET /project/equirementRetal/getEquById`） | [x] |
| 字典 | `:712-714` | keyCode `equipment` | [x] |
| 权限码 | 全文 grep | 0 处，不引入 `v-permission` | [x] |

---

## 六、物资采购结算单（`/project/materialPurchase` → `MaterialPurchaseView.vue`）

对照旧 `src/views/project/MaterialPurchase.vue:1-1244` + `ProjcetGoodsPurController.java:32-160`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 查询栏 | `:200-231` | 项目名称、登记日期起/至、查询/重置 | [x] |
| 查询参数 | `:428-435` `:674` | `{pageNo:1, pageSize:10, seqId:'', projectName:'', startTime:'', endTime:''}`（`seqId` 冗余字段按旧保留；起止日原样传字符串） | [x] |
| 工具栏 | `:234-257` | 新增、批量删除（导出/下载模板/导入旧版均为注释，不迁移） | [x] |
| 表格列 | `:685-704` | 勾选/序号/操作/项目名称/甲方/合同编号/乙方/发票号码/扣款/合计/本月供应合计金额/累计供应合计金额/截止本次结算已付金额/截止本次结算欠付金额/截止本次结算发票到位金额/备注/登记人/登记日期，共 18 列 | [x] |
| 序号链接 | `:274-276` | 序号点击进详情（只读态） | [x] |
| 项目名链接 | `:287-289` `:943-947` | 跳 `/project/detail?projectId=..&isScan=1` | [x] |
| 行操作 | `:277-286` | 修改、删除（`v-show="data.item.isState==0"`）、附件、详情 | [x] |
| 单行删除 | `:1103-1122` | `POST /project/goosPur/delGoodsPur`（body=`[id]` 裸数组）；确认文案「确定要删除选择的数据吗？」 | [x] |
| 批量删除 | `:1083-1101` | 旧误调 `POST /project/goods/delGoodsPur`（后端全库无 `project/goods` 映射，必 404）——新仓单行/批量统一 `POST /project/goosPur/delGoodsPur`（**LI-112①**） | [x] |
| 分页 | `:308-344` | `limit=10`、页码跳转、统计 | [x] |
| 表单字段 | `:500-602` `:25-195` | 台账登记人/登记日期（只读）、项目名称（选项目，required）、甲方、合同编号（选合同）、乙方（选合同回填 `signatory`）、发票号码、采购信息明细表、扣款、本月供应合计金额（只读）、累计供应合计金额（只读）、截止本次结算已付金额、截止本次结算欠付金额、截止本次结算发票到位金额、结算依据（备注 rows=5）、附件，共 20 字段 | [x] |
| 明细表 | `:489-499` `:98-109` | 列：序号/物资名称/结算周期/规格型号/计量单位/供货数量/结算单价/结算金额/操作，共 9 列 | [x] |
| 明细弹窗 | `:350-393` `:606-672` | 物品名称（字典 `metericalType`，`required\|max_length(30)`，保存反查 `cGoodsName`）、结算周期（`YYYY-MM`，required）、规格型号（maxLength 100）、计量单位（字典 `unit`，反查 `measuringUnitName`）、供货数量、结算价、结算金额（只读，=供货数量×结算价自动带出） | [x] |
| 金额计算 | `:726-741` | `account = supNum × price`（旧 L740 原样）；`totalNum`=Σ供货数量、`totalSupplyMoney`=Σ结算金额、`monthSupplyMoney`=Σ当月（`setPeriod==当前年月`）结算金额——旧为带副作用 computed，新仓改显式纯函数在明细增删改/详情加载后调用 | [x] |
| 税率字段 | 全文 | 旧页**无任何税率/税额字段**（任务卡 §6.5「含税/不含税单价、税率、税额、价税合计」与实测不符，按旧实测实现并登记第九节） | [x] |
| 附件 | `:167-195` `:757-767` `:398-416` `:824-851` | 表单内上传/预览/下载/本地删除；列表附件弹窗经 `GET /project/goosPur/getGoodsPurAttach?sqlId=` 加载（响应 `[{attInfo,seqId}]`，参数名为 `sqlId`），旧弹窗为纯查看（无删除入口）——新仓保持只读态 | [x] |
| 详情 | `:1022-1035` `:1050-1062` | `GET /project/goosPur/getGoodsPur?id=` → `attach/osList`（实测 DTO 字段为 `osList`，见 `StmProjectGoodsPurDto.java:20`）；加载后重算本月供应合计金额 | [x] |
| 保存 | `:1174-1224` | `formInfo` = `osList` + 主单全字段 + `fileIds` + `registerTime` 时间戳；`seqId` 有无走 `modmodGoosPur`（保留双写拼写）/`addGoosPur`；**不沿用旧 L1203-1204 空实例属性覆盖**（登记第九节） | [x] |
| 提交审核 | `:1226-1241` | 旧 `if(this.onSave())` 因 `onSave` 无返回值恒不提交——新仓按正确意图实现「先保存再确认提交」，`POST /project/goosPur/controllerSubmit`（body=裸 Long），确认文案旧样；登记第九节 | [x] |
| debugger | `:761` `:1012` | `onAddAttach` 成功回调与 `onEdit` 方法体各一处裸 `debugger`——不迁移（LI-112④；任务卡所述 `:925,1099` 实测不存在，登记第九节） | [x] |
| 接口 | `:759` `:954` `:1023` `:1051` `:1113` `:1207` `:1216` `:1232` | `GET /project/goosPur/getGoodsPurAttach`、`POST /project/goosPur/pageGoodsPur`、`GET /project/goosPur/getGoodsPur`、`POST /project/goosPur/delGoodsPur`、`POST /project/goosPur/modmodGoosPur`、`POST /project/goosPur/addGoosPur`、`POST /project/goosPur/controllerSubmit` | [x] |
| 字典 | `:795-801` | keyCode `metericalType`、`unit` | [x] |
| 权限码 | 全文 grep | 0 处，不引入 `v-permission` | [x] |

---

## 七、法务台账（`/project/legal` → `LegalStandingView.vue`）

对照旧 `src/views/project/LegalStanding.vue:1-1227` + `ProjectLegalController.java:43-224`

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 查询栏 | `:320-347` | 项目名称、登记日期起/至、查询/重置（`plaintiff` 在参数中但无 UI 输入框，按旧保留冗余字段） | [x] |
| 查询参数 | `:522-530` `:749` | `{pageNo:1, pageSize:10, seqId:'', plaintiff:'', projectName:'', startTime:'', endTime:''}`（起止日原样传字符串） | [x] |
| 搜索崩溃修复 | `:818-830` | 旧 `buildQueryParams` 读不存在的 `this.paramData.startTime/endTime`（data 实为 `accountParam`），带日期导出即 TypeError——新仓 `buildLegalExportParams(param)` 只读传入查询对象（**LI-112②**），单测回归 | [x] |
| 路由参数 | `:864-875` | `init` 读取 `$route.query.projectId/projectName` 并回填表单与查询参数——新仓保留 | [x] |
| 工具栏 | `:351-374` | 导出、新增、批量删除（下载模板/导入旧版为注释，不迁移；「下载模板」按钮按后端语义以 `legallDownload` 新增挂载，见下） | [x] |
| 表格列 | `:760-781` | 勾选/序号/操作/案号/项目名称/承包人/合同名称/原告/被告/第三人/案由/开庭时间/诉讼请求（或仲裁请求)/受理机构/案件进程/案件结案情况/财产保全情况/执行情况/备注/登记人，共 20 列（结案列旧绑定 `caseIdCloseName`，与表单 `caseIsCloseName` 键名不一致，按旧绑定保留并登记第九节） | [x] |
| 案号链接 | `:388-390` | 案号点击进详情（只读态） | [x] |
| 项目名链接 | `:391-393` `:934-938` | 跳 `/project/detail?projectId=..&isScan=1` | [x] |
| 开庭时间列 | `:394-396` | `dateFormat('yyyy-MM-dd')` 展示 | [x] |
| 行操作 | `:433-441` | 修改、删除、附件 | [x] |
| 删除 | `:1079-1118` | 单行与批量均 `POST /project/legal/delLegal`（body=id 裸数组）；确认文案「确定要删除选择的合同台账吗？」 | [x] |
| 分页 | `:455-478` | `limit=10`、页码跳转、统计 | [x] |
| 表单字段 | `:588-742` `:22-317` | 台账登记人/登记日期（只读）、案号、是否与项目关联（是/否下拉，联动显隐关联区块）、关联项目名称（选项目）、合同名称（选合同）、承包人/承包人电话（选项目回填）、第三人、冻结金额（number）、案件当事人（原告/申请人）、被告、案由、承办法院、承办法官、承办法官电话、开庭时间、诉讼请求（或仲裁请求)、受理机构、案件进程、案件结案情况、财产保全情况、执行情况、备注、附件，共 34 字段（拆分为弹窗外壳 + 两个表单分区组件，确保 ≤400 行） | [x] |
| 选项目回填 | `:1128-1138` | 回填 `projectId/projectName/contractor/contractorPhone`，并清空 `contractName` | [x] |
| 选合同回填 | `:1143-1148` | 回填 `contractName/contractId` | [x] |
| 详情映射 | `:1047-1059` | `isProjectName`（1=是/否）、`caseIsCloseName`（1=已结案/2=未结案/其他=请选择）——新仓纯函数 `legalCaseCloseLabel/isProjectLabel` 复刻 | [x] |
| 附件 | `:287-316` `:898-926` `:957-967` | 表单内上传/预览/下载/本地删除；列表附件弹窗 `GET /project/legal/getLegalAttachs?sqlId=`（响应 `[{attInfo,seqId}]`），旧弹窗纯查看——新仓保持只读态 | [x] |
| 详情 | `:1022-1027` `:1040-1044` | `GET /project/legal/getLegalById?id=` → `attach` | [x] |
| 保存 | `:1173-1223` | `formInfo` = 全字段 + `fileIds`；`courtDate/regDate` 转毫秒时间戳；`seqId` 有无走 `modLegal`/`addLegal` | [x] |
| 导出 | `:987-994` | `GET /project/legal/outPutLegal`（后端仅用 `projectName/legalNo` 过滤）；旧为 `window.open` 拼 token + `obj2String(buildQueryParams())`——新仓修复崩溃后以 `downloadAndSaveBlob` 带 filter 参数 Blob 下载（LI-112②④） | [x] |
| 下载模板 | `:832-838` `:361-364` | `GET /project/legal/legallDownload`（保留双 `l` 拼写；实测为法务台账 Excel 模板下载 `static/templates/legal.xlsx`，任务卡 §6.6「附件打包下载」表述与实测不符）——新仓挂「下载模板」按钮走 Blob 下载，登记第九节 | [x] |
| debugger | `:802` `:820` | `cleanProject` computed 与 `buildQueryParams` 各一处裸 `debugger`——不迁移（LI-112④） | [x] |
| 接口 | `:836` `:945` `:960` `:992` `:1023` `:1041` `:1088` `:1109` `:1208` `:1217` | `GET /project/legal/legallDownload`、`POST /project/legal/getLegal`、`GET /project/legal/getLegalAttachs`、`GET /project/legal/outPutLegal`、`GET /project/legal/getLegalById`、`POST /project/legal/delLegal`、`POST /project/legal/modLegal`、`POST /project/legal/addLegal` | [x] |
| 权限码 | 全文 grep | 0 处，不引入 `v-permission` | [x] |

---

## 八、LI-112 落实核对（`docs/legacy-issues.md` 已裁定，依据 D17）

| 编号 | 裁定内容 | 旧源码证据（实测） | 新仓落实 | 打勾 |
|---|---|---|---|---|
| ① | 物资采购批量删除误调 `/project/goods/delGoodsPur`（404） | `MaterialPurchase.vue:1091-1092`（批量）vs `:1112-1113`（单行正确）；后端 `ProjcetGoodsPurController.java:32,96` 类级 `/project/goosPur`，全库无 `project/goods` 映射 | `ledger.ts` 统一 `delGoodsPurApi` → `POST /project/goosPur/delGoodsPur`（单行/批量同函数，body 均为 id 裸数组）；视图单测断言批量删除走同一函数 | [x] |
| ② | 法务台账 `this.paramData.startTime` 未定义导致搜索/导出崩溃 | `LegalStanding.vue:822,826`（`buildQueryParams` 内读 `this.paramData`，data 实为 `accountParam`） | `useProjectLedgerPure.ts` 的 `buildLegalExportParams(param)` 从传入响应式查询对象读取起止日期；`useProjectLedgerPure.spec.ts` 带日期不抛错回归 | [x] |
| ③ | 清理 `InvoicePay.vue` 死方法、修正导出 | 死方法实测为 `getDetail()`（`:1022-1046`，调 `busi/jobApply/info`、引用不存在 `this.form`、无调用点）；导出 `:1119-1122` 误指 `/project/finance/outPutDeposit` 且后端无发票导出接口 | 死方法不迁移；发票页导出按钮移除（设备租赁页旧导出误指 `/project/conbook/exportConbook`、后端无导出接口，同样移除；物资采购页旧导出本已注释） | [x] |
| ④ | 清理 `debugger` 与导出 token 明文拼接 | `debugger` 实测：`InvoicePay.vue:1062`、`LegalStanding.vue:802,820`、`MaterialPurchase.vue:761,1012`（EquipmentRental 无；任务卡行号与实际不符）；旧导出均 `window.open(apiBaseUrl + path + '?token=' + token)` | 全部 `debugger` 不迁移；Deposit/Account/Legal 导出与法务模板下载统一走 `downloadAndSaveBlob`（`src/core/http/transfer.ts`，经请求头注入 token），URL 不拼明文 token；附件预览/下载复用 `@/api/file` 工具 | [x] |
| 附 | 6 个台账页拆分为 ≤400 行组件 | 旧 589~1576 行 | 视图 + 弹窗 + composable 拆分，ESLint `max-lines`（400，跳空行注释）机器门禁保证 | [x] |

---

## 九、任务卡与实测差异、候选旧问题上报（只登记，不修改 `docs/legacy-issues.md`）

**A. 任务卡陈述与实测不符（按实测实现，报 Owner/主控知悉）**

| # | 任务卡陈述 | 实测 | 处置 |
|---|---|---|---|
| A1 | §5 `debugger` 位于 `EquipmentRental.vue:884,1045` 与 `MaterialPurchase.vue:925,1099` | EquipmentRental 全文 0 处；实际位于 `InvoicePay.vue:1062`、`LegalStanding.vue:802,820`、`MaterialPurchase.vue:761,1012` | 按意图清理全部残留；本表登记实测行号 |
| A2 | §5 `InvoicePay.vue:1026` 死方法 `jobApply('/hr/jobapply/save')` | 实为 `getDetail()`（`:1022-1046`）调 `GET busi/jobApply/info`，且引用组件内不存在的 `this.form` | 按意图不迁移 |
| A3 | §6.5 删除附件 `POST /project/goosPur/removeGoodsPurAttach`；§6.6 `POST /project/legal/removeLegalAttach` | 后端两 Controller 均无该映射（`ProjcetGoodsPurController.java` 仅 `getGoodsPurAttach`；`ProjectLegalController.java` 仅 `getLegalAttachs`），旧前端亦无调用 | API 层定义并注释说明，不挂任何按钮；候选后端缺陷上报 |
| A4 | §6.5 物资明细「含税/不含税单价、税率、税额、价税合计自动汇总」 | 旧页无任何税率字段，仅 `supNum×price=account` 与三类合计 | 按旧实测实现 |
| A5 | §6.3 发票「税率/税额/价税合计联动计算」 | 税率/不含税金额/税金均手工录入，无联动公式；仅有 Σ 汇总 | 按旧实测实现显式汇总纯函数 |
| A6 | §6.4 设备「金额小计自动汇总」 | 旧 watch 为空，金额全部手工录入 | 按旧实测实现 |
| A7 | §6.6 `legallDownload`「附件打包下载」 | 实测为法务台账 Excel 模板下载（`ProjectLegalController.java:181-202`，`static/templates/legal.xlsx`） | 挂「下载模板」按钮走 Blob |
| A8 | §2 合同弹窗 `show/ContractList.vue` | 实际为 `show/ProjectContractList.vue` | 按实测 |
| A9 | §6.1~§6.6 各页「导出」 | 后端仅 `outPutDeposit/outPutAccount/outPutLegal` 三个导出端点 | 发票/设备租赁页移除错误导出按钮；物资采购页旧导出本已注释 |
| A10 | 旧路由名 `projectEuipmentRental` | 拼写错误（`Euipment`） | 新路由名 `ProjectEquipmentRental` |

**B. 旧代码疑似问题（候选条目，供 Owner 裁定）**

| # | 问题 | 证据 |
|---|---|---|
| B1 | 保证金页「万元五位数提示」watch 全部指向不存在的 `addAccountForm`，弹窗永不触发 | `Deposit.vue:319-369` |
| B2 | 设备租赁/物资采购 `formatField` 引用未声明变量，可编辑态一输入即 ReferenceError | `EquipmentRental.vue:1115-1134`、`MaterialPurchase.vue:1152-1171` |
| B3 | 设备租赁/物资采购编辑保存用空实例属性覆盖表单已组装的项目关联值 | `EquipmentRental.vue:1164-1165`、`MaterialPurchase.vue:1203-1204` |
| B4 | 物资采购「提交」因 `if(this.onSave())` 恒为 undefined 而永不执行提交 | `MaterialPurchase.vue:1226-1240` |
| B5 | 发票页 computed 带副作用写 data，且经非标准事件绑定（永不触发），汇总依赖渲染副作用 | `InvoicePay.vue:971-1001`、`:172,179,206` |
| B6 | 发票页「结算单情况」入口按钮与表格被注释，功能不可达；`statementList` 仍参与保存回传 | `InvoicePay.vue:226-242,393-411` |
| B7 | 发票页 `onEditOk` 字典反查条件写错变量（`unitItem` 应为 `unitItem1`），反查失败即抛错 | `InvoicePay.vue:1314-1322` |
| B8 | 法务表格列 `caseIdCloseName` 与表单/详情映射 `caseIsCloseName` 键名不一致 | `LegalStanding.vue:776` vs `:687-690,1049-1059` |
| B9 | 资金台账页导出不带任何查询条件，后端按 entId 全量导出，与页面筛选不一致 | `Account.vue:849-854` + `StmProjectDepositServiceImpl` 同类实现 |
| B10 | 雪花 `seqId` 19 位超 JS 安全整数，旧前端以 Number 传递存在精度损失风险 | `SequenceUtil.java`（SnowflakeIdWorker） |
| B11 | 资金台账 `projectUtil` 查询参数/列表数据缓存为旧前端私有设施，新仓无对应能力，未迁移 | `Account.vue:550-554,809-824` |
| B12 | 发票页 `winprint` 死导入（无打印按钮）；任务卡「浏览器打印（winprint 兼容）」无对应实现 | `InvoicePay.vue:578` |
| B13 | 后端分页接口 `pageSize` 默认值为 1（非 10）；5 个台账分页 `data` 直接为 PageInfo，而两个弹窗接口 `data` 包一层 `pageInfo`；附件接口响应结构不统一（`FileInfo[]` vs `[{attInfo,seqId}]`）；`/project/goosPur/delContract` 与 `delGoodsPur`、`/project/equirementRetal/delEqument` 与 `delEquirementRetal` 为重复入口 | 各 Controller 实测 |
| B14 | 保证金页标题残留调试文案「项目保证金登记111」；发票/设备/物资明细行弹窗的「单位」输入框 `name` 属性错绑 `num`（旧 `InvoicePay.vue:377` 等，仅影响 `formatField` 取值，新仓已无该机制） | `Deposit.vue:14`、`InvoicePay.vue:377` |
| B15 | 资金台账查询参数与列表数据经 `projectUtil` 缓存于浏览器存储，页面返回时恢复——新仓无对应设施，未迁移（见 B11） | `Account.vue:550-554,809-824` |

---

## 十、验证命令与结果（worktree 内实跑）

| 命令 | 结果 | 打勾 |
|---|---|---|
| `pnpm typecheck` | 通过（0 error，`vue-tsc --noEmit`） | [x] |
| `pnpm lint` | 通过（0 error；3 条 warning 均为 `src/modules/info/views/InfoDetailView.vue` 既有 `v-html` 提示，非本卡文件；无 `eslint-disable`） | [x] |
| `pnpm format:check` | 通过（All matched files use Prettier code style!） | [x] |
| `pnpm check:colors` | 通过（0 硬编码颜色） | [x] |
| `pnpm test:unit` | 通过（78 个测试文件 / 1718 个用例全绿，含本卡新增 `useProjectLedgerPure.spec.ts` 29 例与 `projectLedgerViews.spec.ts` 36 例） | [x] |
| `pnpm build` | 通过（`vue-tsc -b && vite build` 构建成功） | [x] |
| `pnpm verify` | **退出码 0**（上述六项串联一次通过） | [x] |

> 未连真实后端（D19）：请求/响应真实形态、导出文件内容、在线预览与免登下载页、弹窗在真实 Element Plus 运行时的交互细节未覆盖，已在审查汇报「未验证说明」列明。
