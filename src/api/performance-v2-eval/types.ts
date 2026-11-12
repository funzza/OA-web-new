/**
 * 绩效 V2 考评链路接口类型（任务卡 T-0039）
 *
 * 响应面按旧 model 解析代码的最小必要面定义（不过度建模）：显式声明页面
 * 真实消费的契约字段，其余元数据经索引签名透传，不收敛旧响应结构。
 *
 * 口径说明：新 core http 成功路径解包 Result.data（src/core/http/instance.ts:228），
 * 下方各 Data/Envelope 类型即对应解包后的 Result.data 载荷；与旧 httpAdapter
 * 「成功 resolve 完整 Result、页面读 envelope.data.X」经本层解包等价承接。
 * 业务失败仍按 preserveResultError 语义以 BusinessError(raw=Result) reject，
 * reasonCode 分类经 performance-shared/resultReasons 消费 raw。
 *
 * 本文件承载共享基础类型与员工自助面（填报/评分/异议/个人结果）；
 * 部门结果族类型（互评/最终评定/正式结果/历史/撤回）见 deptResultTypes.ts。
 */

import type { OaRequestOptions } from '@/core/http'

/** V2 请求选项：在 OaRequestOptions 之上交叉补充自定义请求头（如幂等键） */
export interface V2RequestOptions extends OaRequestOptions {
  /** 附加请求头。提交类命令传 { 'Idempotency-Key': key }；预览类接口禁带 */
  headers?: Record<string, string>
}

/** 考核周期身份：periodType + periodKey 双键唯一确定一个考核周期 */
export interface PerfV2Period {
  periodType: string
  periodKey: string
}

/** 旧 httpAdapter 的完整 Result 形状（仅 discoverPeriods 回包需要携带 .data） */
export interface PerfV2ResultEnvelope<T> {
  code: number
  message?: string
  requestId?: string
  data: T
}

/** discover items 项：周期身份 + 服务端周期元数据（与 performance-shared 结构一致） */
export interface PerfV2DiscoveredPeriod {
  periodType: string
  periodKey: string
  label?: string
  periodStatus?: string
  windowStarted?: boolean
  configWritable?: boolean
  [key: string]: unknown
}

/** GET /periods/discover 的 data 形状（无游标/分页协议，items + serverDefault） */
export interface PerfV2DiscoveryData {
  items: PerfV2DiscoveredPeriod[]
  serverDefault: PerfV2DiscoveredPeriod | null
}

/** discoverPeriods 回包：最小 Result 形状，供 T-0035 parsePeriodDiscovery 消费 */
export type PerfV2DiscoveryResult = PerfV2ResultEnvelope<PerfV2DiscoveryData>

/** V2 列表分页负载 data 面（targets / final-results / withdrawal-targets，断言器消费字段） */
export interface PerfV2PagedData<T> {
  items: T[]
  total?: number
  page?: number
  pageSize?: number
  hasNext?: boolean
  [key: string]: unknown
}

/** 无负载命令的应答载荷（保存/提交/撤回执行等，页面只消费失败分类） */
export type PerfV2CommandData = Record<string, unknown>

/* ---------------------------------------------------------------- 考核表公共面 */

/** 考核表模板快照（selfFormModel.js:63 消费 templateSnapshot.document） */
export interface PerfV2TemplateSnapshot {
  document?: unknown
  [key: string]: unknown
}

/** 自评/草稿内容 KPI 项（selfFormModel.js:163-190 与 evaluatorScoreModel.js:769-781） */
export interface PerfV2ContentKpiItem {
  key?: string
  score?: number | null
  completion?: string | null
  remark?: string | null
  [key: string]: unknown
}

/** selfContent：上次权威自评内容（selfFormModel.js:167-178,260-264） */
export interface PerfV2SelfContent {
  kpiItems?: PerfV2ContentKpiItem[]
  bonus?: number | null
  bonusReason?: string | null
  deduction?: number | null
  deductionReason?: string | null
  [key: string]: unknown
}

/** computedScore：服务端计算得分（selfFormModel.js:180-185） */
export interface PerfV2ComputedScore {
  bonus?: number | null
  deduction?: number | null
  kpiScore?: number | null
  totalScore?: number | null
  [key: string]: unknown
}

