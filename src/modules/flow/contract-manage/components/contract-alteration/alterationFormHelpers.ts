/**
 * 合同变更流程表单模型、详情回填、提交校验与载荷组装纯函数（任务卡 T-0099）
 */
import type {
  ContractChangeDetail,
  ContractChangeSavePayload,
  ContractSignAttachItem
} from '../../types'
import {
  getChangeCategoryLabel,
  hasNonEmptyValue,
  parseSafeNumber,
  serializeContractFileSealList,
  stripAllWhitespace
} from '../../utils/contractManagePure'

/** 合同变更表单响应式模型 */
export interface AlterationOfContractFormData {
  wfInstId: number | string
  wfId: number | string
  wfTitle: string
  importance: string
  nextStaffId: number | string
  applyMan: number | string
  applyManName: string
  projectId: number | string
  projectName: string
  contractId: number | string
  contractName: string
  changeCategory: string
  changeCategoryName: string
  originalContractAmount: number | string
  revisedContractAmount: number | string
  paidAmount: number | string
  receivedInvoiceAmount: number | string
  settlementAmount: number | string
  signatory: string
  signatoryPrincipal: string
  signatoryPhone: string
  remark: string
}

/** 构造全新初始表单（用于首次挂载与路由 query 切换全量重置，防止跨单残留） */
export function createInitialAlterationForm(
  wfInstId: number | string = '',
  wfId: number | string = ''
): AlterationOfContractFormData {
  return {
    wfInstId,
    wfId,
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    projectId: '',
    projectName: '',
    contractId: '',
    contractName: '',
    changeCategory: '',
    changeCategoryName: '',
    originalContractAmount: '',
    revisedContractAmount: '',
    paidAmount: '',
    receivedInvoiceAmount: '',
    settlementAmount: '',
    signatory: '',
    signatoryPrincipal: '',
    signatoryPhone: '',
    remark: ''
  }
}

export function normalizeAlterationText(raw: unknown): string {
  if (!hasNonEmptyValue(raw)) return ''
  return String(raw)
}

export function normalizeAlterationNumeric(
  raw: number | string | null | undefined
): number | string {
  return hasNonEmptyValue(raw) ? raw : ''
}

/** 将后端详情回填至响应式表单（防御 Jackson null -> "" 与数值型 changeCategory 失配） */
export function applyContractChangeDetail(
  target: AlterationOfContractFormData,
  detail: ContractChangeDetail
): void {
  const base = detail.wfBaseMsg
  const ext = detail.contractChangeExtend

  if (base) {
    if (hasNonEmptyValue(base.wfInstId)) target.wfInstId = base.wfInstId
    if (hasNonEmptyValue(base.wfId)) target.wfId = base.wfId
    if (hasNonEmptyValue(base.wfTitle)) target.wfTitle = String(base.wfTitle)
    if (hasNonEmptyValue(base.importance)) target.importance = String(base.importance)
    if (hasNonEmptyValue(base.nextStaffId)) target.nextStaffId = base.nextStaffId
    if (hasNonEmptyValue(base.applyManName)) target.applyManName = String(base.applyManName)
  }

  if (ext) {
    if (hasNonEmptyValue(ext.wfInstId)) target.wfInstId = ext.wfInstId
    if (hasNonEmptyValue(ext.wfId)) target.wfId = ext.wfId
    if (hasNonEmptyValue(ext.applyMan)) target.applyMan = ext.applyMan
    if (hasNonEmptyValue(ext.applyManName)) target.applyManName = String(ext.applyManName)
    if (hasNonEmptyValue(ext.projectId)) target.projectId = ext.projectId
    target.projectName = normalizeAlterationText(ext.projectName)
    if (hasNonEmptyValue(ext.contractId)) target.contractId = ext.contractId
    target.contractName = normalizeAlterationText(ext.contractName)
    target.changeCategory = hasNonEmptyValue(ext.changeCategory)
      ? String(ext.changeCategory).trim()
      : ''
    target.changeCategoryName =
      getChangeCategoryLabel(target.changeCategory) ||
      normalizeAlterationText(ext.changeCategoryName)
    target.originalContractAmount = normalizeAlterationNumeric(ext.originalContractAmount)
    // 方案 5-A1：正式提交时为覆写旧列写入的 0.00 仅作持久层清零，详情回填时非当前分类金额强制置空
    // 防止详情泄露或切回对应分类时冒充有效已填金额跳过必填校验
    target.revisedContractAmount =
      target.changeCategory === '1' ? normalizeAlterationNumeric(ext.revisedContractAmount) : ''
    target.paidAmount =
      target.changeCategory === '3' ? normalizeAlterationNumeric(ext.paidAmount) : ''
    target.receivedInvoiceAmount =
      target.changeCategory === '3' ? normalizeAlterationNumeric(ext.receivedInvoiceAmount) : ''
    target.settlementAmount =
      target.changeCategory === '3' ? normalizeAlterationNumeric(ext.settlementAmount) : ''
    target.signatory = normalizeAlterationText(ext.signatory)
    target.signatoryPrincipal = normalizeAlterationText(ext.signatoryPrincipal)
    target.signatoryPhone = normalizeAlterationText(ext.signatoryPhone)
    target.remark = normalizeAlterationText(ext.remark)
  }
}

