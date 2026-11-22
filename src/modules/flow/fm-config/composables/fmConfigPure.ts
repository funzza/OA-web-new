/**
 * 流程引擎配置（一）纯函数集合
 * 抽离四组表单校验、主键编辑态判定、模板选择器 ID 拼接与批量 ID 提取，
 * 全部为无副作用纯函数，便于单测（对照任务卡 T-0018 §3.2 与 §4.2）。
 * 依据：
 * - docs/tasks/T-0018.md
 * - docs/legacy-issues.md (LI-079)
 * - src/views/flow/form/fm_config/fm_cate/Edit.vue:44-84, 218
 * - src/views/flow/form/fm_config/fm_info/Edit.vue:26, 47-86
 * - src/views/flow/form/fm_config/fm_info_mod/Edit.vue:42, 88-143
 * - src/views/flow/form/fm_config/fm_cate/CateModSelector.vue:209-229
 * - src/views/flow/form/fm_config/fm_info/FlowModSelector.vue:206-227
 * - src/common/js/utils/util.js:594-627 (checkBatchOption)
 * - src/common/js/utils/validator.js:54, 84-100 (is_positive / required / max_length)
 */

import type {
  FlowCateFormModel,
  FlowCateModFormModel,
  FlowInfoFormModel,
  FlowInfoModFormModel,
  BatchOptionType
} from '../types'
import type { BatchIdsPayload } from '@/api/flow/fmConfig'

/** 表单校验结果 */
export interface FormValidResult {
  valid: boolean
  message?: string
}

/** 有效校验结果常量 */
const VALID: FormValidResult = { valid: true }

/** 构造失败校验结果 */
function invalid(message: string): FormValidResult {
  return { valid: false, message }
}

/**
 * 判断下拉选中值是否为空（修复 LI-079②）
 * 旧前端将"请选择..."占位项绑定字符串 'null'，可绕过 required 校验并提交 'null'；
 * 新实现统一把 null / undefined / 空串 / 字面量字符串 'null' 均判定为未选择。
 */
export function isEmptySelectValue(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed === '' || trimmed === 'null'
  }
  return false
}

/**
 * 归一化后端可能返回空串 ""（Jackson2Object 兜底）的枚举数字字段
 */
export function normalizeOptionalNumber(value: unknown, fallback: number): number {
  if (value === null || value === undefined) return fallback
  if (typeof value === 'string' && value.trim() === '') return fallback
  const num = Number(value)
  return Number.isNaN(num) ? fallback : num
}

/**
 * 归一化下拉框回填 ID（防御空串 "" 与 'null' 字面量）
 */
export function normalizeOptionalSelectId(
  value: number | string | null | undefined
): number | string | null {
  if (isEmptySelectValue(value)) return null
  return value as number | string
}

/**
 * 归一化排序字段默认值（防御空串 "" 与 null/undefined）
 */
export function normalizeSortDefault(
  value: number | string | null | undefined,
  fallback: number | string = 10
): number | string {
  if (value === null || value === undefined || String(value).trim() === '') {
    return fallback
  }
  return value
}

