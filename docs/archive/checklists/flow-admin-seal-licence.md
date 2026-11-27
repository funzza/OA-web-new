# 迁移核对表：行政印章与证照类流程表单（flow-admin-seal-licence）

> 任务号：`T-0049` ｜ 任务分支：`feat/T-0049-flow-admin-seal-licence`
> Worktree：`D:\hf-project\oa-worktrees\oa-web-T-0049`
> 旧前端基准 commit：`76d3468578c79a71bf2c14c58f364049fc76109a`（实时只读参照 `D:\hf-project\oa\frontend`）
> 对照日期：2026-11-16（即时对齐当时最新源码；行数为实测值，任务卡 §2.1 的 7,789 行为发卡时快照，实测 8,179 行）
> 打勾口径（D22）：以「对照旧源码」为标准；差异来自任务卡授权或 Owner 裁定的条目可打勾并注明依据；单测覆盖不作为打勾条件。
> **核对结论：全部条目已对照旧源码核对通过（2026-11-16 主 Agent 收口复核）**

## 0. 范围与路由总表

| # | 路由路径 | 路由名 / 标题 | 旧前端文件（实测行数） | 白名单 | 新视图 | 状态 |
|---|---|---|---|---|---|---|
| 1 | `/flow/uselicenceapply` | `flowUseLicenceApply` / 使用证照申请 | `admin_office/UseLicenceApply.vue`（904） | 是 | `views/UseLicenceApplyView.vue` | ✅ |
| 2 | `/flow/licencebackapply` | `flowLicenceBackApply` / 证照归还申请 | `admin_office/LicenceBackApply.vue`（735） | 是 | `views/LicenceBackApplyView.vue` | ✅ |
| 3 | `/flow/LicenceTransferApply` | `LicenceTransferApply` / 证照转出、借调、注销申请 | `admin_office/LicenceTransferApply.vue`（824） | 否 | `views/LicenceTransferApplyView.vue` | ✅ |
| 4 | `/flow/usecachetapply` | `flowUseCachetApply` / 公章使用申请 | `admin_office/UseCachetApply.vue`（758） | 是 | `views/UseCachetApplyView.vue` | ✅ |
| 5 | `/flow/projectsealuse` | `ProjectSealUse` / 项目章使用申请 | `admin_office/ProjectSealUse.vue`（731） | 是 | `views/ProjectSealUseView.vue` | ✅ |
| 6 | `/flow/contractcachetapply` | `flowContractCachetApply` / 合同用章申报审批备案 | `admin_office/ContractCachetApply.vue`（759） | 是 | `views/ContractCachetApplyView.vue` | ✅ |
| 7 | `/flow/projectCachetApply` | `flowProjectCachetApply` / 实验室项目合同用章申报审批备案 | `admin_office/ProjectCachetApply.vue`（823） | 是 | `views/ProjectCachetApplyView.vue` | ✅ |
| 8 | `/flow/ProjectCachetSubjectReport` | `ProjectCachetSubjectReport` / 检测业务报告出具审批 | `admin_office/ProjectCachetSubjectReport.vue`（891） | 否 | `views/ProjectCachetSubjectReportView.vue` | ✅ |
| 9 | `/flow/projectCachet` | `projectCachet` / 南昌县分公司合同用章申报审批备案 | `sell_manage/ProjectContractCachetApply.vue`（860） | 否 | `views/SellProjectCachetView.vue` | ✅ |

证照公共子组件（admin_office 下共用，随 Subagent A 迁移）：

| # | 旧组件（实测行数） | 新组件 | 用途 | 状态 |
|---|---|---|---|---|
| S1 | `LicenceInfoGrid.vue`（285） | `components/licence/LicenceInfoGrid.vue` | 证照信息库勾选表格（含分页/查询/树选类型） | ✅ |
| S2 | `LicenceApplyGrid.vue`（195） | `components/licence/LicenceApplyGrid.vue` | 证照申请单选弹窗 | ✅ |
| S3 | `LicenceListGrid.vue`（159） | `components/licence/LicenceListGrid.vue` | 待归还证照清单多选弹窗 | ✅ |
| S4 | `LicenceTypeTree.vue`（129） | `components/licence/LicenceTypeTree.vue` | 证照类别树（含搜索） | ✅ |
| S5 | `LicenceWfInfo.vue`（126） | `components/licence/LicenceWfInfo.vue` | 证照使用流程信息表 | ✅ |

白名单核对（旧 `Constant.js:44-51` + `interceptor/index.js:40-42` 大小写不敏感 includes 匹配；新仓按 D15 分段前缀 + `meta.skipMenuAuth` 落地）：
- 命中白名单（标 `skipMenuAuth: true`）：路由 1、2、4、5、6、7 —— 与任务卡 §3 一致 ✅
- 不命中（不标）：路由 3、8、9 —— 与任务卡 §3 一致 ✅
- 新仓 `src/core/permission/whitelist.ts` 已含 `/flow/useLicenceApply`、`/flow/useCachetApply`、`/flow/projectCachetApply`、`/flow/contractCachetApply`、`/flow/licencebackapply`、`/flow/projectsealuse`（大小写不敏感等价命中），无需修改 ✅

