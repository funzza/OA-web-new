/**
 * 项目合同台账载荷组装与行数据装饰（任务卡 T-0034，T-0068 类型收敛）
 * 旧前端对照（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - Contract.vue:979-1014（V1 保存载荷）
 * - ContractTest.vue:2159-2203（V2 保存载荷，日期转毫秒时间戳）
 * - TicketDetail.vue:732-759（付款保存载荷）
 * - InvoiceDetail.vue:737-762（开票保存载荷）
 * - ContractRegister.vue:656-672,802-805（合同登记载荷）
 * - ContractTest.vue:1922-1965（行内名称映射与序号）
 */

import type {
  ConbookItem,
  ConbookRowItem,
  ConbookSavePayload,
  ConbookSpeciesItem,
  ConbookTakeItem,
  ConbookTakeRowItem,
  ConbookTakeSavePayload,
  ContractFileInfo,
  ContractItem,
  ContractRowItem,
  ContractSavePayload,
  RegisterContractAttachPayload,
  RegisterContractSavePayload
} from '@/api/project/contract'
import type { ConbookEditForm, ContractEditForm, InvoiceEditForm, TakeEditForm } from '../types'
import {
  getContractBigCategoryName,
  getContractStateName,
  getNumTentativeName,
  toTimestamp
} from './useProjectContractPure'
import type { ConbookInvoiceSavePayload } from '@/api/project/contract'

/** 提取附件 fileId 列表（旧各页面保存时 fileIds 组装；空串主键按 Jackson null->"" 陷阱剔除） */
export function getFileIdsFromAttachs(attachs: ContractFileInfo[] = []): Array<number | string> {
  return attachs
    .map((item) => item.fileId)
    .filter((id): id is number | string => id !== undefined && id !== null && id !== '')
}

/** V1 合同台账保存载荷（旧 Contract.vue:979-1014） */
export function buildConbookSavePayload(
  form: ConbookEditForm,
  attachs: ContractFileInfo[],
  species: ConbookSpeciesItem[]
): ConbookSavePayload {
  return {
    conbookId: form.conbookId || undefined,
    projectId: form.projectId || undefined,
    projectName: form.projectName,
    contractName: form.contractName.trim(),
    contractNo: form.contractNo.trim(),
    contractPrice: form.contractPrice,
    // 后端 ConbookDto.contractDate 为 Date（application.yml 全局 date-format=yyyy-MM-dd HH:mm:ss），
    // el-date-picker 产出的 "YYYY-MM-DD" 会触发 Jackson InvalidFormatException 400，
    // 必须转毫秒时间戳下发（口径同 payDate/invoiceDate/contractSingnDate；空值保持空串）
    contractDate: toTimestamp(form.contractDate),
    contractDuration: form.contractDuration,
    contractPlace: form.contractPlace,
    payment: form.payment,
    contractor: form.contractor,
    settlePrice: form.settlePrice,
    remark: form.remark,
    species,
    fileIds: getFileIdsFromAttachs(attachs)
  }
}

/**
 * V2 合同台账保存载荷（旧 ContractTest.vue:2159-2203，日期转时间戳）
 * 旧页面按 contractForm 全量提交（含 receiveInvoice/receiveAccount/receiveCount），
 * 此处保持同口径，避免选择性更新把后端已有值清空。
 * 说明：contractRemark 在旧表单中无任何输入绑定（恒为空串），新表单同样不含该字段，
 * 故不再下发，交由后端 updateByPrimaryKeySelective 保留库内原值（见 T-0068 汇报）。
 */
export function buildContractSavePayload(
  form: ContractEditForm,
  attachs: ContractFileInfo[],
  extras: {
    species?: ContractSavePayload['species']
    otherSpecies?: ContractSavePayload['otherSpecies']
  } = {}
): ContractSavePayload {
  return {
    contractId: form.contractId || undefined,
    projectId: form.projectId || undefined,
    contractBigCategory: form.contractBigCategory,
    contractCategory: form.contractCategory,
    contractName: form.contractName.trim(),
    contractNo: form.contractNo.trim(),
    signatory: form.signatory,
    signatoryPrincipal: form.signatoryPrincipal,
    signatoryPhone: form.signatoryPhone,
    taxTax: form.taxTax,
    contractPrice: form.contractPrice,
    contractAppoint: form.contractAppoint,
    remark: form.remark,
    numTentative: form.numTentative,
    contractSingnDate: toTimestamp(form.contractSingnDate),
    contractOperantDate: toTimestamp(form.contractOperantDate),
    contractPeriod: form.contractPeriod,
    receiveInvoice: form.receiveInvoice,
    receiveAccount: form.receiveAccount,
    receiveCount: form.receiveCount,
    contractEnd: form.contractEnd,
    contractRelieve: form.contractRelieve,
    confirmationLetter: form.confirmationLetter,
    listingCount: form.listingCount,
    contractState: form.contractState,
    contractDate: form.contractDate,
    registerName: form.registerName,
    fileIds: getFileIdsFromAttachs(attachs),
    species: Array.isArray(extras.species) ? extras.species : [],
    otherSpecies: Array.isArray(extras.otherSpecies) ? extras.otherSpecies : []
  }
}

