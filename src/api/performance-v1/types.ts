/**
 * 绩效管理 V1 接口类型定义（任务卡 T-0037「地基」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/api/performance.js:9-466（settings / formBuilder / appraisalRelation /
 *   contentStorage / result / department / progress 七域集中定义）
 * - src/common/js/http/httpAdapter.js:20-58（httpCall.get/post 第 4 参
 *   skipInterceptor 语义：true 时 resolve 后端裸响应体）
 *
 * 口径说明：旧 httpCall.get/post resolve 完整 Result 信封（页面统一读
 * `res.data`）；新仓默认拦截器已剥信封，故本文件类型一律描述"信封内的
 * data 载荷"。行级明细未在旧页面固定读取的字段以 [key: string]: unknown 兜底，
 * 由 T-0037 后续分组按页面实现补充。
 */

import type { PageResult } from '@/types/api'

/* ============================ 通用 ============================ */

/**
 * VForm 考核表 JSON 文档。
 * 结构由旧 lib/vform VForm 设计器定义，使用前须经
 * `@/flow/dynamic-form` 的 normalizeVFormDocument 归一（任务卡约束 5）。
 */
export type PerformanceFormJson = Record<string, unknown>

/**
 * 裸响应接口（skipInterceptor=true）的"无数据"哨兵：
 * 后端对无考核表数据直接返回 `{ code: -1, ... }`，不含 code 字段时为正常
 * formJson（LI-048：getForm 须显式单分支处理，见 form-builder.ts）。
 */
export interface PerformanceMissingResult {
  code: number
  message?: string
  [key: string]: unknown
}

/* ============================ 设置域 settings ============================ */

/**
 * 考核总体设置扩展（GET /performance/setting/getSettingsExtend 的 data）。
 * 字段逐一对照旧页取值：
 * - Report.vue:334-340（enableEmployeePerformance、employeeReportDeadline、
 *   enableManagerPerformance、employeeSubmissionDeadline、managerReportDeadline）
 * - Score.vue:195-203（employeeSubmissionDeadline、managerSubmissionDeadline、
 *   enableSkipSelfEvaluationEmployee、enableSkipSelfEvaluationManager）
 * - EmployeeSetting.vue:353-356 / DepartmentSetting.vue:235-238 /
 *   MutualEvaluation.vue:168-170 / SelfEvaluation.vue:49-51 /
 *   Scoring.vue:260-261 / EmployeeConfigDetail.vue:313-317
 * - 后端 PerformanceSettings.java:21-93（字段全集）
 */
export interface PerformanceSettingsExtend {
  enableEmployeePerformance?: boolean
  enableManagerPerformance?: boolean
  enableDepartmentPerformance?: boolean
  enableDepartmentSelfEvaluation?: boolean
  enableDepartmentMutualEvaluation?: boolean
  enableSkipSelfEvaluationEmployee?: boolean
  enableSkipSelfEvaluationManager?: boolean
  employeeReportDeadline?: string
  employeeSubmissionDeadline?: string
  managerReportDeadline?: string
  managerSubmissionDeadline?: string
  [key: string]: unknown
}

/**
 * 个人考核设置（GET /performance/setting/getPersonalSetting 的 data）。
 * 无数据时后端返回空字符串（旧 Report.vue:346 `res.data != ''` 判断），
 * 故为联合类型。
 */
export interface PerformancePersonalSetting {
  performanceCycle?: number | string
  disableAssessment?: number | string
  ratingFormId?: number | string
  [key: string]: unknown
}

export type PersonalSettingResult = PerformancePersonalSetting | ''

/**
 * 目标员工考核规则（GET /performance/setting/getStaffAssessmentRule 的 data）。
 * 对照 Report.vue:1200-1207、EmployeeConfigDetail.vue:324-333；
 * gradeScaleCode 为 null/空时前端回落 DEFAULT_GRADE（旧 api/performance.js:69）。
 */
