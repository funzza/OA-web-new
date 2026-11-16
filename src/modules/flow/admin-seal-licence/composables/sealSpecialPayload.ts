/**
 * 行政印章与证照类流程：Subagent C 三流程载荷构造与提交前校验纯函数
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 实验室项目合同用章：ProjectCachetApply.vue:620-674（getUploadData）、:549-587（doSubmit）、:691（validateForm）
 * - 检测业务报告：ProjectCachetSubjectReport.vue:708-743（getUploadData）、:660-675（doSubmit）、:767（validateForm）
 * - 南昌县合同用章：ProjectContractCachetApply.vue:695-721（initformInfo）、:723-763（onSubmit/doSubmit）
 * 字段校验规则语义对齐旧 common/js/utils/validator.js：
 * - required（:88-95）：仅 ''/null/undefined 视为空，数字 0 视为有值
 * - is_positive（:54,84-86）：空串与 0 通过，其余须匹配 positive 正则
 * - validateForm（:478-507）：按表单声明顺序取第一个失败字段的 ruleTexts 作为提示
 */

import { formatToTimeStamp } from '../utils/date'
import type {
  AdminSealLicenceValidationResult,
  LabCcFormData,
  ProjectCachetFormData,
  SubjectReportFormData,
  UploadedFileItem
} from '../types'
import type {
  LabCcSavePayload,
  LabSubjectReportSavePayload,
  ProjectCachetEntity,
  ProjectCachetSavePayload
} from '@/api/flow/admin-seal-licence'
import { restoreLabSubjects, type LabServiceItem } from './sealSpecial'

/* ------------------------------------------------------------------ */
/* 一、载荷构造                                                        */
/* ------------------------------------------------------------------ */

/** 流程基础信息载荷公共入参 */
interface WfBaseMsgParams {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle: string
  importance?: number | string
  nextStaffId?: number | string | null
}

function buildWfBaseMsg(params: WfBaseMsgParams) {
  return {
    wfInstId: params.wfInstId ?? undefined,
    wfId: params.wfId ?? undefined,
    wfTitle: params.wfTitle,
    importance: params.importance,
    nextStaffId: params.nextStaffId ?? null
  }
}

/**
 * 实验室项目合同用章保存/提交载荷
 * 对照旧 ProjectCachetApply.vue:620-674：wfBaseMsg + labcc（含 subjects 还原与两个日期时间戳）
 */
export function buildLabSavePayload(params: {
  form: LabCcFormData
  attachs: UploadedFileItem[]
  itemService: LabServiceItem[]
  wfTitle: string
  nextStaffId?: number | string | null
}): LabCcSavePayload {
  const { form } = params
  return {
    wfBaseMsg: buildWfBaseMsg({
      wfInstId: form.wfInstId,
      wfId: form.wfId,
      wfTitle: params.wfTitle,
      importance: form.importance,
      nextStaffId: params.nextStaffId ?? form.nextStaffId ?? null
    }),
    labcc: {
      wfInstId: form.wfInstId ?? undefined,
      payType: form.payType,
      projectName: form.projectName,
      projectAddr: form.projectAddr,
      totalServiceFee: form.totalServiceFee,
      applyDate: formatToTimeStamp(form.applyDate),
      projectContents: form.projectContents,
      projectLeader: form.projectLeader,
      dateContract: formatToTimeStamp(form.dateContract),
      contractType: form.contractType,
      attachs: params.attachs,
      subjects: restoreLabSubjects(params.itemService)
    }
  }
}

/**
 * 检测业务报告出具审批保存/提交载荷
 * 对照旧 ProjectCachetSubjectReport.vue:708-743：wfBaseMsg + labCcSubjectReportExtend + 顶层 attachList
 */
export function buildSubjectReportSavePayload(params: {
  form: SubjectReportFormData
  attachs: UploadedFileItem[]
  wfTitle: string
  nextStaffId?: number | string | null
}): LabSubjectReportSavePayload {
  const { form } = params
  return {
    wfBaseMsg: buildWfBaseMsg({
      wfInstId: form.wfInstId,
      wfId: form.wfId,
      wfTitle: params.wfTitle,
      importance: form.importance,
      nextStaffId: params.nextStaffId ?? form.nextStaffId ?? null
    }),
    labCcSubjectReportExtend: {
      wfInstId: form.wfInstId ?? undefined,
      subjectId: form.subjectId,
      client: form.client,
      reportCode: form.reportCode,
      outputTime: formatToTimeStamp(form.outputTime),
      projectName: form.projectName,
      subjectName: form.subjectName,
      remark: form.remark
    },
    attachList: params.attachs
  }
}

/**
 * 南昌县分公司合同用章申报备案保存/提交载荷
 * 对照旧 ProjectContractCachetApply.vue:695-721：表单值平铺 + 三个日期时间戳 + typeContract 传路由值
 */
