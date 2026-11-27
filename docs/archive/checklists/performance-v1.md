# 任务核对表 T-0037：绩效管理 V1 迁移（21 条路由）

> 使用规则（地基组约定）：本文件由六个迁移分组协作维护。各分组**只允许**在自己
> 的 `<!-- SECTION:<分组> -->` 与 `<!-- /SECTION:<分组> -->` 锚点之间增改内容；
> 「二、路由总表」「九、LI 落实注记」「十、疑似问题表」由地基组建立、终检时统一
> 勾选/补写。逐项打勾须以实际运行或代码核对为依据，附旧源码 `文件:行`。

## 一、基本信息

| 项目 | 值 |
| --- | --- |
| 任务卡号 | T-0037（绩效管理 V1 迁移） |
| 分支 | feat/T-0037-performance-v1 |
| worktree | D:\hf-project\oa-worktrees\oa-web-T-0037 |
| 旧前端基准 commit | 76d3468578c79a71bf2c14c58f364049fc76109a（只读：D:\hf-project\oa\frontend） |
| 新仓基线 commit | 36cf51a（feat(T-0035) 公共层先行） |
| 地基组交付 | 接口层 src/api/performance-v1/（10 文件）、路由骨架 routes.ts + 18 占位视图、模块共享 composables（useCountdownGuard / usePerformanceSettings / isPartialAuthority）、本核对表骨架、foundation.spec.ts |

## 二、路由总表

对照旧 `src/router/performance/index.js:85-254`，name 与旧严格一致；V2 路由（index.js:255-474）不在本卡。

- [x] /performance（name `performance`，redirect → /performance/MyPerformanceReport）｜旧 index.js:85-95｜地基组骨架已完成
- [x] /performance/MyPerformanceResult（name `MyPerformanceResult`，我的考核成绩）｜旧 myPerformanceManagement/Result.vue｜新视图 MyPerformanceResultView.vue｜report 组
- [x] /performance/MyPerformanceReport（name `MyPerformanceReport`，绩效考核表填报）｜旧 myPerformanceManagement/Report.vue｜新视图 MyPerformanceReportView.vue｜report 组
- [x] /performance/SubordinatePerformanceScore（name `SubordinatePerformanceScore`，绩效考核打分）｜旧 subordinatePerformanceMangement/Score.vue｜新视图 SubordinatePerformanceScoreView.vue｜subordinate 组
- [x] /performance/SubordinatePerformanceResult（name `SubordinatePerformanceResult`，下属绩效管理）｜旧 subordinatePerformanceMangement/Result.vue｜新视图 SubordinatePerformanceResultView.vue｜subordinate 组
- [x] /performance/EmployeeSetting（name `EmployeeSetting`，员工考核设置）｜旧 setting/EmployeeSetting.vue｜新视图 EmployeeSettingView.vue｜settings 组
- [x] /performance/DepartmentSetting（name `DepartmentSetting`，部门考核设置）｜旧 setting/DepartmentSetting.vue｜新视图 DepartmentSettingView.vue｜settings 组
- [x] /performance/settings/general（name `GeneralSettings`，alias `GeneralSettings` → /performance/GeneralSettings，考核总体设置）｜旧 setting/GeneralSettings.vue（实体走 V2 API）｜新视图 GeneralSettingsView.vue｜settings 组
- [x] /performance/FormDesigner（name `FormDesigner`，考核表设计）｜旧 setting/FormDesigner.vue｜新视图 FormDesignerView.vue｜designer 组
- [x] /performance/FormRender（name `FormRender`，考核表查看）｜旧 setting/FormRender.vue｜新视图 FormRenderView.vue｜designer 组
- [x] /performance/EmployeeConfigDetail（name `EmployeeConfigDetail`，员工考核配置）｜旧 setting/EmployeeConfigDetail.vue｜新视图 EmployeeConfigDetailView.vue｜settings 组
- [x] /performance/ResultManagement（name `ResultManagement`，员工考核结果）｜旧 index.js:175-182 复用 resultManagement/EmployeeAssessmentResult.vue｜新视图 ResultManagementView.vue｜result-progress 组
- [x] /performance/progressManagement（name `progressManagement`，报送进度管理）｜旧 progressManagement/Index.vue｜新视图 ProgressManagementView.vue｜result-progress 组
- [x] /performance/progressDetail（name `progressDetail`，进度详情）｜旧 progressManagement/Detail.vue｜新视图 ProgressDetailView.vue｜result-progress 组
- [x] /performance/MonthlyEvaluation（name `MonthlyEvaluation`，redirect → /performance/EmployeeAssessmentResult）｜旧 index.js:199-206｜地基组已按旧接线（视图替换后自动生效）｜result-progress 组终检确认
- [x] /performance/QuarterlyEvaluation（name `QuarterlyEvaluation`，redirect → /performance/EmployeeAssessmentResult）｜旧 index.js:207-214｜地基组已按旧接线｜result-progress 组终检确认
- [x] /performance/resultSummary（name `resultSummary`，绩效考核成绩汇总）｜旧 resultManagement/Summary.vue｜新视图 ResultSummaryView.vue｜result-progress 组
- [x] /performance/MutualEvaluation（name `MutualEvaluation`，部门互评）｜旧 departmentEvaluation/MutualEvaluation.vue｜新视图 MutualEvaluationView.vue｜department-eval 组
- [x] /performance/SelfEvaluation（name `SelfEvaluation`，部门自评）｜旧 departmentEvaluation/SelfEvaluation.vue｜新视图 SelfEvaluationView.vue｜department-eval 组
- [x] /performance/DepartmentScoring（name `DepartmentScoring`，部门考核打分）｜旧 departmentEvaluation/Scoring.vue｜新视图 DepartmentScoringView.vue｜department-eval 组
- [x] /performance/EmployeeAssessmentResult（name `EmployeeAssessmentResult`，员工考核结果）｜旧 resultManagement/EmployeeAssessmentResult.vue｜新视图 EmployeeAssessmentResultView.vue｜result-progress 组

## 三、settings 组（EmployeeSetting / DepartmentSetting / GeneralSettings / EmployeeConfigDetail）

<!-- SECTION:settings -->

> 旧源码基准：frontend/src/views/performance/setting/（EmployeeSetting.vue 499 行、
> DepartmentSetting.vue 417 行、GeneralSettings.vue 594 行 + generalSettingsModel.js 351 行、
> EmployeeConfigDetail.vue 518 行），基准 commit 76d3468。以下行号均指旧源码。

### settings-1 EmployeeSettingView.vue（/performance/EmployeeSetting，name EmployeeSetting，旧 router index.js:126-133）

- [x] 路由与跳转契约：无入参 query；行「配置」先写 sessionStorage `performance_employee_config_row_<staffId>` 整行数据，再跳 `/performance/EmployeeConfigDetail?staffId=<staffId>&curPage=<formPage.pageNum>`（旧 :466-473）
- [x] 筛选默认值 paramData（旧 :192-203）：pageNo=1、pageSize=10、userName=''、orgId=''、configured=''、disableAssessment=''、performanceCycle=''、contentType=''、evaluationType=''、jobLevel=''
- [x] 筛选项与取值：是否配置考核表（''/`1`已配置/`0`未配置，旧 :8-18）、是否启用考核（''/`1`已启用/`0`未启用，:21-33）、考核周期（''/`0`按月度考核/`1`按季度考核，:35-47）、所属部门（listOrg 全量下拉，:50-55）、用户名称（输入框，:57-67）、内容结构（''/指标评分表/工作计划表，:70-77）、评价方式（''/分数制/等级制，:79-85）、员工职级（''/`0`基层员工/`1`管理层员工，:87-93）
- [x] 查询触发：每筛选项 change 即重查（org/configured/disableAssessment/performanceCycle/contentType/evaluationType/jobLevel 七个 change→loadData，旧 :437-464）；搜索按钮仅按当前条件重查不重置页码（:62/:387）；重置按钮恢复 paramData 默认后重查（:416-419）
- [x] 部分权限（isPartialAuthority，roleName=='绩效考核表配置角色'，旧 :359-368）：orgId 强制取本人 userInfo.orgId（:333-335）；全部筛选项、搜索/重置、行「配置」按钮禁用（:10/:25/:39/:51/:60-63/:149）
- [x] 启用状态条幅：基层（月度考核）员工考核 / 管理层（季度考核）员工考核，enableEmployeePerformance / enableManagerPerformance 为真→绿「已启用」否则红「已禁用」（旧 :96-110；初值 true 与旧 data 默认一致，色值走令牌 --green/--red）
- [x] 启用守卫：两周期均未启用→整页替换为「请先到考核总体设置中启用员工绩效考核」+3 秒倒计时自动返回（旧 :178-181/:338-341/:371-385，新页用 useCountdownGuard；卸载与路由离开停表 :308-314）
- [x] 表格列（旧 fields :252-265）：orgName 机构 / stationName 岗位 / staffName 用户名称 / jobLevel 员工职级 / performanceCycle 考核周期 / contentType 内容结构 / evaluationType 评价方式 / carryForwardEnabled 上期计划续入 / formId 考核表 / evaluatorStaff 考核人 / operation 操作（gradeScaleCode 列旧已注释不展示，:261）
- [x] 单元格渲染：jobLevel==1→「管理层员工」、==0→「基层员工」、其他→「未定义」（旧 :119-123）；performanceCycle==1→「季度考核」否则「月度考核」（:125-128）；contentType/evaluationType/carryForwardEnabled 经 performance-shared 的 CONTENT_TYPE_TEXT/EVALUATION_TYPE_TEXT/CARRY_FORWARD_TEXT 映射兜底「-」（:130-140/:475-485）
- [x] 考核表状态列：disableAssessment==1→黄「已停用」（令牌 --perf-warning-hint）；formId==null/''→红「未配置」（--red）；否则「已配置」（旧 :142-146）
- [x] 分页与跳页：分页器（上页/下页/页码）+ 页码跳转输入 isGoOk（1≤跳转页≤pages 才可用，旧 :153-170/:320-322/:421-429）+「N条/页 | 共 X 条」（:167）；新页经 OaTable 分页器（含 jumper 跳页，pageSize 固定 [10] 等价旧固定 10 条/页）
- [x] bakPage 页码恢复：详情页返回时读 sessionStorage `performance_employee_setting_filter`.curPage 作为本次查询页码，用后即清（旧 :342-347/:387-392/:403/:411）
- [x] 部分权限分支可观察行为：pageListByOrgId 返回数组直展不分页，pageSize=total=数组长度自然单页（旧 :397-404，行为等价保留，已在地基组登记疑似问题）
- [x] 接口：GET /performance/setting/getSettingsExtend（旧 :353-357）；POST /performance/formBuilder/pageList（管理员，:406-413）；POST /performance/formBuilder/pageListByOrgId（部分权限，:398）；GET /sm/org/listOrg（:431-435）；api 层 src/api/performance-v1/{settings,org,form-builder}.ts 地基组已就位
- [x] 空数据文案「没有数据」（loading 中旧显示「正在加载」，旧 :117/:236-239）

### settings-2 DepartmentSettingView.vue（/performance/DepartmentSetting，name DepartmentSetting，旧 router index.js:134-141）

- [x] 状态条幅：部门工作自评 enableDepartmentSelfEvaluation / 部门工作互评 enableDepartmentMutualEvaluation 为真→绿「已启用」否则红「已禁用」（旧 :5-19）
- [x] 启用守卫：enableDepartmentPerformance 为假→「请先到考核总体设置中启用部门绩效考核」+3 秒倒计时返回（旧 :110-113/:224-231）
- [x] 表格列（旧 fields :177-184）：evaluatedOrgName 被考核部门 / headName 部门负责人 / employeeNumber 部门人数 / evaluatingCount 评审部门数量 / evaluatingOrgList 评审部门列表 / operation 操作
- [x] 评审部门数量列：行 disableMutualEvaluation==1 或全局互评未启用→「已禁用」，否则显示 evaluatingCount（旧 :25-28）
- [x] 评审部门列表列：行 disableEvaluation==1（旧用列名与互评开关不同，原样保留）或全局互评未启用→「已禁用」；为数组→逐个 orgName+红 x 删除按钮；非数组→「/」（旧 :31-46）
- [x] 删除评审部门（removeEvaluatingOrgFromList，旧 :361-372）：本地 splice+evaluatingCount-- 后 POST removeRelation {relationId}；无确认、无整表回查、无失败回滚——「点击即删」交互缺陷按旧可观察行为保留（已登记疑似问题）
- [x] 操作列按钮显隐（旧 :49-69）：自评组/互评组仅 disablePerformance!==1 时渲染，分别受 enableDepartmentSelfEvaluation / enableDepartmentMutualEvaluation 禁用；考核打分组恒渲染无全局禁用；「添加评审部门」仅 disablePerformance!==1 渲染，行 disableMutualEvaluation==1 或全局互评未启用时禁用
- [x] 三组启停确认文案（旧 :280-347）：考核打分「启用后则该部门需要参与考核,…」「禁用后则该部门无需参与考核,…」；自评「启用后则该部门需要提交部门工作自评,…」「禁用后则该部门无需提交部门工作自评,…」；互评「启用后则该部门需要参与部门,…」（文案残缺按旧保留，已登记疑似问题）「禁用后则该部门无需参与部门互评,…」；标题「提示」、type warning
- [x] 三组启停接口（旧 :295-305/:322-332/:349-359）：POST /performance/setting/setDeptPerformanceStateByOrg、setDeptSelfEvaluationStateByOrg、setDeptMutualEvaluationStateByOrg，请求体 {orgId, state}（state 0 启用 / 1 停用）；成功 toast「恭喜 {orgName} 考核/部门工作自评/部门互评 {启用|停用} 成功」后重查列表
- [x] 添加评审部门弹窗（旧 :94-104/:374-403）：按钮打开弹窗时 POST getOptionalList {evaluatedOrgId} 拉候选；多选 checkbox（值=evaluatedOrgId，文案=evaluatedOrgName）；确定 POST setMutualEvaluationRelation {evaluatedOrgId, evaluatingOrgIdList} 全量保存；成功清空已选、toast「评审部门保存成功」、重查列表；取消仅关弹窗不清已选（旧 onAddCancel 未定义，行为等价保留）
- [x] 分页与跳页：同 settings-1 口径（旧 :75-92/:217-219/:269-278）
- [x] 接口：GET /performance/setting/getSettingsExtend（旧 :234-239）；POST /performance/department/relation/pageList {pageNo,pageSize}（:258-267）；api 层 department.ts / settings.ts 地基组已就位

