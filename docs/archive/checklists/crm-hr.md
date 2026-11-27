# 任务核对表 T-0022：阶段 3 第三层第 3 卡 —— 人事档案、组织职务与员工合同管理（`/crm/*` 人事档案部分共 9 条路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0022` |
| **所属阶段** | 阶段 3：业务模块批量迁移 —— 第三层（各业务域顶层管理列表与台账页，`D24`） |
| **任务分支** | `feat/T-0022-crm-hr` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0022`（唯一工作目录，自 `main@95143c4` 创建） |
| **参照的旧前端基准 commit** | `87d191f7b87b4bebfe65c0c6693f53be1bad4a95`（开工时 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 实测；该 commit 下 8 个目标页面源码均干净，仓库内其他无关改动不涉及本卡范围） |
| **新前端模块目录** | `src/modules/crm-hr/`（`routes.ts`、`types.ts`、`composables/` 8 个、`components/` 17 个、`views/` 8 个） |
| **新前端接口文件** | `src/api/crm/hr.ts`（统一出口）+ `hr-staff.ts` / `hr-org.ts` / `hr-training.ts` / `hr-contract.ts` / `hr-roster.ts`（按 D18 `max-lines` 400 行门禁拆分；**未修改** `src/api/index.ts`、`src/api/staff/index.ts`（仅再导出其 `pageStaffApi`/`pageValidStaffApi`）及其他 API 文件） |
| **本表编写与勾选方式** | 第一阶段（编码前）依据旧前端源码（`D:\hf-project\oa\frontend`）与后端 Controller/Domain/Mapper（`D:\hf-project\oa\backend`，只读）逐条整理；第二阶段（编码后）逐项读取新代码与旧源码行为比对后勾选，条目后备注新代码 `文件:行` 依据 |

说明：本表只登记已对照旧前端/后端源码 `文件:行` 核实的行为基线；旧前端行号均基于上述基准 commit。**任务卡与旧源码不一致处统一在「§十二 差异说明」记录，取舍原则为旧源码与后端实际实现优先**（与 T-0017 核对表惯例一致）。勾选结果：**85 / 85 条已全部勾选**（含 §十一 LI 落实 11 条、§十三 验证 6 条）。

---

## 二、模块路由注册（公共项）

- [x] **`src/modules/crm-hr/routes.ts` 导出路由数组**：导出 `crmHrRoutes: RouteRecordRaw[]`，首元素为 `/crm` 根路由（`redirect: '/crm/staff'`，`meta.title` 人事管理）+ 8 条相对路径子路由，由 `src/app/router.ts` 在 `AppShell` children 内、兜底路由之前展开注册；绝对路径子路由嵌套已核验 vue-router@4.6.4 源码（`dist/vue-router.cjs:1170-1177`：子路径以 `/` 开头时不拼接父路径、父级无动态参数无告警）。新实现依据：`src/modules/crm-hr/routes.ts:10-77`。
- [x] **`src/app/router.ts` 改动最小化**：仅新增 1 行 import、1 行中文注释、1 行展开；未修改 `docs/migration-ledger.md` 与 `docs/legacy-issues.md`。新实现依据：`src/app/router.ts:19`（import）、`:187-188`（注释 + `...crmHrRoutes`，展开于 `...systemDictMenuOrgRoutes` 之后、兜底路由之前）。
- [x] **9 条路由逐条对齐**（路径 / 路由名 / `meta.title`）：`/crm`→`CrmRoot`(人事管理)、`/crm/staff`→`CrmStaff`(员工管理)、`/crm/staffstate`→`CrmStaffState`(员工状态管理)、`/crm/duty`→`CrmDuty`(职务管理)、`/crm/post`→`CrmPost`(岗位管理)、`/crm/training`→`CrmTraining`(培训管理)、`/crm/contract`→`CrmContractTemplate`(合同管理)、`/crm/staffContract`→`CrmStaffContract`(员工合同)、`/crm/rosterManage`→`CrmRosterManage`(花名册管理)；旧对照 `src/router/crm/index.js:16-111`；新实现依据 `routes.ts:12-76`；单测断言见 `tests/unit/crm-hr.spec.ts` 路由 describe（`router.resolve` 校验 name/title/嵌套层级）。

---

## 三、`/crm/staff` 员工管理（`views/CrmStaffView.vue`）

- [x] **路由与注册**：见 §二；旧组件 `src/views/crm/staff/Staff.vue`（1481 行）+ `StaffGrid.vue`（428）+ `StaffEdit.vue`（749）+ `StaffSelector.vue`（270）。
- [x] **页面结构**：左侧机构树 + 右侧员工面板 + 两个页签（`基本信息` / `详细信息【姓名】`，未选员工时禁用、标题动态）。新实现依据：`CrmStaffView.vue:96-99`（`OaOrgTree :exclude-virtual="true" :show-state-switch="false"`）、`:104-143`（el-tabs + `personInfoTitle` 计算属性）、`:145`（`@node-click="staffBase.handleOrgNodeClick"`）。
- [x] **查询参数**：`{ pageNo, pageSize: 10, entId, orgId, staffName, stationName, deleteMark: 0, state }`；`state` 默认 `1`，复选框取消勾选传 `''`；`orgId/entId` 取自树节点点击；查询/翻页回第 1 页。新实现依据：`staffPure.ts:49-61`（`createStaffQuery`）、`useStaffBase.ts:85-107`（loadData 全字段）、`:182-195`（search/reset 重置页码）、`:197-209`（树节点点击）；旧对照 `StaffGrid.vue:79-85,222-225`、`Staff.vue:1268-1285`。
- [x] **表格列顺序**：勾选 / 员工姓名 `staffName` / 岗位 `stationName` / 移动电话 `mobile` / 机构 `orgName` / 操作；`row-key="staffId"`；`(兼:…)` 后缀由后端拼接（`DefStaffBaseServiceImpl.java:360-387`），前端不重复实现。新实现依据：`StaffGridPanel.vue:117-121`（列定义）、`:124`（row-key）。
- [x] **工具栏与批量**：新增（未在左侧树选机构时提示「请选择新增员工所属的机构！」）、批量删除/批量启用/批量停用（空选禁用 + `checkBatchSelection` 前置校验 + 确认「您确认删除/启用/停用选中的信息吗？」）。新实现依据：`StaffGridPanel.vue:87-116`（工具栏与禁用条件）、`useStaffBase.ts:216-223`（新增前置校验）、`:280-326`（批量 + `crmHrPure.ts:144-170` 校验）。
- [x] **行内操作**：编辑、删除（确认「您确认删除员工吗？」→ `POST /staff/base/delete` 裸 id 数组）、停用（`state==1`，确认「您确认停用员工【姓名】吗？」）、启用（`state==0`，确认「您确认启用员工【姓名】吗？」）。新实现依据：`StaffGridPanel.vue:131-172`、`useStaffBase.ts:225-279`。
- [x] **跨企业写保护**：选中机构 `entId` 与登录用户 `entId` 不同时工具栏禁用，行内按钮同步禁用。新实现依据：`useStaffBase.ts:73-83`（`crossEnterprise` 计算属性，取 `useAuthStore().userInfo.entId`）、`StaffGridPanel.vue:90-115,133-171`。
- [x] **保存（新增/修改）**：`POST /staff/base/add` / `update`；成功「添加成功！」/「修改成功！」；`birthday/officeDate` 转 epoch 毫秒（空值不转）。新实现依据：`useStaffBase.ts:328-352`（handleSubmit）、`staffPure.ts:203-250`（buildStaffSavePayload + `crmHrPure.ts:20-30` toTimestamp）。
- [x] **员工编辑弹窗三页签**：「信息编辑 / 填写兼职信息 / 流程规则组（仅编辑态）」。新实现依据：`StaffEditDialog.vue:220-249`（el-tabs 三页签，规则组页签 `v-if="form.staffId"`）。
- [x] **信息编辑字段**：`staffState`(下拉,默认1)、`staffName`(必填,max10)、`sex`(男0/女1/保密2,默认'0')、`staffNo`(max20)、`orgName`+选机构、`superior`+选上级、`postId`(职务下拉)、`stationId`(岗位下拉,选职务后按 postId 重载)、`company`、`project`、`birthday`、`birthdayMonth`、`age`、`officeDate`、`mobile`(max11)、`email`(max30)、`emergency`、`emergencyPhone`(max30)、`province`(max11)、`county`(max30)、`idCard`(max30)、`jobLevel`(基层员工0/管理层员工1)、`address`(max30)、头像上传；`orgId` 为空回填左侧树选中机构；`birthday`/`officeDate` 回显经 `toDateInputValue` 归一化（后端返回 `yyyy-MM-dd HH:mm:ss`）、提交经 `toTimestamp` 转毫秒。新实现依据：`StaffInfoFormPane.vue:53-227`（全部字段）、`:229-243`（头像 `OaAttachmentUpload` + `buildFileUrlById` 预览）、`StaffEditDialog.vue:91-92,95-96`（日期回显归一化）、`useStaffBase.ts:109-136`（三个下拉数据源）、`:138-165`（按职务过滤岗位）、`staffPure.ts:222-223`（提交毫秒转换）；旧对照 `StaffEdit.vue:9-175,295-346`。
- [x] **兼职信息**：行模型 `{orgId,orgName,superiorId,superior,postId,stationId,company,project}`，默认 1 行空白行；「添加兼职信息」追加空行；每行「选择机构/选择上级/删除」；兼职岗位下拉数据源 `partTimeStationList[index]`；提交时全部为空 → `partTimeInfoList: []`，任一行任一键为空 → 提示「如员工存在身兼多职情况，需完整填写所有兼职信息，请核对后重新提交」并阻断；**编辑时先拉 `/staff/base/info` 再与列表行合并，兼职列表保留行数据**（详情接口不返回兼职表，避免保存时后端先软删再全量重插丢失既有兼职）。新实现依据：`StaffPartTimePane.vue:36-118`（行渲染与事件）、`StaffEditDialog.vue:181-216`（增删行 + reload-part-time）、`useStaffBase.ts:225-248`（handleEdit 合并）、`staffPure.ts:96-108,153-170,330-352`（空行/完整性判定/合并）、`:236-239`（空数组提交）。
- [x] **流程规则组页签**：加入规则组（流程类型下拉 → 规则组下拉 → `POST /flowGroup/addStaff {groupId, staffIds:[staffId]}`）、移除（确认「确认将该员工从规则组「名称」中移除？」→ `POST /flowGroup/removeStaff`）、列表 `GET /flowGroup/listByStaffId`。新实现依据：`StaffRuleGroupTab.vue:35-121`（列表/加入/移除）、`:88-103`（wf 下拉 + 按 wfId 拉规则组）；复用 `@/api/flow/engineManage`（T-0019 已交付，只读 import）。
- [x] **详细信息页签表单**：`startWorkDate`、`professionWorkYear`、`professionManageYear`、`departureTime`(日期)、`departureReason`、`inTime`(日期)、`workYear`、`idCard`(max18,placeholder「身份证号码,必填」)、`idTerm`、`maritalStatus`(未婚0/已婚1/离异2/未知3)、`politicalStatus`(团员0/党员1/群众2/未知3)、`nextDate`、`partTimeList`；`GET /staff/base/infoDetail` 回显；保存校验身份证（失败「身份证号码错误!请重新核对！」并阻断），`departureTime/nextDate/inTime` 转毫秒后 `POST /staff/base/saveDetail`，成功「保存成功！」并回拉。新实现依据：`StaffDetailPanel.vue:78-160`（表单）、`useStaffDetail.ts:84-97`（loadDetail）、`:99-121`（saveDetail + 校验）、`staffPure.ts:252-264`（载荷）。
- [x] **人员附件子页签**：类型多选弹窗（字典 `staffFileInfoType`，至少选一项）；每类型一段上传区 + 文件列表（预览/下载/删除，复用 `OaAttachmentUpload`）；保存 `POST /staff/contract/saveStaffFile {staffId, atts}`；`GET /staff/contract/getStaffFile` 回显并反补类型列表。新实现依据：`StaffAttachmentPanel.vue:36-140`（类型弹窗 + 分段上传）、`useStaffDetail.ts:123-177`（addAttachTypes/saveAttachments/loadStaffFile/attachsOfType）。
- [x] **三类经历子页签**：工作经历（`companyName/post/beginDate/endDate`，上限 3）、项目经历（`beginDate/endDate/scale/post`，上限 3）、教育经历（`education`/`mode`/`beginDate`/`endDate`/`school`/`major`，上限 2）；弹窗确定只入本地数组（各自校验、各自上限提示），各页签「保存」分别调 `savePrecv/saveProject/saveEdu`；行删除确认「您确认删除吗？」；教育 `educationName` 由字典反查；编辑回显经 `toDateInputValue` 归一化（教育经历为 VARCHAR 毫秒串，已存记录日期保存时原样回传不被清空）。新实现依据：`StaffExperiencePanel.vue:44-130`（三套列 + 工具栏）、`StaffExperienceDialog.vue:52-158`（三套表单）、`useStaffDetail.ts:209-262`（打开/回显归一化）、`:256-306`（分支校验）、`:308-380`（删除/保存）、`staffPure.ts:266-326`（载荷与反查）、`crmHrPure.ts:20-56`（toTimestamp 兼容毫秒串）。
- [x] **接口契约零改动**：`GET /staff/base/page`、`POST /staff/base/{add,update,delete}`、`GET /staff/base/{enable,disable}?staffId=`、`POST /staff/base/{enableBatch,disableBatch}`、`GET /staff/base/infoDetail`、`POST /staff/base/saveDetail`、`GET /staff/contract/{getStaffFile,saveStaffFile}`、`GET /staff/pre/get`、`POST /staff/pre/savePrecv`、`GET /staff/project/get`、`POST /staff/project/save`、`GET /staff/edu/get`、`POST /staff/edu/saveStaffInfo`、`GET /sm/org/tree`、`GET /custom/dict/getDictValByKeyCode`、`GET /staff/state/page`、`GET /staff/post/page`、`GET /staff/station/page`、`POST /upload`。新实现依据：`src/api/crm/hr-staff.ts`（全量）、`hr-org.ts`、`src/api/crm/hr.ts:18-22`（barrel）；单测逐组断言见 `tests/unit/crm-hr.spec.ts` API 契约 describe。
- [x] **LI-093 落实**：见 §十一。

---

## 四、`/crm/staffstate` 员工状态管理（`views/CrmStaffStateView.vue`）

- [x] **路由与注册**：见 §二；旧组件 `src/views/crm/state/StaffState.vue`（480 行）。
- [x] **查询参数**：`{ entId: '', state: '', deleteMark: '', stateName: '', pageNo: 1, pageSize: 10 }`（页面无查询控件，恒为空串；冗余空串参数按零改动原则原样发送）；`GET /staff/state/page`。新实现依据：`useStaffState.ts:39-62`（createQuery + loadData）、`hr-org.ts:66-72`；旧对照 `StaffState.vue:172-177,255-271`。
- [x] **表格列**：勾选（`stateId`）/ 序号（`type="index"`）/ 状态名称 `stateName` / 排序 `sort` / 备注 `remark` / 操作；`row-key="stateId"`。新实现依据：`CrmStaffStateView.vue:76-82`。
- [x] **工具栏与批量**：添加、批量删除/批量启用/批量停用（空选禁用；批量删除后回第 1 页，启停保持当前页）；确认与提示文案同 §三批量规则。新实现依据：`CrmStaffStateView.vue:44-75`、`useStaffState.ts:152-186`。
- [x] **行内操作**：编辑、删除（确认「您确认要删除该员工状态?」）、停用（`state==1`，确认「您确认停用该员工状态?」）、启用（`state==0`，确认「您确认启用该员工状态?」）。新实现依据：`CrmStaffStateView.vue:84-99`、`useStaffState.ts:103-150`。
- [x] **编辑弹窗**：`stateName`(必填,max50)、`sort`(必填,默认 0)、`remark`(max50)、`state`(启用状态开关,默认开)、`isDisable`(是否禁用账号开关,默认关)，布尔提交转 1/0；编辑回填 `state`/`isDisable` 由 1/0 转布尔。新实现依据：`StaffStateEditDialog.vue:36-130`（表单与回填）、`:131-152`（payload 布尔转 1/0）。
- [x] **单条启停与删除**：`GET /staff/state/{delete,enable,disable}?stateId=`；批量 `POST /staff/state/{deleteBatch,enableBatch,disableBatch}`（裸 id 数组）。新实现依据：`hr-org.ts:74-116`、`useStaffState.ts:103-186`。
- [x] **后端行为备注**：add 时后端强制 `state=1`（`StaffStateController.java:84-85`），弹窗开关选“关”不生效——保持原样并记 §十二。

---

## 五、`/crm/duty` 职务管理（`views/CrmDutyView.vue`）

- [x] **路由与注册**：见 §二；旧组件 `src/views/crm/duty_manage/Duty.vue`（729 行）。
- [x] **左右双栏结构**：左「职务类型」+ 右「职务」；左栏行点击设选中类型、行高亮、重载右栏；复选框单元格不冒泡。新实现依据：`CrmDutyView.vue:66-108`（双栏 grid + 面板 ref 同步）、`useDutyManage.ts:123-134`（handleCateRowClick）、`PostCatePanel.vue:88-92`（`highlight-current-row` + `@row-click`）。
- [x] **左栏查询**：`GET /staff/post/pageCate { entId: '', deleteMark: 0, pageNo, pageSize: 10 }`；列：勾选（`postCateId`）/ 简称 `shortName` / 全称 `fullName` / 排序 `sort` / 操作（编辑/删除，无启用停用）。新实现依据：`useDutyManage.ts:64-76`、`PostCatePanel.vue:95-108`。
- [x] **右栏查询**：`GET /staff/post/page { pageNo, pageSize: 10, deleteMark: 0, postCateId }`；**初始 `postCateId=''` 不过滤 → 展示全部职务**；列：勾选（`postId`）/ 简称 / 全称 / 职务类型 `postCateName` / 排序 / 操作。新实现依据：`useDutyManage.ts:78-90`、`:52-56`（初始空串）、`PostPanel.vue:89-105`。
- [x] **左栏弹窗**：`shortName`(必填,max20)、`fullName`(必填,max30)、`sort`(必填,默认 10)；`POST /staff/post/addCate` / `updateCate`；删除确认「您确认要删除该职务类型?」→ `POST /staff/post/deleteCate`（裸 Long body）；批量删除 `POST /staff/post/deleteCateBatch`，成功后同时刷新左右栏并清空两栏选中。新实现依据：`PostCateEditDialog.vue:33-79`、`useDutyManage.ts:146-210`。
- [x] **右栏弹窗**：`shortName`(必填,max20)、`fullName`(必填,max30)、`sort`(必填,默认 10)；新增时补 `postCateId=当前左栏选中行`；`POST /staff/post/add` / `update`；删除确认「您确认要删除该职务?」→ `POST /staff/post/delete`（单条也包数组）；批量删除自校验「请选择需要删除的职务」+ 确认「您确认删除用户吗？」（复制残留原样保留）；批量启停 `POST /staff/post/{enablePostBatch,disablePostBatch}`；单条 `GET /staff/post/{enablePost,disablePost}?postId=`。新实现依据：`PostEditDialog.vue:33-76`、`useDutyManage.ts:212-341`。
- [x] **「添加职务」禁用条件**：未选中左栏行时禁用（`hasSelectedCate`）。新实现依据：`CrmDutyView.vue:97`、`PostPanel.vue:56-64`。
- [x] **任务卡字段名差异**：按实际 `shortName/fullName/sort` 实现，记 §十二-3。

---

## 六、`/crm/post` 岗位管理（`views/CrmPostView.vue`）

- [x] **路由与注册**：见 §二；旧组件 `src/views/crm/post_manage/Post.vue`（503 行）。
- [x] **查询参数**：`GET /staff/station/page { pageNo, pageSize: 10, deleteMark: 0 }`；列：勾选（`stationId`）/ 职务名称 `postName` / 岗位简称 `shortName` / 岗位全称 `fullName` / 岗位类别 `type` / 排序 `sort` / 岗位职责 `stationDuty` / 任职资格 `qualifications` / 备注 `remark` / 操作。新实现依据：`useStationManage.ts:39-60`、`CrmPostView.vue:78-92`。
- [x] **`type` 值映射**：`0→基层员工`、`1→管理层员工`、其他→`/`。新实现依据：`crmHrPure.ts:201-210`（formatStationType）、`CrmPostView.vue:84-88`。
- [x] **职务下拉数据源**：`GET /staff/post/page { pageNo: 1, pageSize: 100000, deleteMark: 0 }` → `{ value: postId, label: shortName }`。新实现依据：`useStationManage.ts:62-72`。
- [x] **编辑弹窗**：`postId`(职务下拉，**保存要求已选**)、`shortName`(必填,max20)、`fullName`(必填,max30)、`sort`(必填,默认 10)、`type`(单选,默认空)、`stationDuty`(max30)、`qualifications`(max30)、`remark`(max30)；`POST /staff/station/add` / `update`。新实现依据：`StationEditDialog.vue:33-125`（字段与 `canSubmit` 含 `postId` 判定）、`:126-146`（payload）。
- [x] **行内与批量**：删除确认「您确认要删除该岗位?」（后回第 1 页）；**启用无确认框**（直接调用）；停用确认「您确认停用该岗位?」；批量 `POST /staff/station/{deleteBatch,enableBatch,disableBatch}`（批量删除后保持当前页）。新实现依据：`useStationManage.ts:111-192`（删除/启用无确认/停用/批量）、`CrmPostView.vue:94-112`。

---

## 七、`/crm/training` 培训管理（`views/CrmTrainingView.vue`）

- [x] **路由与注册**：见 §二；旧组件 `src/views/crm/training/Training.vue`（607 行）。
- [x] **左右双栏结构**：左「培训安排表」+ 右「培训记录」；新增左栏行点击联动（LI-094）。新实现依据：`CrmTrainingView.vue:66-100`、`useTrainingManage.ts:125-142`（handlePlanRowClick + clearRecordFilter）。
- [x] **左栏查询**：`POST /staff/train/page { pageNo, pageSize: 10 }`；列 `trainName` / `orgManName` / `beginDate` / `endDate` / 操作；日期展示 `yyyy-MM-dd`。新实现依据：`useTrainingManage.ts:62-74`、`TrainPlanPanel.vue:60-90`。
- [x] **左栏弹窗**：`trainName`(必填,max50)、`orgMan`(组织人下拉，源 `GET /staff/base/page {pageNo:1,pageSize:100000}`，保存要求非空)、`beginDate`(必填)、`endDate`(必填)；日期提交转毫秒并经 `validateDateRange` 阻断「开始日期不能大于结束日期！」；`POST /staff/train/save` / `update`；删除 **无确认框**（后回第 1 页）。新实现依据：`TrainPlanEditDialog.vue:74-87`（范围校验 + `buildTrainPlanPayload`）、`trainingPure.ts:26-34`（毫秒转换）、`useTrainingManage.ts:154-173`。
- [x] **右栏查询**：`POST /staff/trainrecord/page { pageNo, pageSize: 10, filter? }`；`filter:{ trainName }` 为 LI-094 联动；列 `trainName` / `beginDate` / `endDate` / `checkResult` / `appraisalResult` / 操作。新实现依据：`useTrainingManage.ts:76-95`（联动参数组装）、`TrainRecordPanel.vue:56-92`。
- [x] **右栏弹窗**：`trainName`(必填)、`beginDate`(必填)、`endDate`(必填)、`checkResult`(必填,max50)、`appraisalResult`(必填,max50)；日期提交转毫秒 + 起止范围校验；`POST /staff/trainrecord/save` / `update`；删除无确认框。新实现依据：`TrainRecordEditDialog.vue:88-98`、`trainingPure.ts:38-48`、`useTrainingManage.ts:189-206`。
- [x] **LI-094（培训部分）落实**：见 §十一。

---

## 八、`/crm/contract` 合同管理（模板与种类，`views/CrmContractTemplateView.vue`）

- [x] **路由与注册**：见 §二；旧组件 `src/views/crm/contract_manage/Contract.vue`（745 行）。
- [x] **左右双栏结构**：左「合同模板」+ 右「合同种类」；左栏行点击设 `tplId`、行高亮、重载右栏；右栏表格无分页。新实现依据：`CrmContractTemplateView.vue:65-105`、`useContractTemplate.ts:123-132`、`ContractCatePanel.vue:82-86`（`:show-pagination="false"`）。
- [x] **模板类型字典**：`GET /custom/dict/getDictValByKeyCode { keyCode: 'tplType' }`（经 `useDict('custom', 'tplType')`）。新实现依据：`useContractTemplate.ts:58-69`。
- [x] **左栏查询**：`POST /staff/finance/page { pageNo, pageSize: 10, tplName: '' }`；列：勾选（`tplId`）/ 序号 / 模板名称 `tplName` / 模板类型 `tplTypeName` / 合同模板附件 `fileName`（点击下载，`buildFileUrlByPath(filePath, token)`）/ 操作。新实现依据：`useContractTemplate.ts:71-83`、`ContractTplPanel.vue:100-131`、`:44-52`（下载地址）。
- [x] **左栏工具栏与批量**：添加、批量删除/批量启用/批量停用（空选禁用 + state 校验）；单条删除确认「您确认要删除该合同模板?」→ `GET /staff/finance/delete?tplId=`；停用确认「您确认停用该合同模板?」→ `GET /staff/finance/disableipl?tplId=`；启用确认「您确认启用该合同模板?」→ `GET /staff/finance/enableipl?tplId=`（**严禁改动拼写**）；批量 `POST /staff/finance/{deleteBatch,enableiplBatch,disableiplBatch}`。新实现依据：`useContractTemplate.ts:155-246`、`hr-contract.ts:74-116`。
- [x] **左栏弹窗**：`tplType`(字典下拉，**必选**)、`tplName`(必填,max30)、合同附件（单文件 `OaAttachmentUpload`，**新增必须上传**）；`POST /staff/finance/save`（`tplFileId`）/ `update`。新实现依据：`ContractTplEditDialog.vue:33-118`（`canSubmit` 要求 tplType + tplName + tplFileId）。
- [x] **右栏查询**：`GET /staff/finance/listcate?tplId=`（初始未选中时传 `''`，后端返回空）；列：勾选（`contractCateId`）/ 种类名称 `cateName` / 是否为入职合同 `isJoin`(1 是/0 否) / 到期提前提醒天数 `remindDay` / 操作。新实现依据：`useContractTemplate.ts:85-96`、`ContractCatePanel.vue:88-112`。
- [x] **右栏弹窗**：`cateName`(必填,max20)、`isJoin`(是1/否0,默认'1')、`remindDay`(必填,正整数)；新增时 `tplId` 取左栏选中行；「添加」未选左栏行时禁用且点击提示「请选择合同模板！」；`POST /staff/finance/addcate` / `updatecate`；删除确认「您确认要删除该合同种类?」→ `GET /staff/finance/deletecate?contractCateId=`；批量删除 `POST /staff/finance/deleteCateBatch`。新实现依据：`ContractCateEditDialog.vue:33-101`、`useContractTemplate.ts:248-321`。
- [x] **LI-094（合同模板部分）落实**：见 §十一。

---

## 九、`/crm/staffContract` 员工合同（`views/CrmStaffContractView.vue`）

- [x] **路由与注册**：见 §二；旧组件 `src/views/crm/contract_manage/StaffContract.vue`（600 行）。
- [x] **查询栏**：姓名 `staffName`（回车查询）、合同类型 `contractType`（10 选项 + 「请选择」）、查询/重置。新实现依据：`CrmStaffContractView.vue:41-64`、`types.ts:351-363`（STAFF_CONTRACT_TYPE_OPTIONS）。
- [x] **分页参数**：`POST /staff/contract/pageContract { pageNo, pageSize: 10, staffName, contractType, remark: '', startTime: '', endTime: '' }`（后三个冗余参数原样发送）；`onReset` 整体还原并回第 1 页。新实现依据：`useStaffContract.ts:29-36,63-77`、`hr-contract.ts:196-206`。
- [x] **表格列**：序号 / 签署人 `staffName` / 部门 `orgName` / 合同类型 `contractTypeName`(switch 1~10,default 其他合同) / 开始日期 `startDate` / 截至日期 `endDate` / 备注 `remark` / 操作；`row-key="staffContractId"`。新实现依据：`CrmStaffContractView.vue:78-110`、`crmHrPure.ts:195-199`（formatContractTypeName）。
- [x] **工具栏**：添加（打开弹窗，清空附件，标题「新增员工合同信息」）。新实现依据：`useStaffContract.ts:80-84`、`StaffContractEditDialog.vue:50`。
- [x] **弹窗两页签**：「员工合同」表单 + 「选择员工」选人（`OaStaffPickerDialog` 单选，回填 `staffName/staffId/orgName/orgId`）。新实现依据：`StaffContractEditDialog.vue:169-232`（双页签）、`:234-243`（选人回填）。
- [x] **弹窗字段**：选择员工（只读 + 选人按钮，`staffId` 必填）、员工机构（只读，`orgName` 必填）、合同类型（必填）、合同开始/结束日期（`el-date-picker value-format="YYYY-MM-DD"`）、备注（textarea）、合同附件（多选 `OaAttachmentUpload`）。新实现依据：`StaffContractEditDialog.vue:172-216`。
- [x] **保存体**：表单全字段 + `startDate`/`endDate`（`formatTimeStamp` 语义：空→`''`，否则毫秒）+ `staffContractAttachList`；起止日期经 `validateDateRange` 阻断「开始日期不能大于结束日期！」；`POST /staff/contract/save` / `update`；成功「修改员工合同信息成功！」/「添加员工信息成功！」。新实现依据：`StaffContractEditDialog.vue:262-290`（payload + 范围校验）、`useStaffContract.ts:92-107`。
- [x] **编辑**：直接接收行数据回填表单 + `GET /staff/contract/getAttachById?staffContractId=` 装载附件（LI-094）。新实现依据：`StaffContractEditDialog.vue:92-113`（编辑回填 + emit load-attachments）、`CrmStaffContractView.vue:31-35`（装载）、`useStaffContract.ts:125-137`。
- [x] **删除**：确认「您确认删除该条信息吗？」→ `GET /staff/contract/deleteStaffContract?staffContactId=`（原样保留拼写）。新实现依据：`useStaffContract.ts:109-123`、`hr-contract.ts:274-280`。
- [x] **任务卡差异**：任务卡 §3.7 所写「合同模板与合同种类联动下拉」在旧源码不存在，不实现，记 §十二-5。

---

## 十、`/crm/rosterManage` 花名册管理（`views/CrmRosterManageView.vue`）

- [x] **路由与注册**：见 §二；旧组件 `src/views/crm/staff/RosterManage.vue`（455 行）。
- [x] **页面结构**：导入/导出卡（「上传花名册Excel,同步更新至系统:」+ 选择文件 + 「下载花名册」）+ 87 列宽表（前 6 列固定左侧、横向滚动、`max-height`）+ 分页 + 页码跳转；无查询/重置、无排序、无确认弹窗。新实现依据：`CrmRosterManageView.vue:40-56`（导入导出卡）、`:58-95`（表格与跳转）。
- [x] **查询参数**：`POST /roster/pageRoster { pageNo, pageSize: 10 }`；`row-key="id"`。新实现依据：`useRosterManage.ts:24-47`、`hr-roster.ts:110-114`。
- [x] **87 列配置驱动渲染**：列 key/label 顺序与旧 `fileds`（`:228-316`）逐条一致，前 6 列 `fixed="left"`，`politicalStatus`/`maritalStatus` 原样直出。新实现依据：`rosterColumns.ts:14-121`（全量配置）、`CrmRosterManageView.vue:63-76`（`v-for` 渲染）；单测断言 87 列与前 6 固定列见 `tests/unit/crm-hr.spec.ts`。
- [x] **日期列格式化**：23 列 `yyyy-MM-dd` 沿用旧模板插槽；`monthBirth` 取 `MM`；教育经历 4 列与 `startWorkDate` 旧未格式化、新实现按毫秒串格式化（记 §十二）。新实现依据：`rosterColumns.ts`（format 标注）、`crmHrPure.ts:53-98`（formatDateSafe 兼容毫秒串）。
- [x] **Excel 导入（LI-018）**：扩展名校验 `.xlsx`/`.xls`（大小写敏感，复刻旧正则）；通过则 `POST /roster/excel/upload`（`FormData` 字段名 `file`，经 `uploadFiles`），成功「提交成功！」并**自动刷新列表**（LI-094）；不通过「仅支持提交excel文件进行解析！」；**绝不引入客户端 xlsx 解析库**。新实现依据：`useRosterManage.ts:69-90`、`hr-roster.ts:116-131`；`package.json` 无新增依赖（LI-018）。
- [x] **导出**：`GET /roster/download`，经 `downloadAndSaveBlob`（token 走请求头，免 URL 暴露 token）。新实现依据：`hr-roster.ts:133-137`、`useRosterManage.ts:92-100`。
- [x] **导入副作用备注**：后端上传成功后执行 `updateStaffInfoToSys()` 反写系统员工表（`RosterController.java:54-77`），已登记备查。

---

## 十一、LI-018 / LI-093 / LI-094 落实登记

- [x] **LI-018（死依赖）**：新仓不引入 `xlsx`/`xlsx-style`/SheetJS；`package.json` 无新增依赖；花名册导入经 `uploadFiles`（字段 `file`）走后端解析，导出经 `downloadAndSaveBlob` 走后端地址；全仓无客户端 Excel 解析代码。新实现依据：`hr-roster.ts:9,116-137`。
- [x] **LI-093 ① 日期组件**：旧 `StaffEdit.vue:89,105` 使用 `<vue-datepicker-local>` 但未 import/注册（`Staff.vue` 已正确注册）；新实现员工编辑弹窗出生日期/入职日期、详细信息页签离职/入职日期、三类经历弹窗日期、培训与员工合同日期控件统一 `el-date-picker value-format="YYYY-MM-DD"`。新实现依据：`StaffInfoFormPane.vue:150-160,164-174`、`StaffDetailPanel.vue:104-116,120-131`、`StaffExperienceDialog.vue:66-73,88-95,124-137`、`TrainPlanEditDialog.vue:106-120`、`TrainRecordEditDialog.vue:100-114`、`StaffContractEditDialog.vue:192-206`。
- [x] **LI-093 ② 校验失败漏 return**：旧 `Staff.vue:1357-1376`（`staffSaveHandler`）三段校验 toast 后无 `return` 仍继续提交，且 `:1354,1356` `new Date('').getTime()` 产生 `NaN`；新实现四段校验（姓名、邮箱格式、身份证必填+校验位、兼职完整性）全部阻断提交，日期经 `toTimestamp` 空值保护。新实现依据：`staffPure.ts:172-201`（validateStaffSubmit）、`useStaffBase.ts:328-340`（阻断后才提交）、`crmHrPure.ts:20-30,100-121`。
- [x] **LI-093 ③ 兼职选机构/选上级串台**：旧 `StaffEdit.vue:507-521,695-745` 以 `partTimeEdit/partTimeIndex` 记录选择目标但 `resetForm()`（`:609-626`）不复位，导致主表「选择机构/选择上级」回调误写入兼职行；新实现改为显式选择目标状态（`{kind:'main'} | {kind:'partTime', index}`）：每次打开选择器时设定、回填后清空、删兼职行时同步清理、弹窗关闭整体复位；同段行号 `:594-600` 的 `var params = []` 致兼职岗位下拉丢参缺陷一并修复。新实现依据：`StaffEditDialog.vue:63-67,125-179`（目标状态与回填）、`:181-216`（删行清理 + reload-part-time）、`useStaffBase.ts:138-165`（按 index 过滤岗位，主表 pageSize 100000 / 兼职 10000 分别保留）。
- [x] **LI-093 ④ 经历弹窗与残留数据**：旧 `Staff.vue:287-289,327-329` `:okDisabled="!okEdu"` 绑定教育表单校验（死绑定，恒可用）；新实现三类经历弹窗各自绑定自身表单校验与各自确定处理（本地行新增/替换），各页签「保存」分别调 `savePrecv/saveProject/saveEdu`；旧 `:1255-1264` 切换员工未先清空详情/附件/三类经历数据（`selAttaList` 跨员工累积）；新实现切换员工前整体重置再加载。新实现依据：`StaffExperienceDialog.vue:52-158`（三套独立表单）、`useStaffDetail.ts:256-306`（submitExperienceDialog 分支校验）、`:48-82`（resetDetailData）、`CrmStaffView.vue:71-88`（watch selectedStaff 先重置后加载）。
- [x] **LI-094 ① 培训记录保存崩溃**：旧 `Training.vue:554-563` `onRecordOk` 在 `let data` 声明前调用 `validateForm(data)` 抛 `ReferenceError`，培训记录新增/修改完全不可用；新实现弹窗内先组装载荷再提交（`handleRecordSubmit`），校验失败阻断，`save/update` 正常执行；安排与记录弹窗均补起止日期先后校验（旧 `Training.vue:388-420` vaildBegin/vaildEnd）。新实现依据：`TrainRecordEditDialog.vue:88-98`（canSubmit + payload）、`TrainPlanEditDialog.vue:74-87`、`crmHrPure.ts:57-77`（validateDateRange）、`trainingPure.ts`（毫秒转换）、`useTrainingManage.ts:189-199`。
- [x] **LI-094 ① 培训左右栏联动**：旧两表无行点击绑定、右栏全量；新实现点击左栏培训安排按该行 `trainName` 过滤右栏（`pageTrainRecordApi` 传 `filter:{trainName}`），再点同一行或「清除筛选」恢复全量；初始为全量（与旧一致）。新实现依据：`useTrainingManage.ts:76-95,125-142`、`TrainRecordPanel.vue:44-54`（筛选提示与清除按钮）、`hr-training.ts:76-86`。
- [x] **LI-094 ② 合同模板空值崩溃与恒真判断**：旧 `Contract.vue:571,650` 编辑回填 `v.toString()` 在 `tplType` 等为 `null` 时抛 `TypeError`，`:287` `okTpl` 判断包装对象恒真；新实现回填统一 `safeString` 空值保护，`okTpl` 基于真实值（`tplType` 已选 + 附件已传），合同种类新增前校验左栏已选中模板。新实现依据：`ContractTplEditDialog.vue:66-79`（safeString 回填）、:105-112（canSubmit）、`ContractCateEditDialog.vue:70-75`（safeString）、`useContractTemplate.ts:248-256`（种类新增守卫）。
- [x] **LI-094 ③ 员工合同**：旧 `StaffContract.vue:114,118` 使用 `<vue-datepicker-local>` 未注册致日期控件不渲染；新实现统一 `el-date-picker`；旧 `:338-340,489-497` 行内编辑/删除依赖 `@row-clicked` 冒泡先填表单（`updateCarMessage` 仅装附件）；新实现编辑/删除直接接收当前行 `row`（编辑回填行数据 + `getAttachById` 装附件）。新实现依据：`StaffContractEditDialog.vue:192-206,262-283`、`useStaffContract.ts:86-123`、`CrmStaffContractView.vue:104-109`。
- [x] **LI-094 ④ 花名册导入后刷新**：旧 `RosterManage.vue:368-379` 上传成功后 `// this.getRosterList()` 被注释、列表不刷新且页面无查询按钮；新实现导入成功后自动重查分页。新实现依据：`useRosterManage.ts:69-90`（`await loadData()`）；回归单测见 `tests/unit/crm-hr.spec.ts` LI-094 describe。

