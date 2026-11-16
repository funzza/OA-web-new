# 任务核对表 T-0047：人事考勤假勤类流程表单（6 条 `/flow/*` 路由）迁移

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0047`（阶段 3 · `D24` 第四层「流程内部具体表单」7 卡并行批次 ②，卡内 Subagent 编排） |
| **任务分支** | `feat/T-0047-flow-hr-attendance` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0047` |
| **参照的旧前端基准 commit** | `76d3468578c79a71bf2c14c58f364049fc76109a`（实时只读参照 `D:\hf-project\oa\frontend`，含 `#137` 冬令时下午作息修正；开工执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误，3 个分片开工前各自复核一致） |
| **新前端起始 main** | `6462419` |

说明：核对表严格对照旧前端 `src/views/flow/form/human_resource/` 下 6 个流程表单源码逐项记录 `文件:行` 依据。执行方式：主 Agent 先建共享层（接口 + 公共纯函数 + 核对表骨架），3 个分片 Subagent 并行开发（A 申诉+加班 / B 出差+外出 / C 销假+提前返岗），主 Agent 汇总路由、依据分片逐项证据打勾并复跑验证。旧代码疑似问题统一登记于第八节专节（**只登记不擅改**）。

---

## 二、路由与页面清单

| # | 路由路径 | 路由名 / 标题 | 旧前端文件（行数） | 新前端目标视图 | skipMenuAuth |
|---|---|---|---|---|---|
| 1 | `/flow/unusual` | `unusual` / 考勤异常申述 | `AttendanceUnusual.vue`（773） | `src/modules/flow/hr-attendance/views/AttendanceUnusualView.vue` | 是 |
| 2 | `/flow/worktravel` | `worktravel` / 出差流程申请 | `WorkTravelApply.vue`（1381） | `src/modules/flow/hr-attendance/views/WorkTravelApplyView.vue` | 是 |
| 3 | `/flow/outapply` | `outapply` / 外出申请 | `OutApply.vue`（990） | `src/modules/flow/hr-attendance/views/OutApplyView.vue` | 是 |
| 4 | `/flow/overtime` | `overtime` / 加班申请 | `WorkOvertime.vue`（652） | `src/modules/flow/hr-attendance/views/WorkOvertimeView.vue` | 是 |
| 5 | `/flow/ResumptionFromLeave` | `ResumptionFromLeave` / 销假流程 | `ResumptionFromLeave.vue`（878） | `src/modules/flow/hr-attendance/views/ResumptionFromLeaveView.vue` | 否 |
| 6 | `/flow/ReturnToWorkEarlyApply` | `ReturnToWorkEarlyApply` / 【外出/出差】提前返岗 | `ReturnToWorkEarlyApply.vue`（942） | `src/modules/flow/hr-attendance/views/ReturnToWorkEarlyView.vue` | 否 |

- [x] 路由名/路径与旧前端 `src/router/flow/index.js:333-363,705-707,752-754` 一致（大小写不敏感，`sensitive:false`）；
- [x] 前 4 条 `meta.skipMenuAuth: true`（旧 `ignoreAuthPage` 白名单），后 2 条不设；
- [x] 6 条路由经 `src/modules/flow/hr-attendance/routes.ts` 导出，在 `src/app/router.ts` AppShell 子路由中追加展开（仅追加导入与 `...flowHrAttendanceRoutes`，不动其他路由）。

---

## 三、HTTP 与业务接口契约（零改动）

> 共享接口层 `src/api/flow/hr-attendance/**`；节假日/补班日接口只读复用 `@/api/flow/holiday`（`getThisYearFestivalsApi` / `getThisYearWeekendWorkDaysApi`），员工分页复用 `@/api/staff`（`pageStaffApi`），字典复用 `getDictValuesApi`；**严禁修改 `src/api/flow/holiday.ts` 与 `src/api/index.ts`**（本目录不纳入 `src/api/index.ts` 聚合导出，已核实未被修改）。

### 3.1 考勤异常申诉（`/busi/atten`，旧 `AttendanceUnusual.vue:376,507,557`）

- [x] 详情 `GET /busi/atten/info?wfInstId=` → `{ attenAllege, wfBaseMsg, attachs }`（分片 A：`getAttenInfoApi`）；
- [x] 保存 `POST /busi/atten/save`、提交 `POST /busi/atten/submit`；
- [x] 载荷（旧 `getDataAndReg:564-595`）：`{ attenAllege: { wfInstId, clockDate(ms), clockType, clockReason, applyDate(ms) }, wfBaseMsg: { wfInstId, wfId, nextStaffId, wfTitle=defWfTitle, importance }, attachs }`（分片 A `buildAttenSaveSubmitPayload`，单测逐字段断言）。

### 3.2 出差申请（`/busi/trip`，旧 `WorkTravelApply.vue:726,894,965`）