export interface StaffAssessmentRule {
  contentType?: number | string
  evaluationType?: number | string
  carryForwardEnabled?: number | string
  performanceCycle?: number | string
  gradeScaleCode?: string | null
  [key: string]: unknown
}

/** 保存目标员工考核规则请求体（POST setEmployeeAssessmentRule，旧 api/performance.js:78） */
export interface SetEmployeeAssessmentRuleParams {
  staffId: number | string
  contentType: number | string
  evaluationType: number | string
  carryForwardEnabled: number | string
  /** 三值语义：undefined=不修改；''=清除回 DEFAULT_GRADE；非空=设置新值 */
  gradeScaleCode?: string
  [key: string]: unknown
}

/** 启用/停用员工考核（POST toggleStaffAssessment，status '0' 启用 / '1' 停用） */
export interface ToggleStaffAssessmentParams {
  staffId: number | string
  status: '0' | '1'
}

/** 切换员工考核周期（GET setStaffPerformancePeriod，period 0 月度 / 1 季度） */
export interface SetStaffPerformancePeriodParams {
  staffId: number | string
  period: number | string
}

/** 部门考核/自评/互评状态切换请求体（state 0 启用 / 1 停用） */
export interface SetDeptStateByOrgParams {
  orgId: number | string
  state: number | string
}

/** 设置考核人（POST /performance/appraisalRelation/setEvaluatorStaff） */
export interface SetEvaluatorStaffParams {
  assessedStaffId: number | string
  evaluatorStaffId: number | string
}

/* ============================ 表单构建器域 formBuilder ============================ */

/** 员工考核配置分页查询参数（旧 api/performance.js:119/128 与 EmployeeSetting.vue paramData） */
export interface FormBuilderPageParams {
  pageNo?: number
  pageSize?: number
  userName?: string
  orgId?: number | string
  configured?: number | string
  disableAssessment?: number | string
  performanceCycle?: number | string
  contentType?: number | string
  evaluationType?: number | string
  jobLevel?: number | string
  [key: string]: unknown
}

/**
 * 员工考核配置列表行。
 * 字段对照 EmployeeSetting.vue:247-259（fields 列定义）、
 * EmployeeConfigDetail.vue:429-456（行内操作取值）与
 * Score.vue 模板 item.*（bindOrgPerformance 等）。
 */
export interface EmployeeAssessmentConfigItem {
  staffId?: number | string
  staffName?: string
  orgId?: number | string
  orgName?: string
  stationName?: string
  jobLevel?: number | string
  performanceCycle?: number | string
  contentType?: number | string
  evaluationType?: number | string
  carryForwardEnabled?: number | string
  formId?: number | string
  evaluatorStaff?: string
  disableAssessment?: number | string
  employeeFormState?: number | string
  employeeFormFillInTime?: string
  leaderFormFillInTime?: string
  orgPerformanceScoreLevel?: number | string
  bindOrgPerformance?: number | string
  [key: string]: unknown
}

/** pageList 返回（管理端标准分页结构，EmployeeSetting.vue:404-410 `res.data.list`） */
export type FormBuilderPageResult = PageResult<EmployeeAssessmentConfigItem>

/**
 * pageListByOrgId 返回：部分权限接口实为全量数组而非分页结构，
 * 旧页以 `res.data.length` 充当 total（EmployeeSetting.vue:397-402，行为原样保留）。
 */
export type FormBuilderListByOrgResult = EmployeeAssessmentConfigItem[]

/** getForm / getJson 裸响应联合：正常为 formJson，无数据为 { code: -1 }（LI-048） */
export type FormBuilderFormResult = PerformanceFormJson | PerformanceMissingResult

/** getTemplateTypeByStaffId 裸响应（FormDesigner.vue:35-39：code !== -1 时取 data） */
export interface TemplateTypeResult {
  code: number
  data?: number | string
  message?: string
  [key: string]: unknown
}

/** 模板拉取参数（UMD loadTemplate payload.params，FormDesigner.vue:94-95 原样转发） */
export interface FormTemplateLoadParams {
  staffId?: number | string
  toStaffId?: number | string
  entId?: number | string
  templateType?: number | string
  [key: string]: unknown
}

