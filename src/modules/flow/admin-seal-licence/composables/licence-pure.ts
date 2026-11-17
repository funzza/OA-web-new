/**
 * 证照三流程纯函数辅文件（任务卡 T-0049）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - UseLicenceApply.vue:448-460（ok computed 流程标题拼接）
 * - UseLicenceApply.vue:534-549（vaildBegin/vaildEnd 拿证/还证时间互校验）
 * - UseLicenceApply.vue:730-757（initformInfo 保存/提交载荷构造）
 * - LicenceBackApply.vue:305-319（defWfTitle）、550-577（initformInfo）
 * - LicenceTransferApply.vue:503-505（defWfTitle）、725-753（onAddOk 去重注入）、796-824（initformInfo）
 * 说明：本文件仅承载可单测的纯计算，Vue 响应式编排见同目录三个 use*Form composable
 */

import type { WfBaseMsgPayload } from '@/api/flow/admin-seal-licence'
import type {
  LicenceBackEntity,
  LicenceBackSavePayload,
  LicenceLendRow,
  LicenceSelectRow,
  LicenceTransferEntity,
  LicenceTransferSavePayload,
  LicenceUseEntity,
  LicenceUseSavePayload
} from '@/api/flow/admin-seal-licence'
import type {
  AdminSealLicenceValidationResult,
  LicenceBackFormData,
  LicenceTransferFormData,
  LicenceTransferRowExt,
  LicenceUseFormData,
  UploadedFileItem
} from '../types'
import { formatDateDisplay, formatToTimeStamp, getTodayDateStr } from '../utils/date'

/** 创建证照使用申请初始表单模型 */
export function createInitialLicenceUseForm(
  wfInstId: string | number | null = null,
  wfId: string | number | null = null
): LicenceUseFormData {
  return {
    wfTitle: '',
    importance: '1',
    isProject: '1',
    isProjectName: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    useTime: '',
    backTime: '',
    useDay: '',
    bidId: '',
    projectName: '',
    projectCode: '',
    useDesc: '',
    wfInstId,
    wfId,
    nextStaffId: null
  }
}

/** 创建证照归还申请初始表单模型 */
export function createInitialLicenceBackForm(
  wfInstId: string | number | null = null,
  wfId: string | number | null = null
): LicenceBackFormData {
  return {
    wfTitle: '',
    importance: '1',
    entId: '',
    useWfInstId: '',
    useWfTitle: '',
    projectCode: '',
    projectName: '',
    backDate: getTodayDateStr(),
    remark: '',
    applyMan: '',
    applyManName: '',
    orgName: '',
    applyDate: '',
    wfInstId,
    wfId,
    nextStaffId: null
  }
}

/** 创建证照转出借调注销初始表单模型 */
export function createInitialLicenceTransferForm(
  wfInstId: string | number | null = null,
  wfId: string | number | null = null
): LicenceTransferFormData {
  return {
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyManName: '',
    applyMan: '',
    applyDate: '',
    orgName: '',
    type: '',
    receiverEnterprise: '',
    linkMan: '',
    phone: '',
    remark: '',
    wfInstId,
    wfId,
    nextStaffId: null
  }
}

/**
 * 统一取毫秒时间戳（额外兼容时间戳数字形态）
 * 说明：utils/date.formatToTimeStamp 对裸数字会走 new Date(String(n)) 解析失败路径
 * （返回 ''），而详情接口回填的日期均为时间戳数字，故本文件先做数字兼容（已登记上报）
 */
function toTimeStampValue(value: unknown): number | '' {
  if (value instanceof Date) {
    return value.getTime()
  }
  if (typeof value === 'number') {
    return value
  }
  return formatToTimeStamp(value)
}

/* ------------------------------------------------------------------ */
/* 一、流程标题默认值拼接                                              */
/* ------------------------------------------------------------------ */

/** 证照使用申请默认流程标题（旧 UseLicenceApply.vue:448-460 ok computed） */
export function buildLicenceUseWfTitle(params: {
  userName?: string
  isProject?: string | number | null
  projectName?: string
  useDesc?: string
}): string {
  const { userName = '', isProject, projectName = '', useDesc = '' } = params
  if (String(isProject) === '1') {
    return `${userName}_${projectName}_证照使用申请`
  }
  return `${userName}_${useDesc}_证照使用申请`
}

/**
 * 证照归还申请默认流程标题（旧 LicenceBackApply.vue:305-319 defWfTitle）
 * 无 wfInstId 且 useWfTitle 按 '_' 分割为 3 段 → `申请人_中段_证照返还申请`；
 * 无 wfInstId 且无 useWfTitle → `申请人_证照返还申请`；有 wfInstId → 详情流程标题
 */
export function buildLicenceBackWfTitle(params: {
  wfInstId?: string | number | null
  useWfTitle?: string
  applyManName?: string
  detailWfTitle?: string
}): string | undefined {
  const { wfInstId, useWfTitle, applyManName = '', detailWfTitle = '' } = params
  if (wfInstId) {
    return detailWfTitle
  }
  if (useWfTitle) {
    const arrWf = useWfTitle.split('_')
    if (arrWf.length === 3) {
      return `${applyManName}_${arrWf[1]}_证照返还申请`
    }
    // 旧实现：useWfTitle 非三段时无返回分支，保持原状（undefined）
    return undefined
  }
  return `${applyManName}_证照返还申请`
}