- [x] 详情 `GET /busi/trip/get?wfInstId=`（**旧路径为 `get` 非 `info`**，`trip.ts` 以 `infoPath` 覆盖）→ 实体字段扁平挂载 + `wfBaseMsg` + `attachs` + `togethers`；
- [x] 保存 `POST /busi/trip/save`、提交 `POST /busi/trip/submit`；
- [x] 载荷（旧 `getUploadData:814-859`）：**扁平业务字段**（`dest, vehicle, vehicleName, beginDate(ms), endDate(ms), beginHour, endHour, totalDays, totalHours, tripReason, applyMan, applyManName, orgName, applyDate(ms), together, wfInstId`）+ `wfBaseMsg`（`wfTitle=defWfTitle`）+ `attachs`；`together` 为同行人员 `staffId` 以 `;` 连接（含尾分号，分片 B 单测断言 `'7;8;'`）。

### 3.3 外出申请（`/busi/out`，旧 `OutApply.vue:504,567,639`）

- [x] 详情 `GET /busi/out/get?wfInstId=`（**旧路径为 `get` 非 `info`**）；
- [x] 保存 `POST /busi/out/save`、提交 `POST /busi/out/submit`；
- [x] 载荷（旧 `getUploadData:573-592`）：扁平字段 + `wfBaseMsg` + `attachs`；**beginDate/endDate 仅日期毫秒**（与出差不同、时刻由 `beginHour/endHour` 独立承载，分片 B 单测断言）。

### 3.4 加班申请（`/busi/overtime`，旧 `WorkOvertime.vue:371,417,467`）

- [x] 详情 `GET /busi/overtime/info?wfInstId=` → `{ overtime, wfBaseMsg }`；
- [x] 保存 `POST /busi/overtime/save`、提交 `POST /busi/overtime/submit`；
- [x] 载荷（旧 `getUploadData:423-454`）：`{ overtime: { wfInstId, beginTime(ms), endTime(ms), workHours, isHoliday, workReason, applyDate(ms), applyMan }, wfBaseMsg }`；**无附件**（分片 A 单测断言载荷不含 attachs 键）。

### 3.5 销假流程（`/busi/resumptionFromLeave`，旧 `ResumptionFromLeave.vue:681,790,802,861`）

- [x] 详情 `GET /busi/resumptionFromLeave/info?wfInstId=` → `{ resumptionFromLeave, wfBaseMsg, attaches }`；
- [x] 保存 `POST /busi/resumptionFromLeave/save`、提交 `POST /busi/resumptionFromLeave/submit`；
- [x] 关联休假记录 `GET /busi/resumptionFromLeave/getHolidayRecord`（无参）；
- [x] 载荷（旧 `formInfoInit:718-753`）：`{ resumptionFromLeave: { wfInstId, wfCode:'ResumptionFromLeave', relevanceFlow, beginDate(ms), endDate(ms), beginHour, endHour, totalDays, reason, type, applyDate(ms) }, wfBaseMsg, attaches }`；**附件键为旧拼写 `attaches`，原样保留**（分片 C 单测断言）。

### 3.6 提前返岗（`/busi/returnToWorkEarly`，旧 `ReturnToWorkEarlyApply.vue:672,698,706,819,824`）

- [x] 详情 `GET /busi/returnToWorkEarly/info?wfInstId=` → `{ returnToWorkEarlyExtend, wfBaseMsg, attaches }`；
- [x] 保存 `POST /busi/returnToWorkEarly/save`、提交 `POST /busi/returnToWorkEarly/submit`；
- [x] 可关联外出流程 `POST /busi/returnToWorkEarly/getRelevanceFlowByOut`（body `{}`）、可关联出差流程 `POST /busi/returnToWorkEarly/getRelevanceFlowByTrip`（body `{}`）；
- [x] 载荷（旧 `getUploadData:726-755`）：`{ wfBaseMsg（wfTitle=defWfTitle）, returnToWorkEarlyExtend: { 扁平表单字段, relevanceFlow(选中项.wfInstId), applyDate(ms), wfCode:'returnToWorkEarlyApply', returnToWorkEarlyDate(ms, 日期+时刻合成) }, attaches }`（分片 C 单测断言对象取 wfInstId 与 `isHide/applyOrg` 扁平字段）。

### 3.7 复用接口

- [x] 本年法定节假日 `GET /sm/exceptionDays/get/thisYear/festival`、周末补班日 `GET /sm/exceptionDays/get/thisYear/weekendWorkDay`（复用 `@/api/flow/holiday`，未修改）；
- [x] 员工分页 `GET /staff/base/page`（复用 `@/api/staff`，出差同行人员选人经 `OaStaffPickerDialog`）；
- [x] 字典 `vehicle`（出差交通工具）、`holidayType`（旧销假类别数据源；实际类别由关联记录 holidayType 回填）。

---

## 四、字段、必填与校验规则（按表单）

### 4.1 考勤异常申诉（旧 `AttendanceUnusual.vue:158-245,430-494,496-512,514-544`）