export function buildSellSavePayload(params: {
  form: ProjectCachetFormData
  attachs: UploadedFileItem[]
  wfTitle: string
  nextStaffId?: number | string | null
}): ProjectCachetSavePayload {
  const { form } = params
  const projectCachetExtend: ProjectCachetEntity = {
    ...form,
    transferDate: formatToTimeStamp(form.transferDate),
    signingDate: formatToTimeStamp(form.signingDate),
    declarationDate: formatToTimeStamp(form.declarationDate),
    typeContract: form.typeContract
  }
  return {
    wfBaseMsg: buildWfBaseMsg({
      wfInstId: form.wfInstId,
      wfId: form.wfId,
      wfTitle: params.wfTitle,
      importance: form.importance,
      nextStaffId: params.nextStaffId ?? form.nextStaffId ?? null
    }),
    projectCachetExtend,
    fileInfos: params.attachs
  }
}

/* ------------------------------------------------------------------ */
/* 二、提交前校验（旧 validateForm 规则承接）                           */
/* ------------------------------------------------------------------ */

/** 旧 validator required 语义（validator.js:88-95,474-476） */
function isBlankValue(value: unknown): boolean {
  return value === '' || value === null || value === undefined
}

/** 旧 validator is_positive 语义（validator.js:54,84-86） */
const LEGACY_POSITIVE_REGEX = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

function isLegacyPositive(value: unknown): boolean {
  const raw = value === null || value === undefined ? '' : String(value)
  if (raw === '') return true
  const num = Number(raw)
  if (!Number.isNaN(num) && num === 0) return true
  return LEGACY_POSITIVE_REGEX.test(raw)
}

function fail(message: string): AdminSealLicenceValidationResult {
  return { valid: false, message }
}

/**
 * 实验室项目合同用章提交校验
 * 对照旧 :691 validateForm（按表单声明顺序取第一个失败字段）+ :551-559 doSubmit 附件/明细非空前置
 */
export function validateLabSubmitForm(
  form: LabCcFormData,
  itemService: LabServiceItem[],
  attachs: UploadedFileItem[]
): AdminSealLicenceValidationResult {
  if (isBlankValue(form.payType)) return fail('支付方式不能为空')
  if (isBlankValue(form.projectName)) return fail('项目名称不能为空')
  if (isBlankValue(form.projectAddr)) return fail('项目地址不能为空')
  if (isBlankValue(form.totalServiceFee)) return fail('检测服务费总额必须为有效数字')
  if (!isLegacyPositive(form.totalServiceFee)) return fail('检测服务费总额必须为有效数字')
  if (isBlankValue(form.projectContents)) return fail('项目备注不能为空')
  if (isBlankValue(form.projectLeader)) return fail('项目负责人不能为空')
  if (isBlankValue(form.dateContract)) return fail('合同签订日期不能为空')
  if (isBlankValue(form.contractType)) return fail('合同类别不能为空')
  if (attachs.length === 0) return fail('请上传附件')
  if (itemService.length === 0) return fail('请填写合同明细')
  return { valid: true }
}

/**
 * 检测业务报告出具审批提交校验
 * 对照旧 :767 validateForm + :664-667 doSubmit 附件非空前置
 */
export function validateSubjectReportSubmitForm(
  form: SubjectReportFormData,
  attachs: UploadedFileItem[]
): AdminSealLicenceValidationResult {
  if (isBlankValue(form.client)) return fail('委托单位不能为空')
  if (isBlankValue(form.reportCode)) return fail('报告编号不能为空')
  if (isBlankValue(form.outputTime)) return fail('报告出具日期不能为空')
  if (attachs.length === 0) return fail('请上传合同报告')
  return { valid: true }
}

/**
 * 南昌县合同用章提交校验
 * 对照旧 :726 validateForm + :733-736 projectName 非空二次提示
 */
export function validateSellSubmitForm(
  form: ProjectCachetFormData
): AdminSealLicenceValidationResult {
  if (!isLegacyPositive(form.contractPrice)) return fail('合同价格必须为有效数字')
  if (isBlankValue(form.applyCompany)) return fail('申请公司不能为空')
  if (isBlankValue(form.signatory)) return fail('合同签约方不能为空')
  if (isBlankValue(form.projectName)) return fail('项目信息不能为空')
  if (isBlankValue(form.inName)) return fail('转入账户名称不能为空')
  if (isBlankValue(form.inAccount)) return fail('转入账号不能为空')
  if (isBlankValue(form.inBank)) return fail('转入开户行不能为空')
  if (isBlankValue(form.outName)) return fail('转出账户名称不能为空')
  if (isBlankValue(form.outAccount)) return fail('转出账号不能为空')
  if (isBlankValue(form.outBank)) return fail('转出开户行不能为空')
  if (isBlankValue(form.outMoney)) return fail('转出金额必须为有效数字')
  if (isBlankValue(form.projectName)) return fail('请填写项目！')
  return { valid: true }
}
