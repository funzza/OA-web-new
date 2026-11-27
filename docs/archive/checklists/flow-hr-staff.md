# 任务核对表 T-0048：阶段 3 · 人事招聘、入转离与合同社保类流程表单（7 条 `/flow/*` 路由）

## 一、基本信息

| 字段 | 内容 |
|---|---|
| **任务卡号** | `T-0048` |
| **所属阶段** | 阶段 3（业务模块批量迁移 · `D24` 第四层「流程内部具体表单」7 卡并行批次 ③） |
| **任务分支** | `feat/T-0048-flow-hr-staff` |
| **任务 Worktree** | `D:\hf-project\oa-worktrees\oa-web-T-0048` |
| **参照的旧前端基准 commit** | `76d3468578c79a71bf2c14c58f364049fc76109a`（开工只读执行 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 核实无误） |
| **卡内编排** | 主 Agent（Worker）统筹 + 4 个分片 Subagent 并行（A 求职+招聘 / B 入职+合同签署 / C 转正+社保 / D 离职） |

说明：本核对表严格对照旧前端 `human_resource` 目录下 7 个流程表单（合计 7,856 行）、`src/views/project/show/ProjectList.vue`、`src/common/js/utils/util.js`、`src/router/flow/index.js`、`src/Constant.js` 及后端相关 Controller 源码，逐项记录 `文件:行` 依据。打勾口径依 `docs/decisions.md` `D22` 第 4 条：**以「对照旧源码」为打勾标准**，差异来自任务卡授权或 Owner 裁定的条目可以打勾并注明依据，单测覆盖不作为打勾条件。

---

## 二、路由与挂载（旧 `src/router/flow/index.js`）

- [x] **7 条路由的 path / name / meta.label 逐条对齐旧前端**：
  - `/flow/jobapply`｜`jobapply`｜求职申请 —— 旧 `src/router/flow/index.js:591-598`；
  - `/flow/RecruitApply`｜`RecruitApply`｜招聘申请 —— 旧 `:632-639`；
  - `/flow/StaffEntryApply`｜`StaffEntryApply`｜员工入职流程 —— 旧 `:736-743`；
  - `/flow/StaffContractSignApply`｜`StaffContractSignApply`｜员工合同签署 —— 旧 `:744-751`；
  - `/flow/RegularWorkerApply`｜`RegularWorkerApply`｜员工转正申请 —— 旧 `:624-631`；
  - `/flow/resignApply`｜`resignApply`｜离职申请 —— 旧 `:608-615`；
  - `/flow/SocialSecurityTransfer`｜`SocialSecurityTransfer`｜社保增、减员申请 —— 旧 `:728-735`。
- [x] **`skipMenuAuth` 一律不设**（任务卡 §3「白名单（`skipMenuAuth`）：否」）：只读核实 7 条路径均不在旧 `src/Constant.js:44-51` 的 `ignoreAuthPage` 46 条白名单内，故按 `D15` 由菜单树 `menuUrl` 全等匹配放行，与旧前端行为一致。
- [x] **大小写兼容**：`jobapply` 全小写、`SocialSecurityTransfer`/`StaffEntryApply` 等大小写混写路径原样保留，依赖 `src/app/router.ts` 的 `sensitive: false` / `strict: false`（`LI-043` / `D15`）。
- [x] **统一经模块 `routes.ts` 导出后由 `src/app/router.ts` 展开**：新增 `src/modules/flow/hr-staff/routes.ts` 导出 `flowHrStaffRoutes`，`src/app/router.ts` 仅追加 1 行 import 与 1 行 spread（任务卡 §4 允许的唯一改动方式）；组件一律懒加载，与旧前端生产环境 `() => import(...)` 口径一致。

---

## 三、HTTP 与业务接口契约（旧前端与后端对照）

> 接口路径、请求参数、字段名与旧页面严格一致（AGENTS.md §6「接口契约零改动」），看似冗余的参数原样保留。本卡接口层统一落在 `src/api/flow/hr-staff/`，只读复用 `@/api/crm/hr-org`、`@/api/signature`、`@/api/sys/dict`、`@/api/project/core`、`@/api/project/build` 的既有封装，**未修改任何既有 API 文件与 `src/api/index.ts`**。

### 3.1 求职申请 `/busi/jobApply/*`

- [x] 详情：`GET /busi/jobApply/info`（参数 `{ wfInstId }`）；旧 `JobApply.vue:644`；响应 `{ jobApply, wfBaseMsg, fileInfos }`（旧 `:645-647`）；
- [x] 保存：`POST /busi/jobApply/save`；旧 `JobApply.vue:633`；
- [x] 提交：`POST /busi/jobApply/submit`；旧 `JobApply.vue:587`；
- [x] 保存/提交请求体契约 `{ jobApply, wfBaseMsg, fileInfos }`：旧 `JobApply.vue:733-737`；
  - `jobApply`：`form` 全字段取值后，`startDate1/startDate2/endDate1/endDate2` 经 `util.formatTimeStamp` 转毫秒时间戳（旧 `:706-717`），`isProject == 0` 时 `projectId` 置 `''`（旧 `:718-720`），删除 `applyManName` 与 `applyDate`（旧 `:721-722`），`wfCode = 'jobApply'`（旧 `:723`）；
  - `wfBaseMsg`：`{ wfInstId, wfId, wfTitle: defWfTitle, importance, nextStaffId }`（旧 `:725-731`）；
  - `fileInfos`：附件列表（旧 `:736`）。
- [x] 项目基本信息：`GET /project/detail/get/formInfo`（参数 `{ projectId }`）；旧 `JobApply.vue:691`；新前端委托本仓既有 `src/api/project/core.ts:217` 的 `getProjectFormInfoApi`（薄封装再导出为 `getProjectFormInfoForHrStaffApi`），不重复定义同一路径。

### 3.2 招聘申请 `/busi/recruit/*`

- [x] 详情：`GET /busi/recruit/info`（参数 `{ wfInstId }`）；旧 `RecruitApply.vue:924`；响应 `{ wfBaseMsg, recruitExtend, attaches }`（旧 `:926-928`）；
- [x] 保存：`POST /busi/recruit/save`；旧 `RecruitApply.vue:857`；
- [x] 提交：`POST /busi/recruit/submit`；旧 `RecruitApply.vue:898`；
- [x] 请求体契约 `{ recruitExtend, wfBaseMsg, attaches }`：旧 `RecruitApply.vue:836-839`；
  - `recruitExtend`：全字段取值，删除 `applyDate`（旧 `:820`），`wfCode = 'recruitApply'`（旧 `:821`），`expectDate` 经 `util.formatTimeStamp` 转毫秒时间戳（旧 `:823-825`）；
  - `wfBaseMsg`：`{ wfInstId, wfId, wfTitle: defWfTitle, importance, isHide, nextStaffId }`（旧 `:827-834`）；
  - `attaches`：附件列表（旧 `:839`）。**注意与求职申请的 `fileInfos` 键名不同，未做统一**。
- [x] 项目基本信息：`GET /project/detail/get/formInfo`；旧 `RecruitApply.vue:984`。

### 3.3 员工入职流程 `/busi/staffEntry/*` + `/staff/{state,station,post}/page`

- [x] 详情：`GET /busi/staffEntry/info`（参数 `{ wfInstId }`）；旧 `StaffEntryApply.vue:877`；响应 `{ wfBaseMsg, staffBaseExtend, staffEntryApplyExtend, staffContractList, onlineSealAttachInfos }`（旧 `:880-884`）；
- [x] 保存：`POST /busi/staffEntry/save`；旧 `StaffEntryApply.vue:1231`；
- [x] 提交：`POST /busi/staffEntry/submit`；旧 `StaffEntryApply.vue:1327`；
- [x] 请求体契约 `{ wfBaseMsg, staffContractList, staffBaseExtend, staffEntryApplyExtend }`：旧 `StaffEntryApply.vue:1389-1393`；
  - `staffBaseExtend`：全字段取值，删除 `applyDate`，`wfCode = 'staffEntryApply'`，`officeDate`/`birthday` 经 `util.formatTimeStamp`（旧 `:1343-1351`）；
  - `staffContractList[]`：`startDate`/`endDate`/`contractType`/`remark` 取值后挂 `staffContractAttachList = contract.attachs`（旧 `:1360`），`settingEnableStatus` 为真时 `fileSealList = attachs.map(a => ({ fileId: a.fileId, sealIdList: (a.sealList||[]).map(s => s.seqId) }))`、否则 `[]`（旧 `:1362-1370`），`startDate`/`endDate` 再经 `util.formatTimeStamp`（旧 `:1375-1378`）；
  - `staffEntryApplyExtend`：固定 `{ wfCode: 'staffEntryApply' }`（旧 `:1393`）。