- [x] 字段：`wfTitle`（自动生成只读）、`applyManName`（申请人，只读）、`orgName`（申请部门，只读）、`applyDate`（申请日期，只读，新建取当天）、`clockDate`（未打卡日期，必填）、`clockType`（未打卡类别，必填：上班卡 `1`/下班卡 `2`）、`clockReason`（未打卡原因，选填）、附件；
- [x] `importance` 默认 **`'1'`**（旧 `data:169-171`）；
- [x] `defWfTitle = applyManName + '_' + clockReason + '_考勤异常情况说明表'`（旧 `:299-301`）；
- [x] 提交校验顺序（旧 `onSubmit:514-544`）：`checkDate` 时限校验 → 字段必填校验 → `checkManTask` 选人判定 → `doSubmit`（附件必填："请上传相应工作时间、地点监控图片"）→ `POST submit`；
- [x] `checkDate` 时限规则（旧 `:430-494`）：截止日=申请日期所在月第 2 个工作日 23:59:59；`applyDate > closingDate && clockDate < 当月1日` → "已过考勤异常申请时限！"；`applyDate < closingDate && clockDate < 上月1日` → "已过考勤异常申请时限！"；clockDate 为空 → "请选择未打卡时间！"（分片 A 6 例单测覆盖）；
- [x] **保存不执行 `checkDate` 与附件必填校验**（旧 `onSave:545-563` 仅字段校验）；
- [x] 详情回填（旧 `getUnusual:372-406`）：`wfBaseMsg`/`attenAllege` 逐字段覆盖（仅覆盖已声明键）；`applyDate` 格式化为 `yyyy-MM-dd`；编辑态 `clockDate` 回填为 Date 对象（日期选择器），只读态格式化为字符串；
- [x] 旧死代码不迁移：`getClockTime()/hoursMinutes`（旧 `:353-371`，模板未使用）、注释的 `clockTime` 字段（旧 `:193-199`）、注释的 `checkIdentity/preCheck`（旧 `:340-352`）——登记第八节。

### 4.2 出差申请（旧 `WorkTravelApply.vue:379-511,512-616,691-720,722-813,814-859,862-889`）

- [x] 字段：`wfTitle`（自动生成只读）、`applyManName`/`orgName`/`applyDate`（只读）、`dest`（目的地，必填，maxlength 30）、`vehicle`（交通工具，必填，字典 `vehicle`）+ `vehicleName`（只读展示名）、`beginDate`+`beginHour`（出差开始日期及时间，必填）、`endDate`+`endHour`（必填）、`totalDays`（总共 N 天，自动计算）、`tripReason`（出差事由，必填）、`together`/`togethers`（同行人员）、附件；
- [x] `importance` 默认 **`'1'`**（旧 `:381-383`）；
- [x] `defWfTitle`（旧 `:661-674`）：有同行人员时 `applyManName + '_' + tripReason + '_出差申请_同行人员:' + 各 staffName 以 ';' 连接 + '_天数：' + totalDays`；否则 `applyManName + '_' + tripReason + '_出差申请_天数：' + totalDays`；
- [x] 时刻下拉为 **00:00–23:30 全时段 48 项**（旧 `:1141-1152`）；日期与时刻分离（日期选择器 + 时刻下拉）；
- [x] `totalDays` 计算（旧 `calculateWorkDays:1196-1230`，`endHour` 变化时触发，仅编辑态）：出发日上午（<12:00）+1 天、下午 +0.5 天；中间 `daysDiff-1` 天；返回日上午 +0.5 天、下午 +1 天；**日历天口径，不扣周末/节假日**（共享层 `calculateTravelTotalDays` + 单测）；
- [x] 联动（旧 watch `:512-616`）：beginDate 变化 → 清 beginHour/endDate/endHour；beginHour 无 beginDate → "请先选择出差开始日期！"；endHour 缺 beginDate/beginHour → "请先选择出差开始时间"；缺 endDate → "请先选择出差结束日期"；同日 endHour < beginHour → "结束时间不能小于开始时间"；endDate 早于 beginDate → "出差结束日期需晚于出差开始日期"（分片 B 6 条消息单测）；
- [x] 同行人员（旧 `:88-198,1111-1139`）：机构树 + 员工多选（姓名/岗位过滤，回车或点查询）；已选标签可删除；提交时 `together` = staffId 以 `;` 连接；编辑态显示选择面板，非编辑态显示文本域（新实现经 `OaStaffPickerDialog` multiple 模式，同一 `/staff/base/page` 接口；分页参数差异登记第八节 B 偏差）；
- [x] 详情回填（旧 `getWorkApply:722-813`）：`togethers = item.togethers`；编辑态从 beginDate/endDate 拆出 `beginHour`/`endHour`（`formatDateToHHmm`）且日期格式化为 `yyyy-MM-dd`；只读态格式化为 `yyyy-MM-dd hh:mm`；
- [x] **保存无字段校验**（旧 `onSave:953-971` 校验被注释）；提交才校验（旧 `onSubmit:862-889`，键序 dest→vehicle→beginDate→endDate→tripReason）；
- [x] 旧死代码不迁移：`calculateWorkHours`（调用被注释，旧 `:562`）、`getPreviousWorkday/isWorkDay` 仅服务于已注释校验（旧 `:592-595`）、`console.log` 调试输出（旧 `:832-835`）——登记第八节。

