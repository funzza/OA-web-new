/**
 * 考核总体设置页（GeneralSettings）模型纯函数（任务卡 T-0037「settings」分组）
 *
 * 移植自旧 src/views/performance/setting/generalSettingsModel.js（351 行，
 * 基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a），解析 / 组装 /
 * 校验 / 缩短检测 / 错误文案映射逐行对应，行为零改动。
 *
 * 口径适配（非业务改动）：
 * - 旧 parseSettingsResource 吃完整 Result 信封（读 result.data，旧 :141）；
 *   新仓默认拦截器已剥信封，本函数直接吃 data 载荷（V2SettingsPayload）。
 * - 旧 saveErrorText 读 error.data.reasonCode（旧 :229-230）；新仓业务失败以
 *   BusinessError 抛出，完整 Result 在 error.raw，故 saveErrorReason 同时兼容
 *   error.data 与 error.raw.data 两种形态。
 *
 * 契约要点（旧文件头注释 :1-36）：
 * - PUT 目标恒为用户所选周期，严禁回填 GET 的 effectiveFromPeriod 源周期；
 * - 四个截止字段恒为 {kind:'NTH_WORKING_DAY', n:正整数, of:'HANDLING_WINDOW'}；
 * - externalChannels 同时承载结果发布外部渠道，两个绩效渠道码至多存在其一，
 *   无关的历史项（如 'email'）原值原序保留。
 */

import type {
  V2DeadlineRule,
  V2PeriodIdentity,
  V2SettingsPayload,
  V2UpdateSettingsPayload
} from '@/api/performance-v1'

/** 结果发布外部通知渠道选项（旧 :94-103） */
export type ResultPublicationChannel = 'OFF' | 'WECHAT_TEMPLATE' | 'WECOM_APP'

/** 页面表单状态（旧 GeneralSettings.vue:248-261 form 逐字段） */
export interface GeneralSettingsForm {
  employeeEnabled: boolean
  departmentEnabled: boolean
  selfReportN: number | null
  evaluatorDeadlineN: number | null
  mutualDeadlineN: number | null
  finalDeadlineN: number | null
  /** 发布后确认天数（延期确认预留，可留空） */
  confirmWorkdays: number | string | null
  displayScale: number | string | null
  finalEvaluatorStaffId: number | string | null
  finalEvaluatorName: string
  inSiteRequired: boolean
  resultPublicationChannel: ResultPublicationChannel | string
}

/** 四个截止字段键 */
export type DeadlineFieldKey =
  'selfReportN' | 'evaluatorDeadlineN' | 'mutualDeadlineN' | 'finalDeadlineN'

/** 可空的周期身份（effectiveFromPeriod 缺省时双字段为 null，旧 :152-155） */
export interface NullablePeriodIdentity {
  periodType: string | null
  periodKey: string | null
}

/** parseSettingsResource 返回结构（旧 :147-174） */
export interface ParsedGeneralSettings {
  version: number
  period: V2PeriodIdentity | null
  effectiveFromPeriod: NullablePeriodIdentity
  externalChannels: string[]
  periodFrozen: boolean
  form: GeneralSettingsForm
}

/** 被缩短的截止字段（旧 :205-212） */
export interface ShortenedDeadlineField {
  key: DeadlineFieldKey
  label: string
  from: number | null
  to: number | null
}

/** 校验错误项（旧 :308-332） */
export interface SettingsValidationError {
  code: string
  message: string
}

/** 四个截止字段及其用户文案，按链路顺序（旧 :38-43） */
export const DEADLINE_FIELDS: ReadonlyArray<{ key: DeadlineFieldKey; label: string }> = [
  { key: 'selfReportN', label: '员工填报截止' },
  { key: 'evaluatorDeadlineN', label: '考核人报送截止' },
  { key: 'mutualDeadlineN', label: '部门互评截止' },
  { key: 'finalDeadlineN', label: '部门最终评定截止' }
]

/** 保存失败 reasonCode → 中文业务指引（旧 :45-56） */
export const SAVE_ERROR_TEXTS: Readonly<Record<string, string>> = {
  PERF_PERIOD_FROZEN:
    '考核当前处于暂停或冻结状态，本次保存未被执行；请稍后重试，或联系管理员确认周期状态',
  PERF_DEADLINE_AMEND_INVALID:
    '截止日期调整被拒绝：缩短后的时间必须晚于当前时间、早于强制锁定时间，且保持先后顺序',
  PERF_STALE_VERSION:
    '配置已被他人更新，本次保存未生效；建议重新读取最新配置后再调整，当前修改已保留',
  PERF_CONCURRENT_UPDATE: '配置正在被他人更新，本次保存未执行；请稍后重试或重新读取最新配置',
  PERF_CONFIG_CONFLICT: '配置校验未通过，请检查各项输入后重试',
  PERF_INVALID_CONFIRM_DAYS: '发布后确认天数须为正整数或留空',
  PERF_INVALID_DISPLAY_PRECISION: '系数与综合参考值显示小数位必须为 2 或 4',
  PERF_FINAL_EVALUATOR_REQUIRED: '请选择部门考核人',
  PERF_EXPECTED_VERSION_REQUIRED: '缺少配置版本号，请刷新页面后重试',
  PERF_PREFLIGHT_GLOBAL_BLOCKED:
    '该周期未通过办理前置检查（可能缺少必要配置），本次保存未被接受；请检查部门考核配置后重试'
}

