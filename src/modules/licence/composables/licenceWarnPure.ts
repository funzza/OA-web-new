/**
 * 证照归还预警纯函数（任务卡 T-0028，/licencemanage/backwarnset）
 * 自 licencePure.ts 拆出（D18 单文件 400 行门禁）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/licenceManage/BackWarnSet.vue:107-133（表单）、:116-132（ruleTexts）、
 *   :158-170（getInfo 回填）、:196-218（onSave 合并保存）
 * - src/common/js/utils/validator.js:54,84-86（positive 规则）
 */

import type { LicenceBackWarnItem } from '@/api/licence'
import type { LicenceWarnFormModel } from '../types'

export interface LicenceFormCheckResult {
  valid: boolean
  message: string
}

/** 预警表单默认值（旧 BackWarnSet.vue:107-133） */
export function createLicenceWarnForm(): LicenceWarnFormModel {
  return { seqId: '', inDays: '', outDays: '', days: '' }
}

/**
 * 非负整数输入校验（保留字符串兼容语义：支持输入框文本 '0' / '30' 等，
 * 严禁并入严格 number 守卫 valueGuards.isNonNegativeInteger）
 */
export function isNonNegativeIntegerInput(value: number | string): boolean {
  if (value === '' || value === null || value === undefined) return false
  return /^\d+$/.test(String(value))
}

/** 兼容既有调用方与单测导入别名 */
export const isNonNegativeInteger = isNonNegativeIntegerInput

/** 预警表单校验（不能为空且不可为负） */
export function validateLicenceWarnForm(form: LicenceWarnFormModel): LicenceFormCheckResult {
  if (!isNonNegativeIntegerInput(form.inDays)) {
    return {
      valid: false,
      message: '省内项目证照归还提前预警天数不能为空|省内项目证照归还提前预警天数不可为负'
    }
  }
  if (!isNonNegativeIntegerInput(form.outDays)) {
    return {
      valid: false,
      message: '省外项目证照归还提前预警天数不能为空|省外项目证照归还提前预警天数不可为负'
    }
  }
  if (!isNonNegativeIntegerInput(form.days)) {
    return {
      valid: false,
      message: '项目无关的证照归还提前预警天数不能为空|项目无关的证照归还提前预警天数不可为负'
    }
  }
  return { valid: true, message: '' }
}

/**
 * 解析预警表单校验失败时的精确提示文案：
 * 字段为空时取第 1 段「xxx不能为空」，字段非空但格式非法（负数/小数/字符）时取第 2 段「xxx不可为负」
 */
export function resolveLicenceWarnErrorMessage(form: LicenceWarnFormModel): string {
  const check = validateLicenceWarnForm(form)
  if (check.valid) return ''
  const [emptyMsg, invalidMsg] = check.message.split('|')
  const firstInvalidVal = !isNonNegativeIntegerInput(form.inDays)
    ? form.inDays
    : !isNonNegativeIntegerInput(form.outDays)
      ? form.outDays
      : form.days
  const isEmpty =
    firstInvalidVal === '' || firstInvalidVal === null || firstInvalidVal === undefined
  return isEmpty ? emptyMsg : invalidMsg || emptyMsg
}

/** 回填预警表单（旧 BackWarnSet.vue:162-166：后端配置逐项覆盖同名字段；兼容 Jackson2Object null->""） */
export function fillLicenceWarnForm(
  info: LicenceBackWarnItem | null | undefined | string
): LicenceWarnFormModel {
  const form = createLicenceWarnForm()
  if (info && typeof info === 'object') {
    if (info.seqId !== undefined && info.seqId !== null) form.seqId = info.seqId
    if (info.inDays !== undefined && info.inDays !== null) form.inDays = info.inDays
    if (info.outDays !== undefined && info.outDays !== null) form.outDays = info.outDays
    if (info.days !== undefined && info.days !== null) form.days = info.days
  }
  return form
}

/** 组装预警保存载荷（旧 BackWarnSet.vue:198-207：表单值 + 原配置其余字段） */
export function buildLicenceWarnPayload(
  form: LicenceWarnFormModel,
  warnInfo: LicenceBackWarnItem | null | undefined | string
): LicenceBackWarnItem {
  if (warnInfo && typeof warnInfo === 'object') {
    return { ...warnInfo, ...form }
  }
  return { ...form }
}
