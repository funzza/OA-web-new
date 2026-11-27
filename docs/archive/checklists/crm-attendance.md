# 任务核对表 T-0023：阶段 3 第三层第 4 卡 —— 考勤与假期管理（12 条路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0023` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第三层（各业务域顶层管理列表与台账页，`D24`） |
| **任务分支** | `feat/T-0023-crm-attendance` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0023` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误；三个目标目录工作树干净） |
| **后端对照（只读）** | `staff/controller/HolController.java`、`sys/controller/ManuallyUsedVacationController.java`、`rpt/controller/AttenRecordController.java`、`rpt/service/impl/StmAttenRecordServiceImpl.java`、`attendance/controller/AttendanceHandle.java`、`attendance/dto/AttendanceOverviewVo.java`、`attendance/dto/CheckinDayDataVo.java`、`common/pageHelp/MyPageHelp.java`、`busi/controller/HolidayController.java`、`busi/controller/ResumptionFromLeaveController.java`、`staff/domain/StmHolidayRecord.java`、`staff/dto/HolidayRecordExtend.java`、`rpt/domain/StmAttenRecord.java`、`sys/domain/ManuallyUsedVacation.java`、`resources/mapper/busi/StmHolidayMapper.xml`、`resources/mapper/staff/StmHolidayRecordMapper.xml`、`resources/mapper/sys/ManuallyUsedVacationMapper.xml` |

说明：核对表只勾选本次已对照旧前端与后端源码 `文件:行` 核实并已实现的条目。旧前端行号均基于上述基准 commit。**任务卡 §3 与旧源码实测存在大量差异（路径/字段/能力），一律以「旧前端调用点 + 后端 Controller」实测为准，差异全部登记于第七节并在执行汇报中上报 Owner**（同 T-0016 核对表 §2.5 先例；依据 AGENTS.md §6「接口契约零改动」与 worker 角色卡第二步「先读源码再写代码」）。

---

## 二、路由迁移（12 条，`src/modules/crm-attendance/routes.ts` → `src/app/router.ts`）

- [x] **`/crm/vacation`**（`CrmVacationQuery`，假期查询）→ `views/CrmVacationQueryView.vue`；旧 `src/router/crm/index.js:79-86`（name `vacation`，meta.label 假期查询）。
- [x] **`/crm/vacationedit`**（`CrmVacationEdit`，加班评优假录入）→ `views/CrmVacationEditView.vue`；旧 `router/crm/index.js:87-95`。
- [x] **`/crm/attenRecord`**（`CrmAttenRecord`，未打卡记录）→ `views/CrmAttenRecordView.vue`；旧 `router/crm/index.js:96-103`。
- [x] **`/crm/expatriateVacationEdit`**（`CrmExpatriateVacationEdit`，外派调休假录入）→ `views/CrmExpatriateVacationEditView.vue`；旧 `router/crm/index.js:112-119`。
- [x] **`/crm/usedVacationEdit`**（`CrmUsedVacationEdit`，已休假期录入）→ `views/CrmUsedVacationEditView.vue`；旧 `router/crm/index.js:120-127`。
- [x] **`/crm/AttendanceMange`**（`CrmAttendanceManage`，考勤记录管理，**别名 `/crm/attendanceManage`**）→ `views/CrmAttendanceManageView.vue`；旧 `router/crm/index.js:128-135`（台账第 390 行已注明含别名）。
- [x] **`/vacation`**（`VacationRoot`，考勤管理）→ 路由级 `redirect: '/vacation/MyVacation'`（**修复 LI-096 死重定向**；旧 `src/router/vacation/index.js:7-9` 指向不存在的 `/vacation/index`）。
- [x] **`/vacation/MyVacation`**（`VacationMyVacation`，我的假期）→ `views/MyVacationView.vue`；旧 `router/vacation/index.js:17-24`。
- [x] **`/vacation/LeaveRecord`**（`VacationLeaveRecord`，我的休假记录）→ `views/LeaveRecordView.vue`；旧 `router/vacation/index.js:25-32`。
- [x] **`/vacation/MyAttendance`**（`VacationMyAttendance`，我的考勤打卡记录）→ `views/MyAttendanceView.vue`；旧 `router/vacation/index.js:33-40`。
- [x] **`/attendance`**（`AttendanceRoot`，考勤管理）→ 路由级 `redirect: '/attendance/index'`；旧 `src/router/attendance/index.js:3-10`。
- [x] **`/attendance/index`**（`AttendanceIndex`，考勤）→ `views/AttendanceIndexView.vue`；旧 `router/attendance/index.js:14-21`，旧组件 `src/views/attendance/Index.vue`（18 行占位「我是attendance页面」）。

> 路由全部以相对路径挂 `src/app/router.ts` 的 AppShell 子级（对齐 T-0014~T-0019 模式）；`/crm` 父路由（redirect /crm/staff）归 T-0022，本卡不注册，零冲突。`/crm/AttendanceMange` 大小写混写依赖 `sensitive:false`（router.ts:202 已配置，LI-043/D15），别名显式注册。

---

## 三、接口契约（旧源码逐条对照，落 `src/api/crm/attendance.ts`，线级类型落 `attendanceTypes.ts`）

### 3.1 假期查询（`/crm/vacation`，旧 `src/views/crm/staff/Vacation.vue`）

- [x] **5 个 Tab 假期余额分页**：`GET /staff/hol/annualVacation`（:666）、`/staff/hol/expatriateVacation`（:679）、`/staff/hol/workVacation`（:691）、`/staff/hol/awardVacation`（:703）、`/staff/hol/monthlyVacation`（:713）；参数 `{ pageNo: 1, pageSize: 10, staffName, orgName }`（paramData :184-187；onSearch :380-381 注入 staffName/orgName）；响应读 `res.data`（PageInfo）与 `res.data.list`。后端 `HolController.java:317-338/357-383/402-423/442-476/495-518`（PageHelper `PageInfo`：`list/total/pageNum/pageSize/pages`）。
- [x] **启用年假**：`GET /staff/hol/enableAnnualVacation`，参数 `{ staffId }`（:741-743）；后端 `HolController.java:871-885`（`haveAnnualVacation=1` 并按工龄重置 `workYearHoliday`）。
- [x] **停用年假**：`GET /staff/hol/disableAnnualVaction`，参数 `{ staffId }`（:727-729）；后端 `HolController.java:855-869`。**后端映射拼写为 `disableAnnualVaction`（漏 n），与旧前端一致，严禁"纠正"**。
- [x] **按 Tab 导出（5 个）**：`GET /staff/hol/annualVacationDown|expatriateVacationDown|workVacationDown|awardVacationDown|monthlyVacationDown`（:639-651，旧 `window.open` + 明文 token query，**不带 staffName/orgName**）；后端 `HolController.java:340-354/385-399/425-439/478-493/520-574`（EasyExcel 写 `.xls`，`Content-disposition: filename*=utf-8''`）。新实现统一走 `downloadAndSaveBlob`（`token` 请求头，LI-015/D17 已裁定），**参数与旧页一致（仅 token，无筛选）**。
- [x] **表格列**（:270-278，5 Tab 共用）：`serialNumber` 序号（后端 `setSerialNumber(i+1)`，`HolController.java:625`）、`staffName` 姓名、`orgName` 所属部门、`total` 可休、`used` 已休、`residue` 剩余、`operation` 操作（**仅 flag===1 工龄年假表渲染**：启用 `v-if haveAnnualVacation===0`（:44）、停用 `v-if haveAnnualVacation===1`（:45）；flag 2-5 该列空白，:71-72/:96-97/:121-122/:146-147）。
- [x] **查询区**：仅 `staffName` 姓名 + `orgName` 部门两个文本框（:6-16、:260-261，回车触发查询）；**无 year/orgId/state/日期筛选**（任务卡 §3.1 与此不符，见第七节）。
- [x] **分页**：每 Tab 独立分页状态（旧 :49-66 等）；页码跳转由 OaTable 内建 jumper 承担（新仓标准组件，功能等价），组合内 `jumpPage`/`isPageJumpOk` 保留并配单测。
- [x] **旧代码不迁移项**（死代码，只在核对表登记）：整套弹窗/表单机制（`formData` :189-219、`showModal` :263-268、`onOk` :578-605 等无模板入口）、`rowClicked` 回填不可见 form（:550-561）、`StaffGrid` 导入注册未使用（:183/:325-327）、`getCurPage` case 5 缺 break（:437-439）、`isGoOk` flag=5 比较对象写错（:355，月休假跳转按钮恒 disabled）。

### 3.2 三类假期录入页（旧 `VacationEdit.vue` 538 行 / `ExpatriateVacationEdit.vue` 424 行 / `usedVacationEdit.vue` 416 行）

三页结构同构（b-tabs「假期信息/选择员工」+ staff-grid 选人 + validateForm），抽离共用 composable（`useVacationRecordEntry`）与弹窗组件（`VacationRecordFormDialog`）：

- [x] **加班评优假分页**：`GET /staff/hol/listRecordWorkAward`，参数 `holParam` 全量 `{ pageNo:1, pageSize:10, staffName, orgName, holType, startTime:'', endTime:'', beginDate, endDate }`（VacationEdit.vue:152-162、:491；**startTime/endTime 为 UI 无绑定的死参数，按契约零改动原样发送**）；后端 `HolController.java:257-261` + `StmHolidayRecordMapper.xml`（`hol_type IN (0,1)`、staffName/orgName like）。
- [x] **外派调休假分页**：`GET /staff/hol/listRecordExpatriate`，参数 `{ pageNo, pageSize, staffName, orgName, holType:'', startTime:'', endTime:'', holDay }`（ExpatriateVacationEdit.vue:116-125、:409；holDay 精确匹配）；后端 `HolController.java:299-303`。
- [x] **保存/修改（两页假期录入共用）**：`POST /staff/hol/saveRecord`，body `{ seqId?, staffId, staffName, holDay, holType, remark, cutOffDate }`（VacationEdit.vue:426-431/:438；ExpatriateVacationEdit.vue:386；`cutOffDate` 先转毫秒时间戳 :431）；`seqId` 非空走后端 update 分支；`holType==2` 时后端唯一性校验（重复返回「添加用户已存在外派调休假记录，不允许重复添加」，`HolController.java:184-192`）。
- [x] **删除（共用）**：`POST /staff/hol/removeRecord`，body 为整行对象（VacationEdit.vue:375/:379；ExpatriateVacationEdit.vue:333）；后端逻辑删除 `HolController.java:305-313`。
- [x] **导出（仅加班评优假页）**：`GET /staff/hol/workAwardRecordDown`（VacationEdit.vue:518-520，旧 token URL + holParam 序列化）；后端 `HolController.java:264-296`。
- [x] **已休假期三件套**：`POST /mUsedVacation/getInfo`（usedVacationEdit.vue:372，参数 `{ pageNo, pageSize, staffName, orgName, holidayType }`，**旧调用无前导斜杠，新实现统一带 `/`**）、`POST /mUsedVacation/save`（:355，body `{ seqId?, staffId, staffName, holidayDays, holidayType, note }`，多带 staffName 为旧冗余保留项）、`POST /mUsedVacation/remove`（:402，整行对象）；后端 `ManuallyUsedVacationController.java:34-63/71-81/83-102`（save 按 staffId+holidayType 查重）。
- [x] **选人**：三页弹窗均复用现有 `OaStaffPickerDialog`（`validOnly` 对齐旧 ValidStaffSelector 的 `GET /staff/base/valid/page`，`store/modules/crm/staff/index.js:21-26`），不新建选人组件。
- [x] **加班评优假表格列**（VacationEdit.vue:249-260）：序号（JS i+1 :496-497）、姓名、所属部门、休假类型、休假天数(天)、备注、编辑人、编辑时间、有效截止日期（**cutOffDate 为空时展示 `editDate` 当年 + '-12-31'**，:499-503，迁移保留该展示规则）、操作（编辑 :363-372、删除 :373-385）。
- [x] **外派调休假表格列**（ExpatriateVacationEdit.vue:208-217）：序号、姓名、所属项目（实为部门全称，标签保留旧文案）、休假天数(天)（**负数红色**，slot :44-46）、备注、编辑人（null 时后端兜底「系统管理员」，`StmHolidayRecordServiceImpl.java:119-123`）、编辑时间（新实现格式化为 `yyyy-MM-dd HH:mm:ss`，旧为原样输出）、操作（编辑/删除）。
- [x] **已休假期表格列**（usedVacationEdit.vue:188-196）：序号、部门、姓名、休假类型（后端 CASE 映射中文：0 评优奖励假/1 加班调休假/2 年假/3 外派调休假，`ManuallyUsedVacationMapper.xml:22-27`）、已修天数、备注、操作（编辑/删除）。
- [x] **录入弹窗字段与校验**：
  - 加班评优假（VacationEdit.vue:164-198）：选择员工（必填「员工必选」，编辑态禁用改选 :365）、休假类型（0 评优奖励假/1 加班调休假，**必选，checkData :454-457「请选择假期类型！」**）、可休天数（必填「休假天数必须大于0」，checkData 另要求 `0 < holDay < 30` :467-470）、有效截止日期（必填，checkData :463-466）、备注；保存前 preCheck 起止日期必须同时为空或同时非空（:523-533「请完整选择查询时间范围！」）；**导出前同样执行 preCheck**（旧 onDownload :510-514，未成对选择时提示并中止导出）。
  - 外派调休假（ExpatriateVacationEdit.vue:127-157）：选择员工（必填）、可休天数（必填，**默认 3**）、备注；`holType` 硬编码 2（无类型下拉）。
  - 已休假期（usedVacationEdit.vue:122-152）：选择员工（必填）、休假类型（0-3 下拉，L198-204）、已修天数（必填，**默认空**）、备注。
- [x] **统一校验规则（任务卡 §3.2.4）**：时长必须 **> 0 且为 0.5 的整数倍**（三页一致）；旧加班评优假页 `<30` 上限保留（不放松既有校验）。「已审核（auditStatus===1）记录禁止编辑或删除」在真实数据模型中不存在（`StmHolidayRecord`/`ManuallyUsedVacation` 无 auditStatus 字段），无法落地，上报 Owner。
- [x] **提示文案**：删除确认「您确认删除该条信息吗？」、成功「保存成功！」/「删除成功！」（toast 1500ms）；校验失败按文案长度 3000/6000ms（新实现统一 ElMessage.warning）。
- [x] **弹窗标题**：加班评优假/外派调休假页「新增假期录入/修改假期录入」（旧 VacationEdit.vue:236/364）；已休假期页「新增已修假期记录/修改已修假期记录」（取旧 :387 死代码意图文案，弹窗补绑 title）。

### 3.3 未打卡记录（`/crm/attenRecord`，旧 `src/views/crm/staff/AttenRecord.vue`）

- [x] **分页查询**：`POST /staff/atten/info`，body `{ pageNo:1, pageSize:10, attenType, staffName, startTime, endTime }`（:227；参数含 pageNo/pageSize 旧冗余项）；**响应体为 `{ pageInfo: PageInfo }` 嵌套**（读 `res.data.pageInfo.list/total/pages`，:229-234；后端 `StmAttenRecordServiceImpl.java:36-38`），API 层按嵌套建模。
- [x] **批量导出**：`GET /staff/atten/export`（:266-273，旧 token URL + paramData 序列化，**含 pageNo/pageSize**）；后端 `AttenRecordController.java:44-64`（POI `.xls`，「未打卡记录」sheet）。新实现走 `downloadAndSaveBlob`，参数原样保留。
- [x] **表格列**（:147-157）：序号（JS i+1）、员工姓名、员工机构、未打卡类型、开始日期、截至日期（dateFormat 'yyyy-MM-dd'）、未打卡时间点、备注。
- [x] **查询区**：员工姓名、未打卡类型（**自由文本输入，非字典下拉**，:14-16）、起/止日期（:19-26）。
- [x] **LI-095 清理（范围仅限裁定项）**：删除空 `operation` 操作列（:156 声明但无 slot）、复制残留的 formData 死代码（:87-112，来自蔬菜管理页）；**行点击跳流程详情（:237-265 rowClicked）经后端实证为活功能，予以保留**——getDetail 为 `select *` 全实体查询（`StmAttenRecordMapper.xml:21-22`），recordType（1 外出/2 考勤异常/3 出差/4 休假）与 wfInstId 均真实返回（旧页 switch 跳 `/flow/outapply|unusual|worktravel|holiday?wfInstId=`）；未使用 `pageNum`（:158）不迁移。
- [x] **日期格式化**：开始/截至日期列按 `yyyy-MM-dd` 展示（旧 :43-48 dateFormat('yyyy-MM-dd')，后端 `java.util.Date` 序列化为日期时间串）。
- [x] **健壮性**：`res.data.pageInfo` 为 null 时不得崩溃（旧 :229-234 直接解构）；初始 `dataList.list` undefined 不得渲染报错（旧 :164/:42）。

### 3.4 考勤记录管理（`/crm/AttendanceMange`）与我的考勤打卡记录（`/vacation/MyAttendance`）

- [x] **月度考勤汇总分页**：`POST /attendance/handle/getSummaryInfo`，body `{ pageNo:1, pageSize:10, month, staffName, orgName }`（attendanceManage/index.vue:262、:406-409；MyAttendance.vue:175 另传 `type:"0"` 与 `staffId`）；响应 `res.data` 为 `MyPageHelp`（`list/total/pageNo/pageSize/pages`，`MyPageHelp.java:16-21`）；后端 `AttendanceHandle.java:76-87`。
- [x] **月度考勤明细分页**：`POST /attendance/handle/getDetailInfo`，body 同上（MyAttendance.vue:190 传 `type:"1"`）；响应 `res.data.list`，行结构 `AttendanceDetailInfoVo`（staffId/staffName/orgName/stationName + `checkinDayDataVoList`）；后端 `AttendanceHandle.java:58-67/396-457`。
- [x] **导出考勤报表**：`GET /attendance/handle/exportAttendance`，参数 `{ month }`（旧 :282-285 另带 token query；**后端仅消费 month，服务端强制 pageSize=100000，即导出不带 staffName/orgName 筛选**，`AttendanceHandle.java:89-96`）；新实现走 `downloadAndSaveBlob`，参数与旧页一致（仅 month）。
- [x] **查询区**：视图切换（考勤概览/打卡明细，:7-12）、姓名、部门（均自由文本 like）、选择月（`el-date-picker type="month"`，默认当月 `getCurrentYearMonth()`，:228-234）；`params` 初始 `{pageNo:1,pageSize:10}` + created 注入 `month`（:127-130/:235-237）。
- [x] **月份检索规则（旧行为保留）**：下限 `2024-09-01`（`startMonth` 硬编码，:229）、所选年月不得大于当前年月（:396-400）、非法时 toast「当前只允许检索24年9月份后数据」/「未产生考勤数据的时间段不可检索」并重置当月（:393-399）。
- [x] **考勤概览表列**（:174-208，共 28 列）：姓名、部门、岗位 + `allUnjustifiedAbsenceCount` 异常合计（次）、`lateCount` 迟到次数（次）、`lateMinuteCount` 迟到时长（分钟）、`earlyCount` 早退次数（次）、`earlyMinuteCount` 早退时长（分钟）、`missingInCount` 缺上班卡次数、`missingOutCount` 缺下班次数、`absenteeismCount` 旷工次数（次）、`tripDayCount` 出差天数、`outCount` 外出次数、`outHourCount` 外出时长（小时）、`replenishCardCount` 补卡次数（**旧列键 `allegeCount` 非后端字段、该列恒空，按后端真名修复并上报**，`AttendanceOverviewVo.java:240`）、`vacationCountDayType1..13`（标签依次为 评优奖励假/事假/病假/产假/年假/婚假/冬休假/外派调休假/丧假/加班调休假/居家办公假/月休假/路程假——与权威字典 `StmHolidayMapper.xml:110-139` 一致；后端导出表头 type3..type13 错位属后端缺陷，只登记）。被注释未启用的 workDays/regularDays/exceptionDays/standardWorkHours/regularWorkHours 五列（:178-182）不迁移。
- [x] **打卡明细动态列**：固定左列 姓名/部门/岗位（fixed left，:131-135）+ 动态日列取自**首行** `checkinDayDataVoList`（:295-304：列 key=完整日期串 `yyyy-MM-dd`、label=当月日号 `getDate()`、单元格=description 文本）；切换月份重置列缓存（`changeFields` :456-458）；description 由后端生成（`AttendanceHandle.java:413-451`：非工作日→workDayDesc、旷工、无需打卡、`firstCheckinDate--lastCheckinDate` + 缺上/下班卡 + 迟到/早退 N 分钟）。
- [x] **LI-096 空数组崩溃修复**：旧 :295 `this.detailPage.list[0].checkinDayDataVoList`（list 为空即 TypeError）与 MyAttendance.vue:202 同缺陷；新实现 `list?.[0]?.checkinDayDataVoList ?? []` 保护，空数据时仅渲染固定列且不中断 loading 关闭。
- [x] **分页与跳转**：概览/明细各一套（:58-64/:103-108）；**修旧缺陷**：`isSummaryGoOk/isDetailGoOk` 读不存在的 `this.params.pages`（:244-249）导致跳转按钮恒 disabled → 改用分页响应的 `pages`；`this.toPage` 未声明死代码（:330/:348/:357）不迁移；切换视图/月份/重置时页码回 1（旧 :367/:419 不重置，越界页风险）。
- [x] **表头着色**：旧 :86 硬编码 `#f5f7fa`/`#606266` → 改设计令牌；单元格状态文字（迟到/早退/缺卡/旷工→`var(--red)`，假→`var(--green)`，出差/外出→`var(--blue)`）对照后端导出着色规则 `AttendanceHandle.java:162-188`。
- [x] **MyAttendance 差异**：汇总表 28 列同概览（:101-135）；**页面结构对齐旧实现：无「考勤概览/打卡明细」切换按钮、无分页器，汇总表与打卡明细日历矩阵上下同屏展示（旧 :20-48）；初始化与月份切换时同时请求 getSummaryInfo 与 getDetailInfo**（旧 :158-195 init/changeFields）；请求体严格为 `{ type: "0"/"1", month, staffId }`，**不带 pageNo/pageSize**（旧 :169-173/:184-188）；staffId 取当前登录用户且请求时动态解析（旧 :160 `util.storage.local.get("userInfo").staffId`；修旧 :160 未判空 userInfo 的崩溃风险，同时避免用户信息未就绪时省略 staffId 导致后端返回全员考勤数据）；月份下限/未来月拦截同考勤管理（:142/:254-272）。
- [x] **权限码**：旧两页均无 `v-permission`、后端无 `@RequiresPermissions`（任务卡 §3.4 所述 `crm:attendanceManage:query|export` 在旧系统不存在）→ **不新增权限门禁，保持旧行为**，上报 Owner。