/** 按员工拉取指定考核表参数（getFormJsonByFormId） */
export interface FormJsonByFormIdParams {
  staffId?: number | string
  entId?: number | string
  formId?: number | string
  [key: string]: unknown
}

/** 保存考核表请求体（saveForm 裸 POST；FormDesigner.vue:108-118 原样转发 UMD saveForm payload） */
export interface FormBuilderSavePayload {
  formJson?: unknown
  templateType?: number | string | null
  formId?: number | string | null
  [key: string]: unknown
}

/* ============================ 内容存储域 contentStorage ============================ */

/** 保存员工填报数据（POST saveEmployeeReport，Report.vue:766-779 param） */
export interface SaveEmployeeReportParams {
  employeeReportData: Record<string, unknown>
  staffId: number | string
  [key: string]: unknown
}

/** 领导打分提交（POST marking，Report.vue:1008-1017 param） */
export interface MarkingParams {
  leadFormData: Record<string, unknown>
  staffId: number | string
  [key: string]: unknown
}

/** 驳回员工填报（POST refusal） */
export interface RefusalParams {
  staffId: number | string
  refusalNote: string
  [key: string]: unknown
}

/**
 * 员工当期填报数据（POST getEmployeeEvaluationData 的 data）：
 * JSON 字符串（Report.vue:485-489 `JSON.parse(res.data)`），无数据为 ''/null。
 */
export type EmployeeEvaluationDataResult = string | null

/** 关联部门绩效（POST bindOrgPerformance；蛇形参数名后端契约，原样保留） */
export interface BindOrgPerformanceParams {
  staffId: number | string
  org_performance_coefficient: number | string
}

/** 取消关联部门绩效（POST unBindOrgPerformance；data 为提示文案，Score.vue:239） */
export interface UnBindOrgPerformanceParams {
  staffId: number | string
}

/**
 * 项目团队考核数据查询参数：
 * 月度仅传 {staffId[, month]}；季度模式旧页追加 year/quarter
 * （EmployeeAssessmentResult.vue:504-516）。
 */
export interface ProjectTeamEvaluationParams {
  staffId: number | string
  month?: number | string
  year?: number | string
  quarter?: number | string
  [key: string]: unknown
}

/** 项目团队考核数据 data：JSON 字符串（EmployeeAssessmentResult.vue:526-530），无数据为 null */
export type ProjectTeamEvaluationResult = string | null

/* ============================ 结果域 result ============================ */

/** 下属考核列表查询（POST getSubordinatePerformanceAssessmentList；progressDetail 不传 performanceCycle） */
export interface SubordinateAssessmentListParams {
  evaluatorStaffId: number | string
  performanceCycle?: number | string
  [key: string]: unknown
}

/**
 * 下属考核列表行。
 * 字段对照 Score.vue 模板 item.*（staffId/staffName/formId/disableAssessment/
 * employeeFormState/employeeFormFillInTime/leaderFormFillInTime/
 * orgPerformanceScoreLevel/bindOrgPerformance）与 Detail.vue:137 过滤取值。
 */
export interface SubordinateAssessmentItem {
  staffId?: number | string
  staffName?: string
  orgId?: number | string
  orgName?: string
  formId?: number | string
  disableAssessment?: number | string
  performanceCycle?: number | string
  contentType?: number | string
  evaluationType?: number | string
  jobLevel?: number | string
  employeeFormState?: number | string
  employeeFormFillInTime?: string
  leaderFormFillInTime?: string
  orgPerformanceScoreLevel?: number | string
  bindOrgPerformance?: number | string
  [key: string]: unknown
}

/** 检查当期是否已报送（POST checkCurrentDateSubmission） */
export interface CheckSubmissionParams {
  performanceCycle: number | string
}

/** 报送当期绩效（POST submitCurrentPeriodPerformance；data 为提示文案，Score.vue:239） */
export interface SubmitCurrentPeriodParams {
  staffSize: number | string
  performanceCycle: number | string
}

