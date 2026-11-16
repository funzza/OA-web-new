# T-0051 迁移核对表：投标、检测与工程项目资金/保函/外经证类流程表单（14 条 `/flow/*` 路由）

> **任务卡**：`docs/tasks/T-0051.md`（第四层并行卡 ⑥ + 卡内 Subagent 编排）
> **任务分支 / Worktree**：`feat/T-0051-flow-project-bid` / `D:\hf-project\oa-worktrees\oa-web-T-0051`
> **旧前端基准 commit**：`76d3468578c79a71bf2c14c58f364049fc76109a`（开工时 `git -C D:\hf-project\oa\frontend rev-parse HEAD` 实测，与任务卡记载一致；全程只读参照 `D:\hf-project\oa\frontend`）
> **打勾口径**（D22）：以「对照旧源码逐项核对」为打勾标准；差异来自任务卡授权或 Owner 裁定的条目可打勾并注明依据；单测覆盖不作为打勾条件。`[旧]文件:行` 为旧前端证据，`[新]` 为新仓实现。
> **状态图例**：✅ 已核对通过 / ⚠️ 差异已注明依据 / 🆕 新发现旧代码候选问题（第六节专节上报）

---

## 一、模块总览与共享层（主 Agent 建立，4 分片只读复用）

| # | 核对项 | 结论 |
|---|---|---|
| 1 | 共享接口层 `src/api/flow/project-bid/`（13 文件）覆盖 14 表单全部 info/save/submit 端点，路径逐字对齐旧前端与旧 `src/store/modules/flow/form/project_manage/index.js` | ✅ |
| 2 | 公共类型 `src/modules/flow/project-bid/types.ts` 与共享纯函数 `utils/projectBidPure.ts`（`toLegacyTimestamp`/`formatDateText`/`todayDateText`/`extractFileType`/`withAttachFileType`/`shouldPromptWanAmount`/`isPositiveNumber`/`isUrlText`/`isRequiredFilled`/`flattenWrappedForm`/`mergeDeclaredValues`/`buildDefaultWfTitle`/`joinProvinceCity`），逐条复刻旧 `util.js:143-175,544-556` 与 `validator.js:48,54,75,84-86` 语义 | ✅ |
| 3 | 投标项目选择弹窗 `components/shared/BidProjectSelectModal.vue`（旧 `ProjectModal.vue`：`POST /busi/bid/page` + `GET /project/build/listRegistrant`，pageSize 恒 5，单选行点击即选中，确定回抛选中行） | ✅ |
| 4 | 在建项目选择弹窗 `components/shared/BuildProjectSelectModal.vue`（旧 `BuildModal.vue`：`POST /project/build/page` 恒带 flag + 登记人下拉；flag 旧语义 1 合同用章 / 2 工程款 / 3 外地经营 / 4 工程请款，另 AccountBusi 传 6） | ✅ |
| 5 | 万元/元金额提示弹窗 `components/shared/WanAmountTipDialog.vue` + `composables/useWanAmountPrompt.ts`（旧各表单 watch：`Number(value) >= 10000 && isFormEdit && !hasShowX`，同字段仅提示一次；保函旧阈值为 1 亿元，由调用方预判定，弹窗行为复用） | ✅ |
| 6 | 在建项目详情 `getBuildProjectDetailApi`（旧 `ForeignBusiCert.vue:403`：`GET /project/build/get` 恒带 `isH: 0`，契约零改动） | ✅ |
| 7 | 地域/资质/字典/流程实例动作全部只读复用既有 API（`@/api/system/entConfig`、`@/api/car-qual`、`@/api/sys/dict`、`@/api/flow/inst`），未修改任何既有 API 文件与 `src/api/index.ts`（任务卡 §4.1） | ✅ |
| 8 | 路由汇总 `src/modules/flow/project-bid/routes.ts`（14 条）与 `src/app/router.ts`（仅追加导入并展开 `...flowProjectBidRoutes`） | ✅ |
| 9 | 汇总阶段集成修复（主 Agent）：共享 `mergeDeclaredValues` 入参容错 `unknown`；`BidProjectSelectItem` 补 `projectCateName`（旧 `BailBackApply.vue:410-416` 回填依据）；`BuildProjectSelectItem` 补 `contractPeriod`（旧 `ProjectFundsApply.vue:813` 回填依据）；各分片载荷构造补 `ProjectBidFlowPayload`/`BidProjectSavePayload` 返回类型与断言；两处 `el-option :value` 空值兜底；附件类型弹窗勾选值改标量键。均为类型层收敛，运行行为零变化（全量单测复核通过） | ✅ |

---

## 二、路由 / 页面 / 接口契约总表（对照旧 `src/router/flow/index.js` 与 `src/Constant.js:44-51`）

