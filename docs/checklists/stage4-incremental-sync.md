# 阶段 4 旧前端增量变更追踪清零核对表（stage4-incremental-sync）

> 任务卡：`docs/tasks/T-0060.md`（阶段 4 增量对齐与收口 · 第 ① 卡）
> 任务分支：`feat/T-0060-stage4-incremental-and-wfid-closure`
> 独立 Worktree：`D:\hf-project\oa-worktrees\oa-web-T-0060`（从 `main` `7a47607` 创建）
> 旧前端基准（只读参照）：`76d3468578c79a71bf2c14c58f364049fc76109a`（PR #137 `f0c619f` 冬令时）
> 台账增量审计区间：`87d191f7b87b4bebfe65c0c6693f53be1bad4a95..76d3468578c79a71bf2c14c58f364049fc76109a`
> 执行时间：2026-11-17；隔离验收栈 `http://127.0.0.1:14930`（context-path `/oa`）在线

---

## 一、审计方法与口径（只读脚本，零人工估算）

1. **脚本位置**：仓库外临时目录 `%TEMP%\T0060-stage4-audit\audit.mjs`（遵循本仓"审计脚本不进入 oa-web 仓库"惯例，phase0 同款），Node 实现，仅执行 `git diff --name-only`（只读）与读取 `docs/migration-ledger.md`。
2. **解析口径**：逐行解析台账路由表，提取「路由路径 / 旧文件路径 / 起始 commit / 状态」；起始 commit 取第 8 列，该列为空时回退读取备注列「起始 commit \`...\`」；兼容反引号包裹与通配路由 `*`。
3. **审计命令**（每一条 `87d191f7` 基准路由的唯一旧文件路径各执行一次，按文件去重）：
   `git -C D:/hf-project/oa/frontend diff --name-only 87d191f7b87b4bebfe65c0c6693f53be1bad4a95..76d3468578c79a71bf2c14c58f364049fc76109a -- <旧文件路径>`
4. **`76d34685` 基准行**：迁移时即基于该 commit，按定义增量 0，不重复执行 diff。
5. **旧前端工作区状态**：`D:\hf-project\oa\frontend` 存在 1 个未提交修改 `src/views/flow/form/project_manage/BailPayApply.vue`（只读仓库，本卡不触碰、不清理，仅登记）；提交间 diff 审计不受工作区脏改影响。

## 二、313 条已验收路由增量审计结果

### 2.1 统计（与台账逐行对平）

| 项 | 数值 |
|---|---|
| 台账路由行总数（含暂缓/废弃） | 329 |
| **已验收路由（审计对象）** | **313** |
| ├ 起始 commit `87d191f7`（需执行 diff） | 186 |
| └ 起始 commit `76d34685`（定义 0 增量） | 127 |
| 暂缓（合同管理子系统，D9） | 11 |
| 废弃（无路由孤立文件/开发测试页，D10/D16） | 5 |
| `87d191f7` 基准行的唯一旧文件路径数 | 152 |
| ├ 零改动旧文件 | **151** |
| └ 非空改动旧文件 | **1**：`src/views/flow/form/human_resource/HolidayApply.vue` |
| `87d191f7` 基准行中无旧文件路径者（重定向/占位路由） | 28（无 diff 对象，逐条列于下表） |

**结论：全仓 313 条已验收路由中，唯一落后于 `76d3468` 的维护改动即 `/flow/holiday`（旧 `HolidayApply.vue`，PR #137 冬令时），与任务卡预判完全一致；其余 312 条路由零遗漏清零。**

补充核查（防非视图文件漏网，grep 实证）：
- `src/router/performance/index.js`（标签「当期个人考核结果」→「考核结果」）：已由 `src/modules/performance-v2-eval/routes.ts:45`（`meta.title = '考核结果'`）承接；
- `src/api/performanceV2/personalResultApi.js` / `summaryApi.js`（新增 `form-view` 只读端点与错误文案）：已由 `src/api/performance-v2-eval/personalResult.ts:81`、`src/api/performance-v2-hr/summary.ts:209` 承接；
- 绩效 V2 全部页面与 `OutApply` / `ReturnToWorkEarlyApply` / `WorkTravelApply` / `AttendanceUnusual` / `ResumptionFromLeave` 在阶段 3 迁移时本身已基于 `76d3468`（台账 127 行），其冬令时常数在新前端早已落地（见第三节）。

### 2.2 逐条审计表（313 条已验收路由全量列出，零遗漏）

| # | 路由路径 | 旧文件路径 | 起始 commit | 审计结论 |
|---|---|---|---|---|
| 1 | / | `src/containers/Full.vue` | 87d191f7 | 0 改动 |
| 2 | /dashboard | `src/views/index/Index.vue` | 87d191f7 | 0 改动 |
| 3 | /index | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 4 | /index/mfindex | `src/views/index/Index.vue` | 87d191f7 | 0 改动 |
| 5 | /achieve | — | 76d34685 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 6 | /achieve/index | `src/views/achieve/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 7 | /attendance | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 8 | /attendance/index | `src/views/attendance/Index.vue` | 87d191f7 | 0 改动 |
| 9 | /bid | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 10 | /bid/index | `src/views/bid/Index.vue` | 87d191f7 | 0 改动 |
| 11 | /bid/manage | `src/views/bid/Manage.vue` | 87d191f7 | 0 改动 |
| 12 | /bid/log | `src/views/bid/Log.vue` | 87d191f7 | 0 改动 |
| 13 | /bid/detail | `src/views/bid/Detail.vue` | 87d191f7 | 0 改动 |
| 14 | /bid/edit | `src/views/bid/Edit.vue` | 87d191f7 | 0 改动 |
| 15 | /car | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 16 | /car/caruse | `src/views/car/use_condition/UseCondition.vue` | 87d191f7 | 0 改动 |
| 17 | /car/carusedetail | `src/views/car/use_condition/carUseDetail.vue` | 87d191f7 | 0 改动 |
| 18 | /car/cartype | `src/views/car/car_type/CarType.vue` | 87d191f7 | 0 改动 |
| 19 | /car/bmenter | `src/views/car/basic_message/BasicMessage.vue` | 87d191f7 | 0 改动 |
| 20 | /car/bmdefend | `src/views/car/message_maintenance/MsgMaintenance.vue` | 87d191f7 | 0 改动 |
| 21 | /car/fbregist | `src/views/car/fuelbills_bxdj/FuelbillsRegist.vue` | 87d191f7 | 0 改动 |
| 22 | /car/fbsearch | `src/views/car/fuelbills_bxcx/FuelbillsSearch.vue` | 87d191f7 | 0 改动 |
| 23 | /drp | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 24 | /drp/goodsTypeSettings | `src/views/drp/GoodsTypeSetting.vue` | 87d191f7 | 0 改动 |
| 25 | /drp/goodsEdit | `src/views/drp/GoodsEdit.vue` | 87d191f7 | 0 改动 |
| 26 | /drp/goodMaintain | `src/views/drp/GoodsMaintain.vue` | 87d191f7 | 0 改动 |
| 27 | /drp/goodsSearch | `src/views/drp/GoodsSearch.vue` | 87d191f7 | 0 改动 |
| 28 | /drp/goodsbaseadd | `src/views/drp/NewGoodsbaseAdd.vue` | 87d191f7 | 0 改动 |
| 29 | /drp/storeRecord | `src/views/drp/StoreRecord.vue` | 87d191f7 | 0 改动 |
| 30 | /drp/outStore | `src/views/drp/GoodsOutStore.vue` | 87d191f7 | 0 改动 |
| 31 | /flow | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 32 | /flow/index | `src/views/flow/Index.vue` | 87d191f7 | 0 改动 |
| 33 | /flow/waitdeal | `src/views/flow/Index.vue` | 87d191f7 | 0 改动 |
| 34 | /flow/dealed | `src/views/flow/Index.vue` | 87d191f7 | 0 改动 |
| 35 | /flow/tache | `src/views/flow/manage/tache/Index.vue` | 87d191f7 | 0 改动 |
| 36 | /flow/procmod | `src/views/flow/manage/mod/Index.vue` | 87d191f7 | 0 改动 |
| 37 | /flow/apply | `src/views/flow/manage/apply/Index.vue` | 87d191f7 | 0 改动 |
| 38 | /flow/flowCate | `src/views/flow/form/fm_config/fm_cate/Index.vue` | 87d191f7 | 0 改动 |
| 39 | /flow/flowCateMod | `src/views/flow/form/fm_config/fm_cate_mod/Index.vue` | 87d191f7 | 0 改动 |
| 40 | /flow/flowInfo | `src/views/flow/form/fm_config/fm_info/Index.vue` | 87d191f7 | 0 改动 |
| 41 | /flow/flowInfoMod | `src/views/flow/form/fm_config/fm_info_mod/Index.vue` | 87d191f7 | 0 改动 |
| 42 | /flow/new | `src/views/flow/new/New.vue` | 87d191f7 | 0 改动 |
| 43 | /flow/newmod | `src/views/flow/new/NewMod.vue` | 87d191f7 | 0 改动 |
| 44 | /flow/search | `src/views/flow/Index.vue` | 87d191f7 | 0 改动 |
| 45 | /flow/control | `src/views/flow/Index.vue` | 87d191f7 | 0 改动 |
| 46 | /flow/news | `src/views/flow/form/publish_info/News.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 47 | /flow/incom | `src/views/flow/form/publish_info/Incom.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 48 | /flow/announce | `src/views/flow/form/publish_info/Announce.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 49 | /flow/cahier | `src/views/flow/form/publish_info/Cahier.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 50 | /flow/culture | `src/views/flow/form/publish_info/Culture.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 51 | /flow/notice | `src/views/flow/form/publish_info/Notice.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 52 | /flow/processexplain | `src/views/flow/form/publish_info/ProcessExplain.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 53 | /flow/redheadfile | `src/views/flow/form/publish_info/RedHeadFile.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 54 | /flow/rules | `src/views/flow/form/publish_info/Rules.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 55 | /flow/bidproject | `src/views/flow/form/bid_manage/BidProject.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 56 | /flow/result | `src/views/flow/form/bid_manage/BidResult.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 57 | /flow/unusual | `src/views/flow/form/human_resource/AttendanceUnusual.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 58 | /flow/worktravel | `src/views/flow/form/human_resource/WorkTravelApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 59 | /flow/outapply | `src/views/flow/form/human_resource/OutApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 60 | /flow/overtime | `src/views/flow/form/human_resource/WorkOvertime.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 61 | /flow/holiday | `src/views/flow/form/human_resource/HolidayApply.vue` | 87d191f7 | **有改动：src/views/flow/form/human_resource/HolidayApply.vue（本卡已同步）** |
| 62 | /flow/bailpayapply | `src/views/flow/form/project_manage/BailPayApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 63 | /flow/bailbackapply | `src/views/flow/form/project_manage/BailBackApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 64 | /flow/licencebackapply | `src/views/flow/form/admin_office/LicenceBackApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 65 | /flow/projectpayapply | `src/views/flow/form/project_manage/ProjectPayApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 66 | /flow/projectFundsApply | `src/views/flow/form/project_manage/ProjectFundsApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 67 | /flow/foreignBusiCert | `src/views/flow/form/project_manage/ForeignBusiCert.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 68 | /flow/foreignbusicancel | `src/views/flow/form/project_manage/ForeignBusiCancel.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 69 | /flow/usecarapply | `src/views/flow/form/admin_office/UseCarApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 70 | /flow/officetoolapply | `src/views/flow/form/admin_office/OfficeToolApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 71 | /flow/financialInvitationApply | `src/views/flow/form/admin_office/FinancialInvitationApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 72 | /flow/ProjectContractApply | `src/views/flow/form/project_manage/ProjectContractApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 73 | /flow/finMonthPlan | `src/views/flow/form/project_manage/FinMonthPlan.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 74 | /flow/InterTransferApply | `src/views/flow/form/fin_reimbursement/InterTransferApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 75 | /flow/finexpense | `src/views/flow/form/fin_reimbursement/ExpenseApproval.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 76 | /flow/uselicenceapply | `src/views/flow/form/admin_office/UseLicenceApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 77 | /flow/usecachetapply | `src/views/flow/form/admin_office/UseCachetApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 78 | /flow/contractcachetapply | `src/views/flow/form/admin_office/ContractCachetApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 79 | /flow/projectCachetApply | `src/views/flow/form/admin_office/ProjectCachetApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 80 | /flow/projectsealuse | `src/views/flow/form/admin_office/ProjectSealUse.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 81 | /flow/accountbusi | `src/views/flow/form/project_manage/AccountBusi.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 82 | /flow/detectionPurchase | `src/views/flow/form/detection/detectionPurchase.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 83 | /flow/purchaseApply | `src/views/flow/form/admin_office/PurchaseApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 84 | /flow/projectCachet | `src/views/flow/form/sell_manage/ProjectContractCachetApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 85 | /flow/jobapply | `src/views/flow/form/human_resource/JobApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 86 | /flow/stateOutApply | `src/views/flow/form/admin_office/StateOutApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 87 | /flow/resignApply | `src/views/flow/form/human_resource/ResignApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 88 | /flow/ProjectProgressRegistration | `src/views/flow/form/project_manage/ProjectProgressRegistration.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 89 | /flow/RegularWorkerApply | `src/views/flow/form/human_resource/RegularWorkerApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 90 | /flow/RecruitApply | `src/views/flow/form/human_resource/RecruitApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 91 | /flow/PrivateCarUse | `src/views/flow/form/fin_reimbursement/PrivateCarUse.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 92 | /flow/HotelExpense | `src/views/flow/form/fin_reimbursement/HotelExpense.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 93 | /flow/BoardExpense | `src/views/flow/form/fin_reimbursement/BoardExpense.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 94 | /flow/ConstructorExpense | `src/views/flow/form/fin_reimbursement/ConstructorExpense.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 95 | /flow/ConstructorLicenceExpense | `src/views/flow/form/fin_reimbursement/ConstructorLicenceExpense.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 96 | /flow/CarSpotting | `src/views/flow/form/admin_office/CarSpotting.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 97 | /flow/ProjectCachetSubjectReport | `src/views/flow/form/admin_office/ProjectCachetSubjectReport.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 98 | /flow/ResumptionFromLeave | `src/views/flow/form/human_resource/ResumptionFromLeave.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 99 | /flow/PerformanceOfContract | `src/views/flow/form/fin_reimbursement/PerformanceOfContract.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 100 | /flow/LicenceTransferApply | `src/views/flow/form/admin_office/LicenceTransferApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 101 | /flow/SocialSecurityTransfer | `src/views/flow/form/human_resource/SocialSecurityTransfer.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 102 | /flow/StaffEntryApply | `src/views/flow/form/human_resource/StaffEntryApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 103 | /flow/StaffContractSignApply | `src/views/flow/form/human_resource/StaffContractSignApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 104 | /flow/ReturnToWorkEarlyApply | `src/views/flow/form/human_resource/ReturnToWorkEarlyApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 105 | /flow/ReimburseApply | `src/views/flow/form/fin_reimbursement/ReimburseApply.vue` | 87d191f7 | 0 改动 |
| 106 | /flow/LetterOfGuaranteeApply | `src/views/flow/form/project_manage/LetterOfGuaranteeApply.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 107 | /flow/manage/ruleGroup | `src/views/flow/manage/ruleGroup/Index.vue` | 87d191f7 | 0 改动 |
| 108 | /info | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 109 | /info/index | `src/views/info/Index.vue` | 87d191f7 | 0 改动 |
| 110 | /info/manage | `src/views/info/manage/Index.vue` | 87d191f7 | 0 改动 |
| 111 | /info/detail | `src/views/info/detail/Index.vue` | 87d191f7 | 0 改动 |
| 112 | /info/update | `src/views/info/update/Index.vue` | 87d191f7 | 0 改动 |
| 113 | /info/mod | `src/views/info/mod/Index.vue` | 87d191f7 | 0 改动 |
| 114 | /info/commmanage | `src/views/info/comm/publish/Commmanage.vue` | 87d191f7 | 0 改动 |
| 115 | /info/commpublish | `src/views/info/comm/publish/index.vue` | 87d191f7 | 0 改动 |
| 116 | /info/unreadmsg | `src/views/info/comm/publish/UnReadMsg.vue` | 87d191f7 | 0 改动 |
| 117 | /info/officialDocument | `src/views/info/officialDocument/officialDocument.vue` | 87d191f7 | 0 改动 |
| 118 | /licence | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 119 | /licence/index | `src/views/licence/Index.vue` | 87d191f7 | 0 改动 |
| 120 | /licence/edit | `src/views/licence/Edit.vue` | 87d191f7 | 0 改动 |
| 121 | /licence/search | `src/views/licence/Search.vue` | 87d191f7 | 0 改动 |
| 122 | /licence/maintain | `src/views/licence/Maintain.vue` | 87d191f7 | 0 改动 |
| 123 | /licencemanage | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 124 | /licencemanage/index | `src/views/licenceManage/Index.vue` | 87d191f7 | 0 改动 |
| 125 | /licencemanage/edit | `src/views/licenceManage/Edit.vue` | 87d191f7 | 0 改动 |
| 126 | /licencemanage/search | `src/views/licenceManage/Search.vue` | 87d191f7 | 0 改动 |
| 127 | /licencemanage/maintain | `src/views/licenceManage/Maintain.vue` | 87d191f7 | 0 改动 |
| 128 | /licencemanage/expiresearch | `src/views/licenceManage/ExpireSearch.vue` | 87d191f7 | 0 改动 |
| 129 | /licencemanage/typesetting | `src/views/licenceManage/TypeSetting.vue` | 87d191f7 | 0 改动 |
| 130 | /licencemanage/backwarnset | `src/views/licenceManage/BackWarnSet.vue` | 87d191f7 | 0 改动 |
| 131 | /licencemanage/expense | `src/views/licenceManage/Expense.vue` | 87d191f7 | 0 改动 |
| 132 | /licencemanage/account | `src/views/licenceManage/Account.vue` | 87d191f7 | 0 改动 |
| 133 | /licencemanage/bill | `src/views/licenceManage/Bill.vue` | 87d191f7 | 0 改动 |
| 134 | /personal | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 135 | /personal/index | `src/views/personal/Index.vue` | 87d191f7 | 0 改动 |
| 136 | /personal/curruser | `src/views/system/user/CurrUserView.vue` | 87d191f7 | 0 改动 |
| 137 | /project | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 138 | /project/index | `src/views/project/Index.vue` | 87d191f7 | 0 改动 |
| 139 | /project/maintain | `src/views/project/Index.vue` | 87d191f7 | 0 改动 |
| 140 | /project/edit | `src/views/project/Edit.vue` | 87d191f7 | 0 改动 |
| 141 | /project/detail | `src/views/project/Detail.vue` | 87d191f7 | 0 改动 |
| 142 | /project/deposit | `src/views/project/Deposit.vue` | 87d191f7 | 0 改动 |
| 143 | /project/invoicepay | `src/views/project/InvoicePay.vue` | 87d191f7 | 0 改动 |
| 144 | /project/equipmentRental | `src/views/project/EquipmentRental.vue` | 87d191f7 | 0 改动 |
| 145 | /project/materialPurchase | `src/views/project/MaterialPurchase.vue` | 87d191f7 | 0 改动 |
| 146 | /project/legal | `src/views/project/LegalStanding.vue` | 87d191f7 | 0 改动 |
| 147 | /project/account | `src/views/project/Account.vue` | 87d191f7 | 0 改动 |
| 148 | /project/contractIndex | `src/views/project/ContractIndex.vue` | 87d191f7 | 0 改动 |
| 149 | /project/contract | `src/views/project/Contract.vue` | 87d191f7 | 0 改动 |
| 150 | /project/contractTest | `src/views/project/ContractTest.vue` | 87d191f7 | 0 改动 |
| 151 | /project/ticket | `src/views/project/TicketDetail.vue` | 87d191f7 | 0 改动 |
| 152 | /project/invoice | `src/views/project/InvoiceDetail.vue` | 87d191f7 | 0 改动 |
| 153 | /project/contractRegister | `src/views/project/ContractRegister.vue` | 87d191f7 | 0 改动 |
| 154 | /project/detailIndex | `src/views/project/ProjectDetail.vue` | 87d191f7 | 0 改动 |
| 155 | /project/detailProjectEdit | `src/views/project/projectEdit.vue` | 87d191f7 | 0 改动 |
| 156 | /project/ContractArchive | `src/views/project/ContractArchive.vue` | 87d191f7 | 0 改动 |
| 157 | /stat | — | 76d34685 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 158 | /stat/index | `src/views/stat/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 159 | /stat/projectsealuse | `src/views/stat/projectSealUse/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 160 | /stat/sealuse | `src/views/stat/sealUse/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 161 | /stat/attenallege | `src/views/stat/attenAllege/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 162 | /stat/holiday | `src/views/stat/holiday/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 163 | /stat/overtime | `src/views/stat/workOvertime/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 164 | /stat/out | `src/views/stat/out/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 165 | /stat/bid | `src/views/stat/bid/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 166 | /stat/bidresult | `src/views/stat/bidResult/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 167 | /stat/depositpay | `src/views/stat/depositPay/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 168 | /stat/depositback | `src/views/stat/depositBack/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 169 | /stat/licenceback | `src/views/stat/licenceBack/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 170 | /stat/trip | `src/views/stat/trip/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 171 | /stat/bidpay | `src/views/stat/bidPay/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 172 | /stat/rollback | `src/views/stat/processRollback/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 173 | /stat/timeout | `src/views/stat/processTimeout/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 174 | /stat/administrative | `src/views/stat/administrative/index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 175 | /stat/ConstructorLicenceCost | `src/views/stat/constructorLicenceCost/index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 176 | /stat/PerformanceOfContract | `src/views/stat/PerformanceOfContract/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 177 | /system | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 178 | /system/smdict | `src/views/system/dict/sm/SmDict.vue` | 87d191f7 | 0 改动 |
| 179 | /system/userdict | `src/views/system/dict/user/UserDict.vue` | 87d191f7 | 0 改动 |
| 180 | /system/menu | `src/views/system/menu/MenuTree.vue` | 87d191f7 | 0 改动 |
| 181 | /system/user | `src/views/system/user/Index.vue` | 87d191f7 | 0 改动 |
| 182 | /system/role | `src/views/system/role/Role.vue` | 87d191f7 | 0 改动 |
| 183 | /system/authmanage | `src/views/system/auth_manage/Index.vue` | 87d191f7 | 0 改动 |
| 184 | /system/sms | `src/views/system/sms_setting/Sms.vue` | 87d191f7 | 0 改动 |
| 185 | /system/bidopen | `src/views/system/bid_open_user/BidOpen.vue` | 87d191f7 | 0 改动 |
| 186 | /system/roleauth | `src/views/system/role_auth/Index.vue` | 87d191f7 | 0 改动 |
| 187 | /system/userauth | `src/views/system/user_auth/Index.vue` | 87d191f7 | 0 改动 |
| 188 | /system/usersearchauth | `src/views/system/user_search_auth/Index.vue` | 87d191f7 | 0 改动 |
| 189 | /system/rolemenu | `src/views/system/role_menu/Index.vue` | 87d191f7 | 0 改动 |
| 190 | /system/roleuser | `src/views/system/role_user/Index.vue` | 87d191f7 | 0 改动 |
| 191 | /system/org | `src/views/system/org/Index.vue` | 87d191f7 | 0 改动 |
| 192 | /system/open | `src/views/system/open/EntGrid.vue` | 87d191f7 | 0 改动 |
| 193 | /system/entmenu | `src/views/system/open/EntMenuConfig.vue` | 87d191f7 | 0 改动 |
| 194 | /system/area | `src/views/system/area/Area.vue` | 87d191f7 | 0 改动 |
| 195 | /system/log | `src/views/system/log/Log.vue` | 87d191f7 | 0 改动 |
| 196 | /system/change | `src/views/system/user/ChangePwd.vue` | 87d191f7 | 0 改动 |
| 197 | /system/sysCalendar | `src/views/system/calendar/SysCalendar.vue` | 87d191f7 | 0 改动 |
| 198 | /system/FileOperationRecord | `src/views/system/fileOperationRecord/FileOperationRecord.vue` | 87d191f7 | 0 改动 |
| 199 | /system/FileAccessReqRecord | `src/views/system/fileAccessReqRecord/FileAccessReqRecord.vue` | 87d191f7 | 0 改动 |
| 200 | /system/RoleAuthOrg | `src/views/system/role_auth/AuthOrg.vue` | 87d191f7 | 0 改动 |
| 201 | /workflow | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 202 | /workflow/wfdraw | `src/views/flow/base/draw/Index.vue` | 87d191f7 | 0 改动 |
| 203 | /workflow/wfshow | `src/views/flow/base/show/Index.vue` | 87d191f7 | 0 改动 |
| 204 | /crm | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 205 | /crm/staff | `src/views/crm/staff/Staff.vue` | 87d191f7 | 0 改动 |
| 206 | /crm/staffstate | `src/views/crm/state/StaffState.vue` | 87d191f7 | 0 改动 |
| 207 | /crm/duty | `src/views/crm/duty_manage/Duty.vue` | 87d191f7 | 0 改动 |
| 208 | /crm/post | `src/views/crm/post_manage/Post.vue` | 87d191f7 | 0 改动 |
| 209 | /crm/training | `src/views/crm/training/Training.vue` | 87d191f7 | 0 改动 |
| 210 | /crm/contract | `src/views/crm/contract_manage/Contract.vue` | 87d191f7 | 0 改动 |
| 211 | /crm/staffContract | `src/views/crm/contract_manage/StaffContract.vue` | 87d191f7 | 0 改动 |
| 212 | /crm/vacation | `src/views/crm/staff/Vacation.vue` | 87d191f7 | 0 改动 |
| 213 | /crm/vacationedit | `src/views/crm/staff/VacationEdit.vue` | 87d191f7 | 0 改动 |
| 214 | /crm/attenRecord | `src/views/crm/staff/AttenRecord.vue` | 87d191f7 | 0 改动 |
| 215 | /crm/rosterManage | `src/views/crm/staff/RosterManage.vue` | 87d191f7 | 0 改动 |
| 216 | /crm/expatriateVacationEdit | `src/views/crm/staff/ExpatriateVacationEdit.vue` | 87d191f7 | 0 改动 |
| 217 | /crm/usedVacationEdit | `src/views/crm/staff/usedVacationEdit.vue` | 87d191f7 | 0 改动 |
| 218 | /crm/AttendanceMange | `src/views/crm/attendanceManage/index.vue` | 87d191f7 | 0 改动 |
| 219 | /qualInfo | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 220 | /qualInfo/index | `src/views/qualInfo/Index.vue` | 87d191f7 | 0 改动 |
| 221 | /processEntrust | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 222 | /processEntrust/index | `src/views/processEntrust/Index.vue` | 87d191f7 | 0 改动 |
| 223 | /myProfile | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 224 | /myProfile/list | `src/views/myProfile/Index.vue` | 87d191f7 | 0 改动 |
| 225 | /myProfile/detail | `src/views/myProfile/Detail.vue` | 87d191f7 | 0 改动 |
| 226 | /filedown | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 227 | /filedown/index | `src/views/filedown/Index.vue` | 87d191f7 | 0 改动 |
| 228 | /administrator | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 229 | /administrator/vegeTables | `src/views/adminitstrator/vegetableEdit.vue` | 87d191f7 | 0 改动 |
| 230 | /administrator/myParcel | `src/views/adminitstrator/MyParcel.vue` | 87d191f7 | 0 改动 |
| 231 | /administrator/Receive | `src/views/adminitstrator/Receive.vue` | 87d191f7 | 0 改动 |
| 232 | /administrator/Express | `src/views/adminitstrator/Express.vue` | 87d191f7 | 0 改动 |
| 233 | /administrator/MyReceive | `src/views/adminitstrator/MyReceive.vue` | 87d191f7 | 0 改动 |
| 234 | /administrator/MYExpress | `src/views/adminitstrator/MyExpress.vue` | 87d191f7 | 0 改动 |
| 235 | /vacation | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 236 | /vacation/MyVacation | `src/views/vacation/MyVacation.vue` | 87d191f7 | 0 改动 |
| 237 | /vacation/LeaveRecord | `src/views/vacation/LeaveRecord.vue` | 87d191f7 | 0 改动 |
| 238 | /vacation/MyAttendance | `src/views/vacation/MyAttendance.vue` | 87d191f7 | 0 改动 |
| 239 | /performance | — | 76d34685 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 240 | /performance/MyPerformanceResult | `src/views/performance/myPerformanceManagement/Result.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 241 | /performance/MyPerformanceReport | `src/views/performance/myPerformanceManagement/Report.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 242 | /performance/SubordinatePerformanceScore | `src/views/performance/subordinatePerformanceMangement/Score.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 243 | /performance/SubordinatePerformanceResult | `src/views/performance/subordinatePerformanceMangement/Result.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 244 | /performance/EmployeeSetting | `src/views/performance/setting/EmployeeSetting.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 245 | /performance/DepartmentSetting | `src/views/performance/setting/DepartmentSetting.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 246 | /performance/settings/general | `src/views/performance/setting/GeneralSettings.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 247 | /performance/FormDesigner | `src/views/performance/setting/FormDesigner.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 248 | /performance/FormRender | `src/views/performance/setting/FormRender.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 249 | /performance/EmployeeConfigDetail | `src/views/performance/setting/EmployeeConfigDetail.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 250 | /performance/ResultManagement | `src/views/performance/resultManagement/EmployeeAssessmentResult.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 251 | /performance/progressManagement | `src/views/performance/progressManagement/Index.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 252 | /performance/progressDetail | `src/views/performance/progressManagement/Detail.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 253 | /performance/MonthlyEvaluation | — | 76d34685 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 254 | /performance/QuarterlyEvaluation | — | 76d34685 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 255 | /performance/resultSummary | `src/views/performance/resultManagement/Summary.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 256 | /performance/MutualEvaluation | `src/views/performance/departmentEvaluation/MutualEvaluation.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 257 | /performance/SelfEvaluation | `src/views/performance/departmentEvaluation/SelfEvaluation.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 258 | /performance/DepartmentScoring | `src/views/performance/departmentEvaluation/Scoring.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 259 | /performance/EmployeeAssessmentResult | `src/views/performance/resultManagement/EmployeeAssessmentResult.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 260 | /performance/settings/personal-schemes | `src/views/performance/v2/schemes/PersonalSchemes.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 261 | /performance/settings/department-schemes | `src/views/performance/v2/schemes/DepartmentSchemes.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 262 | /performance/settings/departments | `src/views/performance/v2/departments/Departments.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 263 | /performance/settings/employees | `src/views/performance/v2/employees/EmployeeConfigs.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 264 | /performance/settings/employees/:staffId | `src/views/performance/v2/employees/EmployeeConfigEditor.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 265 | /performance/settings/preflight | `src/views/performance/v2/preflight/Preflight.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 266 | /performance/settings/publication-groups | `src/views/performance/v2/publicationGroups/PublicationGroups.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 267 | /performance/settings/templates | `src/views/performance/v2/templates/Templates.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 268 | /performance/my/report | `src/views/performance/v2/selfForm/SelfForm.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 269 | /performance/evaluator/score | `src/views/performance/v2/evaluatorScore/EvaluatorScore.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 270 | /performance/employee/objections | `src/views/performance/v2/objectionHandle/ObjectionHandle.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 271 | /performance/my/result | `src/views/performance/v2/personalResult/PersonalResult.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 272 | /performance/department/mutual | `src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 273 | /performance/department/final | `src/views/performance/v2/finalRating/FinalRating.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 274 | /performance/department/official | `src/views/performance/v2/officialResult/OfficialResult.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 275 | /performance/department/history | `src/views/performance/v2/departmentHistory/DepartmentHistory.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 276 | /performance/department/mutual-withdraw | `src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 277 | /performance/results | `src/views/performance/v2/resultQuery/ResultQuery.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 278 | /performance/summaries | `src/views/performance/v2/summary/Summary.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 279 | /performance/progress | `src/views/performance/v2/progress/Progress.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 280 | /performance/scores/withdraw | `src/views/performance/v2/scoreWithdraw/ScoreWithdraw.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 281 | /performance/assignment/employee-replace | `src/views/performance/v2/employeeReplace/EmployeeReplace.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 282 | /performance/assignment/department-replace | `src/views/performance/v2/departmentReplace/DepartmentReplace.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 283 | /performance/results/publication | `src/views/performance/v2/publication/Publication.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 284 | /detectionServiceManagement | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 285 | /detectionServiceManagement/index | `src/views/detectionServiceManagement/index.vue` | 87d191f7 | 0 改动 |
| 286 | /detectionServiceManagement/detail | `src/views/detectionServiceManagement/detail.vue` | 87d191f7 | 0 改动 |
| 287 | /management | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 288 | /management/index | `src/views/management/Index.vue` | 87d191f7 | 0 改动 |
| 289 | /managementinfo | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 290 | /managementinfo/index | `src/views/managementinfo/index.vue` | 87d191f7 | 0 改动 |
| 291 | /signatureManagement | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 292 | /signatureManagement/SignRecord | `src/views/signatureManagement/SignRecord.vue` | 87d191f7 | 0 改动 |
| 293 | /signatureManagement/SignSetting | `src/views/signatureManagement/SignSetting.vue` | 87d191f7 | 0 改动 |
| 294 | /signatureManagement/SealSetting | `src/views/signatureManagement/SealSetting.vue` | 87d191f7 | 0 改动 |
| 295 | /signatureManagement/EntitySetting | `src/views/signatureManagement/EntitySetting.vue` | 87d191f7 | 0 改动 |
| 296 | /signatureManagement/SignFlowManage | `src/views/signatureManagement/SignFlowManage.vue` | 87d191f7 | 0 改动 |
| 297 | /material | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 298 | /material/catalog | `src/views/material/MaterialCatalog.vue` | 87d191f7 | 0 改动 |
| 299 | /material/category | `src/views/material/MaterialCategory.vue` | 87d191f7 | 0 改动 |
| 300 | /material/suppliers | `src/views/material/MaterialSuppliers.vue` | 87d191f7 | 0 改动 |
| 301 | /material/decompose | `src/views/material/MaterialDecompose.vue` | 87d191f7 | 0 改动 |
| 302 | /financialManagement | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 303 | /financialManagement/InvoiceVerification | `src/views/financialManagement/InvoiceVerification.vue` | 87d191f7 | 0 改动 |
| 304 | /financialManagement/EnterpriseTaxNumber | `src/views/financialManagement/EnterpriseTaxNumber.vue` | 87d191f7 | 0 改动 |
| 305 | /financialManagement/ExpenseCategories | `src/views/financialManagement/ExpenseCategories.vue` | 87d191f7 | 0 改动 |
| 306 | /financialManagement/ReimbursementPayment | `src/views/financialManagement/ReimbursementPayment.vue` | 87d191f7 | 0 改动 |
| 307 | /financialManagement/BankAccounts | `src/views/financialManagement/BankAccounts.vue` | 87d191f7 | 0 改动 |
| 308 | /auth | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 309 | /auth/login | `src/views/auth/Login.vue` | 87d191f7 | 0 改动 |
| 310 | /auth/noauth | `src/views/auth/PageNonAuth.vue` | 87d191f7 | 0 改动 |
| 311 | * | `src/views/auth/Page404.vue` | 76d34685 | 迁移即基于 76d3468，增量 0（定义） |
| 312 | /notLoginOnlineFilePreview | — | 87d191f7 | 无旧文件（重定向/占位路由），无 diff 对象 |
| 313 | /notLoginOnlineFilePreview/index | `src/views/notLoginOnlineFilePreview/Index.vue` | 87d191f7 | 0 改动 |


