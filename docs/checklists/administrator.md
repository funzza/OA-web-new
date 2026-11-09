# 任务核对表 T-0026：阶段 3 第三层第 7 卡 —— 行政后勤与快递收发管理（/administrator/* 共 7 条路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0026` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第三层（各业务域顶层管理列表与台账页，`D24`） |
| **任务分支** | `feat/T-0026-administrator` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0026`（唯一工作目录，自 `main@4f8d207b35e71aa186f2bdf4c112858c99c5c66c` 创建） |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工实测 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 复核无误，与任务卡一致） |
| **新前端模块目录** | `src/modules/administrator/`（`types.ts`、`routes.ts`、`composables/administratorPure.ts`、`components/` 6 个弹窗、`views/` 6 个视图） |
| **新前端接口文件** | `src/api/administrator/index.ts`（本卡独占；**未修改** `src/api/index.ts` 及其他 API 文件） |
| **后端对照** | `AdminVegetablesController.java`、`ExpressTransceiverController.java`、`DefParcelInfoDto.java`、`ParcelReceiveVo.java`、`ParcelExpressVo.java`、`AdminVegetables.java`、`DefReceiveDeliveryMapper.xml`、`DefExpressDeliveryMapper.xml`、`AdminVegetablesMapper.xml`、`StaffHandler.java:84`、`StaffBaseExtend.java`、`WebMvcConfigurer.java:102`、`Jackson2Object.java:20-25`（均为只读对照，接口契约零改动） |
| **本表编写与勾选方式** | 先经四路只读调研（旧前端 6 视图 + 路由、后端 2 组 Controller + 3 个 Mapper + Jackson 配置）整理行为基线，再按新实现逐项读取代码与旧源码比对勾选，条目后附新代码 `文件:行` 依据 |

> 勾选原则：旧源码与后端实际实现优先；任务卡与旧源码不一致处统一在「§十一 差异说明」记录（依据 `docs/decisions.md` D22）。

---

## 二、模块路由注册（公共项）

- [x] **`src/modules/administrator/routes.ts` 导出路由数组**：导出 `administratorRoutes: RouteRecordRaw[]`，集中定义本卡 7 条路由，由 `src/app/router.ts` 在 `AppShell` children 内、兜底路由之前展开注册；新实现依据：`src/modules/administrator/routes.ts:15-61`（7 条路由 + `export default`）。
- [x] **`src/app/router.ts` 改动最小化**：仅新增 1 行 import + 1 行中文注释 + 1 行展开（与 T-0014~T-0024 惯例一致）；新实现依据：`src/app/router.ts:25`（`import { administratorRoutes } from '@/modules/administrator/routes'`）、`src/app/router.ts:203-204`（注释 + `...administratorRoutes`，展开于 `...crmHrRoutes` 之后、兜底路由之前）；`git diff --stat` 实测该文件仅 `3 insertions`。
- [x] **并发零冲突**：本任务分支内**未修改** `docs/migration-ledger.md` 与 `docs/legacy-issues.md`，未修改 `src/core/`、`src/components/`、`src/flow/`、`src/styles/`，未修改 `src/modules/` 非 administrator 目录，未修改 `src/api/index.ts`；`git status` 实测改动仅为 1 个既有文件 + 3 个新增目录。
- [x] **根路由重定向（LI-101-①）**：`/administrator` 重定向至 `/administrator/myParcel`（旧 `src/router/administrator/index.js:13` 误跳不存在的 `/administrator/index`）；新实现依据：`src/modules/administrator/routes.ts:16-22`（`path: 'administrator'`、`name: 'AdministratorRoot'`、`redirect: '/administrator/myParcel'`、`meta.title` `行政管理`）。
- [x] **6 条子路由路径/名称/标题逐条对齐旧版**（大小写原样，`Receive`/`Express`/`MyReceive`/`MYExpress` 保留旧大小写混写）：新实现依据：`src/modules/administrator/routes.ts:23-60`；旧对照 `src/router/administrator/index.js:23-70`。
- [x] **`/administrator/MYExpress` 大小写兼容别名（LI-101-①）**：配置 `alias: ['/administrator/MyExpress']`；新实现依据：`src/modules/administrator/routes.ts:53-60`（`alias` 于 `:57`）。说明：`src/app/router.ts:217-218` 已全局 `sensitive: false` / `strict: false`（LI-043/D15），别名显式声明以满足任务卡 §4.2 第 1 条要求。

---

## 三、`/administrator/vegeTables` 菜系添加（`views/VegetableEditView.vue` + `components/VegetableEditDialog.vue`）

- [x] **路由与注册**：路径 `administrator/vegeTables`、路由名 `AdminVegeTables`、页面标题 `菜系添加`；旧对照 `src/router/administrator/index.js:24-29`、旧组件 `src/views/adminitstrator/vegetableEdit.vue`（309 行）；新实现依据：`routes.ts:23-28`。
- [x] **查询栏与初始参数**：菜名（`el-input`，placeholder「请输入菜名」）、起（`el-date-picker` type=date）、至（`el-date-picker` type=date）+「查询」「重置」；`{ pageNo: 1, pageSize: 10, vageTableName: '', startTime: '', endTime: '' }`；旧对照 `vegetableEdit.vue:4-29,96-102`；新实现依据：`views/VegetableEditView.vue:119-151`（查询栏）、`src/modules/administrator/types.ts` `DEFAULT_VEGETABLES_QUERY`。
- [x] **LI-101-③ 日期控件**：旧 `:80` 使用未注册组件 `vue-datepicker-local`（弹窗日期）与 `:13,18` 原生 `type="date"` 输入（查询起止）；新实现统一 `el-date-picker`（`format`/`value-format="YYYY-MM-DD"`、`clearable`）；新实现依据：`views/VegetableEditView.vue:129-150`、`components/VegetableEditDialog.vue:129-139`。
- [x] **表格列（7 列）**：序号 `serialNumber`、菜系1 `vegetablesName1`、菜系2 `vegetablesName2`、菜系3 `vegetablesName3`、日期 `vegetablesDate`（`dateFormat('yyyy-MM-dd')`）、备注 `remark`、操作（编辑、删除）；旧对照 `vegetableEdit.vue:37-45,164-172`；新实现依据：`views/VegetableEditView.vue:165-180`、`composables/administratorPure.ts:93-107`（`formatVegetablesDate`）。
- [x] **工具栏「添加」**：旧 `:34` 添加按钮；新实现依据：`views/VegetableEditView.vue:162-164`（OaTable `toolbar-left` slot）。
- [x] **序号赋值**：页内序号 `index + 1`（旧 `:289-291`）；新实现依据：`composables/administratorPure.ts:355-361`（`assignSerialNumbers`，返回新数组不改入参）。
- [x] **分页**：`pageSize` 固定 10，翻页/切每页条数重新请求；旧对照 `vegetableEdit.vue:49,238-246`；新实现依据：`views/VegetableEditView.vue:80-85` + `src/components/table/OaTable.vue:133-144`。
- [x] **LI-101-③ 查询页码重置**：点击查询时 `pageNo = 1`（旧 `:251-255` `onSearch` 不重置）；新实现依据：`views/VegetableEditView.vue:63-70`（`handleSearch`）。
- [x] **弹窗标题判态**：凭主键 `vegetablesId` 区分「菜系添加 / 菜系编辑」（旧 `:215,219`）；新实现依据：`components/VegetableEditDialog.vue:40-42`（`isEdit`/`dialogTitle` computed）。
- [x] **弹窗表单 5 项**：菜系1/菜系2/菜系3/日期/备注；旧对照 `vegetableEdit.vue:66-87,104-129`；新实现依据：`components/VegetableEditDialog.vue:119-143`。
- [x] **菜系表单校验**：菜系1 必填，消息「菜系1不能为空」。**说明**：旧版 `validateForm` 因 `formData` 各字段未声明 `rules` 而恒为 true（旧 `common/js/utils/validator.js:486-488`），实际零校验；新实现按任务卡 §3.2 要求补最小必填校验（纯函数 + `ElMessage.warning`），后端仍为最终权威；新实现依据：`composables/administratorPure.ts:56-66`（`validateVegetableForm`）、`components/VegetableEditDialog.vue:84-89`。
- [x] **接口契约 —— 分页查询**：`POST /administrator/vegetables/info`，请求体 `{ pageNo, pageSize, vageTableName, startTime, endTime }`；响应为 `Result.success({ pageInfo: PageInfo })`（后端 `AdminVegetablesServiceImpl.java:36-38`），新实现在 API 层解包 `pageInfo` 后返回 `PageResult`；旧对照 `vegetableEdit.vue:287-295`、后端 `AdminVegetablesController.java:53-54`；新实现依据：`src/api/administrator/index.ts:84-91`（`fetchVegetablesPageApi`）。
- [x] **接口契约 —— 新增**：`POST /administrator/vegetables/save`，请求体为展平后的 `{ vegetablesId, vegetablesName1/2/3, vegetablesDate, remark }`（`vegetablesId` 新增态为 `null`）；旧对照 `vegetableEdit.vue:261-283`、后端 `:29-30`；新实现依据：`src/api/administrator/index.ts:93-95`、`composables/administratorPure.ts:109-125`（`buildVegetablesPayload`）。
- [x] **接口契约 —— 修改**：`POST /administrator/vegetables/update`，请求体同新增（带 `vegetablesId`）；旧对照 `vegetableEdit.vue:270`、后端 `:46-47`；新实现依据：`src/api/administrator/index.ts:98-100`、`components/VegetableEditDialog.vue:93-95`。
- [x] **接口契约 —— 删除**：`GET /administrator/vegetables/deleteVegetables`，参数 `{ vegetablesId }`（后端逻辑删除 `delete_mark=1`）；旧对照 `vegetableEdit.vue:300`、后端 `:71-72`、`AdminVegetablesMapper.xml:18-20`；新实现依据：`src/api/administrator/index.ts:103-105`、`views/VegetableEditView.vue:99-112`。
- [x] **`vegetablesDate` 载荷格式**：保存/修改发送**毫秒时间戳**（旧 `:268` 经 `util.formatTimeStamp` 转换），空值发送 `''`；`'YYYY-MM-DD'` 按本地零点解析以对齐旧 `vue-datepicker-local` Date 对象语义；新实现依据：`composables/administratorPure.ts:78-91`（`toVegetablesDatePayload`）。
- [x] **确认与成功文案**：删除确认「您确认删除该条信息吗？」（warning）；成功「添加信息成功！」「修改信息成功！」「删除成功！」（旧原文已核 `:274,281,303`）；新实现依据：`views/VegetableEditView.vue:101,110`、`components/VegetableEditDialog.vue:95,98`。
- [x] **编辑入口携带行数据（差异，见 §十一-3）**：旧 `:217-220` `updateData()` 忽略入参、编辑态依赖 `@row-clicked` 回填；新实现「编辑」按钮直接携带行数据；新实现依据：`views/VegetableEditView.vue:93-97`。
- [x] **菜名筛选保留旧键名与旧行为（差异，见 §十一-2）**：旧 `:8` 菜名输入框无 `v-model`（死控件）；新实现绑定该输入框并仍发送旧键名 `vageTableName`（后端实际读取 `vegetablesName`，且 `AdminVegetablesMapper.xml:24-26` 名称条件被注释，筛选实际不生效），按「接口契约零改动」保留；新实现依据：`views/VegetableEditView.vue:36,63-70`、`composables/administratorPure.ts:67-76`。
- [x] **权限码**：旧页面全文无 `v-permission`，新实现同样不引入权限码；旧对照 `vegetableEdit.vue` 全文。
- [x] **打印/导出行为**：**无**；旧 `vegetableEdit.vue` 全文无打印/导出/下载代码；新实现依据：`views/VegetableEditView.vue`、`components/VegetableEditDialog.vue` 全文无打印导出入口。

---

## 四、`/administrator/myParcel` 我的快递（`views/MyParcelView.vue`）

- [x] **路由与注册**：路径 `administrator/myParcel`、路由名 `AdminMyParcel`、页面标题 `我的快递`；旧对照 `src/router/administrator/index.js:31-38`、旧组件 `src/views/adminitstrator/MyParcel.vue`（276 行）；新实现依据：`routes.ts:29-34`。
- [x] **查询栏与初始参数**：单号、包裹类型、包裹关系（仅历史页签显示）、录入时间范围（起/止）、取出时间范围（起/止，仅历史页签）+「查询」「重置」；`{ pageNo: 1, pageSize: 10, expressNumber: '', type: '', flag: '', inOrOut: '', inDateStart: '', inDateEnd: '', outDateStart: '', outDateEnd: '' }`；旧对照 `MyParcel.vue:4-68,126-137`；新实现依据：`views/MyParcelView.vue:108-181`、`src/modules/administrator/types.ts` `DEFAULT_MY_PARCEL_QUERY`。
- [x] **LI-101-③ 日期控件与页码重置**：旧 `:32,37,48,53` 为原生 `type="date"` 输入，`onSearch`/`getCurPage` 均不重置 `pageNo`；新实现统一 `el-date-picker`，查询与页签切换均 `pageNo = 1`；新实现依据：`views/MyParcelView.vue:67-88,93-98`。
- [x] **页签（2 个）**：「待收包裹」/「历史记录」，`flag` 0/1 随页签变化并计入请求体（旧 `:72-73,244-251`）；新实现依据：`views/MyParcelView.vue:47-58`、`:193-203`（`el-radio-group`）、`src/modules/administrator/types.ts` `MY_PARCEL_TABS`。
- [x] **表格列（10 列）**：序号、部门、姓名、快递单号、包裹类型、录入人、录入时间、包裹状态、取件人、取件时间；旧对照 `MyParcel.vue:175-186`；新实现依据：`views/MyParcelView.vue:205-247`。
- [x] **列字段键按后端 VO 修正（差异，见 §十一-1）**：旧 `:177-186` 使用 `departmentName/ownerName/typeName/inManName/stateName/outManName/outDate`，后端 `ParcelReceiveVo.java:14-28` 无这些字段（整表为空）；新实现改用 `department/owner/type/inMan/state/outMan`；新实现依据：`views/MyParcelView.vue:206-246`、`src/api/administrator/index.ts:115-137`。
- [x] **空值列兜底**：取件人/取件时间为空显示 `/`（旧 `:80-88`）；新实现依据：`composables/administratorPure.ts:337-343`（`formatCellText`）、`views/MyParcelView.vue:235-246`。
- [x] **状态映射**：包裹类型 0 文件/1 物品；包裹状态 0 未取件/1 已取件（旧 `:91-99` 隐含，Receive 页同款）；新实现依据：`composables/administratorPure.ts:305-319`、`views/MyParcelView.vue:217-233`。
- [x] **接口契约 —— 历史列表**：`POST /express/transceiver/myParcel/history`，请求体含 `flag` 与全部筛选项，响应 `PageInfo<ParcelReceiveVo>`；旧对照 `MyParcel.vue:258`；新实现依据：`src/api/administrator/index.ts:258-262`。**注意**：该路径在后端不存在（差异，见 §十一-1 与 §十二-1），按任务卡 §4.1.2 原样实现。
- [x] **分页与跳页**：`pageSize` 固定 10；旧 `:99,235-241`；新实现依据：`views/MyParcelView.vue:100-105`。
- [x] **权限码**：旧页面全文无 `v-permission`，新实现同样不引入；旧对照 `MyParcel.vue` 全文。
- [x] **打印/导出行为**：**无**；旧 `MyParcel.vue` 全文无打印/导出/下载代码；新实现依据：`views/MyParcelView.vue` 全文无打印导出入口。

---

## 五、`/administrator/Receive` 行政收件（`views/AdminReceiveView.vue` + `components/ParcelEntryDialog.vue` + `components/ParcelTakeOutDialog.vue`）

- [x] **路由与注册**：路径 `administrator/Receive`、路由名 `AdminReceive`、页面标题 `收件`；旧对照 `src/router/administrator/index.js:39-45`、旧组件 `src/views/adminitstrator/Receive.vue`（672 行）；新实现依据：`routes.ts:35-40`。
- [x] **查询栏与初始参数**：单号、姓名、部门、类型、状态、录入时间范围（起/止）、取出时间范围（起/止）+「查询」「重置」「添加」「导出记录」；旧 `paramData` 为 `{ pageNo: 1, pageSize: 10, expressNumber, ownerName, departmentName, type, state, inDateStart, inDateEnd, outDateStart, outDateEnd }`；旧对照 `Receive.vue:4-85,254-266`；新实现依据：`views/AdminReceiveView.vue:171-255`、`src/modules/administrator/types.ts` `DEFAULT_PARCEL_PAGE_QUERY`。
- [x] **LI-101-③ 日期控件与页码重置**：旧 `:44,49,60,65` 为原生 `type="date"` 输入，`:480-482` `onSearch` 不重置 `pageNo`；新实现统一 `el-date-picker`，查询时 `pageNo = 1`；新实现依据：`views/AdminReceiveView.vue:79-92`、`:217-259`。
- [x] **筛选参数键名（差异，见 §十一-4）**：旧 `paramData` 声明 `ownerName`/`departmentName`，而模板 `:14,20` 实际绑定 `param.owner`/`param.department`（后端 `DefReceiveDeliveryMapper.xml:72-77` 读取 `owner`/`department`）；新实现查询键用 `owner`/`department`，同时按「接口契约零改动」在 `DEFAULT_PARCEL_PAGE_QUERY` 中保留旧冗余键 `ownerName`/`departmentName`；新实现依据：`views/AdminReceiveView.vue:79-92`、`src/modules/administrator/types.ts` `DEFAULT_PARCEL_PAGE_QUERY`。
- [x] **表格列（14 列）**：序号、部门 `department`、姓名 `owner`、快递单号 `expressNumber`、包裹类型 `type`、录入人 `inMan`、录入时间 `inDate`、包裹状态 `state`、取件人 `outMan`、取件时间 `outDate`、寄付/到付 `payType`、费用归属 `payer`、备注(寄件目的地) `remark`、操作；旧对照 `Receive.vue:386-401`；新实现依据：`views/AdminReceiveView.vue:261-333`。
- [x] **空值列兜底**：取件人/取件时间/费用归属/备注为空显示 `/`（旧 `:100-124`）；新实现依据：`composables/administratorPure.ts:337-343`、`views/AdminReceiveView.vue:286-317`。
- [x] **付费模式映射**：0 寄付/1 到付/其余 `/`（旧 `:115-119`）；新实现依据：`composables/administratorPure.ts:326-334`、`views/AdminReceiveView.vue:294-298`。
- [x] **操作列禁用条件**：`state === 1`（已取件）时「代取件」「删除」禁用（旧 `:128-129`）；新实现依据：`composables/administratorPure.ts:346-352`（`canOperateParcelRow`）、`views/AdminReceiveView.vue:318-332`。
- [x] **录入弹窗结构**：标题「添加快递包裹信息」；字段：选择员工（只读 + 「选择员工」按钮）、所属部门（只读）、快递单号、包裹类型、付费模式、费用归属（**仅到付 payType===1 时显示**，旧 `:189`）、备注（寄件方地址）；旧对照 `Receive.vue:158-203`；新实现依据：`components/ParcelEntryDialog.vue:145-183`、`:71-73`（`showPayer` computed）。
- [x] **选人弹窗**：复用公共组件 `OaStaffPickerDialog`（`validOnly` 单选，走 `pageValidStaffApi` → `GET /staff/base/valid/page`，对应旧 `ValidStaffSelector.vue` 的 `state:1, deleteMark:0` 查询）；确认回填 `owner=userId`、`ownerName=staffName`、`department=orgId`、`departmentName=orgName`（旧 `:551-568`，后端 `StaffBaseExtend.java:18,27` 提供 `orgName`/`userId`）；新实现依据：`components/ParcelEntryDialog.vue:83-103`、`:185-191`。
- [x] **录入表单校验（差异，见 §十一-5）**：快递单号/选择员工/所属部门/包裹类型必填，文案逐字对齐后端 `DefParcelInfoDto.java:17-26` 的 `@NotNull`；旧版 `validateForm` 恒真（零校验）；新实现依据：`composables/administratorPure.ts:271-292`（`validateParcelEntryForm`）、`components/ParcelEntryDialog.vue:111-117`。
- [x] **接口契约 —— 分页查询**：`POST /express/transceiver/page/receive`，请求体 `{ pageNo, pageSize, expressNumber, owner, department, type, state, inDateStart, inDateEnd, outDateStart, outDateEnd }`（后端 `:248-249` 读取 `pageNo`/`pageSize` 后注入 `entId`，Mapper 读取 `owner`/`department`/`type`/`state` 与四个日期）；旧对照 `Receive.vue:499`、后端 `:245-246`、`DefReceiveDeliveryMapper.xml:66-86`；新实现依据：`src/api/administrator/index.ts:273-277`。
- [x] **接口契约 —— 收件录入**：`POST /express/transceiver/admin/entering`，请求体为展平后的 `{ seqId, expressNumber, owner, ownerName, department, departmentName, type, payer, payType, remark }`；旧对照 `Receive.vue:599`、后端 `:71-72`、`DefReceiveDeliveryServiceImpl.java:47-75`；新实现依据：`src/api/administrator/index.ts:280-282`、`composables/administratorPure.ts:164-189`。
- [x] **接口契约 —— 行政代签收**：`POST /express/transceiver/admin/sign`，请求体 `{ seqId, userId, payer, payType, remark }`（后端 `:99-101` 校验 `userId`/`seqId` 必传）；旧对照 `Receive.vue:641-646,652`、后端 `:96-97`；新实现依据：`src/api/administrator/index.ts:285-287`、`composables/administratorPure.ts:228-243`（`buildAdminSignPayload`，`outMan` → `userId`）。
- [x] **接口契约 —— 删除**：`GET /express/transceiver/remove`，参数 `{ parcelId }`；旧对照 `Receive.vue:615,621`、后端 `:262-263`；新实现依据：`src/api/administrator/index.ts:354-357`、`views/AdminReceiveView.vue:141-153`。
- [x] **代取件弹窗结构**：标题「代取件」；字段：选择取件人（只读 + 「选择取件人」按钮）、付费模式、费用归属、备注（寄件方地址）；打开时按行回填 `seqId=parcelId`、`expressNumber`、`payType`、`payer`、`remark`、`owner`（后端 `owner` 为用户名）；旧对照 `Receive.vue:205-239,629-638`；新实现依据：`components/ParcelTakeOutDialog.vue:56-73`（回填 watch）、`:132-158`。
- [x] **代取件确认文案**：`ElMessageBox.confirm` 标题「快递单号:${expressNumber}」、内容「您确认由${outManName}收取${owner}的这件包裹嘛？」（warning）——逐字对齐旧 `:651`；新实现依据：`components/ParcelTakeOutDialog.vue:110-117`。
- [x] **代取件成功文案与清空**：「取件成功！」（旧 `:659`）；新实现依据：`components/ParcelTakeOutDialog.vue:126`。说明：旧版签收后仅清空 `payer/outMan/payType/remark`（`:655-658`），新实现弹窗关闭即整体重置（`destroyOnClose` + watch 重置），行为等价且无脏值残留。
- [x] **LI-101-④ 导出记录**：旧 `:510-519` `window.open(Constant.apiBaseUrl + "/express/transceiver/receive/download?token=" + token + "&" + params)` 在 URL 直拼 token；新实现改 `downloadReceiveApi`（`downloadAndSaveBlob`，token 走 `token` 请求头，LI-001），**后端导出路径 `/express/transceiver/receive/download` 与查询参数原样不变**（含 `pageNo`/`pageSize`）；新实现依据：`views/AdminReceiveView.vue:121-133`、`src/api/administrator/index.ts:295-301`、`composables/administratorPure.ts:155-159`（`buildDownloadParams`）。
- [x] **导出 fallback 文件名**：`快递收发记录-收件表.xls`（按后端 `ExpressTransceiverController.java:462` 文件名规则推导，实际文件名由后端 `Content-disposition` 决定）；新实现依据：`src/api/administrator/index.ts:300`。
- [x] **导出失败提示**：`ElMessage.error(error instanceof Error ? error.message : '导出失败')`（先例 `CrmAttenRecordView.vue:100-110`）；新实现依据：`views/AdminReceiveView.vue:129-131`。
- [x] **确认框取消容错**：删除确认 `try/catch` 接取消（旧版无 `.catch` 会产生 unhandled rejection）；新实现依据：`views/AdminReceiveView.vue:143-149`。
- [x] **权限码**：旧页面全文无 `v-permission`（后端 `@RequiresPermissions("express:admin:entering"/"sign"/"remove")` 由服务端强校验），新实现同样不引入前端权限码；旧对照 `Receive.vue` 全文。
- [x] **打印行为**：**无**；旧 `Receive.vue` 全文无打印代码；新实现依据：`views/AdminReceiveView.vue` 全文无打印入口。

---

## 六、`/administrator/Express` 行政寄件（`views/AdminExpressView.vue` + `components/ParcelEntryDialog.vue` + `components/ParcelVerifyDialog.vue`）

- [x] **路由与注册**：路径 `administrator/Express`、路由名 `AdminExpress`、页面标题 `寄件`；旧对照 `src/router/administrator/index.js:46-52`、旧组件 `src/views/adminitstrator/Express.vue`（671 行）；新实现依据：`routes.ts:41-46`。
- [x] **查询栏与初始参数**：单号、姓名、部门、类型、状态、寄件时间范围（起/止）、确认时间范围（起/止）+「查询」「重置」「添加」「导出记录」；旧 `paramData` 同收件页（`:227-239`）；旧对照 `Express.vue:4-85`；新实现依据：`views/AdminExpressView.vue:175-259`。
- [x] **LI-101-③ 日期控件与页码重置**：旧 `:44,49,60,65` 原生 `type="date"` 输入，`:445-447` `onSearch` 不重置 `pageNo`；新实现统一 `el-date-picker`，查询时 `pageNo = 1`；新实现依据：`views/AdminExpressView.vue:81-94`、`:219-259`。
- [x] **表格列（14 列）**：序号、部门 `department`、寄件人 `sender`、快递单号 `expressNumber`、包裹类型 `type`、寄件时间 `sendTime`、包裹状态 `state`、确认人 `verifyMan`、确认时间 `verifyDate`、寄付/到付 `payType`、费用归属 `payer`、备注(寄件目的地) `remark`、操作；旧对照 `Express.vue:347-361`；新实现依据：`views/AdminExpressView.vue:261-331`。
- [x] **空值列兜底**：确认人/确认时间/费用归属/备注为空显示 `/`（旧 `:100-119`）；新实现依据：`composables/administratorPure.ts:337-343`、`views/AdminExpressView.vue:284-315`。
- [x] **状态映射**：0 未确认/1 已确认（旧 `:96-99`）；新实现依据：`composables/administratorPure.ts:319-325`、`views/AdminExpressView.vue:278-282`。
- [x] **操作列禁用条件**：`state === 1`（已确认）时「确认」「取消」禁用（旧 `:123-124`）；新实现依据：`composables/administratorPure.ts:346-352`、`views/AdminExpressView.vue:318-330`。
- [x] **录入弹窗结构**：标题「添加快递包裹信息」；字段同收件录入，但「费用归属」**仅寄付 payType===0 时显示**（旧 `:184`，与收件页条件相反，故 `ParcelEntryDialog` 以 `kind` 属性二态合一）；旧对照 `Express.vue:153-198`；新实现依据：`components/ParcelEntryDialog.vue:71-73`、`:179-181`。
- [x] **录入表单校验**：同收件录入（文案对齐 `DefParcelInfoDto.java:17-26`）；新实现依据：`composables/administratorPure.ts:271-292`、`components/ParcelEntryDialog.vue:111-123`。
- [x] **接口契约 —— 分页查询**：`POST /express/transceiver/page/express`，请求体同收件页；旧对照 `Express.vue:464`、后端 `:229-230`、`DefExpressDeliveryMapper.xml:59-79`；新实现依据：`src/api/administrator/index.ts:314-318`。
- [x] **接口契约 —— 寄件录入**：`POST /express/transceiver/admin/post`，请求体同收件录入（展平后 10 项）；旧对照 `Express.vue:563`、后端 `:126-127`；新实现依据：`src/api/administrator/index.ts:321-323`、`composables/administratorPure.ts:191-205`（`buildParcelPostPayload`）。
- [x] **接口契约 —— 寄件核实**：`POST /express/transceiver/admin/verify`，请求体 `{ seqId, payer }`（后端 `:158-162` 仅 `payer` 非空时放入 map）；旧对照 `Express.vue:600-604,609`、后端 `:148-149`；新实现依据：`src/api/administrator/index.ts:326-328`、`composables/administratorPure.ts:245-251`（`buildVerifyPayload`）。
- [x] **核实弹窗结构**：标题「确认寄出」；字段：费用归属(寄付件请填写)（打开时回填行原 `payer`）；旧对照 `Express.vue:201-210,577-582`；新实现依据：`components/ParcelVerifyDialog.vue:46-58`（回填 watch）、`:94-98`。
- [x] **核实确认文案**：「您确认这条寄件信息嘛？」（warning，标题「提示」）——逐字对齐旧 `:608`；成功「确认成功！」（旧 `:614`）；新实现依据：`components/ParcelVerifyDialog.vue:82-88,95`。
- [x] **接口契约 —— 删除（取消寄件）**：`GET /express/transceiver/remove`，参数 `{ parcelId }`；确认文案「您确认取消该寄件吗？」（旧 `:632`），成功「取消成功！」（旧 `:636`）；旧对照 `Express.vue:625-639`、后端 `:262-263`；新实现依据：`src/api/administrator/index.ts:354-357`、`views/AdminExpressView.vue:143-155`。
- [x] **LI-101-④ 导出记录**：旧 `:475-484` `window.open` URL 直拼 token；新实现改 `downloadExpressApi`（Blob 鉴权下载），后端路径 `/express/transceiver/express/download` 与查询参数原样不变；新实现依据：`views/AdminExpressView.vue:123-135`、`src/api/administrator/index.ts:335-341`。fallback 文件名 `快递收发记录-寄件表.xls`（按后端 `:414` 规则推导）。
- [x] **死代码不迁移（差异，见 §十一-6）**：旧 `:284-305` `takeOutData`、`:388-390` `tabIndexOut`、`:513-515` `onOutManSelect`、`:534-538` `onClickOutMan`、`:642-662` `takeOut` 全段注释/无 UI 入口，且 `onTakeOut` 类链路在本页不存在；新实现不迁移（D17 死代码剔除）；新实现依据：`views/AdminExpressView.vue` 全文（无上述成员）。
- [x] **确认框取消容错**：取消寄件确认 `try/catch` 接取消；新实现依据：`views/AdminExpressView.vue:145-151`。
- [x] **权限码**：旧页面全文无 `v-permission`，新实现同样不引入；旧对照 `Express.vue` 全文。
- [x] **打印行为**：**无**；旧 `Express.vue` 全文无打印代码；新实现依据：`views/AdminExpressView.vue` 全文无打印入口。

---

## 七、`/administrator/MyReceive` 个人收件（`views/MyReceiveView.vue` + `components/MyReceiveSignDialog.vue`）

- [x] **路由与注册**：路径 `administrator/MyReceive`、路由名 `AdminMyReceive`、页面标题 `收件`；旧对照 `src/router/administrator/index.js:55-61`、旧组件 `src/views/adminitstrator/MyReceive.vue`（397 行）；新实现依据：`routes.ts:47-52`。
- [x] **查询栏与初始参数**：单号、包裹类型、录入时间范围（起/止）、确认时间范围（起/止，仅历史页签）+「查询」「重置」；`{ pageNo: 1, pageSize: 10, expressNumber: '', type: '', flag: '', inOrOut: '', inDateStart: '', inDateEnd: '', outDateStart: '', outDateEnd: '' }`；旧对照 `MyReceive.vue:4-61,176-187`；新实现依据：`views/MyReceiveView.vue:139-190`、`src/modules/administrator/types.ts` `DEFAULT_MY_RECEIVE_QUERY`。
- [x] **LI-101-③ 日期控件与页码重置**：旧 `:26,31,42,47` 原生 `type="date"` 输入，`onSearch` 不重置 `pageNo`；新实现统一 `el-date-picker`，查询与页签切换均 `pageNo = 1`；新实现依据：`views/MyReceiveView.vue:83-94,107-112`。
- [x] **页签（2 个）**：「待收包裹」`flag=0` → `POST /express/transceiver/unTake`；「历史收取」`flag=1` → `POST /express/transceiver/history/received`；旧对照 `MyReceive.vue:65-68,318-325`；新实现依据：`views/MyReceiveView.vue:47-66`、`:198-208`、`src/modules/administrator/types.ts` `MY_RECEIVE_TABS`。
- [x] **表格列（14 列）**：序号、部门、姓名、快递单号、包裹类型、录入人、录入时间、包裹状态、取件人、取件时间、寄付/到付、费用归属、备注(寄件目的地)、操作；旧对照 `MyReceive.vue:225-240`；新实现依据：`views/MyReceiveView.vue:210-274`。
- [x] **空值列兜底与状态映射**：同收件页（旧 `:84-108`）；新实现依据：`composables/administratorPure.ts:305-343`、`views/MyReceiveView.vue:223-258`。
- [x] **操作列**：待收页签显示「确认取出」按钮，历史页签显示 `/`（旧 `:110-113`）；新实现依据：`views/MyReceiveView.vue:266-273`。
- [x] **确认取件弹窗结构**：标题「确认取件」；字段：付费模式、费用归属(**到付件 payType==1 时显示**，旧 `:152`)、备注（标签「备注（请填写寄件方地址(项目/分公司/人员姓名等)）」，旧 `:156`）；旧对照 `MyReceive.vue:143-162`；新实现依据：`components/MyReceiveSignDialog.vue:49-50`（`showPayer`）、`:103-121`。
- [x] **确认取件确认文案**：「您确认该件包裹已取出吗？」（warning，标题「提示」）——逐字对齐旧 `:375`；成功「取出成功」（旧 `:377`）；新实现依据：`components/MyReceiveSignDialog.vue:82-88,95`。
- [x] **翻页按当前页签取数（差异，见 §十一-7）**：旧 `:309-316` `getCurPage`/`goToCurrPage` 在历史页签下仍调用 `getParcelList()`（待收接口），翻页跳回待收列表；新实现 `handlePaginationChange` 统一走 `loadData()` 按 `activeTab` 分支；新实现依据：`views/MyReceiveView.vue:69-80,114-119`。
- [x] **接口契约 —— 待领取列表**：`POST /express/transceiver/unTake`，请求体同查询参数（后端 `:280-281` 读取 `pageNo`/`pageSize` 后注入 `userId`，Mapper `selectUnTake` 追加 `drd.state = 0`）；旧对照 `MyReceive.vue:346`、后端 `:277-278`、`DefReceiveDeliveryMapper.xml:88-102`；新实现依据：`src/api/administrator/index.ts:363-367`。
- [x] **接口契约 —— 已领取历史**：`POST /express/transceiver/history/received`（Mapper `selectReceived` 追加 `drd.state = 1`）；旧对照 `MyReceive.vue:331`、后端 `:309-310`、`DefReceiveDeliveryMapper.xml:104-118`；新实现依据：`src/api/administrator/index.ts:370-374`。
- [x] **接口契约 —— 本人签收确认**：`POST /express/transceiver/client/sign`，请求体 `{ seqId, payer, payType, remark }`（后端 `:187-194` 由服务端注入 `userId`/`modifyMan`）；旧对照 `MyReceive.vue:366-371,376`、后端 `:179-180`；新实现依据：`src/api/administrator/index.ts:382-384`、`composables/administratorPure.ts:253-268`（`buildClientSignPayload`）。
- [x] **接口路径大小写**：旧 `:376` 为相对地址 `'express/transceiver/client/sign'`（无前导斜杠），经 axios `combineURLs(baseURL='/oa', relative)` 拼接后与 `/express/transceiver/client/sign` 等价；新实现统一写绝对路径，**有效 URL 不变**；新实现依据：`src/api/administrator/index.ts:382-384`。
- [x] **确认框取消容错**：`try/catch` 接取消（旧版无 `.catch`）；新实现依据：`components/MyReceiveSignDialog.vue:85-91`。
- [x] **权限码**：旧页面全文无 `v-permission`，新实现同样不引入；旧对照 `MyReceive.vue` 全文。
- [x] **打印/导出行为**：**无**；旧 `MyReceive.vue` 全文无打印/导出/下载代码；新实现依据：`views/MyReceiveView.vue`、`components/MyReceiveSignDialog.vue` 全文无打印导出入口。

---

## 八、`/administrator/MYExpress` 个人寄件（`views/MyExpressView.vue` + `components/MyPostDialog.vue`）

- [x] **路由与注册**：路径 `administrator/MYExpress`、路由名 `AdminMyExpress`、页面标题 `寄件`、别名 `/administrator/MyExpress`（LI-101-①）；旧对照 `src/router/administrator/index.js:63-69`、旧组件 `src/views/adminitstrator/MyExpress.vue`（575 行）；新实现依据：`routes.ts:53-60`。
- [x] **查询栏与初始参数**：单号、包裹类型、备注（placeholder「请输入备注关键词」）、录入时间范围（起/止）、取出时间范围（起/止，仅历史页签）+「查询」「重置」；`{ pageNo: 1, pageSize: 10, expressNumber: '', ownerName: '', departmentName: '', type: '', state: '', inDateStart: '', inDateEnd: '', outDateStart: '', outDateEnd: '', remark: '' }`；旧对照 `MyExpress.vue:4-69,154-167`；新实现依据：`views/MyExpressView.vue:143-207`、`src/modules/administrator/types.ts` `DEFAULT_MY_EXPRESS_QUERY`。
- [x] **LI-101-③ 日期控件与页码重置**：旧 `:33,38,49,54` 原生 `type="date"` 输入，`onSearch` 不重置 `pageNo`；新实现统一 `el-date-picker`，查询与页签切换均 `pageNo = 1`；新实现依据：`views/MyExpressView.vue:92-103,118-123`。
- [x] **页签（2 个）**：「待确认包裹」`flag=0` → `POST /express/transceiver/unConfirmed`；「历史寄出」`flag=1` → `POST /express/transceiver/history/expressed`；旧对照 `MyExpress.vue:72-75,545-553`；新实现依据：`views/MyExpressView.vue:48-66`、`:236-246`、`src/modules/administrator/types.ts` `MY_EXPRESS_TABS`。
- [x] **表格列（14 列）**：序号、部门 `department`、寄件人 `sender`、快递单号 `expressNumber`、包裹类型 `type`、寄件时间 `sendTime`、包裹状态 `state`、确认人 `verifyMan`、确认时间 `verifyDate`、寄付/到付 `payType`、费用归属 `payer`、备注(寄件目的地) `remark`、操作；旧对照 `MyExpress.vue:263-277`；新实现依据：`views/MyExpressView.vue:248-316`。
- [x] **LI-101-② 备注列渲染**：旧 `:106-109` 将 `<template slot="remark">` 误写为 `<templage>`，导致备注列插槽失效（BootstrapVue 无法识别未知标签，备注列恒空）；新实现备注列经 `el-table-column` `#default` 插槽 + `formatCellText` 正常渲染（空值显示 `/`）；新实现依据：`views/MyExpressView.vue:295-301`（含 LI-101-② 注释）、`composables/administratorPure.ts:337-343`。
- [x] **空值列兜底与状态映射**：确认人/确认时间/费用归属为空显示 `/`（旧 `:90-104`）；新实现依据：`composables/administratorPure.ts:305-343`、`views/MyExpressView.vue:268-294`。
- [x] **操作列**：待确认页签显示「取消寄件」按钮（`state === 1` 时禁用，与旧 `:112` 的 `v-if="flag === 0"` 对应；禁用条件取自我方统一行可用性判定），历史页签显示 `/`；旧对照 `MyExpress.vue:111-114`；新实现依据：`views/MyExpressView.vue:299-310`、`composables/administratorPure.ts:346-352`。
- [x] **备注关键词查询**：`remark` 进入查询请求体（后端 `DefExpressDeliveryMapper.xml:92-94` 对 `dpi.remark` 做 like）；旧对照 `MyExpress.vue:20,166`；新实现依据：`views/MyExpressView.vue:92-103`、`src/api/administrator/index.ts:174-175`（`ParcelPageParams.remark`）。
- [x] **发起寄件入口（任务卡 §4.1.5 授权，差异见 §十一-8）**：旧 `:424-427` `onAdd` 无任何 UI 入口（死代码）；新实现在待确认页签工具栏新增「发起寄件」按钮驱动 `MyPostDialog`；新实现依据：`views/MyExpressView.vue:132-133`、`:157-159`。
- [x] **发起寄件弹窗结构**：标题「发起寄件」；字段：选择员工（只读 + 「选择员工」按钮）、所属部门（只读）、快递单号、包裹类型；旧对照 `MyExpress.vue:169-198`（`parcelDate` 仅 7 键，无 `payer`/`payType`/`remark`）；新实现依据：`components/MyPostDialog.vue:104-150`。
- [x] **发起寄件选人回填**：`owner=userId`、`department=orgId`（对齐旧 `:434-450` `onUserRowClick`）；新实现依据：`components/MyPostDialog.vue:50-70`、`:152-158`。
- [x] **发起寄件表单校验**：同收件录入（文案对齐 `DefParcelInfoDto.java:17-26`）；新实现依据：`composables/administratorPure.ts:271-292`、`components/MyPostDialog.vue:78-83`。
- [x] **接口契约 —— 待确认列表**：`POST /express/transceiver/unConfirmed`，请求体含 `remark`（后端 `:295-296` 读取分页参数后注入 `userId`，Mapper `selectUnConfirmed` 追加 `ded.state = 0`）；旧对照 `MyExpress.vue:380`、后端 `:292-293`、`DefExpressDeliveryMapper.xml:80-97`；新实现依据：`src/api/administrator/index.ts:391-395`。
- [x] **接口契约 —— 已寄出历史**：`POST /express/transceiver/history/expressed`（Mapper `selectExpressed` 追加 `ded.state = 1`）；旧对照 `MyExpress.vue:393`、后端 `:327-328`、`DefExpressDeliveryMapper.xml:99-116`；新实现依据：`src/api/administrator/index.ts:398-402`。
- [x] **接口契约 —— 发起寄件**：`POST /express/transceiver/client/post`，请求体 `{ seqId, expressNumber, owner, ownerName, department, departmentName, type }`；旧对照 `MyExpress.vue:481`、后端 `:212-213`；新实现依据：`src/api/administrator/index.ts:409-411`、`composables/administratorPure.ts:207-226`（`buildClientPostPayload`）。
- [x] **接口契约 —— 取消寄件（删除）**：`GET /express/transceiver/remove`，参数 `{ parcelId }`；确认文案「您确认取消寄件吗？」（旧 `:561`），成功「取消成功」（旧 `:563`）；旧对照 `MyExpress.vue:555-567`、后端 `:262-263`；新实现依据：`src/api/administrator/index.ts:354-357`、`views/MyExpressView.vue:137-149`。
- [x] **「修改未确认寄件」无旧 UI（差异，见 §十一-9）**：任务卡 §4.1.5 提及「修改/删除未确认寄件」，旧页面仅有「取消寄件」（删除）入口、无任何修改 UI 与接口调用；新实现不新增修改入口。
- [x] **死代码不迁移（差异，见 §十一-6）**：旧 `:495-507` `onVerify`（`GET admin/verify`，后端仅有 `@PostMapping`）、`:526-543` `takeOut`、`:200-221` `takeOutData`、`:301-303` `tabIndexOut`、`:428-432` `onStaffInputSelect`/`onOutManSelect`、`:452-456` `onClickOutMan` 均无 UI 入口；新实现不迁移（D17 死代码剔除）；新实现依据：`views/MyExpressView.vue`、`components/MyPostDialog.vue` 全文（无上述成员）。
- [x] **确认框取消容错**：取消寄件确认 `try/catch` 接取消（旧版无 `.catch`）；新实现依据：`views/MyExpressView.vue:139-145`。
- [x] **权限码**：旧页面全文无 `v-permission`，新实现同样不引入；旧对照 `MyExpress.vue` 全文。
- [x] **打印/导出行为**：**无**；旧 `MyExpress.vue` 全文无打印/导出/下载代码；新实现依据：`views/MyExpressView.vue`、`components/MyPostDialog.vue` 全文无打印导出入口。