| 序号 | 路由路径 | 路由名 / 标题 | 旧前端文件（行数） | 白名单 `skipMenuAuth` | 新前端目标视图 | 核心接口契约 |
|---|---|---|---|---|---|---|
| 1 | `/flow/bidproject` | `bidproject` / 公司投标项目立项 | `bid_manage/BidProject.vue`（1409） | 是（`/flow/bidproject`） | `views/BidProjectFlowView.vue` | `/busi/bid/{getBidByWfInstId,save,submit}`、`/sys/area/{listProvince,listSubArea}`、`/sys/aptitude/listByUp` |
| 2 | `/flow/result` | `result` / 公司中标结果反馈 | `bid_manage/BidResult.vue`（1391） | 是（`/flow/result`） | `views/BidResultFlowView.vue` | `/busi/bidResult/{get,save,submit,getLowerRate}` |
| 3 | `/flow/detectionPurchase` | `detectionPurchase` / 检测采购申请 | `detection/detectionPurchase.vue`（776） | 否 | `views/DetectionPurchaseView.vue` | `/detection/purchase/{getDetectionPurchase,save,submit}` |
| 4 | `/flow/bailpayapply` | `flowBailPayApply` / 保证金支付申请 | `project_manage/BailPayApply.vue`（907） | 是（`/flow/bailPayApply`） | `views/BailPayApplyView.vue` | `/busi/depPay/{getDepPay,save,submit}` |
| 5 | `/flow/bailbackapply` | `flowBailBackApply` / 保证金返还申请 | `project_manage/BailBackApply.vue`（636） | 是（`/flow/bailBackApply`） | `views/BailBackApplyView.vue` | `/busi/depBack/{getDepBack,save,submit}` |
| 6 | `/flow/LetterOfGuaranteeApply` | `LetterOfGuaranteeApply` / 项目保函开具申请 | `project_manage/LetterOfGuaranteeApply.vue`（1382） | 否 | `views/LetterOfGuaranteeApplyView.vue` | `/busi/projectGuaranteeApplication/{info,save,submit}` |
| 7 | `/flow/projectpayapply` | `flowProjectPayApply` / 工程款支付申请 | `project_manage/ProjectPayApply.vue`（932） | 是（`/flow/projectPayApply`） | `views/ProjectPayApplyView.vue` | `/busi/bidPay/{getBidPay,save,submit}` |
| 8 | `/flow/projectFundsApply` | `flowProjectFundsApply` / 工程项目请款申请 | `project_manage/ProjectFundsApply.vue`（1037） | 是（`/flow/projectFundsApply`） | `views/ProjectFundsApplyView.vue` | `/busi/projectFunds/{info,save,submit}` |
| 9 | `/flow/finMonthPlan` | `finMonthPlan` / 自营项目月底资金使用计划申请表 | `project_manage/FinMonthPlan.vue`（826） | 是（`/flow/finMonthPlan`） | `views/FinMonthPlanView.vue` | `/busi/finmonth/{getfinmonth,save,submit}` |
| 10 | `/flow/ProjectContractApply` | `ProjectContractApply` / 项目合同担保申请 | `project_manage/ProjectContractApply.vue`（1114） | 是（`/flow/ProjectContractApply`） | `views/ProjectContractApplyView.vue` | `/busi/guar/{getGuar,save,submit}` |
| 11 | `/flow/foreignBusiCert` | `ForeignBusiCert` / 外地经营证明审批申请 | `project_manage/ForeignBusiCert.vue`（664） | 是（`/flow/foreignBusiCert`） | `views/ForeignBusiCertView.vue` | `/busi/furtherOper/{info,save,submit}`、`/project/build/get` |
| 12 | `/flow/foreignbusicancel` | `ForeignBusiCancel` / 外地经营证明注销审批申请 | `project_manage/ForeignBusiCancel.vue`（664） | 是（`/flow/foreignbusicancel`） | `views/ForeignBusiCancelView.vue` | `/busi/furtherOper/{info,save,submit}`、`/project/build/get` |
| 13 | `/flow/accountbusi` | `AccountBusi` / 项目开销续户申请 | `project_manage/AccountBusi.vue`（963） | 是（`/flow/accountbusi`） | `views/AccountBusiView.vue` | `/busi/accoutbusi/{info,save,submit}` |
| 14 | `/flow/ProjectProgressRegistration` | `ProjectProgressRegistration` / 项目进度登记 | `project_manage/ProjectProgressRegistration.vue`（759） | 否 | `views/ProjectProgressRegistrationView.vue` | `/busi/projectProgress/{info,save,submit}` |

**白名单核对证据**：旧 `src/Constant.js:44-51` `ignoreAuthPage` 为子串包含匹配（旧拦截器大小写不敏感 includes），新仓按 D15 以 `meta.skipMenuAuth` 落地；上表「白名单」列逐条与旧清单核对一致（`detectionPurchase`、`LetterOfGuaranteeApply`、`ProjectProgressRegistration` 三条未命中，与任务卡 §3 标注一致）。

**⚠️ 旧路由重名缺陷与修复（审查退回项 + 主控 D17.1 返工裁定）**：旧 `src/router/flow/index.js:405-412` 与 `:413-421` 两条路由同名 `flowProjectFundsApply`（`projectFundsApply` 与 `foreignBusiCert`）。初版按任务卡 §3 路名表原样保留该重名；审查阶段经实测确认 vue-router@4 对同名路由后者 `removeRoute` 覆盖前者，`/flow/projectFundsApply` 将落入 `NotFoundFallback`，故按主控返工裁定将 `/flow/foreignBusiCert` 路名改为 `ForeignBusiCert`（`/flow/projectFundsApply` 保留原名），并以 `tests/unit/modules/flow/project-bid/routes.spec.ts` 双路径 `router.resolve` 回归锁定（两路径分别命中各自视图、不落入兜底、14 条路名唯一）。旧缺陷本身仍登记于第六节 #27。

---

## 三、流程公共行为核对（14 表单共性，逐表单由第四节落实）

| # | 核对项 | 旧源码证据（代表） | 结论 |
|---|---|---|---|
| 1 | 六状态判定 `isH/isFormEdit/isOprate/isRecall/isCancel/isAdmin` 与 `useFlowState` 对齐（D15，不设无依据草稿态）；徽标「填写中/待办理/查看中/已归档」 | `BidProject.vue:725-745`、`BailPayApply.vue:516-536` | ✅ |
| 2 | 保存/提交载荷：扁平化表单值 + `wfBaseMsg` + `attachs`（各表单附件键名 `attaches`/`attachList`/无附件按旧逐字保留）；日期字段提交转毫秒时间戳（`formatTimeStamp` 空值语义） | `BailPayApply.vue:702-723`、`ForeignBusiCert.vue:430-455`、`BidProject.vue:1033-1069`、`AccountBusi.vue:733-770`、`ProjectProgressRegistration.vue:563-589` | ✅ |
| 3 | 保存成功后回写 `wfInstId`（多数表单随之重取详情）；提交成功返回上一页 | `BailPayApply.vue:793-800`、`ForeignBusiCert.vue:514-519`、`BidProject.vue:1233-1239` | ✅ |
| 4 | 提交流转：`checkManTask` 为 true 时弹 `SelDealMan`，否则直接提交；处理人回填 `nextStaffId` 后续跑 | `BidProject.vue:1162-1171`、`BailPayApply.vue:751-760` | ✅ |
| 5 | 调度（`finishTask`）/撤销（`cancelProcess`）/撤回（`recallProcess`）/回退（`BackDirect`）/关联流程（`RelaProc`）五动作与意见必填校验（空意见拦截并滚动定位） | `BidProject.vue:1287-1372`、`BailPayApply.vue:846-901` | ✅ |
| 6 | 打印：旧 `winprint.doWinPrint(beforefn, afterfn)` → 新仓统一 `printWithFallback()`（D14，`window.print()` 主通道 + C-Lodop 可选兜底；H5 隐藏打印入口）；按钮显隐按旧模板（有的表单旧打印入口被注释则不展示，见第四节差异） | `BidProject.vue:1374-1392`、`BailPayApply.vue:578-596` | ✅ |
| 7 | 附件上传/下载/预览收敛到 `OaAttachmentUpload` 与 `@/api/file` 契约；投标/中标表单按 `attachType` 分组必传校验（1/2/3 与 1~6）原样保留 | `BidProject.vue:1110-1135`、`BidResult.vue:1098-1144` | ✅ |
| 8 | 分公司（`branch == 1`）跳过合作方/保证金描述等校验；`branch` 经路由 query 透传 | `BidProject.vue:1094-1100`、`BailPayApply.vue:731-734` | ✅ |
| 9 | 万元五位数提示（`>= 10000` 且编辑态、同字段一次）与「本项目转款合计(万元)/(元)」旧视图模式（`transferAmountType`） | `BailPayApply.vue:116-117,459-483,614` | ✅ |
| 10 | 数据字典（`tenderMethod`/`projectCate`/`depositType`/`guaranteeWay`/`guaranteeType`/`accountDatum` 等）经 `getDictValuesApi`（旧 `getDictValByKeyCode`） | `BidProject.vue:768-772`、`BailPayApply.vue:559-561`、`ProjectContractApply.vue:772-778` | ✅ |
| 11 | 省市区联动 `listProvinceApi`/`listSubAreaApi`（`@/api/system/entConfig` 只读复用）；资质四级联动 `listQualInfoByUpApi`（`@/api/car-qual` 只读复用，`/sys/aptitude/listByUp`，info 上限 4 条、首行不可删） | `BidProject.vue:1243-1254,909-996` | ✅ |
| 12 | 不引入 `xlsx`（LI-018/D6.6）：旧 `BidResult.vue` 的 xlsx 字样仅为附件 accept 与格式提示文案（`:261,990-991`），无库引入 | `BidResult.vue:261,990-991` | ✅ |
| 13 | 旧代码疑似 bug 只登记不擅改：验收规则、死代码、串字段、无效校验规则等全部按旧口径复刻并上报第六节（D17 总则） | 见第六节 | ✅ |