/** 考核人月度绩效查询（POST getEmployeeMonthlyPerformanceByExaminer） */
export interface ExaminerMonthlyParams {
  year: number | string
  month: number | string
}

/** 考核人年度绩效查询（POST getEmployeeYearPerformanceByExaminer） */
export interface ExaminerYearlyParams {
  year: number | string
}

/**
 * 月度绩效统计 data：可能是 string 业务提示（如"暂无数据"），
 * 否则为统计对象（Result.vue:627-640）。
 */
export interface MonthlyPerformanceSummary {
  avgScore?: number | string
  maxScore?: number | string
  medianScore?: number | string
  minScore?: number | string
  staffNumber?: number | string
  employeePerformances?: MonthlyPerformanceItem[]
  [key: string]: unknown
}

export type MonthlyPerformanceResult = string | MonthlyPerformanceSummary

/** 月度绩效明细行（Result.vue 汇总条/明细渲染） */
export interface MonthlyPerformanceItem {
  staffId?: number | string
  staffName?: string
  orgName?: string
  stationName?: string
  displayResult?: number | string
  gradeName?: string
  gradeValue?: number | string
  allScoreTotal?: number | string
  disableAssessment?: number | string
  [key: string]: unknown
}

/**
 * 年度绩效 data：可能是 string 业务提示，否则按员工逐行返回
 * （Result.vue:677-700，含 monthlyScores 月度数组与等级制字段）。
 */
export interface AnnualPerformanceItem {
  staffId?: number | string
  staffName?: string
  orgName?: string
  stationName?: string
  evaluationType?: number | string
  monthlyScores?: (number | string)[]
  annualAverageScore?: number | string
  gradeName?: string
  gradeValue?: number | string
  [key: string]: unknown
}

export type AnnualPerformanceResult = string | AnnualPerformanceItem[]

/** 员工考核结果统一分页查询参数（旧 api/performance.js:290 注释全集） */
export interface PageEmployeeAssessmentResultParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  orgId?: number | string
  performanceCycle?: number | string
  contentType?: number | string
  evaluationType?: number | string
  jobLevel?: number | string
  resultCategory?: number | string
  workLocationType?: number | string
  year?: number | string
  month?: number | string
  quarter?: number | string
  assessmentFinish?: number | string
  sortBy?: string
  sortOrder?: string
  [key: string]: unknown
}

/** 员工考核结果行（EmployeeAssessmentResult.vue resultList 渲染） */
export interface EmployeeAssessmentResultItem {
  staffId?: number | string
  staffName?: string
  orgId?: number | string
  orgName?: string
  performanceCycle?: number | string
  contentType?: number | string
  evaluationType?: number | string
  jobLevel?: number | string
  year?: number | string
  month?: number | string
  quarter?: number | string
  [key: string]: unknown
}

export type EmployeeAssessmentResultPage = PageResult<EmployeeAssessmentResultItem>

/** 部门绩效成绩汇总查询（POST getSummaryByOrg） */
export interface SummaryByOrgParams {
  orgId: number | string
  monthYear?: string
  [key: string]: unknown
}

/** 汇总行（Summary.vue tableItem 渲染，含 evaluationType 动态列） */
export interface SummaryByOrgItem {
  staffId?: number | string
  staffName?: string
  evaluationType?: number | string
  score?: number | string
  gradeName?: string
  [key: string]: unknown
}

export type SummaryByOrgResult = SummaryByOrgItem[]

/* ============================ 部门评估域 department ============================ */