### settings-3 GeneralSettingsView.vue（/performance/settings/general，name GeneralSettings，alias GeneralSettings→/performance/GeneralSettings；旧 router index.js:142-150；实体数据层已走 V2 API）

- [x] 周期发现与入口：entryClass=CONFIG（performance-shared periodDiscoveryEntryClass.ts:26-36 `settings/general`）；周期发现经 performance-shared `usePeriodDiscovery`（替代旧 periodDiscoveryMixin），discover 注入 api 的 discoverPeriods（GET /performance/appraisal/v2/periods/discover），onPeriodChanged→loadSettings（旧 :292-303；mixin :195-213）
- [x] 周期选择器：el-select 绑定 `periodType|periodKey` 拼串，option label=formatPeriodLabel（MONTHLY→月度/QUARTERLY→季度/其他原样 + ' ' + periodKey，旧 :4-19/:521-528）；发现中/发现失败（重试=initPeriodAndSettings）/空态/未选周期四态模板（旧 :39-60）
- [x] 版本提示与来源提示：version===0→「该周期尚未保存过配置，保存后将创建该周期的配置」（旧 :24-25）；effectiveFromPeriod 与目标周期不一致→「已读取到 X 的既有配置作为默认值；本次保存将应用到所选目标周期」（:26-29/:282-288，samePeriodIdentity 判定，model :181-184）
- [x] 卡片一 考核范围与显示（旧 :76-131）：employeeEnabled / departmentEnabled el-switch（绿/红经令牌变量映射旧 #13ce66/#ff4949）；displayScale el-select 2「2 位小数」/4「4 位小数」可清空；inSiteRequired 永久禁用+「站内通知不可关闭」；resultPublicationChannel 单选 OFF 关闭 / WECHAT_TEMPLATE 微信公众号模板消息 / WECOM_APP 企业微信自建应用消息
- [x] 卡片二 考核截止日期（旧 :133-171）：selfReportN「员工工作内容及进度汇报截止」/ evaluatorDeadlineN「报送截止」 / mutualDeadlineN「部门互评截止」 / finalDeadlineN「部门最终评定截止」，四个 el-input-number min=1 无步进按钮，文案「办理月第 N 个工作日」
- [x] 卡片三 结果确认与部门考核人（旧 :173-207）：confirmWorkdays「发布后确认天数」预留留空（说明文案 :183 原样）；finalEvaluatorQuery el-autocomplete value-key=staffName，候选=GET /staff/base/page {staffName, pageSize:20}（映射 staffId/staffName 后回调，空关键词回调 []，失败回调 []，旧 :488-511）；选中回填 finalEvaluatorStaffId/finalEvaluatorName；已配置姓名未解析占位「已配置的部门考核人姓名未解析，请重新搜索选择」（:270-274/:337-338）
- [x] 读取流程与守卫：无有效周期不请求（旧 :307-311）；settingsReadSeq 单调序号丢弃迟到响应（旧 :238/:312-348）；GET 应答 data.period 与请求目标不一致→错误态「服务器返回的配置周期与请求目标不一致，请重试」（:322-324）；加载失败→错误态+重试=loadSettings（:64-73）
- [x] 脏检查与切换（旧 :429-464）：baseline 为加载成功时的浅拷贝快照；hasUnsavedChanges=JSON.stringify(form)≠baseline；保存中切换→toast「正在保存，请等待保存完成后再切换周期」；有修改切换→confirm「当前修改尚未保存，切换周期将丢弃这些修改。确定要切换吗？」确认后 applyPeriodFromDiscovery，取消留在当前周期
- [x] 保存校验 validateSettingsForm（model :301-335）：四截止须正整数（缺失逐项报「XX截止必须为正整数」）；confirmWorkdays 非空须正整数；displayScale 必须 2 或 4；finalEvaluatorStaffId 必填；四值顺序 填报≤报送≤互评≤部门最终评定；不通过 toast 第一条 error
- [x] 保存组装 buildUpdatePayload（model :261-285）：PUT /performance/appraisal/v2/settings，body={effectiveFromPeriod:用户所选目标周期（严禁回填 GET 的 effectiveFromPeriod 源周期）, settings:{employeeEnabled, departmentEnabled, 四个 ruleOf {kind:'NTH_WORKING_DAY',n,of:'HANDLING_WINDOW'}, confirmWorkdays（''→null 原样透传）, displayScale, finalEvaluatorStaffId, inSiteRequired 恒 true, externalChannels=applyResultPublicationChannel 保留无关项}, expectedVersion:GET 版本（首存 0）}；Idempotency-Key 头由 api 层自动生成（v2-settings.ts）
- [x] 缩短确认 confirmShortenedDeadlines（旧 :469-486；model :199-213）：相对 baseline 缩短任一截止→confirm「本次保存将缩短以下截止日期，请确认：{label}：{from} → {to}；…」；取消则不发请求表单原样保留
- [x] 保存成功与失败（旧 :380-392/:400-420）：成功 toast「恭喜 绩效考核设置保存成功!」并重读同目标周期；失败 toast saveErrorText 映射文案（SAVE_ERROR_TEXTS reasonCode 表，model :45-56）保留用户输入；PERF_STALE_VERSION / PERF_CONCURRENT_UPDATE 追加 confirm「要现在重新读取最新配置吗？未保存的修改将被丢弃。」确认重读、取消保留修改
- [x] 解析 parseSettingsResource（model :140-175）：version（data.version 或 settings.version，非数值→0）、period 回显、effectiveFromPeriod（缺省 null 双字段）、externalChannels 拷贝、periodFrozen、form 逐字段（布尔 ===true、ruleN 仅认 NTH_WORKING_DAY+HANDLING_WINDOW、confirmWorkdays/displayScale/finalEvaluatorStaffId null 保留、inSiteRequired !==false、channel 经 resultPublicationChannel 解析，model :65-103）
- [x] 保存按钮禁用：loading || saving || !!error || 无有效周期（旧 :31-36）；无周期点保存→toast「请先选择要配置的考核周期」（:358-361）

### settings-4 EmployeeConfigDetailView.vue（/performance/EmployeeConfigDetail，query staffId+curPage，旧 router index.js:167-174）

- [x] query 契约：staffId（必带）+ curPage；返回按钮写 sessionStorage `performance_employee_setting_filter` {curPage} 后跳 /performance/EmployeeSetting（旧 :410-414）
- [x] 行缓存：读 sessionStorage `performance_employee_config_row_<staffId>`（列表页写入）合入 staffInfo；getStaffAssessmentRule 失败回退缓存行数据（旧 :295-301/:323-342）
- [x] 员工摘要栏（旧 :16-26）：staffName / orgName / stationName / jobLevel（==1「管理层」否则「基层」）+ 状态 el-tag（statusText/statusTagType）
- [x] 状态判定（旧 :239-251）：disableAssessment==1→「已停用」info；isCycleDisabled→「周期未启用」info；formId 空→「未配置考核表」warning；否则「已启用」success
- [x] isCycleDisabled（旧 :233-237）：performanceCycle==0 且未启用 enableEmployeePerformance，或 ==1 且未启用 enableManagerPerformance
- [x] 左列 启用/停用考核（旧 :34-49/:427-449）：POST toggleStaffAssessment {staffId, status '0'启用/'1'停用}；启用按钮 disabled=disableAssessment!=1，停用按钮 disabled=disableAssessment==1，两者均受 isCycleDisabled || isPartialAuthority 禁用；确认文案「确认启用该员工的绩效考核？…」「选择停用，则该员工无需参与绩效考核，您选择停用绩效考核的是：{staffName}。您确认停用吗？」；成功 toast 后仅本地更新 disableAssessment 不重拉
- [x] 左列 周期切换（旧 :40-48/:451-463）：月度/季度按钮组，同值点击直接返回；GET setStaffPerformancePeriod {staffId, period}；confirm「确认将该员工的考核周期切换为月度考核/季度考核？」；成功 toast 后本地更新 performanceCycle；disabled=isCycleDisabled || isPartialAuthority
- [x] 左列 考核规则（旧 :52-88）：formId 空显示「未配置考核表，请先配置考核表后再设置规则」；有 formId 时 contentType（指标评分表/工作计划表）/ evaluationType（分数制/等级制）/ carryForwardEnabled（不续入/上期计划续入）下拉 + 等级方案只读展示 resolveGradeScaleName(gradeScaleCode || 'DEFAULT_GRADE')（后端 gradeScale/options 未就绪保持只读，旧 :186/:344-345）+ 提示文案 :77 原样
- [x] contentType 联动（旧 :265-267/:347-359/:372-378）：contentType==SCORE_TABLE 时强制 evaluationType=SCORE、carryForwardEnabled=DISABLED（onContentTypeChange 与 normalizeState 双路）且两下拉禁用（isScoreTableRule）
- [x] 保存规则（旧 :380-408）：先 performance-shared validateAssessmentRule（formId/contentType/evaluationType/carryForwardEnabled），不通过 toast 提示；通过后 POST setEmployeeAssessmentRule {staffId, contentType, evaluationType, carryForwardEnabled}（ruleForm 不含 gradeScaleCode）；按钮 disabled=!hasRuleChanges || ruleSaving || isPartialAuthority；成功 toast「考核规则配置成功」并刷新快照；失败提示走统一拦截器、表单输入不丢弃
- [x] 右列 考核表编辑（旧 :94-113/:465-483）：formId 空显示 warning 警告条；否则状态「已配置」success tag +「查看」→ /performance/FormRender?formId&staffId&entId +「编辑」→ /performance/FormDesigner?staffId&createMan=本人 staffId&orgId&entId&curPage（编辑 disabled=disableAssessment==1 || isCycleDisabled）
- [x] 右列 考核人（旧 :115-138/:485-509）：当前考核人显示 staffInfo.evaluatorStaff 否则「未配置」；「修改考核人」弹窗选人（OaStaffPickerDialog 单选，查询+单选回传 staffId+姓名）；确定校验空选 toast「请选择考核人」→confirm「您正在将 {staffName} 的考核人配置为：{选中人姓名}，您确认提交吗？」→POST /performance/appraisalRelation/setEvaluatorStaff {assessedStaffId, evaluatorStaffId}；成功 toast「考核人配置成功」后仅更新本地 evaluatorStaff 字符串不重拉（旧行为保留）；按钮 disabled=disableAssessment==1 || isCycleDisabled || isPartialAuthority
- [x] 刷新按钮（旧 :10-12/:416-425）：并发 getPerformanceSettings + loadAssessmentRule 后 normalizeState，loading 控制按钮禁用
- [x] 接口：GET /performance/setting/getSettingsExtend（旧 :313-321，失败保持启用假设）；GET /performance/setting/getStaffAssessmentRule {staffId}（:325）；POST /performance/setting/setEmployeeAssessmentRule（:393）；POST /performance/setting/toggleStaffAssessment（:429/:441）；GET /performance/setting/setStaffPerformancePeriod {staffId, period}（:455）；POST /performance/appraisalRelation/setEvaluatorStaff（:501）；api 层 settings.ts 地基组已就位

### settings-5 单测与自检

- [x] tests/unit/modules/performance-v1/setting/generalSettingsModel.spec.ts：parseSettingsResource / buildUpdatePayload（保存 payload 结构）/ validateSettingsForm / shortenedDeadlineFields / saveErrorText / channel 解析与回写
- [x] tests/unit/modules/performance-v1/setting/employeeConfigPure.spec.ts：contentType 联动 normalizeState / isScoreTableRule / hasRuleChanges / isCycleDisabled / statusText+statusTagType
- [x] tests/unit/modules/performance-v1/setting/settingListPure.spec.ts：筛选默认值 / jobLevel 与考核表状态列文案 / 三组启停确认文案 / 评审部门列表三态与 toast 文案 / 行缓存与页码回写存储键契约
- [x] tests/unit/modules/performance-v1/setting/settingViews.spec.ts：视图挂载 mock api——员工设置筛选 change 重查与「配置」跳转写缓存、部门设置启停确认调接口与添加评审部门保存 payload、配置详情状态 tag 与保存规则 payload、总体设置读取与保存 PUT payload（全部 mock/fixture，不依赖后端 D19）
- [x] 自检命令（实际执行）：pnpm exec vitest run tests/unit/modules/performance-v1/setting → 4 文件 85 条全部通过；pnpm exec eslint --fix 本组文件 → 0 error（tests 桩组件余 3 条 warning：vue/one-component-per-file ×2、vue/require-default-prop ×1，非门禁项）；pnpm exec prettier --write 后 --check 本组文件全部通过；pnpm run check:colors 通过（743 文件无硬编码色值）；另跑全仓 vue-tsc --noEmit 核对本组文件 0 错误（其余报错均位于兄弟组并发编写中的文件，不属于本组范围）