---

## 九、`LI-101` 处置专节（Owner 已裁定，依据 `docs/legacy-issues.md:141`）

- [x] **LI-101-① 根路由死重定向与大小写兼容**：旧 `src/router/administrator/index.js:13` 将 `/administrator` 重定向至不存在的 `/administrator/index`；Owner 裁定：**修**；新仓落实：`src/modules/administrator/routes.ts:16-22` 重定向至 `/administrator/myParcel`，`:53-60` 为 `/administrator/MYExpress` 配置 `alias: ['/administrator/MyExpress']`；验收标准达成：`administrator-views.spec.ts`「LI-101-①」两条用例（根 redirect 精确等于 `/administrator/myParcel`；MYExpress alias 数组精确等于 `['/administrator/MyExpress']`）。
- [x] **LI-101-② `<templage>` 标签拼写错误致备注列失效**：旧 `src/views/adminitstrator/MyExpress.vue:106-109`；Owner 裁定：**修**；新仓落实：`views/MyExpressView.vue:295-301` 备注列正常 `#default` 插槽渲染，空值经 `formatCellText` 显示 `/`；验收标准达成：`administrator-views.spec.ts`「LI-101-②：备注列正常渲染」用例（有值渲染「请尽快处理」；空值渲染 `/`）。
- [x] **LI-101-③ 未注册日期组件与分页重置**：旧 `vegetableEdit.vue:80`（弹窗 `vue-datepicker-local`）、`MyParcel.vue:32,37,48,53`、`Receive.vue:44,49,60,65`、`Express.vue:44,49,60,65`、`MyReceive.vue:26,31,42,47`、`MyExpress.vue:33,38,49,54`（原生 `type="date"`）混用旧日期控件；Owner 裁定：**修**；新仓落实：6 个视图查询栏与 5 个弹窗全部改用 `el-date-picker`（`value-format="YYYY-MM-DD"`），且 `handleSearch` 与 `handleTabChange` 均 `pageNo = 1`；验收标准达成：`administrator-views.spec.ts`「LI-101-③」三类用例（6 视图无 `input[type="date"]` 且存在 `ElDatePicker`；菜系/行政寄件/我的快递/个人收件/个人寄件共 6 处「翻页后查询或切页签 pageNo 重置为 1」）。
- [x] **LI-101-④ 快递导出移除 URL 明文 `?token=`**：旧 `Express.vue:480` 与 `Receive.vue:516` `window.open` URL 直拼 `token`；Owner 裁定：**修**；新仓落实：`views/AdminReceiveView.vue:121-133` 与 `views/AdminExpressView.vue:123-135` 改 `downloadReceiveApi`/`downloadExpressApi`（`downloadAndSaveBlob`，token 走 `token` 请求头），**后端导出路径 `/express/transceiver/receive/download`、`/express/transceiver/express/download` 与查询参数（含 `pageNo`/`pageSize`）原样不变**；验收标准达成：`administrator-views.spec.ts`「LI-101-④」两条用例（`downloadReceiveApi`/`downloadExpressApi` 各被调用 1 次且参数含 `pageNo/pageSize`；`window.open` 未被调用）。
- [x] **目录拼写 `adminitstrator`**：旧目录名拼错（`adminitstrator`）；新仓模块目录为正确的 `src/modules/administrator/`，不复现旧拼写。