/** 判断值是否为非空字符串（去除首尾空格后仍有内容） */
function isNonEmptyText(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * 归一化流程类型图标样式类（防御 Jackson2Object null -> "" 及纯空白串）
 * 空值返回空串，视图据此展示空态占位符 "—"
 */
export function resolveCateIconClass(cateIcon?: string | null): string {
  if (typeof cateIcon !== 'string') return ''
  return cateIcon.trim()
}

/**
 * 排序值校验（严格复刻旧规则 required|is_positive|max_length(10) 的三段提示）
 * 对照 validator.js:54,84-100 与 fm_cate/Edit.vue:73 的 ruleTexts 位置映射：
 * 1. 空值 → required 失败 → "无效的数字"；
 * 2. 非数字或负数 → is_positive 失败 → "大于等于0的数字"（0 与正数通过）；
 * 3. 字符串长度超过 10 → max_length(10) 失败 → "排序值超出范围"。
 */
export function validateSortValue(value: unknown): FormValidResult {
  if (value === null || value === undefined || value === '') {
    return invalid('无效的数字')
  }
  const text = String(value).trim()
  const num = Number(text)
  if (text === '' || Number.isNaN(num) || num < 0) {
    return invalid('大于等于0的数字')
  }
  if (text.length > 10) {
    return invalid('排序值超出范围')
  }
  return VALID
}

/**
 * 流程类型 / 流程类型模板表单校验（对照 fm_cate/Edit.vue:57-75 与 fm_cate_mod/Edit.vue:51-69）
 * cateName 必填；sort 必填且大于等于 0 且不超过 10 位。
 */
export function validateCateForm(form: FlowCateFormModel): FormValidResult {
  if (!isNonEmptyText(form.cateName)) {
    return invalid('流程类型名称不能为空')
  }
  return validateSortValue(form.sort)
}

/** 流程类型模板表单校验（字段规则与流程类型一致） */
export function validateCateModForm(form: FlowCateModFormModel): FormValidResult {
  if (!isNonEmptyText(form.cateName)) {
    return invalid('流程类型名称不能为空')
  }
  return validateSortValue(form.sort)
}

/**
 * 流程信息表单校验（对照 fm_info/Edit.vue:56-81）
 * wfName 必填；wfCateId 必填且拦截 'null' 字符串（LI-079②）；sort 大于等于 0。
 */
export function validateFlowInfoForm(form: FlowInfoFormModel): FormValidResult {
  if (!isNonEmptyText(form.wfName)) {
    return invalid('流程名称不能为空')
  }
  if (isEmptySelectValue(form.wfCateId)) {
    return invalid('流程类型不能为空')
  }
  return validateSortValue(form.sort)
}

/**
 * 流程信息模板表单校验（对照 fm_info_mod/Edit.vue:93-138）
 * wfName / wfCode / baseUrl / cateModId 必填（cateModId 拦截 'null'，LI-079②）；sort 大于等于 0。
 */
export function validateFlowInfoModForm(form: FlowInfoModFormModel): FormValidResult {
  if (!isNonEmptyText(form.wfName)) {
    return invalid('业务流程名称不能为空')
  }
  if (!isNonEmptyText(form.wfCode)) {
    return invalid('业务流程编码不能为空，且全局唯一')
  }
  if (isEmptySelectValue(form.cateModId)) {
    return invalid('业务流程类型不能为空')
  }
  if (!isNonEmptyText(form.baseUrl)) {
    return invalid('web入口URL不能为空')
  }
  return validateSortValue(form.sort)
}

/**
 * 流程类型编辑态判定（修复 LI-079①）
 * 旧 fm_cate/Edit.vue:218 误用 params.cateModId 判断修改分支，
 * 从模板库添加回来的分类不带 cateModId 时会被误判为新增；新实现凭主键 wfCateId 判定。
 */
export function isCateEditMode(form: Pick<FlowCateFormModel, 'wfCateId'>): boolean {
  return Boolean(form.wfCateId)
}

/** 流程类型模板编辑态判定（主键 cateModId，旧实现本就正确） */
export function isCateModEditMode(form: Pick<FlowCateModFormModel, 'cateModId'>): boolean {
  return Boolean(form.cateModId)
}

/** 流程信息编辑态判定（主键 wfId，旧实现本就正确） */
export function isFlowInfoEditMode(form: Pick<FlowInfoFormModel, 'wfId'>): boolean {
  return Boolean(form.wfId)
}

/** 流程信息模板编辑态判定（主键 wfModId，旧实现本就正确） */
export function isFlowInfoModEditMode(form: Pick<FlowInfoModFormModel, 'wfModId'>): boolean {
  return Boolean(form.wfModId)
}

/** 模板选择器 ID 拼接结果 */
export interface ModIdsBuildResult {
  ok: boolean
  ids: string
  message?: string
}

/** 模板选择器空选提示文案（LI-079③） */
export const MOD_SELECTOR_EMPTY_MESSAGE = '请至少选择一条模板记录'

/** 按主键字段去重提取 ID 列表（对照 CateModSelector.vue:212-218） */
function uniqueIds<T>(rows: T[], idKey: keyof T): Array<T[keyof T]> {
  const ids: Array<T[keyof T]> = []
  rows.forEach((row) => {
    const id = row[idKey]
    if (id === undefined || id === null || id === '') return
    if (!ids.includes(id)) {
      ids.push(id)
    }
  })
  return ids
}

/**
 * 拼接流程类型模板 ID 串（对照 CateModSelector.vue:209-220）
 * 去重后以逗号拼接；空选拦截并提示，严禁提交空串（LI-079③）。
 */
export function buildCateModIds<T extends { cateModId?: number | string }>(
  rows: T[]
): ModIdsBuildResult {
  const ids = uniqueIds(rows, 'cateModId')
  if (ids.length === 0) {
    return { ok: false, ids: '', message: MOD_SELECTOR_EMPTY_MESSAGE }
  }
  return { ok: true, ids: ids.join(',') }
}

/**
 * 拼接流程信息模板 ID 串（对照 FlowModSelector.vue:206-217）
 * 去重后以逗号拼接；空选拦截并提示，严禁提交空串（LI-079③）。
 */
export function buildWfModIds<T extends { wfModId?: number | string }>(
  rows: T[]
): ModIdsBuildResult {
  const ids = uniqueIds(rows, 'wfModId')
  if (ids.length === 0) {
    return { ok: false, ids: '', message: MOD_SELECTOR_EMPTY_MESSAGE }
  }
  return { ok: true, ids: ids.join(',') }
}

/** 批量 ID 提取结果 */
export interface BatchIdsResult {
  isOk: boolean
  ids: BatchIdsPayload
  error?: string
}

/**
 * 批量操作 ID 提取与前置校验（复刻旧 util.checkBatchOption，util.js:594-627）
 * 1. 空选报"请选择需要操作的信息！"；
 * 2. 批量启用（type=2）存在 state != 0 报"不能启用已经启用的信息！"；
 * 3. 批量停用（type=3）存在 state != 1 报"不能停用已经停用的信息！"。
 */
export function extractBatchIds<T extends { state?: number | string }>(
  rows: T[],
  idName: keyof T,
  batchType: BatchOptionType
): BatchIdsResult {
  if (!rows || rows.length === 0) {
    return { isOk: false, ids: [], error: '请选择需要操作的信息！' }
  }

  const ids: BatchIdsPayload = []
  for (const row of rows) {
    const id = row[idName]
    if ((typeof id === 'number' || typeof id === 'string') && id !== '') {
      ids.push(id)
    }
    if (batchType === 2 && Number(row.state) !== 0) {
      return { isOk: false, ids: [], error: '不能启用已经启用的信息！' }
    }
    if (batchType === 3 && Number(row.state) !== 1) {
      return { isOk: false, ids: [], error: '不能停用已经停用的信息！' }
    }
  }

  return { isOk: true, ids }
}
