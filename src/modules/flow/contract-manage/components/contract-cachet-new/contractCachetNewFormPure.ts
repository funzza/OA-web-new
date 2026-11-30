/**
 * 合同用章申报审批备案新版（/flow/contractcachetapplynew）纯函数与提交校验
 * 对照旧前端：ContractCachetApplyNew.vue（1,728 行）
 * 对照后端：PccRecordController.java、StmPccRecord.java、StmPccRecordExtend.java、
 *          WfPccRecord.java、StmPccRecordServiceImpl.java
 */

import type {
  ContractCachetNewDetail,
  ContractCachetNewSavePayload,
  ContractPccRecordEntity,
  ContractSignAttachItem,
  WfBaseMsgPayload
} from '../../types'
import {
  getContractBigCategoryLabel,
  getContractStateLabel,
  getYesNoLabel,
  hasNonEmptyValue,
  isValidMobilePhone,
  parseSafeNumber,
  serializeContractFileSealList,
  stripAllWhitespace,
  validateContractSignAttachList
} from '../../utils/contractManagePure'

/** 用表说明 5 条固定文案（旧 ContractCachetApplyNew.vue:469-473） */
export const CONTRACT_CACHET_NEW_INSTRUCTIONS: readonly string[] = [
  '此表作为公司项目需要以公司或分公司名义对外签约用章的合同审批备案专用表格；',
  '合同须由项目承包人或授权委托人签字确认，并附上完整定稿合同及其附件，按项目经营类型及合同类别选择相应的合同流程，准确填写流程内容后报备；',
  '经公司审批后核准用章的合同或协议，由公司行政部存档一份原件及其附件；',
  '凡未经流程申报批准的项目对外经济合同或协议一律禁止盖章，否则视为私盖公章或伪造合同，公司可依据公司管理制度进行处罚，并追究其经济及法律责任；',
  '此表在公司的审批流程由公司合约部负责办理与信息反馈，于2021年5月10日起施行。'
]

/** 表单响应式状态模型（平铺旧 form.* 全部字段，零索引签名） */
export interface ContractCachetNewFormState {
  wfInstId: string
  wfId: string
  wfTitle: string
  importance: string
  nextStaffId: string | number
  entName: string
  recMan: string
  applyMan: string
  applyManName: string
  recDate: string
  isProject: string
  isProjectName: string
  projectId: string
  projectName: string
  projectPlace: string
  projectDesc: string
  projectPrice: string
  contractBigCategory: string
  contractBigCategoryName: string
  contractCategory: string
  contractCategoryName: string
  contractType: string
  contractNum: string
  contractName: string
  contractPrice: string
  isContractModel: string
  isContractModelName: string
  reason: string
  taxTax: string
  numTentative: string
  numTentativeName: string
  signatory: string
  signatoryPrincipal: string
  signatoryPhone: string
  contractSingnDate: string
  contractOperantDate: string
  contractPeriod: string
  contractState: string
  contractStateName: string
  contractAppoint: string
  recReason: string
  contractor: string
  materielName: string
  materielUnit: string
  materielNum: string
}

/** 校验结果 */
export interface ContractCachetNewValidationResult {
  valid: boolean
  message?: string
}

/** 全量创建初始表单模型（路由切换与重置统一入口，杜绝旧字段残留） */
export function createInitialContractCachetNewForm(
  wfInstId: string | number = '',
  wfId: string | number = ''
): ContractCachetNewFormState {
  return {
    wfInstId: hasNonEmptyValue(wfInstId) ? String(wfInstId).trim() : '',
    wfId: hasNonEmptyValue(wfId) ? String(wfId).trim() : '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    entName: '',
    recMan: '',
    applyMan: '',
    applyManName: '',
    recDate: '',
    isProject: '1',
    isProjectName: '是',
    projectId: '',
    projectName: '',
    projectPlace: '',
    projectDesc: '',
    projectPrice: '',
    contractBigCategory: '',
    contractBigCategoryName: '',
    contractCategory: '',
    contractCategoryName: '',
    contractType: '',
    contractNum: '',
    contractName: '',
    contractPrice: '',
    isContractModel: '',
    isContractModelName: '',
    reason: '',
    taxTax: '',
    numTentative: '',
    numTentativeName: '',
    signatory: '',
    signatoryPrincipal: '',
    signatoryPhone: '',
    contractSingnDate: '',
    contractOperantDate: '',
    contractPeriod: '',
    contractState: '',
    contractStateName: '',
    contractAppoint: '',
    recReason: '',
    contractor: '',
    materielName: '',
    materielUnit: '',
    materielNum: ''
  }
}