### settings-6 与旧页差异说明

- b-table/b-pagination/bootstrap-vue 组件替换为 el-table（OaTable 封装）与 Element Plus 控件；旧自定义页码跳转输入由 OaTable 分页器内置 jumper 等价承接（isGoOk 范围校验由 jumper 自带钳制），pageSize 固定 [10] 等价旧固定 10 条/页。
- 旧绿/红/黄内联色值（style="color:green/red"、c-yellow、#13ce66/#ff4949）改用设计令牌 --green/--red/--perf-warning-hint 与 el-switch 的 var() 变量映射，语义不变。
- 旧 vuex loading/showLoading 全局遮罩改为本页局部 loading 传递 OaTable；错误提示统一由 http 拦截器弹出（与旧全局拦截一致）。
- 倒计时守卫文案由旧两行「提示语」+「N秒后自动返回...」合并为 useCountdownGuard 的单行「提示语，N 秒后自动返回」（地基组 composable 既定格式）。
- 选人弹窗由旧 crm/staff/StaffSelector 换为 src/components OaStaffPickerDialog（单选，查询+单选回传 staffId+姓名等价）；「未选人点确定」旧 toast「请选择考核人」，新组件无选中时确定静默关闭（公共层组件行为，本卡不得改动），页面仍保留空 staffId 防御校验。
- GeneralSettings 模型纯函数入参适配：旧 parseSettingsResource 吃完整 Result 信封（读 result.data），新仓默认拦截器已剥信封，新函数直接吃 data 载荷（V2SettingsPayload），内部字段口径逐行一致；保存失败的 reasonCode 取自 BusinessError.raw.data.reasonCode（api 层 preserveResultError 语义），saveErrorText 同时兼容旧 err.data 形态。
- 行缓存与页码回写由旧 util.storage.session（带 _SW_ 信封）改为原生 sessionStorage JSON（读写双方均为新页，键名与旧一致）。
- 路由别名 /performance/GeneralSettings 直接访问时，route.path 不在 CONFIG 路径表内→周期发现退化为不带 entryClass（后端 COMPAT）；与旧版行为一致（旧 periodDiscoveryEntryClass.js:26 仅登记 settings/general），原样保留并登记疑似问题。

<!-- /SECTION:settings -->

## 四、report 组（MyPerformanceReport / MyPerformanceResult）

<!-- SECTION:report -->
#### 4.0 路由核对（地基组骨架，本组复核）

- [x] /performance 根（name `performance`）redirect → /performance/MyPerformanceReport｜旧 router/performance/index.js:85-95｜新 routes.ts:24-29，foundation.spec.ts 已实际导航断言通过
- [x] /performance/MyPerformanceResult（name `MyPerformanceResult`，title 我的考核成绩）→ MyPerformanceResultView.vue｜旧 index.js:97-103｜新 routes.ts:31-37
- [x] /performance/MyPerformanceReport（name `MyPerformanceReport`，title 绩效考核表填报）→ MyPerformanceReportView.vue｜旧 index.js:104-110｜新 routes.ts:38-44

以下逐页对照旧源码（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
`frontend/src/views/performance/myPerformanceManagement/Result.vue`（38 行）、
`Report.vue`（1302 行），下称旧 Result.vue / 旧 Report.vue。

#### 4.1 MyPerformanceResultView（我的考核成绩）

- [x] 静态占位等价迁移，文案逐字一致：「我的考核成绩功能正在建设中」「该功能暂未开放，请耐心等待后续版本更新」｜旧 Result.vue:4-5
- [x] 警示图标（旧 el-icon-warning-outline，Result.vue:3）→ Element Plus Warning 组件，色 #E6A23C 映射 var(--perf-warning-hint)（旧 Result.vue:25）｜Result.vue:14-39
- [x] 无接口调用、无按钮、无导出/打印｜旧 Result.vue 全文

#### 4.2 MyPerformanceReportView（绩效考核表填报，本组核心）

**路由与 query 契约**

- [x] 员工本人模式：无 query（`$route.query.staffId` 不存在 → isFormMenu=true）｜旧 Report.vue:329-331
- [x] 领导模式：`?staffId=<下属>&mode=read|write`，mode==read 全表只读，否则领导可编辑｜旧 Report.vue:403-412、514-531
- [x] 员工模式 staffId/entId 取登录用户信息（旧 util.storage.local.get('userInfo')，新仓 useAuthStore().userInfo 同源 swStorage 'userInfo' 键）｜旧 Report.vue:409-410

**初始化链**（顺序与旧一致）

- [x] checkSource → getQuery → getStaffAssessmentRule → getSettingsExtend →（员工模式）getPersonalSetting → getEmployeeEvaluationData → 四拦截态判定 → fetchFormJson → fetchFormData → setFormViewMode → executeViewMode，末尾 formLock 翻转解锁｜旧 Report.vue:300-327
- [x] 初始化链异常兜底：alert「页面加载失败，请刷新页面重试」｜旧 Report.vue:321-326
- [x] getJson 拉取失败重试 3 次（间隔 2s/4s），耗尽后 alert「网络连接异常，请检查网络后重试」（重试则重走初始化链）并落未配置拦截态｜旧 Report.vue:430-477
- [x] getJson 返回 '' → 未配置拦截态 + 倒计时｜旧 Report.vue:436-439

**四拦截态与 3 秒倒计时**（纯函数 resolveReportGuardState）

- [x] 仅员工模式判定，顺序：周期开关未启用 → 超时（employeeFormState!=1 才拦）→ ratingFormId 为空 → 个人停用；全通过时 leaderFormFillInTime 非空置 alreadyScored（不拦截）｜旧 Report.vue:355-392
- [x] 超时判定 now > deadline（月度 employeeReportDeadline / 季度 managerReportDeadline）｜旧 Report.vue:365-368、397-401
- [x] 四态文案：未配置绩效考核表/请联系人资部或管理员协助处理；您无需参与绩效考核/如需参与，请联系管理员开启考核权限；当前未启用绩效考核/请联系管理员确认考核时间安排；当前不在绩效考核填报时间内/填报截止时间：<周期对应截止>；模板展示顺序 notConfiguredForm → isDisabled → performanceDisable → timeOut｜旧 Report.vue:63-89
- [x] 倒计时初值 3 秒逐秒减、归零 router.back()、卸载/路由离开停表（useCountdownGuard 地基组实现，先停后启收敛单次进入行为一致）｜旧 Report.vue:171、414-428、289-295

**状态量（按旧实际，不引入流程六状态量）**

- [x] isFormMenu/employeeEdit/leaderEdit/globalReadonly/formLock/alreadyScored/employeeFormState/leaderFormFillInTime/refusalNote；员工 state==1 → 全表禁用，否则员工编辑；领导 mode=read → 全表禁用，否则编辑；全表禁用走 getFieldWidgets+disableWidgets｜旧 Report.vue:181-207、514-531、534-543
- [x] 状态栏（仅员工模式）：考核周期 tag（0 月度考核默认 / 1 季度考核 warning）、填报截止、当前状态 tag（复用 performance-shared STATUS_DISPLAY_TEXT/STATUS_TAG_TYPE）｜旧 Report.vue:18-31、238-283
- [x] currentStatus：员工 驳回(refusalNote 非空且 state!=1) > 已评分(state==1 且 alreadyScored) > 已提交(state==1) > 草稿(state==0) > 未开始；领导 leaderFormFillInTime 非空 > 已评分，state==1 > 待评分，否则未开始｜旧 Report.vue:238-263

**VForm 对接（经 VFormJsonRenderer，先 normalizeVFormDocument）**

- [x] setFormJson：getJson 结果归一后传入（:form-json + 显式 setFormJson，与旧 :441-443 同构）
- [x] 回填：contentFormData 非空对象时 resetForm + setFormData（渲染层只覆盖已存在键，与旧一致）｜旧 Report.vue:501-511
- [x] 领导模式且 employeeFormState==0 不回填｜旧 Report.vue:499
- [x] LI-046 回填：performance_evaluation_grade 非空时 String(grade) 再 setFormData｜旧 Report.vue:504-507
- [x] 确认弹窗第二份表单：@open 后 nextTick → setFormJson(同一归一 formJson) → setFormData(employeeList) → 全局禁用（旧 disableForm 以 setGlobalDisabled(true) 等价）｜旧 Report.vue:731-755

**分数联动 handleFormChange（指标评分表）**（纯函数 computePrefixSubtotal 等）

- [x] formLock=true 忽略 formChange；初始化完成翻转解锁｜旧 Report.vue:577-579、320
- [x] 六前缀 employee_/leader_ × kpi/cpi/other → 三小计 → *_all_score_total；字段名须匹配 /.*score_\d+$/｜旧 Report.vue:711-725
- [x] 小计：key.startsWith(prefix) 且值非 undefined/null 且非 total 字段，员工侧再排除 /.*report*./、领导侧再排除 /.*explanation*./，Number 累加｜旧 Report.vue:643-671
- [x] 合计：employeeList/leaderList 三小计累加写 *_all_score_total（formData 与 list 同步回写）｜旧 Report.vue:653-664、677-687
- [x] 非法值（isNaN 或 <-20 或 >100）：toast「考核分数应为有效数字，请检查!」清空回写｜旧 Report.vue:695-709
- [x] formLock 防递归：合法值计算期间锁定，setFormData 后解锁｜旧 Report.vue:704-708
- [x] /.*employee.*/ 字段写 employeeList；/.*explanation.*/ 直接返回｜旧 Report.vue:625-629

**工作计划表 handleFormChange**（纯函数 resolvePlanFieldAction 等）

- [x] 12 组前缀正则按序匹配（LEGACY_PLAN_FIELDS 11 前缀 + completion_status_next_qtr_，顺序同旧）｜旧 Report.vue:211-224
- [x] 本季完成情况/说明 → 行序上限校验（超已填报最大行 toast「请汇报计划内的工作，如有其他事项，请填写在"临时增项工作中"」并清空），且不写 employeeList｜旧 Report.vue:607-609、1135-1148
- [x] 本季/下季主要工作内容 → 顺序校验（前一行未填 toast「请按次序填报工作内容」置 undefined 清空）｜旧 Report.vue:610-611、1150-1174
- [x] adhoc* → 校验 adhoc_main_tasks_ 行；本季日期 → 校验 main_tasks_qtr_ 行；其余（下季日期/说明/下季完成情况）→ 校验 main_tasks_next_qtr_ 行（「请检查是否填报了"主要工作内容"」）｜旧 Report.vue:612-618、1176-1192
- [x] mainTasksMaxIndex 取 contentFormData 全部带数字后缀键的最大序号｜旧 Report.vue:587-594

**员工保存/提交**

- [x] 「填写完成」按钮（disabled: globalReadonly||alreadyScored；state!=1 显示）开确认弹窗「请核对填写内容，提交后不可修改！」；state==1 时显示「已评分，不可修改」/「已提交，不可修改」标签｜旧 Report.vue:49-51、546-548
- [x] 弹窗「存为草稿」→ state=0「草稿保存成功，请及时完成修改并提交」；「提交表单」→ 先校验后 state=1「提交成功！」；state==1 时两按钮禁用；enableEmployeePerformance 控制弹窗内表单渲染｜旧 Report.vue:91-98、762-789、935-946
- [x] checkFormData 工作计划分支：下季度计划空 →「下季度计划完成工作不得为空，请检查！」；本季 1..N 完成情况未勾 →「本季度计划工作完成情况必须勾选，请检查！」；临时增项 1..N 时间/情况 →「临时增项工作完成时间必须选择，请检查！」/「临时增项工作完成情况必须勾选，请检查！」；下季 1..N 时间 →「下季度工作计划完成时间必须选择，请检查！」；失败关弹窗｜旧 Report.vue:795-904
- [x] checkFormData 评分表分支：任意 employee 前缀字段 null/'' →「自评部分不得为空，请检查！」（关弹窗，1500ms 后 resolve(false)）｜旧 Report.vue:906-931
- [x] 提交成功后 globalReadonly=true｜旧 Report.vue:943
- [x] 数据提取：工作计划表按 12 组前缀正则（值非 null/undefined）；评分表取 employee_ 前缀；附 employee_form_state 后 POST｜旧 Report.vue:771、965-999

**领导打分**

- [x] 「提交评分」disabled: globalReadonly || (refusalNote!='' && state!=1)；「驳回」仅工作计划表显示（同 disabled）｜旧 Report.vue:56-57
- [x] 等级制：未选/NaN →「必须勾选考评等级!」；不在 gradeOptions →「所选等级不在当前等级方案选项中!」；需意见未填 →「请填写考评意见!」（commentRequired：B(value=2) 免填、未知等级默认必填）；提交 Number(grade)（LI-046 出栈）｜旧 Report.vue:1025-1049、1046、1224-1238
- [x] 分数制：leader_all_score_total<90 或 ≥95 须存在非空 explanation（「低于90分或高于95分需填写评分说明!」）；跳过 employee_ 前缀；explanation 原值保留；空值时 leader_other_score 前缀补 0，其余「考核分数不得为空」（并关确认弹窗）；score_\d+ 数值与 -20~100 校验；其余数值化提交｜旧 Report.vue:1051-1104
- [x] marking 参数 {leadFormData, staffId}（字段名 leadFormData 原样保留），成功 toast「打分完成!」+ history.back()｜旧 Report.vue:1008-1020
- [x] 等级方案：getStaffAssessmentRule 拉规则（异常降级默认值），gradeOptions 用 normalizeGradeOptions(null) fallback（后端 options 接口未就绪，与旧一致）｜旧 Report.vue:1198-1216