/** 两个绩效结果发布渠道码，externalChannels 中至多存在其一（旧 :58-63） */
export const RESULT_PUBLICATION_CHANNEL_CODES: ReadonlyArray<string> = [
  'PERF_RESULT_WECHAT_TEMPLATE',
  'PERF_RESULT_WECOM_APP'
]

/** 版本冲突类 reasonCode：保存失败后可选重新读取（旧 GeneralSettings.vue:406） */
export const VERSION_CONFLICT_REASONS: ReadonlyArray<string> = [
  'PERF_STALE_VERSION',
  'PERF_CONCURRENT_UPDATE'
]

/** 正整数判定：非 number / 非有限 / ≤0 / 非整数一律返回 null（旧 :65-70） */
export function positiveInt(value: unknown): number | null {
  if (typeof value !== 'number' || !isFinite(value) || value <= 0 || Math.floor(value) !== value) {
    return null
  }
  return value
}

/** 组装截止规则（旧 :72-74） */
export function ruleOf(n: number | null): V2DeadlineRule {
  return { kind: 'NTH_WORKING_DAY', n: n as number, of: 'HANDLING_WINDOW' }
}

/** 解析截止规则的 N；仅认 NTH_WORKING_DAY + HANDLING_WINDOW（旧 :76-81） */
export function ruleN(rule: Partial<V2DeadlineRule> | null | undefined): number | null {
  if (!rule || rule.kind !== 'NTH_WORKING_DAY' || rule.of !== 'HANDLING_WINDOW') {
    return null
  }
  return positiveInt(rule.n)
}

/**
 * 从已保存的 externalChannels 解析结果发布外部渠道（旧 :94-103）。
 * 空列表或仅含历史项（如 ['email']）解析为 OFF；同时含两个绩效码的损坏数组
 * 确定性地解析为微信，下次保存归一回至多一个码。
 */
export function resultPublicationChannel(externalChannels: unknown): ResultPublicationChannel {
  const list: unknown[] = Array.isArray(externalChannels) ? externalChannels : []
  if (list.indexOf('PERF_RESULT_WECHAT_TEMPLATE') !== -1) {
    return 'WECHAT_TEMPLATE'
  }
  if (list.indexOf('PERF_RESULT_WECOM_APP') !== -1) {
    return 'WECOM_APP'
  }
  return 'OFF'
}

/**
 * 把渠道选择回写到渠道列表（旧 :117-127）：先移除两个绩效码的全部出现，
 * 无关项原值原序保留，再追加所选码一次；OFF 仅移除。结果不含重复，幂等。
 */
export function applyResultPublicationChannel(
  externalChannels: unknown,
  choice: unknown
): string[] {
  const source: unknown[] = Array.isArray(externalChannels) ? externalChannels : []
  const kept = source.filter(
    (code) => RESULT_PUBLICATION_CHANNEL_CODES.indexOf(code as string) === -1
  ) as string[]
  if (choice === 'WECHAT_TEMPLATE') {
    kept.push('PERF_RESULT_WECHAT_TEMPLATE')
  } else if (choice === 'WECOM_APP') {
    kept.push('PERF_RESULT_WECOM_APP')
  }
  return kept
}

/**
 * 解析 GET /settings 的 data 载荷为页面状态（旧 :140-175）。
 * period 为后端回显的请求目标身份（缺失为 null，调用方信任自己的显式请求目标）；
 * effectiveFromPeriod 为应答配置版本的来源周期（仅展示，严禁作为 PUT 目标）。
 */
