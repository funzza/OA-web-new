# 租客信息管理与园区经营台账迁移核对表（T-0031）

> **任务卡**：`docs/tasks/T-0031.md`
> **任务分支**：`feat/T-0031-management`
> **Worktree**：`D:\hf-project\oa-worktrees\oa-web-T-0031`
> **参照旧前端基准 commit**：`87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（只读路径 `D:\hf-project\oa\frontend`，`master` HEAD 实测一致）
> **新仓基线 commit**：`6584516bcbc6223d808d907730c105a802b0e8d4`（`main`）
> **路由范围**：`/management` + `/management/index` + `/managementinfo` + `/managementinfo/index`，共 **4 条**
> **打勾口径**（`D22`）：以「对照旧源码」为打勾标准；差异来自任务卡授权或 Owner 裁定（`LI-024`/`LI-110`/`D17`）的条目可打勾并在备注写明依据；测试覆盖由任务卡单测清单另行约束。
> **本卡须落实的已裁定旧问题**：`LI-024`（17 处未注册 `<vue-datepicker-local>` 换 `el-date-picker`）、`LI-110`（26 处硬编码地址环境变量化、`slot="type"` 状态列失效、搜索参数引用污染与缺失的搜索/重置/分页方法）。
> **审查留痕**：首版（HEAD `c10b556306743877b3548a432928ef646f439606`）经独立审查**退回**——6 类台账保存载荷误按扁平对象实现，与旧代码实际发送的嵌套 `{ 字段: { value, state: true } }` 线格式不符且未登记；本版按 `AGENTS.md` §6「接口契约零改动」恢复旧线格式（第四节有实证），并更正第三/四节表述、补登第八节 #19 与第九节 #14。

---

## 一、路由与页面清单

| # | 路由路径 | 路由名 | 页面标题 | 旧前端文件（实测路径:行） | 新前端目标组件 | 打勾 |
|---|---|---|---|---|---|---|
| 1 | `/management` | `management` | 租客信息管理 | `src/router/management/index.js:3-13`（根仅 router-view 容器，`redirect: '/management/index'`） | `routes.ts` 重定向至 `/management/index` | [x] |
| 2 | `/management/index` | `managementindex` | 租客信息管理 | `src/views/management/Index.vue`（2268 行） | `src/modules/management/views/ManagementDetailView.vue` | [x] |
| 3 | `/managementinfo` | `managementinfo` | 租客信息管理 | `src/router/managementinfo/index.js:3-13`（`redirect: '/managementinfo/index'`） | `routes.ts` 重定向至 `/managementinfo/index` | [x] |
| 4 | `/managementinfo/index` | `managementinfos` | 租客信息管理 | `src/views/managementinfo/index.vue`（457 行） | `src/modules/management/views/ManagementInfoListView.vue`（`meta.skipMenuAuth`，见第六节 D6） | [x] |

**挂载方式**：4 条路由统一由 `src/modules/management/routes.ts` 导出 `managementRoutes: RouteRecordRaw[]`，在 `src/app/router.ts` 的 `AppShell` 子路由下展开（仅 +1 import、+1 spread，与 T-0025~T-0029 同构）。旧前端父子 router-view 结构在新仓扁平化为绝对路径子路由（`/management`、`/managementinfo` 保留为 redirect 记录，不 404）。

---

## 二、租客项目列表页（`/managementinfo/index` → `ManagementInfoListView.vue`）

### 2.1 旧源码实测（`src/views/managementinfo/index.vue`，457 行）

| 项 | 旧源码位置 | 旧行为实测 | 新仓落实 | 打勾 |
|---|---|---|---|---|
| 搜索区 | `:180-201` | `param.datumName`（公司名称）、`param.dateFrom`/`param.datTo`（合同日期起止，`vue-datepicker-local`）；按钮 `onSearch`/`onReset`/`onAdds` **均未定义**（点击即运行时报错） | 按任务卡 §6.1 以 `projectName` 为筛选项，查询/重置完整实现（`LI-110④`） | [x] |
| 列表数据 | `:412-425` | `getDetail` 往 `management_select.php` POST **字符串 `'1'`**，读 `res.data`/`res.total`/`res.pages`；搜索字段从未随请求发送 | `POST /management_select.php`，体 `{ projectName, pageNo, pageSize }`；响应兼容 `data.data` 或数组直返（纯函数归一化） | [x] |
| 表格列 | `:333-345` `:209-252` | 序号/单位名称/联系人/电话号码/合同签订日期（`PowerConsumption`）/合同到期日期（`PowerConsumptionCost`）/合同租金（`Month`）/当月水费（`MonthBalance`）/当月电费（`MonthBalance1`）/是否退租（`RentingTermination`）/操作；且 9 个列插槽全部误写 `slot="type"`（`LI-110③`） | 按任务卡 §6.1：序号/`projectNo`/`projectName`/`types`/`remarks`/操作，标准 `el-table-column`（`LI-110③`） | [x] |
| 行跳转 | `:426-431` | 点单位名称 → `/management/index?projectId=<serialNumber>&isScan=<type==1?1:0>`（`type` 为 data `0`，实际恒 `isScan=0`） | 点 `projectName` → `isScan=true`（只读查看）；「编辑」→ `isScan=false` | [x] |
| 删除 | `:432-444` | 确认后 POST `management_delete.php`，体为裸 `serialNumber` | 确认后 POST `management_delete.php`，体 `{ projectId }`（任务卡 §6.1） | [x] |
| 新增表单 | `:9-171` `:391-411` | `isShowForm` 切换；20 个租户字段（`UnitName`/`Contacts`/…/`code` 备注）；`onOk` POST `management_up.php` 整个 `this.params`，成功后 `setTimeout 1500ms` 刷新 | 按任务卡 §6.1：项目弹窗 `projectNo`/`projectName`/`types`/`remarks`，POST `management_up.php`（新增 `projectId` 空、修改带 `projectId`），成功后即时刷新（去掉 1500ms 延时） | [x] |
| 分页 | `:255-272` | `b-pagination @change="changeCurrPage"`、页码跳转 `goToCurrPage`/`isGoOk` **均未定义** | 查询重置 `pageNo=1`、分页切换与页码跳转完整实现（`LI-110④`） | [x] |
| 引用污染 | `:331-332` `:362-380` | `param` 与 `params` 指向同一 `selectData` 对象（写入互相污染）；watch 绑定的 `param.startTime`/`param.endTime` 在模板中不存在（实际绑 `dateFrom`/`datTo`），起止交叉校验失效 | 查询参数经浅拷贝构造，绝不污染表单状态（`LI-110④`） | [x] |
| 日期控件 | `:58,63,189,194` | 4 处 `<vue-datepicker-local>` 未注册（`LI-024`） | 统一 `<el-date-picker type="date" value-format="YYYY-MM-DD">` | [x] |

### 2.2 新仓页面结构（任务卡 §6.1）

| 项 | 落实内容 | 打勾 |
|---|---|---|
| 查询栏 | `OaSearchBar`：`projectName` 输入 + 查询/重置；查询重置 `pageNo=1` | [x] |
| 表格 | `OaTable`：序号、项目编号 `projectNo`、项目名称 `projectName`（链接，跳 `/management/index?projectId=&isScan=true`）、项目状态 `types`（`0→在建中`/`1→已完结`，`el-table-column prop="types"` + 纯函数格式化）、备注 `remarks`、操作（编辑→`isScan=false` / 修改 / 删除） | [x] |
| 分页 | 页码切换与页码跳转（越界禁用），`pageSize` 10 | [x] |
| 项目弹窗 | `OaDialog`：`projectNo`/`projectName`/`types`(0/1)/`remarks`；新增与修改共用 | [x] |
| 删除 | `ElMessageBox.confirm`「您确认删除该条信息吗？」后调删除接口并刷新 | [x] |
| 空值展示 | 空单元格展示 `/`（对齐旧 `v-if="!x">/"` 习惯） | [x] |