---

## 三、`/flow/holiday` 冬令时同步核对（PR #137 `f0c619f`）

### 3.1 旧前端基准（只读，`76d3468`）

- `src/views/flow/form/human_resource/HolidayApply.vue:326-332`：
  `MORNING_START '08:30'`、`MORNING_END '12:00'`、`AFTERNOON_START '13:00'`、`AFTERNOON_END '17:00'`、`WORK_HOURS_PER_DAY 7.5`、`LUNCH_BREAK_HOURS 1`、`MATERNITY_LEAVE_MAX_DAYS 75`（由夏季 `13:30/17:30/1.5` 调整而来）。
- 旧仓单测 `test/unit/specs/flow/attendanceWinterSchedule.spec.js`：常量断言 `:99-107`、同日 6 组 `:109-127`、中间工作日 3.00 `:129-134`、产假/本部/外派 `:145-167`、时刻选项含 13:00/17:00 `:223-241`。

### 3.2 新前端同步（本卡改动）

| 核对项 | 旧前端（只读） | 新前端（同步后） | 结论 |
|---|---|---|---|
| 下午起止常数 | `HolidayApply.vue:328-329`（13:00/17:00） | `src/modules/flow/holiday/composables/useHolidayCalc.ts:20-21` | ✅ |
| 午休时长 | `:331`（1） | `useHolidayCalc.ts:23`（1） | ✅ |
| 全天工时/上午常数 | `:326-327,330`（08:30/12:00/7.5） | `useHolidayCalc.ts:18-19,22`（不变） | ✅ |
| 关键时刻点 | `setWorkTimePoints :763-778`（13:00/17:00） | `useHolidayCalc.ts:72-82`（`setHours(13,0)`/`(17,0)`） | ✅ |
| 半天判定 | `isHalfDayBeginEnd :955-972`（下午 13:00-17:00） | `useHolidayCalc.ts:113-124` | ✅ |
| 跨午休扣除 | `calculateSameDayHours :919-921`（扣 1h） | `useHolidayCalc.ts:156-158` | ✅ |
| 时刻下拉 21 项 | `getClockTime :1055-1064`（08:00–18:00 含 13:00/17:00） | `useHolidayCalc.ts:47-58`（不变，天然含冬令时点） | ✅ |
| 视图/表单层硬编码 | 无（旧视图亦无硬编码下午时间） | `HolidayApplyView.vue` / `useHolidayForm.ts` grep 零命中，无需改动 | ✅ |