export function parseSettingsResource(
  payload: V2SettingsPayload | null | undefined
): ParsedGeneralSettings {
  if (!payload || typeof payload !== 'object') {
    // 旧 :145 对空 data 取 data.version 会抛裸 TypeError 进入错误态；
    // 新实现同样 fail-closed 进入错误态，仅把技术文案换成可读提示。
    throw new Error('服务器未返回总体配置数据，请重试')
  }
  const data = payload
  const settings = data.settings || {}
  const effectiveFromPeriod = data.effectiveFromPeriod || {}
  const period = data.period
  const version = typeof data.version === 'number' ? data.version : settings.version

  return {
    version: typeof version === 'number' ? version : 0,
    period:
      period && period.periodType && period.periodKey
        ? { periodType: period.periodType, periodKey: period.periodKey }
        : null,
    effectiveFromPeriod: {
      periodType: effectiveFromPeriod.periodType || null,
      periodKey: effectiveFromPeriod.periodKey || null
    },
    externalChannels: Array.isArray(settings.externalChannels)
      ? settings.externalChannels.slice()
      : [],
    periodFrozen: data.periodFrozen === true,
    form: {
      employeeEnabled: settings.employeeEnabled === true,
      departmentEnabled: settings.departmentEnabled === true,
      selfReportN: ruleN(settings.selfReportRule),
      evaluatorDeadlineN: ruleN(settings.evaluatorDeadlineRule),
      mutualDeadlineN: ruleN(settings.mutualDeadlineRule),
      finalDeadlineN: ruleN(settings.finalDeadlineRule),
      confirmWorkdays: settings.confirmWorkdays == null ? null : settings.confirmWorkdays,
      displayScale: settings.displayScale == null ? null : settings.displayScale,
      finalEvaluatorStaffId:
        settings.finalEvaluatorStaffId == null ? null : settings.finalEvaluatorStaffId,
      finalEvaluatorName: settings.finalEvaluatorName || '',
      inSiteRequired: settings.inSiteRequired !== false,
      resultPublicationChannel: resultPublicationChannel(settings.externalChannels)
    }
  }
}

/** 两个周期身份是否指向同一周期；空或残缺身份恒不相等（旧 :181-184） */
export function samePeriodIdentity(
  a: Partial<NullablePeriodIdentity> | null | undefined,
  b: Partial<NullablePeriodIdentity> | null | undefined
): boolean {
  return Boolean(
    a &&
    b &&
    a.periodType &&
    a.periodKey &&
    a.periodType === b.periodType &&
    a.periodKey === b.periodKey
  )
}

/**
 * 相对最近一次权威读取被缩短的截止字段（旧 :199-213）。
 * baseline 缺失或基线值缺失一律不算缩短。
 */
export function shortenedDeadlineFields(
  form: GeneralSettingsForm,
  baseline: GeneralSettingsForm | null | undefined
): ShortenedDeadlineField[] {
  if (!baseline) return []
  return DEADLINE_FIELDS.filter((field) => {
    const before = positiveInt(baseline[field.key])
    const after = positiveInt(form[field.key])
    return before != null && after != null && after < before
  }).map((field) => ({
    key: field.key,
    label: field.label,
    from: baseline[field.key],
    to: form[field.key]
  }))
}

/** 取对象属性（非对象返回 undefined），供错误形态探测使用 */
function propOf(target: unknown, key: string): unknown {
  return target && typeof target === 'object' ? (target as Record<string, unknown>)[key] : undefined
}

/**
 * 提取保存失败的后端稳定原因码 data.reasonCode。
 * 兼容旧保留失败 Result（error.data，旧 :229-230）与新仓 BusinessError
 * （完整 Result 在 error.raw，其 data 携带 reasonCode）。
 */
export function saveErrorReason(error: unknown): string | null {
  const direct = propOf(propOf(error, 'data'), 'reasonCode')
  if (typeof direct === 'string' && direct) return direct
  const wrapped = propOf(propOf(propOf(error, 'raw'), 'data'), 'reasonCode')
  return typeof wrapped === 'string' && wrapped ? wrapped : null
}

/**
 * 保存失败的用户文案（旧 :228-239）：reasonCode 命中映射表则取业务文案；
 * error.message 恰为映射键时同样取表；其余（未映射原因或传输失败）回落
 * fallback，技术原文不外露到界面。
 */
export function saveErrorText(error: unknown, fallback?: string): string {
  const reason = saveErrorReason(error)
  if (reason && typeof SAVE_ERROR_TEXTS[reason] === 'string') {
    return SAVE_ERROR_TEXTS[reason]
  }
  const message = propOf(error, 'message')
  if (typeof message === 'string' && SAVE_ERROR_TEXTS[message]) {
    return SAVE_ERROR_TEXTS[message]
  }
  return fallback || '保存失败，请稍后重试'
}

/**
 * 组装完整 PUT /settings 请求体（旧 :261-285）。
 * targetPeriod 必须是用户所选目标周期（CONFIG 发现选择），严禁传 GET 的
 * effectiveFromPeriod 源周期；截止规则恒为 NTH_WORKING_DAY 形态；
 * inSiteRequired 恒 true；confirmWorkdays 缺省以显式 null 发送（不伪造默认值）。
 */