### 4.3 外出申请（旧 `OutApply.vue:196-295,353-456,471-499,500-539,554-571,633-682`）

- [x] 字段：`wfTitle`（自动生成只读）、`applyManName`/`orgName`/`applyDate`（只读）、`beginDate`+`beginHour`（外出开始日期及时间，必填）、`endDate`+`endHour`（必填）、`totalHours`（总共 N 小时，必填，默认自动计算可手改）、`outReason`（外出事由，必填）、附件；
- [x] `importance` 默认 **`'1'`**（旧 `:207-209`）；
- [x] `defWfTitle = applyManName + '_' + outReason + '_外出申请'`（旧 `:349-351`）；
- [x] 时刻下拉为 **08:00–18:00 共 21 项**（旧 `getClockTime:541-551`）；
- [x] `totalHours` 计算（旧 `calculateWorkHours:898-951`，`endHour` 变化时触发，仅编辑态）：**冬令时作息 08:30-12:00 / 13:00-17:00**（`#137`），半小时粒度、起向上取整/止向下取整、仅工作日、扣除午休；默认扣除周末与节假日（"特殊情况请自行填写"提示语原样复刻）；共享层 `calculateWorkHoursInRange` 默认 `WINTER_WORK_TIME_POINTS`，4 例单测（同天 7h / 扣午休 1h / 周末 0h / 跨周 3.5h）；
- [x] 联动（旧 watch `:353-456`）：同出差的日期/时刻联动；`endDate` 早于上一个工作日 → "不允许后补外出流程，请确认外出结束时间！(已超过一个工作日)"（共享层 `getPreviousWorkday`，边界 2026-11-16→11-13 单测）；
- [x] 提交前置校验（旧 `onSubmit:647-655`）：`当前月份 > beginDate 月份 && 当前时间 > 本月第2个工作日(23:59:59.999)` → "只有本月2个工作日内才能补上月考勤流程！"（三分支单测）；
- [x] **保存无字段校验**（旧 `onSave:633-645`）；
- [x] 详情回填（旧 `getDetail:500-539`）：编辑态 beginDate/endDate 回填 Date 并拆出 `beginHour`/`endHour`；只读态格式化为 `yyyy-MM-dd hh:mm`；`applyDate` 格式化为 `yyyy-MM-dd`。

### 4.4 加班申请（旧 `WorkOvertime.vue:157-241,298-331,346-366,367-404,405-422,423-454,455-473,475-501`）

- [x] 字段：`wfTitle`（自动生成只读）、`applyManName`/`orgName`/`applyDate`（只读）、`isHoliday`（是否法定假日加班，必填，默认 `'0'`：是 `1`/否 `0`）+ `isHolidayName`（只读展示）、`beginTime`/`endTime`（加班起止时间，日期时间选择，必填）、`workHours`（总共 N 小时，必填）、`workReason`（加班事由，必填，maxlength 256）；**无附件区**；
- [x] `importance` 默认 **`'1'`**（旧 `:162-164`）；
- [x] `defWfTitle = applyManName + '_' + workReason + '_加班申请'`（旧 `:294-296`）；
- [x] `workHours` 自动计算（旧 watch `:298-331`）：**仅新建态（无 wfInstId）**按 `(endTime - beginTime) / 3600000` 保留 2 位小数；开始大于结束 → "开始时间不能大于结束时间！"并清空；结束小于开始 → "结束时间不能小于开始时间！"并清空；
- [x] **保存无字段校验**（旧 `onSave:455-473` 校验被注释）；提交才校验（旧 `doSubmit:405-422`，5 必填键序单测）；
- [x] 详情回填（旧 `getDetail:367-404`）：`isHolidayName` 由 `isHoliday` 派生（`1`→是，否则否）；编辑态 beginTime/endTime 回填 Date；只读态格式化为 `yyyy-MM-dd hh:mm`；`applyDate` 格式化为 `yyyy-MM-dd`。

### 4.5 销假流程（旧 `ResumptionFromLeave.vue:241-367,431-442,679-698,700-716,718-753,755-783,785-795,797-826,829-838,840-845,847-868`）

- [x] 字段：`wfTitle`（自动生成只读）、`applyManName`（申请人，只读）、`applyDate`（只读）、`orgName`（所在部门，只读）、`type`（销假类别，下拉**禁用**，由关联流程回填）+ `typeName`、`relevanceFlow`（关联休假流程，必填）、`beginDate`+`beginHour`（申请销假开始，必填）、`endDate`+`endHour`（必填）、`totalDays`（总销假时间，必填，**编辑态手工填写、无自动计算**）、`reason`（销假说明，必填，maxlength 256）、附件；
- [x] `importance` 默认 **`'1'`**、`isHide` 默认 `'0'`（旧 `:262-267`，不参与载荷）；
- [x] `defWfTitle = applyManName + '_' + reason + '_销假申请'`（旧 `:419-421`）；
- [x] 时刻下拉为 **08:00–17:30 共 20 项**（旧 `getClockTime:700-716`）；
- [x] 关联流程选项（旧 `getRelevanceFlow:679-698`）：`text = wfTitle + '_' + beginDate(yyyy-MM-dd) + '-' + beginHour + '~' + endDate + '-' + endHour`，`value = wfInstId`，`type = holidayType`；选中后 `fillType` 回填 `type`（旧 watch `:431-442`、`:829-838`，未命中不覆盖）；
- [x] 非编辑态"查看"按钮跳 `/flow/holiday?wfInstId=<relevanceFlow>`（旧 `:84`、`showFlow:840-845`；视图单测断言跳转参数）；
- [x] 详情回填（旧 `getDetail:797-826`）：附件键 `attaches`；日期字段格式化为 `yyyy-MM-dd`；
- [x] 保存与提交均执行字段校验（旧 `onSave:847-868`、`onSubmit:755-783`，8 条必填按旧键序）；
- [x] `beginHour/endHour` 提交前去"时"字（旧 `:731-732`，本版选项无"时"字，防御性保留 `stripHourSuffix`）。