/** 获取当天本地 YYYY-MM-DD 日期串 */
export function getTodayYmd(): string {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/** 将后端返回的日期（字符串 / 时间戳 / 空串）安全格式化为 YYYY-MM-DD */
export function formatDateToYmd(raw: string | number | null | undefined): string {
  if (!hasNonEmptyValue(raw)) return ''
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    const directMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed)
    if (directMatch) {
      return `${directMatch[1]}-${directMatch[2].padStart(2, '0')}-${directMatch[3].padStart(2, '0')}`
    }
    const normalized = trimmed.replace(/-/g, '/').replace(/T|Z/g, ' ').trim()
    const parsed = new Date(normalized)
    if (!Number.isNaN(parsed.getTime())) {
      const yyyy = parsed.getFullYear()
      const mm = String(parsed.getMonth() + 1).padStart(2, '0')
      const dd = String(parsed.getDate()).padStart(2, '0')
      return `${yyyy}-${mm}-${dd}`
    }
    return trimmed
  }
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return ''
  const yyyy = parsed.getFullYear()
  const mm = String(parsed.getMonth() + 1).padStart(2, '0')
  const dd = String(parsed.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/**
 * 将日期字符串转为毫秒时间戳（对齐旧 ContractCachetApplyNew.vue:1332-1337 util.formatTimeStamp）
 * 空串/无效值返回 ''，杜绝 NaN 污染提交载荷。
 */
export function toDateTimestampOrEmpty(dateText: string | null | undefined): number | string {
  if (!hasNonEmptyValue(dateText)) return ''
  const trimmed = String(dateText).trim()
  const ms = new Date(trimmed).getTime()
  return Number.isFinite(ms) ? ms : ''
}

function toSafeText(val: string | number | null | undefined): string {
  if (!hasNonEmptyValue(val)) return ''
  return String(val)
}

/**
 * 详情回填到响应式表单对象
 * 修复旧前端 L1230 `this.form.contractBigCategory.valu == 4` 拼写错导致“其他费”只读名称丢失。
 */
export function applyContractCachetNewDetail(
  form: ContractCachetNewFormState,
  detail: ContractCachetNewDetail | null | undefined
): void {
  const base = detail?.wfBaseMsg
  const rec = detail?.pccRecord

  if (base) {
    if (hasNonEmptyValue(base.wfInstId)) form.wfInstId = String(base.wfInstId)
    if (hasNonEmptyValue(base.wfId)) form.wfId = String(base.wfId)
    if (base.wfTitle !== undefined && base.wfTitle !== null) form.wfTitle = String(base.wfTitle)
    if (hasNonEmptyValue(base.importance)) form.importance = String(base.importance)
    if (hasNonEmptyValue(base.nextStaffId)) form.nextStaffId = base.nextStaffId
    if (base.applyManName) form.applyManName = base.applyManName
  }

  if (!rec) return

  if (hasNonEmptyValue(rec.wfInstId)) form.wfInstId = String(rec.wfInstId)
  if (hasNonEmptyValue(rec.wfId)) form.wfId = String(rec.wfId)
  if (hasNonEmptyValue(rec.wfTitle)) form.wfTitle = String(rec.wfTitle)
  if (hasNonEmptyValue(rec.importance)) form.importance = String(rec.importance)

  form.entName = toSafeText(rec.entName)
  form.recMan = toSafeText(rec.recMan)
  form.applyMan = hasNonEmptyValue(rec.applyMan) ? String(rec.applyMan) : form.recMan
  if (hasNonEmptyValue(rec.applyManName)) form.applyManName = String(rec.applyManName)

  form.isProject = hasNonEmptyValue(rec.isProject) ? String(rec.isProject) : '0'
  form.isProjectName = form.isProject === '1' ? '是' : '否'
  form.projectId = toSafeText(rec.projectId)
  form.projectName = toSafeText(rec.projectName)
  form.projectPlace = toSafeText(rec.projectPlace)
  form.projectDesc = toSafeText(rec.projectDesc)
  form.projectPrice = toSafeText(rec.projectPrice)

  form.contractBigCategory = toSafeText(rec.contractBigCategory)
  form.contractBigCategoryName =
    toSafeText(rec.contractBigCategoryName) || getContractBigCategoryLabel(form.contractBigCategory)
  form.contractCategory = toSafeText(rec.contractCategory)
  form.contractCategoryName = toSafeText(rec.contractCategoryName)
  form.contractType = toSafeText(rec.contractType)

  form.contractNum = toSafeText(rec.contractNum)
  form.contractName = toSafeText(rec.contractName)
  form.contractPrice = toSafeText(rec.contractPrice)

  form.isContractModel = toSafeText(rec.isContractModel)
  form.isContractModelName = getYesNoLabel(form.isContractModel)
  form.reason = toSafeText(rec.reason)

  form.taxTax = toSafeText(rec.taxTax)
  form.numTentative = toSafeText(rec.numTentative)
  form.numTentativeName = getYesNoLabel(form.numTentative)

  form.signatory = toSafeText(rec.signatory)
  form.signatoryPrincipal = toSafeText(rec.signatoryPrincipal)
  form.signatoryPhone = toSafeText(rec.signatoryPhone)

  form.contractSingnDate = formatDateToYmd(rec.contractSingnDate)
  form.contractOperantDate = formatDateToYmd(rec.contractOperantDate)
  form.contractPeriod = toSafeText(rec.contractPeriod)

  form.contractState = toSafeText(rec.contractState)
  form.contractStateName = getContractStateLabel(form.contractState)

  form.contractAppoint = toSafeText(rec.contractAppoint)
  form.recReason = toSafeText(rec.recReason)
  form.contractor = toSafeText(rec.contractor)
  form.recDate = formatDateToYmd(rec.recDate)
}

/** 校验非负有效数字（对齐旧 validator.js is_positive：非空时必须为 >= 0 的有限数值） */
function isNonNegativeNumberWhenPresent(val: string | number | null | undefined): boolean {
  if (!hasNonEmptyValue(val)) return true
  const num = parseSafeNumber(val)
  return num !== null && num >= 0
}

/**
 * 提交前全量表单校验（严格对齐旧 ContractCachetApplyNew.vue:590-783,1371-1408）
 */
export function validateContractCachetNewSubmit(
  form: ContractCachetNewFormState,
  attachs: ContractSignAttachItem[],
  settingEnableStatus: boolean
): ContractCachetNewValidationResult {
  if (!hasNonEmptyValue(form.wfTitle)) {
    return { valid: false, message: '标题不能为空' }
  }
  if (!hasNonEmptyValue(form.isProject)) {
    return { valid: false, message: '请选择是否与项目关联' }
  }
  if (!isNonNegativeNumberWhenPresent(form.projectPrice)) {
    return { valid: false, message: '工程造价必须为有效数字' }
  }
  if (!hasNonEmptyValue(form.contractBigCategory)) {
    return { valid: false, message: '请选择成本及费用归集' }
  }
  if (!hasNonEmptyValue(form.contractCategory)) {
    return { valid: false, message: '请选择合同类别' }
  }
  if (!hasNonEmptyValue(form.contractNum)) {
    return { valid: false, message: '申报合同序号不能为空' }
  }
  if (!hasNonEmptyValue(form.contractName)) {
    return { valid: false, message: '合同名称不能为空' }
  }
  if (!hasNonEmptyValue(form.contractor)) {
    return { valid: false, message: '项目承包人不能为空' }
  }
  if (!isNonNegativeNumberWhenPresent(form.contractPrice)) {
    return { valid: false, message: '合同价必须为有效数字' }
  }
  if (!hasNonEmptyValue(form.isContractModel)) {
    return { valid: false, message: '是否为合同范本不能为空' }
  }
  if (!hasNonEmptyValue(form.signatoryPrincipal)) {
    return { valid: false, message: '签约方负责人不能为空' }
  }
  if (!hasNonEmptyValue(form.signatoryPhone)) {
    return { valid: false, message: '签约方负责人电话不能为空' }
  }
  if (!hasNonEmptyValue(form.contractAppoint)) {
    return { valid: false, message: '合同价款结算支付开票约定不能为空' }
  }
  if (!hasNonEmptyValue(form.numTentative)) {
    return { valid: false, message: '数量是否暂定不能为空' }
  }
  if (!hasNonEmptyValue(form.taxTax)) {
    return { valid: false, message: '税率发票性质不能为空' }
  }
  if (!hasNonEmptyValue(form.contractSingnDate)) {
    return { valid: false, message: '合同签约日期不能为空' }
  }
  if (!hasNonEmptyValue(form.contractOperantDate)) {
    return { valid: false, message: '合同生效日期不能为空' }
  }
  if (!hasNonEmptyValue(form.contractPeriod)) {
    return { valid: false, message: '合同期限不能为空' }
  }
  if (!hasNonEmptyValue(form.contractState)) {
    return { valid: false, message: '请选择合同执行状态' }
  }

  if (!isValidMobilePhone(form.signatoryPhone)) {
    return { valid: false, message: '请输入合法的签约负责人手机号！' }
  }

  if (String(form.isProject) === '1' && !hasNonEmptyValue(form.projectName)) {
    return { valid: false, message: '请选择项目！' }
  }

  const sealErr = validateContractSignAttachList(attachs, settingEnableStatus)
  if (sealErr) {
    return { valid: false, message: sealErr }
  }

  return { valid: true }
}

/**
 * 组装保存 / 提交载荷（严格对齐旧 ContractCachetApplyNew.vue:1325-1369 与后端 WfPccRecord.java）
 * - 删除 recDate（由后端 doSave 写入）
 * - contractSingnDate / contractOperantDate 按时间戳发送
 * - fileInfos 与 fileSealList 恒传数组防 StmPccRecordServiceImpl NPE
 */
export function buildContractCachetNewPayload(
  form: ContractCachetNewFormState,
  attachs: ContractSignAttachItem[],
  settingEnableStatus: boolean
): ContractCachetNewSavePayload {
  const cleanSignatory = stripAllWhitespace(form.signatory)

  const pccRecord: ContractPccRecordEntity = {
    wfInstId: form.wfInstId,
    wfId: form.wfId,
    wfTitle: form.wfTitle,
    importance: form.importance,
    nextStaffId: form.nextStaffId,
    entName: form.entName,
    recMan: form.recMan,
    applyMan: form.applyMan || form.recMan,
    isProject: form.isProject,
    isProjectName: form.isProject === '1' ? '是' : '否',
    projectId: form.projectId,
    projectName: form.projectName,
    projectPlace: form.projectPlace,
    projectDesc: form.projectDesc,
    projectPrice: form.projectPrice,
    contractBigCategory: form.contractBigCategory,
    contractBigCategoryName: getContractBigCategoryLabel(form.contractBigCategory),
    contractCategory: form.contractCategory,
    contractCategoryName: form.contractCategoryName,
    contractType: form.contractType,
    contractNum: form.contractNum,
    contractName: form.contractName,
    contractPrice: form.contractPrice,
    isContractModel: form.isContractModel,
    isContractModelName: getYesNoLabel(form.isContractModel),
    reason: form.reason,
    taxTax: form.taxTax,
    numTentative: form.numTentative,
    numTentativeName: getYesNoLabel(form.numTentative),
    signatory: cleanSignatory,
    signatoryPrincipal: form.signatoryPrincipal,
    signatoryPhone: form.signatoryPhone,
    contractSingnDate: toDateTimestampOrEmpty(form.contractSingnDate),
    contractOperantDate: toDateTimestampOrEmpty(form.contractOperantDate),
    contractPeriod: form.contractPeriod,
    contractState: form.contractState,
    contractStateName: getContractStateLabel(form.contractState),
    contractAppoint: form.contractAppoint,
    recReason: form.recReason,
    contractor: form.contractor
  }

  const wfBaseMsg: WfBaseMsgPayload = {
    wfInstId: form.wfInstId,
    wfId: form.wfId,
    wfTitle: form.wfTitle,
    importance: form.importance,
    nextStaffId: form.nextStaffId
  }

  const safeAttachs = Array.isArray(attachs) ? attachs : []
  const fileSealList = serializeContractFileSealList(safeAttachs, settingEnableStatus)

  return {
    pccRecord,
    wfBaseMsg,
    fileInfos: safeAttachs,
    fileSealList
  }
}