### 3.5 我的假期（`/vacation/MyVacation`）、我的休假记录（`/vacation/LeaveRecord`）与考勤入口（`/attendance/index`）

- [x] **个人假期统计**：`GET /busi/holiday/count`（MyVacation.vue:424 无参；LeaveRecord.vue:294 传 param）；响应键按 `countInfo` 初始键过滤拷贝（count/days/usedHolidayType1..13，MyVacation.vue:302-318、:427-431）；后端 `HolidayController.java:99-102`。
- [x] **5 类假期余额**：`GET /staff/hol/getAnnualVacationResidue|getAwardVacationResidue|getWorkVacationResidue|getExpatriateVacationResidue|getMonthlyVacationResidue`，参数 `{ wfInstId: '' }`（MyVacation.vue:437-458）；响应为数值（`Number(res.data)`）；后端 `HolController.java:688-852`。
- [x] **我的假期（flag=2 列表）**：`GET /staff/hol/listRecord`，参数 `{ pageNo, pageSize }`（:463-471）；列：序号、姓名、所属部门、休假类型、休假天数(天)、备注、录入时间、截止时间（:250-260）。
- [x] **休假记录（flag=1 列表）**：`GET /busi/holiday/record`，参数 `{ pageNo, pageSize }`（:476-484）；列：序号、休假类型（后端 SQL 直出中文，`StmHolidayMapper.xml:108-156`）、休假天数、休假开始/结束时间、申请时间、事由、相关流程（:239-248）；后端 `HolidayController.java:104-107` + `StmHolidayServiceImpl.java:242-257`。
- [x] **销假记录（flag=3 列表）**：`GET /busi/resumptionFromLeave/record`，参数 `{ pageNo, pageSize }`（:489-501）；列：序号、假期类别（**字典 holidayType 映射 typeName**，:499）、销假天数、销假开始/结束时间、申请时间、事由、相关销假流程（:262-272）；后端 `ResumptionFromLeaveController.java:98-101`。
- [x] **假期类型字典**：`GET /custom/dict/getDictValByKeyCode`，`{ keyCode: 'holidayType' }`（:531，构 Map keyValue→valueName）；复用现有 `src/api/sys/dict.ts` 的 `getCustomDictValByKeyCodeApi`。
- [x] **我的休假记录查询区**（LeaveRecord.vue:9-61）：关键字（keyWord）、假期类型（holType）、时间段（dateMod，选项 ''/365/字典 dateTypeList）、年份（someYear，dateMod==365 时显示）、开始/结束日期（**旧用未注册 `vue-datepicker-local`，新实现统一 `el-date-picker`**）；统计卡仅显示 holidayType1..9（:298-302）。
- [x] **假期类型下拉口径**：旧为硬编码 1-9（:15-26，缺 10-13 且第 8 项标签"调休"与字典"外派调休"不一致）；新实现按字典 holidayType 全量 1-13 对齐并上报。
- [x] **时间段字典**：`GET /sm/dict/getDictValByKeyCode`，`{ keyCode: 'dateMod' }`（LeaveRecord.vue:252；MyVacation.vue:352 死代码不迁移）。
- [x] **LI-096 参数对齐**：旧模板绑 `param.keyword`/`param.dateMod`（:9/:41）而 paramData 正名为 `keyWord`/`dateMode`（:150-160），请求时双套键并存；后端 `selectRecord` 当前仅消费 pageNo/pageSize（`StmHolidayMapper.xml:149-155`）。新实现**统一为单套键**：`keyWord`（paramData 正名）+ `dateMod`（与后端 Mapper 参数名 `StmHolidayMapper.xml:76/97` 及字典 keyCode `dateMod` 一致；paramData 的 `dateMode` 为拼写冗余）；`entId:'1'` 旧硬编码参数按契约零改动原样保留并上报。
- [x] **LI-096 字典时序**：旧 :381-385 `getHolidayTypeList()` 未 await 即并发 `getResumptionFromLeave()`，销假记录 typeName 竞态；新实现**先 await 字典加载完成再请求/渲染**，typeName 响应式映射。
- [x] **LI-096 拼错槽位**：旧 :150 `<templage slot="wfInstId">`（销假记录"相关销假流程"列自定义单元格失效、"查看"按钮不显示）→ 新实现标准作用域插槽。
- [x] **考勤入口（`/attendance/index`）**：旧 18 行占位组件；新实现提供个人考勤打卡（`/vacation/MyAttendance`）、我的假期（`/vacation/MyVacation`）、我的休假记录（`/vacation/LeaveRecord`）快捷入口卡片，保证旧菜单/书签可用（任务卡 §3.5.4）。

