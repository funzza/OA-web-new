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
  ContractExportParams,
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

/**
 * 路由 query 透传的合同上下文（旧 Contract.vue / ContractTest.vue 从 $route.query 取 projectId/projectName）
 * route.query 取值形态为 string | null | 数组，此处按 unknown 承接，交由 pickQueryScalar 收敛
 */
export interface ContractRouteQuery {
  projectId?: unknown
  projectName?: unknown
}

/** 路由 query 单值收敛：仅原样保留字符串/数字标量，重复参数数组等异常形态一律剔除 */
function pickQueryScalar(value: unknown): string | number | undefined {
  if (typeof value === 'string' || typeof value === 'number') return value
  return undefined
}

/** 路由 query 文本收敛：仅保留字符串标量（项目名称等后端 String 字段） */
function pickQueryText(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

/** 导出参数文本化：数值型查询值统一转字符串（后端导出接口按 Map<String, String> 接收） */
function toParamText(value: string | number | undefined): string | undefined {
  return value === undefined ? undefined : String(value)
}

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
    receiveCount: '',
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
  })
}

/** 项目索引导出参数（去掉分页，旧 ContractIndex.vue:485-496） */
export function buildProjectExportParams(form: ProjectIndexForm): ProjectIndexQueryParams {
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
  routeQuery: ContractRouteQuery = {}
): ConbookQueryParams {
  return cleanQueryParams({
    conbookId: form.conbookId,
    contractName: form.contractName,
    contractor: form.contractor,
    projectId: pickQueryScalar(routeQuery.projectId),
    projectName: pickQueryText(routeQuery.projectName),
    pageNo,
    pageSize
  })
}

/** V2 合同台账查询参数（旧 ContractTest.vue:1524-1526） */
export function buildContractQueryParams(
  form: ContractQueryForm,
  pageNo = 1,
  pageSize = 10,
  routeQuery: ContractRouteQuery = {}
): ContractQueryParams {
  return cleanQueryParams({
    projectId: pickQueryScalar(routeQuery.projectId),
    projectName: form.projectName,
    contractNo: form.contractNo,
    contractName: form.contractName,
    signatory: form.signatory,
    contractState: form.contractState,
    contractBigCategory: form.contractBigCategory,
    contractCategory: form.contractCategory,
    pageNo,
    pageSize
  })
}

/** V2 合同导出参数（旧 ContractTest.vue:1480-1490，去掉分页） */
export function buildContractExportParams(form: ContractQueryForm): ContractExportParams {
  const params = buildContractQueryParams(form, 1, 10)
  return cleanQueryParams({
    projectName: params.projectName,
    contractNo: params.contractNo,
    contractName: params.contractName,
    contractBigCategory: toParamText(params.contractBigCategory),
    contractCategory: toParamText(params.contractCategory),
    signatory: params.signatory,
    contractState: toParamText(params.contractState)
  })
}

/** 付款查询参数（旧 TicketDetail.vue:583-600，日期转时间戳） */
export function buildTakeQueryParams(
  form: TakeQueryForm,
  conbookId: string | number | null | undefined,
  pageNo = 1,
  pageSize = 10
): ConbookTakeQueryParams {
  return cleanQueryParams({
    conbookId: conbookId === null ? undefined : conbookId,
    payAccount: form.payAccount,
    payPeople: form.payPeople,
    payee: form.payee,
    payDateFrom: toTimestamp(form.payDateFrom),
    payDateTo: toTimestamp(form.payDateTo),
    pageNo,
    pageSize
  })
}

/** 开票查询参数（旧 InvoiceDetail.vue:580-601，日期转时间戳） */
export function buildInvoiceQueryParams(
  form: InvoiceQueryForm,
  conbookId: string | number | null | undefined,
  pageNo = 1,
  pageSize = 10
): InvoiceQueryParams {
  return cleanQueryParams({
    conbookId: conbookId === null ? undefined : conbookId,
    goodsDesc: form.goodsDesc,
    invoiceUnit: form.invoiceUnit,
    invoiceCate: form.invoiceCate,
    invoiceDateFrom: toTimestamp(form.invoiceDateFrom),
    invoiceDateTo: toTimestamp(form.invoiceDateTo),
    pageNo,
    pageSize
  })
}

/** 合同归档查询参数（旧 ContractArchive.vue:52-56,137-149；state 必传） */
export function buildArchiveQueryParams(
  state: number | string,
  pageNo = 1,
  pageSize = 10
): ContractArchiveQueryParams {
  return { state, pageNo, pageSize }
}