### 3.3 单测同步与扩充（与旧仓逐条同值）

- 新建 `tests/unit/modules/flow/holiday/holiday-winter-schedule.spec.ts`（18 条，全绿）：逐条镜像旧仓 `attendanceWinterSchedule.spec.js`——
  常量五项；同日 6 组（`08:30-17:00=1.00`、`08:30-12:00=0.50`、`08:30-13:00=0.50`、`12:00-17:00=0.50`、`13:00-17:00=0.50`、`10:00-15:00=0.53`）；
  中间工作日 3.00；产假 2.00 / 普通 1.50 / 本部（isExpatriate=1）2.00 / 外派 4.00；边界平移（开始 12:30→13:00、结束 08:00→前日 17:00、18:00→17:00）；半天判定；周末/补班日；时刻选项含 13:00/17:00。
- 更新 `tests/unit/modules/flow/holiday-calc.spec.ts` 4 处冬令时相关断言（开始平移 13:00、结束平移 17:00×2、下午半天 13:00-17:00）与 1 处午休口径注释；其余用例经推导在钳制逻辑下仍成立（17:30 结束被 `adjustToValidWorkTime` 钳为 17:00），最小改动保留。
- `tests/unit/modules/flow/holiday-apply-view.spec.ts`、`tests/unit/modules/flow/holiday/flow-field-grid-regression.spec.ts` 的 `17:30` 为存储态夹具值（不参与折算），复跑全绿，未改。
- E2E：`tests/e2e/stage3/layer4-flow-write-closure.spec.ts` 请假结束时间 `'17:30时'` → `'17:00时'`（冬令时下班时间，保住 `1.00 天` 联动断言）。