**驳回/清空回写**

- [x] 驳回弹窗「请填写驳回意见！」textarea maxlength=256 rows=2 placeholder「请输入您的驳回意见..」；空意见 toast「驳回请批示意见」；成功 POST refusal 后 toast「驳回成功，请提醒员工及时重新填写考核表上报」+ history.back()｜旧 Report.vue:100-105、552-574
- [x] 驳回意见提示卡：refusalNote 非空且 state!=1 顶部展示（员工视角「领导驳回意见：」/领导视角「您的驳回意见：」）｜旧 Report.vue:6-12
- [x] 前置行清空走 formLock 翻转 + setTimeout(0) 回写（完成情况溢出清 ''、顺序/前置行校验置 undefined）｜旧 Report.vue:1113-1133、1163-1192

**接口契约（全部收口 src/api/performance-v1，路径/方法/参数与旧一致）**

- [x] GET /performance/setting/getStaffAssessmentRule {staffId}｜旧 Report.vue:1200、旧 api/performance.js:66-73
- [x] GET /performance/setting/getSettingsExtend｜旧 Report.vue:334、旧 api/performance.js:23-27
- [x] GET /performance/setting/getPersonalSetting（data=='' 视为无个人设置）｜旧 Report.vue:345-352、旧 api/performance.js:58-62
- [x] POST /contentStorage/getEmployeeEvaluationData {staffId}（data 为 JSON 字符串）｜旧 Report.vue:480-495、旧 api/performance.js:214-218
- [x] GET /performance/formBuilder/getJson {staffId, entId}（data=='' 视为未配置）｜旧 Report.vue:430-447、旧 api/performance.js:136-141
- [x] POST /contentStorage/saveEmployeeReport {employeeReportData, staffId}｜旧 Report.vue:774-779、旧 api/performance.js:169-174
- [x] POST /contentStorage/marking {leadFormData, staffId}｜旧 Report.vue:1008-1013、旧 api/performance.js:178-183
- [x] POST /contentStorage/refusal {staffId, refusalNote}｜旧 Report.vue:563-568、旧 api/performance.js:187-192

**导出/打印**：旧页无打印/导出，不涉及（LI-119/LI-014 属 resultSummary 等页，本组无）。

**与旧页差异说明**：
1. el-dialog `:visible.sync` 改 Element Plus `v-model`；旧残留的 bootstrap-vue `b-card`/`b-form-textarea` 改等价 Element Plus 结构（el-input type=textarea，maxlength/rows/placeholder 一致）。
2. 图标字体 el-icon-* 改 Element Plus 图标组件（warning-outline→Warning、remove-outline→Remove、circle-close→CircleClose、time→Clock）；硬编码色全部映射令牌（#E6A23C→--perf-warning-hint、#303133→--text、#909399→--perf-neutral-text、#C0C4CC→--perf-empty-icon、#ffffff→--card、#f5f7fa→--bg）。
3. 渲染层置 undefined 清空路径改用 VFormJsonRenderer.setFieldValue（渲染层 setFormData 经 JSON 快照不支持 undefined 值，setFieldValue 的 hasOwnProperty 键存在性守卫与旧 setFormData「只覆盖已存在键」语义一致，单字段等价改写）。
4. 员工模式 userInfo 读取由旧 util.storage.local 直读改为 useAuthStore()（同一 swStorage 'userInfo' 键派生）；msg.toast 改 ElMessage（时长/类型一致，旧 toast 标题参数新组件无对应概念）。
5. 旧 getForm（code=-1）不在本组（designer 组）；本组 getJson 以 data=='' 单分支判定未配置，与旧一致。
<!-- /SECTION:report -->

## 五、subordinate 组（SubordinatePerformanceScore / SubordinatePerformanceResult）

<!-- SECTION:subordinate -->

### 5.1 /performance/SubordinatePerformanceScore（绩效考核打分，旧 subordinatePerformanceMangement/Score.vue，369 行）

- [x] 路由与 query 契约：本页不读 query；「查看/评分」跳 /performance/MyPerformanceReport 并携带 query {staffId, mode:'read'|'write'}（旧 :207-212）；路由名与旧 index.js:111-117 一致（routes.ts 已注册）
- [x] 周期切换：月度考核(0)/季度考核(1) 按钮组，激活高亮；切换后置 performanceCycle 并全量刷新（列表+报送检查+设置，旧 :7-11、:170-203、:324-327）
- [x] 报送截止条幅：文案「报送截止时间：{{...}}」；月度取 employeeSubmissionDeadline、季度取 managerSubmissionDeadline；已超时追加「 （已超时）」（旧 :14-17、:140-162）
- [x] 报送按钮：disabled = isSubmissionExpired || haveSubmitted（旧 :16、:140-150）
- [x] 表格 9 列（旧 fields :107-117）：orgName 部门 / stationName 岗位 / staffName 姓名 / status 状态 / employeeFormFillInTime 员工是否填报绩效考核 / leaderFormFillInTime 是否已打分 / totalScore 评分等级 / orgPerformanceScoreLevel 部门考核评级 / operation 操作
- [x] 状态列：getSubordinateStatus → STATUS_DISPLAY_TEXT 兜底「待填写」、STATUS_TAG_TYPE 兜底 'info'（复用 performance-shared，旧 :24-26、:248-260）
- [x] 员工填报列四态：disableAssessment==1→黄「已停用」（令牌 --perf-warning-hint）；formId==''→「未配置考核表」；employeeFormState==1→「已于X填写」；否则「 否」（含前导空格，旧 :28-33）
- [x] 是否已打分列四态：已停用/未配置考核表/leaderFormFillInTime==''→「否」/「已于X打分」（旧 :35-40）
- [x] 评分等级列：getScoreDisplay（等级制 displayResult>gradeName>gradeValue、分数制 totalScore，复用 performance-shared，旧 :42-44）
- [x] 部门考核评级列：getOrgPerformanceLevelText（空值兜底「部门未考核」，复用 performance-shared，旧 :46-51、:244-246）
- [x] 操作列四按钮（旧 :54-60）：查看（无禁用）；评分（isSubordinateNotAssessable 禁用，旧 :57、:330-340）；关联部门绩效（v-if !bindOrgPerformance，disabled = employeeFormState!=1 || haveSubmitted || orgPerformanceScoreLevel 空，title「关联后，该员工最终绩效考核系数为员工本人绩效考核系数*部门绩效考核系数」，旧 :58）；取消关联（v-else，disabled = employeeFormState!=1 || haveSubmitted，旧 :59）
- [x] 关联链路：DEPARTMENT_LEVEL_OPTIONS 按 orgPerformanceScoreLevel 宽松 == 查系数；查不到 toast「部门考核评级不存在，无法关联部门绩效」阻断；成功 toast「关联成功」后全量刷新（旧 :214-231）；取消关联成功 toast res.data 后刷新（旧 :233-242）
- [x] 报送链路（旧 :262-322）：遍历名单分免考核/已打分/未打分三桶并拼接姓名（顿号分隔）；存在未打分→toast(type error)「存在以下人员未完成填报/打分绩效考核:\n...」阻断；否则 confirm(type warning)「已进行绩效考核打分人员: ...\n  无需进行绩效考核打分人员: ...\n\n 确认报送本期绩效考核结果嘛？(报送后不可进行修改)」；确认后 submitCurrentPeriodPerformance({staffSize, performanceCycle})，staffSize 为已打分人数；成功置 haveSubmitted=true 并 toast「本期绩效考核报送成功!」；空名单时 finish='无。'、dispense='无' 原样保留
- [x] 接口契约（均经 src/api/performance-v1）：POST /performance/result/getSubordinatePerformanceAssessmentList {evaluatorStaffId, performanceCycle}（旧 :172-180）；POST /performance/result/checkCurrentDateSubmission {performanceCycle}（旧 :182-188）；GET /performance/setting/getSettingsExtend（旧 :193-203）；POST /contentStorage/bindOrgPerformance {staffId, org_performance_coefficient}（蛇形参数名保留，旧 :222-230）；POST /contentStorage/unBindOrgPerformance {staffId}（旧 :234-241）；POST /performance/result/submitCurrentPeriodPerformance {staffSize, performanceCycle}（旧 :310-321）；evaluatorStaffId 取登录用户 staffId（旧 :173 util.storage → authStore.userInfo）

### 5.2 /performance/SubordinatePerformanceResult（下属绩效管理，旧 subordinatePerformanceMangement/Result.vue，901 行）

- [x] 路由与 query 契约：本页不读 query；路由名与旧 index.js:118-125 一致（routes.ts 已注册）
- [x] 视图切换：明细列表(0)/统计图表(1) 按钮组；切换后 nextTick 重绘当前模式图表再置 viewMode（旧 :7-11、:652-666）
- [x] 年份下拉：空值「请选择年份」+ 2024..2050 硬编码区间保留（旧 :15-18、:374-376）；月份下拉：空值「请选择月份」+ 中文一月..十二月，仅 !isAnnualDateMode 显示（旧 :20-25、:300）
- [x] 初始默认值怪异行为保留：created 时 year/month 取当前年月并立即查当月数据（旧 :370-372、:646-650），但下拉选中值 selectedYear/selectedMonth 为 ''，显示「请选择」——列表是当月而下拉显示「请选择」，导出也用当月（与列表一致）
- [x] changeDate 怪异行为保留：month = monthOptions.indexOf(selectedMonth) + 1，未选月份时 = 0 发给后端；年份仅在 selectedYear != '' 时更新，选回「请选择年份」保持上次年份（旧 :520-525）
- [x] 年度/月度切换按钮：月度态显示绿「年度数据」、年度态显示橙「月度数据」（旧 :29-32）；切换逻辑见旧 :547-564（月度→年度：viewMode 1 时 nextTick drawAnnual，否则 getAnnualData；年度→月度：仅 viewMode 1 时 nextTick drawMonthly，明细态不重查月度数据）
- [x] 导出（LI-119）：仅 viewMode==0 显示「导出数据」按钮，disabled=!canExport；月度导出 {year, month}、年度导出 {year}，均改走 src/api/performance-v1/downloadEmployeeMonthlyPerformance / downloadEmployeeAnnualPerformance 的 Blob 鉴权下载（token 走请求头，替代旧 :455-478 window.open 拼 token）；canExport 初始 false，仅月/年数据成功返回后置 true
- [x] 统计指标条：部门人数恒显；平均分/中位值/最高分/最低分仅 !isAnnualDateMode && !isGradeMode 显示（旧 :43-57）；月度数据为 string 业务提示时统计值不清空（保留上月陈旧值，旧 :628-631，按旧行为保留并已登记疑似问题）
- [x] 年度图例：isAnnualDateMode && viewMode==1 显示「全选」+ 逐员工 checkbox（文案 orgName - stationName - staffName，title「点击查看 X 年度绩效走势图」，label 文字色按令牌色盘循环，替代旧 :69 30 色硬编码内联色）
- [x] 过滤快捷链接五态（旧 :81-95、:566-614）：最高分/最低分/高于平均值/低于平均值仅 !isAnnualDateMode && !isGradeMode 显示，「全部」仅 !isAnnualDateMode 显示；明细态(viewMode 0)直接过滤 monthlyList（最高==max、最低==min、高于>=avg、低于<avg——旧 :598-599 用 < 非 <=，保留；showDifference 仅高于/低于时 true）；图表态(viewMode 1)设置 monthlyDrawMode 0-4 后 drawMonthly
- [x] 「显示分数/显示员工信息」checkbox：isAnnualDateMode && viewMode==1 && !isGradeMode 显示；旧 @change 处理器内二次取反 bug（旧 :103-104、:480-488）按旧可观察行为保留（勾选后被取复位，功能失效），已登记疑似问题
- [x] 三套列（旧 :219-276）：SCORE_MONTH_FIELDS 10 列（排名/部门/岗位/姓名/KPI/CPI/其他/总分/考核等级/考核系数，后 6 列可排序）、GRADE_MONTH_FIELDS 6 列（排名/部门/岗位/姓名/等级/考核系数，等级与系数可排序）、yearFields 分数年度 16 列（岗位/姓名/一月..十二月/平均，月份与平均可排序）、gradeYearFields 等级年度 16 列（岗位/姓名/一月..十二月/年度汇总，均不可排序）；isGradeMode 按月度批次 some(isGradeEvaluationType) 整批一刀切（旧 :352-359，混合批次一并归等级制，保留）
- [x] 明细表显隐（旧 :109-151）：明细卡片 viewMode==0 && (!isGradeMode || !isAnnualDateMode)——月度表 !isAnnualDateMode、分数年度表 isAnnualDateMode && !isGradeMode；等级年度卡片 viewMode==0 && isGradeMode && isAnnualDateMode；el-table 可排序列保留数值感知排序（bootstrap-vue defaultSortCompare 等价：数字按数值、其余 localeCompare numeric）
- [x] 月度着色语义令牌化（旧 :381-411、:445-453、:869-895）：分数制整行单元格按该行 allScoreTotal 着色——最高绿(--green/chart-color-2)、最低红(--red/chart-color-6)、≥平均黄(--chart-color-3)、低于平均紫(--chart-color-4)、'/'灰(--muted)，类叠加顺序与旧 CSS 一致（后定义覆盖，max==min 时显示红）；等级制不应用颜色策略直接渲染
- [x] showDifference：总分单元格后追加 ± 与平均差值文本（Math.abs(allScoreTotal-avgScore).toFixed(2)，大于均值为 +，否则 -，旧 :406-409）
- [x] 年度分数表单元格（旧 :415-426）：disableAssessment=='1' 加灰类；value==0（宽松 ==，''/'0'/0 均命中）显示「/」；annualAverageScore 且 disableAssessment==1 显示「已禁用绩效考核」；null/undefined 经 escapeHtml 语义显示「-」
- [x] 年度等级表单元格（旧 :429-436）：annualGradeSummary 且 disableAssessment==1 显示灰「已禁用绩效考核」，其余直接渲染
- [x] escapeHtml 语义保留（performance-shared escapeHtml：null/undefined→'-'）；新实现改文本插值（天然防注入），仅保留 null→'-' 展示语义
- [x] 图表卡片显隐怪异行为保留：卡片 v-if 仅 !isGradeMode（不含 viewMode），明细列表视图下图表仍然渲染；等级制时显示「等级制评价方式暂不支持统计图表，请使用明细列表查看」（旧 :153-159）
- [x] 月度柱状图 option 按旧 BarChart.vue:46-114 拼：title「员工月度绩效成绩图」、tooltip 按 dataIndex 反查 monthlyList 行（部门/姓名/岗位/KPI/CPI/其他/总分/考核等级/考核系数，旧行文与未转义 → 新实现转义）、toolbox saveAsImage、xAxis=staffName 列表、yAxis min0 max120 interval5 name「分数」、series label 顶部显示 fontSize20、showBackground、markLine average label「平均分」+avgScore；柱色语义（旧 Result.vue:798-817）改令牌色盘：max→绿、min→红、≥avg→琥珀、否则紫，未命中过滤条件的柱用默认灰(--chart-color-8)
- [x] 年度折线图 option 按旧 LineChart.vue:40-104 拼：title「员工绩效年度走势图」、无 tooltip（旧整段注释，保留）、xAxis 中文月份+箭头轴 name「月份」、yAxis min60 interval5 minorTick axisLabel「{value} 分」name「分数」、toolbox saveAsImage、color=令牌色盘循环（替代旧 30 色表）、series 每员工一条（data=monthlyScores.slice(1)、name=orgName_stationName-staffName、label/endLabel 显隐受「显示分数/显示员工信息」控制、lineStyle 色按员工序循环）
- [x] 图例过滤纯函数化：setShowAnnualDrawSeries 按勾选行取 annualDrawSeries[index]（下标错位行为保留，缺失跳过）并按开关设置 label/endLabel show（旧 :750-773）；monthlyDrawMode 0-4 五分支纯函数化（旧 :775-847）
- [x] drawAnnual：showAnnualDrawSeries 为空且全选时重取年度数据再装配（旧 :851-856）；toggleAll 全选时 showAnnualDrawSeries=annualDrawSeries、逐员工勾选不影响全选框状态（旧 :490-516）
- [x] 年度取数装配（旧 :668-748）：等级行走 performance-shared 的 buildGradeAnnualItem；分数行 monthlyScores.slice(1) 按月映射、checked=true、append annualList 与 annualDrawSeries（无月度分数的员工不进 series，下标错位保留）；完成后 showAnnualDrawSeries=annualDrawSeries；年度数据为 string 时 toast 提示且 canExport=false
- [x] 月度取数（旧 :617-644）：请求 {year, month}；data 为 string 时 toast(type warning) 提示且 canExport=false；否则统计字段+monthItemList+monthlyList=过滤 '/' 行副本（filteredMonthItemList，旧 :365-367）
- [x] 接口契约（均经 src/api/performance-v1）：POST /performance/result/getEmployeeMonthlyPerformanceByExaminer {year, month}（旧 :627）；POST /performance/result/getEmployeeYearPerformanceByExaminer {year}（旧 :678，注意旧 URL 无前导斜杠，路径等价）；GET 导出见上 LI-119 条