---

## 三、租客信息与 8 类经营台账详情页（`/management/index` → `ManagementDetailView.vue`）

### 3.1 外壳（旧 `Index.vue:1-16` 页签、`:27-33` 返回/保存、`:1607-1618` handleType/init）

| 项 | 旧源码位置 | 核对内容 | 新仓落实 | 打勾 |
|---|---|---|---|---|
| 信息类型页签 | `:5-16` | 8 个页签：租户信息登记(0)、电费登记(1)、水费登记(7)、车位登记(2)、租金登记(3)、停车费统计(4)、停车卡费用(5)、退租信息登记(6) | `MANAGEMENT_TYPE_TABS` 导航配置驱动，顺序原样保留 | [x] |
| 返回按钮 | `:27-29` `:2000-2005` | 跳 `/managementinfo/index` | 只读/编辑态均展示 | [x] |
| 只读模式 | 任务卡 §6.2 | 路由 `isScan==='true'` 时隐藏新增/保存/修改/删除/导入 | `isScan` 只读判定贯穿全页面与 7 个子组件 | [x] |
| 租户信息加载 | `:1619-1633` | `created→init()`：POST 裸 `projectId` 至 `management_select1.php`，`this.param = res.data[0]` | 挂载时加载租户信息（含合同历史记录行），按页签懒加载对应台账列表 | [x] |
| 全量预载 | `:1610-1618` | 旧 `init` 一次性并发拉取 7 个台账列表 | 新仓按当前页签懒加载（差异已登记，见第八节） | [x] |

### 3.2 租户信息登记（`type=0` → `TenantInfoSection.vue`）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 表单字段 | `:39-188` `:1126-1147` | `UnitName`(只读 :43)、`Contacts`、`ContactsPhone`、`RentDeposit`、`ContractSigningTime`、`ContractExpirationDate`、`CurrentLeasedArea`、`ChangesInRentalArea`、`ContractUnitPrice`、`ContractRent`、`CurrentRentPayable`、`IfWaterAndElectricityFees`、`RentPaymentMethod`、`RentIncreaseAgreement`、`ChangesInRent`、`invoice`、`receipt`、`RentingTermination`、`VehicleFeeAgreement`、`Notes` | [x] |
| 合计区 | `:176-187` | 「租金合计/水电合计/停车费合计/停车劵合计」四个静态标签（旧无取值逻辑） | 保留标签区；取值留空待业务确认（差异登记） | [x] |
| 保存 | `:1634-1644` | POST `management_update.php`，体为整个 `this.param`（整行回传） | 整行回传语义保留（响应行原样带回） | [x] |
| 合同历史记录 | `:191-278` | 旧 `type==10` 表格：`fieldsList` **从未被任何方法填充**，编辑 `upfields`/删除 `onfieldsDelete` **未定义**（死代码）；列含 `ContractSigningDate`/`TenantArea`/`TenantDeposit`/`LegalRepresentative`/`BusinessScope`/`DateOfEstablishment`/`RegistrationAuthority`/`UnifiedSocialCreditCode`/`CompanyRegisteredAddress` | 按任务卡 §3 以同一 `management_select1.php` 响应行渲染只读历史表（不提供编辑/删除，旧方法本就不存在） | [x] |
| 批量导入 | 任务卡 §6.2.1 | 旧代码**无**导入调用（全仓无 `management_import.php`） | 按任务卡实现文件上传 `POST /management_import.php`（FormData，字段名 `file`），仅编辑态展示；端点无旧代码先例，已登记待裁定 | [x] |