- [x] 员工状态分页：`GET /staff/state/page`，参数恒为 `{ entId:'', state:1, deleteMark:0, stateName:'', pageNo:1, pageSize:10000 }`（五个恒传参数原样保留）；旧 `StaffEntryApply.vue:941-952`；新前端委托本仓既有 `src/api/crm/hr-org.ts:58` 的 `pageStaffStateApi`；
- [x] 岗位分页：`GET /staff/station/page`，初始参数 `{ pageNo:1, pageSize:100000, deleteMark:0 }`；旧 `StaffEntryApply.vue:953-961`；委托既有 `src/api/crm/hr-org.ts:295` 的 `pageStationApi`；
- [x] 职务分页：`GET /staff/post/page`，参数 `{ pageNo:1, pageSize:100000, deleteMark:0 }`；旧 `StaffEntryApply.vue:962-970`；委托既有 `src/api/crm/hr-org.ts:208` 的 `pagePostApi`；
- [x] 职务联动岗位：`GET /staff/station/page` 追加 `postId`；旧 `StaffEntryApply.vue:972-982`；
- [x] 线上签章启用状态：`GET /esignSettingController/getEnableStatus`；旧 `StaffEntryApply.vue:1033`；委托既有 `src/api/signature/index.ts:143` 的 `getEsignEnableStatusApi`。

### 3.4 员工合同签署 `/busi/staffContractSignApply/*` + `/esignFlow/signFlowDetail*`

- [x] 详情：`GET /busi/staffContractSignApply/info`（参数 `{ wfInstId }`）；旧 `StaffContractSignApply.vue:568`；响应 `{ wfBaseMsg, staffContractSignApply, staffContractDtoList, onlineSealAttachInfos }`（旧 `:571-576`）；
- [x] 保存：`POST /busi/staffContractSignApply/save`；旧 `StaffContractSignApply.vue:679`；
- [x] 提交：`POST /busi/staffContractSignApply/submit`；旧 `StaffContractSignApply.vue:713`；
- [x] 请求体契约 `{ wfBaseMsg, staffContractDtoList, staffContractSignApply }`：旧 `StaffContractSignApply.vue:660-664`；
  - `staffContractSignApply`：全字段取值，删除 `applyDate`，`wfCode = 'staffContractSignApply'`（旧 `:620-621`）；
  - `staffContractDtoList[]`：与入职的 `staffContractList` 结构一致，但**键名为 `staffContractDtoList`，未做统一**（旧 `:662`）。
- [x] 签章进度（按附件）：`GET /esignFlow/signFlowDetailByFileId`（参数 `{ fileId }`）；旧 `StaffContractSignApply.vue:725`；本仓 `src/api/signature/index.ts` 无此封装，按本卡允许路径新增，响应复用既有 `SignFlowDetail` 契约；
- [x] 签章详情（按流程实例）：`GET /esignFlow/signFlowDetailByWfInstId`（参数 `{ wfInstId }`）；旧 `StaffContractSignApply.vue:982`；同上新增；
- [x] 线上签章启用状态：`GET /esignSettingController/getEnableStatus`；旧 `StaffContractSignApply.vue:735`。

### 3.5 员工转正申请 `/busi/regularWorker/*` + `/busi/jobApply/list`

- [x] 详情：`GET /busi/regularWorker/info`（参数 `{ wfInstId }`）；旧 `RegularWorkerApply.vue:814`；响应 `{ wfBaseMsg, regularWorkerExtend, attaches }`（旧 `:816-818`）；
- [x] 保存：`POST /busi/regularWorker/save`；旧 `RegularWorkerApply.vue:763`；
- [x] 提交：`POST /busi/regularWorker/submit`；旧 `RegularWorkerApply.vue:804`；
- [x] 请求体契约 `{ regularWorkerExtend, wfBaseMsg, attaches }`：旧 `RegularWorkerApply.vue:742-745`；
  - `regularWorkerExtend`：全字段取值，删除 `applyDate`，`wfCode = 'regularWorkerApply'`，`hireDate`/`probationPeriodEndDate` 经 `util.formatTimeStamp`（旧 `:722-731`）。
- [x] 可绑定的求职申请流程列表：`POST /busi/jobApply/list`，参数仅 `{ defaultName: userName }`；旧 `RegularWorkerApply.vue:857-867`；
- [x] 绑定关联流程：`POST /busi/regularWorker/bindingFlow`，参数 `{ wfInstId, relevanceFlowId }`；旧 `RegularWorkerApply.vue:876-879`；
- [x] 项目基本信息：`GET /project/detail/get/formInfo`；旧 `RegularWorkerApply.vue:845`；
- [x] 跳转关联求职申请单：`/flow/jobapply?wfInstId=<id>`；旧 `RegularWorkerApply.vue:894-898`。

### 3.6 离职申请 `/busi/resignApply/*`（13 个接口）

- [x] 详情：`GET /busi/resignApply/info`（参数 `{ wfInstId }`）；旧 `ResignApply.vue:1091`；响应 `{ wfBaseMsg, resignApply, fileInfo, licenceInfos }`（旧 `:1094-1097`）；
- [x] 保存：`POST /busi/resignApply/save`；旧 `ResignApply.vue:1341`；
- [x] 提交：`POST /busi/resignApply/submit`；旧 `ResignApply.vue:1298`；
- [x] 请求体契约 `{ resignApply, wfBaseMsg, licences }`：旧 `ResignApply.vue:1224-1228`；
  - `resignApply`：全字段取值，删除 `applyDate`，`wfCode = 'resignApply'`，`hireDate`/`expectedDepartureTime` 经 `util.formatTimeStamp`（旧 `:1199-1207`），`attachId = attach.fileId`（旧 `:1227`）；
  - `licences`：由 `licences` 映射为 `[{ licenceId, expiration }]`，`expiration` 经 `util.formatTimeStamp`（旧 `:1209-1213`、`:1240-1246`）。
- [x] 证书交接查询：`GET /busi/resignApply/getCertExchange`（参数 `{ handoverId }`）；旧 `ResignApply.vue:1436`；响应回填 `certExchangeForm` 三个字段（旧 `:1437-1439`）；
- [x] 证书交接保存：`POST /busi/resignApply/saveCertExchange`；旧 `ResignApply.vue:1572`；
- [x] 部门交接保存：`POST /busi/resignApply/saveDeptExchange`；旧 `ResignApply.vue:1585`；
- [x] 证书费用交接保存：`POST /busi/resignApply/saveCertFeeExchange`；旧 `ResignApply.vue:1599`；
- [x] 行政交接保存：`POST /busi/resignApply/saveAdminExchange`；旧 `ResignApply.vue:1612`；
- [x] 财务交接保存：`POST /busi/resignApply/saveFinanceExchange`；旧 `ResignApply.vue:1626`；
- [x] 人事交接保存：`POST /busi/resignApply/saveHrExchange`；旧 `ResignApply.vue:1639`；
- [x] 6 个交接保存的载荷统一为「对应交接表单 + `handoverId`」（旧 `:1568-1569`、`:1581-1582`、`:1595-1596`、`:1608-1609`、`:1622-1623`、`:1635-1636`），且保存成功后统一回调 `onFinishProc()` 走调度提交（旧 `:1573`、`:1586`、`:1600`、`:1613`、`:1627`、`:1640`）；
- [x] 交接汇总：`GET /busi/resignApply/getHandoverRes`（参数 `{ handoverId }`）；旧 `ResignApply.vue:1666`；响应 **25 个字段**按旧 `:1668-1692` 的归属分别回填 6 张交接表单（行政 7 + 部门 2 + 证书 3 + 证书费用 5 + 财务 3 + 人事 5）。
  - **注意**：任务卡 §2.2/第四步写的「交接汇总 21 个字段」与旧代码不符，实际为 25 个（见第八节 P-29），本卡按实际字段数实现并配测。

### 3.7 社保增、减员申请 `/busi/socialSecurityTransfer/*`

- [x] 详情：`GET /busi/socialSecurityTransfer/info`（参数 `{ wfInstId }`）；旧 `SocialSecurityTransfer.vue:859`；响应 `{ wfBaseMsg, socialSecurityTransfer, fileInfos }`（旧 `:861-882`）；
- [x] 保存：`POST /busi/socialSecurityTransfer/save`；旧 `SocialSecurityTransfer.vue:843`；
- [x] 提交：`POST /busi/socialSecurityTransfer/submit`；旧 `SocialSecurityTransfer.vue:753`；
- [x] 请求体契约 `{ socialSecurityTransfer, wfBaseMsg, fileInfos }`：旧 `SocialSecurityTransfer.vue:823-825`；
  - `socialSecurityTransfer` 为**显式白名单字段**（旧 `:774-796`）：`wfInstId`、`wfCode: 'SocialSecurityTransfer'`、`staffName`、`departmentName`、`base`、`enterprise`、`personal`、`amount`、`startDate`、`endDate`、`remark`、`type`、`typeOfInsurance`、`pensionInsurance`/`employmentInjuryInsurance`/`unemploymentInsurance`/`medicalInsurance`/`maternityInsurance`/`housingProvidentFund`（初始 0，命中 `selected` 置 1）、`relatedCompany`；
  - **`typeOfInsurance` 旧 `data` 中未定义该字段（提交时值为 `undefined`），按接口契约零改动原样保留该键**（见第八节问题上报 P-14）；
  - `wfBaseMsg`：`{ wfInstId, wfId, wfTitle: defWfTitle, importance, nextStaffId }`（旧 `:766-772`）。