export function buildUpdatePayload(
  form: GeneralSettingsForm,
  targetPeriod: Partial<NullablePeriodIdentity> | null | undefined,
  expectedVersion: number,
  externalChannels?: unknown
): V2UpdateSettingsPayload {
  return {
    effectiveFromPeriod: {
      periodType: (targetPeriod && targetPeriod.periodType) as string,
      periodKey: (targetPeriod && targetPeriod.periodKey) as string
    },
    settings: {
      employeeEnabled: form.employeeEnabled === true,
      departmentEnabled: form.departmentEnabled === true,
      selfReportRule: ruleOf(form.selfReportN),
      evaluatorDeadlineRule: ruleOf(form.evaluatorDeadlineN),
      mutualDeadlineRule: ruleOf(form.mutualDeadlineN),
      finalDeadlineRule: ruleOf(form.finalDeadlineN),
      confirmWorkdays: form.confirmWorkdays === '' ? null : form.confirmWorkdays,
      displayScale: form.displayScale,
      finalEvaluatorStaffId: form.finalEvaluatorStaffId,
      inSiteRequired: true,
      externalChannels: applyResultPublicationChannel(
        externalChannels,
        form.resultPublicationChannel
      )
    },
    expectedVersion
  }
}

/**
 * 保存前表单校验（旧 :301-335；仅前端反馈，后端保存时权威为准）。
 * 四个截止 N 须为正整数且 填报 ≤ 报送 ≤ 互评 ≤ 部门最终评定；
 * confirmWorkdays 留空合法，填写则须正整数；displayScale 必须 2 或 4；
 * finalEvaluatorStaffId 必填（正整数）。
 */
export function validateSettingsForm(form: GeneralSettingsForm): {
  valid: boolean
  errors: SettingsValidationError[]
} {
  const errors: SettingsValidationError[] = []
  const selfN = positiveInt(form.selfReportN)
  const evaluatorN = positiveInt(form.evaluatorDeadlineN)
  const mutualN = positiveInt(form.mutualDeadlineN)
  const finalN = positiveInt(form.finalDeadlineN)

  if (selfN == null) {
    errors.push({ code: 'PERF_RULE_INVALID', message: '员工填报截止必须为正整数' })
  }
  if (evaluatorN == null) {
    errors.push({ code: 'PERF_RULE_INVALID', message: '报送截止必须为正整数' })
  }
  if (mutualN == null) {
    errors.push({ code: 'PERF_RULE_INVALID', message: '部门互评截止必须为正整数' })
  }
  if (finalN == null) {
    errors.push({ code: 'PERF_RULE_INVALID', message: '部门最终评定截止必须为正整数' })
  }
  if (
    form.confirmWorkdays != null &&
    form.confirmWorkdays !== '' &&
    positiveInt(form.confirmWorkdays) == null
  ) {
    errors.push({ code: 'PERF_CONFIRM_DAYS_INVALID', message: '发布后确认天数须为正整数或留空' })
  }
  if (form.displayScale !== 2 && form.displayScale !== 4) {
    errors.push({
      code: 'PERF_DISPLAY_SCALE_INVALID',
      message: '系数与综合参考值显示小数位必须为 2 或 4'
    })
  }
  if (positiveInt(form.finalEvaluatorStaffId) == null) {
    errors.push({ code: 'PERF_FINAL_EVALUATOR_REQUIRED', message: '请选择部门考核人' })
  }
  if (
    errors.length === 0 &&
    !(
      (selfN as number) <= (evaluatorN as number) &&
      (evaluatorN as number) <= (mutualN as number) &&
      (mutualN as number) <= (finalN as number)
    )
  ) {
    errors.push({
      code: 'PERF_RULE_ORDER_INVALID',
      message: '截止规则须满足 填报 ≤ 报送 ≤ 互评 ≤ 部门最终评定'
    })
  }

  return { valid: errors.length === 0, errors }
}

/** 周期展示文案：月度/季度/原样类型 + 空格 + periodKey；残缺身份为 '-'（旧 GeneralSettings.vue:521-528） */
export function formatPeriodLabel(
  period: Partial<NullablePeriodIdentity> | null | undefined
): string {
  if (!period || !period.periodType || !period.periodKey) return '-'
  const typeLabel =
    period.periodType === 'MONTHLY'
      ? '月度'
      : period.periodType === 'QUARTERLY'
        ? '季度'
        : period.periodType
  return typeLabel + ' ' + period.periodKey
}

/** 空表单初值（旧 GeneralSettings.vue:248-261） */
export function createEmptySettingsForm(): GeneralSettingsForm {
  return {
    employeeEnabled: false,
    departmentEnabled: false,
    selfReportN: null,
    evaluatorDeadlineN: null,
    mutualDeadlineN: null,
    finalDeadlineN: null,
    confirmWorkdays: null,
    displayScale: null,
    finalEvaluatorStaffId: null,
    finalEvaluatorName: '',
    inSiteRequired: true,
    resultPublicationChannel: 'OFF'
  }
}