### 3.3 电费登记（`type=1`）与水费登记（`type=7`）（`UtilityFeeSection.vue`）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 电费列 | `:1456-1472` `:284-332` | 序号/单位名称/联系人/户号（前缀+360）/1月电表度数/6月电表度数/电表第一次抄表时间/电表第二次抄表时间/电实用量（度）/电费价格/备注/总余额/总结余/唯一编码/操作 | [x] |
| 电费表单 | `:753-808` `:1177-1235` | `serialNumber`/`UnitName`/`contacts`/`ContactsPhone`/`PowerStart`/`PowerEnd`/`PowerStarttime`/`PowerEndtime`/`electricityConsumption`/`PowerConsumptionCost`/`electricityNotes`/`Balance`/`MonthBalance`/`code` | [x] |
| 电费接口 | `:2166-2181` `:1917-1959` `:1982-1992` | 列表 `management_consumption_select.php`；`serialNumber!==''` → `management_consumption_update.php`，否则 `management_consumption_insert.php`（保存前 `code=projectId`，载荷为旧嵌套 `{ 字段: { value, state: true } }` 线格式，直接 POST 整个 `this.form1`）；删除 `management_consumption_delete.php`（裸 `serialNumber`） | [x] |
| 水费列 | `:1473-1485` `:362-409` | 序号/单位名称/联系人/水表第一次抄表时间/水表第二次抄表时间/水实用量（吨）/总余额/总结余/备注（`PowerConsumption`）/唯一编码/操作 | [x] |
| 水费表单 | `:810-850` `:1238-1279` | `serialNumber`/`UnitName`/`contacts`/`waterStart`/`waterEnd`/`waterConsumption`/`Balance`/`MonthBalance`/`PowerConsumption`(备注)/`code` | [x] |
| 水费接口 | `:2183-2195` `:1797-1834` `:1969-1979` | 列表 `management_water_select.php`；`serialNumber!==''` → `management_water_update.php`，否则 `management_water_insert.php`（保存前 `code=projectId`，载荷为旧嵌套 `{ 字段: { value, state: true } }` 线格式，直接 POST 整个 `this.form5`）；删除 `management_water_delete.php` | [x] |
| 行点击回填 | `:2053-2068` `:2113-2126` | `rowClicked1`/`rowClicked5` 把行值写进 `form1`/`form5` 的 `.value` | 编辑即回填并打开弹窗（旧「编辑」按钮本身不回填，依赖先行点击行——行为差异登记） | [x] |
| 自动计算 | 任务卡 §6.2.2 | **旧代码无任何计算 watch**（全文件仅 `showModal` 一个 watcher） | 电费：`electricityConsumption=PowerEnd-PowerStart`、`Balance=用量×PowerConsumptionCost`、`MonthBalance=Balance`；水费无表底数字段保持手工输入。公式为本卡定义（差异登记） | [x] |

### 3.4 车位登记（`type=2` → `CarportSection.vue`）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 列 | `:1486-1494` `:439-465` | 序号/单位名称/车牌号(`CarNumber`)/电话(`ContactsPhone`)/备注(`notes`)/唯一编码/操作 | [x] |
| 表单 | `:729-750` `:1149-1174` | `serialNumber`/`UnitName`(单位名字)/`CarNumber`(车牌号)/`ContactsPhone`(电话)/`notes`(备注)/`code` | [x] |
| 接口 | `:2148-2165` `:1665-1709` `:2241-2251` | 列表 `management_car_select.php`；`serialNumber!==''` → `management_car_update.php`，否则 `management_car_insert.php`（保存前 `code=projectId`，载荷为旧嵌套 `{ 字段: { value, state: true } }` 线格式，直接 POST 整个 `this.form`）；删除 `management_car_delete.php` | [x] |
| 任务卡字段差集 | 任务卡 §6.2.3 | 任务卡另列「月租标准/租赁起止日期/应收金额/实收金额/缴费日期」——旧代码无对应字段，**不臆造键名**，登记待主控裁定 | [x] |

### 3.5 租金登记（`type=3` → `RentRegisterSection.vue`）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 列 | `:1531-1543` `:494-539` | 序号/开始时间(`year`)/结束时间(`year1`)/租金(`ContractRent`)/已收金额(`RentDeposit`)/未收金额(`NoRentDeposit`)/发票(`invoice`)/收据(`receipt`)/收据发票签收状态(`state`)/唯一编码/操作 | [x] |
| 表单 | `:953-994` `:1381-1422` | `serialNumber`/`year`/`year1`/`ContractRent`/`RentDeposit`/`NoRentDeposit`/`invoice`/`receipt`/`state`/`code` | [x] |
| 接口 | `:2227-2240` `:1756-1796` `:1836-1846` | 列表 `management_zjdj_select.php`；`serialNumber!==''` → `management_zjdj_update.php`，否则 `management_zjdj_insert.php`（保存前 `code=projectId`，载荷为旧嵌套 `{ 字段: { value, state: true } }` 线格式，直接 POST 整个 `this.form4`）；删除 `management_zjdj_delete.php` | [x] |
| 差额校验 | 任务卡 §3 | `NoRentDeposit = max(ContractRent - RentDeposit, 0)` 自动计算（旧代码无逻辑，公式为本卡定义） | [x] |
| 任务卡字段差集 | 任务卡 §6.2.4 | 任务卡另列「应收物业费/违约金/合计应收/缴费日期/开票情况」——旧代码无对应字段，登记待裁定 | [x] |

