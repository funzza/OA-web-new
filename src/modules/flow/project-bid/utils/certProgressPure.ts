/**
 * 外经证开具/注销、项目开销续户、项目进度登记四表单共享纯函数（任务卡 T-0051 · 分片 D）
 * 全部为无副作用纯函数，供 4 个 composable 复用并便于单测。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - ForeignBusiCert.vue / ForeignBusiCancel.vue（两文件逐行同构，差异仅标题、wfCode、defWfTitle 后缀）
 *   - :338-340 defWfTitle = applyManName + '_' + projectName + '_' + 标题后缀
 *   - :430-455 getUploadData（扁平化 + wfBaseMsg + furtherOper 子实体 + bidDate 转毫秒）
 *   - :457-487 onSubmit（projectName 必选拦截 → validateForm → checkManTask → SelDealMan）
 *   - :183-264 data.form 各字段 rules / ruleTexts
 * - AccountBusi.vue
 *   - :479-500 ok computed 副作用写 wfTitle = userName + '_' + projectName + 类型名 + '申请'
 *   - :733-770 initformInfo（accoutType/openType 多选数组 join、删除 4 键、wfBaseMsg、attaches）
 *   - :615-654 getDetail（wfBaseMsg/accoutBusi 回填、attaches、多选 split）
 *   - :772-831 onSubmit（validateForm + accoutTypeList 不含 '10' 时的三项补充校验）
 *   - :544-551 watch bidPrice 万元五位数提示
 * - ProjectProgressRegistration.vue
 *   - :403-405 defWfTitle = projectName + '_' + applyManName + '_项目进度登记'
 *   - :563-589 initformInfo（delete applyManName/applyDate、wfCode、wfBaseMsg 带 isHide、attachList）
 *   - :462-488 getDetail（wfBaseMsg/stmProjectProgressExtend 回填、attachList）
 * 契约保真：载荷键名、wfCode、附件键名（attaches / attachList / 无附件）与旧代码逐字一致。
 */

import { isPositiveNumber, isRequiredFilled } from './projectBidPure'
import type { ProjectBidFlowPayload, ProjectBidWfBaseMsg } from '@/api/flow/project-bid'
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
  // 旧代码对不可解析值产出 NaN（JSON 序列化为 null），此处回退原值避免脏数据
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
    const match = (typeOptions || []).find((item) => String(item.keyValue) === String(selected))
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
  form: Record<string, unknown>,
  wfBaseMsg: Record<string, unknown> | null | undefined
): void {
  if (!wfBaseMsg) return
  for (const key of WF_BASE_MSG_FORM_KEYS) {
    if (wfBaseMsg[key] !== undefined) {
      form[key] = wfBaseMsg[key]
    }
  }
}

/** 按显式键清单扁平化取值（旧 initformInfo/getUploadData 首步 `dict[n] = v.value`） */
function pickFormValues(
  form: Record<string, unknown>,
  keys: readonly string[]
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const key of keys) {
    result[key] = form[key]
  }
  return result
}

/** 构造 wfBaseMsg 四键载荷（旧 getUploadData:438-440 与 initformInfo:756-762 同构） */
function buildWfBaseMsg(
  form: Record<string, unknown>,
  wfTitle: string,
  nextStaffId?: number | string | null
): ProjectBidWfBaseMsg {
  return {
    wfInstId: (form.wfInstId ?? '') as number | string,
    wfId: (form.wfId ?? '') as number | string,
    wfTitle,
    importance: (form.importance ?? '') as number | string,
    nextStaffId: (nextStaffId ?? form.nextStaffId ?? '') as number | string
  }
}

/**
 * 外经证开具/注销保存提交载荷（旧 ForeignBusiCert.vue:430-455 getUploadData）
 * 扁平化顶层字段 + wfBaseMsg（wfTitle 恒用 defWfTitle）+ furtherOper 子实体（bidDate 转毫秒）
 * 注意：旧代码该表单无附件上传区，载荷不含 attachs/attaches 键
 */