- [x] 缴费公司字典：`GET /custom/dict/getDictValByKeyCode`（参数 `{ keyCode: 'payCompany' }`）；旧 `SocialSecurityTransfer.vue:511` 与 `src/store/modules/system/dict/index.js:192-198`；委托既有 `src/api/sys/dict.ts:41` 的 `getCustomDictValByKeyCodeApi`。

### 3.8 项目选择弹窗（4 个表单共用）

- [x] 登记人列表：`GET /project/build/listRegistrant`；旧 `src/views/project/show/ProjectList.vue:221-223`；委托既有 `src/api/project/build.ts:48` 的 `listBuildRegistrantApi`；
- [x] 在建项目分页：`POST /project/build/page`；旧 `ProjectList.vue:237-248`（经 store `projectBuildPage`）；委托既有 `src/api/project/build.ts:56` 的 `pageBuildProjectApi`；
- [x] 查询参数严格对齐旧 `ProjectList.vue:176-188`：`{ projectCate:'', keyword, registrant, manager:'', engineer:'', startTime:'', endTime:'', areaName:'', bidDate:'', pageNo:1, pageSize:5 }`——**七个恒空筛选项原样保留，且不发送 `flag`**（与 `src/modules/flow/reimburse` 的 `flag: 6` 不同，未做统一）。
- [x] **证照选择弹窗（离职申请用）**：`GET /licence/info/page`；旧 `ResignApply.vue:660`（`LicenceInfoGrid`）→ store `getLicenceManagePage`（`src/store/modules/licenceManage/index.js:52-57`）；参数 `{ professionalName, cateId, ownerName, pageNo:1, pageSize:5 }`；只读复用既有 `src/api/licence/index.ts:142` 的 `pageLicenceInfoApi`，未修改该文件。
- [x] **附件上传/预览/下载**：统一收口至 `@/api/file` 既有能力（`uploadAttachmentApi` 等）；旧代码自行拼接 `Constant.apiBaseUrl + '/upload'` 与 `/dlid/<fileId>/1?token=`（如旧 `JobApply.vue:760-761`、`ResignApply.vue:1177-1179`），新实现按仓库既有约定不再手拼 URL（`src/api/file-url.ts`）。

---

## 四、共享地基（主 Agent 统筹建立，4 个分片只读复用）

- [x] **`src/api/flow/hr-staff/`（8 个文件）**：`job-apply.ts`、`recruit-apply.ts`、`staff-entry.ts`、`staff-contract-sign.ts`、`regular-worker.ts`、`resign-apply.ts`、`social-security-transfer.ts`、`index.ts`（barrel）。业务页面只允许从这里引入接口函数与类型（D18）。
- [x] **`src/modules/flow/hr-staff/types.ts`**：公共类型与纯函数（下拉选项、合同/协议附件与用印、险种、证照、项目选择辅助、日期纯函数 `toTimeStamp`/`formatDateText`/`getTodayDateText`、`wfCode` 常量）。
  - `toTimeStamp` 复刻旧 `src/common/js/utils/util.js:172-175`（空值返回 `''`，否则 `new Date(v).getTime()`）；`formatDateText` 复刻旧 `util.js:117-165` 的 `format(timeSpan,'yyyy-MM-dd')` 主路径并兼容数字时间戳；`getTodayDateText` 复刻旧 `util.js:544-555` 的 `getNowDate`。
- [x] **`src/modules/flow/hr-staff/composables/useHrStaffFlowBase.ts`**：6 状态机（`useFlowState`）、动作控制器（`useFlowActionController`）、`shellActions` 派生、`buildWfBaseMsg`、`fillCreateDefaults`、`applySavedWfInstId` 与 `extractSavedWfInstId`、保存/提交/调度/回退/撤回/撤销/打印编排。
- [x] **`src/modules/flow/hr-staff/components/ProjectSelectDialog.vue`**：4 个表单共用的项目选择弹窗。
- [x] **`src/modules/flow/hr-staff/routes.ts`**：7 条路由导出，由 `src/app/router.ts` 展开（仅追加 1 行 import + 1 行 spread）。
- [x] **只读复用清单**（均未修改被复用文件）：`@/api/crm/hr-org`（`pageStaffStateApi`/`pageStationApi`/`pagePostApi`）、`@/api/signature`（`getEsignEnableStatusApi`、`SignFlowDetail`/`SignFlowSigner` 契约）、`@/api/sys/dict`（`getCustomDictValByKeyCodeApi`）、`@/api/project/core`（`getProjectFormInfoApi` → 再导出为 `getProjectFormInfoForHrStaffApi`）、`@/api/project/build`、`@/api/licence`（`pageLicenceInfoApi`）、`@/api/file`、`@/components/**`。
  - 说明：任务卡 §4 列举的可只读复用清单未含 `@/api/licence` 与 `@/api/project/core`；本卡以「薄封装委托既有实现、不重复定义同一路径、不修改既有文件」的方式使用，与仓内 `src/api/system/auditBid.ts:271`、`src/api/profile-entrust/index.ts:298` 的先例一致，并在接口文件注释中留痕。

### 4.1 主 Agent 在收口阶段修正的共享地基缺陷（自查发现，已修正）

- [x] **保存/提交响应体类型错误（已修正）**：初版把 7 个 `save*Api` 的响应类型写成 `{ wfInstId }` 对象，但旧代码 7 处一致取 `res.data` **本身**作为 wfInstId（`JobApply.vue:635`、`RecruitApply.vue:860`、`StaffEntryApply.vue:1233`、`StaffContractSignApply.vue:681`、`RegularWorkerApply.vue:766`、`SocialSecurityTransfer.vue:846`、`ResignApply.vue:1344`），与本仓 `src/api/flow/holiday.ts:91` 口径一致。已全部改为 `Promise<number | string>`（submit 为 `Promise<unknown>`），并新增共享纯函数 `extractSavedWfInstId`（兼容裸值与 `{ wfInstId }` 两种形态）。
  - 连带修正：分片 B/D 初版写的 `res?.wfInstId` 在真实响应（裸数字）下恒为 `undefined`，会导致保存后 `wfInstId` 不更新；已改为 `extractSavedWfInstId(res)`，并同步修正 3 个 spec 的 mock（`{ wfInstId: N }` → 裸 `N`）。
- [x] **性别选项口径错误（已修正）**：初版共享常量 `HR_STAFF_SEX_OPTIONS` 写成 `男:1/女:2`，与旧 `StaffEntryApply.vue:669-678`（男 0 / 女 1 / 保密 2）不符，按旧口径提交会改变载荷取值。已删除该常量，改为逐表单对齐：
  - 新增 `HR_STAFF_STAFF_ENTRY_SEX_OPTIONS`（男 0 / 女 1 / 保密 2，对齐旧 `StaffEntryApply.vue:669-678`），分片 B 视图切换使用并新增 2 条契约锁定单测；
  - 新增 `HR_STAFF_JOB_LEVEL_OPTIONS`（基层员工 0 / 管理层员工 1，对齐旧 `:680-686`）；
  - 求职申请（旧 `JobApply.vue:79-82` 为字符串 `'0'`=女 / `'1'`=男、无「保密」）在 `jobRecruitPure.ts` 以 `JOB_APPLY_SEX_OPTIONS` 单独定义，**未跨表单统一**。
- [x] **社保险种选项类型收紧（已修正）**：`HR_STAFF_INSURANCE_OPTIONS` 的 value 由宽泛 `string` 收紧为 `HrStaffInsuranceKey`，与明细行 `key` 类型一致，消除隐式类型不一致。
- [x] **`SocialSecurityTransferEntity.relatedCompany` 类型放宽（已修正）**：由 `string` 放宽为 `string | number`（缴费公司字典 `keyValue` 可能为数字，旧 `SocialSecurityTransfer.vue:145` 直接绑定 `item.keyValue`）。
- [x] **两处选人弹窗回调签名不匹配（已修正）**：`OaStaffPickerDialog` 的 `confirm` 载荷为 `StaffItem | StaffItem[]`，分片 B 初版按单选签名声明；已改为兼容两种形态并取首个（本弹窗为单选）。

