/**
 * 外经证开具/注销、项目开销续户、项目进度登记四表单共享纯函数（任务卡 T-0051 · 分片 D）
 * 全部为无副作用纯函数，供 4 个 composable 复用并便于单测。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - ForeignBusiCert.vue / ForeignBusiCancel.vue
 * - AccountBusi.vue
 * - ProjectProgressRegistration.vue
 * 契约保真：载荷键名、wfCode、附件键名（attaches / attachList / 无附件）与旧代码逐字一致。
 */

import { isPositiveNumber, isRequiredFilled } from './projectBidPure'
import type {
  ProjectBidAccountBusiSub,
  ProjectBidAttachItem,
  ProjectBidFlowPayload,
  ProjectBidProgressSub,
  ProjectBidWfBaseMsg
} from '@/api/flow/project-bid'
import type { ProjectBidDictItem } from '../types'

/** 校验结果（旧 validateForm 首个失败字段的 feedback/ruleTexts 文案） */
export interface CertProgressValidateResult {
  valid: boolean
  message: string
}

/** 外经证开具/注销表单顶层键（旧 data.form 除 wfBaseMsg 外的全部键，getUploadData 扁平化来源） */
export const FOREIGN_OPER_FORM_KEYS = [
  'projectName',
  'projectId',
  'wfInstId',
  'applyMan',
  'applyManName',
  'applyDate',
  'bidDate',
  'applyPrice',
  'bidPrice',
  'contractor',
  'contractorPhone',
  'address'
] as const

/** wfBaseMsg 回填表单的 4 个键（旧 form.wfBaseMsg 仅声明这 4 个键，其余响应字段丢弃） */
export const WF_BASE_MSG_FORM_KEYS = ['importance', 'wfTitle', 'wfId', 'nextStaffId'] as const

/** 开销续户表单键（旧 data.form 全部键，initformInfo 扁平化来源） */
export const ACCOUNT_BUSI_FORM_KEYS = [
  'nextStaffId',
  'wfInstId',
  'wfId',
  'wfTitle',
  'accoutTypeList',
  'openTypeList',
  'importance',
  'applyManName',
  'applyMan',
  'applyDate',
  'orgName',
  'accountDatumList',
  'reason',
  'projectName',
  'projectId',
  'bidDate',
  'bidPrice',
  'openbankAddress',
  'projectAddress',
  'contractor',
  'contractorPhone',
  'practiceSeal'
] as const

/** 项目进度登记表单键（旧 data.form 全部键，initformInfo 扁平化来源） */
export const PROJECT_PROGRESS_FORM_KEYS = [
  'nextStaffId',
  'wfInstId',
  'wfId',
  'wfTitle',
  'importance',
  'isHide',
  'applyManName',
  'applyMan',
  'orgName',
  'applyDate',
  'projectId',
  'projectName',
  'projectCode',
  'completeProducation',
  'measuredAmount',
  'totalCost',
  'allocateFund',
  'remark'
] as const

/** 旧 getUploadData:452 `new Date(bidDate).getTime()` 原样语义（兼容毫秒时间戳与日期字符串） */
export function toBidDateMillis(value: unknown): number | string {
  if (value === null || value === undefined || value === '') return ''
  const time = new Date(value as string | number).getTime()
  return Number.isFinite(time) ? time : (value as string)
}

/**
 * 旧 AccountBusi.vue:479-500 ok computed 的 wfTitle 构造（纯函数化）
 * 选中类型名依次以 '_'、'、' 拼接，无选中时退化为 '_'，最终 + '申请'
 */
export function buildAccountBusiWfTitle(
  applyManName: unknown,
  projectName: unknown,
  selectedTypeValues: unknown[],
  typeOptions: ProjectBidDictItem[]
): string {
  const name = applyManName === null || applyManName === undefined ? '' : String(applyManName)
  const project = projectName === null || projectName === undefined ? '' : String(projectName)
  let wfName = ''
  for (const selected of selectedTypeValues || []) {
    const match = (typeOptions || []).find(
      (item) => String(item.keyValue).trim() === String(selected).trim()
    )
    if (!match) continue
    const prefix = wfName ? '、' : '_'
    wfName = `${wfName}${prefix}${match.valueName ?? ''}`
  }
  wfName = wfName || '_'
  return `${name}_${project}${wfName}申请`
}

/**
 * wfBaseMsg 详情回填（旧 getBusiCert:388-392 / getDetail:622-626 公共模式）
 * 仅回填表单已声明的 4 键，未声明的响应字段直接丢弃
 */