export function buildForeignOperPayload(params: {
  form: Record<string, unknown>
  wfCode: string
  defaultWfTitle: string
  nextStaffId?: number | string | null
}): ProjectBidFlowPayload {
  const { form } = params
  const dict = pickFormValues(form, FOREIGN_OPER_FORM_KEYS)
  return {
    ...dict,
    wfBaseMsg: buildWfBaseMsg(form, params.defaultWfTitle, params.nextStaffId),
    furtherOper: {
      wfInstId: form.wfInstId ?? '',
      bidDate: toBidDateMillis(form.bidDate),
      projectId: form.projectId ?? '',
      applyPrice: form.applyPrice ?? '',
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
  form: Record<string, unknown>
  attachs: unknown[]
  wfTitle: string
  nextStaffId?: number | string | null
}): ProjectBidFlowPayload {
  const { form } = params
  const formInfo = pickFormValues(form, ACCOUNT_BUSI_FORM_KEYS)

  const accoutTypeList = form.accoutTypeList
  if (Array.isArray(accoutTypeList) && accoutTypeList.length > 0) {
    formInfo.accoutType = accoutTypeList.join(',')
  }
  const openTypeList = form.openTypeList
  if (Array.isArray(openTypeList) && openTypeList.length > 0) {
    formInfo.openType = openTypeList.join(',')
  }

  // 旧代码对所需资料多选做 parseInt 规整（getDetail:632-637），此处提交侧统一转数字
  const accountDatumList = form.accountDatumList
  if (Array.isArray(accountDatumList)) {
    formInfo.accountDatumList = accountDatumList.map((item) => Number(item))
  }

  delete formInfo.applyManName
  delete formInfo.applyDate
  delete formInfo.accoutTypeList
  delete formInfo.openTypeList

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
  form: Record<string, unknown>
  attachs: unknown[]
  defaultWfTitle: string
  nextStaffId?: number | string | null
}): ProjectBidFlowPayload {
  const { form } = params
  const formInfo = pickFormValues(form, PROJECT_PROGRESS_FORM_KEYS)
  formInfo.wfCode = 'ProjectProgressRegistration'
  delete formInfo.applyManName
  delete formInfo.applyDate

  return {
    stmProjectProgressExtend: formInfo,
    wfBaseMsg: {
      ...buildWfBaseMsg(form, params.defaultWfTitle, params.nextStaffId),
      isHide: (form.isHide ?? '') as number | string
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
 * 顺序与旧 Object.values(form) 遍历顺序一致：bidDate → applyPrice → bidPrice →
 * contractor → contractorPhone → address；projectName 必选由调用方先行拦截
 */
export function validateForeignOperForm(form: Record<string, unknown>): CertProgressValidateResult {
  if (!isRequiredFilled(form.bidDate)) {
    return { valid: false, message: '中标日期不能为空' }
  }
  if (!isRequiredFilled(form.applyPrice)) {
    return { valid: false, message: '申报总额不能为空' }
  }
  if (!isPositiveNumber(form.applyPrice)) {
    return { valid: false, message: '申报总额必须为有效数字' }
  }
  if (!isRequiredFilled(form.bidPrice)) {
    return { valid: false, message: '中标价格不能为空' }
  }
  if (!isPositiveNumber(form.bidPrice)) {
    return { valid: false, message: '中标价格不可为负' }
  }
  if (!isRequiredFilled(form.contractor)) {
    return { valid: false, message: '本项目承包人不能为空' }
  }
  if (!isRequiredFilled(form.contractorPhone)) {
    return { valid: false, message: '联系电话不能为空' }
  }
  if (!isRequiredFilled(form.address)) {
    return { valid: false, message: '项目地点不能为空' }
  }
  return { valid: true, message: '' }
}

/**
 * 开销续户提交校验（旧 AccountBusi.vue:772-831 onSubmit）
 * 先跑 data.form rules（顺序同旧 Object.values），再跑 accoutTypeList 不含 '10'
 * （注销分公司）时的开户银行所在地 / 开销户类型 / 所需资料三项补充校验
 */
export function validateAccountBusiForm(form: Record<string, unknown>): CertProgressValidateResult {
  if (!isRequiredFilled(form.wfTitle)) {
    return { valid: false, message: '标题不能为空' }
  }
  if (!isArrayFilled(form.accoutTypeList)) {
    return { valid: false, message: '流程类型必选' }
  }
  if (!isRequiredFilled(form.projectName)) {
    return { valid: false, message: '项目不能为空' }
  }
  if (!isRequiredFilled(form.bidDate)) {
    return { valid: false, message: '中标时间不能为空' }
  }
  if (!isRequiredFilled(form.bidPrice)) {
    return { valid: false, message: '中标价格不能为空' }
  }
  if (!isRequiredFilled(form.projectAddress)) {
    return { valid: false, message: '项目所在地不能为空' }
  }
  if (!isRequiredFilled(form.contractor)) {
    return { valid: false, message: '项目承包人不能为空' }
  }
  if (!isRequiredFilled(form.contractorPhone)) {
    return { valid: false, message: '电话不能为空' }
  }

  // 旧代码注释：10 是注销分公司，这时候不一定注销银行账户（AccountBusi.vue:794）
  const accoutTypeList = form.accoutTypeList
  const isCancelBranch = Array.isArray(accoutTypeList)
    ? accoutTypeList.map((item) => String(item)).includes('10')
    : false
  if (!isCancelBranch) {
    if (!isRequiredFilled(form.openbankAddress)) {
      return { valid: false, message: '请填写开户银行所在地！' }
    }
    if (!isArrayFilled(form.openTypeList)) {
      return { valid: false, message: '请选择开/销户类型！' }
    }
    if (!isArrayFilled(form.accountDatumList)) {
      return { valid: false, message: '请选择所需资料！' }
    }
  }
  return { valid: true, message: '' }
}

/**
 * 项目进度登记提交校验（旧 ProjectProgressRegistration.vue:593-603 onSubmit + data.form rules）
 * 仅校验模板中实际渲染且规则生效的字段：completeProducation、remark。
 * 旧代码对已注释隐藏的 measuredAmount/totalCost/allocateFund 仍保留 required 规则，
 * 会导致新表单永不可提交（疑似缺陷，只登记不擅改，见任务汇报第五节）；
 * 这三个字段仍随载荷原样透传，接口契约不变。
 */
export function validateProjectProgressForm(
  form: Record<string, unknown>
): CertProgressValidateResult {
  if (!isRequiredFilled(form.completeProducation)) {
    return { valid: false, message: '请填写完成产值' }
  }
  if (!isRequiredFilled(form.remark)) {
    return { valid: false, message: '请填写进度说明' }
  }
  return { valid: true, message: '' }
}