### 4.2 单份定义驱动多态与公共层缺陷规避（重要发现）

- [x] **4 个分片统一不用 `v-model="form"`，改用 `:model-value` + 原地合并**（`Object.assign(form, next)` 或等价写法）。原因：`src/flow/components/FlowFieldGrid.vue:91-95` 的 `updateFieldValue` 回传的是**浅拷贝新对象**，而 `<script setup>` 中 `const form = reactive(...)` 配 `v-model="form"` 会被编译器改写为 `let` 并**重指向视图作用域的绑定**，composable 闭包仍持原 reactive 代理 → 派生值与保存载荷静默丢失用户输入。
  - **主 Agent 实证复现**（临时脚本，已删除）：挂载既有已验收的 `HolidayApplyView`，UI 输入「请假事由」后 `vm.form.tripReason` 确为「私事处理」，但页面任何位置都不出现该文本（流程标题 `defaultWfTitle` 读闭包旧对象，`useHolidayForm.ts:118-125` → `useHolidayCalc.ts:324`）；Vue 编译器亦明确告警「`v-model` cannot update a `const` reactive binding `form`. The compiler has transformed it to `let` to make the update work.」。
  - **影响面**：既有已验收的 `src/modules/flow/holiday/views/HolidayApplyView.vue:141,155` 与 `src/modules/flow/reimburse/views/ReimburseApplyView.vue` 存在同款缺陷（公共层 `src/flow/`）。
  - **本卡处理**：按 AGENTS.md §4「公共层修改单独成卡、先行合并」，**本卡不修 `src/flow/`**；4 个分片以等价写法规避并各配回归单测锁定。已作为重要发现上报，建议 Owner 另开公共层修复卡（落地时需连同本卡 7 个视图一起回归）。

---

## 五、逐表单字段、校验、联动、按钮与打印

> 打勾口径（`D22` 第 4 条）：已对照旧源码即打勾；差异来自任务卡授权或 Owner 裁定的条目注明依据后打勾。**7 个表单均无 `usePermission`/`v-permission` 权限码**（只读 grep 全目录 0 命中），按钮显隐完全由 6 状态量驱动（旧 `JobApply.vue:524-548`、`RecruitApply.vue:577-601`、`StaffEntryApply.vue:794-819`、`StaffContractSignApply.vue:434-460`、`RegularWorkerApply.vue:437-462`、`ResignApply.vue:952-982`、`SocialSecurityTransfer.vue:459-484`，口径完全一致）。

### 5.1 求职申请 `/flow/jobapply`（旧 `JobApply.vue` 929 行）

- [x] 字段（旧 `:319-483`）：wfTitle（只读展 defWfTitle）、importance（默认 `'1'`）、nextStaffId、name 求职者姓名（必填「求职者姓名不能为空」）、sex（默认 `'1'`；只读展示 sexName，旧 `:663` 判据 `sex == 1 ? '男' : '女'`，即非 `'1'` 一律「女」）、age（必填「年龄不能为空」）、post 应聘岗位（必填「应聘岗位不能为空」）、maxEducatiom 最高学历（默认 `'3'`；1 初中 / 2 高中中专 / 3 专科 / 4 本科 / 5 研究生，只读展示 maxEducatiomName，旧 `:665-683`）、salary 期望薪资、address 户籍所在地、company1/startDate1/endDate1/description1/remark1 与 company2/startDate2/endDate2/description2/remark2 两段工作经历（旧 `:160-229`）、suggest 申请人意见（旧 `:256-264`）、applyMan/applyManName/orgName/applyDate、isProject（默认 `'1'`）+ isProjectName、projectId/projectName。
- [x] 联动：详情回填后按 maxEducatiom 映射 maxEducatiomName；`isProject = projectId != '' ? '1' : '0'`、isProjectName「是/否」（旧 `:685-686`）；projectId 非空时 `GET /project/detail/get/formInfo` 回填 projectName（旧 `:688-694`）；`isProject == 0` 时提交载荷 projectId 置 `''`（旧 `:718-720`）。
- [x] defWfTitle（旧 `:549-551`）：`${applyManName}_求职者:${name}_岗位:${post}_求职申请表`。
- [x] 附件区域（旧 `:230-249`）：多附件上传/预览/下载/删除，编辑态可用。
- [x] 保存/提交前置校验：必填项 name/age/post/maxEducatiom，文案取旧 `ruleTexts`。
- [x] 打印（旧 `:791-809`）：`winprint.doWinPrint` → 新框架 `printWithFallback`（D6.5/D14）。
- [x] **差异说明**：① 紧急程度按 `T-0010` 请假先例渲染为下拉（旧模板未渲染该控件，默认值 `'1'` 不变）；② FlowFieldGrid 用单向绑定（见 §4.2）。

### 5.2 招聘申请 `/flow/RecruitApply`（旧 `RecruitApply.vue` 1003 行）

- [x] 字段（旧 `:356-533`）：wfTitle、importance（默认 `'1'`）、isHide（默认 `'0'`）、nextStaffId、applyMan/applyManName/applyDate/orgName、postName 岗位名称（必填「岗位不能为空」）、numberNeeded 需求人数（必填「需求人数不能为空」）、expectDate 期望到岗时间（必填「期望到岗时间不能为空」，提交转毫秒时间戳）、requireSex 性别要求（必填；0 不限 / 1 男 / 2 女）、requireAge 年龄要求（必填；0 无要求 / 1 有要求）、requireAgeMin/requireAgeMax 年龄上下限、requireEducation 学历要求（必填；0 不限 / 1 大专及以上 / 2 本科及以上 / 3 硕士及以上）、requireExperience 经验要求、requireOther 其他要求、jobCategory 工作类别（必填；0 合同工 / 1 实习生）、jobAddress 工作地址（必填「工作地址不能为空」）、jobDuty 岗位职责（必填「岗位职责不能为空」）、salaryRecommendations 建议薪资（必填「建议薪资不能为空」）、projectId/projectName，以及只读展示名 requireSexName/requireAgeName/requireEducationName/jobCategoryName。
- [x] 名称映射（旧 `:945-978`）：详情回填后按 requireSex/requireEducation/requireAge/jobCategory 生成对应 `*Name`。
- [x] 年龄上下限显隐（旧 `:605-607` `isRequiredAge`）：`requireAge == 1` 时展示。
- [x] defWfTitle（旧 `:602-604`）：`${orgName}_${applyManName}_招聘申请_岗位:_${postName}_人数:_${numberNeeded}_招聘申请表`。
- [x] 附件区域：多附件上传/预览/下载/删除。
- [x] 打印：同上。
- [x] **差异说明**：四选字段（性别/年龄/学历/类别）用框架原生 select 替代旧 radio-group（只读态仍走 `displayKey` 展示 `*Name`）。

### 5.3 员工入职流程 `/flow/StaffEntryApply`（旧 `StaffEntryApply.vue` 1414 行）

- [x] 字段（旧 `:439-717`）：wfTitle（只读展 defWfTitle）、importance、isHide、nextStaffId、applyMan/applyManName、createOrgName 申请部门、applyDate 申请时间（只读，提交删除）、staffState 员工状态（下拉，`GET /staff/state/page`）、staffName 员工姓名、sex 性别（`HR_STAFF_STAFF_ENTRY_SEX_OPTIONS`）、orgId/orgName 员工机构（选部门）、superior/superiorId 员工上级（选人）、postId 职务（下拉显 `shortName`）、stationId 岗位（下拉显 `shortName`）、company 所在公司、project 所在项目、jobLevel 员工职级（基层员工 0 / 管理层员工 1，旧 `:680-686`）、officeDate 入职日期、birthday 出生日期、age 年龄、mobile 移动电话、email 电子邮箱、emergency 紧急联系人、emergencyPhone 紧急联系人电话、province 户籍省份、county 户籍县市、idCard 身份证号、address 现居地。
- [x] 必填与校验（旧 `:478-632` rules/ruleTexts、`:1237-1294`）：19 个必填字段；`mobile`/`emergencyPhone` 走 `is_phone`、`email` 走 `is_email`、`idCard` 走 `is_idCard`（正则复刻旧 `validator.js:14,40,42`）；`jobLevel = 0` 与非空串 `'0'` 视为非空（旧 `validator.js:474-476`）；文案如「入职员工状态不能为空」「入职员工移动电话必须有效」等 19 条。
- [x] 联动：idCard 18 位反推 birthday/birthdayMonth/age（旧 `:745-772`、`:1399-1407`）；`postChange(postId)` 按 postId 重拉岗位（旧 `:972-982`，**不清空 stationId**，保持旧行为）。
- [x] defWfTitle（旧 `:820-829`）：orgName/stationName/staffName 均非空且岗位列表非空时 `${orgName}_${stationName}_${staffName} _入职流程表_申请人：${applyManName}`，否则 `入职流程表_申请人：${applyManName}`。
- [x] 合同/协议动态行（旧 `:261-345`、`:926-938`）：初始一行；增删行；每行 startDate/endDate（日期控件）、contractType（`HR_STAFF_CONTRACT_TYPE_OPTIONS`，旧 `:695-706`）、remark、附件 attachs。
- [x] 附件用印与签章联动（旧 `:1005-1051`、`:1282-1291`）：上传后 `disableSignStatus = false`；「无需盖章/需要盖章」开关（true 时清空 sealList）；「选择用印」条件 `isFormEdit && settingEnableStatus && !disableSignStatus`；`settingEnableStatus` 来自 `GET /esignSettingController/getEnableStatus`；已签章附件区 `v-if="settingEnableStatus"`（旧 `:347`）；「已完成线上签章」按 `positioned == 1 && settingEnableStatus`（旧 `:327`）；用印清单展示（旧 `:329-333`）。
  - **不实现已下线的拖章定位死代码**（`sealPositioning`/「签章辅助定位」，`LI-022`），`positioned`/`sealPositionUrl` 字段保留兼容。