### 3.6 停车费统计（`type=4` → `ParkingFeeStatSection.vue`）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 列 | `:1513-1530` `:566-632` | 序号/单位名称/车辆录入时间(`VehicleEntryTime`)/车主联系电话(`ContactsPhone`)/机动车月租费(`MonthlyRentalFeeForMotorVehicles`)/停放时间暂定(`ParkingTimeNow`)/非机动车月租费(`MonthlyRentalFeeForNonMotorVehicles`)/停放时间(`ParkingTime`)/总月数(`TotalMonths`)/应缴金额(`AmountPayable`)/应缴合计(`TotalPayable`)/缴费日期(`PaymentDate`)/已缴金额(`PaidAmount`)/备注(`notes`)/唯一编码/操作 | [x] |
| 表单 | `:851-913` `:1281-1342` | 同上 14 字段 + `serialNumber`/`code` | [x] |
| 接口 | `:2212-2226` `:1847-1892` `:1893-1904` | 列表 `management_parkingfees_select.php`；`serialNumber!==''` → `management_parkingfees_update.php`，否则 `management_parkingfees_insert.php`（保存前 `code=projectId`，载荷为旧嵌套 `{ 字段: { value, state: true } }` 线格式，直接 POST 整个 `this.form2`）；删除 `management_parkingfees_delete.php` | [x] |
| 月数与合计 | 任务卡 §3 | `TotalMonths`=月起止月数；`AmountPayable=(机动车+非机动车月租费)×总月数`；`TotalPayable=AmountPayable`（旧代码无逻辑，公式为本卡定义） | [x] |
| 任务卡字段差集 | 任务卡 §6.2.5 | 任务卡另列「临停收入/月卡收入/线上现金明细/登记人」——旧代码无对应字段，登记待裁定 | [x] |

### 3.7 停车卡费用（`type=5` → `ParkingCardSection.vue`）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 列 | `:1545-1555` `:662-700` | 序号/日期(`Date`)/付款单位(`Payer`)/停车卡数量(`NumberOfParkingCards`)/单价(`UnitPrice`)/金额(`AmountOfMoney`)/是否移交财务(`WhetherToTransferToFinance`)/唯一编码/操作 | [x] |
| 表单 | `:915-950` `:1344-1377` | `serialNumber`/`Date`/`Payer`/`NumberOfParkingCards`/`UnitPrice`/`AmountOfMoney`/`WhetherToTransferToFinance`/`code` | [x] |
| 接口 | `:2197-2211` `:1710-1755` `:1905-1916` | 列表 `management_parking_select.php`；`serialNumber!==''` → `management_parking_update.php`，否则 `management_parking_insert.php`（保存前 `code=projectId`，载荷为旧嵌套 `{ 字段: { value, state: true } }` 线格式，直接 POST 整个 `this.form3`）；删除 `management_parking_delete.php` | [x] |
| 任务卡字段差集 | 任务卡 §6.2.6 | 任务卡另列「办卡人/车牌号/卡类型/工本费/充值金额/有效起止日期」——旧代码无对应字段，登记待裁定 | [x] |

### 3.8 退租信息登记（`type=6` 查看 / `type=10` 编辑 → `LeaseSurrenderSection.vue`）

| 项 | 旧源码位置 | 核对内容 | 打勾 |
|---|---|---|---|
| 入口 | `:13` | 「退租信息登记」按钮 `handleType(6)` 存在，但 **`type==6` 无任何模板分支**（点击后空白） | 按任务卡实现查看/编辑两态 | [x] |
| 字段 | 任务卡 §6.2.7 | 退租日期、退租原因、押金应退、水电物业结清扣款、违约扣款、实际应退金额、退款账户、办理状态；复用 `management_select1.php` 查询与 `management_update.php` 保存（整行回传） | [x] |
| 汇总 | 任务卡 §3 | `实际应退金额 = 押金应退 - 水电物业结清扣款 - 违约扣款`（公式为本卡定义，旧代码无此字段） | [x] |
| 键名说明 | — | 旧代码无退租字段，英文键名（`SurrenderDate`/`SurrenderReason`/`DepositRefundable`/`UtilitySettlementDeduction`/`BreachDeduction`/`ActualRefundAmount`/`RefundAccount`/`SurrenderStatus`）为任务卡定义，随整行回传，登记待主控与遗留服务核对 | [x] |

---

## 四、接口契约清单（29 个旧端点 + 1 个任务卡新增，全部 POST，基地址环境变量化）