#### 与旧页差异说明（subordinate 组）

1. 组件层差异：bootstrap-vue 1.0.2 b-table → el-table（经 OaTable 无分页封装）；b-form-select → el-select；sweetalert msg.toast/confirm → ElMessage/ElMessageBox（文案逐字保留，sweetalert 的 title 字不再单独展示）；msg.confirm 回调式改 promise await。
2. 可排序列的排序行为：bootstrap-vue defaultSortCompare 数值感知排序以自定义 sort-method 等价复刻；el-table 三态循环改为 sort-orders=['ascending','descending'] 双态，与 b-table 点击行为一致；「取消排序」交互两者默认行为不同，属组件库差异。
3. 柱状图 tooltip：旧对行字段未转义直拼 HTML（含 XSS 面），新实现经转义拼接（仅含 HTML 特殊字符的数据展示形态不同，属安全加固）；行缺失（monthlyList 受明细过滤后下标越界）时旧抛 TypeError 导致 tooltip 不显示，新返回空串、经 echarts TooltipHTMLContent.show 的 innerHTML 判空同样不显示（echarts 5.6.0 :283-284 已核实），可观察行为等价。
4. 图表刷新机制：旧以 lineChartKey/barChartKey 递增强制重建实例；新由 draw 动作更新的快照状态驱动 option，经 OaChart notMerge setOption 等价更新（更新时机仍由 draw 动作触发，不含数据自动联动，陈旧性一致）。
5. 图例/折线配色：旧 30 色硬编码表（Result.vue:320）改 readChartPalette 令牌色盘 8 色循环（超过 8 名员工起色相循环，与旧 30 色循环的差异属 D18 裁定范围）；图例 label 内联色改 CSS 令牌变量。
6. 柱状图背景条 showBackground backgroundStyle 旧 rgba(220,220,220,0.8) 硬编码，改运行时读取 --line 令牌；旧 BarChart/LineChart 容器 520px 高度、白底改 OaChart height prop 与卡片底色。
7. 「显示分数/显示员工信息」二次取反 bug 复刻说明：bootstrap-vue 1.0.2 form-checkbox（v-model 监听器先于 @change 注册）与 element-plus 2.14.7 checkbox（vModelCheckbox created 钩子先注册 change 监听，handleChange 后 emit change）的事件顺序一致，同构写法下旧行为自然保留，未做修复。
8. 月度/年度数据 string 分支下 employeePerformances 缺失（后端畸形返回）时旧页在 filteredMonthItemList 处抛 TypeError，新实现按空列表兜底（仅影响畸形数据场景，不涉及业务规则）。
9. 年度+统计图表视图下切换年份会连发两次年度请求并致列表/序列翻倍（旧 :536-543 与 :851-854 竞态），新实现保持同构调用序列按旧可观察行为保留，已登记疑似问题待 Owner 裁定。
10. 导出改 Blob 鉴权下载后浏览器不再经 window.open 开新页，文件保存行为由 downloadAndSaveBlob 统一处理（LI-119 裁定落实）。

<!-- /SECTION:subordinate -->

## 六、designer 组（FormDesigner / FormRender）

<!-- SECTION:designer -->

> 实现方式：D13 路线 A 轻量结构化编辑器（模块内 `components/form-editor/`，不做自由拖拽画布、不迁旧 UMD）；
> 渲染统一走 `src/flow/dynamic-form/` 的 `VFormJsonRenderer`（先经 `normalizeVFormDocument` 归一）。
> V1 formJson 真实结构未知（存于后端本地路径，阶段 0 未获取），实现以 POC fixture
> `tests/unit/flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json`（1 table + 20 table-cell
> + 33 static-text + 18 textarea）与 `mixed-v1-style.json`（另含 radio/number/date/checkbox/select）
> 为准；旧 UMD（`lib/vform/VFormDesigner.umd.js`）只读核对模板 URL 与事件流。

### 6.1 FormRender（考核表查看，只读渲染壳）

路由与 query 契约：

- [x] 路由 `/performance/FormRender`，name `FormRender`，meta.title「考核表查看」｜旧 setting/FormRender.vue:11（name "FormRender"）｜旧 index.js:159-166
- [x] query：`staffId`、`entId` 参与 GET getJson；`formId` 旧已注释不传（FormRender.vue:31 注释行），新实现不读取 ｜旧 FormRender.vue:30-34
- [x] 页面壳：宽 90%、居中、内边距 50px、白底无边框｜旧 FormRender.vue:2（`width:90%; background-color:white; padding:50px; margin:auto; border:none`）——颜色改用设计令牌 `var(--card)`

加载链路与重试（行为逐条对齐）：

- [x] mounted 触发首次加载 ｜旧 FormRender.vue:21-23
- [x] GET `/performance/formBuilder/getJson`，参数 `{staffId, entId}`，走默认拦截器（与 FormDesigner 的 skipInterceptor 不同）｜旧 FormRender.vue:40（`this.httpCall.get` 无 skipInterceptor 参）；新走 `src/api/performance-v1/form-builder.ts getJson`
- [x] `res.data` 有值 → `setFormJson(res.data)`（新实现经 `normalizeVFormDocument` 归一后装载）｜旧 FormRender.vue:42-44
- [x] `res.data` 为空（含后端空字符串）→ 视为失败进入重试 ｜旧 FormRender.vue:44-46（`throw new Error('返回数据为空')`）
- [x] 失败重试：`retryCount < 3` 时按 `2000*(retryCount+1)` ms 延时重试（2s/4s/6s），3 次重试仍失败 → `ElMessage.error('加载表单数据失败，请刷新页面重试')`｜旧 FormRender.vue:47-54
- [x] 整表只读、无保存提交按钮：旧 v-form-render 渲染态天然只读，新实现以 `setGlobalDisabled(true)` 达成同等只读，不提供任何提交动作｜旧 FormRender.vue:3-4（模板仅 v-form-render，无操作栏）
- [x] 默认空 formJson 兜底：`{"widgetList":[],"formConfig":{modelName:"formData",refName:"vForm",rulesName:"rules",labelWidth:80,labelPosition:"left",size:"",labelAlign:"label-left-align",cssCode:"",customClass:"",functions:"",layoutType:"PC",onFormCreated:"",onFormMounted:"",onFormDataChange:"",onFormValidate:""}}`｜旧 FormRender.vue:14

### 6.2 FormDesigner（考核表设计，轻量结构化编辑器）

query 契约（旧经 Vue.prototype 全局挂载，新实现 route.query 读取后 provide/inject 下传，行为等价）：

- [x] query：`staffId`（→ $vFormSelectedStaffId）、`createMan`（→ $vFormSelectedCreateMan）、`entId`（→ $vFormSelectedEntId）、`orgId`（→ $vFormSelectedOrgId）、`curPage`（→ $vFormSelectedCurPage）｜旧 FormDesigner.vue:16-22
- [x] `curPage` 仅用于保存成功后 `window.history.back()` 回列表页码，不参与任何接口（UMD 全文无 `$vFormSelectedCurPage` 引用，属旧死代码挂载）｜旧 FormDesigner.vue:21 + 120

加载链路（LI-048 显式三分支，消除旧 then/catch 重复 restoreTemplateType）：

- [x] 分支一：GET `/performance/formBuilder/getForm` `{staffId, entId}`（skipInterceptor）返回 `{code:-1}` → 视为无模板：展示空结构待配置/从模板新建，不弹错误，且不调 restoreTemplateType｜旧 FormDesigner.vue:53-56（`res.code == -1` 静默 return）
- [x] 分支二：返回裸 formJson → `normalizeVFormDocument` 归一后装载，随后调 getTemplateTypeByStaffId 记 templateType｜旧 FormDesigner.vue:57-62
- [x] 分支三：网络错误单独 catch 提示（旧 then/catch 双分支重复调用 restoreTemplateType、且 catch 将 err.response.data 当 formJson 灌入（见核对表第十节地基组已登记项）——新实现消除：catch 仅提示，不渲染错误响应体、不重复恢复）｜旧 FormDesigner.vue:63-79
- [x] restoreTemplateType 等价：GET `/performance/formBuilder/getTemplateTypeByStaffId` `{staffId}`（skipInterceptor），`res2 != null && res2.code !== -1` 时 `templateType = res2.data != null ? String(res2.data) : ''`；失败仅 console.error 不打扰｜旧 FormDesigner.vue:34-43

模板加载（@loadTemplate 等价，4 入口 + formId 复用）：