/** 证照转出、借调、注销申请默认流程标题（旧 LicenceTransferApply.vue:503-505 defWfTitle） */
export function buildLicenceTransferWfTitle(applyManName?: string): string {
  return `${applyManName || ''}_证照转入、转出、借调、注销申请`
}

/* ------------------------------------------------------------------ */
/* 二、日期互校验与表单日期值转换                                      */
/* ------------------------------------------------------------------ */

/** 拿证/还证时间互校验结果（旧 vaildBegin/vaildEnd） */
export interface UseBackTimeCheckResult {
  valid: boolean
  /** 校验失败时需清空的字段 */
  clearField?: 'useTime' | 'backTime'
  message?: string
}

/**
 * 拿证时间不能大于还证时间（旧 UseLicenceApply.vue:534-549）
 * changedField 为本次发生变化的字段：改 useTime 时清 useTime，改 backTime 时清 backTime
 */
export function checkUseBackTimeOrder(
  useTime: unknown,
  backTime: unknown,
  changedField: 'useTime' | 'backTime'
): UseBackTimeCheckResult {
  if (!useTime || !backTime) {
    return { valid: true }
  }
  const start = toTimeStampValue(useTime)
  const end = toTimeStampValue(backTime)
  if (start === '' || end === '') {
    return { valid: true }
  }
  if (start <= end) {
    return { valid: true }
  }
  return changedField === 'useTime'
    ? { valid: false, clearField: 'useTime', message: '用证时间不能大于还证时间' }
    : { valid: false, clearField: 'backTime', message: '还证时间不能小于用证时间' }
}

/**
 * 详情回填日期值：编辑态转 Date 供 el-date-picker，只读态转 'YYYY-MM-DD' 展示串
 * （旧 getDetail：isFormEdit → new Date(ts)，否则 util.format(ts, 'yyyy-MM-dd')）
 */
export function toFormDateValue(value: unknown, isFormEdit: boolean): string | Date {
  if (value === null || value === undefined || value === '') {
    return ''
  }
  if (!isFormEdit) {
    return formatDateDisplay(value)
  }
  const ts = toTimeStampValue(value)
  return ts === '' ? '' : new Date(ts)
}

/* ------------------------------------------------------------------ */
/* 三、证照行归一化、去重合并与默认值注入                              */
/* ------------------------------------------------------------------ */

/** 是否有有效证照 ID（用于去重判定） */
function hasLicenceId(value: unknown): boolean {
  return value !== undefined && value !== null && value !== ''
}

/**
 * 证照勾选行归一化（旧 UseLicenceApply.vue:553-561 / LicenceTransferApply.vue:767-775 onModRowClick）
 * 各项补 note=''，needOriginal 默认 '1'（有值则转字符串）
 */
export function normalizeLicenceSelectRows<T extends LicenceSelectRow>(rows: T[]): T[] {
  return rows.map((item) => ({
    ...item,
    note: '',
    needOriginal: item.needOriginal ? String(item.needOriginal) : '1'
  }))
}

/**
 * 按 licenceId 去重合并证照行（旧 onEditOk / onAddOk 的勾选合并语义，任务卡授权去重合并）
 * 已存在的 licenceId 跳过，其余追加
 */
export function mergeLicenceRowsById<T extends { licenceId?: number | string }>(
  existing: T[],
  incoming: T[]
): T[] {
  const merged = [...existing]
  incoming.forEach((item) => {
    const exists =
      hasLicenceId(item.licenceId) &&
      merged.some((it) => String(it.licenceId) === String(item.licenceId))
    if (!exists) {
      merged.push(item)
    }
  })
  return merged
}

/** 证照转出行默认值注入（旧 LicenceTransferApply.vue:738-750 onAddOk） */
export function withTransferRowDefaults<T extends LicenceTransferRowExt>(
  row: T
): T & Required<LicenceTransferRowExt> {
  return { ...row, outstandingExpenses: 1, amount: '', note: '' }
}

/** 待归还证照行默认值注入（旧 LicenceBackApply.vue:520-523 getLicenceList） */
export function withLendRowDefaults(row: LicenceLendRow): LicenceLendRow {
  return { ...row, notBackReason: '0', remark: '' }
}

/* ------------------------------------------------------------------ */
/* 四、提交前校验（对齐旧 onSubmit 的校验顺序与文案）                   */
/* ------------------------------------------------------------------ */