---

## 四、分片核对表（4 个分片 Subagent 对照旧源码逐项核对，主 Agent 汇总复核）

### 4.1 Subagent A：投标立项 + 中标反馈 + 检测采购（`bid-detection-flows.spec.ts`，28 用例）

**① BidProjectFlowView.vue ↔ 旧 `BidProject.vue`（1409 行）** ✅
- 字段 33 个与旧 `data.form` 逐字对齐（含 `wfBaseMsg` 子对象、outfee 11 字段、资质行 `info` 数组）；[旧] `:402-616,618-627`。
- 必填校验：旧 validator 规则引擎复刻于 `utils/bidDetectionPure.ts`（`required`/`is_positive`/`is_url`/`max_length(16)`），`BID_PROJECT_FIELD_RULES` 按旧声明顺序；`branch==1` 跳过合作方四项 [旧 `:1094-1100`]；附件三类必传（attachType 1/2/3）[旧 `:1110-1135`]；资质行三项完整 [旧 `:1136-1148`]；`isOtherProject` 时 `otherProjectCate` 必填（`ElMessage.error`）[旧 `:1149-1154`]。
- 默认值：`regFee~costIncome` 旧默认 `'0'`；新建态 `applyMan/applyManName` 取 userInfo、`province` 取 `userInfo.provinceId` 并级联城市 [旧 `:789-790`]。
- 联动：省→市 [旧 `:1248-1255`]；资质四级 [旧 `:909-996`]；`projectCate` 含「其他」→ `isOtherProject` [旧 `:801-813`]；`defWfTitle=申请人_项目名_项目登记申请` [旧 `:746-748`]；详情级联由旧 `setTimeout` 0/1000/2000 错峰改为按序 `await`（⚠️ 等效改造）。
- 接口与载荷：`getBidProjectByWfInstIdApi` [旧 `:821`] / `saveBidProjectApi` [旧 `:1233`] / `submitBidProjectApi` [旧 `:1083`]；载荷=扁平化+`wfBaseMsg`+`outfee`(11)+`bidAptitudes`+`bidOpenDate` 毫秒 [旧 `:1033-1069`]；`isOtherProject` 时 `projectCate` 拼 `code|otherName`（提交态另带 `projectCateName`，保存态不带）[旧 `:1078-1080/:1229`]。
- 保存免校验直存并回写 `wfInstId` 后重取详情 [旧 `:1174-1240`]；提交=校验→`checkManTask`→选人/提交 [旧 `:1091-1172`]。

**② BidResultFlowView.vue ↔ 旧 `BidResult.vue`（1391 行）** ✅
- 字段 27 个 + 独立 `projectName`；[旧] `:494-651` 附近（`data.form` 全段）。
- 校验：`BID_RESULT_FIELD_RULES` 按旧顺序；前置「请选择项目！」[旧 `:1080`]、「请选择开标人员！」[旧 `:1094`]；附件 1/6 必传，`isBided==1` 追加 2/3/4/5 [旧 `:1098-1144`]。
- 联动：`ownBidChange` val==1 → `bidedOrg=entName` [旧 `:848-856`]；`getLowerRate({bidPrice,controlPrice})` [旧 `:837-846`]；`compCompanyLate=(cbp*100/cp*100)/10000` toFixed(4) [旧 `:815-821`]；`controlPrice/LowerRate/companyLowerRate` 恒只读。
- 选单回填：`BidProjectSelectModal` confirm → `projectCode/controlPrice/bidId/projectName` [旧 `:1037-1043`]；开标人员走 `pageBidOpenManApi`（`isHeadOrg: branch==1?null:1`）[旧 `BusiStaff.vue:152-176`]。
- 接口：`getBidResultApi`/`saveBidResultApi`/`submitBidResultApi`；载荷含 `wfBaseMsg.wfTitle=defWfTitle` 与 `finalOpenDate/backDate` 时间戳 [旧 `:1048-1064`]；LI-018 落实（不引入 xlsx，仅保留 accept 文案口径）。
- ⚠️ 保存按钮显隐：旧 `v-if="isSave"`（未判 `isH`，归档态仍可保存/上传，见第六节-18）；新按 D15 统一 `isFormEdit`（任务卡口径），归档态无按钮；附件管理门槛 `canManageAttach=!isH&&isSave` 保留审批中创建人可维护。

**③ DetectionPurchaseView.vue ↔ 旧 `detectionPurchase.vue`（776 行）** ✅
- 字段 + `osList` 明细（`purchaseName/price/num/account`）+ `totalMoney=Σaccount toFixed(2)` [旧 `:354-361`]。
- 校验：`wfTitle` required（旧恒非空）；提交前置「请添加采购明细」[旧 `:624-627`]；明细行 `DETECTION_ITEM_FIELD_RULES` [旧 `:293-321`]。
- 明细增/改/删：`DetectionPurchaseItemsTable` 弹窗，修改行原位合并不丢额外键 [旧 `:463-524`]。
- 接口：`getDetectionPurchaseApi`/`save`/`submit`；载荷=扁平化（删 `applyDate`）+`wfBaseMsg{wfId,wfTitle,nextStaffId}`+`osList`+`totalMoney` [旧 `:603-620`]。
- ⚠️ 旧 `projectName/reason` 未绑 `:readonly`（审批态可输入，见第六节-19），新按 `isFormEdit` 只读；⚠️ 旧 `ok computed` 渲染时覆写 `wfTitle`（详情态标题被当前登录用户名覆盖，见第六节-20），新实现等价保留（非归档态覆写、归档态留服务端值）。