---

## 十、单测覆盖（任务卡 §6.4）

- [x] **`tests/unit/modules/administrator/administrator-pure.spec.ts`（30 例全通过）**：菜系表单校验与 `buildVegetablesQuery`/`buildVegetablesPayload`（含 `vageTableName` 旧键名保留断言）、`toVegetablesDatePayload`/`formatVegetablesDate` 双向转换、4 类查询参数组装（含冗余键保留与 `remark`）、`buildDownloadParams`、6 类业务载荷构造、录入/代签校验（4 项 `@NotNull` 文案逐字对齐 + 数字 0 不视为空）、5 个状态映射函数、`canOperateParcelRow`、`assignSerialNumbers`。
- [x] **`tests/unit/modules/administrator/administrator-views.spec.ts`（38 例全通过）**：路由表 7 条路径/名称/标题逐条断言 + LI-101 ①③；菜系增删改查 + 页码重置 + 校验拦截；我的快递两页签 `flag` 与字段映射 + 空值兜底；行政收件录入/代签/删除/导出 + `state=1` 禁用 + 校验拦截；行政寄件录入/核实/取消/导出 + 费用归属条件显隐；个人收件两页签 + 确认取出 + 历史页签翻页走历史接口；个人寄件两页签 + 备注列渲染（LI-101-②）+ 备注关键词 + 发起寄件 + 取消寄件。
- [x] **全部接口经 `vi.spyOn` mock**：`@/api/administrator` 20 个接口函数与 `@/api/staff` 的 `pageStaffApi`/`pageValidStaffApi` 全部 mock，不依赖真实后端（D19）。