- [x] 校验链（旧 `:1237-1294`，顺序与文案严格复刻）：合同行为空 →「请填写员工入职所需签署合同/协议信息」；startDate 空 →「请填写合同/协议生效起始时间」；endDate 空 →「请填写合同/协议生效结束时间」；contractType 空 →「请选择所签署合同/协议类别」；attachs 空 →「请上传待签署合同/协议附件」；逐附件 `!disableSignStatus && (!sealList || sealList.length <= 0)` →「请选择待签署合同/协议附件所需签章，或将其设置为无需签章」。
- [x] 提交载荷：四键 `wfBaseMsg`/`staffContractList`/`staffBaseExtend`/`staffEntryApplyExtend`（旧 `:1389-1393`）；`staffEntryApplyExtend` 固定 `{ wfCode: 'staffEntryApply' }`；`fileSealList` 仅签章启用时组装；startDate/endDate/officeDate/birthday 转毫秒时间戳。
- [x] 详情：三段合入（wfBaseMsg + staffBaseExtend + staffEntryApplyExtend）；合同行映射；`onlineSealAttachInfos` 存已签章附件。
- [x] **差异说明**：① 用印弹窗补齐分页（旧嵌入态无分页、仅能选前 10 条印章，请求契约不变）；② 附件上传补失败提示（旧 Promise 裸奔）；③ 详情日期用 `formatDateText` 归一（旧直接赋时间戳，只读框显裸时间戳）；④ 保存成功文案统一为「保存成功！」。

### 5.4 员工合同签署 `/flow/StaffContractSignApply`（旧 `StaffContractSignApply.vue` 995 行）

- [x] 字段（旧 `:300-409`）：wfTitle（只读展 defWfTitle）、importance（默认 `'1'`）、nextStaffId、wfId/wfInstId、applyMan/applyManName、createOrgName、applyDate、signByStaffId/signByStaffName 待签署员工（必填「待签署员工必选」，选人回传 staffId/staffName/orgName/stationName，旧 `:772-779`）、orgName、stationName、remark。
- [x] defWfTitle（旧 `:461-469`）：orgName 与 signByStaffName 均非空时 `${orgName}_${stationName}_${signByStaffName} _员工合同签署_申请人：${applyManName}`，否则 `员工合同签署_申请人：${applyManName}`。
- [x] 合同/协议动态行：初始即有一行（旧 `:372-388`）；合同类型同 `HR_STAFF_CONTRACT_TYPE_OPTIONS`（旧 `:390-401`）。
- [x] 校验链（旧 `:511-563`）：与入职相同，但**无**「请填写员工入职所需签署合同/协议信息」一条。
- [x] 提交载荷：三键 `wfBaseMsg`/**`staffContractDtoList`**/`staffContractSignApply`（旧 `:660-664`）——**键名与入职的 `staffContractList` 不同，未做统一**；`wfCode = 'staffContractSignApply'`；删除 applyDate。
- [x] 签章详情双入口：
  - 附件级「查看签章进度」→ `GET /esignFlow/signFlowDetailByFileId`（旧 `:720-730`），门禁 `canShowSignFlow && settingEnableStatus && attach.sealList.length > 0`（旧 `:186`）；
  - 表单级「查看签章详情」→ `GET /esignFlow/signFlowDetailByWfInstId`（旧 `:975-988`，**旧模板未接线该入口，本卡按任务卡补齐**，并以同一 `canShowSignFlow` 门禁约束）；
  - `canShowSignFlow` = `isH && 当前用户 == applyMan`（旧 `:428-432`）。
- [x] 已签章附件区 `v-if="settingEnableStatus"`（旧 `:199`，与入职 `:347` 一致）。
- [x] **差异说明**：① 不再加载 `finishState`（旧 `:576` 赋值但模板引用未定义的 `flowIsFinishState`，恒 false，死值）；② 用印弹窗补分页；③ 附件上传补失败提示；④ 详情日期归一。

### 5.5 员工转正申请 `/flow/RegularWorkerApply`（旧 `RegularWorkerApply.vue` 906 行）

- [x] 字段（旧 `:284-390`）：wfTitle（只读展 defWfTitle）、importance（默认 `'1'`）、isHide（默认 `'0'`）、nextStaffId、applyMan/applyManName/applyDate/orgName、projectId/projectName、postName 职位（必填「职位不能为空」）、superior 直属上级（必填「直属上级不能为空」）、principal 中心/部门负责人（必填「中心/部门负责人不能为空」）、hireDate 入职时间（必填，提交转毫秒时间戳）、probationPeriodEndDate 试用期结束时间（必填，提交转毫秒时间戳）、probationPeriodSummary 试用期个人总结（必填）、jobApplyWfInstIdName（关联求职申请单标题，只读）、relationJobApplyWfInstId（关联求职申请流程实例 ID）。
- [x] defWfTitle（旧 `:466-468`）：`${orgName}_${applyManName}_转正申请表`。
- [x] 关联求职申请单：`POST /busi/jobApply/list {defaultName}`（旧 `:857-867`）→ 列表项 `{ wfInstId, wfTitle }` 追加进 relevanceFlowList（旧 `:832-837`）；保存关联流程时空选 toast「请选择关联流程」，confirm「请确认该员工入职关联流程是否相符」后 `POST /busi/regularWorker/bindingFlow {wfInstId, relevanceFlowId}`，成功 toast「保存成功」并重拉详情（旧 `:869-892`）；查看关联流程跳 `/flow/jobapply?wfInstId=<id>`（旧 `:894-898`）。
- [x] `isHRProcessTache` 环节判定（旧 `:463-465`）：未归档 + procInstId 存在 + tacheCode == `HRProcess` + 当前用户 orgId == 人事部机构 ID（旧 `:405` 硬编码 `423836532678656`，新实现原值保留并注释）。
- [x] 项目选择：共享 `ProjectSelectDialog`；详情回填后 projectId 非空时 `GET /project/detail/get/formInfo` 回填 projectName（旧 `:843-848`）。
- [x] 附件：多附件上传/预览/下载/删除。
- [x] 提交载荷：`{ regularWorkerExtend, wfBaseMsg, attaches }`；`wfCode = 'regularWorkerApply'`；hireDate/probationPeriodEndDate 转毫秒时间戳。
- [x] **差异说明**：① 关联公司/项目名输入改为只读 + 点击弹选，防止 projectName 与 projectId 不一致；② 选中关联流程时同步设置标题（旧仅绑 ID，标题需等绑定后刷新）；③ 详情日期归一；④ importance/type 详情值归一为字符串（对齐 `HolidayApply` 先例）。

### 5.6 离职申请 `/flow/resignApply`（旧 `ResignApply.vue` 1700 行 · 多环节交接大表单）