### 4.2 Subagent B：保证金支/返 + 项目保函（`bail-guarantee-flows.spec.ts`，33 用例）

**① BailPayApplyView.vue ↔ 旧 `BailPayApply.vue`（907 行）** ✅
- 分区：01 基础（wfTitle 只读通栏）｜02 项目与保证金（bidName 选单/openDate 只读/depositType 字典/deposit/bidAmount 只读/transferAmount/endDate）｜03 转出账户（outName/outAccount/outBank 必填）｜04 保证金配比说明（depositDesc，仅 branch==2）｜05 转入账户（inName/inAccount/inBank 非必填）｜06 附件；[旧] `:287-456`、模板 `:36-217`。
- 校验：旧声明顺序；`inName/inAccount/inBank` 的 required 被旧代码注释 [旧 `:389-405`] 保持非必填；`bidName` 提交前人工「请选择项目！」[旧 `:727-730`]；`branch==1` 清空 `depositDesc` 校验 [旧 `:731-734`]。
- 联动：`wfTitle` 自动生成「当前用户名_项目名_保证金支付申请」（旧 `ok` computed 副作用 [旧 `:495-498`]，新实现 watch 写回）；`oldViewMode` 切换 transferAmount 标签 万元/元 [旧 `:116-117`]（详情按 `transferAmountType` 重算 [旧 `:614`]）；`deposit/bidAmount/transferAmount` 万元≥10000 弹一次 [旧 `:459-483`]。
- 接口：`getDepPayApi`/`saveDepPayApi`/`submitDepPayApi`（旧 `store/index.js:16-28`）；载荷=扁平+`wfBaseMsg` 四键+`openDate/endDate` formatTimeStamp 毫秒+`attachs` 顶层+delete `applyMan/applyDate` [旧 `:702-723`]。
- 选单回填：`BidProjectSelectModal` confirm → `bidId/bidName/bidAmount(projectCost)/openDate(formatDateText)` [旧 `:638-644`]。

**② BailBackApplyView.vue ↔ 旧 `BailBackApply.vue`（636 行）** ✅
- 字段：wfTitle｜bidName 选单/projectCode/projectCateName 只读、depositType 字典、backAmount 万元数字、backDate 日期、remark textarea 256；**旧表单无附件区域、无 applyDate 字段** [旧 `:164-247`、模板 `:30-110`]，新实现原样承接（载荷不含 attachs）。
- 校验：`bidName` 人工「请选择项目！」[旧 `:462-465`] + wfTitle/depositType/backAmount(required|is_positive)/backDate required [旧 `:467`]。
- 接口：`getDepBackApi`/`saveDepBackApi`/`submitDepBackApi`（旧 `store/index.js:33-45`）；载荷=扁平+`wfBaseMsg` 四键+backDate 毫秒+delete applyMan [旧 `:439-458`]。
- 选单回填：`bidId/bidName/projectCode/projectCateName` [旧 `:410-416`]（旧 ProjectModal flag=3 在旧组件中已被注释且不参与请求，新选单不传 flag）；`backAmount≥10000` 万元提示一次 [旧 `:262-270`]。

**③ LetterOfGuaranteeApplyView.vue ↔ 旧 `LetterOfGuaranteeApply.vue`（1382 行）** ✅
- 分区：01 基础｜02 项目信息（projectName 选单/projectAddress/bidDate/bidPrice/period 只读、winningBidder）｜03 保函要素（guaranteeAmountYuan 元数字、amountToBidRatioPercent 只读、guaranteeType、issuerEntity/beneficiaryName/beneficiaryAddress、validityType、guaranteeDurationDays|validityEndDate 二选一条件渲染）｜04 保函费用（depositAmountYuan、depositRatioPercent 只读、handlingFeeRate、handlingFeeYuan、additionalFeesYuan、totalCostYuan 只读）｜05 开具要求与备注｜06 附件；[旧] `:676-813`、模板 `:33-604`。
- 校验：仅 `projectName` 必填 [旧 `:1163-1174`]；`additionalFeesYuan` 的 `min_value:0`、`desiredProcessingDays` 的 `integer|min_value:1`、`amountToBidRatioPercent` 的 `numeric|min_value:0` 在旧 `validator.js` 中无对应实现（无效规则），新实现不实现（⚠️ 依据：旧规则引擎实为死规则）。
- 联动：`guaranteeAmountYuan→amountToBidRatioPercent` [旧 `:1005-1010`]；`depositAmountYuan→depositRatioPercent` [旧 `:954-966`]；`handlingFeeYuan/additionalFeesYuan→totalCostYuan` [旧 `:937-941`]；`validityType` 切换清空另一字段 [旧 `:924-935`]；未选项目输入业务字段告警并清空 [旧 `:943-952`]（alert→`ElMessage.warning`）；`guaranteeAmountYuan≥1 亿元` 弹一次提示（单位元）[旧 `:836-845`]。
- 接口：`getProjectGuaranteeInfoApi`/`saveProjectGuaranteeApi`/`submitProjectGuaranteeApi` [旧 `:1030/:1216/:1202`]；载荷=`{projectGuaranteeApplicationExtend(空串→null、validityEndDate/desiredIssuanceDate 判空转毫秒、delete applyMan/applyDate、残留 attachs), attachList, wfBaseMsg 五键含 wfInstId}` [旧 `:1126-1161`]。
- 选单回填：`BuildProjectSelectModal flag=2` → `projectId/projectName/projectAddress(provinceName+cityName)/bidDate/bidPrice/period` [旧 `:1070-1078`]（旧 import 实为 BuildModal，见 [旧] `:643`）。

### 4.3 Subagent C：工程款 + 项目请款 + 月底资金 + 合同担保（`project-funds-flows.spec.ts`，28 用例）

**① ProjectPayApplyView.vue ↔ 旧 `ProjectPayApply.vue`（932 行）** ✅
- 字段：wfTitle/请款人/请款日期（只读，新建=当天）/项目名称+编号（选单回填）/oldPrice/newPrice/nature/currRec/currPay/totalPreRec/totalPrePay/totalCurrRec/totalCurrPay/useDesc/账户四联（accountName/relaPhone/bankAddr/bankAccount）/附件；[旧] `:306-463`。
- 校验：提交先查项目 [旧 `:760-763`]，再按旧 `data.form` 顺序 `validateForm`：oldPrice/newPrice/currRec/currPay/useDesc/accountName/bankAddr/bankAccount 必填+有效数字，`totalPre*/totalCurr*` 仅 `is_positive`，`relaPhone` 无规则（旧注释状态）[旧 `:361-458`]。
- 联动：`wfTitle=申请人_项目名_工程款支付申请` [旧 `:552-555`]；无自动计算（旧同）。
- 接口：`getBidPayApi`/`saveBidPayApi`/`submitBidPayApi`（旧 `store/index.js:89-101`）；载荷=扁平+`wfBaseMsg` 四键、剔除 `applyMan/applyDate` [旧 `:739-756`]。
- 选单联动：`BuildProjectSelectModal flag=2` [旧 `:259`]；回填 `projectId/projectName/projectCode` [旧 `:677-682`]。
- 万元提示 8 字段 [旧 `:476-541`、modal `:228-258`]；⚠️ 旧 5 处 watch 误写 `Number(x).length>=10000`（恒 false，见第六节-8），新实现按 8 个 modal 的明确意图统一为 `Number(x)>=10000`；⚠️ 旧打印按钮注释态 [旧 `:16`]，动作栏不展示打印（handler 仍接线）。