/** 付款信息保存载荷（旧 TicketDetail.vue:732-759） */
export function buildTakeSavePayload(
  form: TakeEditForm,
  attachs: ContractFileInfo[],
  conbookId: number | string | null | undefined
): ConbookTakeSavePayload {
  return {
    takeId: form.takeId || undefined,
    conbookId: conbookId || undefined,
    payAccount: form.payAccount,
    payAmount: form.payAmount,
    payDate: toTimestamp(form.payDate),
    payPeople: form.payPeople,
    payee: form.payee,
    remark: form.remark,
    fileIds: getFileIdsFromAttachs(attachs)
  }
}

/** 开票信息保存载荷（旧 InvoiceDetail.vue:737-762） */
export function buildInvoiceSavePayload(
  form: InvoiceEditForm,
  conbookId: number | string | null | undefined
): ConbookInvoiceSavePayload {
  return {
    invoiceId: form.invoiceId || undefined,
    conbookId: conbookId || undefined,
    goodsDesc: form.goodsDesc,
    invoiceCode: form.invoiceCode,
    invoiceCate: form.invoiceCate,
    invoiceAmount: form.invoiceAmount,
    invoiceDate: toTimestamp(form.invoiceDate),
    invoiceUnit: form.invoiceUnit,
    remark: form.remark
  }
}

/** 合同登记新增载荷（旧 ContractRegister.vue:656-663） */
export function buildRegisterContractPayload(
  projectId: number | string,
  type: number | string,
  contractName: string,
  fileInfos: ContractFileInfo[]
): RegisterContractSavePayload {
  return { projectId, type, contractName, fileInfos }
}

/** 合同附件关联载荷（旧 ContractRegister.vue:798-801） */
export function buildRegisterAttachPayload(
  contractId: number | string,
  attachId: number | string
): RegisterContractAttachPayload {
  return { contractId, attachId }
}

/** V1 台账行装饰：序号与品种/单价/数量拼接展示（旧 Contract.vue:385-399,805-819） */
export function decorateConbookRows(
  rows: ConbookItem[],
  pageNo: number,
  pageSize: number
): ConbookRowItem[] {
  return rows.map((row, index) => {
    const species = Array.isArray(row.species) ? row.species : []
    return {
      ...row,
      orderNum: (pageNo - 1) * pageSize + index + 1,
      speciesText: species.map((item) => item.species ?? '').join('、'),
      unitPriceText: species.map((item) => item.unitPrice ?? '').join('、'),
      numText: species.map((item) => item.num ?? '').join('、')
    }
  })
}

/** V2 台账行装饰：大类/状态/√ 标记/序号（旧 ContractTest.vue:1922-1965） */
export function decorateContractRows(
  rows: ContractItem[],
  pageNo: number,
  pageSize: number
): ContractRowItem[] {
  return rows.map((row, index) => ({
    ...row,
    orderNum: (pageNo - 1) * pageSize + index + 1,
    contractBigCategoryName: getContractBigCategoryName(row.contractBigCategory),
    contractCategoryName: row.contractCategoryName ?? '',
    contractEndName: String(row.contractEnd ?? '') === '1' ? '√' : '',
    contractRelieveName: String(row.contractRelieve ?? '') === '1' ? '√' : '',
    confirmationLetterName: String(row.confirmationLetter ?? '') === '1' ? '√' : '',
    listingCountName: String(row.listingCount ?? '') === '1' ? '√' : '',
    contractStateName: getContractStateName(row.contractState),
    numTentativeName: getNumTentativeName(row.numTentative)
  }))
}

/** 付款/开票行装饰：合同台账ID 与项目名称保持接口原值（旧 TicketDetail.vue:249-258） */
export function decorateTakeRows(rows: ConbookTakeItem[]): ConbookTakeRowItem[] {
  return rows.map((row) => ({ ...row, conbookIdText: row.conbookId ?? '' }))
}

/** 归档流程跳转路径（旧 ContractArchive.vue:150-155） */
export function resolveArchiveFlowPath(wfInstId: unknown): string {
  return `/flow/contractCachetApplyNew?wfInstId=${encodeURIComponent(String(wfInstId ?? ''))}`
}