- [x] 模板入口清单与 templateType 映射：非自营区 #1「部门员工（除部门负责人外）」templateType=1 → POST `/performance/template/getNonOwnedGrassrootsEmployeeTemplate`；#2「中心/部门负责人」templateType=2 → POST `/performance/template/getNonOwnedManagementEmployeeTemplate`；自营区 #1「主管工程师/专员」templateType=3 → POST `/performance/template/getOwnedSupervisorEngineerTemplate`（idx+1/idx+3 由 UMD 模板卡片区分别循环得出）｜旧 UMD 71010（loadFormTemplateByUri(ft.jsonUrl, idx+1 / idx+3)）、71944-71966
- [x] 催收小组模板 `/performance/template/getCollectionGroupTemplate` 旧已注释停用，不迁移｜旧 UMD 71968-71976
- [x] 同部门考核表列表：POST `/performance/formBuilder/getFormListByOrg` `{orgId}`（默认拦截器，读 res.data 数组），列表项显示 `#(idx+1) {stationName}-{staffName}`｜旧 FormDesigner.vue:82-92 + UMD 71010（formList 卡片区）
- [x] 按 formId 复用：POST `/performance/template/getFormJsonByFormId`，记 formId 供保存｜旧 UMD 72283-72286（loadFormTemplateByFormId）
- [x] 模板请求参数统一 `{staffId, toStaffId: staffId, entId, templateType|formId}`｜旧 UMD 72254-72258（loadTemplateWithConfirmation params）
- [x] 加载前确认框：`ElMessageBox.confirm('是否加载这个模板？加载后会覆盖设计器当前表单，你可以使用"撤销"功能恢复。', '提示', {confirmButtonText:'确定', cancelButtonText:'取消'})`｜旧 UMD 72259-72262 + i18n 34877/34539；确认按钮文案见 72261
- [x] 确认后先记状态再发请求：带 templateType 时记 templateType、否则带 formId 时记 formId（二者独立、互不清空，可同时有值）｜旧 UMD 72265-72270
- [x] 加载响应手工剥 `{code,data}` 信封（有 code 属性取 data，否则响应本身即 formJson——api 层 `unwrapTemplateResponse` 已封装）→ setFormJson；成功 `ElMessage.success('模板加载成功')`；失败 `ElMessage.error('模板加载失败: ' + (err.message || err))`｜旧 FormDesigner.vue:94-106
- [x] getFormListByOrg 失败仅 console.error 不打扰｜旧 FormDesigner.vue:89-91

保存（onSaveForm 等价，清理规则严格对齐）：

- [x] payload 基础五键：`{jsonContent, staffId, createMan, entId, templateType, formId}`；jsonContent = `JSON.stringify({widgetList, formConfig}, null, '  ')`（带两空格缩进的字符串）｜旧 UMD 74410-74435
- [x] templateType/formId 缺省时 emit 为 `''`｜旧 UMD 74432-74433（`$templateType || ''`）
- [x] 清理规则：`templateType == null || templateType === ''` 时 delete；`formId == null || formId === ''` 时 delete；**数值 0 为合法值不得误删**｜旧 FormDesigner.vue:109-117
- [x] POST `/performance/formBuilder/saveForm`（skipInterceptor）成功 → `ElMessage.success('保存成功')` + `window.history.back()`；失败 → `ElMessage.error('保存失败: ' + (err.message || err))`｜旧 FormDesigner.vue:118-123

收敛编辑器结构（新实现，D13 路线 A）：

- [x] 三栏布局：左侧结构树（table/table-cell 容器 + 字段 widget 列表，可选中）/ 中部实时预览（VFormJsonRenderer）/ 右侧属性面板（选中 widget 收敛属性集）
- [x] 工具栏：模板加载下拉（3 模板入口 + 同部门考核表 formId 复用列表）、新增字段下拉（收敛 8 类型：static-text/textarea/input/number/radio/checkbox/select/date，与 documentSchemas.ts FIELD_SCHEMAS 全集一致）、删除选中、新增行、保存
- [x] 新增字段落入选中单元格（未选中时落首个单元格），options 按 FIELD_SCHEMAS 缺省补齐且 name 为空待属性面板填写
- [x] 属性面板收敛属性集：static-text→textContent；input/textarea→label/name/placeholder/required/defaultValue；number→另加 min/max/precision；radio/checkbox/select→另加 optionItems（label/value 行编辑）；date→label/name/required/defaultValue；其余 options 键原样保留不丢
- [x] 结构编辑后文档重归一（normalizeVFormDocument 幂等只补缺失），保存时未编辑字段原样保真

能力边界（旧 UMD 全量设计能力中本页未承接项，依据：FormDesigner.vue 130 行包装层仅暴露 loadTemplate/saveForm/getForm/setFormList 四条链路）：

- [x] 不承接清单：拖拽画布与组件库页签（UMD 71010 componentLib draggable）、undo/redo 历史、预览对话框、导出 JSON/Vue/HTML/SFC/表单数据、清空设计器、节点树抽屉、表单全局设置（size/labelPosition/cssCode/自定义类/全局函数/事件处理器）、widget 事件回调与高级属性（onCreated/onMounted/onChange/onFocus/onBlur/onValidate/customRule/labelIcon）、grid/tab/card/sub-form 容器——均属旧 bundle 独有且包装层未用能力；仅承接模板加载/表内字段增删改/保存

### 与旧页差异说明（designer 组）

1. **编辑器形态**（D13 路线 A 裁量）：旧页为 vendored UMD 自由拖拽设计器（130 行包装层仅暴露模板加载/保存/装载/同部门列表四条链路）；新实现为模块内轻量结构化编辑器（结构树 + 实时预览 + 收敛属性面板），仅承接在用能力，不承接清单见上（逐条注明 UMD 依据）。
2. **矩阵外 widget**：矩阵外（收敛 8 类型之外）widget 渲染醒目占位属预期行为（VFormJsonRenderer support 判定）；结构树不展开非 table 容器（grid/tab/card/sub-form），属性面板不暴露其属性。
3. **LI-048 落实差异**：getForm 由旧 then/catch 双分支（catch 将 err.response.data 当 formJson 灌入设计器、双分支重复 restoreTemplateType）重构为显式三分支；网络错误新增用户可见提示「加载考核表失败: …」（旧仅 console.error，无用户反馈）。
4. **FormRender 归一差异**：装载前经 normalizeVFormDocument 归一（旧直接 setFormJson 原始结构）；归一失败视为加载失败进入重试链路（旧无此保护）。整表只读由 setGlobalDisabled(true) 达成（旧依赖 v-form-render 渲染态天然只读）。
5. **确认框文案**：模板加载确认文案照旧迁移「是否加载这个模板？加载后会覆盖设计器当前表单，你可以使用"撤销"功能恢复。」——新编辑器无 undo 功能，文案按旧可观察行为原样保留。
6. **curPage**：旧经 Vue.prototype.$vFormSelectedCurPage 全局挂载但 UMD 全文无引用（死代码）；新实现保留 query 读取与 provide 传递，保存成功后 window.history.back() 行为一致，不参与接口。
7. **模板下拉交互**：旧为左栏「表单模板」页签卡片区（非自营/自营/同部门三分区卡片 + 加载此模板按钮）；新收敛为工具栏下拉三分区（分区标题与显示序号 #1/#2、#1 与 #(idx+1) 沿用旧编号逻辑）。确认后先记 templateType/formId 再发请求、二者独立互不清空等状态语义逐一等价。
8. **样式**：旧内联样式（白底/90% 宽/50px 内边距、UMD 蓝色标题）改设计令牌（--card/--blue/--text/--muted），视觉语义等价。
9. **新增字段默认值**：label 默认空串、required 默认 false、checkbox 默认值为数组、其余默认空串、name 自动生成（fieldN 号，可属性面板改名）——新造 widget 的收敛缺省，旧 UMD 对应 schema 的其余高级缺省不引入。

<!-- /SECTION:designer -->

## 七、result-progress 组（ResultManagement / progressManagement / progressDetail / MonthlyEvaluation / QuarterlyEvaluation / resultSummary / EmployeeAssessmentResult）

<!-- SECTION:result-progress -->

### 7.1 EmployeeAssessmentResultView（/performance/ResultManagement 与 /performance/EmployeeAssessmentResult 双路由共用；旧 resultManagement/EmployeeAssessmentResult.vue 561 行）

- [x] 路由契约：ResultManagement 与 EmployeeAssessmentResult 均渲染同一实现视图（旧 router/performance/index.js:175-182、247-254 复用同一组件；新仓 ResultManagementView.vue 为转发组件）；MonthlyEvaluation/QuarterlyEvaluation 重定向至 /performance/EmployeeAssessmentResult（旧 index.js:199-214，骨架 routes.ts:126-139 已接线，foundation.spec.ts 已锁）
- [x] 筛选区（旧 :8-70）：考核周期下拉（:9-11）、内容结构下拉 clearable（:15-17）、评价方式下拉（:21-23）、部门下拉（首项「全部部门」value '' :27-30）、员工姓名输入（:34）、季度结果分类下拉 clearable 仅季度显示（:37-41）、月份选择器 type=month 仅月度显示（:46-53）、年份下拉（当年/去年/前年 :56-59）与季度下拉（第 1~4 季度 :61-65）仅季度显示；查询/重置按钮（:67-70）
- [x] 默认值（旧 :164-180 DEFAULT_QUERY + :247-255 initDefaults）：pageNo=1、pageSize=20、cycle=月度 0、evaluationType=分数制 0、其余 null/''；year=当年、month=当月、quarter=null；selectedMonth=当前 yyyy-MM（:257-263）
- [x] 姓名定位模式（旧 :294-300）：staffName trim 非空时仅传 {pageNo,pageSize,staffName}，绕开周期/评价方式/年月季度/部门/结果分类/排序组合筛选
- [x] 周期归一（旧 :302-309）：performanceCycle 非季度一律按月度 0 传；evaluationType 非等级制一律按分数制 0 传
- [x] 月度参数覆盖（旧 :311-318）：selectedMonth 拆 yyyy-MM 覆盖 year/month 数值并置 quarter/resultCategory=null；季度查询 month=null（:320-323）；sortBy 为空时 sortOrder=null（:325-327）
- [x] 姓名定位回填（旧 :332-366）：仅姓名查询且 pageNo===1 且返回非空时以首条记录回填筛选栏（cycle/evaluationType/年月季度/selectedMonth），纯赋值不二次查询避免循环；季度回填 selectedMonth=''，月度回填缺失值按当前时间兜底（:352-360）
- [x] 周期切换联动（旧 :408-426）：pageNo=1；切季度 → evaluationType=等级制、year=当年、month=null、quarter=当前季度、selectedMonth=''；切月度 → evaluationType=分数制、resultCategory=null、selectedMonth=当前月、year/month 回填、quarter=null
- [x] 月份变更（旧 :428-434）：仅拆解写回 year/month，不重置页码不触发查询
- [x] 排序（旧 :386-405 b-table @head-clicked → el-table @sort-change/@header-click）：服务端排序参数名 sortBy/sortOrder 保持 'asc'/'desc'；变更后 pageNo=1 重查；点非排序列头清空服务端排序（旧 else 分支）；重置时 clearSort（旧 sortDesc=false）
- [x] 表格列（旧 :211-217）：列集合复用 performance-shared getResultTableColumns（assessmentRule.ts:262-291）随筛选 evaluationType/performanceCycle/contentType 动态；performanceCycle/contentType/evaluationType 三列文案映射（:92-102），employeeFormState 列用 getResultStateText（:104-106）；detail 列「查看」按钮
- [x] 空表文案 loading?'正在加载':'暂无符合条件的考核结果'（旧 :82）；分页仅 total>0 显示，layout prev/pager/next/total，pageSize=20（旧 :115-125）
- [x] 「查看」按钮 canViewResultDetail（performance-shared assessmentRule.ts:193-199，旧 :451-453）不满足时 disabled
- [x] 详情弹窗（旧 :129-142）：标题「查看考核明细」width 80%，opened 后加载、closed 后清空（旧 :550-555）
- [x] loadFormJson（旧 :488-502）：GET /performance/formBuilder/getJson 参数 {staffId,entId}（entId 取 userInfo.entId 兜底 1）；formJson 经 normalizeVFormDocument 归一后传入 VFormJsonRenderer（旧直传 v-form-render；空串 '' 旧渲染空白，新仓按空文档等价处理，见差异说明 9）
- [x] loadFormData 分流（旧 :504-525）：员工自身 performanceCycle 月度 → POST /contentStorage/getNonOwnedProjectTeamEvaluationData 附 month=selectedMonth(yyyy-MM)；季度 → POST /contentStorage/getOwnedProjectTeamEvaluationData 附 year+quarter（取筛选栏当前值）；data 为 JSON 字符串 JSON.parse，解析失败提示「数据解析失败: ...」（:528-533）
- [x] LI-046（旧 :537-544）：performance_evaluation_grade 非 undefined/null/'' 时 String() 后再回填（等级字段 int 与 radio 字符串 value 不匹配不回填）
- [x] 全字段只读（旧 :545-546）：setFormData 后 disableWidgets(getFieldWidgets())
- [x] 接口清单：GET /sm/org/listOrg（旧 :272-274）；POST /performance/result/pageEmployeeAssessmentResult（旧 :281）；GET /performance/formBuilder/getJson；POST getNonOwned/getOwnedProjectTeamEvaluationData
- [x] 单测：姓名定位参数装配、排序映射、syncFiltersFromRecord、月/季详情分流参数、周期联动

### 7.2 ResultSummaryView（/performance/resultSummary；旧 resultManagement/Summary.vue 289 行；LI-119/D6.6 ag-grid→el-table）

