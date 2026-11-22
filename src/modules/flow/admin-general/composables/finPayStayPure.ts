/**
 * 行政请款与后勤住宿类流程表单纯函数（任务卡 T-0050 · 分片 C）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/admin_office/FinancialInvitationApply.vue:823-869（载荷组装与提交校验）
 * - src/views/flow/form/admin_office/FinancialInvitationApply.vue:706-710,786-789（附件 fileType/attachType 补全）
 * - src/views/flow/form/admin_office/StateOutApply.vue:518-542（载荷组装）
 * 接口契约零改动：载荷键集、字段名与旧 initformInfo 逐一对应。
 */

import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type {
  FinPayEntity,
  FinPaySaveSubmitPayload,
  StayEntity,
  StaySaveSubmitPayload
} from '@/api/flow/admin-general'
import type { FinPayFormModel, StayFormModel } from '../types'
import { FIN_PAY_DEPOSIT_TYPE, WF_CODE_STATE_OUT_APPLY } from '../types'
import { isPositiveValue, isRequiredValue, isEmptyValue } from '../utils/adminGeneralPure'

/** 创建请款单初始表单模型 */
export function createInitialFinPayForm(
  wfInstId: number | string | null = null,
  wfId: number | string | null = null
): FinPayFormModel {
  return {
    nextStaffId: null,
    wfInstId,
    wfId,
    attachs: [],
    wfTitle: '',
    importance: '1',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    projectName: '',
    projectId: '',
    projectCode: '',
    depositDisplay: '',
    transferAmount: '',
    orgname: '',
    outBank: '',
    outName: '',
    outAccount: '',
    jbName: '',
    zzinfo: '',
    remark: '',
    zzremark: '',
    contant: '',
    depositDesc: '',
    depositType: FIN_PAY_DEPOSIT_TYPE
  }
}

/** 创建入退宿初始表单模型 */
export function createInitialStayForm(
  wfInstId: number | string | null = null,
  wfId: number | string | null = null
): StayFormModel {
  return {
    nextStaffId: null,
    wfInstId,
    wfId,
    wfTitle: '',
    stayPerson: '',
    sex: '',
    sexName: '',
    stayNumber: '',
    inOutStayName: '',
    inOutStay: '',
    isContinue: '',
    isContinueName: '',
    remark: '',
    phone: '',
    applyManName: '',
    applyMan: '',
    applyDate: '',
    orgName: ''
  }
}

/**
 * 请款单业务实体（旧 initformInfo 的 finPay：表单全部键（含 attachs），删 applyMan/applyDate）
 */
export function buildFinPayEntity(form: FinPayFormModel): FinPayEntity {
  const copy: Partial<FinPayFormModel> = { ...form }
  delete copy.applyMan
  delete copy.applyDate
  return copy
}

/**
 * 请款单保存/提交载荷（旧 initformInfo：{ finPay, attachs, wfBaseMsg }，:843-847）
 * 执行顺序复刻旧 :830-846：先组 wfBaseMsg（键序 wfId、wfTitle、importance、nextStaffId、wfInstId），
 * :837 `formInfo.wfBaseMsg = wfBaseMsg` 使 finPay 实体内嵌一份与顶层**同一个** wfBaseMsg
 * 对象（冗余键按 AGENTS.md「即使旧参数看似冗余也原样保留」逐字保留，位于表单键之后）；
 * wfId/wfInstId 空值按 null 收敛为缺省键（对齐 useHolidayForm 载荷口径）
 */
export function buildFinPayPayload(
  form: FinPayFormModel,
  attachs: UploadedFileItem[]
): FinPaySaveSubmitPayload {
  const finPay = buildFinPayEntity(form)
  finPay.attachs = attachs
  const wfBaseMsg: WfBaseMsgPayload = {
    wfId: form.wfId ?? undefined,
    wfTitle: form.wfTitle,
    importance: form.importance,
    nextStaffId: form.nextStaffId,
    wfInstId: form.wfInstId ?? undefined
  }
  finPay.wfBaseMsg = wfBaseMsg
  return {
    finPay,
    attachs,
    wfBaseMsg
  }
}

