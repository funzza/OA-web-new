/**
 * 项目合同台账、开票收款与归档管理接口（任务卡 T-0034）
 * 覆盖路由：/project/contractIndex、/project/contract、/project/contractTest、
 * /project/ticket、/project/invoice、/project/contractRegister、/project/ContractArchive
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - ContractIndex.vue:426-464（项目分页复用）、:485-496（项目导出）
 * - Contract.vue:689-721,805-844,965-1015（台账分页/详情/增改删/模板/导入/导出）
 * - ContractTest.vue:1480-1490,1868-2204（V2 分页/详情/增改删/导出/附件）
 * - TicketDetail.vue:508-535,583-600,718-760（付款分页/模板/导入/增改删）
 * - InvoiceDetail.vue:542-574,580-601,723-763（开票分页/模板/导入/增改删）
 * - ContractRegister.vue:647-811（合同登记与附件）
 * - ContractArchive.vue:137-175（归档分页/导出）
 * 对照后端（只读）：
 * - ProjectConbookController.java:143-862、ProjectContractController.java:70-233
 * - ProjectDetailController.java:144-257、ContractController.java:64-75
 * - PccRecordController.java:102-133
 * 门禁合规：本文件位于 src/api/，允许引入 @/core/http（D18）。
 */

import { http, downloadAndSaveBlob, uploadFiles } from '@/core/http'
import type { PageResult } from '@/types/api'
import type {
  ConbookDetail,
  ConbookInvoiceItem,
  ConbookInvoiceSavePayload,
  ConbookItem,
  ConbookQueryParams,
  ConbookSavePayload,
  ConbookTakeItem,
  ConbookTakeQueryParams,
  ConbookTakeSavePayload,
  ContractArchiveItem,
  ContractArchiveQueryParams,
  ContractExportParams,
  ContractFileInfo,
  ContractItem,
  ContractPageResult,
  ContractQueryParams,
  ContractSavePayload,
  InvoiceQueryParams,
  ProjectIndexQueryParams,
  RegisterContractAttachPayload,
  RegisterContractItem,
  RegisterContractSavePayload
} from './contractTypes'

/** 接口契约类型对外再导出（页面与 composable 统一从 @/api/project/contract 引入） */
export type {
  BuildProjectItem,
  BuildProjectPageResult,
  BuildProjectQueryParams,
  BuildRegistrantItem,
  ConbookDetail,
  ConbookInvoiceItem,
  ConbookInvoiceSavePayload,
  ConbookItem,
  ConbookQueryParams,
  ConbookRowExtras,
  ConbookRowItem,
  ConbookSavePayload,
  ConbookSpeciesItem,
  ConbookTakeItem,
  ConbookTakeQueryParams,
  ConbookTakeRowItem,
  ConbookTakeSavePayload,
  ContractArchiveItem,
  ContractArchiveQueryParams,
  ContractExportParams,
  ContractFileInfo,
  ContractItem,
  ContractOtherSpeciesItem,
  ContractPageResult,
  ContractQueryParams,
  ContractRowExtras,
  ContractRowItem,
  ContractSavePayload,
  ContractSpeciesItem,
  ContractSummaryItem,
  InvoiceQueryParams,
  ProjectIndexQueryParams,
  RegisterContractAttachPayload,
  RegisterContractItem,
  RegisterContractSavePayload
} from './contractTypes'

/* ------------------------------------------------------------------ */
/* 一、合同台账项目索引（项目分页与登记人下拉只读复用 build.ts）            */
/* ------------------------------------------------------------------ */

/**
 * 导出合同台账项目列表
 * 路径：GET /project/build/outPutProject，参数同项目分页查询（旧 ContractIndex.vue:485-496）
 * 对照后端：BuildProjectController.java:194-221
 */
export function exportProjectListApi(
  params: ProjectIndexQueryParams = {}
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/build/outPutProject', params, '工程合同业务明细表.xls')
}

/* ------------------------------------------------------------------ */
/* 二、合同项目台账 V1（/project/conbook/*）                             */
/* ------------------------------------------------------------------ */

/** 分页查询合同台账：POST /project/conbook/pageConbook（旧 Contract.vue:805-819） */
export function pageConbookApi(params: ConbookQueryParams): Promise<PageResult<ConbookItem>> {
  return http.post<PageResult<ConbookItem>>('/project/conbook/pageConbook', params)
}

/** 获取合同台账详情：GET /project/conbook/getConbook（旧 Contract.vue:854-872） */
export function getConbookApi(params: { id: number | string }): Promise<ConbookDetail> {
  return http.get<ConbookDetail>('/project/conbook/getConbook', params)
}

/** 新增合同台账：POST /project/conbook/addConbook（旧 Contract.vue:1007-1014） */
export function addConbookApi(data: ConbookSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/conbook/addConbook', data)
}