## 1. 公共机制（9 表单一致，对照 HolidayApply 框架承接）

| 条目 | 旧源码 | 新实现 | 状态 |
|---|---|---|---|
| 三页签外壳（流程表单/流程图/流程日志） | 各表单 `switchType` + WfInstShow/WfModShow/FlowLog | `FlowShell` + `useFlowState` | ✅ |
| 6 状态量 isH/isFormEdit/isOprate/isCancel/isRecall/isAdmin | 各表单 computed（`userInfo.userId == form.applyMan.value` 等） | `useFlowState`（creatorUserId 传创建人字段；合同用章/南昌县按旧 isFormEdit 语义传 recMan） | ✅ |
| 保存/提交/撤销/撤回/回退/调度/意见框/打印 | 各表单按钮 `v-if` | `resolveFlowActions` + `useFlowActionController` | ✅ |
| 提交前选人检查 checkManTask | `store/modules/flow` checkManTask | `useFlowActionController.submitProcess`（内置） | ✅ |
| 撤销/撤回/调度确认与跳转 | msg.confirm + `window.history.go(-1)` | `cancelProcess`/`recallProcess`/`finishProcess`（成功后统一 `router.back()`，等价） | ✅ |
| 日期展示 `util.format(ts,'yyyy-MM-dd')` | `util.js:117-141` | `utils/date.ts formatDateDisplay`（兼容数字时间戳，见 L11） | ✅ |
| 日期提交 `util.formatTimeStamp(str)` | `util.js:172-175` | `utils/date.ts formatToTimeStamp`（数字透传，见 L11） | ✅ |
| 新建默认申请日期 `util.getNowDate()` | `util.js:544-556` | `utils/date.ts getTodayDateStr` | ✅ |
| 附件上传/预览/下载 | `util.uploadFile('/upload')` + `/dlid` 预览 | `OaAttachmentUpload`（框架统一） | ✅ |
| 打印 `winprint.doWinPrint` → `window.print()` | 61 表单统一通道 | `printWithFallback`（D6.5/D14） | ✅ |

按钮渲染差异（按旧页面按钮实际状态，非一律显示打印）：

| 表单 | 撤销 | 撤回 | 回退 | 调度提交 | 保存 | 发起提交 | 打印 |
|---|---|---|---|---|---|---|---|
| 1 使用证照 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 按钮注释（不显示打印） |
| 2 证照归还 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 按钮注释（不显示打印） |
| 3 证照转出借调注销 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **按钮启用（canPrint=true）** |
| 4 公章使用 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **按钮启用（canPrint=true）** |
| 5 项目章使用 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 按钮注释（不显示打印） |
| 6 合同用章备案 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 按钮注释（不显示打印） |
| 7 实验室合同用章 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 按钮注释（不显示打印） |
| 8 检测报告 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 按钮注释（不显示打印） |
| 9 南昌县合同用章 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 按钮注释（不显示打印） |

页签差异：表单 3、7、8 旧模板仅「流程表单/流程图」两个页签按钮（表单 7、8 的流程日志 card 旧模板无条件渲染，属旧代码表现，按框架三页签统一承接并在「疑似问题」登记）；表单 9 日志卡 `v-if='switchType==3'`。按任务卡「基于 `src/flow/` 框架驱动」要求，9 表单统一三页签外壳 ✅

## 2. 流程 1：使用证照申请（UseLicenceApply → UseLicenceApplyView）

| 字段 | 必填 | 校验/默认 | 联动 | 状态 |
|---|---|---|---|---|
| wfTitle 流程标题 | 是（rules required） | 只读；自动拼：isProject==1 → `userName_projectName_证照使用申请`，否则 `userName_useDesc_证照使用申请` | isProject/useDesc/projectName | ✅ |
| importance 紧急程度 | 否 | 默认 `'1'`；旧模板整块注释不渲染（保持不渲染） | — | ✅ |
| isProject 是否与项目关联 | 否 | 下拉 是`'1'`/否`'0'`，默认 `'1'` | 控制项目名称/编号显隐 | ✅ |
| isProjectName | — | 展示串（是/否），随表单整体提交；新实现 watcher 随 isProject 维护（旧仅详情时赋值，见 §15 偏差 3） | isProject | ✅ |
| applyManName 申请人 | — | 只读，`userInfo.userName` | — | ✅ |
| orgName 申请部门 | — | 只读，`userInfo.orgName` | — | ✅ |
| applyDate 申请日期 | — | 只读，`getNowDate()`；提交体删除该字段 | — | ✅ |
| projectName 关联项目名称 | 条件（isProject==1 提交时必选） | 点击选单（`POST /busi/bid/page`）回填 bidId/projectName/projectCode | isProject | ✅ |
| projectCode 关联项目编号 | — | 只读，随选单回填 | — | ✅ |
| useTime 拿证时间 | 是 | 日期选择 `YYYY-MM-DD`；提交转时间戳 | 与 backTime 互校验 | ✅ |
| backTime 预计还证时间 | 是 | 日期选择；useTime>backTime 清空并 toast「用证时间不能大于还证时间」/「还证时间不能小于用证时间」 | useTime | ✅ |
| useDay 借证天数 | 是 | 文本输入，编辑态可改 | — | ✅ |
| useDesc 用途说明 | 是 | textarea 3 行 | 参与标题拼接 | ✅ |
| licences 申请证照清单 | 提交时非空 | 表格列：序号/姓名/证照类型/证照名称/日费用(元)/是否需要原件/备注说明/操作；行内 needOriginal 下拉（是`'1'`/否`'0'`，默认 `'1'`）、note 输入、删除 | 添加弹窗三页签（证照信息库/流程信息/证照类型） | ✅ |