### 3.4 不影响项（grep 实证）

- `src/modules/flow/hr-attendance/composables/useAttendanceFlowShared.ts:25-30` 的 `WINTER_WORK_TIME_POINTS`（08:30-12:00 / 13:00-17:00）在 T-0047（基于 `76d3468` 迁移）时已落地，计算默认走该常数；`:36-41` 的 `STANDARD_WORK_TIME_POINTS`（13:30/17:30）为备用常数，全模块无计算引用（仅其单测断言存在性），不随本卡改动。
- `src/api/flow/holiday.ts:48` 注释示例仍写 `"17:30"`（纯格式示例，非业务口径）；因该文件不在任务卡允许修改清单（`src/api/` 属公共层），本卡不改，作为候选后续项上报主控/Owner。

---

## 四、流程表单真实 `?wfId=` 落库读回闭环实证表

### 4.1 `flowClosure.ts` 升级口径（T-0060）

- `openNewForm` 先经 **`GET /oa/wf/listCateWf?wfFlag=0`** 解析真实 `wfId`（与真实发起入口 `src/modules/flow/center/views/FlowNewView.vue → listCateWfApi` 完全同源；token 经 `authSession` 磁盘会话缓存读取后以请求头传递，仅内存使用，全程零打印），按「小写 + 去首尾斜杠 + 去 `#`/query」规范化建 `routePath → wfId` 映射（模块级缓存，整套运行只解析一次），命中后以 `buildFlowLaunchPath` 同口径 `?wfId=<真实ID>&tacheCode=wfApply` 打开新建页；未命中（隔离库无定义或账号无发起授权）保持原无参打开并走文档化数据前置受限分支。
- **任务卡偏差如实记录**：卡中 `GET /oa/fm/cate/listFlowCate` 在后端（grep 全部 Controller）与两个前端仓均不存在；卡中 `src/modules/flow/hall/views/FlowNewView.vue` 实际路径为 `src/modules/flow/center/views/FlowNewView.vue`。按"与真实发起入口同源"的意图以真实接口实现。
- `reopenDetail` 增加整页刷新：hash 仅 query 变化时 Vue Router 复用组件实例（`onMounted`/`init()` 不重跑），不刷新则"读回断言"读到的是保存前内存态（真机实证见 5.2）；刷新后强制重挂载重跑 `init()`，读回断言真正验证数据库落库结果。
- `submitAndGetInstId` 改用 `page.route` 拦截提交请求：提交成功后前端 `navigateBack()` 跳离表单页，响应体随跳转失效（真机实测 `/flow/news`：`Network.getResponseBody` 找不到资源）；由测试侧先读响应体再原样 `fulfill` 给页面，页面行为与真实提交完全一致。
- `openNewForm` 增加应用内路由中继：表单页背后恒有应用内历史条目，提交/撤销成功后的 `navigateBack()` 只在应用内同文档跳转，响应体与「取消成功！」提示不随文档卸载丢失（跨文档跳转还会在卸载期读 `localStorage` 抛 `SecurityError` pageerror）。
- `cleanupByCancel` 在撤销接口未返回 `code=0` 时先登记 `[E2E-RESIDUE] wfInstId` 再按真实缺陷失败。