**② ProjectFundsApplyView.vue ↔ 旧 `ProjectFundsApply.vue`（1037 行）** ✅
- 字段：wfTitle/申请人/请款人 fundManName/请款日期/项目名称/中标日期 bidDate（只读）/合同工期 contractPeriod/oldPrice/newPrice/fundName/currPay/totalCurrPay/lastTotalPay/rate/manFee/totalManFee/feePayMethod/账户四联/useDesc/按 attachType 分组的项目附件；[旧] `:340-523`、`:222-242`。
- 校验：提交先查项目，再 `validateForm`（wfTitle 之后 17 字段；`relaPhone` 必填+手机号）。
- 附件分组：attachType 字典 [旧 `:664-667`] + 新增弹窗多选 [旧 `:686-705`] + 分组上传回写 attachType [旧 `:725-741`] + 详情按 attachType 反选 [旧 `:776-789`] → 子组件 `ProjectFundsAttachPanel.vue`。
- 接口：`getProjectFundsInfoApi`/`saveProjectFundsApi`/`submitProjectFundsApi`（旧 `store/index.js:106-118`）；载荷 `{projectFunds:{…}, attachs, wfBaseMsg 五键含 wfInstId}` [旧 `:840-864`]。
- 选单联动：flag=4 [旧 `:284`]；回填 `projectId/projectName/bidDate/contractPeriod` [旧 `:808-814`]；万元提示 6 字段 [旧 `:537-588`]；⚠️ 旧打印按钮注释 [旧 `:16`] 不展示。

**③ FinMonthPlanView.vue ↔ 旧 `FinMonthPlan.vue`（826 行）** ✅
- 字段：wfTitle/申请人/申请月度 applyMonth（yyyy-MM，提交转时间戳）/项目名称/proContractPrice/proRealPrice/meaOutput/receivedMoney/monthPreValue/monthPlanPay/deductMoney/overContractPay/lowContractPay/otherReason/附件；**无 applyDate 字段**（旧同）；[旧] `:246-370`。
- 校验：applyMonth/projectName/proContractPrice/proRealPrice/meaOutput/receivedMoney/monthPreValue/monthPlanPay/deductMoney 必填；三个说明文本域按旧规则误挂 `is_positive`（⚠️ 原样保留，见第六节-10）。
- 接口：`getFinMonthApi`（`/busi/finmonth/getfinmonth` 旧大小写拼写，契约零改动）/`saveFinMonthApi`/`submitFinMonthApi`（旧 `store/index.js:61-71`）；载荷扁平+`wfBaseMsg` 四键、剔除 applyMan、`applyMonth→formatTimeStamp` [旧 `:640-658`]。
- 选单联动：flag=2 [旧 `:205`]；仅回填 `projectId/projectName` [旧 `:578-582`]；万元提示 6 字段 [旧 `:386-439`]；⚠️ 旧打印按钮常显 [旧 `:13`] → `canPrint: true`，归档态仍显示；`branch` 查询参数旧仅读取未使用 [旧 `:512`]，新实现不引入无效状态。

**④ ProjectContractApplyView.vue ↔ 旧 `ProjectContractApply.vue`（1114 行）** ✅
- 字段：wfTitle/申请人/申请日期（只读）/项目名称+地点/开标时间 openDate/投保担保方式 insuranceGuarantee/已缴投标担保金 tenderBondPaid/投标保证金交款方/中标人/中标日期 successfulDate（只读）/中标价 successfulPrice（只读）/合同工期 bidWinningPeriod（只读）/招标文件规定 biddingFile/担保方式 guaranteeWay+担保类型 guaranteeType（字典下拉）/担保金额 guaranteeMoney/担保期限 guaranteePeriod/担保费用明细 guaranteeFee/担保交款方/实交金额 pidAmount/交款日期 paymentDate/转款日期 transferDate/转出账户四联/转入账户三联/附件；[旧] `:399-639`。
- 校验：projectName/projectAddress/guaranteeWay/openDate/insuranceGuarantee/tenderBondPaid/tenderSecurityPayer/successfulBiddert/successfulDate/successfulPrice/bidWinningPeriod/biddingFile/guaranteeType/guaranteeMoney/guaranteePeriod/guaranteeFee/guaranteePayer/pidAmount/转入 3/转出 4（transferDate/paymentDate 旧即无规则）。
- 接口：`getGuarApi`/`saveGuarApi`/`submitGuarApi`（旧 `store/index.js:48-58`）；载荷扁平+`wfBaseMsg` 四键、剔除 applyMan/applyDate、`openDate/successfulDate/paymentDate/transferDate→时间戳` [旧 `:923-946`]。
- 选单联动：flag=2 [旧 `:357`]；回填 8 字段（successfulDate/openDate 格式化、projectAddress 省+市拼接）[旧 `:849-860`]；万元提示 5 字段 [旧 `:655-696`]；⚠️ 旧打印按钮常显 [旧 `:13`] → `canPrint: true`；⚠️ `guaranteeWayName/guaranteeTypeName` 旧声明未赋值（只读态空，见第六节-11），新实现只读态改由字典标签回显、载荷仍原样发送空串（契约不变）。
- **明细增删行/合计计算不适用**：通读 4 个旧文件全文确认均无动态明细表、无自动合计计算（金额/累计额全部手工输入框），按旧行为实现为扁平字段。

### 4.4 Subagent D：外经证开/销 + 开销续户 + 项目进度（`project-cert-progress-flows.spec.ts`，33 用例）

**① ForeignBusiCertView.vue ↔ 旧 `ForeignBusiCert.vue`（664 行）** ✅
- 字段：wfBaseMsg{importance 默认'1',wfTitle,wfId,nextStaffId} + projectName/projectId/wfInstId/applyMan/applyManName/applyDate/bidDate/applyPrice/bidPrice/contractor/contractorPhone/address；[旧] `:183-264`。
- 校验：bidDate/applyPrice(req+is_positive)/bidPrice(req+is_positive)/contractor/contractorPhone/address 带 rules；`projectName` 仅提交前显式拦截（顺序同旧）；[旧] `:459-462`。
- 联动：`defWfTitle=applyManName_projectName_外地经营证明审批申请` [旧 `:338-340`]；选单回填后 `getProjectMsg` 再拉 `project/build/get` 回填 5 项 [旧 `:402-411`]；`onProjectOk` flag=3 [旧 `:417-426`]。
- 保存/提交：保存不校验、保存后回写 wfInstId 并重取 [旧 `:498-520`]；提交=查项目→validateForm→checkManTask→选人/提交 [旧 `:457-497`]；载荷=扁平 12 键 + `wfBaseMsg{wfTitle 恒用 defWfTitle}` + `furtherOper{wfInstId,bidDate→毫秒,projectId,applyPrice,wfCode:'furtherOper'}`，**无附件键** [旧 `:430-455`]。

