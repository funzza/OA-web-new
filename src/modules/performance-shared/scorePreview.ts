/**
 * KPI_ADJUSTMENT_V1 冻结页面的客户端即时分数预览（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/v2/shared/scorePreview.js`（只读参照
 * 76d3468 基准，137 行，行为零改动）。预览镜像后端授权的员工自评表与
 * 考核人评分表算式（后端两 Service 计算同一事实）：
 *
 *   total = max(0, kpiTotal + bonus - deduction)
 *
 * 其中每项 KPI 分为非负整数、KPI 小计封顶 100、加分为 0~20 整数、减分为
 * 非负整数。必填输入缺失是未完成预览，绝不是零。
 *
 * 预览仅为编辑期提示。保存/提交读回的服务端计算总分始终是唯一权威数字，
 * 永不被客户端值覆盖。
 */

const BONUS_MAX = 20
const KPI_TOTAL_MAX = 100

/** 冻结整数解析：整数或 null（旧 :26-35） */
function toIntegerOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number' && isFinite(value) && Math.floor(value) === value) {
    return value
  }
  if (typeof value === 'string' && /^-?\d+$/.test(String(value).trim())) {
    return parseInt(String(value).trim(), 10)
  }
  return null
}

/** 评分表单字段值类型 */
export type ScoreFormFieldValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Array<string | number | boolean | null | undefined>
  | object

/** 评分表单数据映射 */
export type ScoreFormDataMap = Record<string, ScoreFormFieldValue>

/** computeLiveScoreTotal 入参 */
export interface LiveScoreTotalOptions {
  /** 快照的分数绑定名集合 */
  scoreKeys?: string[]
  /** 固定加减分键前缀：'self_' 或 'evaluator_' */
  keyPrefix?: string
  /** 渲染器实时数据 */
  formData?: ScoreFormDataMap | null
}

/** computeLiveScoreTotal 返回（旧 :44-49 注释口径） */
export interface LiveScoreTotalResult {
  status: 'INCOMPLETE' | 'INVALID' | 'OK'
  total: number | null
  message: string | null
  /** 仅 OK 时有意义：KPI 小计与 bonus - deduction */
  kpiTotal?: number
  adjustment?: number
}

/**
 * 当前表单数据的权威总分即时预览（旧 :51-105）。
 * - INCOMPLETE：必填输入仍缺失（total null）
 * - INVALID：输入破坏冻结边界（total null）
 * - OK：total 为预览数字，kpiTotal 为 KPI 小计，adjustment 为 bonus - deduction
 */
export function computeLiveScoreTotal(options: LiveScoreTotalOptions): LiveScoreTotalResult {
  const scoreKeys = (options && options.scoreKeys) || []
  const keyPrefix = (options && options.keyPrefix) || 'self_'
  const data = (options && options.formData) || {}
  let kpiTotal = 0
  let index: number
  let score: number | null
  let total: number

  for (index = 0; index < scoreKeys.length; index++) {
    score = toIntegerOrNull(data[scoreKeys[index]])
    if (score === null) {
      return { status: 'INCOMPLETE', total: null, message: null }
    }
    if (score < 0) {
      return { status: 'INVALID', total: null, message: '各项分数不能为负数' }
    }
    kpiTotal += score
  }
  if (kpiTotal > KPI_TOTAL_MAX) {
    return {
      status: 'INVALID',
      total: null,
      message: '各项分数合计不能超过 ' + KPI_TOTAL_MAX
    }
  }

  const bonus = toIntegerOrNull(data[keyPrefix + 'bonus_score'])
  const deduction = toIntegerOrNull(data[keyPrefix + 'deduction_score'])
  if (bonus === null || deduction === null) {
    return { status: 'INCOMPLETE', total: null, message: null }
  }
  if (bonus < 0 || bonus > BONUS_MAX) {
    return {
      status: 'INVALID',
      total: null,
      message: '加分需为 0 ~ ' + BONUS_MAX + ' 的整数'
    }
  }
  if (deduction < 0) {
    return { status: 'INVALID', total: null, message: '减分不能为负数' }
  }

  total = kpiTotal + bonus - deduction
  if (total < 0) total = 0
  return {
    status: 'OK',
    total,
    message: null,
    kpiTotal,
    adjustment: bonus - deduction
  }
}

/**
 * 单个分数输入的冻结整数解析（旧 :113-115）。
 * 校验投影共享该函数，保证分数字段以与预览完全一致的规则读取。
 */
export function parseScoreInteger(value: unknown): number | null {
  return toIntegerOrNull(value)
}

/**
 * 即时预览与最新服务端权威总分之间的如实核对提示（旧 :126-131）。
 * 服务端值永远胜出；提示仅解释可见差异。无可核对差异时返回 ''。
 */
export function reconcileScorePreview(
  previewTotal: number | null,
  serverTotal: number | null
): string {
  if (previewTotal == null || serverTotal == null) return ''
  if (Number(previewTotal) === Number(serverTotal)) return ''
  return (
    '当前总分与已保存的总分不一致（当前 ' +
    previewTotal +
    '，已保存 ' +
    serverTotal +
    '）。请核对后再继续。'
  )
}

/** 旧 default 汇总导出对象（保形） */
export const scorePreview = {
  computeLiveScoreTotal,
  parseScoreInteger,
  reconcileScorePreview
}