- [x] 标题「绩效考核成绩汇总表」居中加粗（旧 :5）；部门名（未选时「请选择部门」:7-10）；考核月度 el-date-picker type=month（旧 :15-22 format yyyy年MM月 value-format yyyy-MM → EP 对照 format YYYY年MM月 value-format YYYY-MM，行为等价）；「导出数据」按钮（旧 :24）
- [x] 部门横条（旧 :38-50）：横向滚动不换行、active 加粗、点击切换部门并重查（:161-165）
- [x] 滚动居中（旧 :205-226 centerSelectedOrg）：切换后 nextTick 计算 active 项相对容器中心偏移并 smooth 平滑滚动居中（新仓以组件内 ref 限定查询范围，替代旧 document.querySelector 全局查询，行为等价）
- [x] 默认部门（旧 :228-238）：GET /sm/org/listValidOrg 装载后自动选中第一个部门并查询；selectedMonth 默认 ''（查询不传 monthYear，旧 :167-173）
- [x] 列定义（旧 :152-157）：复用 performance-shared getSummaryColumnDefs（assessmentRule.ts:344-352，输出 ag-grid colDef {headerName,field,width}），本模块纯函数 toSummaryTableColumns 转 el-table 列配置；转换单测覆盖薪酬列两分支
- [x] 列序：序号(index)/姓名/岗位 → 薪酬 3 列 performancePayStandard/performancePayReal/rewardAndPunish（仅 hasSalaryAuth=String(roleId)∈{'1','2'}，LI-014 前端显隐保持；代码注释保留安全说明：数据仍随接口返回）→ 分数制 kpiScore/cpiScore/otherScore/totalScore/performanceCoefficient 或等级制 gradeName/performanceCoefficient → 备注 remark（旧 assessmentRule.js:250-278；index 由后端返回，PerformanceResultSummary.java:11-12）
- [x] 等级制切换（旧 :176-182）：返回数据 some(isGradeEvaluationType) → 等级制列，否则/空数据回落分数制；catch 清空并回落分数制（旧 :183-186）
- [x] 排序：el-table 本地排序 sortable（旧 defaultColDef.sortable=true 全列本地排序 :120-128；旧页无合并单元格，核对确认无 rowSpan 不实现）
- [x] 无分页：一次拉全部门数据（旧无分页组件，等价）
- [x] 导出（旧 :189-203 → LI-119）：GET /performance/result/exportSummaryByOrg query {orgId,monthYear?}（未选部门 orgId 传 ''，未选月份不传 monthYear），改走 api exportSummaryByOrg Blob 鉴权下载，token 走请求头不进 URL
- [x] 接口清单：GET /sm/org/listValidOrg（旧 :229）；POST /performance/result/getSummaryByOrg（旧 :174 参数 {orgId,monthYear?}）；GET /performance/result/exportSummaryByOrg
- [x] 单测：列转换（薪酬显隐两分支+等级制切换）、Summary 本地排序行为、批量评价方式解析、查询/导出参数

### 7.3 ProgressManagementView（/performance/progressManagement；旧 progressManagement/Index.vue 208 行）

- [x] 筛选：部门下拉 GET /sm/org/listOrg（旧 :174-178、:5-10，无「全部部门」空选项与旧一致）+ 是否完成考核下拉（0 未完成/1 已完成，旧 :134-137），变更即查（旧 :180-187）
- [x] 重置按钮恢复默认（pageNo=1/pageSize=10/orgId=''/state=''）并重查（旧 :69-74 orgParamData、:189-192）
- [x] 表格列（旧 :122-128）：需考核人数 performanceEnableCount / 考核负责人 examinerName / 状态 state（真值绿「已完成」否则红「未完成」，旧 :30-33；旧字面量 green/red 改令牌 var(--green)/var(--red)）/操作
- [x] 「查看」按钮 disabled=enableNumber==0（enableNumber 不作列展示仅控制按钮——保留，旧 :36）；点击跳 /performance/progressDetail?param=<整行 JSON.stringify>（旧 :159-161，保留 query 传整行 JSON 契约，长度风险已在差异说明登记）
- [x] 「催办」按钮永久禁用 + title「催办功能暂未开发完成噢! 请耐心等待」（旧 :38，保留）
- [x] 分页（旧 :45-58）：el-pagination prev/pager/next/jumper + 「10条/页 | 共 X 条」文案；旧自定义跳页输入（:48-53 isGoOk 页码范围校验）由 el-pagination jumper 等价替代
- [x] 接口清单：POST /performance/progress/getExaminer（旧 :196，参数 orgParams：pageNo/pageSize/orgId/state）
- [x] 单测：默认参数、状态筛选重查、重置、跳转契约、催办禁用

### 7.4 ProgressDetailView（/performance/progressDetail；旧 progressManagement/Detail.vue 151 行）

- [x] query.param JSON 解析（旧 :116 直接 JSON.parse 缺参抛错中断渲染；新仓安全解析失败保持空白展示，可观察行为一致）：取 examinerName/performanceEnableCount/state（真值「已完成」否则「未完成」:123-130）/examinerId
- [x] 摘要栏：考核负责人/需考核人数/状态（旧 :7-19，无返回按钮靠浏览器后退等价）
- [x] 表格列（旧 :99-107）：部门 orgName / 岗位 stationName / 姓名 staffName / 考核周期（==1 季度考核否则月度考核 :35-38）/ 员工是否填报绩效考核（disableAssessment==1 已停用警示色/formId=='' 未配置考核表/employeeFormState==1 已于X填写/否则 否，:28-33）/ 是否已打分（同前两分支/leaderFormFillInTime=='' 否/否则 已于X打分 :40-45）/ 评分等级 getScoreDisplay（performance-shared performanceStatus.ts:198-209）
- [x] 前端过滤（旧 :137）：Number(disableAssessment)!==1
- [x] 接口契约：POST /performance/result/getSubordinatePerformanceAssessmentList 仅传 {evaluatorStaffId} 不传 performanceCycle（与 Score.vue 同接口不同参数，保留差异，旧 :132-136）；失败静默由 http 层提示（旧 :138-140）
- [x] 空表文案 loading?'正在加载':'没有数据'（旧 :27 emptyText 默认值）
- [x] 单测：param 解析与摘要字段、disableAssessment 过滤、三态文案、缺参不调接口

### 7.5 与旧页差异说明（本组）

1. ag-grid → el-table（LI-119/D6.6）：本地排序取代 ag-grid 排序，el-table 三态循环含「取消排序」，旧 ag-grid/b-table 循环无取消态；列宽数值沿用共享层定义。
2. b-table @head-clicked → el-table @sort-change/@header-click 映射，sortBy/sortOrder 服务端参数名与取值不变；旧 sort-icon-left 箭头位置为纯样式差异。
3. vuex 全局 loading getter → 视图本地 loading ref（空表「正在加载」语义一致）。
4. Summary 标题旧 18px 无对应字号令牌，就近用 var(--font-size-base) 加粗（视觉略小）；el-table 高度沿用旧页 600px 固定布局值（非色彩令牌范畴）。
5. 状态列旧字面量 green/red（进度管理）与 c-yellow（进度详情停用态）分别改语义令牌 var(--green)/var(--red)/var(--perf-warning-hint)，色相略有差异。
6. 进度管理旧自定义跳页输入（isGoOk 校验 + title 提示）由 el-pagination jumper 等价替代（超范围自动钳制）。
7. 旧页怪异行为原样保留清单：导出默认当月（未选月份不传 monthYear、未选部门 orgId=''）、查询周期归一一刀切（季度固定等级制、非季度固定月度+分数制，旧 :302-309）、姓名定位绕开组合筛选、催办永久禁用、enableNumber 仅控制按钮不展示、progressDetail 不传 performanceCycle。
8. ResultManagementView.vue 为 EmployeeAssessmentResultView 的转发组件（旧两路由本就复用同一组件）。
9. 详情弹窗 getJson 返回空串时旧页直接 setFormJson('') 渲染空白；新仓渲染层要求先归一，空串按空文档处理（弹窗空白，可观察行为一致）；归一失败经旧同款 catch 路径提示错误信息。
10. progressDetail 旧 JSON.parse(query.param) 缺参/坏参即抛错中断渲染，新仓安全解析后保持空白展示（无摘要无数据，可观察行为一致，不再中断整个应用）。
11. progressManagement 跳转 query 传整行 JSON.stringify（旧 :159-161）保留：URL 长度随行内字段增长有溢出风险（history state 可能截断），属旧契约风险，上报 Owner 裁定（legacySuspects 同步登记）。

<!-- /SECTION:result-progress -->

## 八、department-eval 组（MutualEvaluation / SelfEvaluation / DepartmentScoring）

<!-- SECTION:department-eval -->

#### 迁移说明（department-eval 组）

- 3 条路由在 routes.ts:147-167 已由地基组挂占位视图，本组在既有占位文件
  MutualEvaluationView.vue / SelfEvaluationView.vue / DepartmentScoringView.vue
  **原位替换**实现（不改动地基组 routes.ts 与路由总表，避免并行分组冲突；
  任务卡描述中的 `Dept*` 前缀文件名未采用，见「与旧页差异说明」2）。
- 业务纯函数抽至 `src/modules/performance-v1/composables/departmentEvaluationPure.ts`
  （汇总装配 / 必填判定 / confirm 文案 / 等级文案 / 启用守卫判定）。
- 倒计时守卫统一复用地基组 `useCountdownGuard`（先停后启收敛，见总述十-109 行裁定）。
- types.ts 增补 4 个旧模板实际读取的字段（`evaluatedOrgName` /
  `evaluationOrgId` / `evaluatingOrgName`），纯加法，见「与旧页差异说明」3。

#### MutualEvaluation（/performance/MutualEvaluation，部门互评）

- [x] 路由契约：path `MutualEvaluation` / name `MutualEvaluation` / label 部门互评，无 props 无 query 参数｜旧 router/performance/index.js:223-230
- [x] 启用守卫：`enableDepartmentPerformance && enableDepartmentMutualEvaluation` 才渲染业务区，否则「当前未启用部门工作情况互评」+ 倒计时返回｜旧 MutualEvaluation.vue:2、115-118
- [x] 倒计时：初值 3 秒逐秒减 1、减至 0 停表并 back；离开页面停表｜旧 MutualEvaluation.vue:176-190、148-154 → useCountdownGuard
- [x] init 顺序：设置 → 待考核列表 → 已完成列表 → fillData 装配，前步异常即中止后续请求；设置未返回时按启用展示（旧 data 默认 true）｜旧 MutualEvaluation.vue:138-139、159-164
- [x] 汇总条幅三行：需考核部门/未考核部门/已考核部门，名称+（数量）｜旧 MutualEvaluation.vue:4-17
- [x] fillData 装配：未考核=evaluatedOrgList.length、已完成=completeContentList.length、需考核=两者之和；名称取行字段 `evaluatedOrgName` 以空格拼接｜旧 MutualEvaluation.vue:237-255
- [x] 待考核卡片每部门两 textarea：考核指标(criterion)/考核结果(comment)，maxlength 256、rows 3、禁拉伸｜旧 MutualEvaluation.vue:29-58
- [x] 必填校验：criterion 为 undefined/'' → error toast「考核指标为必填项， 请确认填写后再次提交」；comment 同理（仅 undefined/null/'' 算未填，空白字符不算）｜旧 MutualEvaluation.vue:197-206
- [x] 提交 confirm：join(' ') 拼接确认文案、「提示」标题 warning 型；部门名读 `evaluatedOrgName`（旧 :210 读 orgName 会显示 undefined，差异 1）｜旧 MutualEvaluation.vue:209-217
- [x] 提交体仅 `{relationId, criterion, comment}`，relationId 原样透传｜旧 MutualEvaluation.vue:218-222
- [x] 保存成功 → success toast「{部门名} 考核完成」→ 全量刷新（重走 init 四步）｜旧 MutualEvaluation.vue:224-227
- [x] 已完成部门只读卡片：考核条目/考核结果 disabled textarea maxlength 256，占位「请输入考核条目内容.../请输入考核结果...」｜旧 MutualEvaluation.vue:68-112
- [x] 两组列表相邻项之间渲染分隔线｜旧 MutualEvaluation.vue:64、110
- [x] 接口：GET `/performance/setting/getSettingsExtend`｜旧 MutualEvaluation.vue:167
- [x] 接口：GET `/performance/department/relation/getEvaluatedOrgListByEvaluatingOrgId`｜旧 MutualEvaluation.vue:193
- [x] 接口：POST `/performance/department/evaluation/saveMutualEvaluationContent`｜旧 MutualEvaluation.vue:224
- [x] 接口：GET `/performance/department/evaluation/getCompleteContent`｜旧 MutualEvaluation.vue:233

#### SelfEvaluation（/performance/SelfEvaluation，部门自评）

- [x] 路由契约：path `SelfEvaluation` / name `SelfEvaluation` / label 部门自评，无 props 无 query 参数｜旧 router/performance/index.js:231-238
- [x] 启用守卫：`enableDepartmentPerformance && enableDepartmentSelfEvaluation` 才显示建设中卡片；否则「当前未启用部门工作情况自评」+「请联系管理员确认部门考核时间安排」+ 倒计时返回｜旧 SelfEvaluation.vue:2-14、47-66
- [x] 建设中卡片：警示图标 +「部门自评功能正在建设中」+「该功能暂未开放，请耐心等待后续版本更新」｜旧 SelfEvaluation.vue:3-7
- [x] 请求并发：设置与自评列表两请求同时发出、互不 await（旧 created 未 await）｜旧 SelfEvaluation.vue:32-35
- [x] 接口：GET `/performance/setting/getSettingsExtend`｜旧 SelfEvaluation.vue:48
- [x] 接口：GET `/performance/department/relation/selfEvaluationOrgList`，调用后返回值被丢弃（旧行为原样保留，已随本组返回 legacySuspects 上报）｜旧 SelfEvaluation.vue:73-76

#### DepartmentScoring（/performance/DepartmentScoring，部门考核打分）

