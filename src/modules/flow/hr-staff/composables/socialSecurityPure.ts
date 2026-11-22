/**
 * 社保增、减员申请纯函数
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 C
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - SocialSecurityTransfer.vue:283-413（表单字段与默认值）
 * - SocialSecurityTransfer.vue:485-488（defWfTitle 计算）
 * - SocialSecurityTransfer.vue:760-827（提交组装 formInfoInit）
 * - SocialSecurityTransfer.vue:853-901（详情回填 getDetail）
 * - SocialSecurityTransfer.vue:415-422、789-821（六险一金多选与 6 个 0/1 标志位）
 * 公共小工具（必填判定/枚举归一/已知键合并）见 regularSocialPure.ts
 *
 * 社保种类明细表等价实现：
 * 旧代码社保种类为 checkbox-group 多选（旧 SocialSecurityTransfer.vue:135），无明细行、
 * 无增删能力，提交时由 selected 直接驱动 6 个 0/1 字段（旧 :789-821）；为满足任务卡
 * §2.2「社保增减员明细表动态增删」要求，此处把「勾选哪些险种」等价落为可增删明细行，
 * 提交与详情回填契约零变化：
 * - 提交：明细行 → collectSelectedInsuranceKeys 汇总 selected → 6 个 0/1 字段；
 * - 详情回填：6 个险种字段 === 1 → selected → 明细行（旧 :862-877 语义逐字一致）。
 */

import type { UploadedFileItem } from '@/api/file'
import type {
  SocialSecurityTransferDetailResponse,
  SocialSecurityTransferEntity,
  SocialSecurityTransferSavePayload
} from '@/api/flow/hr-staff'
import {
  HR_STAFF_INSURANCE_OPTIONS,
  HR_STAFF_WF_CODES,
  formatDateText,
  type HrStaffInsuranceKey
} from '../types'
import {
  isEmptyFieldValue,
  mergeKnownKeys,
  normalizeEnumText,
  type FormCheckResult
} from './regularSocialPure'
import { normalizeImportanceValue } from './hrStaffProgress'

/** 社保增、减员表单模型（键集合与旧 SocialSecurityTransfer.vue:283-413 的 form 一致） */
export type SocialSecurityFormModel = {
  nextStaffId: number | string
  wfInstId: number | string
  wfId: number | string
  wfTitle: string
  importance: number | string
  isHide: number | string
  applyManName: string
  applyMan: number | string
  applyDate: string
  orgName: string
  /** 姓名 */
  staffName: string
  /** 部门 */
  departmentName: string
  /** 基数 */
  base: number | string
  /** 单位部分 */
  enterprise: number | string
  /** 个人部分 */
  personal: number | string
  /** 总计 */
  amount: number | string
  /** 开始时间 */
  startDate: string
  /** 结束时间 */
  endDate: string
  /** 备注 */
  remark: string
  /** 办理类型：'0' 增员 / '1' 减员 */
  type: string
  /** 办理类型名称（只读展示） */
  typeName: string
  /** 关联公司（缴费公司字典 keyValue） */
  relatedCompany: string | number
}

/** 社保种类明细行（旧代码以 selected 多选驱动 6 个标志位，新实现等价落为明细行） */
export interface HrStaffInsuranceRow {
  key: HrStaffInsuranceKey | ''
}

/** 办理类型展示名映射（旧 SocialSecurityTransfer.vue:73-77 的下拉选项） */
const SOCIAL_SECURITY_TYPE_NAME_MAP: Readonly<Record<string, string>> = {
  '0': '增员',
  '1': '减员'
}

/** 新建态默认值：社保增、减员表单（默认值与旧 data() 一致） */
export function createSocialSecurityForm(): SocialSecurityFormModel {
  return {
    nextStaffId: '',
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyManName: '',
    applyMan: '',
    applyDate: '',
    orgName: '',
    staffName: '',
    departmentName: '',
    base: '',
    enterprise: '',
    personal: '',
    amount: '',
    startDate: '',
    endDate: '',
    remark: '',
    type: '',
    typeName: '',
    relatedCompany: ''
  }
}