export function applyWfBaseMsgValues(
  form: object,
  wfBaseMsg: ProjectBidWfBaseMsg | null | undefined
): void {
  if (!wfBaseMsg) return
  for (const key of WF_BASE_MSG_FORM_KEYS) {
    const val = Reflect.get(wfBaseMsg, key)
    if (val !== undefined) {
      Reflect.set(form, key, val)
    }
  }
}

/** 按显式键清单扁平化取值（旧 initformInfo/getUploadData 首步 `dict[n] = v.value`） */
function pickFormValues<T extends object>(form: object, keys: readonly string[]): T {
  const result = {} as T
  for (const key of keys) {
    Reflect.set(result, key, Reflect.get(form, key))
  }
  return result
}

/** 构造 wfBaseMsg 四键载荷（旧 getUploadData:438-440 与 initformInfo:756-762 同构） */
function buildWfBaseMsg(
  form: object,
  wfTitle: string,
  nextStaffId?: number | string | null
): ProjectBidWfBaseMsg {
  const wfInstId = Reflect.get(form, 'wfInstId') as number | string | null | undefined
  const wfId = Reflect.get(form, 'wfId') as number | string | null | undefined
  const importance = Reflect.get(form, 'importance') as number | string | null | undefined
  const formNextStaffId = Reflect.get(form, 'nextStaffId') as number | string | null | undefined
  return {
    wfInstId: wfInstId ?? '',
    wfId: wfId ?? '',
    wfTitle,
    importance: importance ?? '',
    nextStaffId: nextStaffId ?? formNextStaffId ?? ''
  }
}

/**
 * 外经证开具/注销保存提交载荷（旧 ForeignBusiCert.vue:430-455 getUploadData）
 * 扁平化顶层字段 + wfBaseMsg（wfTitle 恒用 defWfTitle）+ furtherOper 子实体（bidDate 转毫秒）
 */
export function buildForeignOperPayload(params: {
  form: object
  wfCode: string
  defaultWfTitle: string
  nextStaffId?: number | string | null
}): ProjectBidFlowPayload {
  const { form } = params
  const dict = pickFormValues<ProjectBidFlowPayload>(form, FOREIGN_OPER_FORM_KEYS)
  const wfInstId = Reflect.get(form, 'wfInstId') as number | string | null | undefined
  const projectId = Reflect.get(form, 'projectId') as number | string | null | undefined
  const applyPrice = Reflect.get(form, 'applyPrice') as number | string | null | undefined
  return {
    ...dict,
    wfBaseMsg: buildWfBaseMsg(form, params.defaultWfTitle, params.nextStaffId),
    furtherOper: {
      wfInstId: wfInstId ?? '',
      bidDate: toBidDateMillis(Reflect.get(form, 'bidDate')),
      projectId: projectId ?? '',
      applyPrice: applyPrice ?? '',
      wfCode: params.wfCode
    }
  }
}

/**
 * 开销续户保存提交载荷（旧 AccountBusi.vue:733-770 initformInfo）
 * accoutType/openType 多选数组转 '1,2' 字符串；删除 applyManName/applyDate/两个 List 键；
 * 业务体键名 accoutBusi，附件键名 attaches（与旧逐字一致）
 */
export function buildAccountBusiPayload(params: {
  form: object
  attachs: ProjectBidAttachItem[]
  wfTitle: string
  nextStaffId?: number | string | null
}): ProjectBidFlowPayload {
  const { form } = params
  const formInfo = pickFormValues<ProjectBidAccountBusiSub>(form, ACCOUNT_BUSI_FORM_KEYS)

  const accoutTypeList = Reflect.get(form, 'accoutTypeList')
  if (Array.isArray(accoutTypeList) && accoutTypeList.length > 0) {
    formInfo.accoutType = accoutTypeList.join(',')
  }
  const openTypeList = Reflect.get(form, 'openTypeList')
  if (Array.isArray(openTypeList) && openTypeList.length > 0) {
    formInfo.openType = openTypeList.join(',')
  }

  const accountDatumList = Reflect.get(form, 'accountDatumList')
  if (Array.isArray(accountDatumList)) {
    formInfo.accountDatumList = accountDatumList.map((item) => Number(item))
  }

  delete formInfo.applyManName
  delete formInfo.applyDate
  Reflect.deleteProperty(formInfo, 'accoutTypeList')
  Reflect.deleteProperty(formInfo, 'openTypeList')

  return {
    accoutBusi: formInfo,
    wfBaseMsg: buildWfBaseMsg(form, params.wfTitle, params.nextStaffId),
    attaches: params.attachs
  }
}