---

## 十一、差异说明（旧源码/后端实际实现与任务卡表述不一致处）

1. **我的快递页后端接口缺失**：任务卡 §4.1.2 列 `POST /express/transceiver/myParcel/history`，但对 `D:\hf-project\oa\backend` 全量 grep `myParcel`/`transceiver` 实证该路径**不存在**（唯一映射为 `ExpressTransceiverController.java:42` 的 `express/transceiver`，其方法清单中无 `myParcel/history`）。按「接口契约零改动」与任务卡要求原样实现（`src/api/administrator/index.ts:258-262`），页面运行时将返回 404；同时旧页表格字段键与后端 VO 不符，已按 VO 修正。**已作为疑似后端缺陷上报，待 Owner 裁定（见 §十二-1）。**
2. **菜名筛选三重失效**：旧 `vegetableEdit.vue:8` 输入框无 `v-model`；`:99` 参数名 `vageTableName` 与后端读取的 `vegetablesName`（`AdminVegetablesController.java:58`）不一致；且 `AdminVegetablesMapper.xml:24-26` 的名称条件被注释。按「接口契约零改动」保留旧键名与旧行为（输入框已绑定，但筛选不生效）。**已上报（见 §十二-2）。**
3. **菜系编辑入口**：旧 `vegetableEdit.vue:217-220` `updateData()` 忽略入参，编辑态依赖 `@row-clicked`（`:221-232`）另行回填，属纯前端 UX 缺陷；新实现「编辑」按钮直接携带行数据（D17 授权前端侧修好）。
4. **收件/寄件查询冗余键**：旧 `paramData` 声明 `ownerName`/`departmentName`，而模板实际绑定 `param.owner`/`param.department`（后端 Mapper 读取后者）；新实现查询键用 `owner`/`department`，同时按「接口契约零改动」在 `DEFAULT_PARCEL_PAGE_QUERY` 中保留旧冗余键 `ownerName`/`departmentName`（恒为空串）。
5. **快递录入零校验**：旧 `validateForm` 因 `formData` 字段未声明 `rules` 而恒为 true（`validator.js:486-488`），实际零客户端校验；新实现按任务卡 §3.2 要求补纯函数校验，文案逐字对齐后端 `DefParcelInfoDto.java:17-26` 的 `@NotNull`。
6. **死代码不迁移**：旧 `MyExpress.vue` 的 `onAdd`/`onVerify`/`takeOut`/`takeOutData`/`tabIndexOut` 等与 `Express.vue` 的 `takeOutData`/`takeOut` 等均无 UI 入口（D17 死代码剔除）；其中 `onVerify` 用 `GET admin/verify` 而后端仅有 `@PostMapping("admin/verify")`，即便接线也会 405。
7. **个人收件历史页签翻页**：旧 `MyReceive.vue:309-316` 在历史页签下翻页仍请求待收接口；新实现按当前页签取数（D17 授权前端侧修好）。
8. **个人寄件「发起寄件」入口**：任务卡 §4.1.5 明确要求实现 `POST /express/transceiver/client/post`，而旧页无该按钮；新实现按任务卡新增「发起寄件」入口。
9. **「修改未确认寄件」**：任务卡 §4.1.5 提及修改/删除，旧页面仅有删除（取消寄件）入口；新实现不新增修改入口。
10. **菜系表单「菜系1 必填」**：任务卡 §3.2 要求「菜系表单校验」纯函数，旧版零校验；新实现补最小必填（菜系1），消息「菜系1不能为空」为自拟（后端 `AdminVegetables` 无校验注解），已在执行汇报中列明。
11. **`vegetablesDate` 载荷格式**：旧版发送毫秒时间戳（`util.formatTimeStamp`）；新实现保持一致，`'YYYY-MM-DD'` 按本地零点解析以对齐旧 `vue-datepicker-local` Date 对象语义（避免 UTC/本地时差）。
12. **选人交互形态**：旧收件/寄件录入用 `b-tabs` 双页签内嵌 `ValidStaffSelector` 网格；新实现按仓库统一模式改为 `OaStaffPickerDialog` 选人弹窗（`validOnly` 单选），回填字段与旧 `onUserRowClick` 完全一致（先例 `BankAccountDialog.vue:162-168`）。
13. **分页条数选择器**：旧版 `pageSize` 固定 10 且以「跳页」输入框翻页；新实现用 `OaTable` 标准分页（含每页条数选择器，仓库标准组件能力），默认仍为 10。