| # | 端点 | 旧调用点（文件:行） | 请求体 | 响应读取 | 打勾 |
|---|---|---|---|---|---|
| 1 | `management_select.php` | `managementinfo/index.vue:415` | 任务卡：`{projectName,pageNo,pageSize}`（旧：字符串 `'1'`） | `data`/`total`/`pages`，兼容数组直返 | [x] |
| 2 | `management_up.php` | `managementinfo/index.vue:400` | 任务卡：`{projectNo,projectName,types,remarks,projectId?}`（旧：整个 `this.params` 20 字段） | — | [x] |
| 3 | `management_delete.php` | `managementinfo/index.vue:435` | 任务卡：`{projectId}`（旧：裸 `serialNumber`） | — | [x] |
| 4 | `management_select1.php` | `Index.vue:1622` | 裸 `projectId` | `res.data[0]` 回填租户行；数组行作合同历史 | [x] |
| 5 | `management_update.php` | `Index.vue:1636` | 整个租户行（含退租字段） | — | [x] |
| 6 | `management_import.php` | **旧代码无先例**（任务卡 §6.2.1） | FormData（字段 `file`） | — | [x] |
| 7-10 | `management_consumption_select/insert/update/delete.php` | `Index.vue:2171/1948/1933/1986` | select：裸 `projectId`；insert/update：旧嵌套 `{ 字段: { value, state: true }, code: { value: projectId, state: true } }` 线格式（直接 POST 整个 `this.form1`，`:1917-1959`；`serialNumber` 判定端点）；delete：裸 `serialNumber` | `res.data`/`total`/`pages` | [x] |
| 11-14 | `management_water_select/insert/update/delete.php` | `Index.vue:2186/1822/1812/1973` | select：裸 `projectId`；insert/update：旧嵌套 `{ 字段: { value, state: true }, code: { value: projectId, state: true } }` 线格式（直接 POST 整个 `this.form5`，`:1797-1834`；`serialNumber` 判定端点）；delete：裸 `serialNumber` | 同 #7-10 | [x] |
| 15-18 | `management_car_select/insert/update/delete.php` | `Index.vue:2154/1697/1682/2245` | select：裸 `projectId`；insert/update：旧嵌套 `{ 字段: { value, state: true }, code: { value: projectId, state: true } }` 线格式（直接 POST 整个 `this.form`，`:1665-1709`；`serialNumber` 判定端点）；delete：裸 `serialNumber` | 同 #7-10 | [x] |
| 19-22 | `management_zjdj_select/insert/update/delete.php` | `Index.vue:2230/1782/1771/1839` | select：裸 `projectId`；insert/update：旧嵌套 `{ 字段: { value, state: true }, code: { value: projectId, state: true } }` 线格式（直接 POST 整个 `this.form4`，`:1756-1796`；`serialNumber` 判定端点）；delete：裸 `serialNumber` | 同 #7-10 | [x] |
| 23-26 | `management_parkingfees_select/insert/update/delete.php` | `Index.vue:2215/1878/1863/1896` | select：裸 `projectId`；insert/update：旧嵌套 `{ 字段: { value, state: true }, code: { value: projectId, state: true } }` 线格式（直接 POST 整个 `this.form2`，`:1847-1892`；`serialNumber` 判定端点）；delete：裸 `serialNumber` | 同 #7-10 | [x] |
| 27-29 | `management_parking_select/insert/update/delete.php` | `Index.vue:2201/1741/1726/1908` | select：裸 `projectId`；insert/update：旧嵌套 `{ 字段: { value, state: true }, code: { value: projectId, state: true } }` 线格式（直接 POST 整个 `this.form3`，`:1710-1755`；`serialNumber` 判定端点）；delete：裸 `serialNumber` | 同 #7-10 | [x] |

**台账保存载荷线格式实证（三重证据，`AGENTS.md` §6 接口契约零改动）**：① 表单定义为嵌套结构 `formData1 = { serialNumber: { value: '', state: true }, ... }`（`Index.vue:1149-1443`，电费 `:1177-1235`、水费 `:1238-1279`、车位 `:1149-1174`、租金 `:1381-1422`、停车费统计 `:1281-1342`、停车卡 `:1344-1377`，68 处 `state` 全为 `true`）；② 模板绑定 `v-model="form.UnitName.value"`（如 `:735-747`）；③ 6 个保存函数全部 `httpCall.post(url, this.form / this.form1~form5)` 直接发送嵌套对象（`:1665-1709,1710-1755,1756-1796,1797-1834,1847-1892,1917-1959`），函数内构建的扁平 `dataInfo` 仅 `console.log` 后从未发送（死代码）；`httpCall.post`（`common/js/http/httpAdapter.js:31-39`）经 axios `transformRequest` 仅 `JSON.stringify(data)`（`common/js/http/config.js:7-12`），无任何摊平处理。**即旧系统实际线格式为 `{"字段":{"value":..,"state":true},...,"code":{"value":"<projectId>","state":true}}`，新仓 `buildLedgerPayload` 原样构造该嵌套载荷。**

**基地址规则（`LI-110①`）**：`src/api/management/index.ts` 内 `resolveManagementUrl(endpoint)`，基地址取 `(import.meta.env.VITE_MANAGEMENT_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? ''`；未配置时回落 `/management_*.php`（经 Vite `/oa` 同源代理），配置绝对地址时直连；**代码零硬编码 IP/域名**。因 `.env*`、`src/env.d.ts` 不在本卡允许修改路径，变量登记于本表与审查汇报，建议主控后续补入 `.env.example`。

---

## 五、`LI-024` / `LI-110` 落实对照

| 裁定条目 | 旧代码实证 | 新仓落实 | 打勾 |
|---|---|---|---|
| `LI-110①` 26 处硬编码地址 + 视图直连 | `Index.vue` 26 处 + `managementinfo/index.vue` 3 处 `https://192.168.3.247:443/management_*.php`（控制仓库清单记 29 个端点） | 全部收敛 `src/api/management/index.ts`，经 `@/core/http` 的 `http` 实例 + 环境变量基地址 | [x] |
| `LI-024`/`LI-110②` 17 处未注册日期控件 | `Index.vue:70,75,779,782,824,827,861,874,882,899,921,959,962`（13 处）+ `managementinfo/index.vue:58,63,189,194`（4 处） | 全部替换 `<el-date-picker type="date" value-format="YYYY-MM-DD">` | [x] |
| `LI-110③` `slot="type"` 状态列失效 | `Index.vue` 多表格列插槽误写 `slot="type"`（`:195-247` 等）；`managementinfo/index.vue:211-248` 9 个 `slot="type"` | 列表页状态列用标准 `<el-table-column prop="types">` + 纯函数 `0→在建中`/`1→已完结`；详情页各台账列全部改用正确 `prop` | [x] |
| `LI-110④` 引用赋值污染 + 搜索/重置/分页方法缺失 | `managementinfo/index.vue:331-332` `param`/`params` 同对象；`onSearch`/`onReset`/`changeCurrPage`/`goToCurrPage` 未定义 | 浅拷贝构造请求参数；查询（重置 `pageNo=1`）/重置/分页切换/页码跳转完整实现 | [x] |
| `LI-110` 拆分 2268 行超大组件 | `Index.vue` 2268 行 | 拆为外壳 + 7 个 ≤400 行子组件 + 纯函数 composable（ESLint `max-lines` 机器把关） | [x] |

