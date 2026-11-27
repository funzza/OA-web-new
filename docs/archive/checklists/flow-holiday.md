# 任务核对表 T-0010：阶段 2 试点 ①——请假申请（HolidayApply，`/flow/holiday`）全链路（含手机 H5）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0010` |
| **所属阶段** | 阶段 2：公共框架与试点（试点 ① 标准流程表单全链路，`D11`） |
| **任务分支** | `feat/T-0010-pilot-holiday-apply` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0010` |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |

说明：核对表严格对照旧前端 `HolidayApply.vue`（1519 行）及后端相关 Controller/DTO 源码，逐项记录 `文件:行` 依据并在实现完成后打勾。

---

## 二、HTTP 与业务接口契约（旧前端与后端对照）

- [x] **请假流程表单标准三件套（基于 `createFlowFormApi('/busi/holiday')`）**：
  - 详情查询：`GET /busi/holiday/info?wfInstId=...`；旧前端 `HolidayApply.vue:1071`，后端 `HolidayController.java:94-97`；
  - 流程保存：`POST /busi/holiday/save`；旧前端 `HolidayApply.vue:1161`，后端 `HolidayController.java:50-54`；
  - 流程提交：`POST /busi/holiday/submit`；旧前端 `HolidayApply.vue:1111`，后端 `HolidayController.java:62-86`；
  - 保存/提交请求体契约：`HolidaySaveSubmitPayload` 严格对照 `HolidayApply.vue:1118-1153` 与 `WfHoliday.java:18-45`：
    - `wfBaseMsg: { wfInstId, wfId, wfTitle, importance, nextStaffId }`
    - `holiday: { wfInstId, holidayType, beginDate, endDate, beginHour, endHour, applyDate, totalDays, tripReason }`
    - `attachs: UploadedFileItem[]`
    - 时间字段传输毫秒时间戳（`Date.parse`），时刻字段去除末尾“时”字（如 `"08:30"`）。
- [x] **本年节假日与周末补班日接口（`src/api/flow/holiday.ts`）**：
  - 本年节假日：`GET /sm/exceptionDays/get/thisYear/festival`；旧前端 `HolidayApply.vue:1034`，后端 `ExceptionDaysController.java:140-155`；
  - 本年周末补班日：`GET /sm/exceptionDays/get/thisYear/weekendWorkDay`；旧前端 `HolidayApply.vue:1045`，后端 `ExceptionDaysController.java:161-175`。
- [x] **5 类假期剩余额度查询接口（`src/api/flow/holiday.ts`）**：
  - 年假余额（`holidayType === '5'`）：`GET /staff/hol/getAnnualVacationResidue`；旧前端 `HolidayApply.vue:685`，后端 `HolController.java:688-709`；
  - 评优奖励假余额（`holidayType === '1'`）：`GET /staff/hol/getAwardVacationResidue`；旧前端 `HolidayApply.vue:703`，后端 `HolController.java:713-753`；
  - 加班调休假余额（`holidayType === '10'`）：`GET /staff/hol/getWorkVacationResidue`；旧前端 `HolidayApply.vue:716`，后端 `HolController.java:805-813`；
  - 外派调休假余额（`holidayType === '8'`）：`GET /staff/hol/getExpatriateVacationResidue`；旧前端 `HolidayApply.vue:729`，后端 `HolController.java:757-799`；
  - 月休假余额（`holidayType === '12'`）：`GET /staff/hol/getMonthlyVacationResidue`；旧前端 `HolidayApply.vue:742`，后端 `HolController.java:817-850`。
- [x] **员工详情查询接口（`src/api/staff/index.ts` 增补）**：
  - `getStaffInfoDetailApi({ staffId })`：`GET /staff/base/infoDetail`；旧前端 `HolidayApply.vue:675`，后端 `StaffHandler.java:255-265`；返回员工年假资格 `haveAnnualVacation`。
- [x] **复用接口与聚合导出**：
  - 复用 `getOrgInfoApi({ orgId })`（`GET /sm/org/info`，`src/api/sys/org.ts`）；
  - 复用 `getDictValuesApi('holidayType')`（`GET /sm/dict/val/list`，`src/api/sys/dict.ts`）；
  - 接口在 `src/api/index.ts` 聚合导出，严守 D18 机器门禁。

---

## 三、工时折算与纯函数计算逻辑（`useHolidayCalc.ts`）

- [x] **工作时刻生成（`buildClockTimeOptions`）**：
  - 对照旧前端 `HolidayApply.vue:1055-1064`（`getClockTime`）；
  - 从 `08:00` 至 `18:00` 每 30 分钟一个档位（18 点仅生成 18:00），生成 21 个带 `'时'` 选项（`'08:00时'`～`'18:00时'`）；
  - 提供 `normalizeHourValue` 剥离末尾 `'时'`、`formatHourDisplay` 补齐末尾 `'时'`。
- [x] **工时与请假天数计算（`calculateHolidayTotalDays`）**：
  - 对照旧前端 `HolidayApply.vue:326-332,757-1013`（阶段 2 `T-0010` 基于 `87d191f` 夏季作息实现；阶段 4 `T-0060` `7313131` 已同步旧前端 PR #137 `f0c619f` / `76d3468` 冬令时改动）；
  - 基础常数（冬令时同步后）：`MORNING_START = '08:30'`、`MORNING_END = '12:00'`、`AFTERNOON_START = '13:00'`、`AFTERNOON_END = '17:00'`、`WORK_HOURS_PER_DAY = 7.5`、`LUNCH_BREAK_HOURS = 1`、`MATERNITY_LEAVE_MAX_DAYS = 75`（上午 `08:30–12:00` `3.5h` + 下午 `13:00–17:00` `4.0h` = `7.5h`）；
  - 产假分支（`holidayType === '4'`）：按自然日 `Math.ceil((endDate - beginDate) / (24 * 3600 * 1000))` 计算；超过 75 天返回拦截警告；
  - 非产假分支：
    - 本部人员（`isExpatriate === 1`）：排除周六日（含周末补班日 `workDays`），排除法定节假日 `holidays`；
    - 外派人员（`isExpatriate === 0`）：不扣除周末与节假日；
    - 上下班界限平移调整（`adjustToValidWorkTime`）：早于 08:30 归至 08:30；午休 12:00～13:00 调整；晚于 17:00 调整；
    - 半天判断（`isHalfDayBeginEnd`）：上午 08:30～12:00 或下午 13:00～17:00 算 3.75 小时；跨午休扣除 1 小时；
    - 最终折算天数 `totalDays = (totalHours / 7.5).toFixed(2)`。
- [x] **请假类型不可变过滤（`filterHolidayTypes`，落实 `LI-060`）**：
  - 对照旧前端 `HolidayApply.vue:618-754`；
  - 按部门类型 `orgType`（`org.type`）剔除：
    - `0` 或 `2`：剔除 `['7', '12', '13']`（冬休假、月休假、路程假）；
    - `1`：剔除 `['12']`（月休假）；
    - `3`：剔除 `['5']`（年假）；
  - 按资格与余额剔除：
    - `haveAnnualVacation !== 1` 或 `annualVacationResidue <= 0`：剔除 `'5'`（年假）；
    - `awardVacationResidue <= 0`：剔除 `'1'`（评优奖励假）；
    - `workVacationResidue <= 0`：剔除 `'10'`（加班调休假）；
    - `expatriateVacationResidue <= 0`：剔除 `'8'`（外派调休假）；
    - `monthlyVacationResidue <= 0`：剔除 `'12'`（月休假）；
  - 采用不可变 `.filter()` 派生，彻底根治旧代码 `forEach` 中 `splice` 导致的下标偏移漏删问题。
- [x] **默认流程标题生成（`buildDefaultHolidayWfTitle`）**：
  - 对照旧前端 `HolidayApply.vue:387-389`；
  - 格式：`${applyManName}_${tripReason}_${holidayTypeName}_${totalDays}天_请假申请`。
- [x] **日期/时间防倒签与时序校验纯函数**：
  - 对照旧前端 `HolidayApply.vue:416-531`；
  - `validateBeginDateChange`：早于今日零点拦截；
  - `validateBeginHourChange`：需先选开始日期，今日所选时刻早于当前时刻拦截；
  - `validateEndDateChange`：需先选开始时间，结束日期不能早于开始日期；
  - `validateEndHourChange`：需先选结束日期，同一天结束时刻不能小于开始时刻。
- [x] **保存/提交完整表单校验（`validateHolidayForm`）**：
  - 对照旧前端 `HolidayApply.vue:1169-1276`（`checkForm`）；
  - 严格保持旧前端 11 步校验顺序与文案：
    1. 必传附件类型（`['3', '4', '6', '7', '9', '13']`）无附件拦截；
    2. 请假类型必填；
    3. 开始日期必填；
    4. 开始时刻必填；
    5. 结束日期必填；
    6. 结束时刻必填；
    7. 岗位类别必填；
    8. 请假天数必须为正数；
    9. 请假事由必填；
    10. 非产假跨月拦截（开始日期与结束日期不在同一年月）；
    11. 5 类假期余额超限拦截（`'1'`、`'5'`、`'8'`、`'10'`、`'12'`）。

---

## 四、表单状态编排与视图多态（`useHolidayForm.ts` 与 `HolidayApplyView.vue`）

- [x] **状态机与生命周期编排（`useHolidayForm.ts`）**：
  - 接入 `useFlowState()`、`resolveFlowActions()` 与 `useFlowActionController()`；
  - 初始化守卫 `isInitializing` 替代旧缺陷轮询锁（落实 `LI-059`，剔除死方法 `getSecondWorkDayOfMonth`）；
  - 并发加载字典与节假日/补班日数据；新建态自动填入当前登录人基础信息，已有实例态准确回填。
- [x] **视图单份定义驱动多态（`HolidayApplyView.vue`）**：
  - 严格遵守 `AGENTS.md` §6：严禁编写编辑/只读两套模板，基于 `FlowShell` + `FlowSection` + `FlowFieldGrid` 单份定义驱动 6 状态展示；
  - 区块 01 流程基础信息：流程标题（编辑态 `el-input`，只读态展示）、紧急程度（普通/紧急/特急）；
  - 区块 02 休假基本信息：申请人、申请部门、请假类型、请假开始时间（日期+时刻）、请假结束时间（日期+时刻）、岗位类别（`v-if="flowState.isFormEdit"`）、申请时间、请假天数、请假事由；
  - 区块 03 附件列表：复用 `OaAttachmentUpload`，编辑态支持上传/删除，只读态保留预览与下载；
  - 填表说明：插槽挂载制度说明（冬休假工资规则、6 类假必传附件要求）。
- [x] **桌面端与手机 H5 响应式（`D11`）**：
  - 桌面端双列网格 + 右侧粘性导航；
  - 手机 H5（`< 768px`）流式单列、日期与时刻控件弹性自适应、底部固定审批动作栏。
- [x] **路由注册与权限对齐**：
  - `src/app/router.ts` 注册 `/flow/holiday`，设置 `meta: { title: '休假流程申请', skipMenuAuth: true }`，对齐白名单免配菜单即可访问。

---

## 五、单元测试与机器门禁核验

- [x] **单元测试覆盖**：
  - `tests/unit/modules/flow/holiday-calc.spec.ts`：覆盖时刻生成、工时/自然日计算、本部/外派差异、产假 75 天上限、不可变过滤（LI-060）、防倒签与 11 项表单校验；
  - `tests/unit/modules/flow/holiday-apply-view.spec.ts`：覆盖 6 状态多态视图渲染、岗位类别条件显隐、按钮显隐、保存/提交/回退/选人弹窗与打印交互。
- [x] **D18 机器门禁实跑验证**：
  - 单文件 ≤ 400 行；
  - 零硬编码颜色，色值全部引用设计令牌；
  - 零 `eslint-disable`、零 `@ts-ignore`；
  - `pnpm verify` 全绿通过（退出码 0）。
- [x] **迁移台账状态更新**：
  - `docs/migration-ledger.md` 第 165 行 `/flow/holiday` 状态由 `开发中` 更新为 `待验收`。