/** 部门考核关系分页参数（POST relation/pageList，DepartmentSetting.vue:258-264） */
export interface RelationPageParams {
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 部门考核关系行（DepartmentSetting.vue 模板 data.item.*） */
export interface DepartmentRelationItem {
  relationId?: number | string
  evaluatedOrgId?: number | string
  evaluatedOrgName?: string
  disablePerformance?: number | string
  disableSelfEvaluation?: number | string
  disableMutualEvaluation?: number | string
  disableEvaluation?: number | string
  [key: string]: unknown
}

export type RelationPageResult = PageResult<DepartmentRelationItem>

/** 移除部门评审关系（POST removeRelation） */
export interface RemoveRelationParams {
  relationId: number | string
}

/** 可选评审部门查询（POST getOptionalList） */
export interface OptionalOrgListParams {
  evaluatedOrgId: number | string
}

/** 设置部门互评关系（POST setMutualEvaluationRelation） */
export interface SetMutualEvaluationRelationParams {
  evaluatedOrgId: number | string
  evaluatingOrgIdList: (number | string)[]
}

/**
 * 互评/自评部门行（getEvaluatedOrgListByEvaluatingOrgId /
 * selfEvaluationOrgList 的 data）：
 * MutualEvaluation.vue:193-195 / SelfEvaluation.vue:74-76 与模板 org.*；
 * evaluatedOrgName 为旧模板/装配实际读取字段（MutualEvaluation.vue:25/:248）。
 */
export interface EvaluatedOrgItem {
  relationId?: number | string
  orgId?: number | string
  orgName?: string
  evaluatedOrgName?: string
  criterion?: string
  comment?: string
  [key: string]: unknown
}

/** 保存部门互评内容（POST saveMutualEvaluationContent，MutualEvaluation.vue:218-222） */
export interface SaveMutualEvaluationContentParams {
  relationId: number | string
  criterion: string
  comment: string
}

/**
 * 已完成互评内容行（GET getCompleteContent，MutualEvaluation.vue:233-235；
 * evaluatedOrgName 为旧模板/装配实际读取字段：MutualEvaluation.vue:72/:252-253）。
 */
export interface CompleteContentItem {
  orgId?: number | string
  orgName?: string
  evaluatedOrgName?: string
  criterion?: string
  comment?: string
  [key: string]: unknown
}

/**
 * 部门考核打分行（GET getAllEvaluatedOrgList / POST saveDepartmentScore）：
 * saveDepartmentScore 请求体为整行对象原样提交（Scoring.vue:329
 * `this.httpCall.post(..., this.curScoringOrg)`），保留旧整行提交语义。
 */
export interface DepartmentScoreRow {
  orgId?: number | string
  orgName?: string
  monthYear?: string
  markScoreId?: number | string
  markLevel?: number | string
  note?: string
  [key: string]: unknown
}

/** 按部门取互评内容（POST getEvaluationContentByOrgId，Scoring.vue:309-315 旧页面直连） */
export interface EvaluationContentByOrgParams {
  evaluatedOrgId: number | string
}

/**
 * 互评内容行（Scoring.vue 模板 content.criterion / content.comment；
 * evaluationOrgId/evaluatingOrgName 为旧模板实际读取字段：
 * Scoring.vue:125 列表 key / :129 考评部门名）。
 */
export interface EvaluationContentItem {
  evaluationOrgId?: number | string
  evaluatingOrgName?: string
  criterion?: string
  comment?: string
  [key: string]: unknown
}

/* ============================ 报送进度域 progress ============================ */

/** 考核负责人进度查询参数（POST progress/getExaminer，progressManagement/Index.vue orgParamData） */
export interface ExaminerProgressParams {
  pageNo?: number
  pageSize?: number
  orgId?: number | string
  state?: number | string
  [key: string]: unknown
}

/** 考核负责人进度行（Detail.vue:122-128 assemblyParameter 取值） */
export interface ExaminerProgressItem {
  examinerId?: number | string
  examinerName?: string
  subordinateCount?: number | string
  performanceEnableCount?: number | string
  state?: number | string
  [key: string]: unknown
}

export type ExaminerProgressPage = PageResult<ExaminerProgressItem>

/* ============================ 机构域 org ============================ */

/** 机构简单行（GET /sm/org/listOrg、/sm/org/listValidOrg 的 data） */
export interface OrgSimpleItem {
  orgId?: number | string
  orgName?: string
  [key: string]: unknown
}