弹窗交互（旧 `UseLicenceApply.vue:550-580`）：添加 → 弹窗打开；行单击（selLicenceLists 各项补 `note=''`、`needOriginal` 默认 `'1'`；`row.isLend==0` 清 wfLicenceId，否则置 licenceId 并切「流程信息」页签）；「选择证照类型」按钮切「证照类型」页签；treeSel 回填 cardType 并切回信息库；「确定」按 licenceId 去重合并（旧在选择数大于现有行数时合并、否则整体替换会丢已选项，按任务卡授权改去重合并，见 §15 偏差 2）；删除走 confirm。✅
接口契约：`GET /busi/licenceuse/info`、`POST /busi/licenceuse/save`、`POST /busi/licenceuse/submit`；载荷 `{ licenceUse: 表单平铺(删 applyMan/applyDate，useTime/backTime 转时间戳), wfBaseMsg: {wfInstId,wfId,wfTitle,importance,nextStaffId}, licences }`；保存成功回写 `wfInstId=res.data`。✅

## 3. 流程 2：证照归还申请（LicenceBackApply → LicenceBackApplyView）

| 字段 | 必填 | 校验/默认 | 联动 | 状态 |
|---|---|---|---|---|
| wfTitle 流程标题 | 是（rules） | 只读；`defWfTitle`：无 wfInstId 且 useWfTitle 按 `_` 分割为 3 段 → `applyManName_中段_证照返还申请`；无 wfInstId 且无 useWfTitle → `applyManName_证照返还申请`；有 wfInstId → 详情 wfTitle | useWfTitle | ✅ |
| useWfTitle 证照申请单 | 提交时非空 | 点击选单（LicenceApplyGrid 单选）回填 useWfInstId/useWfTitle/projectName，随后拉待归还清单 | — | ✅ |
| applyManName/orgName/applyDate | — | 只读；applyDate 详情时取 `licenceBack.createTime` 格式化 | — | ✅ |
| backDate 返还日期 | 是 | 日期选择，默认 `getNowDate()`；提交转时间戳 | — | ✅ |
| remark 备注 | 否 | textarea 3 行 maxlength 256 | — | ✅ |
| selLicences 证照清单 | — | 表格列：姓名/证照类型/证照名称/证照日费用/证照使用天数/证照总费用/未归还原因/备注说明/操作；「未归还原因」按钮弹编辑（notBackReason 下拉 + remark，`changeReason` 回写 notBackReasonName） | 选单后 `listLendLicences` 回填（各项 `notBackReason='0'`、`remark=''`） | ✅ |
| reasonList 未归还原因 | — | 字典 `notBackReason`（getDictValuesApi） | — | ✅ |

接口契约：`GET busi/licenceBack/info`、`POST busi/licenceBack/save`、`POST /busi/licenceBack/submit`、`GET busi/licenceuse/listLendLicences {wfInstId}`。载荷为旧平铺结构（`LicenseBackApply.vue:550-577`）：表单值平铺 + `backDate` 转时间戳 + 内嵌 `wfBaseMsg {wfId, wfTitle: defWfTitle, importance, nextStaffId}`（**无 wfInstId**）+ `licences` + `licenceBack {wfInstId, entId, useWfInstId, backDate, remark}`；删 applyMan/applyDate。保存无表单校验（旧校验被注释）；提交校验 validateForm + useWfTitle 非空。✅

## 4. 流程 3：证照转出、借调、注销申请（LicenceTransferApply → LicenceTransferApplyView）

| 字段 | 必填 | 校验/默认 | 联动 | 状态 |
|---|---|---|---|---|
| wfTitle | — | 只读；`applyManName_证照转入、转出、借调、注销申请` | — | ✅ |
| type 办理类型 | 否（无 rules） | 下拉：转出`0`/借调`1`/注销`2`，默认 `''`；`!isFormEdit` 禁用 | — | ✅ |
| applyManName/orgName/applyDate | — | 只读（所在部门=orgName） | — | ✅ |
| receiverEnterprise 接收单位 | 否 | 文本 | — | ✅ |
| linkMan 联系人 | 否 | 文本 | — | ✅ |
| phone 联系电话 | 否 | 文本 | — | ✅ |
| remark 备注说明 | 否 | textarea 3 行 | — | ✅ |
| licences 证照明细 | 提交时非空 | 表格列：姓名/性别/身份证号/证照类型/证照名称/证书编号/是否有未结清费用/结算金额/备注/操作；行内 outstandingExpenses 下拉（是`0`/否`1`，新增默认 `1`）、amount、note 可编辑 | 添加弹窗三页签同流程 1；「确定」按 licenceId 去重并注入 `outstandingExpenses=1/amount=''/note=''` | ✅ |
| attaches 附件区域 | — | 上传/预览/下载/删除（编辑态） | — | ✅ |