---

## 四、LI-095 修复清单（假期查询 / 三类录入 / 未打卡记录）

- [x] 假期查询重置完整恢复初始筛选：清空 `staffName` 与 `orgName` 输入框并重查（旧 Vacation.vue:445-477 只重置 param、不清输入框）。
- [x] 启用年假确认文案修正为「您确认启用该条休假信息嘛？」（旧 :740 与停用 :726 文案相同，均为「您确认停用该条休假信息嘛？」；任务卡引用的"确定要禁用年假吗？"在本 commit 不存在）。
- [x] 导出统一 Blob 下载（`downloadAndSaveBlob`），不拼明文 token URL（旧 5 处 Vacation.vue:639-651、VacationEdit.vue:518、AttenRecord.vue:271、attendanceManage:282）。
- [x] 加班评优假录入日期控件：旧 `vue-datepicker-local` 未注册（VacationEdit.vue:127）→ `el-date-picker`，有效截止日期可选且必填。
- [x] 已休假期录入操作列：修复 `<tempolate>` 拼错（旧 usedVacationEdit.vue:40/:43）→ 标准操作列，编辑/删除按钮正常渲染。
- [x] 已休假期录入保存/删除后刷新：修复 `this.form = util.deepCopy(this.formData)`（`this.formData` 未定义，:357）→ 模块级表单常量正确重置 + **刷新当前页列表**（任务卡要求；旧代码刷新机制断裂）。
- [x] 时长统一校验：> 0 且 0.5 的整数倍（三页一致；保留旧加班评优假 `<30` 上限）。
- [x] 未打卡记录清理空操作列、复制残留 formData 死代码（:87-112）、rowClicked 流程跳转死代码（:237-265），保留完整查询/导出能力。