---

## 六、白名单与权限

| 项 | 依据 | 落实 | 打勾 |
|---|---|---|---|
| `/managementinfo/index` 免菜单授权 | 任务卡 §2（命中旧 `ignoreAuthPage` 白名单）；旧 `Constant.js:44-51` 列表经 `interceptor/index.js:40-42` 的 `includes('info/index')` 子串误命中 `/managementinfo/index`（台账 6.1 节第 37 行有载） | 新仓标记 `meta: { title: '租客信息管理', skipMenuAuth: true }`（`src/core/permission/whitelist.ts` 为公共层不可改，采用 T-0025 `/qualInfo/index` 同构先例） | [x] |
| 按钮权限码 | 对旧 `src/views/management/`、`src/views/managementinfo/` 全目录 grep `permission\|v-perm\|hasPerm` **实测 0 处命中** | 不引入 `v-permission`，路由访问控制沿用 `D15` 菜单树软拦截 | [x] |

---

## 七、门禁与工程规范核验

> 以下结果均为任务 worktree `D:\hf-project\oa-worktrees\oa-web-T-0031` 内实跑（`pnpm verify`，退出码 0）。

| 项 | 依据 | 结果 | 打勾 |
|---|---|---|---|
| 单文件 ≤400 行（跳过空行与注释） | `D18` / ESLint `max-lines` | `pnpm lint` exit 0；本卡 15 个源文件有效行数最大值 400（`src/modules/management/types.ts`，恰为上限；`max-lines` 判据为 >400 才报错），其余均 ≤359 | [x] |
| 无硬编码色值 | `D18` / `pnpm check:colors` | exit 0 | [x] |
| 页面/组件不直调 axios / `@/core/http` | `D18` / `no-restricted-imports` | 全部接口收口 `src/api/management/`（单测含源码级回归断言） | [x] |
| 零硬编码 `192.168.3.247` | `LI-110①` | 单测源码级回归断言 | [x] |
| Prettier 格式 | `D18` | `pnpm format:check` exit 0 | [x] |
| 类型检查 | — | `pnpm typecheck` exit 0 | [x] |
| 全量单测 | 任务卡 §7 | `pnpm test:unit` exit 0：78 个文件 / 1769 用例全通过（基线 76 文件 / 1653 用例 + 本卡 2 文件 / 116 用例）。首轮全量跑时 `administrator-views.spec.ts`（T-0026 兄弟模块）1 例因机器负载 5000ms 超时，单独复跑该文件 38/38 通过、重跑全量通过（非本卡改动引起，该文件不引用 management 模块） | [x] |
| 构建 | 任务卡 §7 | `pnpm build` exit 0（`vue-tsc -b && vite build`，产物含 `ManagementDetailView` 分包） | [x] |
| lint 告警基线 | 任务卡 §7「无新增 warning」 | `pnpm lint` 0 error；3 条 `vue/no-v-html` warning 位于 `src/modules/info/views/InfoDetailView.vue:108,120,140`（T-0020 既有文件，非本卡新增） | [x] |
| 逻辑与视图分离 | `AGENTS.md` §6 | 计算/校验/参数组装全部下沉 `composables/useManagementPure.ts`；6 类台账 CRUD 收敛 `composables/useLedgerSection.ts` | [x] |
| 中文注释与提交信息 | `D5` | 全部中文 | [x] |
| 并发隔离 | 任务卡 §4 | 未修改 `docs/migration-ledger.md`、`docs/legacy-issues.md`、`docs/MASTER-PLAN.md`、`docs/decisions.md`、`src/core`、`src/components`、`src/flow`、`src/styles`、`src/layouts`、`src/stores`、`.env*`、`src/env.d.ts`、`src/components.d.ts` 及其他 `src/modules/*` | [x] |
| 路由注册改动面 | 任务卡 §3 | `src/app/router.ts` 仅 +1 import、+1 注释、+1 spread（单测断言 spread 计数为 1） | [x] |

---

## 八、与旧实现的差异汇总（均已在对应章节备注依据）