---

## 十二、旧系统疑似问题候选条目（只上报；按任务卡 §3.2 与用户要求，**本分支未修改** `docs/legacy-issues.md`）

1. **`POST /express/transceiver/myParcel/history` 后端不存在**：旧 `src/views/adminitstrator/MyParcel.vue:258` 调用该路径，后端全量 grep 无任何匹配；且该页表格字段键 `departmentName/ownerName/typeName/inManName/stateName/outManName`（`:177-186`）与 `ParcelReceiveVo.java:14-28` 不符。「我的快递」页在旧系统中完全不可用。
2. **菜名筛选三重失效**：旧 `vegetableEdit.vue:8`（无 `v-model`）、`:99`（`vageTableName` 与后端 `vegetablesName` 不一致，`AdminVegetablesController.java:58`）、`AdminVegetablesMapper.xml:24-26`（名称条件被注释）。
3. **菜系编辑按钮忽略入参**：旧 `vegetableEdit.vue:217-220` `updateData()` 不接收入参，编辑态依赖行点击事件回填。
4. **个人收件历史页签翻页走错接口**：旧 `MyReceive.vue:309-316`。
5. **个人寄件死代码与错误 HTTP 方法**：旧 `MyExpress.vue:424-427`（`onAdd` 无入口）、`:495-507`（`onVerify` 用 `GET admin/verify`，后端仅 POST）、`:526-543`（`takeOut` 无入口）。
6. **快递导出 URL 直拼 token**：旧 `Express.vue:480`、`Receive.vue:516`（LI-101 已裁定，本卡已落实修复）。
7. **收件/寄件查询冗余键**：旧 `Receive.vue:259-260` 与 `Express.vue:232-233` 的 `paramData` 声明 `ownerName`/`departmentName` 而模板绑定 `owner`/`department`（后端 Mapper 读取后者），属死键。
8. **旧目录名拼写**：旧 `src/views/adminitstrator/`（正确应为 `administrator`）。