### 4.6 提前返岗（旧 `ReturnToWorkEarlyApply.vue:193-311,359-418,434-460,639-665,667-678,680-692,694-703,705-724,726-755,758-784,786-828`）

- [x] 字段：`wfTitle`（自动生成只读）、`applyManName`（申请人，只读）、`applyDate`（只读）、`orgName`（所在部门，只读）、`applyOrg`（部门 ID）、`relevanceFlowType`（关联流程类别，必填：外出流程 `0`/出差流程 `1`）、`relevanceFlow`（关联流程，必填，选项为流程对象、展示 `wfTitle`）+ `relevanceFlowTitle`、`returnToWorkEarlyDate`（返岗日期，必填）、`returnToWorkEarlyHour`（返岗时刻，必填）、`actualTimeOnOutOrTrip`（实际出差/外出时间（小时），自动计算）、`reason`（备注说明，必填，maxlength 256）、附件；
- [x] `importance` 默认 **`'1'`**、`isHide` 默认 `'0'`（旧 `:218-223`，随扁平字典进载荷）；
- [x] `defWfTitle = '【外出/出差】提前返岗_' + reason`（旧 `:355-357`）；
- [x] 时刻下拉为 **08:00–17:30 去掉 `08:00` 与 `12:30` 共 18 项**（旧 `getClockTime:758-784`）；
- [x] 类别切换（旧 `relevanceFlowTypeChange:786-804`）：列表为空 → "当前没有可处理的外出流程"/"当前没有可处理的处理流程"；切换清空 relevanceFlow/日期/时刻/实际时间；关联流程下拉在列表为空时禁用；
- [x] 关联流程切换（旧 `relevanceFlowChange:806-815`）：记录原流程 `beginDate/endDate`，清空日期/时刻/实际时间；
- [x] 日期校验（旧 watch `:361-394`）：须在原流程起止范围内（按日比较）→ "提前返岗时间应在原流程起止范围时间内，请检查！"；不早于上一个工作日 → "提前返岗需在1个工作日内发起申请，当前已超过时间！"；不大于今天 → "所选日期大于今日日期，请检查！"；
- [x] 时刻校验（旧 watch `:396-417`）：日期+时刻须严格大于原流程 beginDate 且严格小于 endDate（否则同范围提示）；不大于此刻 → "所选时间大于此刻时间，请检查！"；通过后 `actualTimeOnOutOrTrip = calculateWorkHoursInRange(...)`（原流程 beginDate → 返岗日期+时刻，冬令时、仅工作日、半小时粒度；单测含精确值 26.5h 与三边界）；
- [x] 非编辑态点击关联流程标题跳转（旧 `showFlow:680-692`）：类别 `0` → `/flow/outapply?wfInstId=`，类别 `1` → `/flow/worktravel?wfInstId=`（视图单测断言 `/flow/outapply?wfInstId=900`）；
- [x] 详情回填（旧 `getDetail:705-724`）：业务实体键 `returnToWorkEarlyExtend`，附件键 `attaches`；
- [x] **保存无字段校验**（旧 `onSave:694-703`）；提交才校验（旧 `onSubmit:639-665`，5 条必填键序）。

---

## 五、流程框架与公共计算（`src/flow/` + 共享层）

- [x] 6 表单统一由 `src/flow/` 框架单份定义驱动 6 状态编辑/只读多态（`useFlowState` 原样承接 `isH/isFormEdit/isOprate/isCancel/isRecall/isAdmin`，不设独立"草稿"态，D15）；
- [x] 统一动作栏（保存/提交/撤销/回退/选办理人/关联流程/打印/意见填写）经 `resolveFlowActions` + `useFlowActionController` 编排，对照旧模板按钮显隐条件（各旧文件 `:17-25` 与 TIP 注释）；
- [x] 附件统一 `OaAttachmentUpload`；打印统一 `printWithFallback`（`@/core/lodop`）；
- [x] 冬令时作息常数与半小时粒度工时累加、出差日历天折算、工作日/补班日判定、本月第 2 个工作日、考勤异常时限截止日、4 种时刻下拉生成器等公共纯函数沉淀于 `src/modules/flow/hr-attendance/composables/useAttendanceFlowShared.ts`（主 Agent 建，31 条单测全绿，3 分片只读复用零契约缺口）；
- [x] **确定性初始化守卫替代旧 `countdown()/watchLock` 轮询锁**（LI-059；旧 `WorkTravelApply.vue:1289-1299`、`OutApply.vue:953-963`）；
- [x] `importance` 6 表默认值均为 `'1'`（与休假试点 `'0'` 不同，按旧代码）。