/** 表单根记录：version 是唯一 expectedVersion 来源（selfFormModel.js:225,232,243） */
export interface PerfV2FormRow {
  version: number
  templateVersion: number
  [key: string]: unknown
}

/* ---------------------------------------------------------------- 自助填报 */

/** GET /forms/me/entries 待办/历史条目（selfFormEntries.js:28-39 markEntry 字段面） */
export interface SelfFormEntry {
  periodType: string
  periodKey: string
  formId: number | null
  state: string
  selfReportDeadlineAt: string | null
  hardLockAt: string | null
  readOnlyReason: string
  [key: string]: unknown
}

/** GET /forms/me/entries data 面（selfFormEntries.js:9-14：pending/history/issues 三列表） */
export interface SelfFormEntriesData {
  pending: SelfFormEntry[]
  history: SelfFormEntry[]
  issues: unknown[]
  [key: string]: unknown
}

/** GET /forms/me data 面（selfFormApi.js:22-23 JSDoc：form + templateSnapshot + selfContent + computedScore） */
export interface SelfFormEnvelope {
  form?: PerfV2FormRow
  templateSnapshot?: PerfV2TemplateSnapshot
  selfContent?: PerfV2SelfContent
  computedScore?: PerfV2ComputedScore
  [key: string]: unknown
}

/** PUT /forms/me/self 冻结负载（selfFormModel.js:213-232 buildSaveBody） */
export interface SelfFormSaveBody {
  period: PerfV2Period
  templateVersion: number
  kpiItems: Array<{ key: string; score: number | null; completion: string | null }>
  bonus: number | null
  bonusReason: string | null
  deduction: number | null
  deductionReason: string | null
  remark: string | null
  expectedVersion: number
}

/** POST /forms/me/self/submit 冻结负载：无表单内容，confirm 恒为 true（selfFormModel.js:236-246） */
export interface SelfFormSubmitBody {
  period: PerfV2Period
  expectedVersion: number
  confirm: true
}

/* ---------------------------------------------------------------- 考核人评分 */

/** GET /scores/assignments 列表项（evaluatorScoreModel.js:238-266 逐字段判定面） */
export interface ScoreAssignmentItem {
  staffId: number
  staffName?: string
  employeeFormState?: string
  employeeSubmittedAt?: string | null
  scoreCopyId: number
  status: string
  expectedVersion: number
  requiredForCurrentSubmission: boolean
  employeeSelfScoreTotal?: unknown
  myScoreTotal?: unknown
  personalResultState?: string
  personalCoefficient?: unknown
  personalGrade?: unknown
  [key: string]: unknown
}

/** GET /scores/assignments data 面（evaluatorScoreModel.js:228-272；版本为十进制文本绝不转 Number） */
export interface ScoreAssignmentsData {
  assignmentSetVersion: string
  assignmentSetHash: string
  items: ScoreAssignmentItem[]
  [key: string]: unknown
}

/** GET /forms/{staffId}?view=EVALUATOR data 面（evaluatorScoreApi.js:54-58 JSDoc） */
export interface EvaluatorFormEnvelope {
  form?: PerfV2FormRow
  templateSnapshot?: PerfV2TemplateSnapshot
  selfContent?: PerfV2SelfContent
  selfReferenceScore?: unknown
  assignment?: unknown
  [key: string]: unknown
}

/** 评分人评分草稿内容（evaluatorScoreModel.js:769-781 buildFormData 消费面） */
export interface EvaluatorScoreDraft {
  kpiItems?: PerfV2ContentKpiItem[]
  bonus?: number | null
  bonusReason?: string | null
  deduction?: number | null
  deductionReason?: string | null
  [key: string]: unknown
}

/** GET /scores/{staffId} data 面（evaluatorScoreApi.js:78-83 JSDoc；scoreCopy.status 见 evaluatorScoreModel.js:499） */
export interface ScoreEnvelope {
  staffId?: number
  scoreCopy?: { status?: string; [key: string]: unknown } | null
  scoreVersion?: number
  templateSnapshot?: PerfV2TemplateSnapshot
  personalScheme?: unknown
  currentDraft?: EvaluatorScoreDraft | null
  selfReference?: unknown
  canRejectEmployeeForm?: boolean
  [key: string]: unknown
}