接口契约：`GET /busi/licenceTransfer/info`、`POST /busi/licenceTransfer/save`、`POST /busi/licenceTransfer/submit`；载荷 `{ licenceTransferExtend: 表单平铺(删 applyMan/applyDate，`wfCode='LicenceTransferApply'`), wfBaseMsg {wfInstId,wfId,wfTitle: defWfTitle,importance,nextStaffId}, licenseList: licences, attaches }`；详情回填 `licenseList`/`attaches`。✅

## 5. 流程 4：公章使用申请（UseCachetApply → UseCachetApplyView）

| 字段 | 必填 | 校验/默认 | 联动 | 状态 |
|---|---|---|---|---|
| formTitle | — | `isContractSealWf ? '合同用章申请单' : '公章使用申请单'` | wfId 分支 | ✅ |
| wfId 三分支 | — | 合作项目 `1350333969973248`、自营项目 `1350333969989632`、合同用章 `1495344283353088`（`route.query.wfId` 数字比较） | 控制标题后缀、项目区显隐、isProject/isSelfSupportingProject 置位 | ✅ |
| wfTitle | 是（rules） | 只读；分支后缀：`_合作项目公章使用申请`/`_自营项目公章使用申请`/`_合同用章申请`/`_公章使用申请` | 分支 + projectName/useDesc | ✅ |
| isHide 隐私程度 | 否 | radio 公开`'0'`/隐私`'1'`，默认 `'0'`；**wfBaseMsg 携带 isHide**（与流程 5 的差异点） | — | ✅ |
| applyManName/orgName/applyDate | — | 只读 | — | ✅ |
| projectName/projectCode 关联项目 | 条件（合作/自营分支提交时必选） | `isSelfSupportingProjectWf || isCooperativeProjectWf || projectCode` 非空时渲染；选单（`POST /project/build/page` flag=6）回填 `bidId=data.projectId`/projectName/projectCode | wfId 分支 | ✅ |
| sealDescs 公章名称 | 提交时非空 | checkbox 多选（字典 `sealDesc`）；载荷 `sealDescs` 顶层同步一份 | — | ✅ |
| useDesc 用途说明 | 是 | textarea 3 行 | 参与标题拼接 | ✅ |
| practiceSeal 执业印鉴名称 | 否 | 文本 maxlength 30 | — | ✅ |
| attachs 附件 | — | 上传/预览/下载/删除 | — | ✅ |

接口契约：`GET /busi/sealuse/info`、`POST /busi/sealuse/save`、`POST /busi/sealuse/submit`；载荷 `{ sealUse: 表单平铺(删 applyManName/applyDate，`wfCode='sealUse'`，isProject/isSelfSupportingProject 按分支置 0/1), wfBaseMsg {wfInstId,wfId,wfTitle,importance,isHide,nextStaffId}, fileInfos: attachs, sealDescs }`；详情回填 `fileInfos`/`sealDescs`。提交校验：validateForm + 分支项目必选 + sealDescs 非空；保存不校验。✅

## 6. 流程 5：项目章使用申请（ProjectSealUse → ProjectSealUseView）

| 字段 | 必填 | 校验/默认 | 联动 | 状态 |
|---|---|---|---|---|
| wfTitle | 是（rules） | 只读；isProject==1 → `userName_projectName_项目章使用申请`，否则 `userName_useDesc_项目章使用申请` | isProject | ✅ |
| wfCode | — | 表单内置 `'projectSealUse'`（随 sealUse 整体提交） | — | ✅ |
| isProject 是否与项目关联 | 是（rules required） | 下拉 是/否，默认 `'1'`；为 0 时清 bidId/projectName/projectCode | 控制项目区显隐 | ✅ |
| projectName/projectCode | 条件（isProject==1 必选） | 选单（`POST /project/build/pageProjectAndBid`）回填 bidId/projectName/projectCode | isProject | ✅ |
| sealDescs 公章名称 | 提交时非空 | 默认 `[5]`；旧模板该行整块注释不渲染（保持不渲染，保留默认值与提交校验） | — | ✅ |
| useDesc 用途说明 | 是 | textarea 3 行 | — | ✅ |
| practiceSeal 执业印鉴名称 | 否 | maxlength 30 | — | ✅ |
| attachs 附件 | — | 上传/预览/下载/删除 | — | ✅ |

接口契约：与流程 4 共用 `/busi/sealuse/{info,save,submit}`；载荷 `{ sealUse: 表单平铺(删 applyManName/applyDate，含 wfCode='projectSealUse'), wfBaseMsg {wfInstId,wfId,wfTitle,importance,nextStaffId}（**不含 isHide**）, fileInfos, sealDescs }`。提交校验：validateForm + isProject==1 项目必选 + sealDescs 非空；保存不校验。✅

## 7. 流程 6：合同用章申报审批备案（ContractCachetApply → ContractCachetApplyView）