**② ForeignBusiCancelView.vue ↔ 旧 `ForeignBusiCancel.vue`（664 行）** ✅
- 与开具逐行同构（已全文 diff 核对），实质差异仅三处：页面标题/defWfTitle 后缀「外地经营证明注销审批申请」[旧 `:34`、`:339`]、`furtherOper.wfCode='furtherOperCancel'` [旧 `:448`]、流程图分区 ID 后缀（纯展示）。新实现通过 `useForeignBusiCancelForm → useForeignOperForm({wfCode, wfTitleSuffix})` 参数化，单测锁定 `wfCode=furtherOperCancel`。

**③ AccountBusiView.vue ↔ 旧 `AccountBusi.vue`（963 行）** ✅
- 字段 22 键（nextStaffId/wfInstId/wfId/wfTitle/accoutTypeList[]/openTypeList[]/importance='1'/applyManName/applyMan/applyDate/orgName/accountDatumList[]/reason/projectName/projectId/bidDate/bidPrice/openbankAddress/projectAddress/contractor/contractorPhone/practiceSeal）；[旧] `:307-452`。
- 字典三组（accountDatum/openType/accountType，多选复选框）[旧 `:567-577`、模板 `:85/:172/:185`]。
- 校验：wfTitle/accoutTypeList(必选)/projectName/bidDate/bidPrice/projectAddress/contractor/contractorPhone；`openbankAddress/openTypeList/accountDatumList` 无 rules 但提交时在 `accoutTypeList` 不含 '10' 时补充校验三项（顺序同旧）[旧 `:795-811`]。
- 联动：`wfTitle=用户名_项目名_类型名（'、'拼接，无选中退化'_'）+'申请'`（旧 `ok` computed 副作用 [旧 `:479-500`]，新实现纯 computed + watch 回写，行为等效）；bidPrice≥10000 万元提示 [旧 `:544-551`]。
- 保存/提交：`initformInfo` [旧 `:733-770`]：扁平→accoutTypeList/openTypeList 非空时 join(',')→删 applyManName/applyDate/两个 List→wfBaseMsg 5 键；`param.accoutBusi` + `param.attaches`；详情 `attaches` 读取、多选 split、accountDatumList parseInt [旧 `:615-654`]；保存后回写 wfInstId（不重取）。
- 选单 flag=6 [旧 `:233`]（flag 语义未在旧注释 1-4 中定义，见第六节-6，原样传 6）。

**④ ProjectProgressRegistrationView.vue ↔ 旧 `ProjectProgressRegistration.vue`（759 行）** ✅
- 字段 18 键；模板实际渲染 5 项（wfTitle/登记人/申请登记日期/项目名称/上报计量产值 completeProducation/备注 remark）；填报月度、总成本、业主计量款、业主拨款等输入框旧已注释隐藏；[旧] `:208-322`。
- 校验：旧 rules 生效项仅 completeProduction、remark（measuredAmount/totalCost/allocateFund 的 required 因字段隐藏成死规则，见第六节-2）；projectName rules 被注释（不校验）。
- 联动：`defWfTitle=projectName_applyManName_项目进度登记` [旧 `:403-405`]；选单回填 `projectId/projectName/projectCode`，flag=2 [旧 `:499-504`、`:173`]。
- 保存/提交：`initformInfo` [旧 `:563-589`]：删 applyManName/applyDate、`wfCode='ProjectProgressRegistration'`、wfBaseMsg 6 键含 isHide；`param.stmProjectProgressExtend` + `param.attachList`；详情 attachList 读取 [旧 `:462-488`]。
- ⚠️ 页面标题：旧表单标题「项目计量进度款申报」[旧 `:33`]，按任务卡 §3 路由标题统一为「项目进度登记」。

---

## 五、验证结果（主 Agent 在任务 worktree 实跑，退出码均为 0）

| 命令 | 结果 |
|---|---|
| `pnpm vitest run tests/unit/modules/flow/project-bid` | ✅ Test Files 5 passed (5)，Tests **126 passed (126)**（A 30 + B 33 + C 28 + D 33 + 路由回归 2），exit 0 |
| `pnpm test:unit`（全量） | ✅ Test Files **227 passed (227)**，Tests **4348 passed (4348)**，exit 0 |
| `pnpm typecheck` | ✅ exit 0（`vue-tsc -b` 零错误） |
| `pnpm lint` | ✅ exit 0（0 errors；19 条 warning 全部为基线既有文件——`src/flow/dynamic-form/widgets/FieldWidget.vue`、`src/modules/info/views/InfoDetailView.vue` 及既有测试文件，本卡新增文件 0 warning） |
| `pnpm format:check` | ✅ exit 0（All matched files use Prettier code style!） |
| `pnpm check:colors` | ✅ exit 0（未在 src/ 中发现硬编码色值，共扫描 1178 个文件） |
| `pnpm verify`（typecheck + lint + format:check + check:colors + test:unit + build） | ✅ **exit 0**（构建 `✓ built in 1m 22s`） |

分片各自自检（汇报原文）：A/B/C/D 的 `pnpm vitest run <本分片 spec>`、`pnpm exec eslint <本分片文件>`、`pnpm exec prettier --check <本分片文件>` 全部 exit 0；B 另做定向 `vue-tsc` 零错误。汇总阶段由主 Agent 修复 26 处集成级类型错误（分片未跑全量 vue-tsc 的预期缺口）后复跑全绿。

### 5.1 审查退回修复记录（独立审查会话出具「退回」，主控附返工裁定；以下三项均已修复并回归）

