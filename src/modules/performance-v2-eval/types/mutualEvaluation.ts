/**
 * 绩效 V2 部门互评视图模型类型（任务卡 T-0039）
 *
 * 按旧 mutualEvaluationModel.js 解析器的最小必要面定义（不过度建模）：
 * parseMutualEvaluationsData 把服务端权威投影归一化为批次/卡片视图行；
 * 页面行内编辑与脏标记以 evaluatedOrgId 为键挂映射。其余元数据不进入本
 * 模块——客户端绝不推导任何系数/合计/完成度（服务端投影权威）。
 */

import type { PeriodIdentity } from '@/modules/performance-shared'
import type { MutualCardSaveBody, MutualSubmitBody } from '@/api/performance-v2-eval'

/** 评定等级选项（服务端投影原样展示；coefficient 解析时统一 String 化） */
export interface MutualGradeOption {
  code: string
  name: string
  coefficient: string
  description: string
}

/** 卡片行内编辑（等级+评语两字段；服务端 currentDraft 的本地工作副本） */
export interface MutualCardEdit {
  levelCode: string
  comment: string
}

/** 行内编辑映射：evaluatedOrgId → 编辑 */
export type MutualCardEditMap = Record<number, MutualCardEdit>

/** 脏标记映射：evaluatedOrgId → 是否存在未保存修改（键经 Object.keys 迭代为字符串） */
export type MutualDirtyMap = Record<string, boolean>

/** 解析后的互评卡片（服务端投影权威；cardVersion 是 PUT expectedVersion 唯一来源） */
export interface MutualCardView {
  evaluatedOrgId: number
  evaluatedOrgName: string
  itemId: number
  cardVersion: number
  itemVersion: number | null
  state: string
  currentDraft: MutualCardEdit | null
  gradeOptions: MutualGradeOption[]
}

/** 解析后的互评批次（batchVersion 是 POST 提交 expectedVersion 唯一来源） */
export interface MutualBatchView {
  evaluatingOrgId: number
  evaluatingOrgName: string
  batchId: number
  batchVersion: number
  batchState: string
  stageState: string
  departmentCompletionState: string
  cards: MutualCardView[]
}

/** GET /mutual/evaluations 解析结果（period 仅做周期标识校验，不参与写请求构造） */
export interface MutualEvaluationsParsed {
  period: PeriodIdentity | null
  batches: MutualBatchView[]
}

/** 冻结的未知结果命令（同 body + 同 Idempotency-Key 重放，绝不换键换体） */
export type MutualUnknownCommand =
  | { action: 'save'; evaluatedOrgId: number; body: MutualCardSaveBody; key: string }
  | { action: 'submit'; batchId: number; body: MutualSubmitBody; key: string }