/** PUT /scores/{staffId} 冻结负载（evaluatorScoreModel.js:852-872 buildSaveBody） */
export interface EvaluatorScoreSaveBody {
  period: PerfV2Period
  kpiItems: Array<{ key: string; score: number | null; remark: string | null }>
  bonus: number | null
  bonusReason: string | null
  deduction: number | null
  deductionReason: string | null
  remark: string | null
  expectedVersion: number
}

/** POST /scores/reject 冻结负载（evaluatorScoreApi.js:126 JSDoc） */
export interface RejectScoreBody {
  period: PerfV2Period
  staffId: number
  reason: string
  expectedVersion: number
}

/** POST /scores/submissions 冻结负载：目录版本为十进制文本 + 确认子集（evaluatorScoreApi.js:152） */
export interface SubmitScoresBody {
  period: PerfV2Period
  assignmentSetVersion: string
  items: Array<{ staffId: number; scoreCopyId: number; expectedVersion: number }>
  confirm: true
}

/* ---------------------------------------------------------------- 异议处理 */

/** GET /objections 考核人投影行（objectionHandleModel.js:53-62 ITEM_ROW_FIELDS） */
export interface HandlingItemRow {
  itemId?: number
  objectionId?: number
  objectionStatus?: string
  employeeStaffId?: number
  employeeStaffName?: string
  status?: string
  itemVersion?: number
  resolutionNoteWritten?: boolean
  [key: string]: unknown
}

/** GET /objections 考核人投影 data.items：其自身再含行数组（objectionHandleModel.js:130-135） */
export interface HandlingItemsData {
  items: { items: HandlingItemRow[]; [key: string]: unknown }
  [key: string]: unknown
}

/** POST .../items/{evaluatorId} 冻结应答字段（objectionHandleModel.js:64-73 HANDLE_RESPONSE_FIELDS） */
export interface HandleObjectionData {
  itemId?: number
  objectionId?: number
  state?: string
  processedByStaffId?: number
  processedAt?: string | null
  correction?: unknown
  waitingForOtherItems?: boolean
  finalConclusion?: unknown
  [key: string]: unknown
}

/** POST .../late-resolution-note 冻结应答字段（objectionHandleModel.js:76-81 LATE_NOTE_RESPONSE_FIELDS） */
export interface LateNoteData {
  itemId?: number
  objectionId?: number
  itemVersion?: number
  lateNoteByStaffId?: number
  lateNotedAt?: string | null
  [key: string]: unknown
}

/** 更正评分内容：仅 kpiItems/bonus/deduction/remark，绝不含派生值（objectionHandleApi.js:92-99） */
export interface ObjectionCorrection {
  kpiItems: Array<{ key: string; score: number }>
  bonus: number
  deduction: number
  remark: string | null
}

/* ---------------------------------------------------------------- 个人考核结果 */

/** GET /results/me 的 currentResult 行（personalResultModel.js:255-292 消费面） */
export interface PersonalResultRow {
  resultId?: number
  status?: string
  published?: boolean
  resultVersion?: number
  resultRowVersion?: number
  evaluators?: unknown[]
  weightedRawScore?: unknown
  personalGrade?: unknown
  personalScheme?: unknown
  personalCoefficient?: unknown
  department?: unknown
  comprehensiveReference?: unknown
  publishedAt?: unknown
  confirmation?: unknown
  objections?: unknown
  actions?: unknown
  [key: string]: unknown
}

/** GET /results/me data 面（personalResultModel.js:219-236：staffId + period + currentResult） */
export interface PersonalResultData {
  staffId?: number
  period?: PerfV2Period
  currentResult?: PersonalResultRow | null
  [key: string]: unknown
}

/** GET /results/me/form-view data 面（personalResultModel.js:715-749） */
export interface ResultFormViewData {
  period?: PerfV2Period
  templateSnapshot?: PerfV2TemplateSnapshot
  selfContent?: PerfV2SelfContent
  [key: string]: unknown
}

/** GET /objections 员工投影 data 面（personalResultModel.js:589-594：objections 列表，行字段原样透传） */
export interface MyObjectionsData {
  objections: Array<Record<string, unknown>>
  [key: string]: unknown
}