| # | 退回 / 裁定项 | 修复落实 | 回归证据 |
|---|---|---|---|
| 1 | 【阻塞】投标立项（`/flow/bidproject`）保存/提交载荷丢失全部附件（`payload.attachs` 恒为 `[]`） | `buildBidProjectPayload` 新增 `attachs` 入参，于 spread 后显式写入 `params.attachs`（旧 `getUploadData` 扁平化后 `params.attachs = form.attachs.value`，旧 `BidProject.vue:1038-1039`）；`useBidProjectFlowForm.buildPayload` 透传 `attachs.value`（含详情回填与新上传项） | 保存/提交用例断言 `payload.attachs` 长度与逐项内容；新增「编辑态：详情回填的附件随保存载荷透传（attachs 契约回归）」用例 |
| 2 | 【阻塞】中标结果反馈（`/flow/result`）保存/提交载荷同样丢失附件 | `buildBidResultPayload` 新增 `attachs` 入参并写入 `params.attachs`（旧 `BidResult.vue:1053-1055`）；`useBidResultFlowForm.buildPayload` 透传 `attachs.value` | 提交用例断言 6 类附件随载荷透传；保存用例与新增编辑态回填用例均断言 `payload.attachs` 非空且内容正确 |
| 3 | 主控返工裁定（D17.1）：`/flow/foreignBusiCert` 与 `/flow/projectFundsApply` 路由同名，vue-router@4 同名覆盖致后者落入 NotFoundFallback | `routes.ts` 将 `/flow/foreignBusiCert` 路名改为 `ForeignBusiCert`（`/flow/projectFundsApply` 保留 `flowProjectFundsApply`）；文件头注释与 §2 路由表/白名单注记、§6 #27 同步更新 | 新增 `tests/unit/modules/flow/project-bid/routes.spec.ts`：14 条路名唯一 + 双路径 `router.resolve` 均命中各自视图（与 routes.ts 组件引用一致）且不落入兜底路由 |

修复均为载荷构造/路由命名的收敛，运行行为按旧接口契约对齐；未触碰 `src/flow/` 公共层与其他模块（§6.3 FlowFieldGrid 问题按主控裁定留待 T-0053 单独处理）。

**未验证说明（如实列明）**：
1. 未连真实后端运行时联调（D19：`pnpm verify` 不依赖后端，全部接口以 mock/fixture 覆盖）；14 表单的真实保存/提交/流程图/打印需 Owner 本地联调验收。
2. `pnpm build` 产物 `dist/` 已生成但未部署（D4/D20：阶段 3 不按批次部署预览）。
3. 手机 H5 端到流程表单的实机适配未做 Playwright 覆盖（本卡单测以 VTU 桌面渲染为主；框架 H5 适配由 T-0007 已验收能力承接）。

---

## 六、新发现旧代码疑似问题上报（只登记不擅改，供 Owner/主控裁定；`docs/legacy-issues.md` 由主控维护，本卡不直接写入）

### 6.1 影响可提交性的旧缺陷（新实现按旧口径复刻或按任务卡口径收敛，均已注明依据）

| # | 位置（`文件:行`） | 现象 | 新实现处置 |
|---|---|---|---|
| 1 | `project_manage/ProjectPayApply.vue:503,511,519,527,535` | `Number(x).length >= 10000`——Number 无 length 属性，条件恒 false，currPay/totalPreRec/totalPrePay/totalCurrRec/totalCurrPay 5 个万元提示 watch 从不触发（modal 却声明了 8 个） | 按 8 个 modal 明确意图统一为 `Number(x)>=10000`（任务卡 §2.2 要求"万元提示"落实） |
| 2 | `project_manage/ProjectProgressRegistration.vue:295-314` | 模板已注释隐藏的 measuredAmount/totalCost/allocateFund 仍带 `rules:'required'`，新表永远不可提交 | 仅校验实际渲染的 completeProducation/remark；三个隐藏字段仍随载荷透传（契约不变） |
| 3 | `project_manage/ProjectProgressRegistration.vue:483-484` | getDetail 引用已删除的 `form.month.value` 抛 TypeError 被 .catch 吞掉，导致 applyDate 格式化整段不可达 | 新实现仅格式化 applyDate（不复刻崩溃路径） |
| 4 | `bid_manage/BidProject.vue:1091-1100` | URL 未带 branch 时合作方四项隐藏但仍参与必填校验，表单将永远无法提交 | 按旧口径保留（调用方须保证 branch 入参），登记待 Owner 裁定 |
| 5 | `project_manage/BailPayApply.vue:732-734` + `:165-171` | branch 为空时 depositDesc 不渲染却仍 required，表单无法提交（branch=1 跳过、branch=2 展示且必填均正常） | 按旧口径保留，登记待 Owner 裁定 |
| 6 | `project_manage/ProjectContractApply.vue:150,200` | biddingFile、guaranteeFee 两个 textarea 的 `name` 误写为 `'wfTitle'`，formatField 按 name 取值会把输入写进 wfTitle（覆盖自动标题）并套用 wfTitle 校验规则（串字段 bug） | 新实现字段独立绑定，不复刻串字段；登记待 Owner 裁定 |
| 7 | `project_manage/ProjectContractApply.vue:541-547,548-554,569-575` 与 `project_manage/FinMonthPlan.vue:342-369` | biddingFile/guaranteeType/guaranteeFee 与 overContractPay/lowContractPay/otherReason 等**文本域误挂 `is_positive`**，按旧 validator 语义必须填非负数字才能提交，与"填写说明"用途矛盾（otherReason 的 ruleTexts 还写着"能为空"） | 原样保留该规则（行为兼容），登记待 Owner 裁定 |
| 8 | `bid_manage/BidResult.vue:46` | 保存按钮 `v-if="isSave"` 未判 isH，归档态仍可保存/上传 | 新按 D15 统一 isFormEdit（任务卡口径），归档态无按钮 |

### 6.2 死代码 / 反模式 / 展示缺陷（新实现等价收敛或原样保留）

