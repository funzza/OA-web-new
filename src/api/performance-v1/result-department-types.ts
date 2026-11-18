/**
 * 绩效管理 V1 接口类型定义（结果域 / 部门评估域 / 报送进度域 / 机构域）
 *
 * 由 `./types.ts` 统一重导出，保持外部导入路径 100% 兼容。
 */

import type { PageResult } from '@/types/api'

/* ============================ 结果域 result ============================ */

/** 下属考核列表查询（POST getSubordinatePerformanceAssessmentList；progressDetail 不传 performanceCycle） */
export interface SubordinateAssessmentListParams {
  evaluatorStaffId: number | string
  performanceCycle?: number | string
}

/**
 * 下属考核列表行（对照 StaffPerformance.java & PerformanceFormDto.java）。
 * 字段对照 Score.vue 模板 item.* 与 Detail.vue:137 过滤取值。
 */
export interface SubordinateAssessmentItem {
  entId?: number | string
  staffId?: number | string
  staffName?: string
  orgId?: number | string
  orgName?: string
  stationName?: string
  evaluatorStaff?: string | null
  evaluatorStaffIdList?: Array<number | string> | null
  formId?: number | string | null
  templateType?: number | string | null
  disableAssessment?: number | string | null
  performanceCycle?: number | string | null
  contentType?: number | string | null
  evaluationType?: number | string | null
  carryForwardEnabled?: number | string | null
  gradeScaleCode?: string | null
  jobLevel?: number | string | null
  employeeFormState?: number | string | null
  employeeFormFillInTime?: string | null
  leaderFormFillInTime?: string | null
  orgPerformanceScoreLevel?: number | string | null
  bindOrgPerformance?: number | string | boolean | null
  kpiScore?: number | string | null
  cpiScore?: number | string | null
  otherScore?: number | string | null
  totalScore?: number | string | null
  gradeValue?: number | string | null
  gradeName?: string | null
  gradeCoefficient?: string | null
  displayResult?: number | string | null
  performanceCoefficient?: number | string | null
  assessmentFinish?: boolean | number | string | null
  remark?: string | null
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
 * 否则为统计对象（对照 EmployeeMonthlyPerformanceGroupByExaminer.java）。
 */
export interface MonthlyPerformanceSummary {
  orgId?: number | string | null
  avgScore?: number | string | null
  maxScore?: number | string | null
  medianScore?: number | string | null
  minScore?: number | string | null
  staffNumber?: number | string | null
  employeePerformances?: MonthlyPerformanceItem[]
}

export type MonthlyPerformanceResult = string | MonthlyPerformanceSummary

/** 月度绩效明细行（严格对齐 EmployeeMonthlyPerformance.java 14 个真实字段） */
export interface MonthlyPerformanceItem {
  index?: number | string
  sortHelp?: number | string | null
  staffId?: number | string
  orgId?: number | string
  orgName?: string
  stationName?: string
  staffName?: string
  allScoreTotal?: number | string | null
  kpiScoreTotal?: number | string | null
  cpiScoreTotal?: number | string | null
  otherScoreTotal?: number | string | null
  scoreLevel?: string | null
  evaluationCoefficient?: number | string | null
  evaluationType?: number | string | null
}

/**
 * 年度绩效 data：可能是 string 业务提示，否则按员工逐行返回
 * （严格对齐 EmployeeAnnualPerformanceByExaminer.java 11 个真实字段）。
 */
export interface AnnualPerformanceItem {
  orgId?: number | string
  orgName?: string
  staffId?: number | string
  staffName?: string
  stationName?: string
  disableAssessment?: number | string | null
  evaluationType?: number | string | null
  monthlyScores?: Array<number | string | null>
  monthlyGradeNames?: Array<string | null>
  monthlyGradeCoefficients?: Array<number | string | null>
  annualAverageScore?: number | string | null
}

export type AnnualPerformanceResult = string | AnnualPerformanceItem[]

/** 员工考核结果统一分页查询参数（旧 api/performance.js:290 注释全集） */
export interface PageEmployeeAssessmentResultParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  userName?: string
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
  state?: number | string | null
  sortBy?: string
  sortOrder?: string
}