/**
 * 入退宿业务实体（旧 initformInfo 的 stay：表单全部键，删 applyManName/applyDate，附加 wfCode）
 */
export function buildStayEntity(form: StayFormModel): StayEntity {
  const copy: Partial<StayFormModel> = { ...form }
  delete copy.applyManName
  delete copy.applyDate
  return {
    ...copy,
    wfCode: WF_CODE_STATE_OUT_APPLY
  }
}

/**
 * 入退宿保存/提交载荷（旧 initformInfo：{ stay, wfBaseMsg, fileInfos }，:536-539）
 * wfBaseMsg 键序与旧一致：wfInstId、wfId、wfTitle、nextStaffId；
 * wfId/wfInstId 空值按 null 收敛为缺省键（同 buildFinPayPayload 口径）
 */
export function buildStayPayload(
  form: StayFormModel,
  attachs: UploadedFileItem[]
): StaySaveSubmitPayload {
  return {
    stay: buildStayEntity(form),
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: form.wfTitle,
      nextStaffId: form.nextStaffId
    },
    fileInfos: attachs
  }
}

/** 请款单提交校验结果（对齐旧 onSubmit 的提示文案） */
export interface FinPayValidateResult {
  valid: boolean
  message: string
}

/**
 * 请款单草稿保存前置校验（LI-080）
 * 后端 StmFinPayServiceImpl.java:63 无条件执行 depositDisplay.divide(W)，
 * 必须拦截空值（含 Jackson 空串 ""）及非数值输入，严禁裸用 Number("") === 0 误放行。
 */
export function validateFinPaySave(form: FinPayFormModel): FinPayValidateResult {
  const raw = form.depositDisplay
  if (
    raw === null ||
    raw === undefined ||
    (typeof raw === 'string' && raw.trim() === '') ||
    isEmptyValue(raw)
  ) {
    return { valid: false, message: '请先填写申请金额后再保存草稿' }
  }
  if (!Number.isFinite(Number(raw))) {
    return { valid: false, message: '申请金额必须为有效数字' }
  }
  return { valid: true, message: '' }
}

/**
 * 请款单提交校验（旧 onSubmit：先手检 projectName，再 validateForm 规则链，:852-869）
 * 规则链顺序与旧 form 键声明顺序一致：wfTitle → applyManName → depositDisplay
 * → transferAmount(required|is_positive) → outBank；
 * depositType 旧规则为 required 但无 UI 且默认 '4' 恒成立，不参与校验。
 */
export function validateFinPaySubmit(form: FinPayFormModel): FinPayValidateResult {
  if (isEmptyValue(form.projectName)) {
    return { valid: false, message: '请选择项目！' }
  }
  if (!isRequiredValue(form.wfTitle)) {
    return { valid: false, message: '标题不能为空' }
  }
  if (!isRequiredValue(form.applyManName)) {
    return { valid: false, message: '申请人不能为空' }
  }
  if (!isRequiredValue(form.depositDisplay)) {
    return { valid: false, message: '申请金额必须为有效数字' }
  }
  if (!isRequiredValue(form.transferAmount) || !isPositiveValue(form.transferAmount)) {
    return { valid: false, message: '本项目转款合计必须为有效数字' }
  }
  if (!isRequiredValue(form.outBank)) {
    return { valid: false, message: '转出开户行不能为空' }
  }
  return { valid: true, message: '' }
}

/** 附件扩展名（旧 :708,788：fileName 最后一段） */
export function resolveAttachFileType(fileName: unknown): string {
  const name = String(fileName ?? '')
  return name.substring(name.lastIndexOf('.') + 1)
}

/**
 * 上传成功回补 attachType 与 fileType（旧 onImport：:786-789）
 * 已带同类型与扩展名的既有附件（详情回填）原样返回
 */
export function withAttachType(item: UploadedFileItem, attachType: number): UploadedFileItem {
  if (Number(item.attachType) === attachType && item.fileType) return item
  return { ...item, attachType, fileType: resolveAttachFileType(item.fileName) }
}

/** 详情附件统一补全 fileType（旧 getDetail：:706-710） */
export function normalizeAttachFileType(item: UploadedFileItem): UploadedFileItem {
  return { ...item, fileType: resolveAttachFileType(item.fileName) }
}
