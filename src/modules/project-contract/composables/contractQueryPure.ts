/**
 * 项目合同台账查询参数组装与表单默认值（任务卡 T-0034）
 * 旧前端对照（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - ContractIndex.vue:214-228,402-425（项目查询参数）
 * - Contract.vue:484-494,722-730（V1 台账查询参数）
 * - ContractTest.vue:954-966,1524-1526（V2 台账查询参数）
 * - TicketDetail.vue:344-352,583-600（付款查询参数，日期转时间戳）
 * - InvoiceDetail.vue:365-373,580-601（开票查询参数，日期转时间戳）
 * - ContractArchive.vue:52-56（归档查询参数）
 */

import type {
  ConbookQueryParams,
  ContractArchiveQueryParams,
  ContractQueryParams,
  InvoiceQueryParams,
  ProjectIndexQueryParams,
  ConbookTakeQueryParams
} from '@/api/project/contract'
import { cleanQueryParams, formatDateYmd, toTimestamp } from './useProjectContractPure'
import type {
  ConbookEditForm,
  ConbookQueryForm,
  ContractEditForm,
  ContractQueryForm,
  InvoiceEditForm,
  InvoiceQueryForm,
  ProjectIndexForm,
  TakeEditForm,
  TakeQueryForm
} from '../types'

/** 项目索引默认查询表单（旧 ContractIndex.vue:214-228） */
export function createProjectIndexForm(): ProjectIndexForm {
  return {
    projectName: '',
    projectCates: '',
    manager: '',
    engineer: '',
    bidDate: '',
    projectState: '',
    startTime: '',
    endTime: '',
    areaName: '',
    contractor: '',
    isProvince: ''
  }
}

/** V1 合同台账默认查询表单（旧 Contract.vue:484-494） */
export function createConbookQueryForm(): ConbookQueryForm {
  return { conbookId: '', contractName: '', contractor: '' }
}

/** V2 合同台账默认查询表单（旧 ContractTest.vue:954-966） */
export function createContractQueryForm(): ContractQueryForm {
  return {
    projectName: '',
    contractNo: '',
    contractName: '',
    signatory: '',
    contractState: '',
    contractBigCategory: '',
    contractCategory: ''
  }
}

/** 付款信息默认查询表单（旧 TicketDetail.vue:344-352） */
export function createTakeQueryForm(): TakeQueryForm {
  return { payAccount: '', payPeople: '', payee: '', payDateFrom: '', payDateTo: '' }
}

/** 开票信息默认查询表单（旧 InvoiceDetail.vue:365-373） */
export function createInvoiceQueryForm(): InvoiceQueryForm {
  return { goodsDesc: '', invoiceUnit: '', invoiceCate: '', invoiceDateFrom: '', invoiceDateTo: '' }
}

/** V1 合同台账默认编辑表单（旧 Contract.vue:548-628） */
export function createConbookEditForm(): ConbookEditForm {
  return {
    conbookId: '',
    projectId: '',
    projectName: '',
    contractName: '',
    contractNo: '',
    contractPrice: '',
    contractDate: '',
    contractDuration: '',
    contractPlace: '',
    contractor: '',
    payment: '',
    settlePrice: '',
    remark: ''
  }
}

/** V2 合同台账默认编辑表单（旧 ContractTest.vue:1146-1342） */
export function createContractEditForm(): ContractEditForm {
  return {
    contractId: '',
    projectId: '',
    projectName: '',
    registerName: '',
    contractDate: '',
    modifyByName: '',
    modifyTime: '',
    contractBigCategory: '',
    contractCategory: '',
    contractName: '',
    contractNo: '',
    signatory: '',
    signatoryPrincipal: '',
    signatoryPhone: '',
    taxTax: '',
    contractPrice: '',
    contractAppoint: '',
    numTentative: '',
    contractSingnDate: '',
    contractOperantDate: '',
    contractPeriod: '',
    receiveInvoice: '',
    receiveAccount: '',
    contractEnd: '',
    contractRelieve: '',
    confirmationLetter: '',
    listingCount: '',
    contractState: '',
    remark: ''
  }
}

/** 付款信息默认编辑表单（旧 TicketDetail.vue:396-444） */
export function createTakeEditForm(): TakeEditForm {
  return {
    takeId: '',
    payAccount: '',
    payAmount: '',
    payDate: '',
    payPeople: '',
    payee: '',
    remark: ''
  }
}

/** 开票信息默认编辑表单（旧 InvoiceDetail.vue:417-466） */
export function createInvoiceEditForm(): InvoiceEditForm {
  return {
    invoiceId: '',
    goodsDesc: '',
    invoiceCode: '',
    invoiceCate: '',
    invoiceAmount: '',
    invoiceDate: '',
    invoiceUnit: '',
    remark: ''
  }
}

