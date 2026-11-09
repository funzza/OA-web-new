/**
 * 证照归还预警纯函数（任务卡 T-0028，/licencemanage/backwarnset）
 * 自 licencePure.ts 拆出（D18 单文件 400 行门禁）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/licenceManage/BackWarnSet.vue:107-133（表单）、:116-132（ruleTexts）、
 *   :158-170（getInfo 回填）、:196-218（onSave 合并保存）
 * - src/common/js/utils/validator.js:54,84-86（positive 规则）
 */

import type { LicenceWarnFormModel } from '../types'

export interface LicenceFormCheckResult {
  valid: boolean
  message: string
}

/** 预警表单默认值（旧 BackWarnSet.vue:107-133） */
export function createLicenceWarnForm(): LicenceWarnFormModel {
  return { seqId: '', inDays: '', outDays: '', days: '' }
}

/** 非负整数校验（旧 validator.js:54 positive 规则 + required；预警天数为非负整数） */
export function isNonNegativeInteger(value: number | string): boolean {
  if (value === '' || value === null || value === undefined) return false
  return /^\d+$/.test(String(value))
}

/** 预警表单校验（旧 BackWarnSet.vue:116-132 ruleTexts：不能为空且不可为负） */
export function validateLicenceWarnForm(form: LicenceWarnFormModel): LicenceFormCheckResult {
  if (!isNonNegativeInteger(form.inDays)) {
    return {
      valid: false,
      message: '省内项目证照归还提前预警天数不能为空|省内项目证照归还提前预警天数不可为负'
    }
  }
  if (!isNonNegativeInteger(form.outDays)) {
    return {
      valid: false,
      message: '省外项目证照归还提前预警天数不能为空|省外项目证照归还提前预警天数不可为负'
    }
  }
  if (!isNonNegativeInteger(form.days)) {
    return {
      valid: false,
      message: '项目无关的证照归还提前预警天数不能为空|项目无关的证照归还提前预警天数不可为负'
    }
  }
  return { valid: true, message: '' }
}

/** 回填预警表单（旧 BackWarnSet.vue:162-166：后端配置逐项覆盖同名字段） */
export function fillLicenceWarnForm(
  info: Record<string, unknown> | null | undefined
): LicenceWarnFormModel {
  const form = createLicenceWarnForm()
  if (info) {
    const target = form as unknown as Record<string, unknown>
    for (const key of Object.keys(form) as (keyof LicenceWarnFormModel)[]) {
      const value = info[key]
      if (value !== undefined && value !== null) {
        target[key] = value
      }
    }
  }
  return form
}

/** 组装预警保存载荷（旧 BackWarnSet.vue:198-207：表单值 + 原配置其余字段） */
export function buildLicenceWarnPayload(
  form: LicenceWarnFormModel,
  warnInfo: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...form }
  if (warnInfo) {
    for (const [key, value] of Object.entries(warnInfo)) {
      if (!(key in payload)) {
        payload[key] = value
      }
    }
  }
  return payload
}