### 4.2 真机实证表（`$env:CI='1'` 独占 5174，2026-11-17，10/10 passed）

| # | 表单（路由） | 解析到 wfId | 保存/提交（真实落库） | `?wfInstId=` 详情读回（刷新后逐字段） | 撤销清理 | 结局 |
|---|---|---|---|---|---|---|
| 1 | /flow/stateOutApply 入退宿申请 | 879671132123136 | `/busi/stay/save` code=0 | stayPerson / phone / remark 读回一致 | code=0，「取消成功！」 | **全闭环** |
| 2 | /flow/financialInvitationApply 请款单申请 | 675825655267328 | `/busi/finPay/save` code=0 | remark / outBank 读回一致 | code=0 | **全闭环** |
| 3 | /flow/news 公司新闻 | 400510403903488 | `/busi/info/submit` code=0（无保存按钮，走提交落库） | infoTitle / remark 读回一致；富文本正文经编辑区读回一致（见 4.3） | code=0 | **全闭环** |
| 4 | /flow/unusual 考勤异常申述 | 400498202161152 | `/busi/atten/save` code=0 | 未打卡原因（placeholder）读回一致 | code=0 | **全闭环** |
| 5 | /flow/bidproject 公司投标项目立项 | 400510403670016 | `/busi/bid/save` code=0 | projectName 读回一致 | code=0 | **全闭环** |
| 6 | /flow/finexpense 费用审批单 | 753243902255104 | `/busi/expapproval/save` code=0 | 备注 / 收款单位读回一致 | code=0 | **全闭环** |
| 7 | /flow/ConstructorLicenceExpense 建造师证照费用审批 | 995253183455232 | `/busi/constructorLicenceCost/save` code=0 | 备注 / 姓名读回一致 | code=0 | **全闭环** |
| 8 | /flow/holiday 休假流程申请 | 400510403289088 | — | — | — | 数据前置受限：隔离库 `holidayType` 字典 0 条，请假类型不可选（既有登记项），如实早退 |
| 9 | /flow/usecarapply 用车申请 | 400510403317760 | — | — | — | 数据前置受限：隔离库「申请用途」字典无值（既有登记项），如实早退 |
| 10 | /flow/projectFundsApply 工程项目请款申请 | 未解析到（隔离库无该表单 `def_wf_info` 定义） | `/busi/projectFunds/save` code=-1（后端 `doAdd` NPE） | — | — | 数据前置受限（既有登记项），如实收尾 |