/** 修改合同台账：POST /project/conbook/modConbook（旧 Contract.vue:998-1005） */
export function modConbookApi(data: ConbookSavePayload): Promise<unknown> {
  return http.post<unknown>('/project/conbook/modConbook', data)
}

/** 删除合同台账（支持批量）：POST /project/conbook/delConbook（旧 Contract.vue:891-930） */
export function delConbookApi(ids: Array<number | string>): Promise<unknown> {
  return http.post<unknown>('/project/conbook/delConbook', ids)
}

/** 下载合同台账模板：GET /project/conbook/conbookTplDownload（LI-113 ③ Blob 鉴权下载） */
export function downloadConbookTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/conbook/conbookTplDownload', undefined, '合同台账.xls')
}

/** 合同台账 Excel 导入：POST /project/conbook/importConbook（multipart 字段名 file） */
export function importConbookApi(file: File): Promise<unknown> {
  return uploadFiles<unknown>('/project/conbook/importConbook', file)
}

/** 导出合同台账：GET /project/conbook/exportConbook（旧页面无查询参数，LI-113 ③） */
export function exportConbookApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/conbook/exportConbook', undefined, '合同台账.xls')
}

/* ------------------------------------------------------------------ */
/* 三、付款/收款信息（/project/conbook/*Take）                           */
/* ------------------------------------------------------------------ */

/** 分页查询付款信息：POST /project/conbook/pageTake（旧 TicketDetail.vue:583-600） */
export function pageTakeApi(params: ConbookTakeQueryParams): Promise<PageResult<ConbookTakeItem>> {
  return http.post<PageResult<ConbookTakeItem>>('/project/conbook/pageTake', params)
}

/** 获取付款信息详情：GET /project/conbook/getTake（旧 TicketDetail.vue:636-641） */
export function getTakeApi(params: { id: number | string }): Promise<ConbookTakeItem> {
  return http.get<ConbookTakeItem>('/project/conbook/getTake', params)
}

/** 新增付款信息：POST /project/conbook/addTake（旧 TicketDetail.vue:754-757） */
export function addTakeApi(data: ConbookTakeSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/conbook/addTake', data)
}

/** 修改付款信息：POST /project/conbook/modTake（旧 TicketDetail.vue:748-751） */
export function modTakeApi(data: ConbookTakeSavePayload): Promise<unknown> {
  return http.post<unknown>('/project/conbook/modTake', data)
}

/** 删除付款信息（支持批量）：POST /project/conbook/delTake（旧 TicketDetail.vue:661-696） */
export function delTakeApi(ids: Array<number | string>): Promise<unknown> {
  return http.post<unknown>('/project/conbook/delTake', ids)
}

/** 下载付款模板：GET /project/conbook/takeTplDownload（LI-113 ③ Blob 鉴权下载） */
export function downloadTakeTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/conbook/takeTplDownload', undefined, '付款金额.xls')
}

/** 付款信息 Excel 导入：POST /project/conbook/importTake（multipart 字段名 file） */
export function importTakeApi(file: File): Promise<unknown> {
  return uploadFiles<unknown>('/project/conbook/importTake', file)
}

/* ------------------------------------------------------------------ */
/* 四、开票信息（/project/conbook/*Invoice）                            */
/* ------------------------------------------------------------------ */

/** 分页查询开票信息：POST /project/conbook/pageInvoice（旧 InvoiceDetail.vue:580-601） */
export function pageInvoiceApi(
  params: InvoiceQueryParams
): Promise<PageResult<ConbookInvoiceItem>> {
  return http.post<PageResult<ConbookInvoiceItem>>('/project/conbook/pageInvoice', params)
}

/** 新增开票信息：POST /project/conbook/addInvoice（旧 InvoiceDetail.vue:754-757） */
export function addInvoiceApi(data: ConbookInvoiceSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/conbook/addInvoice', data)
}

/** 修改开票信息：POST /project/conbook/modInvoice（旧 InvoiceDetail.vue:747-750） */
export function modInvoiceApi(data: ConbookInvoiceSavePayload): Promise<unknown> {
  return http.post<unknown>('/project/conbook/modInvoice', data)
}

/** 删除开票信息（支持批量）：POST /project/conbook/delInvoice（旧 InvoiceDetail.vue:662-701） */
export function delInvoiceApi(ids: Array<number | string>): Promise<unknown> {
  return http.post<unknown>('/project/conbook/delInvoice', ids)
}

/** 下载开票模板：GET /project/conbook/invoiceTplDownload（LI-113 ③ Blob 鉴权下载） */
export function downloadInvoiceTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/conbook/invoiceTplDownload', undefined, '开票金额.xls')
}

/** 开票信息 Excel 导入：POST /project/conbook/importInvoice（multipart 字段名 file） */
export function importInvoiceApi(file: File): Promise<unknown> {
  return uploadFiles<unknown>('/project/conbook/importInvoice', file)
}