/** 证照使用申请提交校验（旧 UseLicenceApply.vue:759-779 onSubmit） */
export function validateLicenceUseForSubmit(
  form: LicenceUseFormData,
  licences: LicenceSelectRow[]
): AdminSealLicenceValidationResult {
  if (String(form.isProject) === '1' && !form.projectName) {
    return { valid: false, message: '请选择项目！' }
  }
  const requiredFields: Array<{ key: keyof LicenceUseFormData; message: string }> = [
    { key: 'wfTitle', message: '标题不能为空' },
    { key: 'useTime', message: '请选择用证时间' },
    { key: 'backTime', message: '请选择预计还证时间' },
    { key: 'useDay', message: '请填写借证天数' },
    { key: 'useDesc', message: '用途说明不能为空' }
  ]
  for (const field of requiredFields) {
    if (!form[field.key]) {
      return { valid: false, message: field.message }
    }
  }
  if (!licences || licences.length === 0) {
    return { valid: false, message: '请选择申请证照清单！' }
  }
  return { valid: true }
}

/** 证照归还申请提交校验（旧 LicenceBackApply.vue:588-601 onSubmit） */
export function validateLicenceBackForSubmit(
  form: LicenceBackFormData
): AdminSealLicenceValidationResult {
  if (!form.backDate) {
    return { valid: false, message: '返还日期不能为空' }
  }
  if (!form.useWfTitle) {
    return { valid: false, message: '请选择证照申请单！' }
  }
  return { valid: true }
}

/** 证照转出、借调、注销申请提交校验（旧 LicenceTransferApply.vue:826-841 onSubmit） */
export function validateLicenceTransferForSubmit(
  licences: LicenceSelectRow[]
): AdminSealLicenceValidationResult {
  if (!licences || licences.length === 0) {
    return { valid: false, message: '请选择申请证照清单！' }
  }
  return { valid: true }
}

/* ------------------------------------------------------------------ */
/* 五、保存/提交载荷构造（逐字对齐旧 initformInfo）                     */
/* ------------------------------------------------------------------ */

/**
 * 证照使用申请保存/提交载荷（旧 UseLicenceApply.vue:730-757）
 * licenceUse 为表单平铺值（删 applyMan/applyDate，useTime/backTime 转时间戳），
 * wfBaseMsg 取 wfInstId/wfId/wfTitle/importance/nextStaffId
 */
export function buildLicenceUsePayload(
  form: LicenceUseFormData,
  licences: LicenceSelectRow[],
  nextStaffId?: number | string | null
): LicenceUseSavePayload {
  const copy: Partial<LicenceUseFormData> = { ...form }
  delete copy.applyMan
  delete copy.applyDate
  const licenceUse: LicenceUseEntity = {
    ...copy,
    useTime: toTimeStampValue(form.useTime),
    backTime: toTimeStampValue(form.backTime)
  }

  const wfBaseMsg: WfBaseMsgPayload = {
    wfInstId: form.wfInstId ?? undefined,
    wfId: form.wfId ?? undefined,
    wfTitle: form.wfTitle,
    importance: form.importance,
    nextStaffId: nextStaffId ?? form.nextStaffId ?? null
  }
  return {
    wfBaseMsg,
    licenceUse,
    licences
  }
}

/**
 * 证照归还申请保存/提交载荷（旧 LicenceBackApply.vue:550-577）
 * 旧 initformInfo 将整个表单值平铺为请求体，再内嵌 wfBaseMsg/licenceBack/licences；
 * wfBaseMsg 不含 wfInstId（旧代码如此，接口契约零改动）
 */
export function buildLicenceBackPayload(
  form: LicenceBackFormData,
  selLicences: LicenceLendRow[],
  defWfTitle: string | undefined,
  nextStaffId?: number | string | null
): LicenceBackSavePayload {
  const copy: Partial<LicenceBackFormData> = { ...form }
  delete copy.applyMan
  delete copy.applyDate
  const backDateTs = toTimeStampValue(form.backDate)

  const licenceBack: LicenceBackEntity = {
    wfInstId: form.wfInstId ?? undefined,
    entId: form.entId,
    useWfInstId: form.useWfInstId,
    backDate: backDateTs,
    remark: form.remark
  }

  return {
    ...copy,
    backDate: backDateTs,
    wfBaseMsg: {
      wfId: form.wfId ?? undefined,
      wfTitle: defWfTitle,
      importance: form.importance,
      nextStaffId: nextStaffId ?? form.nextStaffId ?? null
    },
    licenceBack,
    licences: selLicences
  }
}

/**
 * 证照转出、借调、注销申请保存/提交载荷（旧 LicenceTransferApply.vue:796-824）
 * licenceTransferExtend 为表单平铺值（删 applyMan/applyDate，注入 wfCode）
 */
export function buildLicenceTransferPayload(
  form: LicenceTransferFormData,
  licences: LicenceSelectRow[],
  attaches: UploadedFileItem[],
  nextStaffId?: number | string | null
): LicenceTransferSavePayload {
  const copy: Partial<LicenceTransferFormData> = { ...form }
  delete copy.applyMan
  delete copy.applyDate
  const extend: LicenceTransferEntity = {
    ...copy,
    wfCode: 'LicenceTransferApply'
  }

  return {
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: buildLicenceTransferWfTitle(form.applyManName),
      importance: form.importance,
      nextStaffId: nextStaffId ?? form.nextStaffId ?? null
    },
    licenceTransferExtend: extend,
    licenseList: licences,
    attaches
  }
}