> 闭环链路：`openNewForm(?wfId=)` → 模拟真实填写（`[E2E-AUTO]` 前缀）→ 保存/提交真实落库取 `wfInstId` → `?wfInstId=` 重开详情页（整页刷新）→ 逐字段硬断言数据库读回值 → 撤销清理并断言成功；全程探针零 pageerror / 零 console.error / 零 HTTP≥400 / 业务 code 全落放行清单。

### 4.3 `/flow/news` 富文本读回口径（实测边界，如实记录）

- `?wfInstId=` 单独打开时 URL 不含 `procInstId`/`tacheCode`，按旧前端六状态量公式（`useFlowState`：`isFormEdit = !isH && isCreator && (!hasProcInstId || tacheCode === 'wfApply')`）创建人视角仍是**编辑态**（徽标"填写中"），页面渲染可编辑富文本区而非只读 `.publish-rich-body`；只读分支需流程列表带完整 query（`procInstId`/`tacheCode`/`taskId`/`isH`/`userId`，见 `flowCenterPure.buildFlowDetailPath`）进入，与旧前端行为一致，非缺陷。
- 因此 E2E 富文本读回断言落在**可编辑区**（`.w-e-text-container [contenteditable="true"]`，详情接口从数据库读回后灌入，且已经整页刷新排除内存态）；只读 `.publish-rich-body` 分支由组件单测覆盖（`tests/unit/modules/flow/publish-info/publish-info-common.spec.ts` ②：`.publish-rich-body` 双类名 + v-html 正文 + 编辑/只读互斥）。

