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
 * data 载荷"，字段对照后端 DTO/Entity 与旧页面真实读取形态收敛声明。
 */

import type { VFormFormConfig, VFormWidget } from '@/flow/dynamic-form'
import type { PageResult } from '@/types/api'

export * from './result-department-types'

/* ============================ 通用 ============================ */

/** 绩效填报/打分表单字段值类型 */
export type EvaluationFormFieldValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Array<string | number | boolean | null | undefined>
  | object

/** 绩效填报/打分表单数据字典 */
export type EvaluationFormDataMap = Record<string, EvaluationFormFieldValue>

/**
 * VForm 考核表 JSON 文档或机构表单列表项。
 * 结构由旧 lib/vform VForm 设计器定义，使用前须经
 * `@/flow/dynamic-form` 的 normalizeVFormDocument 归一（任务卡约束 5）。
 */
export interface PerformanceFormJson {
  id?: number | string
  formId?: number | string
  name?: string
  formName?: string
  templateType?: number | string
  formJson?: string | PerformanceFormJson
  widgetList?: VFormWidget[]
  formConfig?: VFormFormConfig
}

/**
 * 裸响应接口（skipInterceptor=true）的"无数据"哨兵：
 * 后端对无考核表数据直接返回 `{ code: -1, ... }`，不含 code 字段时为正常
 * formJson（LI-048：getForm 须显式单分支处理，见 form-builder.ts）。
 */
export interface PerformanceMissingResult {
  code: number
  message?: string
  data?: unknown
}

/* ============================ 设置域 settings ============================ */

/**
 * 考核总体设置扩展（GET /performance/setting/getSettingsExtend 的 data）。
 * 字段逐一对照后端 PerformanceSettings.java:6-94 与 PerformanceSettingsExtend.java:13-21。
 */
export interface PerformanceSettingsExtend {
  id?: number | string
  entId?: number | string
  enableEmployeePerformance?: boolean
  enableManagerPerformance?: boolean
  enableDepartmentPerformance?: boolean
  enableDepartmentSelfEvaluation?: boolean
  enableDepartmentMutualEvaluation?: boolean
  enableSkipSelfEvaluationEmployee?: boolean
  enableSkipSelfEvaluationManager?: boolean
  employeeReportOffset?: number | string | null
  employeeSubmissionOffset?: number | string | null
  managerReportOffset?: number | string | null
  managerSubmissionOffset?: number | string | null
  departmentSelfEvaluationOffset?: number | string | null
  departmentMutualEvaluationOffset?: number | string | null
  employeeReportDeadline?: string
  employeeSubmissionDeadline?: string
  managerReportDeadline?: string
  managerSubmissionDeadline?: string
  departmentSelfEvaluationDeadline?: string
  departmentMutualEvaluationDeadline?: string
}

/**
 * 个人考核设置（GET /performance/setting/getPersonalSetting 的 data，对照 StaffPerformanceForm.java）。
 * 无数据时后端返回空字符串（旧 Report.vue:346 `res.data != ''` 判断），
 * 故为联合类型。
 */
export interface PerformancePersonalSetting {
  staffId?: number | string
  entId?: number | string | null
  ratingFormId?: number | string
  templateType?: number | string | null
  performanceCycle?: number | string
  disableAssessment?: number | string | null
  contentType?: number | string
  evaluationType?: number | string
  carryForwardEnabled?: number | string
  gradeScaleCode?: string | null
  createTime?: string | null
  modifyTime?: string | null
  createMan?: number | string | null
  modifyMan?: number | string | null
  deleteMark?: number | string | null
}

export type PersonalSettingResult = PerformancePersonalSetting | ''

/**
 * 目标员工考核规则（GET /performance/setting/getStaffAssessmentRule 的 data，对照 StaffPerformanceForm.java）。
 * 对照 Report.vue:1200-1207、EmployeeConfigDetail.vue:324-333；
 * gradeScaleCode 为 null/空时前端回落 DEFAULT_GRADE（旧 api/performance.js:69）。
 */