| # | 位置（`文件:行`） | 现象 | 新实现处置 |
|---|---|---|---|
| 9 | `bid_manage/BidProject.vue:909-916` | getInfoList 的 .then 内引用未定义变量 `item`（ReferenceError 被 .catch 吞没），为死代码 | 仅设置 qualBigCate（行为等效） |
| 10 | `bid_manage/BidProject.vue:1064-1067` | 提交时直接 delete 响应式 info 元素的下拉数组，二次提交会丢选项 | 改拷贝后剔除（行为等效） |
| 11 | `bid_manage/BidProject.vue:969-977` | 切换资质大类不清空已选专业/等级，陈旧值随提交上传 | 行为保留，登记待 Owner 裁定 |
| 12 | `bid_manage/BidResult.vue`（ok computed 段）与 `detection/detectionPurchase.vue:342` | computed 渲染时覆写 wfTitle，详情态标题被当前登录用户名覆盖 | 等价保留（非归档态覆写、归档态留服务端值） |
| 13 | `project_manage/ProjectContractApply.vue:461,468` | guaranteeWayName/guaranteeTypeName 声明后从未赋值，只读态展示为空 | 只读态改由字典标签回显，载荷仍原样发送空串（契约不变） |
| 14 | `project_manage/ProjectFundsApply.vue:790`（及注释掉的 :791-793） | bidDate 详情回填后未格式化，只读框直接显示时间戳数字 | 展示侧统一 yyyy-MM-dd，载荷仍发原值/时间戳（契约不变） |
| 15 | `project_manage/ProjectFundsApply.vue:606-608` | defWfTitle computed（含双下划线）从未被模板或载荷使用，属死代码（实际标题由 ok computed 生成） | 不迁移死代码 |
| 16 | `project_manage/ProjectFundsApply.vue:284` 等与 `project_manage/FinMonthPlan.vue:243,512`、`project_manage/ProjectContractApply.vue:395,769` | branch 查询参数仅读取、从不使用 | 新实现不引入无效状态 |
| 17 | `project_manage/ProjectPayApply.vue:552-555` 等 4 处 `ok` computed | 在 getter 中执行 `form.wfTitle.value = …` 副作用（Vue 反模式），依赖渲染时机触发 | 新实现 watch 写回（行为等效） |
| 18 | `detection/detectionPurchase.vue:69,77` | 项目名称/采购原因未绑 `:readonly`，审批态仍可编辑 | 新按 isFormEdit 只读（任务卡口径） |
| 19 | `project_manage/LetterOfGuaranteeApply.vue:1048-1054` | getDetail 格式化 validityStartDate，但 data.form 从未声明该字段、提交载荷也不含它；后端 ProjectGuaranteeApplication.validityStartDate 有列，疑数据丢失 | 新实现不声明该字段（与旧表单/载荷一致），登记待 Owner 裁定是否补字段 |
| 20 | `project_manage/LetterOfGuaranteeApply.vue:1005-1010` | computeRatio 参数名 denominatorInTenThousand 暗示分母按万元口径 /100；depositRatioPercent 分母 guaranteeAmountYuan 是元也 /100，「保函保证金比例(%)」显示值为实际的 1/100 | 原样复刻并在单测固化，登记待 Owner 裁定 |
| 21 | `project_manage/LetterOfGuaranteeApply.vue:908` | `this.branch = this.$route.query.branch` 但 data 未声明、无人使用（Vue 2 下还会触发响应式警告） | 不迁移死代码 |
| 22 | `project_manage/BailBackApply.vue:454-455` | `delete formInfo.applyDate` 对不存在的键操作（旧表单无 applyDate），冗余无害 | 不复刻冗余删除 |
| 23 | `project_manage/AccountBusi.vue:479-500` | computed（ok）内写 form.wfTitle 副作用 | 纯 computed + watch 回写（行为等效） |
| 24 | `project_manage/AccountBusi.vue:632-637` | parseInt 后模型为数字而复选框 value 为字符串，bootstrap-vue 严格比较，详情加载后勾选状态可能不显示 | 提交侧统一转数字规避 |
| 25 | `project_manage/AccountBusi.vue:233` | build-modal flag=6，旧 BuildModal.vue:99-102 注释仅定义 1-4，flag=6 语义未注明 | 原样传 6 |
| 26 | `project_manage/ForeignBusiCancel.vue:99` | 注销表单申报总额标签仍为「本次需要开外经证的申报总额（元）」（疑复制残留） | 原样保留 |
| 27 | `src/router/flow/index.js:405-412` 与 `:413-421` | 两条路由同名 `flowProjectFundsApply`（projectFundsApply 与 foreignBusiCert）；vue-router@4 实测同名记录后者 `removeRoute` 覆盖前者，`/flow/projectFundsApply` 落入 NotFoundFallback | 旧码不擅改；新仓按主控 D17.1 返工裁定将 `/flow/foreignBusiCert` 路名改为 `ForeignBusiCert`（`/flow/projectFundsApply` 保留原名，跳转走 path 不受影响），`tests/unit/modules/flow/project-bid/routes.spec.ts` 双路径 `router.resolve` 回归锁定 |

### 6.3 本卡汇总阶段新发现（主 Agent 实证，涉已合入代码，建议另卡处理）

| # | 位置 | 现象与证据 | 处置 |
|---|---|---|---|
| 28 | `src/flow/components/FlowFieldGrid.vue:91-95`（`updateFieldValue` 整件快照 emit）配合已合入的 `src/modules/flow/holiday/views/HolidayApplyView.vue:141,155`（`v-model="form"`） | 编译产物为 `$setup.form = $event`，只整体重绑定 setup 状态、不写回 composable 闭包内的 reactive 表单：界面输入的值不进表单也不进载荷。实证：临时探针挂载 HolidayApplyView，经流程标题输入框输入后 DOM 回空、`form.wfTitle` 不更新（隔离探针复现同款）；本卡 4 个分片全部改用 `:model-value` + `@update:model-value`（Object.assign 原地合并）或 `@change` 单键回写规避，并各配回归单测 | 属公共层/已验收模块问题，本卡不触碰（任务卡 §4.1/§5）；建议另卡修复（为 FlowFieldGrid 增补 `update:field(key,value)` 粒度事件或修订范本），登记待 Owner 裁定 |

---

## 七、交付物清单

| 类别 | 路径 | 数量 |
|---|---|---|
| 共享接口层 | `src/api/flow/project-bid/`（types/project-select/bid-project/bid-result/detection-purchase/deposit/guarantee/project-funds/fin-month/further-oper/account-busi/project-progress/index） | 13 文件 |
| 模块公共层 | `src/modules/flow/project-bid/{types.ts, routes.ts, utils/projectBidPure.ts, composables/useWanAmountPrompt.ts, components/shared/{BidProjectSelectModal,BuildProjectSelectModal,WanAmountTipDialog}.vue}` | 7 文件 |
| 分片 composable | `src/modules/flow/project-bid/composables/`（14 个表单组合式函数） | 14 文件 |
| 分片 utils | `src/modules/flow/project-bid/utils/{bidDetectionPure,bailGuaranteePure,projectFundsPure,certProgressPure}.ts` | 4 文件 |
| 视图 | `src/modules/flow/project-bid/views/`（14 个流程视图，单文件 126~431 行） | 14 文件 |
| 分片子组件 | `src/modules/flow/project-bid/components/{bid-detection,bail-guarantee,project-funds,cert-progress}/` | 14 文件 |
| 单测 | `tests/unit/modules/flow/project-bid/{bid-detection-flows,bail-guarantee-flows,project-funds-flows,project-cert-progress-flows,routes}.spec.ts` | 5 文件（126 用例） |
| 路由挂载 | `src/app/router.ts`（仅追加 1 行导入 + 1 处展开 + 注释） | 1 文件（修改） |
| 核对表 | `docs/checklists/flow-project-bid.md` | 1 文件 |

合计新增约 15,030 行（含单测）；审查退回修复另净增约 210 行（载荷附件透传、路由重名回归单测与核对表更新），全任务分支累计约 15,240 行。全部通过 D18 机器门禁（单文件 ≤400 有效行、零直调 axios/`@/core/http`、零硬编码色值、Prettier 格式统一、中文注释与文案）。