---

## 六、打印 / 导出行为

- [x] 旧前端 4 表（unusual/overtime/worktravel/outapply）打印按钮在模板中被注释、2 表（销假/提前返岗）启用；新框架按任务卡 §2.2 统一保留打印动作（`canPrint: true`），差异登记第八节（LI-CAND-1）；
- [x] 打印走 `printWithFallback`，无导出 Excel 行为（6 表均无）。

---

## 七、机器门禁（D18）

- [x] 所有新增/修改文件 ≤ 400 有效行（`max-lines` 跳过空行与注释）：最长 `useWorkTravelForm.ts` 483 总行/391 有效行、`useReturnToWorkEarlyForm.ts` 497 总行/390 有效行，均通过；单测文件不在 `src/**` 门禁范围；
- [x] 零直调 `axios`/`@/core/http`（全目录 grep 核实，接口仅经 `src/api/`）；
- [x] 颜色/字号/间距一律设计令牌（`pnpm check:colors` 通过）；
- [x] `pnpm format:check`（Prettier）通过；
- [x] `pnpm verify`（typecheck + lint + format:check + check:colors + test:unit + build）全绿（见第十节）。

---

## 八、旧代码疑似问题专节（只登记不擅改，供 Owner 裁定）

### 8.1 主 Agent 普查候选（LI-CAND-1 ~ 10）

| # | 位置（旧前端 `文件:行`） | 问题描述 | 迁移处理 |
|---|---|---|---|
| LI-CAND-1 | `AttendanceUnusual.vue:16-17`、`WorkOvertime.vue:16`、`WorkTravelApply.vue:16-17`、`OutApply.vue:16` | 打印按钮在模板中被注释（4/6 表） | 新框架统一保留打印（任务卡 §2.2 要求），行为差异记录在案 |
| LI-CAND-2 | `OutApply.vue:633-645`、`WorkOvertime.vue:458-464`、`WorkTravelApply.vue:956-962`、`ReturnToWorkEarlyApply.vue:694-703` | 保存不执行表单校验（注释或缺失），仅提交校验 | 原样保留 |
| LI-CAND-3 | `AttendanceUnusual.vue:441,484,489` | `checkDate` 提示语为"未打卡时间"而字段为"未打卡日期"；`new Date(y, m, 31)` 在 30 天月会滑入下月 | 原样保留 |
| LI-CAND-4 | `AttendanceUnusual.vue:458-475` | 补办时限计数中周末补班日（workDays）实际不参与计数 | 原样保留（`getSecondWorkDayOfApplyMonth` 复刻并注释） |
| LI-CAND-5 | `ResumptionFromLeave.vue:545-547`、`ReturnToWorkEarlyApply.vue:506-508` | `deleteFile()` 将附件置为 `{}`（应为 `[]`） | 新实现按"清空数组"处理（可见行为一致） |
| LI-CAND-6 | `ResumptionFromLeave.vue:323-328,125,423-428` | 销假 `totalDays` 无自动计算、编辑态手工填写；`showVacationResidue` 引用不存在的 `form.holidayType`（恒 undefined 死计算） | 按源码保留手工填写；死计算不迁移 |
| LI-CAND-7 | `WorkTravelApply.vue:562,592-595,832-835,1234-1287,1289-1299` | `calculateWorkHours`/`getPreviousWorkday` 死代码（调用被注释）、`console.log` 调试输出、`countdown` 轮询锁 | 不迁移；轮询锁以 `isInitializing` 守卫替代（LI-059） |
| LI-CAND-8 | `ResumptionFromLeave.vue:751`、`ReturnToWorkEarlyApply.vue:711,753` vs 其余表单 `attachs` | 附件键名 `attaches`/`attachs` 两种拼写不一致 | 接口契约零改动，原样保留 |
| LI-CAND-9 | 任务卡 §2.2 与 `docs/migration-ledger.md:162` 称 `WorkTravelApply.vue` 含"行程明细、Quill 富文本说明" | 基准 `76d34685` 实际源码中二者均不存在（仅残留 `.msg-publish.quill-editor` 样式类 `:1326-1332` 与注释包裹 `:86-87`） | 按实际源码迁移，差异上报（分片 B 复核确认） |
| LI-CAND-10 | `AttendanceUnusual.vue:340-352` | `checkIdentity/preCheck` 身份预校验整段被注释 | 不迁移，登记 |

### 8.2 分片 A 上报候选（A-CAND-1 ~ 5）