---

## 五、真机暴露并已修复的缺陷（任务卡 §3.2 授权范围）

### 5.1 前端真实缺陷：财务费用类 8 张表单保存后 `wfInstId` 回写缺失（用户可复现）

- **现象**（带 `?wfId=` 后保存成功才首次走到撤销）：撤销请求体缺 `wfInstId`，后端 `ProcessTaskController.cancelProcess:857` 抛「业务流程实例ID不能为空」（隔离栈 `spring.log` 实证，`code=-1`）。
- **根因**：8 张表单的后端 `save`/`submit`（`StmExpApprovalController` / `ConstructorLicenceCostController` 等）均返回 `Result.success(Long wfInstId)`，经 `src/core/http/instance.ts:227-231` 剥壳后是**裸数字**；而各表单 `onSaved` 长期按 `{ wfInstId }` 对象形状读取，回写恒为空——用户"保存后直接点撤销"必现失败（旧前端直接取 `res.data`，无此问题）。
- **修复**（仅 `src/modules/flow/fin-expense/**`）：
  - 新增纯函数 `readSavedWfInstId`（`utils/finExpensePure.ts`），兼容裸数字与对象两种形状、保留原值类型；
  - `useFinExpenseBase.handleSave` 统一回写 `form.wfInstId`（单一事实来源）；
  - 删除 8 个表单（BoardExpense / ConstructorExpense / ConstructorLicenceExpense / PrivateCarUse / HotelExpense / PerformanceOfContract / InterTransfer / ExpenseApproval）中冗余且失效的 `onSaved` 回写块；
  - 同步更新 `useConstructorExpenseForm`/`useConstructorLicenceExpenseForm` 既有单测断言（数字原值口径，与详情回填一致）。