## 五、LI-096 修复清单（考勤与员工自助）

- [x] `/vacation` 重定向修正为 `/vacation/MyVacation`（旧 `router/vacation/index.js:8` 死重定向）。
- [x] 月度考勤空数组保护：`records/list?.[0]?.checkinDayDataVoList ?? []`（旧 attendanceManage/index.vue:295、MyAttendance.vue:202 空列表 TypeError）。
- [x] 我的假期销假记录假期类型列：修复 `<templage>` 拼错槽位（wfInstId）+ 字典 await 后再映射 typeName。
- [x] 我的休假记录：`el-date-picker` 替换未注册组件 + 查询参数单套对齐（keyWord/dateMod）。
- [x] 连带修复（同类缺陷，按 T-0017 先例）：`allegeCount`→`replenishCardCount`；跳转按钮 `pages` 来源修正；`this.toPage` 死代码不迁移；`:class="search-page-box"` NaN 绑定按正确 class 书写。

## 六、编码规范核对（D18 门禁）

- [x] 所有 HTTP 调用收敛于 `src/api/crm/attendance.ts`，页面零直连 axios/`@/core/http`。
- [x] 单文件 ≤ 400 行（max-lines 跳过空行注释）；超长页面按 composable/component 拆分（最大文件 crmAttendancePure.ts 367 行）。
- [x] 颜色一律设计令牌（现有 `--red*/--green*/--blue*` 系列；任务卡所述 `var(--oa-*)` 在 `src/styles/tokens.scss` 不存在，按 T-0016 先例以实际令牌落地）。
- [x] 不新增 `eslint-disable`、不改规则/排除清单。
- [x] 不引入任何客户端 xlsx 库（LI-018）；导入/导出全部走后端端点。
- [x] 注释、提交信息统一中文。