| # | 差异 | 依据 |
|---|---|---|
| 1 | 列表页改按任务卡 §6.1 的 `projectName` 筛选 + `projectNo/projectName/types/remarks` 列 + 项目弹窗 + 按 `projectId` 删除；旧代码为 `datumName` 筛选 + `UnitName/Contacts/...` 列 + 20 字段租户表单 + 按 `serialNumber` 删除 | 任务卡 §6.1 与 `LI-110③④`（已裁定）；旧列表页契约为常量 `'1'` 且搜索/分页方法全部未定义，无可保留契约 |
| 2 | 列表查询体由旧字符串 `'1'` 改为 `{projectName,pageNo,pageSize}` | 任务卡 §6.1 |
| 3 | `management_up.php` 体由旧 20 个租户字段改为项目四字段 | 任务卡 §6.1 |
| 4 | `management_delete.php` 体由裸 `serialNumber` 改为 `{projectId}` | 任务卡 §6.1 |
| 5 | 保存成功后去掉旧 `setTimeout 1500ms` 延时刷新，改为即时刷新 | `D17`（纯前端缺陷修复） |
| 6 | 「编辑」按钮即时回填行数据并打开弹窗；旧编辑按钮不回填，依赖用户先行点击行 | `D17` |
| 7 | 详情页由旧一次性并发拉取 7 个台账列表改为按页签懒加载 | `D17`（减少无效请求；接口契约不变） |
| 8 | 电费/水费/租金/停车费的自动计算公式为本卡新定义（旧代码无任何计算 watch） | 任务卡 §6.2.2/§3 |
| 9 | 退租信息登记 8 字段及英文键名为任务卡定义（旧代码无） | 任务卡 §6.2.7 |
| 10 | 合同历史记录表由旧死代码表格（`fieldsList` 永不填充、编辑/删除方法未定义）改为同一查询响应行渲染的只读表 | 任务卡 §3；`D17` 死代码清理 |
| 11 | 批量导入 `management_import.php` 为任务卡新增端点（旧代码无先例） | 任务卡 §6.2.1 |
| 12 | 租户「合计」区旧为四个无取值静态标签，新仓保留标签、取值留空 | 旧行为原样保留（`:176-187`） |
| 13 | 任务卡 §6.2.3~§6.2.6 列出而旧代码不存在的台账字段（车位月租标准/起止日期/应收实收/缴费日期，停车费临停/月卡/线上现金/登记人，停车卡办卡人/车牌号/卡类型/工本费/充值金额/有效起止，租金物业费/违约金/合计应收/缴费日期/开票情况）未实现，不臆造键名 | `AGENTS.md` §6 接口契约零改动 + §7 即时对齐；待主控/Owner 裁定 |
| 14 | `/managementinfo/index` 白名单改以 `meta.skipMenuAuth` 落地（旧经子串误命中） | 任务卡 §2 + 新仓 `D15` 机制（`src/core/permission/whitelist.ts` 公共层不可改） |
| 15 | 电费/水费新增修改端点按旧代码 `_insert.php`/`_update.php` 落实（任务卡 §6.2.2 写为 `_up.php`） | `AGENTS.md` §6 接口契约零改动（旧代码实测） |
| 16 | 各台账弹窗数值字段沿用旧文本输入（`el-input`），载荷保持字符串（旧 `b-form-input type="text"` 原样保留）；联动计算值以字符串写回对应字段 | `AGENTS.md` §6 接口契约零改动（旧表单全为文本输入，载荷为字符串） |
| 17 | 弹窗统一 `OaDialog :append-to-body="false"`（与 T-0025~T-0029 各模块一致，便于同文档流测试） | 仓内既有约定 |
| 18 | 退租分区查看/编辑两态由外壳 `activeType`（6/10）驱动，编辑入口在查看态页面内（旧 type=6 无模板、type=10 为不可达死代码） | 任务卡 §6.2.7 |
| 19 | 6 类台账保存载荷按旧代码恢复为嵌套 `{ 字段: { value, state: true } }` 线格式（`code` 键同构为 `{ value: projectId, state: true }`，键序保持旧表单原位）。首版曾误按扁平对象实现，经独立审查退回后按 `AGENTS.md` §6「即使旧参数看似冗余也原样保留」回退；旧 6 个保存函数内构建的扁平 `dataInfo` 为仅 `console.log` 的死代码，不迁移 | `AGENTS.md` §6；旧实证见第四节线格式说明（表单定义 `:1149-1443`、模板 `:735-747`、保存函数 `:1665-1709` 等六个、`httpAdapter.js:31-39` + `config.js:7-12` 无摊平）；审查退回意见 |

---

## 九、候选旧问题清单（供 Owner 裁定，本卡未修改 `docs/legacy-issues.md`）

| # | 候选问题 | 位置 | 本卡处置 |
|---|---|---|---|
| 1 | 26 处硬编码外部地址 + 视图层直连 | `Index.vue:1622-2245`、`managementinfo/index.vue:400-435` | 已按 `LI-110①` 修复（已裁定项） |
| 2 | 17 处未注册 `<vue-datepicker-local>` | 见第五节 | 已按 `LI-024` 修复（已裁定项） |
| 3 | `slot="type"` 列渲染失效（状态列输出数字） | `Index.vue:195-247` 等、`managementinfo/index.vue:211-248` | 已按 `LI-110③` 修复（已裁定项） |
| 4 | 搜索/重置/分页方法未定义 + `param`/`params` 引用污染 | `managementinfo/index.vue:331-332,362-380` | 已按 `LI-110④` 修复（已裁定项） |
| 5 | 列表查询 POST 字符串 `'1'`，搜索字段从未随请求发送 | `managementinfo/index.vue:412-425` | 按任务卡 §6.1 重建契约（**显式偏差**，见第八节 #1/#2） |
| 6 | 任务卡 §6.2.2 电/水端点写 `management_consumption_up.php`/`management_water_up.php`，旧代码实为 `_insert.php`/`_update.php` | `docs/tasks/T-0031.md` §6.2.2 vs `Index.vue:1933,1948,1812,1822` | 按旧代码落实；任务卡表述差异上报 |
| 7 | 任务卡 §6.1/§6.2 字段清单与旧代码大面积不符（第八节 #13） | `docs/tasks/T-0031.md` §6.1/§6.2 | 详情页台账按旧代码；列表页按任务卡；差异全部登记待裁定 |
| 8 | 端点总数任务卡记 25，实测 29（+任务卡新增 `management_import.php`） | `docs/tasks/T-0031.md` §3 vs 控制仓库清单 `inventory/A5/unmatched.md:14` | 按 29+1 全量封装 |
| 9 | 任务卡 §2 引 `Constant.js:24` 为白名单依据，实测该行位于 `resovleHostIp` 函数体内；白名单实为 `:44-51`，且 `/managementinfo/index` 系 `info/index` 子串误命中 | `docs/tasks/T-0031.md` §2 vs `src/Constant.js:24,44-51`、`src/interceptor/index.js:40-42` | 按 `skipMenuAuth` 落地并登记 |
| 10 | `Index.vue` `type==6` 无模板分支（退租按钮点击后空白）；`type==10` 死表格（`fieldsList` 永不填充、`upfields`/`onfieldsDelete` 未定义） | `Index.vue:13,191-278` | 按任务卡实现退租查看/编辑与只读历史表 |
| 11 | 批量导入端点 `management_import.php` 无旧代码先例 | 全仓 grep 无命中 | 按任务卡实现；运行时行为未经真实遗留服务验证（汇报注明） |
| 12 | 详情页 select 类端点 POST 裸 `projectId` 字符串；6 类台账保存体为旧嵌套 `{ 字段: { value, state: true } }` 表单对象且 `code` 为 `{ value: projectId, state: true }`（形态特殊，`{value,state}` 包装疑似冗余） | `Index.vue:1621,2152,1681`、`:1149-1443`、`:1665-1709` 等 | 接口契约零改动，嵌套线格式原样保留（第八节 #19） |
| 13 | 租户表单 `UnitName` 只读而 `management_select1.php` 回填整行 | `Index.vue:43,1625` | 旧行为原样保留 |
| 14 | 旧 6 个保存函数内构建扁平 `dataInfo` 的循环仅 `console.log` 后从未发送（死代码；若误按死代码口径迁移将造成保存载荷线格式偏差） | `Index.vue:1671-1676,1715-1720,1761-1766,1802-1807,1852-1857,1921-1926` | 不迁移死代码；按实际发送的嵌套 `this.form*` 落实（第八节 #19），登记待 Owner 知悉 |