---

## 十二、差异说明（任务卡/台账表述与旧源码实证不符之处，一律以旧源码 + 后端为准）

1. **机构树路径**：任务卡写 `GET /org/tree`，实际为 `GET /sm/org/tree`（新仓 `getOrgTreeApi`/`OaOrgTree` 已实现该路径），直接复用不新增接口。
2. **员工详情接口**：任务卡写 `POST /staff/base/info {staffId}`；后端为 `@GetMapping("/info")`（`StaffHandler.java:94-97`），且旧前端 store `getStaff`（`store/modules/crm/staff/index.js:29-35`，含 `return staff` 未定义变量 bug）全仓无人 dispatch（死代码）。新实现定义为 GET `?staffId=`，编辑数据仍取自表格行（与旧页面实际行为一致）。
3. **职务/岗位字段名**：任务卡所写 `postCateName/remark`、`postCode/postName/postLevel/state/remark`、`stationCode/stationName` 与旧源码及后端 `DefPostCate`/`DefPostInfo`/`DefStationInfo` 不符，实际为 `shortName/fullName/sort(+type/stationDuty/qualifications/remark)`，按实际实现。
4. **培训字段名**：任务卡所写 `trainTopic/organizerId/organizerName/trainPlace/startTime/endTime/trainContent` 与记录字段 `trainId/trainee/trainTime/trainResult` 与旧源码不符，实际安排为 `trainName/orgMan/beginDate/endDate`、记录为 `trainName/beginDate/endDate/checkResult/appraisalResult`（无 `trainId`），按实际实现；联动按 `trainName` 过滤。
5. **员工合同无模板下拉**：任务卡 §3.7 所写「合同模板与合同种类联动下拉」在旧源码不存在（该页无任何 `/staff/finance/*` 调用、表单无模板下拉），不实现。
6. **`partTimeInfoList` 行字段**：任务卡所写 `{orgId,orgName,postId,postName,stationId,stationName,rank,directSuperior,directSuperiorName}` 与实际 `{orgId,orgName,superiorId,superior,postId,stationId,company,project}` 不符，按实际实现。
7. **附件字段名**：任务卡写合同模板/员工合同保存含 `atts`；实际模板传 `tplFileId`（单文件）、员工合同传 `staffContractAttachList`（数组），按实际实现。
8. **LI-093 台账表述更正**：①「`<a-date-picker>` 未注册（Staff.vue 与 StaffEdit.vue）」——全仓无 `a-date-picker`，实际只有 `StaffEdit.vue:89,105` 的 `<vue-datepicker-local>` 未注册；②「StaffEdit.vue:586 校验失败漏 return」——实际在 `Staff.vue:1357-1376`；④「`@ok` 误绑 `okEdu`」——实际错的是 `:okDisabled="!okEdu"` 死绑定。
9. **LI-094 台账表述更正**：①「`customRow` 仅 console.log」——无 `customRow`，两表根本未绑行点击；②「`okTpl` 判断 `!selectedLeftRow` 默认 `{}` 恒真」——无 `selectedLeftRow`，实际为 `Contract.vue:287` 包装对象恒真 + `:571/:650` `v.toString()` null 崩溃。
10. **页面结构差异**：任务卡「左侧企业下拉 + 组织机构树」——旧页无企业下拉（企业即机构树根节点）；「顶部操作栏（新增、修改、删除、启用、停用）」——旧为新增 + 批量删/启停 + 刷新，修改/删除/启停均为行内。
11. **「只显示有效员工」控件形态**：旧为「显示停用账号/隐藏停用账号」按钮（`StaffGrid.vue:30-31`），按任务卡口径改为复选框（语义一致：勾选 `state=1`，否则 `''`）。
12. **导出下载方式**：任务卡允许「统一下载工具或带 token 链接」；取 `downloadAndSaveBlob`（token 走请求头），旧为 `window.open` + URL token。
13. **旧代码新发现疑似问题（只登记上报，未擅改）**：① 员工状态 add 时后端强制 `state=1`，弹窗启用开关选“关”不生效（`StaffStateController.java:84-85`）；② 职务批量删除确认文案「您确认删除用户吗？」为复制残留（`Duty.vue:424`）；③ 职务批量删除成功后不清空选中（`Duty.vue:425-429`，新实现按仓库惯例清空）；④ 岗位「启用」无确认弹窗（`Post.vue:426-433`）、培训两次删除均无确认弹窗（`Training.vue:476-485,539-548`）——均按旧行为保持；⑤ 教育经历弹窗日期旧为纯文本输入（`Staff.vue:381-394` 注释掉日期控件），新实现改日期选择（后端列为 VARCHAR，提交毫秒串）；⑥ 花名册 `monthBirth` 的 `MM` 格式化、导入扩展名大小写敏感校验保持旧行为；⑦ 旧附件类型弹窗选定后永久禁用（`Staff.vue:1408-1420`）与 `@cancel` 变量名写错（`:414`）——新实现以“已用类型集合（随员工重置）”等价复现去重语义，取消按钮自然可用；⑧ 员工搜索后回到第 1 页（旧代码搜索不重置页码，`StaffGrid.vue:357-360`）。
14. **表单数值类型**：排序/提醒天数等旧代码以字符串提交，新实现经 `el-input-number` 以数字提交（Jackson 对 `Integer` 字段自动 coercion，语义等价）。
15. **日期字段统一契约（后端全局 Jackson 配置，`WebMvcConfigurer` 与 `Jackson2Object`）**：`ObjectMapper` 日期格式固定为 `SimpleDateFormat("yyyy-MM-dd HH:mm:ss")` 且 `null` 序列化为 `""`。据此：① `java.util.Date` 字段（员工 `birthday`/`officeDate`、详情 `inTime`/`departureTime`/`nextDate`、经历 `beginDate`/`endDate`、培训安排/记录 `beginDate`/`endDate`、员工合同 `startDate`/`endDate`）**提交必须传毫秒时间戳数值或 `yyyy-MM-dd HH:mm:ss` 字符串**，传 `YYYY-MM-DD` 会 `Unparseable date` → HTTP 400，GET 响应则为 `yyyy-MM-dd HH:mm:ss` 字符串；② `DefStaffEducation.beginDate/endDate` 为 VARCHAR，按旧前端实现以毫秒串存储，故 `toTimestamp`/`toDateInputValue` 必须识别纯数字毫秒串（否则已存记录日期在再次保存时被清空）；③ 起止日期先后校验在培训安排/培训记录/员工合同三处落地（旧 `Training.vue:388-420`、`StaffContract.vue:367-382`）。
16. **员工编辑数据来源**：旧前端直接用列表行数据打开编辑弹窗；新实现在此基础上先拉 `GET /staff/base/info` 合并最新详情（该接口不返回兼职表，兼职列表保留行数据），拉取失败回退行数据，行为与旧版等价且避免脏读。

---

## 十三、验证记录

| 命令 | 退出码 | 关键输出 |
|---|---|---|
| `pnpm typecheck` | 0 | 无输出（通过） |
| `pnpm lint` | 0 | 无输出（通过） |
| `pnpm format:check` | 0 | All matched files use Prettier code style! |
| `pnpm check:colors` | 0 | 通过：未在 src/ 中发现硬编码色值（共扫描 309 个文件） |
| `pnpm test:unit` | 0 | Test Files 59 passed（59）；Tests 889 passed（889），其中本卡 56 条（含审查退回 4 项缺陷的回归用例） |
| `pnpm build` | 0 | ✓ 2541 modules transformed；✓ built in ~16s（chunk 大小告警为既有主包告警，与本卡无关） |

> 说明：`pnpm verify` 以串联方式实跑，最终退出码 0（typecheck → lint → format:check → check:colors → test:unit → build 全绿）。上表为**审查退回修复后**的复跑结果（第二轮）；第一轮（commit `946632c`）同样全绿，但被审查指出 4 处日期契约缺陷（见 §十二-15），已修复并补充回归用例后复跑通过。