/** 合同变更 4 个金额列已落库非空标志（Owner 终审方案 5-A1-Guard） */
export interface PersistedAmountFlags {
  revisedContractAmount: boolean
  paidAmount: boolean
  receivedInvoiceAmount: boolean
  settlementAmount: boolean
}

export const PERSISTED_AMOUNT_CLEAR_BLOCK_MESSAGE =
  '后端不支持将已存金额清空为留空，请先填写金额（支持填 0）后再保存'

export function createInitialPersistedAmountFlags(): PersistedAmountFlags {
  return {
    revisedContractAmount: false,
    paidAmount: false,
    receivedInvoiceAmount: false,
    settlementAmount: false
  }
}

function isPersistedColumnNonEmpty(raw: number | string | null | undefined): boolean {
  if (raw === null || raw === undefined) return false
  if (typeof raw === 'string') return raw.trim() !== ''
  return true
}

/**
 * 按 GET /info 原始字段逐列登记已落库非空标志（方案 5-A1-Guard）
 * 注意：后端 updateByPrimaryKeySelective 跳过 BigDecimal null，库表已存 0 / '0' / 非零数值均置 true，
 * 仅 '' / null / undefined 保持 false。
 */
export function markPersistedAmountFlagsFromDetail(
  target: PersistedAmountFlags,
  detail?: ContractChangeDetail | null
): void {
  const ext = detail?.contractChangeExtend
  if (!ext) return
  if (isPersistedColumnNonEmpty(ext.revisedContractAmount)) {
    target.revisedContractAmount = true
  }
  if (isPersistedColumnNonEmpty(ext.paidAmount)) {
    target.paidAmount = true
  }
  if (isPersistedColumnNonEmpty(ext.receivedInvoiceAmount)) {
    target.receivedInvoiceAmount = true
  }
  if (isPersistedColumnNonEmpty(ext.settlementAmount)) {
    target.settlementAmount = true
  }
}

/**
 * 本会话内 save / submit 成功后，按实际发送载荷的四列金额同步登记已落库非空标志（含显式 0）
 */
export function markPersistedAmountFlagsFromPayload(
  target: PersistedAmountFlags,
  payload: ContractChangeSavePayload
): void {
  const ext = payload.contractChangeExtend
  if (!ext) return
  if (isPersistedColumnNonEmpty(ext.revisedContractAmount)) {
    target.revisedContractAmount = true
  }
  if (isPersistedColumnNonEmpty(ext.paidAmount)) {
    target.paidAmount = true
  }
  if (isPersistedColumnNonEmpty(ext.receivedInvoiceAmount)) {
    target.receivedInvoiceAmount = true
  }
  if (isPersistedColumnNonEmpty(ext.settlementAmount)) {
    target.settlementAmount = true
  }
}

/**
 * 草稿保存前置校验（Owner 终审方案 5-A1-Guard）：
 * 1. 先校验已选定变更合同（防后端 doSave 无 contractId 锁合同/落库异常）；
 * 2. 若当前变更类别下的金额列已在库表落库非空（含 0）而当前表单留空，前置拦截并提示，
 *    阻断通过保存切类绕过后端 updateByPrimaryKeySelective 跳空留存 0.00 的二次提交风险。
 */
export function validateContractAlterationForSave(
  form: AlterationOfContractFormData,
  persistedFlags: PersistedAmountFlags
): { valid: boolean; message?: string } {
  if (!hasNonEmptyValue(form.contractId)) {
    return { valid: false, message: '请先选择变更合同后再保存' }
  }

  const category = String(form.changeCategory ?? '').trim()
  if (
    category === '1' &&
    persistedFlags.revisedContractAmount &&
    !hasNonEmptyValue(form.revisedContractAmount)
  ) {
    return { valid: false, message: PERSISTED_AMOUNT_CLEAR_BLOCK_MESSAGE }
  }

  if (
    category === '3' &&
    ((persistedFlags.paidAmount && !hasNonEmptyValue(form.paidAmount)) ||
      (persistedFlags.receivedInvoiceAmount && !hasNonEmptyValue(form.receivedInvoiceAmount)) ||
      (persistedFlags.settlementAmount && !hasNonEmptyValue(form.settlementAmount)))
  ) {
    return { valid: false, message: PERSISTED_AMOUNT_CLEAR_BLOCK_MESSAGE }
  }

  return { valid: true }
}