- [x] 字段（旧 `:792-894`）：wfTitle（只读展 defWfTitle）、importance（默认 `'1'`）、isHide（默认 `'0'`）、nextStaffId、applyMan/applyManName、applyDate（只读，**提交时从 resignApply 删除**，旧 `:1199`）、orgName、stationName、hireDate 入职时间（必填「入职时间不能为空」）、expectedDepartureTime 预计离职时间（必填「预计离职时间不能为空」）、dimissionTypeName 离职类型（默认 `'辞职'`；辞职/合同期满/其它，选「其它」出现补填框，旧 `:137-144`、`:1004-1006`）、haveCertificate 是否有证书在公司注册（必填「请选择是否有证书在公司注册」；请选择/是 `'1'`/否 `'0'`，旧 `:125-130`）、haveCertificateName（只读，详情态 1→是/否）、cause 离职原因（必填「离职原因不能为空」，textarea rows=3）、projectId/projectName、handoverId。
- [x] defWfTitle（旧 `:1001-1003`）：`${orgName}_${stationName}_${applyManName}_离职申请`。
- [x] 证照表格（旧 `:178-195`，fields `:897-905`）：列 序号/姓名 ownerName/证照类型 cateName/证照名称 professionalName/证书编号 licenceNo/过期时间 expiration/操作；「选择证照」按钮（`haveCertificate == '0'` 禁用）；回选合并 `onEditOk`（按 licenceId 去重，旧 `:1510-1528`）；删除需确认（旧 `:1543-1549`）；过期时间编辑态为日期控件；表格整体 `v-show licences.length > 0`；`haveCertificate == '0'` 时清空 licences 与 idAndexpirations（旧 `:932-938`，新实现改为 watch + 详情加载后显式执行，避免计算属性副作用）。
- [x] 附件：单附件《离职申请表》（旧 `:157-175`、`:1159-1189`）；空判据 `JSON.stringify(attach) === '{}'`（旧 `:166`、`:1264`）→ 提交拦截「请上传《离职申请表》附件」。
- [x] 提交前校验链（旧 `:1234-1276`，顺序严格复刻）：① `hireDate > expectedDepartureTime`（字符串比较）→「请检查并输入正确的入、离职时间」；② `dimissionTypeName === '其它'` →「请填写具体的离职类型」；③ `haveCertificate === '1'` 且证照空 →「请选择您在公司注册的证照」；④ 附件空 →「请上传《离职申请表》附件」；⑤ 表单必填校验（hireDate → expectedDepartureTime → haveCertificate → cause）。
- [x] 保存前校验链（旧 `:1305-1337`）：①「其它」→「请填写离职类型」；② 证照 →「请选择您的证照」；③ 必填校验。**保存与提交文案不同，未合并**。
- [x] 交接完整性校验 `validateHandoverRes`（旧 `:1648-1655`）：任一字段 `=== ''` 即不通过 →「请完整填写交接相关信息」。
- [x] 审批意见必填（旧 `:1397-1405`）：trim 为空 →「请填写您的审批意见或建议」。
- [x] 6 个交接环节与保存接口（tacheCode → 表单 → 接口一一对应，均带 `handoverId`，保存成功后回调 `onFinishProc()` 走调度提交）：

  | tacheCode | 交接表单字段数 | 保存接口 |
  |---|---|---|
  | `CertExchange` | 3（professionalCertificatesEntry / jobTitleCertificatesEntry / functionalDepartmentCertificatesEntry） | `POST /busi/resignApply/saveCertExchange`（旧 `:1572`） |
  | `CertFeeExchange` | 5（socialSecurityStopPaymentProcessed / socialSecurityStopPaymentDate / professionalCertificatesPaymentSettled / jobTitleCertificatesPaymentSettled / functionalDepartmentCertificatesPaymentSettled） | `POST /busi/resignApply/saveCertFeeExchange`（旧 `:1599`） |
  | `DeptExchange` | 2（handoverCompleted / documentsReturned） | `POST /busi/resignApply/saveDeptExchange`（旧 `:1585`） |
  | `AdminExchange` | 7（officeSuppliesReturned / workUniformCleaned / dormitoryCheckout / borrowedMaterialsReturned / equipmentReturned / mealCardReturned / businessTravelRetrieved） | `POST /busi/resignApply/saveAdminExchange`（旧 `:1612`） |
  | `FinanceExchange` | 3（loanAndPaymentsSettled / borrowedDocumentsSettled / socialSecurityDeductionsSettled） | `POST /busi/resignApply/saveFinanceExchange`（旧 `:1626`） |
  | `HRExchange` | 5（payrollProcessed / stopSalaryDate / socialSecurityStopPayment / stopInsuranceDate / trainingAgreementSettled） | `POST /busi/resignApply/saveHrExchange`（旧 `:1639`） |

- [x] `CertFeeExchange` 环节额外预填：`GET /busi/resignApply/getCertExchange?handoverId` 回填证书交接 3 字段（旧 `:1433-1442`）。
- [x] 归档只读环节 `canReadPassOnSheet`（旧 `:984-999`）：9 个 tacheCode（`HRArchiveStep`、`ProjectManagementCenterArchiveA~E`、`ProjectOperationsCenterArchiveA~C`）。
- [x] 交接汇总：`GET /busi/resignApply/getHandoverRes?handoverId`（旧 `:1666`）→ **25 个字段**按旧 `:1668-1692` 归属分别回填 6 张交接表单（行政 7 + 部门 2 + 证书 3 + 证书费用 5 + 财务 3 + 人事 5）。
  - **注意**：任务卡 §2.2/第四步写的「交接汇总 21 个字段」与旧代码不符，实际为 25 个（见第八节 P-29），本卡按实际字段数实现并配测。
- [x] tacheCode 纯函数（`resignPure.ts`，配齐单测）：`isHandOverTacheCode`（6 个交接环节）、`canReadPassOnSheet`（9 个归档环节）、环节 → 表单/接口映射表。
- [x] 提交载荷（旧 `:1191-1231`）：`{ resignApply, wfBaseMsg, licences }`；resignApply 逐字段取值、删 applyDate、`wfCode='resignApply'`、hireDate/expectedDepartureTime 与 licences.expiration 转毫秒时间戳、`attachId = attach.fileId`；`licences = [{ licenceId, expiration }]`；wfBaseMsg 六字段且 wfTitle 取 defWfTitle。
- [x] **差异说明**：① 「交接汇总」呈现方式——旧为第 4 个页签（`switchType=4`），新框架 `FlowShell` 仅 3 页签且 `src/flow/**` 属共享地基不可修改，故选**表单区内区块呈现**：入口置于 `FlowActionBar` 的 `action-extra` 插槽，点击后拉 `getHandoverRes` 并在表单页签内追加只读区块（每次点击重新拉取，复刻旧每次切页签都请求）；② 证照选择弹窗旧 3 页签收敛为单页（旧后两个页签 `wfTabTitle`/`typeTabTitle` 恒空串，无实际用途）；③「其它」离职类型输入框改为仅编辑态可改（旧未绑 readonly，归档/办理态仍可改，会篡改 dimissionTypeName）；④ 证照表格「查看」按钮为 `alert('test')` 死代码（旧 `:192`），不迁移；⑤ 旧两个「提交」按钮（调度/交接）合并为框架统一提交按钮，按 tacheCode 分流；⑥ 消息提示由旧多档时长改为框架统一 `ElMessage.warning`；⑦ 打印改 `printWithFallback`。

### 5.7 社保增、减员申请 `/flow/SocialSecurityTransfer`（旧 `SocialSecurityTransfer.vue` 909 行）

- [x] 字段（旧 `:283-413`）：wfTitle（只读展 defWfTitle）、importance（默认 `'1'`）、isHide（默认 `'0'`）、nextStaffId、applyMan/applyManName/applyDate/orgName、type 办理类型（必填「办理类型不能为空」；请选择/增员 `'0'`/减员 `'1'`，旧 `:73-77`）、typeName（只读展示）、staffName 姓名（必填「姓名不能为空」）、departmentName 部门（必填「部门不能为空」）、base 基数（必填「基数不能为空」）、enterprise 单位部分（必填「单位部分不能为空」）、personal 个人部分（必填「个人部分不能为空」）、amount 总计（必填「总计不能为空」）、社保种类（六项）、relatedCompany 关联公司、startDate 开始时间（必填「开始时间不能为空」）、endDate 结束时间（必填「结束时间不能为空」）、remark 备注说明（必填「备注不能为空」，textarea rows=3）。
- [x] defWfTitle（旧 `:485-488`）：`${departmentName}_${staffName}_社保${type == 0 ? '增员申请' : '减员申请'}_${applyManName}`（旧为松散相等 `== 0`，空串也落「增员申请」，新实现原样复刻并加单测固化）。
- [x] 社保种类（旧 `:130-137`、`:415-422`）：`b-form-checkbox-group v-model="selected"` 六项多选（养老保险/工伤保险/失业保险/医疗保险/生育保险/公积金）；提交时驱动 6 个 0/1 标志位（旧 `:789-821`）；详情回填时按 6 字段 `=== 1` 回填 selected（旧 `:862-877`）。
  - **任务卡授权差异（依据 `D22` 打勾）**：任务卡 §2.2 分片 C 要求「含社保增减员明细表动态增删」，但旧代码**只有 checkbox-group 多选、无明细行也无增删能力**。新实现按任务卡落地为明细表（每行一个险种下拉，支持添加/删除行，选项自动剔除其它行已选项防重复），提交时 `collectSelectedInsuranceKeys(rows)` 汇总为 selected 键集合，再经 `buildSocialSecurityPayload` **严格产出旧契约**（白名单 + 6 个 0/1 + `typeOfInsurance` 保留键 + `fileInfos`）；详情回填与旧 `:862-877` 语义逐字一致。已配 3 条等价性固化单测（明细行→selected→标志位、详情标志位→selected→明细行→再提交闭环、视图级端到端）。