/**
 * 项目进度登记保存提交载荷（旧 ProjectProgressRegistration.vue:563-589 initformInfo）
 * 业务体键名 stmProjectProgressExtend，附件键名 attachList，wfCode 固定
 */
export function buildProjectProgressPayload(params: {
  form: object
  attachs: ProjectBidAttachItem[]
  defaultWfTitle: string
  nextStaffId?: number | string | null
}): ProjectBidFlowPayload {
  const { form } = params
  const formInfo = pickFormValues<ProjectBidProgressSub>(form, PROJECT_PROGRESS_FORM_KEYS)
  formInfo.wfCode = 'ProjectProgressRegistration'
  delete formInfo.applyManName
  delete formInfo.applyDate

  const isHide = Reflect.get(form, 'isHide') as number | string | null | undefined

  return {
    stmProjectProgressExtend: formInfo,
    wfBaseMsg: {
      ...buildWfBaseMsg(form, params.defaultWfTitle, params.nextStaffId),
      isHide: isHide ?? ''
    },
    attachList: params.attachs
  }
}

/** 多选数组非空判定（旧 validator required 语义的数组特化） */
function isArrayFilled(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0
}

/**
 * 外经证开具/注销提交校验（旧 ForeignBusiCert.vue:457-470 onSubmit + data.form rules）
 */
export function validateForeignOperForm(form: object): CertProgressValidateResult {
  if (!isRequiredFilled(Reflect.get(form, 'bidDate'))) {
    return { valid: false, message: '中标日期不能为空' }
  }
  const applyPrice = Reflect.get(form, 'applyPrice')
  if (!isRequiredFilled(applyPrice)) {
    return { valid: false, message: '申报总额不能为空' }
  }
  if (!isPositiveNumber(applyPrice)) {
    return { valid: false, message: '申报总额必须为有效数字' }
  }
  const bidPrice = Reflect.get(form, 'bidPrice')
  if (!isRequiredFilled(bidPrice)) {
    return { valid: false, message: '中标价格不能为空' }
  }
  if (!isPositiveNumber(bidPrice)) {
    return { valid: false, message: '中标价格不可为负' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'contractor'))) {
    return { valid: false, message: '本项目承包人不能为空' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'contractorPhone'))) {
    return { valid: false, message: '联系电话不能为空' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'address'))) {
    return { valid: false, message: '项目地点不能为空' }
  }
  return { valid: true, message: '' }
}

/**
 * 开销续户提交校验（旧 AccountBusi.vue:772-831 onSubmit）
 */
export function validateAccountBusiForm(form: object): CertProgressValidateResult {
  if (!isRequiredFilled(Reflect.get(form, 'wfTitle'))) {
    return { valid: false, message: '标题不能为空' }
  }
  const accoutTypeList = Reflect.get(form, 'accoutTypeList')
  if (!isArrayFilled(accoutTypeList)) {
    return { valid: false, message: '流程类型必选' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'projectName'))) {
    return { valid: false, message: '项目不能为空' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'bidDate'))) {
    return { valid: false, message: '中标时间不能为空' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'bidPrice'))) {
    return { valid: false, message: '中标价格不能为空' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'projectAddress'))) {
    return { valid: false, message: '项目所在地不能为空' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'contractor'))) {
    return { valid: false, message: '项目承包人不能为空' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'contractorPhone'))) {
    return { valid: false, message: '电话不能为空' }
  }

  const isCancelBranch = Array.isArray(accoutTypeList)
    ? accoutTypeList.map((item) => String(item).trim()).includes('10')
    : false
  if (!isCancelBranch) {
    if (!isRequiredFilled(Reflect.get(form, 'openbankAddress'))) {
      return { valid: false, message: '请填写开户银行所在地！' }
    }
    if (!isArrayFilled(Reflect.get(form, 'openTypeList'))) {
      return { valid: false, message: '请选择开/销户类型！' }
    }
    if (!isArrayFilled(Reflect.get(form, 'accountDatumList'))) {
      return { valid: false, message: '请选择所需资料！' }
    }
  }
  return { valid: true, message: '' }
}

/**
 * 项目进度登记提交校验（旧 ProjectProgressRegistration.vue:593-603 onSubmit + data.form rules）
 */
export function validateProjectProgressForm(form: object): CertProgressValidateResult {
  if (!isRequiredFilled(Reflect.get(form, 'completeProducation'))) {
    return { valid: false, message: '请填写完成产值' }
  }
  if (!isRequiredFilled(Reflect.get(form, 'remark'))) {
    return { valid: false, message: '请填写进度说明' }
  }
  return { valid: true, message: '' }
}