---

## 七、任务卡与实测差异专章（执行汇报同步上报 Owner）

1. **端点路径**：任务卡 §3.1/§3.2 的 `/staff/vacation/*`、§3.3 的 `/atten/record/*`、§3.4 的 `/checkin/month/*`、§3.5 的 `myVacation/genDetail/useDetail/cancelDetail/myLeaveRecord` 在旧前端（全仓 grep 0 命中）与后端参考仓均不存在；实测端点见第三节（`/staff/hol/*`、`/mUsedVacation/*`、`/staff/atten/*`、`/attendance/handle/*`、`/busi/holiday/*`、`/busi/resumptionFromLeave/*`）。
2. **页面能力**：假期查询无 year/orgId/state 筛选、无批量重算/批量导出、无三 Tab 明细弹窗、无导入/模板下载；三类录入页无 Excel 导入、无模板下载、无批量审核、无 auditStatus 字段；考勤页无部门树、无权限码。
3. **字段差异**：假期查询部门字段为 `orgName`（文本）而非 `orgId`；考勤汇总「补卡次数」后端真名 `replenishCardCount`（旧前端读 `allegeCount` 恒空）；`/staff/atten/info` 响应为 `{pageInfo}` 嵌套。
4. **文案/行号偏差**：启用年假文案实际为「您确认停用该条休假信息嘛？」（与停用相同）；MyVacation 拼错槽位为 `wfInstId` 非 `vacationType`；LeaveRecord 未注册组件为 `vue-datepicker-local` 非 `<a-date-picker>`；usedVacationEdit 无 `this.loadData()`（真实缺陷为 `this.formData` 误用）；空数组崩溃实际行 attendanceManage:295 / MyAttendance:202。
5. **后端疑似缺陷（只登记，本项目不改后端）**：考勤导出表头 type3..type13 与数据错位（`AttendanceHandle.java:221-233` vs `StmHolidayMapper.xml:110-139`）；导出不带 staffName/orgName 筛选（与列表筛选不同源）；LeaveRecord `entId:'1'` 硬编码（后端不消费）。
6. **保留的旧硬编码业务规则**：考勤月份检索下限 2024-09、未来月拦截、已休假期类型选项 0-3、holType 0/1/2 语义、外派调休假工具栏人数统计改按分页总数展示（旧显示当前页条数）。