- [x] 路由契约：path `DepartmentScoring` / name `DepartmentScoring` / label 部门考核打分，无 props 无 query 参数｜旧 router/performance/index.js:239-246
- [x] 启用守卫：仅 `enableDepartmentPerformance` 判定；否则「当前未启用部门绩效考核打分」+ 倒计时返回｜旧 Scoring.vue:2、166-169、258-277
- [x] 请求并发：设置与打分列表两请求同时发出（旧 created 未 await）；列表加载内联完成汇总装配｜旧 Scoring.vue:243-246、284-308
- [x] 汇总条幅仅列表态显示（打分态隐藏）：需考核打分部门/未完成考核打分部门/已完成考核打分部门，名称+（数量）｜旧 Scoring.vue:3-18、78
- [x] 装配规则：总数量=len；逐行按 `markScoreId` 真值分流已完成/未完成，名称取 `orgName` 空格拼接｜旧 Scoring.vue:284-308
- [x] el-table 列与宽度：部门名称 orgName(60)/考核等级(50)/工作意见(210)/考核周期 monthYear(50)/操作(50)，stripe border｜旧 Scoring.vue:20-75
- [x] 等级文案：markLevel 真值时按页面本地 levelOption（0优秀/1良好/2合格/3需改进）Number 比对显示、无匹配显示空；markLevel 假值显示「待考核」（含数字 0 因 falsy 显示「待考核」的旧行为）｜旧 Scoring.vue:37-44
- [x] 工作意见/考核周期列：有值显示原值、空显示「待考核」｜旧 Scoring.vue:48-67
- [x] 操作列「考核」按钮（type primary size small）→ 进入打分态并拉取考评参考｜旧 Scoring.vue:70-74、310-321
- [x] 打分态头部：「打分部门：{orgName}」+ 取消/保存按钮｜旧 Scoring.vue:83-91
- [x] markLevel 单选用页面本地 levelOption（不带系数；与 performance-shared `DEPARTMENT_LEVEL_OPTIONS`（带系数）两套并存，差异 4）｜旧 Scoring.vue:100-103、221-226
- [x] note textarea maxlength 2048、rows 5、占位「请批示工作意见...」｜旧 Scoring.vue:105-120
- [x] curScoringOrg 直接引用列表行对象：等级/备注编辑直接落在行上，取消不回滚已编辑值（旧行为保留，已随本组返回 legacySuspects 上报）｜旧 Scoring.vue:319、323-326
- [x] 保存：`saveDepartmentScore` 提交整行对象（orgId/orgName/monthYear/markScoreId/markLevel/note 及接口返回的其余字段原样带上）；**未选等级无校验可直接提交**（旧行为保留，差异 5）｜旧 Scoring.vue:328-335
- [x] 保存成功 → success toast「完成考核打分！」→ 清 curScoringOrg 回列表态 → 重新加载列表；保存失败无提示、停留打分态（旧 .then 无 catch）｜旧 Scoring.vue:329-334
- [x] 考评部门参考区：逐条显示考评部门 `evaluatingOrgName`、考核条目/考核结果 disabled textarea（占位「请输入考核条目内容.../请输入考核结果...」）｜旧 Scoring.vue:124-160
- [x] 接口：GET `/performance/setting/getSettingsExtend`｜旧 Scoring.vue:259
- [x] 接口：GET `/performance/department/score/getAllEvaluatedOrgList`｜旧 Scoring.vue:286
- [x] 接口：POST `/performance/department/evaluation/getEvaluationContentByOrgId`，body `{evaluatedOrgId}`｜旧 Scoring.vue:312-315
- [x] 接口：POST `/performance/department/score/saveDepartmentScore`，body 整行对象｜旧 Scoring.vue:329

#### 导出/打印

- [x] 三页均无导出/打印功能（旧源码无相关调用，全文件核对 MutualEvaluation.vue 299 行 / SelfEvaluation.vue 140 行 / Scoring.vue 370 行）

#### 与旧页差异说明

1. **confirm/成功 toast 部门名字段修正**：旧 MutualEvaluation.vue:210/:225 拼接文案读
   `org.orgName`，而两列表行实际字段为 `evaluatedOrgName`（:25/:72/:248/:252），
   旧可观察行为会拼出「undefined」；新实现改读 `evaluatedOrgName` 消除 undefined，
   已随本组返回的 legacySuspects 上报，待 Owner 裁定。
2. **视图文件名**：沿用 routes.ts 与路由总表已注册的 MutualEvaluationView.vue /
   SelfEvaluationView.vue / DepartmentScoringView.vue；任务卡描述的
   `DeptMutualEvaluationView.vue`/`DeptSelfEvaluationView.vue` 前缀名未采用
   （避免并行分组下改动地基组 routes.ts 与路由总表）。
3. **types.ts 字段增补（纯加法）**：`EvaluatedOrgItem.evaluatedOrgName`（旧
   MutualEvaluation.vue:25/:248）、`CompleteContentItem.evaluatedOrgName`（旧
   :72/:252）、`EvaluationContentItem.evaluationOrgId/evaluatingOrgName`（旧
   Scoring.vue:125/:129）——旧模板实际读取的字段补进类型，接口契约零改动。
4. **两套部门等级选项并存**：页面本地 0-3 等级选项不带系数（旧 Scoring.vue:221-226），
   与 performance-shared `DEPARTMENT_LEVEL_OPTIONS`（带系数，旧 shared 同名常量本就并存）
   保持两套并存，页面语义按旧不带系数。
5. **未选等级可提交**：旧 Scoring.vue:328-335 保存前无任何校验，markLevel 空也能
   提交整行；按旧保留不加校验，已随本组返回的 legacySuspects 上报，待 Owner 裁定。
6. **样式令牌映射（D18）**：旧 bootstrap `text-primary/danger/success` →
   `--blue/--red/--green`；旧灰阶 `#495057/#909399/#C0C4CC/#E6A23C` →
   `--perf-muted-title/--perf-neutral-text/--perf-empty-icon/--perf-warning-hint`；
   边框/背景 → `--line/--bg/--card`；布局结构（条幅三行/卡片/表格列宽）与旧一致。

<!-- /SECTION:department-eval -->

## 九、LI 落实注记

> 三项已裁定项在对应分组完成迁移后，由终检在此逐条给出落实证据（新文件:行 + 验证命令）。

### LI-119（ag-grid 改 el-table、导出改 Blob 鉴权下载）

- [x] ResultSummaryView 由 el-table 承接：`src/modules/performance-v1/views/ResultSummaryView.vue:24-34`（`<!-- LI-119/D6.6：ag-grid → el-table，本地排序，无分页 -->` + `<el-table :height="600" border>`），列定义经 `composables/summaryPure.ts` 从 performance-shared 的 getSummaryColumnDefs 转换（含薪酬列显隐与等级制切换，单测覆盖）。
- [x] 3 处导出全部改 Blob 鉴权下载（token 走请求头不走 query）：`src/api/performance-v1/result.ts:88`（exportSummaryByOrg → /performance/result/exportSummaryByOrg）、`:107`（downloadEmployeeMonthlyPerformance）、`:123`（downloadEmployeeAnnualPerformance），均复用 src/core/http 既有 Blob 下载；调用点 `ResultSummaryView.vue` 与 `SubordinatePerformanceResultView.vue`，query 参数 {orgId,monthYear?}/{year,month}/{year} 与旧一致；单测断言"导出走 Blob 鉴权而非 window.open（LI-119，旧 :189-203）"。

### LI-046（等级 int 回填 String(grade)、提交 Number(grade)）

- [x] 填报页：回填 `src/modules/performance-v1/composables/my-report/myReportFormData.ts:52-57`（backfillGradeAsString，对照旧 Report.vue:504-507）；提交 `composables/my-report/myReportValidation.ts:80`（`performance_evaluation_grade: Number(evaluationGrade)`，对照旧 :1046）。往返单测锁定（my-report 分节"LI-046 String-Number 往返"项）。
- [x] 考核结果详情页：`src/modules/performance-v1/composables/assessmentResultPure.ts:259`（`parsedData.performance_evaluation_grade = String(grade)`，对照旧 EmployeeAssessmentResult.vue:537-544）。

### LI-048（getForm code=-1 显式单分支处理）

- [x] api 层：`src/api/performance-v1/form-builder.ts` getForm 以 skipInterceptor 承接"无 code 字段"契约，返回联合类型（裸 formJson | {code:-1}）并导出判别辅助，契约零改动。
- [x] 页面侧：`src/modules/performance-v1/composables/form-editor/useFormDesigner.ts` 显式三分支——code=-1 视为无模板（展示空结构，不弹错）、裸 formJson 装载、网络错误单独 catch 仅提示；不再渲染错误响应体，不重复 restoreTemplateType（等价恢复逻辑仅 `:103-109` 一处，对照旧 FormDesigner.vue:34-43）。旧 then/catch 双分支重复调用形态消除，单测覆盖三分支与 saveForm 清理规则（null/''/0）。

## 十、新发现旧系统疑似问题（上报 Owner 裁定）

> 只登记不擅改；由地基组预填本卡已发现项，各组迁移中新发现请追加行。

| 编号（占位） | 旧文件:行 | 现象一句话 | 上报组 |
| --- | --- | --- | --- |
| （待 Owner 编号） | frontend/src/views/performance/resultManagement/MonthlyEvaluation.vue:261、QuarterlyEvaluation.vue:128 | 路由表 MonthlyEvaluation/QuarterlyEvaluation 仅剩 redirect（router/performance/index.js:199-214），两视图组件无任何路由挂载，其 getMonthlyPerformanceResult/getQuarterPerformanceResult 调用已成死代码 | 地基 |
| （待 Owner 编号） | frontend/src/views/performance/setting/FormDesigner.vue:63-78 | loadForm 网络层 catch 分支把 err.response.data 直接 setFormJson 渲染，非 -1 错误响应体会被当作表单 JSON 灌入设计器 | 地基 |
| （待 Owner 编号） | frontend/src/views/performance/setting/EmployeeSetting.vue:397-402 | pageListByOrgId（部分权限）实返回全量数组，前端以 length 充当 total/pageSize，无真实分页 | 地基 |
| （待 Owner 编号） | frontend/src/views/performance/setting/EmployeeSetting.vue:371-378 等 5 处 | 旧 5 处 startCountdown 复制直接覆盖 intervalId，重复调用会泄漏前一个定时器（地基组 useCountdownGuard 已按"先停后启"收敛，单次进入页面可观察行为一致） | 地基 |
| （待 Owner 编号） | frontend/src/views/performance/setting/DepartmentSetting.vue:361-372 | removeEvaluatingOrgFromList 先本地 splice+evaluatingCount-- 再 POST removeRelation，无确认、无失败回滚、无整表回查，「点击即删」且失败时界面与后端不一致（新页按旧可观察行为保留；详见本表分节勾选项 L78） | settings |
| （待 Owner 编号） | frontend/src/views/performance/setting/DepartmentSetting.vue:336 | 互评启用确认文案残缺「启用后则该部门需要参与部门,…」（漏「互评」二字），已按旧文案逐字迁移（详见分节 L80） | settings |
| （待 Owner 编号） | frontend/src/views/performance/v2/shared/periodDiscoveryEntryClass.js:26 | CONFIG 路径表仅登记 settings/general，经别名 /performance/GeneralSettings 访问时周期发现不带 entryClass（退化为后端 COMPAT），与主路径行为不一致（新仓原样保留；详见分节 L137） | settings |
| （待 Owner 编号） | frontend/src/views/performance/subordinatePerformanceMangement/Result.vue:628-637 | 月度数据为 string 业务提示时统计四项（平均/中位/最高/最低）不清空，统计条保留上月陈旧值（新页按旧保留并以单测锁定；详见分节 L288） | subordinate |
| （待 Owner 编号） | frontend/src/views/performance/subordinatePerformanceMangement/Result.vue:480-488（配合模板 :103-104） | 「显示分数/显示员工信息」v-model 与 @change 处理器二次取反，勾选即被取复位、两开关功能失效（已核实 element-plus checkbox 事件顺序与旧 bootstrap-vue 一致，新页同构保留；详见分节 L291） | subordinate |
| （待 Owner 编号） | frontend/src/views/performance/subordinatePerformanceMangement/Result.vue:536-543、:851-856 | 年度+统计图表视图下切换年份：changeDate 与 nextTick drawAnnual 连发两次年度请求，两次并发响应向同一数组 push，员工行与折线序列翻倍（新实现保持同构调用序列按旧保留，待裁定；详见分节差异说明 9/L318） | subordinate |
| （待 Owner 编号） | frontend/src/views/performance/progressManagement/Index.vue:159-161 | 「查看」跳转把整行 JSON.stringify 塞入 query.param，行字段多时 URL/history 长度溢出风险（新仓契约原样保留，是否改 id 传参待裁定；详见分节差异说明 11/L486） | result-progress |
| （待 Owner 编号） | frontend/src/views/performance/departmentEvaluation/MutualEvaluation.vue:210、:225 | 提交 confirm 文案与成功 toast 拼接部门名读 org.orgName 而数据行字段为 evaluatedOrgName（:25/:72/:248/:252），旧可观察行为显示「undefined」；新实现改读 evaluatedOrgName 消除（可观察行为差异，待 Owner 按 D17.1 确认接纳；详见分节差异说明 1/L564-567） | department-eval |
| （待 Owner 编号） | frontend/src/views/performance/departmentEvaluation/Scoring.vue:328-335 | saveMarkData 无任何校验，未选考核等级（markLevel 空）可直接提交整行（新页按旧行为保留不加校验，待裁定；详见分节差异说明 5/L579-580） | department-eval |