/**
 * 社保增、减员默认流程标题
 * 旧 SocialSecurityTransfer.vue:485-488：departmentName + '_' + staffName + '_社保' + typeName + '_' + applyManName
 * 其中 typeName 由 `form.type.value == 0` 松散相等判定：'0' 与 '' 均落入增员分支（旧行为原样保留）
 */
export function buildSocialSecurityDefWfTitle(input: {
  departmentName?: string
  staffName?: string
  type?: string | number | null
  applyManName?: string
}): string {
  const isAdd = input.type === 0 || input.type === '0' || input.type === ''
  const typeName = isAdd ? '增员申请' : '减员申请'
  return `${input.departmentName ?? ''}_${input.staffName ?? ''}_社保${typeName}_${input.applyManName ?? ''}`
}

/** 社保增、减员必填校验（顺序与提示文同旧 ruleTexts） */
export function validateSocialSecurityForm(form: SocialSecurityFormModel): FormCheckResult {
  const requiredFields: Array<{ key: keyof SocialSecurityFormModel; message: string }> = [
    { key: 'staffName', message: '姓名不能为空' },
    { key: 'departmentName', message: '部门不能为空' },
    { key: 'base', message: '基数不能为空' },
    { key: 'enterprise', message: '单位部分不能为空' },
    { key: 'personal', message: '个人部分不能为空' },
    { key: 'amount', message: '总计不能为空' },
    { key: 'startDate', message: '开始时间不能为空' },
    { key: 'endDate', message: '结束时间不能为空' },
    { key: 'remark', message: '备注不能为空' },
    { key: 'type', message: '办理类型不能为空' }
  ]
  for (const field of requiredFields) {
    if (isEmptyFieldValue(form[field.key])) {
      return { valid: false, message: field.message }
    }
  }
  return { valid: true, message: '' }
}

/**
 * 关联公司提交前额外校验
 * 旧 SocialSecurityTransfer.vue:725-728：仅提交（onSubmit）时拦截，保存不拦
 */
export function validateRelatedCompany(relatedCompany: unknown): FormCheckResult {
  if (isEmptyFieldValue(relatedCompany)) {
    return { valid: false, message: '请选择关联公司' }
  }
  return { valid: true, message: '' }
}

/**
 * 社保增、减员保存/提交载荷
 * 复刻旧 SocialSecurityTransfer.vue:760-827：
 * - socialSecurityTransfer 仅取旧白名字段，6 个险种标志位先置 0 再按 selected 命中置 1；
 * - typeOfInsurance 为旧白名单保留键（旧 form 未定义该字段，取值恒为 undefined）；
 * - wfBaseMsg 不含 isHide（旧代码即未放入），wfTitle 取 defWfTitle
 */
export function buildSocialSecurityPayload(
  form: SocialSecurityFormModel,
  options: {
    defWfTitle: string
    attaches: UploadedFileItem[]
    selected: HrStaffInsuranceKey[]
    nextStaffId?: number | string | null
  }
): SocialSecurityTransferSavePayload {
  const nextStaffId = options.nextStaffId ?? form.nextStaffId
  const socialSecurityTransfer: SocialSecurityTransferEntity = {
    wfInstId: form.wfInstId,
    wfCode: HR_STAFF_WF_CODES.socialSecurityTransfer,
    staffName: form.staffName,
    departmentName: form.departmentName,
    base: form.base,
    enterprise: form.enterprise,
    personal: form.personal,
    amount: form.amount,
    startDate: form.startDate,
    endDate: form.endDate,
    remark: form.remark,
    type: form.type,
    // 旧白名单保留键：旧 form 未定义 typeOfInsurance，序列化后该键不出现（零改动保留）
    typeOfInsurance: undefined,
    pensionInsurance: 0,
    employmentInjuryInsurance: 0,
    unemploymentInsurance: 0,
    medicalInsurance: 0,
    maternityInsurance: 0,
    housingProvidentFund: 0,
    relatedCompany: form.relatedCompany
  }
  options.selected.forEach((key) => {
    if (key in socialSecurityTransfer) {
      socialSecurityTransfer[key] = 1
    }
  })
  return {
    socialSecurityTransfer,
    wfBaseMsg: {
      wfInstId: form.wfInstId,
      wfId: form.wfId,
      wfTitle: options.defWfTitle,
      importance: form.importance,
      nextStaffId
    },
    fileInfos: options.attaches
  }
}