- **单测**：`fin-expense-shared.spec.ts` 新增 `readSavedWfInstId` 三组（裸数字/对象/空值）+ `handleSave` 回写两组（裸数字与对象均回写、回写后撤销分支成立）；fin-expense 全模块 161 条复跑全绿。

### 5.2 测试侧加固（`tests/e2e/helpers/flowClosure.ts`，非业务缺陷）

| 项 | 真机暴露的问题 | 加固 |
|---|---|---|
| `reopenDetail` 未刷新 | hash 仅 query 变化不重挂组件，读回断言名不副实（财务费用类撤销 `wfInstId` 为空即因此态未重新初始化） | 增加整页刷新 + 落定轮询 |
| `submitAndGetInstId` 响应体竞态 | 提交成功即 `navigateBack()`，`res.json()` 报 `Network.getResponseBody` 找不到资源 | 改 `page.route` 拦截，测试侧先读响应体再原样 fulfill |
| 跨文档跳转连锁 | 提交消耗一次 back 后页面退回 `about:blank`，撤销响应体/提示丢失、卸载期读 `localStorage` 抛 `SecurityError` pageerror | `openNewForm` 增加应用内中继页（`/#/flow/new`，等初始路由落定后再改写 hash，避免初始导航覆盖） |
| `cleanupByCancel` 无残留登记 | 撤销失败时无 `wfInstId` 痕迹 | 失败先登记 `[E2E-RESIDUE]` 再按真实缺陷失败 |

---

## 六、未验证说明与遗留上报

### 6.1 未验证/边界

1. `/flow/holiday` 的真机写库闭环仍受隔离库 `holidayType` 字典 0 条限制（既有登记项），冬令时折算由单测全量覆盖，真机只验证到"类型不可选即如实早退"。
2. `/flow/projectFundsApply` 隔离库无 `def_wf_info` 定义（`listCateWf` 亦解析不到 `wfId`），保存按文档化数据前置受限收尾。
3. 本卡定向 E2E 仅覆盖任务卡指定的两个 closure spec；其余 20 个 spec 的全量真机回归属 `T-0061` 收官门禁（本卡改动了 `fin-expense` 子模块保存回写与 closure helper，`T-0061` 全量回归时需重点关注 `layer4-flow-forms-part3/part4` 等涉及财务费用类表单的巡检 spec）。
4. 只读富文本 `.publish-rich-body` 的真机渲染路径（需流程列表完整 query 进入）本卡未在真机覆盖，由组件单测覆盖（4.3）。

### 6.2 残留测试数据登记（`[E2E-AUTO]` 前缀，隔离库 `oa_v2_realdata_uat_master_accept_20261011`）

首轮（缺陷修复前）真机跑通保存/提交但撤销被后端拒绝，产生 5 条残留，供人工按前缀清理：

| 来源轮次 | 表单 | wfInstId | 状态 |
|---|---|---|---|
| 修复前首轮 | /flow/finexpense | 未记录（当时 helper 无残留登记逻辑） | 草稿 |
| 修复前首轮 | /flow/ConstructorLicenceExpense | 未记录（同上） | 草稿 |
| 修复前首轮 | /flow/news | 未记录（同上） | 已提交待生成 |
| 修复中轮次 | /flow/news | 1535415663693824（`[E2E-RESIDUE]` 日志） | 已提交待生成 |
| 修复中轮次 | /flow/news | 1535416078057472（失败信息） | 已提交待生成 |

> 最终轮（10/10 passed）所有实例均已撤销清理，无新增残留。修复后新实例不再产生残留。

### 6.3 候选后续项上报（不越过任务卡允许范围，未擅改）

1. `docs/checklists/flow-holiday.md:54-60` 仍记载夏季作息常数（13:30/17:30、午休 1.5h）——建议主控另行授权更新为冬令时口径（本卡只在 `stage4-incremental-sync.md` 记录增量）。
2. `src/api/flow/holiday.ts:48` 注释示例 `"17:30"` 为纯格式示例——建议随公共层维护任务一并校准。
3. 任务卡两处笔误（`/oa/fm/cate/listFlowCate` 不存在、`flow/hall/views/FlowNewView.vue` 路径实为 `flow/center/views/FlowNewView.vue`）——建议主控修订任务卡文本，避免后续卡片引用错误接口。
4. `tests/unit/modules/flow/holiday-calc.spec.ts` 与 `holiday-apply-view.spec.ts` 位于任务卡字面清单（`tests/unit/modules/flow/holiday/**`）之外，但承载/涉及冬令时计算验证，按卡 §3.1.4「同步更新并扩充单测」意图更新（`holiday-calc.spec.ts` 4 处断言）——特此报备。

### 6.4 旧系统疑似问题（`docs/legacy-issues.md` 候选，只登记不擅改）

无新增（冬令时同步属既有 PR #137 的正常维护改动；财务费用类回写缺陷为新前端自身缺陷，已在本卡修复，不属旧系统问题）。