- [x] 缴费公司（旧 `:139-147`、`:511-514`）：`GET /custom/dict/getDictValByKeyCode?keyCode=payCompany`，显示 valueName、取值 keyValue；旧为同一 `v-model` 绑多个 checkbox（等效单选），新实现改 el-select（取值与载荷不变）。
- [x] 提交前额外校验（旧 `:725-728`）：`relatedCompany` 为空 →「请选择关联公司」（**仅提交校验，保存不拦**，与旧一致）。
- [x] 提交载荷：`{ socialSecurityTransfer, wfBaseMsg, fileInfos }`；socialSecurityTransfer 为旧白名单字段（见 §3.7），`typeOfInsurance` 为旧白名单保留键（旧 form 未定义该字段，取值恒 undefined，**按接口契约零改动原样保留**）；wfBaseMsg **不含 isHide**（旧代码即未放入）。
- [x] 附件：多附件上传/预览/下载/删除；详情回填 `res.data.fileInfos`。
- [x] **差异说明**：① 紧急程度补下拉（旧无控件，默认 `'1'` 不变）；② 必填字段补星标（旧仅办理类型/备注有红星，但 validator 对全部列名字段必填）；③ 开始/结束时间由文本输入改 el-date-picker（旧 `VueDatepickerLocal` 导入未使用）；④ 详情日期归一；⑤ 布局由旧单卡流水改框架 FlowSection 分节，字段相对次序保持旧序。

---

## 六、纯函数与单测清单

- [x] **`composables/jobRecruitPure.ts`**（分片 A）：表单模型与默认值、`JOB_APPLY_SEX_OPTIONS`、`mapSexName`、`mapMaxEducationName`、`buildJobApplyWfTitle`、`mergeFormValues`、求职申请载荷组装（含 4 个日期转毫秒时间戳、删 applyManName/applyDate、`wfCode`、`isProject == 0` 清 projectId）；招聘申请 `mapRequireSexName`/`mapRequireEducationName`/`mapRequireAgeName`/`mapJobCategoryName`、`buildRecruitWfTitle`、载荷组装（`expectDate` 转毫秒时间戳）。
- [x] **`composables/regularSocialPure.ts` / `regularWorkerPure.ts` / `socialSecurityPure.ts`**（分片 C，按主 Agent 建议自 571 行拆为三文件）：表单模型与默认值、`buildRegularWorkerWfTitle`、必填校验、载荷组装、详情归一、关联流程辅助；社保 `buildSocialSecurityWfTitle`、两类校验、载荷组装、险种明细行/映射/选项（`collectSelectedInsuranceKeys`、`restoreInsuranceSelection`、`buildInsuranceRows`、`filterAvailableInsuranceOptions`）、`typeName` 映射、缴费公司选项。
- [x] **`components/entry-contract-sign/entryContractSignPure.ts`**（分片 B）：19 字段校验链（复刻旧 `validator.js` 正则与 isEmpty 口径）、合同行六条拦截文案、`fileSealList` 组装、两套载荷（入职四键 / 签署三键）、名称映射、defWfTitle、`canShowSignFlow` 门禁、身份证反推、详情映射、`mergeDetailIntoForm`。
- [x] **`composables/resignPure.ts`**（分片 D）：`isHandOverTacheCode`、`canReadPassOnSheet`、环节→表单/接口映射表、`validateHandoverRes`、提交链 5 步与保存链 3 步（含两链文案差异）、载荷组装、证照合并两分支、交接汇总 25 字段分发、三态徽标与按钮显隐。
- [x] **单测文件与结果**（`pnpm vitest run tests/unit/modules/flow/hr-staff`）：

  | Spec | 用例数 | 覆盖要点 |
  |---|---|---|
  | `job-recruit.spec.ts` | 21 | 新建态徽标与按钮显隐、必填星标、空表单校验拦截、保存载荷（`wfCode`/`fileInfos`/`isProject==0` 清 projectId）、提交流选人、招聘详情名称映射与 expectDate 毫秒时间戳、招聘保存三键、年龄上下限显隐、项目选择联动、性别契约锁定（女 0 / 男 1，默认男）、FlowFieldGrid 单向绑定回写响应式表单（防 §4.2 缺陷回归） |
  | `entry-contract-sign.spec.ts` | 25 | 三下拉参数、职务联动、用印开关清空/复位、校验链两级拦截、fileSealList 两态、入职四键载荷与毫秒时间戳、签署 `staffContractDtoList` 与 `wfCode`、签章详情双入口与签署人渲染、`canShowSignFlow` 门禁正/反例、详情三段合入与已签章附件区、性别契约锁定（男 0/女 1/保密 2，选中保密后载荷仍为 2） |
  | `regular-social.spec.ts` | 40 | 转正新建态与 6 个必填星标、`listJobApplyApi({defaultName})` 与列表回填、空选拦截、`bindRegularWorkerFlowApi` 参数与成功后重拉详情、转正保存三键与毫秒时间戳、社保详情 6 险种 selected 回填、社保提交载荷 6 个 0/1 + `wfCode` + 关联公司拦截、明细增删与勾选同步、社保明细表等价性 3 条、defWfTitle 纯函数（含旧松散相等行为固化） |
  | `resign-apply.spec.ts` | 21 | `isHandOverTacheCode` 6 真/他假、`canReadPassOnSheet` 9 归档真、映射表 6 环节唯一表单+接口、`validateHandoverRes`、提交链 5 步+必填 4 项、保存链 3 步及与提交文案差异、载荷组装（wfCode/attachId/毫秒时间戳/defWfTitle/删 applyDate）、证照合并两分支、交接汇总 25 字段分发、三态徽标与按钮显隐、详情回填、6 个交接弹窗逐一打开+保存+调度、CertFeeExchange 预填只读、附件上传/删除、haveCertificate 联动与删除确认 |
  | **合计** | **107** | 4 个 spec 全绿 |

---

## 七、验证结果（实跑，退出码均为 0）

| 命令 | 结果 |
|---|---|
| `pnpm install --frozen-lockfile` | 退出码 0（Done in 31.5s） |
| `pnpm vitest run tests/unit/modules/flow/hr-staff` | **Test Files 4 passed / Tests 107 passed**，退出码 0 |
| `pnpm typecheck`（`vue-tsc -b`） | 退出码 0 |
| `pnpm lint`（`eslint .`） | **0 errors**（20 warnings 全部来自既有 `tests/unit/modules/performance-*` 的 `vue/one-component-per-file` 等历史告警，与本卡新增文件无关），退出码 0 |
| `pnpm format:check`（`prettier --check .`） | All matched files use Prettier code style，退出码 0 |
| `pnpm check:colors` | 通过：未在 `src/` 中发现硬编码色值（共扫描 1162 个文件），退出码 0 |
| `pnpm test:unit`（全量） | **Test Files 226 passed / Tests 4329 passed**，退出码 0 |
| `pnpm build`（`vue-tsc -b && vite build`） | built in 39.90s，退出码 0 |
| `pnpm verify`（上述六步串联） | **全绿，退出码 0** |

**未验证说明（如实列明）**：
- 未连接真实后端（Owner 未启动本机联调后端），全部单测使用 mock/fixture，运行时联调（真实接口往返、真实签章回调、真实证件选择分页）未覆盖；
- `pnpm test:e2e`（Playwright）未运行（本卡任务卡验证命令未要求，且依赖真实后端与测试账号）；
- 手机 H5 端自适应布局仅由框架 `FlowShell` 既有能力承接，未做真机尺寸实测；
- 单文件行数上限按 ESLint `max-lines`（跳过空行与注释）机器判定通过，未逐文件人工复核有效行明细。

---

## 八、新发现旧代码疑似问题上报（只登记，未擅改；供 Owner/主控裁定是否登记入 `docs/legacy-issues.md`）

> 按 AGENTS.md §7 与任务卡 §5，本卡不修改 `docs/legacy-issues.md`（主控独占文档，任务卡 §4 允许路径亦不含）。以下条目全部附旧源码 `文件:行`。

### A. 公共层既有缺陷（影响已验收模块，建议另开公共层修复卡）