/** 新建一行空白险种明细 */
export function createEmptyInsuranceRow(): HrStaffInsuranceRow {
  return { key: '' }
}

/** 由勾选的险种键集合生成明细行 */
export function buildInsuranceRows(selected: HrStaffInsuranceKey[]): HrStaffInsuranceRow[] {
  return selected.map((key) => ({ key }))
}

/** 由明细行收集勾选的险种键集合（提交时驱动 6 个 0/1 标志位） */
export function collectSelectedInsuranceKeys(rows: HrStaffInsuranceRow[]): HrStaffInsuranceKey[] {
  return rows.map((row) => row.key).filter((key): key is HrStaffInsuranceKey => key !== '')
}

/**
 * 某一行可选的险种选项（剔除其它行已选项，避免重复勾选同一险种）
 */
export function filterAvailableInsuranceOptions(
  rows: HrStaffInsuranceRow[],
  currentIndex: number
): Array<{ label: string; value: string }> {
  const usedKeys = new Set(
    rows
      .filter((_, index) => index !== currentIndex)
      .map((row) => row.key)
      .filter((key) => key !== '')
  )
  return HR_STAFF_INSURANCE_OPTIONS.filter((option) => !usedKeys.has(option.value)).map(
    (option) => ({
      label: option.label,
      value: option.value
    })
  )
}

/**
 * 详情回填：按 6 个险种字段是否为 1 还原勾选集合
 * 复刻旧 SocialSecurityTransfer.vue:862-877（先清空 selected 再逐个判定 === 1）
 */
export function restoreInsuranceSelection(
  entity: object | null | undefined
): HrStaffInsuranceKey[] {
  const keys: HrStaffInsuranceKey[] = []
  if (!entity) return keys
  HR_STAFF_INSURANCE_OPTIONS.forEach((option) => {
    if (Reflect.get(entity, option.value) === 1) {
      keys.push(option.value)
    }
  })
  return keys
}

/** 险种键对应的中文名（明细表只读态与打印用） */
export function resolveInsuranceLabel(key: string): string {
  return HR_STAFF_INSURANCE_OPTIONS.find((option) => option.value === key)?.label ?? key
}

/**
 * 社保增、减员详情回填
 * 复刻旧 SocialSecurityTransfer.vue:853-901：合并 wfBaseMsg 与 socialSecurityTransfer，
 * applyDate 格式化为 YYYY-MM-DD；办理类型与关联公司归一为字符串并补全 typeName 展示名
 */
export function mergeSocialSecurityDetail(
  form: SocialSecurityFormModel,
  detail: SocialSecurityTransferDetailResponse
): void {
  mergeKnownKeys(form, detail.wfBaseMsg)
  mergeKnownKeys(form, detail.socialSecurityTransfer)
  form.importance = normalizeImportanceValue(form.importance)
  form.type = normalizeEnumText(form.type)
  form.relatedCompany = normalizeEnumText(form.relatedCompany)
  form.applyDate = formatDateText(form.applyDate)
  form.typeName = resolveTypeName(form.type, form.typeName)
}

/** 办理类型展示名：优先用详情返回的 typeName，缺失时按 type 映射（只读展示用，不参与提交） */
export function resolveTypeName(type: unknown, typeName?: unknown): string {
  if (typeName !== undefined && typeName !== null && typeName !== '') {
    return String(typeName)
  }
  return SOCIAL_SECURITY_TYPE_NAME_MAP[String(type ?? '')] ?? ''
}

/**
 * 缴费公司下拉选项构造：显示 valueName、取值 keyValue
 * 对照旧 SocialSecurityTransfer.vue:511-514、145（getDictValByKeyCode('payCompany')）
 */
export function buildPayCompanyOptions(
  list: Array<{ keyValue?: string | number; valueName?: string }> | null | undefined
): Array<{ label: string; value: string | number }> {
  return (list || []).map((item) => ({
    label: String(item.valueName ?? ''),
    value: (item.keyValue ?? '') as string | number
  }))
}