/** 提交前必填与金额校验（对齐旧 AlterationOfContract.vue:910-955 并防御空串 "" 与负值） */
export function validateContractAlterationForSubmit(form: AlterationOfContractFormData): {
  valid: boolean
  message?: string
} {
  if (!hasNonEmptyValue(form.projectId)) {
    return { valid: false, message: '请选择相关项目' }
  }
  if (!hasNonEmptyValue(form.contractId)) {
    return { valid: false, message: '请选择合同' }
  }
  if (!hasNonEmptyValue(form.changeCategory)) {
    return { valid: false, message: '请选择变更类型' }
  }
  if (!hasNonEmptyValue(form.remark)) {
    return { valid: false, message: '请填写变更说明' }
  }

  const category = String(form.changeCategory).trim()
  if (category === '1') {
    const revised = parseSafeNumber(form.revisedContractAmount)
    if (revised === null || revised < 0) {
      return { valid: false, message: '请填写变更后金额' }
    }
  } else if (category === '3') {
    const paid = parseSafeNumber(form.paidAmount)
    if (paid === null || paid < 0) {
      return { valid: false, message: '请填写已支付金额' }
    }
    const invoiced = parseSafeNumber(form.receivedInvoiceAmount)
    if (invoiced === null || invoiced < 0) {
      return { valid: false, message: '请填写已开票金额' }
    }
    const settlement = parseSafeNumber(form.settlementAmount)
    if (settlement === null || settlement < 0) {
      return { valid: false, message: '请先填写结算金额' }
    }
  }

  return { valid: true }
}

/**
 * 组装保存/提交载荷（Owner D17 方案 5-A1）
 * 后端 ProjectContractChangeServiceImpl:112 调 updateByPrimaryKeySelective 会跳过 null（Jackson 将 "" 解析为 BigDecimal null），
 * 存在无法将已落库非空 DECIMAL 列置回 NULL 的固有物理上限，且 BackupServiceImpl:1255-1259,1898 归档回写 change_price 未判断 changeCategory == 1：
 * - mode === 'save'（草稿保存）：非当前分类金额保持发送 ''，避免向数据库写入伪 0 导致后续切回对应分类留空误过提交校验；
 * - mode === 'submit'（正式提交）：已选变更类别时对非当前分类金额显式传 0 覆写库表旧列为 0.00，守住归档回写零污染红线；
 * - 当前分类金额字段在 save/submit 模式下均原样透传表单值（保留用户明确填写 0 正常保存回填的能力）。
 */
export function buildContractAlterationPayload(params: {
  form: AlterationOfContractFormData
  wfTitle: string
  attachs: ContractSignAttachItem[]
  settingEnableStatus: boolean
  mode: 'save' | 'submit'
}): ContractChangeSavePayload {
  const { form, wfTitle, attachs, settingEnableStatus, mode } = params
  const normalizedSignatory = stripAllWhitespace(form.signatory)
  const category = String(form.changeCategory ?? '').trim()
  const isKnownCategory = category === '1' || category === '2' || category === '3'
  const inactiveAmountValue: '' | 0 = mode === 'submit' ? 0 : ''
  const safeAttachs: ContractSignAttachItem[] = Array.isArray(attachs)
    ? normalizedSignatory
      ? attachs
      : attachs.map((item) => (item.corporateSeal ? { ...item, corporateSeal: false } : item))
    : []

  const revisedContractAmount = !isKnownCategory
    ? form.revisedContractAmount
    : category === '1'
      ? form.revisedContractAmount
      : inactiveAmountValue
  const paidAmount = !isKnownCategory
    ? form.paidAmount
    : category === '3'
      ? form.paidAmount
      : inactiveAmountValue
  const receivedInvoiceAmount = !isKnownCategory
    ? form.receivedInvoiceAmount
    : category === '3'
      ? form.receivedInvoiceAmount
      : inactiveAmountValue
  const settlementAmount = !isKnownCategory
    ? form.settlementAmount
    : category === '3'
      ? form.settlementAmount
      : inactiveAmountValue

  return {
    wfBaseMsg: {
      wfInstId: hasNonEmptyValue(form.wfInstId) ? form.wfInstId : '',
      wfId: hasNonEmptyValue(form.wfId) ? form.wfId : '',
      wfTitle,
      importance: hasNonEmptyValue(form.importance) ? form.importance : '1',
      nextStaffId: hasNonEmptyValue(form.nextStaffId) ? form.nextStaffId : ''
    },
    contractChangeExtend: {
      wfInstId: hasNonEmptyValue(form.wfInstId) ? form.wfInstId : '',
      wfId: hasNonEmptyValue(form.wfId) ? form.wfId : '',
      wfTitle,
      importance: hasNonEmptyValue(form.importance) ? form.importance : '1',
      nextStaffId: hasNonEmptyValue(form.nextStaffId) ? form.nextStaffId : '',
      applyMan: hasNonEmptyValue(form.applyMan) ? form.applyMan : '',
      applyManName: form.applyManName,
      projectId: hasNonEmptyValue(form.projectId) ? form.projectId : '',
      projectName: form.projectName,
      contractId: hasNonEmptyValue(form.contractId) ? form.contractId : '',
      contractName: form.contractName,
      changeCategory: category,
      changeCategoryName: getChangeCategoryLabel(category),
      originalContractAmount: form.originalContractAmount,
      revisedContractAmount,
      paidAmount,
      receivedInvoiceAmount,
      settlementAmount,
      signatory: normalizedSignatory,
      signatoryPrincipal: form.signatoryPrincipal,
      signatoryPhone: form.signatoryPhone,
      remark: form.remark
    },
    attaches: safeAttachs,
    fileSealList: serializeContractFileSealList(safeAttachs, settingEnableStatus)
  }
}