/** 员工考核结果行（对照 EmployeeAssessmentResultDto.java） */
export interface EmployeeAssessmentResultItem {
  entId?: number | string
  staffId?: number | string
  staffName?: string
  orgId?: number | string
  orgName?: string
  orgType?: number | string | null
  stationName?: string
  jobLevel?: number | string | null
  officeLocation?: string | null
  postGradeName?: string | null
  postGradeFullName?: string | null
  layerName?: string | null
  performanceCycle?: number | string | null
  contentType?: number | string | null
  evaluationType?: number | string | null
  carryForwardEnabled?: number | string | null
  disableAssessment?: number | string | null
  resultCategory?: string | number | null
  resultCategoryName?: string | null
  year?: number | string | null
  month?: number | string | null
  quarter?: number | string | null
  assessmentFinish?: boolean | number | string | null
  employeeFormState?: number | string | null
  employeeFormFillInTime?: string | null
  leaderFormFillInTime?: string | null
  voidReason?: string | null
  kpiScore?: number | string | null
  cpiScore?: number | string | null
  otherScore?: number | string | null
  totalScore?: number | string | null
  scoreLevel?: string | null
  evaluationCoefficient?: string | null
  gradeValue?: number | string | null
  gradeName?: string | null
  gradeCoefficient?: string | null
  gradeScaleCode?: string | null
  gradeScaleVersion?: number | string | null
  displayResult?: number | string | null
  displayCoefficient?: number | string | null
  remark?: string | null
}

export type EmployeeAssessmentResultPage = PageResult<EmployeeAssessmentResultItem>

/** 部门绩效成绩汇总查询（POST getSummaryByOrg） */
export interface SummaryByOrgParams {
  orgId: number | string
  monthYear?: string
}

/** 汇总行（对照 PerformanceResultSummary.java，含 evaluationType 动态列） */
export interface SummaryByOrgItem {
  index?: number | string
  staffName?: string
  orgId?: number | string
  stationName?: string
  evaluationType?: number | string | null
  performancePayStandard?: number | string | null
  performancePayReal?: number | string | null
  rewardAndPunish?: number | string | null
  kpiScore?: number | string | null
  cpiScore?: number | string | null
  otherScore?: number | string | null
  totalScore?: number | string | null
  gradeName?: string | null
  gradeCoefficient?: string | null
  displayResult?: number | string | null
  displayCoefficient?: number | string | null
  performanceCoefficient?: number | string | null
  remark?: string | null
  voidReason?: string | null
}

export type SummaryByOrgResult = SummaryByOrgItem[]

/* ============================ 部门评估域 department ============================ */

/** 部门考核关系分页参数（POST relation/pageList，对照 DepartmentEvaluationRelationController.java:56-60） */
export interface RelationPageParams {
  pageNo?: number
  pageSize?: number
}

/** 部门互评关系标签项（对照 EvaluatingOrg.java） */
export interface EvaluatingOrgRelationTag {
  relationId?: number | string
  orgId?: number | string
  orgName?: string
}

/** 可选评审部门 / 被考核部门 DTO（对照 EvaluatedOrg.java） */
export interface EvaluatedOrg {
  relationId?: number | string
  evaluatedOrgId?: number | string
  evaluatedOrgName?: string
  employeeNumber?: number | string
  headId?: number | string | null
  headName?: string
  disableSelfEvaluation?: number | string | null
  disableMutualEvaluation?: number | string | null
  disablePerformance?: number | string | null
}