| # | 位置 | 问题描述 | 迁移处理 |
|---|---|---|---|
| A-CAND-1 | `WorkOvertime.vue:359` | 新建态赋值 `form.wfTitle = applyManName + '_加班申请'`，但模板绑 `defWfTitle`、载荷也用 `defWfTitle`，该赋值永不生效（死代码） | 不迁移，登记 |
| A-CAND-2 | `WorkOvertime.vue:305-306,321-322` + `:309-311,325-327` | 清空冲突时间会再次触发 watch，`new Date('')` 得 NaN，走自动计算分支把 `workHours` 置为 `'NaN'`（用户可见） | **原样复刻**（测试显式断言 `'NaN'`），待 Owner 裁定 |
| A-CAND-3 | `WorkOvertime.vue:207,213` | beginTime/endTime 必填提示语为"请选择休假开始/结束时间"（加班表单抄了休假文案） | 原样保留消息文案 |
| A-CAND-4 | `WorkOvertime.vue:391,398` | 只读态 `util.format(ms数值)` 会因数值无 `.replace` 抛 TypeError（仅当后端返回毫秒数时） | 新实现只读展示兼容 Date/数值/字符串，属健壮性修正 |
| A-CAND-5 | `AttendanceUnusual.vue:16-17`、`WorkOvertime.vue:16` | 打印按钮在模板中被注释 | 同 LI-CAND-1，统一 `canPrint: true` |

### 8.3 分片 B 上报候选（B1 ~ B8）

| # | 位置 | 问题描述 | 迁移处理 |
|---|---|---|---|
| B1 | `WorkTravelApply.vue:592-595` | 出差"不允许后补出差流程（上一个工作日）"校验整段被注释，而外出同款 `OutApply.vue:431-434` 启用——两表行为不一致 | 不迁移注释代码，登记 |
| B2 | `WorkTravelApply.vue:562`、`:814-859` | `calculateWorkHours()` 调用被注释，totalHours 恒为联动时置 0 的遗留值但仍随载荷提交（冗余字段） | 契约零改动，原样提交 |
| B3 | `WorkTravelApply.vue:411-413`、`:79-82` | 编辑态切换交通工具后 vehicleName 不同步（仅详情回填时赋值），载荷携带陈旧/空 vehicleName | 复刻旧行为（不联动），登记 |
| B4 | `WorkTravelApply.vue:577-584` | endDate 校验在 beginDate/beginHour 缺失时先 `$set(endDate,{value:null})` 再读 `endDate.value.getTime()`，抛 TypeError（靠 Vue watcher 错误兜底） | 新实现加空值守卫，可见行为一致 |
| B5 | `WorkTravelApply.vue:556-563`、`OutApply.vue:394-401` | 同日 endHour<beginHour 清空 endHour 后仍调用计算，`parseTimeString(null)` 抛 TypeError，天数/工时静默不更新 | 新实现清空后跳过重算，可见行为一致 |
| B6 | `OutApply.vue:652` | onSubmit 前置校验直接读 `beginDate.getMonth()`，空表单提交抛 TypeError（无字段校验保护） | 新实现加空值守卫，空表单改走字段校验提示 |
| B7 | `OutApply.vue:242,249` | beginDate/endDate 必填提示语为"请选择休假开始/结束时间"（沿袭休假表单文案） | 原样复刻，登记 |
| B8 | 任务卡 §2.2 / 台账 | 出差表单"行程明细/Quill"与基准源码不符 | 同 LI-CAND-9，按实际源码迁移 |

### 8.4 分片 C 上报候选（C-1 ~ C-9）

| # | 位置 | 问题描述 | 迁移处理 |
|---|---|---|---|
| C-1 | `ReturnToWorkEarlyApply.vue:795` | 提示文案"当前没有可处理的**处理流程**"疑为"出差流程"笔误 | 原样保留，代码内已注释标注 |
| C-2 | `ReturnToWorkEarlyApply.vue:363,658` | `console.log` 调试输出 | 不迁移 |
| C-3 | `ReturnToWorkEarlyApply.vue:890` | `calculateWorkHours` 内 `form.returnToWorkEarlyDate.value.setHours(...)` 就地改写表单日期（副作用） | 新实现仅用于计算，不改写表单状态 |
| C-4 | `ReturnToWorkEarlyApply.vue:727` | `getUploadData` 就地改写 `form.relevanceFlow.value = ....wfInstId`（重复提交双重取值） | 新实现仅在载荷中取值 |
| C-5 | `ReturnToWorkEarlyApply.vue:920-921` | 内层循环用 `curDate.setHours(...)` 改循环变量后再取 `new Date(...)`，依赖副作用 | 共享层 `calculateWorkHoursInRange` 等价复刻并通过单测 |
| C-6 | `ReturnToWorkEarlyApply.vue:683,685` | `showFlow` 用 `=== 0/1` 严格比较，详情回填若为字符串则跳转失效 | 保留 `===`，`applyDetail` 中类别归一为 Number 防御 |
| C-7 | `ReturnToWorkEarlyApply.vue:698-702` vs `ResumptionFromLeave.vue:861-867` | 保存成功后前者 `history.go(-1)` 返回、后者留在本页，两表不一致 | 新实现统一走框架 saveProcess（留在本页） |
| C-8 | `ResumptionFromLeave.vue:423-428` | `showVacationResidue` 引用不存在的 `form.holidayType`（死计算） | 不迁移（同 LI-CAND-6） |
| C-9 | `ResumptionFromLeave.vue:323-328` | `totalDays` 无自动计算、编辑态手工填写（任务卡描述与源码不符） | 按源码保留（同 LI-CAND-6） |