### 审查退回修复登记（2026-11-09，Reviewer 三项阻塞）

- [x] **阻塞 1（未打卡记录）**：误删行点击跳转已恢复（后端 `select *` 实证 recordType/wfInstId 真实返回，LI-095 裁定范围仅空操作列与 user/delete 死代码）；startTime/endTime 补 `yyyy-MM-dd` 格式化；补行点击跳转与日期格式化单测。
- [x] **阻塞 2（月度考勤）**：管理端请求体经复核**始终携带** `{ month, pageNo, pageSize, staffName, orgName }`（空串键不省略——后端 `AttendanceHandle.java:624-633` 依赖 `orgName != null` 才进入姓名模糊查询），补锁定单测；个人端 `/vacation/MyAttendance` 按旧实测重写为**双表同屏、无切换无分页**，初始化与月份切换同时请求两个接口，请求体严格 `{ type, month, staffId }`，staffId 请求时动态解析。
- [x] **阻塞 3（加班评优假录入）**：补「休假类型必选」校验（旧 checkData :454-457「请选择假期类型！」）与弹窗必标标；导出前补 preCheck（旧 onDownload :510-514）；补对应单测。

---

## 八、勾对记录

| 阶段 | 勾对结果 | 日期 |
|---|---|---|
| 编码前盘点（第三~五节全部条目对照旧源码 + 后端核实） | 全部完成 | 2026-11-09 |
| 编码后逐项打勾 + `pnpm verify` 全绿（typecheck/lint/format:check/check:colors/test:unit/build 退出码全部 0，900 项单测通过） | 全部完成 | 2026-11-09 |
| 审查退回修复（三项阻塞）+ 二次 `pnpm verify` 全绿（913 项单测通过，其中本卡 80 项） | 全部完成 | 2026-11-09 |