| 字段 | 必填 | 校验/默认 | 联动 | 状态 |
|---|---|---|---|---|
| 标题 | — | `entName` + 「工程项目合同用章申报审批备案表」+ `(非合同范本)`（`query.branch==1`）/`(合同范本)` | query.branch | ✅ |
| wfTitle | 是（rules） | 只读；`userName_projectName_工程项目合同用章申报审批备案(范本后缀)_合同签约方:signatory` | 多字段 | ✅ |
| isProject 是否与项目关联 | 是（rules） | 下拉，默认 `'1'`；为 0 清 projectId/projectName/projectPrice | 控制项目区 | ✅ |
| projectPrice 合同价(万元) | 是（is_positive） | number；≥10000 且编辑态弹「金额单位为万元」提示（一次性） | — | ✅ |
| projectName 项目名称 | 条件（isProject==1 必选） | 选单（`POST /project/build/page` flag=1）回填 projectId/**contractor**/projectName/**contractPrice** | isProject | ✅ |
| contractNum 申报合同编号 | 否 | maxlength 30 | — | ✅ |
| projectDesc 项目主要概况 | 否 | textarea 5 行 | — | ✅ |
| recReason 申报理由 | 否 | textarea 5 行 | — | ✅ |
| contractor 承包人 | 是 | maxlength 30；可由选单回填 | — | ✅ |
| recDate 日期 | — | 只读 `getNowDate()`；**提交体删除该字段** | — | ✅ |
| signatory 合同签约方 | 是 | maxlength 30 | 参与标题 | ✅ |
| entName/recMan | — | 新建时 entName=`userInfo.entName`、recMan=`userInfo.userId`（**isFormEdit/isRecall 以 recMan 判定创建人**） | — | ✅ |
| attachs 附件 | — | 上传/预览/下载/删除 | — | ✅ |
| 用表说明 | — | 5 条固定文案（tip-msg，仅在流程表单页签内可见） | — | ✅ |

接口契约：`GET /busi/pccrecord/info`、`POST /busi/pccrecord/save`、`POST /busi/pccrecord/submit`；载荷 `{ pccRecord: 表单平铺(删 recDate，含 isProjectName), wfBaseMsg {wfInstId,wfId,wfTitle,importance,nextStaffId}, fileInfos }`。✅

## 8. 流程 7：实验室项目合同用章申报审批（ProjectCachetApply → ProjectCachetApplyView）

| 字段 | 必填 | 校验/默认 | 联动 | 状态 |
|---|---|---|---|---|
| 标题 | — | `entName` + 「试验室项目合同用章申报审批」 | — | ✅ |
| wfTitle | — | 只读；`applyManName_projectName_试验室项目合同用章申报审批` | — | ✅ |
| applyManName/orgName/applyDate | — | 只读 | — | ✅ |
| projectLeader 项目负责人 | 是 | 文本 | — | ✅ |
| projectName 项目名称 | 是 | textarea 1 行 | — | ✅ |
| totalServiceFee 检测服务费总额(元) | 是（required+is_positive） | number | — | ✅ |
| payType 支付方式 | 是 | 文本 | — | ✅ |
| projectAddr 项目地址 | 是 | 文本 | — | ✅ |
| dateContract 合同签订日期 | 是 | 日期选择；提交转时间戳 | — | ✅ |
| contractType 合同类别 | 是 | 下拉 合同`0`/委托单`1`；只读展示「合同/委托单」 | — | ✅ |
| item_service 检测服务项目类别 | 提交时非空 | checkbox group 17 项（土/集料/岩石/水泥/水泥混凝土、砂浆/水/外加剂/掺和料/无机结合料稳定材料/沥青/沥青混合料/钢材与连接接头/路基路面/混凝土结构/基坑、地基与基桩/交通安全设施/其他） | — | ✅ |
| projectContents 备注 | 是 | textarea 3 行 | — | ✅ |
| attachs 附件 | 提交时非空 | 上传/预览/下载/删除（`attachId=fileId` 回填） | — | ✅ |

接口契约：`GET busi/lab/info`、`POST busi/lab/save`、`POST busi/lab/submit`；载荷 `{ wfBaseMsg {wfInstId,wfId,wfTitle: defWfTitle,importance,nextStaffId}, labcc {wfInstId,payType,projectName,projectAddr,totalServiceFee,applyDate:时间戳,projectContents,projectLeader,dateContract:时间戳,contractType,attachs,subjects} }`；`subjects = item_service.map(seqId ? 原对象 : {serviceType: 值})`。提交前置：附件非空 + item_service 非空。✅

## 9. 流程 8：检测业务报告出具审批（ProjectCachetSubjectReport → ProjectCachetSubjectReportView）

| 字段 | 必填 | 校验/默认 | 联动 | 状态 |
|---|---|---|---|---|
| 标题 | — | 「检测公司业务报告出具审批」 | — | ✅ |
| wfTitle | — | 只读；`applyManName_projectName_检测公司业务报告出具审批` | — | ✅ |
| projectName 项目名称 | 是（联动回填） | 双模式：下拉选择（默认）/手动输入；「手动输入」「下拉选择」按钮切换并清空 projectId/subjectId/projectName/subjectName；下拉项来自 `getDetailList`（{text: projectName, value: projectId}），searchQuery 过滤（`text.split(query).length>1`） | projectId 变更 → bindSubjectList | ✅ |
| subjectName 服务类别 | 联动 | 下拉项来自所选项目 subjectList：{value: seqId, id: serviceType, text: 中文名}；手动输入模式为文本输入 | projectId/subjectId | ✅ |
| client 委托单位 | 是 | 文本 | — | ✅ |
| reportCode 报告编号 | 是 | 文本 | — | ✅ |
| outputTime 报告出具日期 | 是 | 日期选择；提交转时间戳 | — | ✅ |
| remark 备注 | 否 | textarea 3 行 | — | ✅ |
| attachs 附件 | 提交时非空 | 上传/预览/下载/删除（`attachId=fileId`） | — | ✅ |

接口契约：`GET /busi/lab/getDetailList`、`GET /busi/lab/subjectReport/info`、`POST busi/lab/subjectReport/save`、`POST busi/lab/subjectReport/submit`；载荷 `{ wfBaseMsg {wfInstId,wfId,wfTitle: defWfTitle,importance,nextStaffId}, labCcSubjectReportExtend {wfInstId,subjectId,client,reportCode,outputTime:时间戳,projectName,subjectName,remark}, attachList: attachs }`；详情回填 `attachList`。✅

## 10. 流程 9：南昌县分公司合同用章申报审批备案（ProjectContractCachetApply → SellProjectCachetView）

| 字段 | 必填 | 校验/默认 | 联动 | 状态 |
|---|---|---|---|---|
| typeContract | — | 路由 `query.typeContract`：1 工程项目合同 / 2 购销合同；控制标题、标签文案与「合同类目」区显隐 | query | ✅ |
| wfTitle | 是（rules） | 只读；`userName_projectName + _工程项目合同用章申报审批备案表 / _购销合同用章申报审批备案表` | typeContract | ✅ |
| contractPrice 合同价(万元) | 是（is_positive） | number；≥10000 弹提示（一次性） | — | ✅ |
| contractNum 申报合同编号/合同编号 | 否 | maxlength 30 | — | ✅ |
| projectName 项目名称 | 是（rules + 提交时非空） | textarea 1 行 | — | ✅ |
| contractType/contractTypeName 合同类目 | 否 | 仅 typeContract==2 渲染；字典 `contractCategory`；只读展示 contractTypeName | typeContract | ✅ |
| projectDesc 项目/合同主要概况 | 否 | textarea 5 行 | — | ✅ |
| recReason 申报理由 | 否 | textarea 5 行（文案随类型） | — | ✅ |
| applyCompany 申请公司 | 是 | 文本 | — | ✅ |
| signingDate 签约日期/合同执行有效期 | 否 | 日期选择；提交转时间戳 | — | ✅ |
| signatory 合同签约方 | 是 | 文本 | — | ✅ |
| declarationDate 申报日期/签约日期 | 否 | 日期选择；提交转时间戳 | — | ✅ |
| outName 转出账户名称 | 是 | maxlength 30 | — | ✅ |
| outAccount 转出账号 | 是 | maxlength 30 | — | ✅ |
| outBank 转出开户行 | 是 | maxlength 30 | — | ✅ |
| transferDate 转款日期 | 否 | 日期选择；提交转时间戳 | — | ✅ |
| outMoney 转款金额（万元） | 是 | number；≥10000 弹提示（一次性） | — | ✅ |
| inName 转入账户名称 | 是 | maxlength 30 | — | ✅ |
| inAccount 转入账号 | 是 | maxlength 30 | — | ✅ |
| inBank 转入开户行 | 是 | maxlength 30 | — | ✅ |
| attachs 附件 | — | 上传/预览/下载/删除 | — | ✅ |
| recMan | — | 新建时 `userInfo.userId`（isFormEdit 以 recMan 判定） | — | ✅ |

接口契约：`GET /sellmanage/projectcachet/info`、`POST /sellmanage/projectcachet/save`、`POST /sellmanage/projectcachet/submit`；载荷 `{ projectCachetExtend: 表单平铺(transferDate/signingDate/declarationDate 转时间戳，typeContract 传路由值), wfBaseMsg {wfInstId,wfId,wfTitle,importance,nextStaffId}, fileInfos }`；详情回填 `projectCachetExtend` + `fileInfos`，三个日期格式化展示。提交校验：validateForm + projectName 非空。✅

## 11. 证照公共子组件（S1~S5）

| 条目 | 旧源码 | 契约 | 状态 |
|---|---|---|---|
| S1 LicenceInfoGrid 查询区 | `LicenceInfoGrid.vue:5-37` | 证照类型（只读输入 + 「选择证照类型」按钮切树页签）、证照名称 professionalName、姓名 ownerName、查询/重置 | ✅ |
| S1 表格列 | `LicenceInfoGrid.vue:139-148` | 勾选/是否已借出（`isLend==0` 可借，否则「已借出，点击查看流程」，`isLend!=0` 禁用勾选）/姓名/证照类型/证照名称/日费用(元)/职称等级/证书编号 | ✅ |
| S1 数据 | `LicenceInfoGrid.vue:186-241` | `GET /licence/info/page`（pageNo/pageSize=5）；wfInstId 非 0 时先 `GET /busi/licenceuse/info` 回填 selectLists；勾选增删；`needOriginal` 默认 `'1'`；delId watch 移除并重载 | ✅ |
| S2 LicenceApplyGrid | `LicenceApplyGrid.vue:83-199` | `POST busi/licenceuse/listLicenceuseByUser {pageNo,pageSize}`；列：勾选/流程标题/申请人/申请日期；单选，`onOk` 回传选中项 | ✅ |
| S3 LicenceListGrid | `LicenceListGrid.vue:67-161` | `GET busi/licenceuse/listLendLicences {wfInstId}`；列：勾选/姓名/证照类型/数量/专业名词；多选，无选中 toast「请选择证照清单！」 | ✅ |
| S4 LicenceTypeTree | `LicenceTypeTree.vue:24-129` | `GET licence/cate/cateTree {licenceType: ''}`；根节点「全部」cateId=0；`title=cateName`、`children=subCates`、默认展开；搜索框；`treeSel` 回传节点 | ✅ |
| S5 LicenceWfInfo | `LicenceWfInfo.vue:70-123` | `GET busi/licenceuse/getWfBylicenceId {licenceId}`；列：流程标题/申请人/申请时间/预计还证时间/用途说明（日期格式化） | ✅ |

## 12. 机器门禁与规范（D18）

| 条目 | 状态 |
|---|---|
| 新增/修改文件均在允许路径内（`src/api/flow/admin-seal-licence/**`、`src/modules/flow/admin-seal-licence/**`、`tests/unit/modules/flow/admin-seal-licence/**`、`src/app/router.ts` 仅追加导入与展开、本文档） | ✅ |
| 单文件 ≤ 400 有效行（ESLint max-lines，`pnpm lint` 0 error） | ✅ |
| 零直调 axios / `@/core/http`（页面仅从 `@/api/flow/admin-seal-licence` 与 `@/api` 既有入口引入） | ✅ |
| 颜色/字号/间距走 `src/styles/tokens.scss` 设计令牌（`pnpm check:colors` 通过） | ✅ |
| Prettier 格式统一（`pnpm format:check` 通过）；注释、提交信息中文（D5） | ✅ |
| 未修改既有 API 文件与 `src/api/index.ts`；未触碰并行兄弟卡目录与公共层 | ✅ |
| `pnpm vitest run tests/unit/modules/flow/admin-seal-licence` 全绿（3 个 spec 共 110 个用例） | ✅ |
| `pnpm verify` 全绿（exit 0：typecheck + lint + format:check + check:colors + 4332 个单测 + build） | ✅ |

## 13. 旧代码疑似问题登记（只登记不擅改，上报 Owner 裁定）

| # | 位置（旧源码 文件:行） | 现象 | 处置 |
|---|---|---|---|
| L1 | `admin_office/ProjectCachetApply.vue:523,536-538` | 详情回填后将 `subjects` 的 `serviceType` 再 push 进同一 `item_service` 数组，提交时 `map` 还原为对象，导致科目重复提交（`[对象..., {serviceType}...]`） | 新实现按旧数据流原样承接（保接口契约），仅登记 |
| L2 | `admin_office/ProjectCachetSubjectReport.vue:757` | 「保存」成功 toast 文案为「提交成功！」（保存/提交文案相同） | 新实现保留旧文案原样（行为兼容），仅登记 |
| L3 | `sell_manage/ProjectContractCachetApply.vue:578,632-635` | `init` 用路由值整体替换 `form.typeContract`（不再是 `{value}` 包装），详情回填对字符串写 `.value` 在严格模式会抛错；且三个日期格式化写在 entries 循环内（每个匹配键重复执行） | 新实现将 typeContract 建模为普通字符串字段、日期仅在回填后格式化一次，仅登记 |
| L4 | `admin_office/ContractCachetApply.vue:417,428,430` 与 `sell_manage/ProjectContractCachetApply.vue:542,553,555` | `isFormEdit/isRecall` 以 `form.recMan` 判定创建人，而 `isCancel` 引用不存在的 `form.applyMan.value`（潜在抛错/永假分支） | 新实现统一以创建人字段（recMan）接入 `useFlowState`，仅登记 |
| L5 | `admin_office/UseCachetApply.vue:449-451` | 遗留 `console.log` 调试输出 | 新实现不迁入仅登记 |
| L6 | `admin_office/ProjectCachetApply.vue:12,220-223`、`ProjectCachetSubjectReport.vue:12,231-234` | 「流程日志」页签按钮被注释但日志 card 无条件渲染（与其余表单页签行为不一致） | 新实现按框架统一三页签承接，仅登记 |
| L7 | `admin_office/ProjectCachetApply.vue:551-559` 与 `ProjectCachetSubjectReport.vue:664-667` | 附件/明细非空校验放在 `doSubmit`（选人回调之后才执行），保存路径无该校验 | 新实现将前置校验置于提交流程早期（对齐旧最终效果），仅登记 |
| L8 | 任务卡 §2.1 行数（7,789）与实测（8,179）不一致 | 发卡后旧前端仍有提交，行数随基准 commit 变化 | 按即时对齐规则以实测为准，登记备查 |
| L9 | `admin_office/ProjectSealUse.vue:279-285` | 表单默认 `sealDescs: [5]`（number）与字典 `sealDesc` 的 `keyValue`（字符串）类型不一致；因旧模板公章名称行整块注释不渲染，无实际影响 | 新实现保留默认 `[5]` 与提交非空校验（任务卡要求），仅登记 |
| L10 | 新仓 `src/modules/flow/holiday/views/HolidayApplyView.vue:141,155`（T-0010 遗留，非旧前端问题） | `v-model="form"` 绑定 FlowFieldGrid 时，组件每次编辑整体替换 modelValue，赋值只改写 setupState、不回流 composable 闭包内的响应式 form，编辑值不进保存/提交载荷 | 本卡 9 个视图统一采用 `:model-value` + `@update:model-value` 合并回写规避； holiday 视图不在本卡范围，建议另卡修复，仅登记 |
| L11 | 新仓共享工具（本卡自建） | `formatToTimeStamp` 初版对裸数字时间戳走 `new Date(String(n))` 解析失败返回 `''`；旧 `util.format` 对数字时间戳同样抛 TypeError（服务端返数字型日期时旧详情回填即报错） | 主 Agent 收口已将 `formatToTimeStamp`/`formatDateDisplay` 兼容数字时间戳形态；旧 util 缺陷仅登记 |

## 14. 分片实现偏差汇总（3 个 Subagent 交付汇报归并，供审查）

**A. 框架承载差异（行为对齐，非业务变更）**
1. 保存/提交成功提示由框架统一为「保存成功！」「提交成功！」；成功后统一 `router.back()`（旧 `window.history.go(-1)`，等价）。
2. 撤销/撤回确认、回退、选办理人、流程图、流程日志、意见框显隐均由 `src/flow/` 框架组件承载（公式与旧一致）。
3. 旧 `ok` computed 的渲染期副作用（回写 wfTitle、清空非项目分支项目字段、按分支挂 bidId required）拆为：`defaultWfTitle` computed + 提交/校验前同步 + 分支 watch 清空 + 规则引擎按分支追加，最终载荷与旧一致。
4. 用表说明（表单 6）改为仅在「流程表单」页签内可见（FlowShell `#instructions` 插槽）；条目由文本内「1、」编号改为 `<ol>` 自动编号，视觉等价。
5. 万元提示（表单 6/9）由 b-modal 改为 `ElMessageBox.alert`（文案逐字保留）。
6. 旧弹窗分页的「跳转」按钮去掉（el-pagination jumper 已内置同功能）；其余列、5 条/页、未勾选禁用确定均保留。
7. 表单 3/7/8 旧仅两个页签按钮，按框架统一三页签承接（L6 已登记）。

**B. 收敛/修正（不改变业务规则）**
8. 证照使用「确定」合并：旧在选择数大于现有行数时合并、否则整体替换（会丢已选项）→ 按 licenceId 去重合并（任务卡授权）。
9. `isProjectName`：旧仅详情回填时赋值 → watcher 随 isProject 维护（提交值恒为「是/否」，旧新建态提交空串）。
10. 证照信息库「重置」：旧直接改 props（Vue 2 反模式）→ `emit('reset')` 由弹窗清理 cardType。
11. 「流程信息」页签切换：旧 `setTimeout(200ms)` → 同步切换（el-tabs 面板常驻）。
12. `LicenceApplyGrid` 申请日期列：旧透传后端原值 → `formatDateDisplay` 格式化（仅展示层）。
13. `LicenceListGrid` 无选中提示：`msg.error` → `ElMessage.warning`（与其余提示统一）。
14. 流程标题：旧 `ok` computed 副作用（编辑态重算、只读态保留详情标题）→ `isFormEdit` 守卫的 watcher 复现。
15. 检测报告项目下拉变更时清空 subjectId/subjectName（旧代码残留过期科目名）；服务类别下拉清空同步清 subjectName。
16. 空 wfInstId/wfId 序列化：旧传 `''`，新实现省略该键（Jackson 均解析为 null）；nextStaffId 未选人保持旧行为传 `''`。
17. 日期控件：`el-date-picker` + `value-format="YYYY-MM-DD"` 绑定日期串（与 HolidayApplyView 一致）。
18. 检测报告保存后不返回上一页：按框架 `saveProcess` 留在当前页（与 holiday/reimburse 一致）；toast 文案按 L2 保持「提交成功！」。
19. 实验室保存后重拉详情、南昌县仅回写不重拉：均按旧语义原样承接。
20. 日期时间戳时区：旧 `new Date('YYYY-MM-DD')` 按 UTC；共享工具 `formatToTimeStamp` 按本地时区（与 useHolidayForm 既有惯例一致，展示日期不变）。
21. 合同价输入旧带 `@mousewheel.prevent`（防滚轮改数），FlowFieldGrid 的 number 输入未带该处理（框架组件，未单独改动）。

## 15. 验收结论

- [x] 9 个流程视图 + 5 个证照子组件 + 3 个分片单测全部落位且对照旧源码逐项核对通过
- [x] `pnpm verify` 全绿（退出码 0，2026-11-16 实测）
- [x] 本表 §13 疑似问题（L1~L11）已随审查汇报上报 Owner