/* ------------------------------------------------------------------ */
/* 五、合同项目台账 V2（/project/contract/*）                            */
/* ------------------------------------------------------------------ */

/** 分页查询合同台账 V2：POST /project/contract/pageContract（旧 ContractTest.vue:1868-1970） */
export function pageContractApi(params: ContractQueryParams): Promise<ContractPageResult> {
  return http.post<ContractPageResult>('/project/contract/pageContract', params)
}

/** 获取合同台账 V2 详情：GET /project/contract/getContract（旧 ContractTest.vue:1844-1866） */
export function getContractApi(params: { id: number | string }): Promise<ContractItem> {
  return http.get<ContractItem>('/project/contract/getContract', params)
}

/** 新增合同台账 V2：POST /project/contract/saveContract（旧 ContractTest.vue:2195-2202） */
export function saveContractApi(data: ContractSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/contract/saveContract', data)
}

/** 修改合同台账 V2：POST /project/contract/modContract（旧 ContractTest.vue:2185-2193） */
export function modContractApi(data: ContractSavePayload): Promise<unknown> {
  return http.post<unknown>('/project/contract/modContract', data)
}

/** 删除合同台账 V2：POST /project/contract/delContract（旧 ContractTest.vue:2084-2111） */
export function delContractApi(ids: Array<number | string>): Promise<unknown> {
  return http.post<unknown>('/project/contract/delContract', ids)
}

/** 查询合同附件：GET /project/contract/getContractAttach（旧 ContractTest.vue:1971-1980） */
export function getContractAttachApi(params: {
  contractId: number | string
}): Promise<ContractFileInfo[]> {
  return http.get<ContractFileInfo[]>('/project/contract/getContractAttach', params)
}

/** 批量删除合同附件：POST /project/contract/removeContract（旧 ContractTest.vue:1727-1749） */
export function removeContractAttachApi(attachIds: Array<number | string>): Promise<unknown> {
  return http.post<unknown>('/project/contract/removeContract', attachIds)
}

/** 导出合同台账 V2：GET /project/contract/outputContract（旧 ContractTest.vue:1480-1490，LI-113 ③） */
export function exportContractApi(
  params: ContractExportParams = {}
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/contract/outputContract', params, '合同台账.xls')
}

/* ------------------------------------------------------------------ */
/* 六、合同登记（/project/detail 的 contract 系列与 /project/newContract/*） */
/* ------------------------------------------------------------------ */

/** 查询项目合同列表：GET /project/detail/get/contract（旧 ContractRegister.vue:727-737） */
export function getRegisterContractApi(params: {
  projectId: number | string
}): Promise<RegisterContractItem[]> {
  return http.get<RegisterContractItem[]>('/project/detail/get/contract', params)
}

/** 新增项目合同：POST /project/detail/save/contract（旧 ContractRegister.vue:656-672） */
export function saveRegisterContractApi(data: RegisterContractSavePayload): Promise<unknown> {
  return http.post<unknown>('/project/detail/save/contract', data)
}

/** 删除项目合同：GET /project/detail/remove/contract（旧 ContractRegister.vue:739-753） */
export function removeRegisterContractApi(params: {
  contractId: number | string
}): Promise<unknown> {
  return http.get<unknown>('/project/detail/remove/contract', params)
}

/** 保存合同附件关联：POST /project/detail/save/contractAttach（旧 ContractRegister.vue:802-805） */
export function saveRegisterContractAttachApi(
  data: RegisterContractAttachPayload
): Promise<unknown> {
  return http.post<unknown>('/project/detail/save/contractAttach', data)
}

/** 删除合同附件关联：GET /project/detail/remove/contractAttach（旧 ContractRegister.vue:766-770） */
export function removeRegisterContractAttachApi(params: {
  contractAttachId: number | string
}): Promise<unknown> {
  return http.get<unknown>('/project/detail/remove/contractAttach', params)
}

/** 批量删除新合同：POST /project/newContract/delete（旧 ContractRegister.vue:820） */
export function deleteNewContractApi(ids: Array<number | string>): Promise<unknown> {
  return http.post<unknown>('/project/newContract/delete', ids)
}

/* ------------------------------------------------------------------ */
/* 七、合同归档（/busi/pccrecord/*）                                     */
/* ------------------------------------------------------------------ */

/** 分页查询合同归档：POST /busi/pccrecord/pageList（旧 ContractArchive.vue:137-149） */
export function pageContractArchiveApi(
  params: ContractArchiveQueryParams
): Promise<PageResult<ContractArchiveItem>> {
  return http.post<PageResult<ContractArchiveItem>>('/busi/pccrecord/pageList', params)
}

/** 导出合同归档：GET /busi/pccrecord/downExcel（旧 ContractArchive.vue:170-175，LI-113 ③） */
export function exportContractArchiveApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/busi/pccrecord/downExcel', undefined, '合同流程归档表.xls')
}