---

## 九、分片核对表（Subagent 汇报 → 主 Agent 汇总打勾）

### 9.1 Subagent A（考勤异常申诉 + 加班申请）— 已完成并复核

- [x] `useAttendanceUnusualForm.ts`（429 行）/ `AttendanceUnusualView.vue`（184 行）：字段回填、节假日/补班日联动（时限校验）、申诉明细校验、保存/提交与打印，单文件 ≤ 400 行；
- [x] `useWorkOvertimeForm.ts`（446 行）/ `WorkOvertimeView.vue`（208 行）：字段回填、工时自动计算、校验、保存/提交与打印，单文件 ≤ 400 行；
- [x] `tests/unit/modules/flow/hr-attendance/unusual-overtime.spec.ts` 全绿（38 例，主 Agent 复跑确认）；
- [x] 汇报含逐项 `文件:行` 证据与旧问题候选（见 8.2）。

### 9.2 Subagent B（出差申请 + 外出申请）— 已完成并复核

- [x] `useWorkTravelForm.ts`（483 总行/391 有效行）/ `WorkTravelApplyView.vue`（348 行）：同行人员选人、行程日期时刻联动、天数折算、校验、保存/提交与打印；
- [x] `useOutApplyForm.ts`（478 总行/384 有效行）/ `OutApplyView.vue`（270 行）：冬令时工时计算、补办时限校验、联动、保存/提交与打印；
- [x] `tests/unit/modules/flow/hr-attendance/travel-out.spec.ts` 全绿（55 例，主 Agent 复跑确认）；
- [x] 汇报含逐项 `文件:行` 证据与旧问题候选（见 8.3）。

### 9.3 Subagent C（销假流程 + 提前返岗）— 已完成并复核

- [x] `useResumptionFromLeaveForm.ts`（384 行）/ `ResumptionFromLeaveView.vue`（271 行）：关联原单选择与类别回填、跳转查看、校验、保存/提交与打印；
- [x] `useReturnToWorkEarlyForm.ts`（497 总行/390 有效行）/ `ReturnToWorkEarlyView.vue`（290 行）：关联流程类别/原单选择、实际工时重算、范围校验、跳转查看、保存/提交与打印；
- [x] `tests/unit/modules/flow/hr-attendance/resumption-return.spec.ts` 全绿（19 例，主 Agent 复跑确认）；
- [x] 汇报含逐项 `文件:行` 证据与旧问题候选（见 8.4）。

### 9.4 主 Agent 收口

- [x] `src/modules/flow/hr-attendance/routes.ts` 汇总 6 条路由（承接旧路由名/路径/标题），`src/app/router.ts` 仅追加导入与展开；
- [x] 本核对表逐项打勾（依据：3 分片逐项 `文件:行` 证据汇报 + 主 Agent 复跑全部单测/ESLint/Prettier/typecheck/check:colors/verify + 关键载荷与门禁抽查）；
- [x] `pnpm verify` 全绿（见第十节）；
- [x] 分支 commit（不合并 main、不 push），输出审查汇报。

---

## 十、验证结果（收口填写，均为真实执行）

| 命令 | 退出码 | 关键输出 |
|---|---|---|
| `pnpm install`（worktree） | 0 | Done in 11.7s（lockfile 无变化） |
| `pnpm vitest run tests/unit/modules/flow/hr-attendance/shared.spec.ts` | 0 | 31 passed |
| `pnpm vitest run tests/unit/modules/flow/hr-attendance/unusual-overtime.spec.ts` | 0 | 38 passed |
| `pnpm vitest run tests/unit/modules/flow/hr-attendance/travel-out.spec.ts` | 0 | 55 passed |
| `pnpm vitest run tests/unit/modules/flow/hr-attendance/resumption-return.spec.ts` | 0 | 19 passed |
| `pnpm typecheck`（vue-tsc -b） | 0 | 零错误 |
| `pnpm lint`（eslint .） | 0 | 无输出 |
| `pnpm format:check` | 0 | All matched files use Prettier code style |
| `pnpm check:colors` | 0 | 通过：未发现硬编码色值 |
| `pnpm test:unit`（全量） | 0 | 含本任务 4 个 spec 共 143 例全绿 |
| `pnpm build` | 0 | ✓ built in 48.99s |
| `pnpm verify`（组合门禁） | 0 | typecheck→lint→format:check→check:colors→test:unit→build 全链路通过 |

**未验证说明**：后端未启动（按 AGENTS.md §8/D19，联调后端由 Owner 自行启动），全部单测使用 mock/fixture，`pnpm verify` 不依赖后端；未做真实浏览器端到端（Playwright e2e）与真实接口联调，运行时联调边界需审查/验收阶段在 Owner 环境下覆盖。