/** 项目索引查询参数（旧 ContractIndex.vue:402-425） */
export function buildProjectQueryParams(
  form: ProjectIndexForm,
  pageNo = 1,
  pageSize = 10
): ProjectIndexQueryParams {
  const projectCates = form.projectCates
    ? String(form.projectCates)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .join(',')
    : ''
  return cleanQueryParams({
    projectCates,
    projectName: form.projectName,
    manager: form.manager,
    engineer: form.engineer,
    startTime: formatDateYmd(form.startTime),
    endTime: formatDateYmd(form.endTime),
    areaName: form.areaName,
    bidDate: form.bidDate ? form.bidDate.replace(/年/g, '') : '',
    contractor: form.contractor,
    projectState: form.projectState,
    isProvince: form.isProvince,
    pageNo,
    pageSize
  }) as ProjectIndexQueryParams
}

/** 项目索引导出参数（去掉分页，旧 ContractIndex.vue:485-496） */
export function buildProjectExportParams(form: ProjectIndexForm): Record<string, unknown> {
  const params = buildProjectQueryParams(form, 1, 10)
  return cleanQueryParams({
    projectCates: params.projectCates,
    projectName: params.projectName,
    manager: params.manager,
    engineer: params.engineer,
    startTime: params.startTime,
    endTime: params.endTime,
    areaName: params.areaName,
    bidDate: params.bidDate,
    contractor: params.contractor,
    projectState: params.projectState,
    isProvince: params.isProvince
  })
}

/** V1 合同台账查询参数（旧 Contract.vue:722-730,805-819） */
export function buildConbookQueryParams(
  form: ConbookQueryForm,
  pageNo = 1,
  pageSize = 10,
  routeQuery: Record<string, unknown> = {}
): ConbookQueryParams {
  return cleanQueryParams({
    conbookId: form.conbookId,
    contractName: form.contractName,
    contractor: form.contractor,
    projectId: routeQuery.projectId,
    projectName: routeQuery.projectName,
    pageNo,
    pageSize
  }) as ConbookQueryParams
}

/** V2 合同台账查询参数（旧 ContractTest.vue:1524-1526） */
export function buildContractQueryParams(
  form: ContractQueryForm,
  pageNo = 1,
  pageSize = 10,
  routeQuery: Record<string, unknown> = {}
): ContractQueryParams {
  return cleanQueryParams({
    projectId: routeQuery.projectId,
    projectName: form.projectName,
    contractNo: form.contractNo,
    contractName: form.contractName,
    signatory: form.signatory,
    contractState: form.contractState,
    contractBigCategory: form.contractBigCategory,
    contractCategory: form.contractCategory,
    pageNo,
    pageSize
  }) as ContractQueryParams
}

/** V2 合同导出参数（旧 ContractTest.vue:1480-1490，去掉分页） */
export function buildContractExportParams(form: ContractQueryForm): Record<string, unknown> {
  const params = buildContractQueryParams(form, 1, 10)
  return cleanQueryParams({
    projectName: params.projectName,
    contractNo: params.contractNo,
    contractName: params.contractName,
    contractBigCategory: params.contractBigCategory,
    contractCategory: params.contractCategory,
    signatory: params.signatory,
    contractState: params.contractState
  })
}

/** 付款查询参数（旧 TicketDetail.vue:583-600，日期转时间戳） */
export function buildTakeQueryParams(
  form: TakeQueryForm,
  conbookId: unknown,
  pageNo = 1,
  pageSize = 10
): ConbookTakeQueryParams {
  return cleanQueryParams({
    conbookId,
    payAccount: form.payAccount,
    payPeople: form.payPeople,
    payee: form.payee,
    payDateFrom: toTimestamp(form.payDateFrom),
    payDateTo: toTimestamp(form.payDateTo),
    pageNo,
    pageSize
  }) as ConbookTakeQueryParams
}

/** 开票查询参数（旧 InvoiceDetail.vue:580-601，日期转时间戳） */
export function buildInvoiceQueryParams(
  form: InvoiceQueryForm,
  conbookId: unknown,
  pageNo = 1,
  pageSize = 10
): InvoiceQueryParams {
  return cleanQueryParams({
    conbookId,
    goodsDesc: form.goodsDesc,
    invoiceUnit: form.invoiceUnit,
    invoiceCate: form.invoiceCate,
    invoiceDateFrom: toTimestamp(form.invoiceDateFrom),
    invoiceDateTo: toTimestamp(form.invoiceDateTo),
    pageNo,
    pageSize
  }) as InvoiceQueryParams
}

/** 合同归档查询参数（旧 ContractArchive.vue:52-56,137-149；state 必传） */
export function buildArchiveQueryParams(
  state: number | string,
  pageNo = 1,
  pageSize = 10
): ContractArchiveQueryParams {
  return { state, pageNo, pageSize }
}