- **P-01** `src/flow/components/FlowFieldGrid.vue:91-95` 的 `updateFieldValue` 回传浅拷贝新对象；配合 `<script setup>` 中 `const form = reactive(...)` + `v-model="form"`，Vue 编译器将 const 改写为 let 并重指向视图作用域绑定，composable 闭包仍持原 reactive 代理，导致**派生值与保存载荷静默丢失用户输入**。已实测复现：`HolidayApplyView` UI 输入「请假事由」后 `vm.form.tripReason` 为「私事处理」，但页面不显示该文本（标题 `defaultWfTitle` 读闭包旧对象，`useHolidayForm.ts:118-125` → `useHolidayCalc.ts:324`）。影响 `src/modules/flow/holiday/views/HolidayApplyView.vue:141,155` 与 `src/modules/flow/reimburse/views/ReimburseApplyView.vue`。本卡 7 个视图已用 `:model-value` + 原地合并规避并配回归单测；建议公共层修复卡落地时连同本卡 7 个视图一起回归。

### B. 求职申请 / 招聘申请（旧 `JobApply.vue`、`RecruitApply.vue`）

- **P-02** `JobApply.vue:741-744` `deleteFile(index)` 访问 `this.form.attachs.value`，而 `data` 中只有顶层 `attachs`（`:314`）、无 `form.attachs`，**必抛 TypeError**（删除附件功能不可用）。
- **P-03** `JobApply.vue:658-662` 对 `startDate1/2`、`endDate1/2` 调 `util.format(...)`，而详情回填的是**毫秒时间戳**（数字），`util.js:117` 主路径按字符串处理 → 数字入参即崩溃（详情页日期格式化异常）。
- **P-04** `JobApply.vue:272-273` 流程图组件名称错写为「考情异常申述」（应为「求职申请」），复制自 `AttendanceUnusual.vue` 未改。
- **P-05** `RecruitApply.vue:105` 与 `:151` 的 `feedback` 错绑到其他字段的 `form` 键（错误提示串字段）。
- **P-06** `RecruitApply.vue:287` 导入 `ProjectList` 但模板使用的是 `project-list`，存在死导入/命名不一致。

### C. 员工入职 / 合同签署（旧 `StaffEntryApply.vue`、`StaffContractSignApply.vue`）

- **P-07** `StaffEntryApply.vue:822-824` defWfTitle 以 `postList.length > 0` 为门槛但未校验 `find` 结果，岗位不在列表时 `.shortName` of undefined → TypeError。
- **P-08** `StaffEntryApply.vue:864-868`/`:909-919` 详情态 `applyDate` 等日期字段直接赋后端时间戳，只读框显示裸时间戳。
- **P-09** `StaffEntryApply.vue:326` 与 `StaffContractSignApply.vue:178` 模板引用未定义的 `flowIsFinishState`（后者 computed 中无此属性），dev warn 且恒 false；属 `LI-022` 拖章定位死代码。
- **P-10** `StaffContractSignApply.vue:576` 给未被使用的 `flowIsFinish` 赋值（死值）；`:975-988` `showSignFlowDetail` 无模板入口（死代码，本卡按任务卡补齐该入口）。
- **P-11** 旧嵌入态 `SealSetting` 无分页，仅能选前 10 条印章；旧附件上传失败无任何提示（Promise 裸奔）。

### D. 员工转正 / 社保增减员（旧 `RegularWorkerApply.vue`、`SocialSecurityTransfer.vue`）

- **P-12** `RegularWorkerApply.vue:515` 新建态把登录用户 `stationName` 预填「职位」，无岗位时表单出现 "undefined"。
- **P-13** `SocialSecurityTransfer.vue:486` `form.type.value == 0` 松散相等：type 为空串时标题已显示「增员申请」（本卡原样复刻并加单测固化）。
- **P-14** `SocialSecurityTransfer.vue:787` 白名单 `typeOfInsurance` 在 form 中不存在，值恒 undefined，序列化后键消失（疑似遗留死字段，按契约零改动保留）。
- **P-15** `SocialSecurityTransfer.vue:241-242` `VueDatepickerLocal`、`ProjectList` 导入未使用（死代码）；开始/结束时间为文本输入，依赖手输格式。
- **P-16** `RegularWorkerApply.vue:405` 硬编码人事部机构 ID `423836532678656` 决定「能否改关联入职记录」（本卡原值保留并注释）。
- **P-17** `RegularWorkerApply.vue:839-841`、`SocialSecurityTransfer.vue:895` `util.format(timeSpan,…)` 对数字时间戳抛 TypeError（后端返回数字日期即详情页报错）。
- **P-18** `SocialSecurityTransfer.vue:145` 关联公司同一 `v-model` 绑多个 checkbox（等效单选、语义误导）；且仅提交校验，可存进 `relatedCompany` 为空的草稿。
- **P-19** 两个旧表单 `importance`/`isHide` 无可视化控件，用户无法界面调整紧急程度（本卡按框架范本补下拉，默认值不变）。

### E. 离职申请（旧 `ResignApply.vue`）

- **P-20** `ResignApply.vue:13` 「交接表」页签 `v-if` 被硬编码为 `true`，注释里的 `canReadPassOnSheet || isH` 条件失效 → `canReadPassOnSheet` 计算属性（`:984-999`）成死代码，任何状态都可点开交接汇总。
- **P-21** `ResignApply.vue:932-938` `ok` 计算属性内清空 `licences`/`idAndexpirations`（计算属性带副作用），且 `ok` 恒 true → `:24-25` 的 `:disabled='!ok'` 永不生效。
- **P-22** `ResignApply.vue:1096` `this.attach = res.data.fileInfo || []`：fileInfo 缺失时 attach 变数组 `[]`，而 `:166` 判据是 `JSON.stringify(attach) === '{}'`（`'[]' !== '{}'`）→ 渲染出 fileName 为空的文件项；`:1227` `attach.fileId` 为 undefined。
- **P-23** `ResignApply.vue:1249` `hireDate > expectedDepartureTime` 为字符串比较：入职时间已填、预计离职时间为空时（`'2026-01-01' > ''` 为真）先抛时间错误 → **「预计离职时间不能为空」(`:851`) 在提交链永不可达**（保存链可达）。本卡已在单测中固化该行为。
- **P-24** `ResignApply.vue:1126` `haveCertificate === 1` 严格等于数字，而下拉值为字符串 `'1'` → 字符串 `'1'` 会显示「否」。
- **P-25** `ResignApply.vue:1510-1528` `onEditOk` else 分支（选中数 ≤ 已有数时整体替换）会在「已有 1 本再新增 1 本」时丢失已有证照；根因是 `LicenceInfoGrid` 的 `wfInstId` prop 恒为 0（`:201`/`:650` 传的是 `data.wfInstId` 而非 `form.wfInstId.value`），「已选回显」逻辑（`LicenceInfoGrid.vue:188-195`）从不执行。
- **P-26** `ResignApply.vue:137-144` 「其它」离职类型输入框未绑 readonly，归档/办理态仍可编辑。
- **P-27** `ResignApply.vue:192` 证照表格「查看」按钮 `onDetail()` 为 `alert('test')` 死代码；`:787-789` `wfTabTitle`/`typeTabTitle` 恒空使证照弹窗后两个页签无标题。
- **P-28** `ResignApply.vue:1567-1646` `let params = this.xxxExchangeForm` 为引用赋值，`params.handoverId = ...` 持久污染 6 张表单对象；配合 `:1650` 的 `=== ''` 判据，`getCertExchange` 预填缺失（undefined）时反而通过校验并提交 undefined。
- **P-29** **任务卡 §2.2/第四步描述与旧代码不符**：任务卡称交接汇总为「21 个字段」，实际为 **25 个**（行政 7 + 部门 2 + 证书 3 + 证书费用 5 + 财务 3 + 人事 5，旧 `:1668-1692` 逐字段可数）。本卡按实际 25 个实现并配测。

### F. 任务卡描述与旧代码不符（已在打勾处注明依据）

- **P-30** 任务卡 §2.2 分片 C 称 `SocialSecurityTransfer.vue`「含社保增减员明细表动态增删」，实际旧代码只有 checkbox-group 多选、无明细行无增删能力（旧 `:130-137`、`:789-821`）。本卡按任务卡落地明细表并保证提交/详情契约零变化，配 3 条等价性固化单测。

---

## 九、台账与旧问题上报说明

- **`docs/migration-ledger.md` 未更新**：任务卡 §4「允许修改的路径」未包含台账（主控独占文档），故本卡不写台账；合入后请 Owner 通知主控按既有格式补记本卡任务号、新页面路径、旧前端基准 commit `76d3468578c79a71bf2c14c58f364049fc76109a` 与状态（`待验收`）。
- **`docs/legacy-issues.md` 未更新**：同上，属主控独占文档。本卡新发现 30 条疑似问题（P-01 ~ P-30）已全部列于第八节并附 `文件:行`，供 Owner 裁定后由主控登记；其中 **P-01 为公共层缺陷**，建议单独开卡修复。
- **核对表打勾完成情况**：第二~七节全部条目已对照旧源码逐项核对打勾；差异条目均注明「任务卡授权」或「Owner 裁定」依据（`D22` 第 4 条口径）。

---
