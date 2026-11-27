# 任务核对表 T-0016：阶段 3 第二层第 3 卡 —— 企业开通、企业菜单分配、地域管理、系统日历与短信配置（5 路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0016` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第二层（系统管理与流程配置管理，`D24`） |
| **任务分支** | `feat/T-0016-system-ent-config` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0016` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |
| **后端对照（只读）** | `EntController.java`、`AreaInfoController.java`、`WorkScheduleTimesController.java`、`ExceptionDaysController.java`、`SmsUserController.java`、`StmExceptionDaysServiceImpl.java`、`SmEntMapper.xml`、`SmAreaInfo.java`、`SmEnt.java`、`StmExceptionDays.java`、`WorkScheduleTimes.java`、`SmSmsUser.java`、`SmEntExtend.java` |

说明：核对表只勾选本次已对照旧前端与后端源码 `文件:行` 核实并已实现的条目。旧前端行号均基于上述基准 commit。

---

## 二、接口契约（旧源码逐条对照，`src/api/system/entConfig.ts`）

### 2.1 企业开通与企业菜单

- [x] **企业分页 `pageSmEntApi`**：`GET /sm/ent/page`，参数 `{ pageNo, pageSize, entName, deleteMark, area, provinceId, cityId }`（pageSize 旧初值 5）；旧对照 `src/views/system/open/EntGrid.vue:79-87`、`src/store/modules/system/open/index.js:16-21`；后端 `SmEntMapper.xml:57-89`（名称过滤字段为 `entName`，`fullName`/`entCode` 无过滤分支）。
- [x] **企业详情 `getSmEntInfoApi`**：`GET /sm/ent/info`，参数 `{ entId }`；旧对照 `store/modules/system/open/index.js:24-30`；后端 `EntController.java:251-254`。
- [x] **新增/修改企业 `addSmEntApi` / `updateSmEntApi`**：`POST /sm/ent/add`、`POST /sm/ent/update`，请求体 `SmEntPayload`（`logoPath` 为旧代码冗余保留项，后端 `SmEnt.java` 无该字段）；旧对照 `EntEdit.vue:333-339`、`store/open/index.js:33-40`；后端 `EntController.java:260-288,294-309`。
- [x] **启用/停用/删除企业**：`GET /sm/ent/enable|disable|delete`，参数 `{ entId }`；旧对照 `store/open/index.js:43-55`、`EntGrid.vue:285-303`；后端 `EntController.java:316-345`。
- [x] **配置企业管理员 `assignEntUserApi`**：`POST /sm/ent/assignUser`，请求体 `{ entId, loginCode }`；旧对照 `EntAdminConfig.vue:174-177`；后端 `EntController.java:57-69`（仅读取 entId 与 loginCode；`SmEntServiceImpl.java:83-149` 服务端固定 userName 与初始密码 000000 加盐）。
- [x] **重置管理员密码 `resetEntPwdApi`**：`POST /sm/ent/resetEntPwd`，请求体 `{ entId }`；旧对照 `EntGrid.vue:397-409`、`store/open/index.js:63-65`；后端 `EntController.java:75-84`。
- [x] **查询企业管理员菜单树 `listEntUserMenuApi`**：`GET /sm/ent/listUserMenu`，参数 `{ entId, entUserId }`；旧对照 `store/open/index.js:80-84`、`EntMenuConfig.vue:178-215`；后端 `EntController.java:116-132`（entId 与 entUserId 均断言非空）。
- [x] **保存企业管理员菜单 `saveEntUserMenuApi`**：`POST /sm/ent/saveEntUserMenu`，请求体 `{ entId, entUserId, menuIds }`（逗号拼接）；旧对照 `store/open/index.js:87-89`、`EntMenuConfig.vue:243-254`；后端 `EntController.java:217-238`。
- [x] **菜单树节点契约**：`menuId/menuName/menuType/menuIcon/menuUrl/perms/sort/state/subMenus[]/checked`；旧对照 `EntMenuConfig.vue:31-44`（formtTreeData：children 取 subMenus、checked 归一）。

### 2.2 地域管理

- [x] **省份列表 `listProvinceApi`**：`GET /sys/area/listProvince`；旧对照 `store/modules/system/area/index.js:16-21`、`Area.vue:114`；后端 `AreaInfoController.java:41-47`。
- [x] **下级区域 `listSubAreaApi`**：`GET /sys/area/listSubArea`，参数 `{ upAreaId }`；旧对照 `Area.vue:245`、`EntEdit.vue:357-364`；后端 `AreaInfoController.java:54-60`（入参名 `upAreaId`）。
- [x] **新增/修改区域 `saveAreaApi` / `updateAreaApi`**：`POST /sys/area/save`、`POST /sys/area/update`，请求体 `{ areaId, areaName, areaCode, upAreaId, upcode, areaLevel, sort, state }`；旧对照 `Area.vue:185-232`、`AreaEdit.vue:214-220`；后端 `AreaInfoController.java:68-93` + `SmAreaInfo.java:12-51`。
- [x] **删除区域 `removeAreaApi`**：`GET /sys/area/remove`，参数 `{ areaId }`；旧对照 `Area.vue:141-153`；后端 `AreaInfoController.java:101-107`。

### 2.3 系统工作日历与节假日调休

- [x] **当前上下班时间 `getWorkScheduleInfoApi`**：`GET /sm/workSchedule/info`（返回夏/冬令时两条）；旧对照 `SysCalendar.vue:285-313`；后端 `WorkScheduleTimesController.java:39-43`。
- [x] **指定日期排班 `getWorkScheduleTimesApi`**：`GET /sm/workSchedule/getWorkScheduleTimes`，参数 `{ date: 'yyyy-MM-dd' }`（必填，任务卡 §4.1 漏列）；旧对照 `SysCalendar.vue:315-327`；后端 `WorkScheduleTimesController.java:46-51`。
- [x] **保存上下班时间 `saveWorkScheduleApi`**：`POST /sm/workSchedule/save`，请求体为夏/冬令时两条数组 `[{ season, effectiveDate, endDate, morningStartTime, morningEndTime, afternoonStartTime, afternoonEndTime }]`；旧对照 `SysCalendar.vue:269-283`；后端 `WorkScheduleTimesController.java:24-37` + `WorkScheduleTimes.java:8-55`。
- [x] **当年节假日 `getThisYearFestivalApi`**：`GET /sm/exceptionDays/get/thisYear/festival`；旧对照 `SysCalendar.vue:371-381`；后端 `ExceptionDaysController.java:140-155`。
- [x] **当年周末调休上班 `getThisYearWeekendWorkDayApi`**：`GET /sm/exceptionDays/get/thisYear/weekendWorkDay`；旧对照 `SysCalendar.vue:383-393`；后端 `ExceptionDaysController.java:161-175`。
- [x] **保存节假日 `saveFestivalApi`**：`POST /sm/exceptionDays/save/festival`，单对象 `{ year, date, note }`；旧对照 `SysCalendar.vue:555-576`；后端 `ExceptionDaysController.java:52-55` + `StmExceptionDays.java:9-32`（`StmExceptionDaysServiceImpl.java:79-93` 按日期先删后插，重复保存幂等）。
- [x] **保存周末调休上班 `saveWeekendWorkDayApi`**：`POST /sm/exceptionDays/save/weekendWorkDay`，单对象同上；旧对照 `SysCalendar.vue:567-571`；后端 `ExceptionDaysController.java:60-63`。

### 2.4 短信配置与选人

- [x] **短信类型字典 `getSmsTypeDictApi`**：`GET /sm/dict/getDictValByKeyCode`，参数 `{ keyCode: 'smsType' }`（复用 `src/api/sys/dict.ts` 既有函数薄封装）；旧对照 `Sms.vue:205`；后端 `SysDictController.java:55`。
- [x] **所在大区字典 `getEntAreaDictApi`**：同路径 `{ keyCode: 'area' }`；旧对照 `EntEdit.vue:248`。
- [x] **短信配置分页 `pageSmsUserApi`**：`GET /sm/sms/page`，参数 `{ pageNo, pageSize, userName, smsType }`；旧对照 `Sms.vue:245-263`；后端 `SmsUserController.java:95-98`。
- [x] **新增短信配置 `addSmsUserApi`**：`POST /sm/sms/add`，请求体 `{ userId, staffName, smsType }`（staffName 为旧代码冗余保留项，后端 `SmSmsUser` 无该字段）；旧对照 `Sms.vue:396-401`；后端 `SmsUserController.java:45-71`。
- [x] **删除短信配置 `deleteSmsUserApi`**：`POST /sm/sms/delete`，请求体为 `seqId` 数组；旧对照 `Sms.vue:372-380,300-311`（`util.checkBatchOption` 的 idName='seqId'）；后端 `SmsUserController.java:80-90`（`List<Long> seqIds`）。
- [x] **选人分页 `pageSmsStaffApi`**：`GET /staff/base/page`，默认参数 `{ hasMobile: 1, state: 1, hasUser: 1, deleteMark: 0, pageNo, pageSize: 5, staffName }`（复用 `src/api/staff` 既有函数）；旧对照 `src/views/processEntrust/UserGrid.vue:51-58,145-166`；后端 `StaffHandler.java:72-88`。

### 2.5 任务卡与实测契约差异（9 处，一律按「旧前端 + 后端」实测实现）

> 任务卡 §4.1 头要求「严格对齐旧前端 `src/store/modules/system/` 与后端 Controller」，`AGENTS.md` §6 要求「接口契约零改动（路径/参数/字段名与旧页面严格一致）」。下列差异均以只读核实的旧调用点与后端 Controller 为准，并在执行汇报中上报：

- [x] ① `listSubArea` 参数：任务卡 `{ parentId }` → 实测 `{ upAreaId }`（旧 `Area.vue:245`；后端 `AreaInfoController.java:55`）。
- [x] ② `assignUser` 请求体：任务卡 `{ entId, loginName, userName, password }` → 实测 `{ entId, loginCode }`（旧 `EntAdminConfig.vue:174-177`；后端 `EntController.java:59-68`）；`LI-075` 的默认账号/姓名规则以纯函数落在弹窗预填与提示上。
- [x] ③ `listUserMenu` 参数：任务卡 `{ userId }` → 实测 `{ entId, entUserId }`（旧 `store/open/index.js:80-84`；后端 `EntController.java:117-122`）。
- [x] ④ `saveEntUserMenu` 请求体：任务卡 `{ userId, menuIds }` → 实测 `{ entId, entUserId, menuIds }`（旧 `store/open/index.js:87-89`；后端 `EntController.java:219-235`）。
- [x] ⑤ `resetEntPwd` 请求体：任务卡 `{ entId, entUserId }` → 实测 `{ entId }`（旧 `EntGrid.vue:403`；后端 `EntController.java:77-81`）。
- [x] ⑥ `ent/page` 参数：任务卡 `{ fullName, entCode }` → 实测 `{ entName, deleteMark, area, provinceId, cityId }`（旧 `EntGrid.vue:79-87`；`SmEntMapper.xml:84-86`）。
- [x] ⑦ `workSchedule/save` 请求体：任务卡 `{ onDutyTime, offDutyTime, effectiveDate, endDate }` → 实测夏/冬令时两条数组（旧 `SysCalendar.vue:269-283`；后端 `WorkScheduleTimesController.java:24-26`）。
- [x] ⑧ `exceptionDays/save/*` 请求体：任务卡 `Array<{date,note}>` → 实测单对象 `{ year, date, note }`（旧 `SysCalendar.vue:555-561`；后端 `ExceptionDaysController.java:52-62`）。
- [x] ⑨ `sms/add` 请求体：任务卡 `{ userId, userName, phone, smsType }` → 实测 `{ userId, staffName, smsType }`（旧 `Sms.vue:396-401`；后端 `SmSmsUser.java` 无 userName/phone 字段）。

### 2.6 其他裁定

- [x] `getWorkScheduleTimes` 必须传 `date`（后端 `@RequestParam("date")`；任务卡漏列）。
- [x] 上下班时间按任务卡 §3.2 格式化为 `HH:mm:00`（旧传 `HH:mm`；后端该列仅字符串存储、全仓无解析方，格式升级安全）。
- [x] 地域保存字段采用旧 `{ areaId, areaCode, areaName, areaLevel, upAreaId, upcode, sort, state }`（任务卡的 `parentId/levelType/shortName` 与 `SmAreaInfo.java` 域对象不符）。
- [x] 设计令牌使用既有 `--red*` / `--green*` 系列（任务卡写的 `var(--oa-color-danger)`/`var(--oa-color-success)` 在 `src/styles/tokens.scss` 中不存在，且不得改公共层）。
- [x] 企业编辑必填项按旧规则：`fullName/shortName/provinceId/cityId/area/sort`（任务卡称 `address/telPhone/contacter` 必填与旧 `EntEdit.vue:97-183`、后端 `EntController.java:366-369` 不符）。
- [x] 分页条数原样保留旧值：企业列表 5、短信 10、选人 5。

---

## 三、纯函数（`src/modules/system/ent-config/composables/entConfigPure.ts`）

> D18 行数门禁说明：日历与排班相关纯函数因单文件 400 行上限抽取至
> `composables/entConfigCalendarPure.ts`（对齐 T-0015 的同类先例），由 `entConfigPure.ts`
> 再导出，业务侧导入路径不变；视图模型接口统一下沉至 `types.ts`。

- [x] **`validateEntForm`**：6 个必填项与提示文案对照旧 `EntEdit.vue:97-183` 的 rules/ruleTexts 与校验顺序；`sort` 必填且 ≥ 0。
- [x] **`isValidWebSiteUrl`（LI-075）**：正则原样取旧 `validator.js:48`；选填语义（空串放行、非空才校验）。
- [x] **`buildEntPayload`**：state 布尔转 0/1、sort 转数字、新增态不回空 entId、字段原样透射（含 logoPath 冗余项）。
- [x] **`buildDefaultAdminLoginName` / `buildDefaultAdminUserName`（LI-075）**：`${shortName}_admin` / `${shortName}管理员`。
- [x] **`canAssignEntAccount` / `canResetEntPwd` / `canAssignEntMenu` / `getEntStateText`**：对照旧 `EntGrid.vue:22,31-32,433-443`；入参用弱类型 `EntRowLike`（el-table 插槽行 `DefaultRow` 无法赋给含必填字段的契约类型，对齐 `role-auth/components/UserSelectGrid.vue:146` 既有写法）。
- [x] **`buildEntMenuTreeData`**：children 取 subMenus、checked 归一、深层递归。
- [x] **`collectEntMenuLeafCheckedKeys`（退回修复项）**：仅收 `checked === true` 的**叶子**节点 menuId 作为 el-tree `default-checked-keys`——el-tree 不读节点数据上的 `checked`（只认 `default-checked-keys`/`setCheckedKeys`，element-plus `tree-store.mjs:90-97`）；且父子联动下父键会经 `setChecked(true, deep)` 强制全选子节点（`node.mjs:264-298`），故只收叶子，父节点全选/半选由 el-tree 经 `reInitChecked` 向上自动计算（`node.mjs:295-297`）。
- [x] **`collectCheckedMenuIds`**：树数据勾选态收集（`EntMenuConfig.vue:233-236` 语义）；实际保存走 el-tree 实例 `getCheckedNodes()+getHalfCheckedNodes()` 去重拼接（el-tree 勾选不回写 data，见第五节 EntMenuConfigView 说明），本函数作为树数据口径的等价实现并纳入单测。
- [x] **`buildAreaTreeData` / `createAreaFormModel` / `validateAreaForm` / `resolveAreaLevel` / `buildAreaSavePayload`**：复刻旧 `Area.vue:30-40,185-199` 与 `AreaEdit.vue:59-96,200-221` 的上级推导与等级规则。
- [x] **`getWeekdayLabels` / `toDateKey` / `getWeekdayOf` / `buildYearMonths`**（`entConfigCalendarPure.ts`）：全年 12 个月网格、周日为首日、邻月补位、本地时区日期键。
- [x] **`mergeExceptionDays` / `buildCalendarDayState`**（`entConfigCalendarPure.ts`）：节假日 > 调休上班 > 周末 > 工作日四态优先级与 note 透传（LI-076）。
- [x] **`getSeasonText` / `buildClockTimeOptions`**（`entConfigCalendarPure.ts`）：对照旧 `SysCalendar.vue:321-325,339-354`。
- [x] **`formatMonthDay` / `formatWorkTime`**（`entConfigCalendarPure.ts`）：MM-dd 归一与 `HH:mm:00` 格式化（任务卡 §3.2）。
- [x] **`splitWorkScheduleInfo` / `validateWorkScheduleSeasonForm` / `validateWorkScheduleForms` / `buildWorkScheduleSavePayload`（LI-076）**（`entConfigCalendarPure.ts`）：10 字段必填、夏/冬令时拆分与保存载荷。
- [x] **`createSmsFormModel` / `validateSmsForm` / `buildSmsAddPayload`**：对照旧 `Sms.vue:103-121,382-407`。
- [x] **`toggleSeqIdSelection` / `isSeqIdSelected` / `collectSmsSeqIds` / `checkSmsBatchOption`（LI-076）**：一律以主键 `seqId` 为唯一标识，修复旧 `Sms.vue:338-370` 按 userId 维护选中态的冲突。
- [x] **`getTotalPages` / `isGoPageOk`**：分页工具（对照旧各页 isGoOk）。

---

## 四、可复用组件（`src/modules/system/ent-config/components/`）

- [x] **`EntEditDialog.vue`**：企业新增/编辑全表单（全称/简称/联系电话/联系人/邮箱/大区字典/省市二级联动/详细地址/LOGO 上传与预览/官方网站/公司简介/排序/是否启用）；**LI-075**：`webSite` 选填仅非空校验 URL（旧 `EntEdit.vue:167-173` 误配 required）；编辑态打开即有 `provinceId` 时立即 `listSubAreaApi` 加载城市并回填（旧 `EntEdit.vue:285` 漏加载）；LOGO 上传走 `uploadAttachmentApi`（accept jpg/png/gif），预览走 `buildFileUrlById`。
- [x] **`EntAdminConfigDialog.vue`**：管理员账号输入与提交；**LI-075**：标题修复 `formFields.shortName` 取值（旧 `EntAdminConfig.vue:68-69` 误写 `this.formatField.shortName`）；未设置管理员时账号预填 `${shortName}_admin` 并展示默认姓名提示。
- [x] **`AreaEditDialog.vue`**：区域名称(必填)/区域编码/排序/是否启用；标题按顶级/子级区分（旧 `Area.vue:133-137`）；上级与等级由 `buildAreaSavePayload` 推导。
- [x] **`WorkScheduleDialog.vue`**：夏令时/冬令时双列排班表单；**LI-076**：10 字段必填校验、取消按钮仅关闭不保存（旧 `SysCalendar.vue:9` 绑定未定义的 `onCancel`）、保存走 `saveWorkScheduleApi`；时间下拉 `buildClockTimeOptions`，日期 `value-format="MM-dd"`。
- [x] **`SmsStaffSelectDialog.vue`**：选人弹窗（姓名查询/表格/分页跳转，`pageSmsStaffApi`，pageSize 5），行点击回传员工。
- [x] **`SystemCalendarDayDialog.vue`**：「设置日期」弹窗（D18 400 行门禁下从 SystemCalendarView 抽出的唯一新增件）：日期只读、日期类别 radio（默认值按当前态推导）、备注回显；「取消」仅关闭；「取消设置」仅对本次会话新增条目可用，已持久化条目禁用并明示后端未提供删除接口。

---

## 五、视图（`src/modules/system/ent-config/views/`）

- [x] **`EntOpenView.vue`（`/system/open`）**：查询（企业名称/省份/城市/启用状态）；列 全称/简称/大区/省份/城市/地址/排序/启用状态/企业管理员账号/平台管理员账号/操作；工具栏 添加/刷新；行内 编辑、停用(state==1)/启用(state==0)、删除、分配账号、重置密码、分配菜单（跳 `/system/entmenu?entId=&entUserId=`）；确认与成功文案对照旧 `EntGrid.vue:266-409`；pageSize 5。
- [x] **`EntMenuConfigView.vue`（`/system/entmenu`）**：返回按钮回 `/system/open`；企业与管理员信息（`getSmEntInfoApi`）；el-tree（node-key menuId、show-checkbox）加载 `listEntUserMenuApi({ entId, entUserId })`，并以 `:default-checked-keys="collectEntMenuLeafCheckedKeys(tree)"` 回显已授权勾选态（仅叶子键，父态由 el-tree 自动计算）；保存/全部展开/全部折叠/刷新；**LI-075**：展开折叠只切换当前已加载树节点（经 el-tree store 节点集合），严禁调用废弃的 `listEntRoleMenu`；保存收集全选+半选 menuIds 逗号拼接（el-tree 勾选状态不回写 data，故经 `getCheckedNodes()+getHalfCheckedNodes()` 收集后 Set 去重；纯函数 `collectCheckedMenuIds` 为树数据口径的等价实现）；无 `entUserId` 或树为空时提示「系统菜单【未获取到企业管理员用户】」并禁用操作。
- [x] **`SystemAreaView.vue`（`/system/area`）**：添加顶级/添加子级/编辑/删除/刷新；el-tree 懒加载：首层 load 挂「系统区域」根节点（依据 element-plus `tree-store.mjs:27-33`，lazy 模式首层 `resolve` 结果即顶层数据），根节点默认展开后按 `areaId` 懒加载省份，省份节点再按 `areaId` 懒加载下级（`listSubAreaApi`）；删除确认与保存后重载（递增 treeKey 重建）；根节点无 areaId 点击不选中；空数据时根节点标题「区域管理【尚未配置】」。
- [x] **`SystemCalendarView.vue`（`/system/sysCalendar`，含别名 `/system/calendar`）**：见第六节 LI-076 规格。
- [x] **`SystemSmsView.vue`（`/system/sms`）**：查询（短信类型字典/姓名）；列 多选/姓名/短信类型/部门/操作；工具栏 添加/批量删除；新增弹窗（员工选择 + 短信类型）；**LI-076**：勾选/删除/批量删除一律以 `seqId` 为唯一标识；删除确认、批量删除后回第 1 页并清空选中。

---

## 六、LI-075 / LI-076 已裁定修复项落实

### 6.1 LI-075（企业开通网址校验、编辑城市下拉回填、管理员账号前缀与企业菜单折叠）

- [x] `EntEditDialog.vue` 中 `webSite`（官方网站）为选填项：为空直接放行，仅非空时校验 URL 格式（正则原样取旧 `validator.js:48`）。
- [x] 打开编辑弹窗且存在 `provinceId` 时，立即调用 `listSubAreaApi({ upAreaId: provinceId })` 加载城市下拉选项并正确回填 `cityId`（旧 `EntEdit.vue:285` 编辑回填时未触发加载）。
- [x] `EntAdminConfigDialog.vue` 打开时若未设置管理员，默认将账号设为 `${formFields.shortName || ''}_admin`、姓名设为 `${formFields.shortName || ''}管理员`（纯函数 `buildDefaultAdminLoginName` / `buildDefaultAdminUserName`；修复旧代码 `this.formatField.shortName` 属性名笔误导致的标题与账号前缀缺失）。
- [x] `EntMenuConfigView.vue`（`/system/entmenu?entUserId=...`）点击「全部展开 / 全部折叠」时直接切换当前已加载的 `listEntUserMenu` 树节点展开状态（经 el-tree store 节点集合 expand/collapse），严禁调用废弃的 `listEntRoleMenu` 接口；点击「返回」跳回 `/system/open`。

### 6.2 LI-076（系统日历响应式令牌渲染、取消动作与短信配置按 seqId 勾选）

- [x] `SystemCalendarView.vue` 严禁使用 `document.getElementById` 操作 DOM，严禁出现 `#F56C6C` / `#00a67c` 等硬编码色值（遵守 D18 颜色门禁）：旧 `SysCalendar.vue:430-482` 的 DOM 上色写法整体废弃，改用响应式状态 + 设计令牌渲染全年 12 个月日历网格及每日备注 `note`（节假日 `var(--red-light-9)`/`var(--red)`，调休上班 `var(--green-light-9)`/`var(--green)`，周末 `var(--muted)`）。
- [x] 支持点击工作日添加/取消节假日、点击周末添加/取消调休上班：点击任一日打开「设置日期」弹窗（日期类别 + 备注），确定写入工作副本；「取消」仅关闭弹窗（补齐旧 `SysCalendar.vue:9` 绑定未定义 `onCancel` 的缺陷）；「取消设置」仅对本次会话新增条目可用（后端未提供删除接口，见第八节候选 1）。
- [x] 点击「保存设置」分别调用 `save/festival` 与 `save/weekendWorkDay`（对工作副本中全部节假日与调休上班逐条保存；后端为按日期先删后插的单对象契约，重复保存幂等），成功后重新拉取并刷新。
- [x] 上下班时间弹窗（`WorkScheduleDialog.vue`）补齐 10 字段必填校验与关闭取消逻辑。
- [x] `SystemSmsView.vue` 表格行勾选与删除/批量删除必须以主键 `seqId` 作为唯一标识（纯函数 `toggleSeqIdSelection` / `isSeqIdSelected` / `collectSmsSeqIds`；修复旧 `Sms.vue:338-370` 按 `userId` 维护选中态导致同一用户多条短信配置勾选冲突的 bug）。

---

## 七、路由注册与并发隔离

- [x] **`src/modules/system/ent-config/routes.ts`**：导出 `systemEntConfigRoutes`（5 条，路径/名称/标题对照旧 `src/router/system/index.js:134-176`）：`system/open`→`SystemOpenEnt`、`system/entmenu`→`SystemEntMenu`、`system/area`→`SystemArea`、`system/sysCalendar`→`SystemCalendar`（`alias: ['/system/calendar']` 兼容历史书签）、`system/sms`→`SystemSms`。
- [x] **`src/app/router.ts`**：仅新增 1 行 `import { systemEntConfigRoutes } from '@/modules/system/ent-config/routes'` 与 1 行 `...systemEntConfigRoutes`（展开于 AppShell children 内兜底路由之前）。
- [x] **`/system/entmenu` 免授权**：命中旧 `Constant.js:46` 的 `ignoreAuthPage` 白名单，新仓 `src/core/permission/whitelist.ts:28` 已含该路径，路由 meta 无需 `skipMenuAuth`。
- [x] **并发零冲突**：未修改 `docs/migration-ledger.md`、`docs/legacy-issues.md`、`src/api/index.ts`、`src/core/`、`src/components/`、`src/flow/`、`src/styles/`、`src/modules/system/` 其他模块目录（`user/`、`role-auth/`、`dict/`、`menu/`、`org/`、`audit-bid/` 等）及 `docs/tasks/` 既有任务卡。

---

## 八、机器门禁与测试验证

- [x] **`tests/unit/modules/system/ent-config-pure.spec.ts`**（81 用例全过）：覆盖企业表单校验（含选填 `webSite` 三态）、管理员默认名生成、日历 12 个月网格与节假/调休/周末合并、上下班必填校验与 `HH:mm:00` 格式化、`seqId` 多选去重与切换、地域上级/等级推导、菜单叶子勾选键收集（`collectEntMenuLeafCheckedKeys`，含父键不收/空值/深层递归）、分页工具等纯函数。
- [x] **`tests/unit/modules/system/ent-config-views.spec.ts`**（54 用例全过）：覆盖企业开通增删改启停用、管理员配置与密码重置、企业菜单分配（**含 default-checked-keys 回显真实勾选态：全选 [11]、半选父 [1]，保存提交 `menuIds: '11,1'` 且不含未勾选的 12/2，未对树方法做任何 spy 伪造**）、地域省市区树增删改、系统日历节假日/调休切换与排班保存（含日期格无 style 属性的 DOM 上色禁用断言）、短信配置增删查全链路与按 `seqId` 勾选去重（同一 userId 多条互不干扰）。
- [x] **D18 门禁实跑**（worktree 内逐条执行，退出码全部为 0）：`pnpm typecheck` 0 / `pnpm lint` 0 / `pnpm format:check` 0 / `pnpm check:colors` 0（扫描 198 个文件无硬编码色值）/ `pnpm test:unit` 0（全仓 52 个文件 625 项通过，其中本卡 135 项）/ `pnpm build` 0 / `pnpm verify` 0。
- [x] **行数门禁实测**：本卡全部 `.vue`/`.ts` 源文件 ≤ 400 行（最大 `EntOpenView.vue` 354 行；ESLint `max-lines` 跳过空行注释后更低）。
- [x] **零违规**：无页面直调 axios、无硬编码色值、无 `eslint-disable`、无修改 ESLint/颜色检查规则或排除清单。
- [x] **`src/components.d.ts` 未变更**（`pnpm build` 后 `git status` 确认未重新生成新增声明）。

---

## 九、本次迁移的旧代码疑似问题候选（只登记不擅改，供 Owner 裁定）

1. **后端未提供节假日/调休删除接口**：`ExceptionDaysController.java:86-89` 的 `remove` 为空实现（直接 return null），`stm_exception_days` 已持久化的条目无法真正取消，只能切换类别或改备注。新前端「取消设置」仅对本次会话新增条目生效，并在弹窗内明示。
2. `SysCalendar.vue:9` 绑定未定义的 `@cancel="onCancel"`；`:164` `calendarData` 恒为空导致节假日备注不显示（均属 LI-076 已裁定项，新实现不再复现）。
3. `EntGrid.vue:367-382` `getEntAddress` 方法在模板中无引用（死代码），且表格「地址」列仅展示 `entAddress`，与该方法拼接省市区的语义不一致。
4. `EntEdit.vue:15,19,23` 联系电话/联系人/邮箱占位文案写「选填」，但 `EntGrid.vue` 无对应列；旧 `EntEdit.vue:69` 官方网站输入框 `id` 重复使用 `input_email`（DOM id 冲突）。
5. `Sms.vue:300-311` 批量删除把 `selectLists`（整行对象数组）交给 `util.checkBatchOption` 后仅取 `seqId`，中间态冗余；`Sms.vue:207` `smsTypeList` 未随弹窗关闭重置。
6. `store/modules/system/open/index.js:24-30` `getSmEnt` 查询企业详情后写入 `smEnt`，但企业开通页未使用该 action（死代码）；`store/modules/system/area/index.js:8-11` state 中 `smMenuTreeList`/`smMenu` 与地域模块无关（复制粘贴残留）。
7. `Area.vue:188` `if(this.addType == 'top' && !area.upAreaId)` 中 `upAreaId` 初值为 -1（truthy），该分支实际不可达，顶级新增依赖后续 `< 0` 回填分支兜底。
8. `EntMenuConfig.vue:105` watch `'smEnt.roleId'` 与 `:135-176,257-295,302-329` 的角色菜单方法（`loadDataByRoleId`/`onSaveByRoleId`/`onCollapsed` 误调 `listEntRoleMenu`）为废弃死代码（LI-075 已裁定不迁）。

## 十、任务卡文件清单偏差说明（D18 门禁迫使的抽取，共 2 项）

| 任务卡清单 | 实际落地 | 原因 |
|---|---|---|
| `composables/entConfigPure.ts` 单一纯函数文件 | 增加 `composables/entConfigCalendarPure.ts`（日历与排班纯函数），由 `entConfigPure.ts` 再导出，导入路径不变 | 单文件有效行数 476 > 400（D18 `max-lines`），无法在不加 `eslint-disable` 的前提下通过；对齐 T-0015 同类先例 |
| `views/SystemCalendarView.vue` 单文件承载日历页 | 增加 `components/SystemCalendarDayDialog.vue`（「设置日期」弹窗） | 同上，日历视图 + 弹窗合并后超 400 行 |

其余文件与任务卡 §3.2 清单逐一对应，无增删。