export interface StaffAssessmentRule {
  staffId?: number | string
  entId?: number | string | null
  ratingFormId?: number | string | null
  templateType?: number | string | null
  contentType?: number | string
  evaluationType?: number | string
  carryForwardEnabled?: number | string
  performanceCycle?: number | string
  disableAssessment?: number | string | null
  gradeScaleCode?: string | null
  createTime?: string | null
  modifyTime?: string | null
  createMan?: number | string | null
  modifyMan?: number | string | null
  deleteMark?: number | string | null
}

/** 保存目标员工考核规则请求体（POST setEmployeeAssessmentRule，旧 api/performance.js:78） */
export interface SetEmployeeAssessmentRuleParams {
  staffId: number | string
  contentType: number | string
  evaluationType: number | string
  carryForwardEnabled: number | string
  /** 三值语义：undefined=不修改；''=清除回 DEFAULT_GRADE；非空=设置新值 */
  gradeScaleCode?: string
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

/** 员工考核配置分页查询参数（对照 StaffPerformanceFormMapper.xml:64-97 与 EmployeeSetting.vue:192-203） */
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
}

/**
 * 员工考核配置列表行（对照 StaffPerformanceFormMapper.xml:24-83 与 PerformanceFormDto.java:12-35）。
 */
export interface EmployeeAssessmentConfigItem {
  entId?: number | string
  staffId?: number | string
  staffName?: string
  orgId?: number | string
  orgName?: string
  /** 对应 selectForm SQL 列别名（StaffPerformanceFormMapper.xml:31 `so.type AS orgType`）；注：PerformanceFormDto.java 暂未声明该属性 */
  orgType?: number | string | null
  stationName?: string
  jobLevel?: number | string
  performanceCycle?: number | string
  contentType?: number | string
  evaluationType?: number | string
  carryForwardEnabled?: number | string
  gradeScaleCode?: string | null
  formId?: number | string | null
  evaluatorStaff?: string | null
  /** 对应 selectForm SQL 列别名（StaffPerformanceFormMapper.xml:33 `par.evaluator_staff_id AS evaluatorStaffId`）；注：PerformanceFormDto.java 暂未声明该属性 */
  evaluatorStaffId?: number | string | null
  evaluatorStaffIdList?: Array<number | string> | null
  disableAssessment?: number | string | null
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
}

/** 模板拉取参数（UMD loadTemplate payload.params，FormDesigner.vue:94-95 原样转发） */
export interface FormTemplateLoadParams {
  staffId?: number | string
  toStaffId?: number | string
  entId?: number | string
  templateType?: number | string
  formId?: number | string
}

/** 按员工拉取指定考核表参数（getFormJsonByFormId） */
export interface FormJsonByFormIdParams {
  staffId?: number | string
  toStaffId?: number | string
  entId?: number | string
  formId?: number | string
}

/** 保存考核表请求体（saveForm 裸 POST；对照 FormBuilderController.java:200-225 与 designerDocument.ts SaveFormPayload） */
export interface FormBuilderSavePayload {
  jsonContent: string
  staffId?: number | string
  createMan?: number | string
  entId?: number | string
  templateType?: number | string | null
  formId?: number | string | null
}

/* ============================ 内容存储域 contentStorage ============================ */

/** 保存员工填报数据（POST saveEmployeeReport，Report.vue:766-779 param） */
export interface SaveEmployeeReportParams {
  employeeReportData: EvaluationFormDataMap
  staffId: number | string
  state?: number | string
}

/** 领导打分提交（POST marking，Report.vue:1008-1017 param） */
export interface MarkingParams {
  leadFormData: EvaluationFormDataMap
  staffId: number | string
}

/** 驳回员工填报（POST refusal） */
export interface RefusalParams {
  staffId: number | string
  refusalNote: string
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
}

/** 项目团队考核数据 data：JSON 字符串（EmployeeAssessmentResult.vue:526-530），无数据为 null */
export type ProjectTeamEvaluationResult = string | null