/** 部门考核关系行（对照 DepartmentEvaluationRelation.java extends EvaluatedOrg） */
export interface DepartmentRelationItem {
  relationId?: number | string
  evaluatedOrgId?: number | string
  evaluatedOrgName?: string
  headId?: number | string | null
  headName?: string
  employeeNumber?: number | string
  evaluatingCount?: number | string
  disablePerformance?: number | string | null
  disableSelfEvaluation?: number | string | null
  disableMutualEvaluation?: number | string | null
  /** 旧前端 DepartmentSetting.vue:32 历史兼容读取键（后端 DTO 无此字段，仅保留类型兼容） */
  disableEvaluation?: number | string | null
  evaluatingOrgList?: EvaluatingOrgRelationTag[] | null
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

/** 互评待考核部门行（对照 EvaluatedOrg.java，含 MutualEvaluationView 行内双向绑定字段 criterion/comment） */
export interface EvaluatedOrgItem extends EvaluatedOrg {
  criterion?: string
  comment?: string
}

/** 保存部门互评内容（POST saveMutualEvaluationContent，MutualEvaluation.vue:218-222） */
export interface SaveMutualEvaluationContentParams {
  relationId: number | string
  criterion: string
  comment: string
}

/** 已完成互评内容行（GET getCompleteContent，对照 DepartmentEvaluationContent.java & OrgMutualEvaluation.java） */
export interface CompleteContentItem {
  evaluationId?: number | string
  relationId?: number | string
  evaluatedOrgId?: number | string
  evaluatedOrgName?: string
  evaluatingOrgId?: number | string
  evaluatingOrgName?: string
  criterion?: string
  comment?: string
  evaluationStaffId?: number | string
  evaluationDate?: string | null
  monthYear?: string
}

/** 部门考核打分行（GET getAllEvaluatedOrgList / POST saveDepartmentScore，对照 OrgMarkScore.java & OrgMarkExtend.java） */
export interface DepartmentScoreRow {
  markScoreId?: number | string | null
  orgId?: number | string
  orgName?: string
  markLevel?: number | string | null
  note?: string | null
  markDate?: string | null
  markStaffId?: number | string | null
  monthYear?: string | null
}

/** 按部门取互评内容（POST getEvaluationContentByOrgId） */
export interface EvaluationContentByOrgParams {
  evaluatedOrgId: number | string
}

/** 互评内容行（对照 DepartmentEvaluationContent.java & OrgMutualEvaluationMapper.xml:52-70） */
export interface EvaluationContentItem {
  evaluationId?: number | string
  relationId?: number | string
  /** 旧前端 Scoring.vue:125 `:key="content.evaluationOrgId"` 历史兼容键（后端实际未返回） */
  evaluationOrgId?: number | string
  evaluatingOrgId?: number | string
  evaluatingOrgName?: string
  evaluatingStaffId?: number | string
  evaluatingStaffName?: string
  evaluationStaffId?: number | string
  evaluationDate?: string | null
  evaluatedOrgId?: number | string
  evaluatedOrgName?: string
  criterion?: string
  comment?: string
  monthYear?: string
}

/* ============================ 报送进度域 progress ============================ */

/** 考核负责人进度查询参数（POST progress/getExaminer） */
export interface ExaminerProgressParams {
  pageNo?: number
  pageSize?: number
  orgId?: number | string
  state?: number | string
}

/** 考核负责人进度行（对照 PerformanceProgressExaminerDto.java） */
export interface ExaminerProgressItem {
  examinerId?: number | string
  examinerName?: string
  performanceEnableCount?: number | string
  monthlyCount?: number | string
  quarterlyCount?: number | string
  state?: number | string | boolean
  /** 旧前端 progressManagement/Index.vue:36 `:disabled="data.item.enableNumber == 0"` 历史兼容读取键 */
  enableNumber?: number | string | null
}

export type ExaminerProgressPage = PageResult<ExaminerProgressItem>

/* ============================ 机构域 org ============================ */

/** 机构简单行（GET /sm/org/listOrg、/sm/org/listValidOrg 的 data，对照 OrgIdAndNameDto.java） */
export interface OrgSimpleItem {
  orgId?: number | string
  orgName?: string
}