---

## 十、单测覆盖清单

| 文件 | 覆盖内容 |
|---|---|
| `tests/unit/modules/management/useManagementPure.spec.ts` | 纯函数 36 例：空值与状态格式化（含 `0→在建中`/`1→已完结`）、日期截取、金额舍入、遗留响应归一化（数组直返/单对象/空响应/缺省 total/pages）、查询参数克隆与清洗（无污染）、跳页边界、行回填（日期键截断/未声明键过滤）、insert/update 判定、租户/退租/项目载荷组装、嵌套 `{ value, state }` 线格式载荷（含 `code` 同构与键序保持原位）、电费联动链、停车费月数与合计、租金差额、退租汇总、项目弹窗校验、表单工厂完备性 |
| `tests/unit/modules/management/managementViews.spec.ts` | 视图与回归 80 例：4 条路由与两条根重定向、`skipMenuAuth` 白名单标记、`src/app/router.ts` 改动面断言；源码级回归（零硬编码 `192.168.3.247`、零 `vue-datepicker-local`、零直调 axios/`@/core/http`、新增文件有效行数 ≤400）；30 个端点的 URL 拼接与环境变量回落/绝对地址；列表页查询/重置/分页/跳页（越界禁用）/新增校验/修改回填/删除/`isScan` 跳转/数组直返兼容；详情页页签顺序与懒加载、返回、`isScan` 只读、退租查看-编辑-保存全链路；租户分区回填/整行保存/导入拦截/只读禁用/历史表；电费水费双账 CRUD 与联动；车位/租金/停车费统计/停车卡 CRUD 与联动（保存载荷断言为旧嵌套 `{ value, state }` 线格式，含 `code` 同构）；日期控件 `type=date` + `value-format=YYYY-MM-DD` |

---

## 十一、本卡交付文件清单（有效行数，口径与 `tests/unit/modules/management/managementViews.spec.ts` 的 `countEffectiveLines` 一致：剥离注释后的非空行）

| 文件 | 有效行数 | 说明 |
|---|---|---|
| `src/api/management/index.ts` | 168 | 30 个接口函数 + `resolveManagementBaseUrl`/`resolveManagementUrl`（LI-110①） |
| `src/api/management/types.ts` | 146 | 9 组请求/响应类型 + 遗留分页响应类型 + 嵌套 `{ value, state }` 载荷类型 |
| `src/modules/management/routes.ts` | 28 | 4 条路由（2 条重定向 + 2 条页面） |
| `src/modules/management/types.ts` | 400 | 8 套表单模型与工厂、页签导航、列配置、日期键、选项（恰为 D18 上限） |
| `src/modules/management/composables/useManagementPure.ts` | 261 | 纯函数：格式化/归一化/克隆/回填/载荷/计算链/校验 |
| `src/modules/management/composables/useLedgerSection.ts` | 113 | 6 类台账通用 CRUD（双泛型：行/表单） |
| `src/modules/management/views/ManagementInfoListView.vue` | 248 | `/managementinfo/index` 列表页 |
| `src/modules/management/views/ManagementDetailView.vue` | 122 | `/management/index` 外壳（页签/返回/isScan） |
| `src/modules/management/components/TenantInfoSection.vue` | 359 | type=0 租户信息 + 历史表 + 批量导入 |
| `src/modules/management/components/UtilityFeeSection.vue` | 306 | type=1 电费 / type=7 水费双账 |
| `src/modules/management/components/CarportSection.vue` | 91 | type=2 车位登记 |
| `src/modules/management/components/RentRegisterSection.vue` | 129 | type=3 租金登记 |
| `src/modules/management/components/ParkingFeeStatSection.vue` | 177 | type=4 停车费统计 |
| `src/modules/management/components/ParkingCardSection.vue` | 118 | type=5 停车卡费用 |
| `src/modules/management/components/LeaseSurrenderSection.vue` | 175 | type=6 查看 / type=10 编辑 |
| `tests/unit/modules/management/useManagementPure.spec.ts` | 376 | 纯函数 36 例 |
| `tests/unit/modules/management/managementViews.spec.ts` | 1145 | 视图与回归 80 例 |
| `docs/checklists/management.md` | — | 本核对表 |
| `src/app/router.ts` | — | 仅 +1 import、+1 注释、+1 spread |
