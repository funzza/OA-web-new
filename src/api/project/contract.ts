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
import type { OaEmptyResult, PageResult } from '@/types/api'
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
 *
 * @backend-debt(BD-455) 导出流写出后仍返 Result.success()，且客户端传非空 entId 可覆盖会话租户
 * @security-debt(SEC-451) BuildProjectController 存在跨租户指定 entId 导出隐患
 */
export function exportProjectListApi(
  params: ProjectIndexQueryParams = {}
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/build/outPutProject', params, '工程合同业务明细表.xls')
}

/* ------------------------------------------------------------------ */
/* 二、合同项目台账 V1（/project/conbook/*）                             */
/* ------------------------------------------------------------------ */

/**
 * 分页查询合同台账：POST /project/conbook/pageConbook（旧 Contract.vue:805-819）
 * @backend-debt(BD-450) 误用 POST 分页且循环 N+1 查子表 species，历史自由文本 contract_price 强转 BigDecimal 易崩溃（LI-172②）
 */
export function pageConbookApi(params: ConbookQueryParams): Promise<PageResult<ConbookItem>> {
  return http.post<PageResult<ConbookItem>>('/project/conbook/pageConbook', params)
}

/**
 * 获取合同台账详情：GET /project/conbook/getConbook（旧 Contract.vue:854-872）
 * @backend-debt(BD-450) getConbook 按主键直查缺失 entId 租户归属校验
 */
export function getConbookApi(params: { id: number | string }): Promise<ConbookDetail> {
  return http.get<ConbookDetail>('/project/conbook/getConbook', params)
}

/**
 * 新增合同台账：POST /project/conbook/addConbook（旧 Contract.vue:1007-1014）
 * @backend-debt(BD-450) 64 位雪花主键裸返 number 且合同编号唯一性校验被注释屏蔽
 */
export function addConbookApi(data: ConbookSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/conbook/addConbook', data)
}

/**
 * 修改合同台账：POST /project/conbook/modConbook（旧 Contract.vue:998-1005）
 * @backend-debt(BD-450) 修改成功返回无参 Result.success() 空串且缺租户归属校验
 */
export function modConbookApi(data: ConbookSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/conbook/modConbook', data)
}

/**
 * 删除合同台账（支持批量）：POST /project/conbook/delConbook（旧 Contract.vue:891-930）
 * @backend-debt(BD-450) 接收裸 ID 数组批量软删缺 entId 隔离，返回无参空串
 */
export function delConbookApi(ids: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/conbook/delConbook', ids)
}

/**
 * 下载合同台账模板：GET /project/conbook/conbookTplDownload（LI-113 ③ Blob 鉴权下载）
 * @backend-debt(BD-450) 模板下载控制器方法声明返回 String 并在流写出后返回 null
 */
export function downloadConbookTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/conbook/conbookTplDownload', undefined, '合同台账.xls')
}

/**
 * 合同台账 Excel 导入：POST /project/conbook/importConbook（multipart 字段名 file）
 * @backend-debt(BD-450) 导入接口仅返无参 Result.success() 空串，缺失结构化成功/失败行回执
 */
export function importConbookApi(file: File): Promise<OaEmptyResult> {
  return uploadFiles<OaEmptyResult>('/project/conbook/importConbook', file)
}

/**
 * 导出合同台账：GET /project/conbook/exportConbook（旧页面无查询参数，LI-113 ③）
 * @backend-debt(BD-450) 导出流写出后仍返回 Result.success() 触发响应已提交异常
 */
export function exportConbookApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/conbook/exportConbook', undefined, '合同台账.xls')
}

/* ------------------------------------------------------------------ */
/* 三、付款/收款信息（/project/conbook/*Take）                           */
/* ------------------------------------------------------------------ */

/**
 * 分页查询付款信息：POST /project/conbook/pageTake（旧 TicketDetail.vue:583-600）
 * @backend-debt(BD-450) 只读分页误用 POST
 */
export function pageTakeApi(params: ConbookTakeQueryParams): Promise<PageResult<ConbookTakeItem>> {
  return http.post<PageResult<ConbookTakeItem>>('/project/conbook/pageTake', params)
}

/**
 * 获取付款信息详情：GET /project/conbook/getTake（旧 TicketDetail.vue:636-641）
 * @backend-debt(BD-450) 按主键直查缺失 entId 租户归属校验
 */
export function getTakeApi(params: { id: number | string }): Promise<ConbookTakeItem> {
  return http.get<ConbookTakeItem>('/project/conbook/getTake', params)
}

/**
 * 新增付款信息：POST /project/conbook/addTake（旧 TicketDetail.vue:754-757）
 * @backend-debt(BD-450) 64 位雪花主键裸返 number
 */
export function addTakeApi(data: ConbookTakeSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/conbook/addTake', data)
}

/**
 * 修改付款信息：POST /project/conbook/modTake（旧 TicketDetail.vue:748-751）
 * @backend-debt(BD-450) 修改成功返回无参 Result.success() 空串且缺租户归属校验
 */
export function modTakeApi(data: ConbookTakeSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/conbook/modTake', data)
}

/**
 * 删除付款信息（支持批量）：POST /project/conbook/delTake（旧 TicketDetail.vue:661-696）
 * @backend-debt(BD-450) 接收裸 ID 数组批量删且返回无参空串
 */
export function delTakeApi(ids: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/conbook/delTake', ids)
}

/** 下载付款模板：GET /project/conbook/takeTplDownload（LI-113 ③ Blob 鉴权下载） */
export function downloadTakeTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/conbook/takeTplDownload', undefined, '付款金额.xls')
}

/**
 * 付款信息 Excel 导入：POST /project/conbook/importTake（multipart 字段名 file）
 * @backend-debt(BD-450) 导入接口仅返无参 Result.success() 空串，缺行级错误明细
 */
export function importTakeApi(file: File): Promise<OaEmptyResult> {
  return uploadFiles<OaEmptyResult>('/project/conbook/importTake', file)
}

/* ------------------------------------------------------------------ */
/* 四、开票信息（/project/conbook/*Invoice）                            */
/* ------------------------------------------------------------------ */

/**
 * 分页查询开票信息：POST /project/conbook/pageInvoice（旧 InvoiceDetail.vue:580-601）
 * @backend-debt(BD-450) 只读分页误用 POST
 */
export function pageInvoiceApi(
  params: InvoiceQueryParams
): Promise<PageResult<ConbookInvoiceItem>> {
  return http.post<PageResult<ConbookInvoiceItem>>('/project/conbook/pageInvoice', params)
}

/**
 * 新增开票信息：POST /project/conbook/addInvoice（旧 InvoiceDetail.vue:754-757）
 * @backend-debt(BD-450) 64 位雪花主键裸返 number
 */
export function addInvoiceApi(data: ConbookInvoiceSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/conbook/addInvoice', data)
}

/**
 * 修改开票信息：POST /project/conbook/modInvoice（旧 InvoiceDetail.vue:747-750）
 * @backend-debt(BD-450) 修改成功返回无参 Result.success() 空串且缺租户归属校验
 */
export function modInvoiceApi(data: ConbookInvoiceSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/conbook/modInvoice', data)
}

/**
 * 删除开票信息（支持批量）：POST /project/conbook/delInvoice（旧 InvoiceDetail.vue:662-701）
 * @backend-debt(BD-450) 接收裸 ID 数组批量删且返回无参空串
 */
export function delInvoiceApi(ids: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/conbook/delInvoice', ids)
}

/** 下载开票模板：GET /project/conbook/invoiceTplDownload（LI-113 ③ Blob 鉴权下载） */
export function downloadInvoiceTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/conbook/invoiceTplDownload', undefined, '开票金额.xls')
}

/**
 * 开票信息 Excel 导入：POST /project/conbook/importInvoice（multipart 字段名 file）
 * @backend-debt(BD-450) 导入接口仅返无参 Result.success() 空串，缺行级错误明细
 */
export function importInvoiceApi(file: File): Promise<OaEmptyResult> {
  return uploadFiles<OaEmptyResult>('/project/conbook/importInvoice', file)
}

/* ------------------------------------------------------------------ */
/* 五、合同项目台账 V2（/project/contract/*）                            */
/* ------------------------------------------------------------------ */

/**
 * 分页查询合同台账 V2：POST /project/contract/pageContract（旧 ContractTest.vue:1868-1970）
 * @backend-debt(BD-451) 汇总键错拼 sunContractData/big_invocie，循环内重复 setAttach（LI-181②）
 * @security-debt(SEC-450) ProjectContractController 查改删导端点缺失权限注解与租户隔离
 */
export function pageContractApi(params: ContractQueryParams): Promise<ContractPageResult> {
  return http.post<ContractPageResult>('/project/contract/pageContract', params)
}

/**
 * 获取合同台账 V2 详情：GET /project/contract/getContract（旧 ContractTest.vue:1844-1866）
 * @backend-debt(BD-451) SQL 别名 registrantName 与 ContractVo.registerName 失配（LI-181①）且查询漏 ent_id
 * @security-debt(SEC-450) getContract 无权限注解且按主键跨企直查
 */
export function getContractApi(params: { id: number | string }): Promise<ContractItem> {
  return http.get<ContractItem>('/project/contract/getContract', params)
}

/**
 * 新增合同台账 V2：POST /project/contract/saveContract（旧 ContractTest.vue:2195-2202）
 * @backend-debt(BD-451) 64 位雪花主键裸返 number 且含历史拼写 contractSingnDate
 */
export function saveContractApi(data: ContractSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/contract/saveContract', data)
}

/**
 * 修改合同台账 V2：POST /project/contract/modContract（旧 ContractTest.vue:2185-2193）
 * @backend-debt(BD-451) 注释掉权限注解且修改返回无参 Result.success() 空串
 * @security-debt(SEC-450) ProjectContractController.modContract 无权限注解且缺 entId 归属校验
 */
export function modContractApi(data: ContractSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/contract/modContract', data)
}

/**
 * 删除合同台账 V2：POST /project/contract/delContract（旧 ContractTest.vue:2084-2111）
 * @backend-debt(BD-451) 注释掉权限注解，deleteContract SQL 缺失 ent_id 隔离且返回无参空串
 * @security-debt(SEC-450) ProjectContractController.delContract 无权限注解且可跨企批量软删
 */
export function delContractApi(ids: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/contract/delContract', ids)
}

/**
 * 查询合同附件：GET /project/contract/getContractAttach（旧 ContractTest.vue:1971-1980）
 * @backend-debt(BD-451) 循环 N+1 查文件表且无 entId 校验
 * @security-debt(SEC-450) getContractAttach 0 权限注解与租户隔离
 */
export function getContractAttachApi(params: {
  contractId: number | string
}): Promise<ContractFileInfo[]> {
  return http.get<ContractFileInfo[]>('/project/contract/getContractAttach', params)
}

/**
 * 批量删除合同附件：POST /project/contract/removeContract（旧 ContractTest.vue:1727-1749）
 * @backend-debt(BD-451) 判空条件误写为 size()<0 恒为假，循环硬删附件无 entId 校验，返回无参空串
 * @security-debt(SEC-450) removeContract 0 权限注解且可按 attachId 跨企删附件
 */
export function removeContractAttachApi(attachIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/contract/removeContract', attachIds)
}

/**
 * 导出合同台账 V2：GET /project/contract/outputContract（旧 ContractTest.vue:1480-1490，LI-113 ③）
 * @backend-debt(BD-451) 导出 SQL 缺失 ent_id 过滤、别名 registrantName 失配且流写出后返 Result.success()
 * @security-debt(SEC-450) outputContract 无权限注解且跨租户全量导出合同
 */
export function exportContractApi(
  params: ContractExportParams = {}
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/contract/outputContract', params, '合同台账.xls')
}

/* ------------------------------------------------------------------ */
/* 六、合同登记（/project/detail 的 contract 系列与 /project/newContract/*） */
/* ------------------------------------------------------------------ */

/**
 * 查询项目合同列表：GET /project/detail/get/contract（旧 ContractRegister.vue:727-737）
 * @backend-debt(BD-452) 嵌套 N+1 查文件未判空，且无合同时返回无参 Result.success() 空串而非空数组
 * @security-debt(SEC-450) ProjectDetailController.getContractAttach 0 权限注解与 entId 隔离
 */
export function getRegisterContractApi(params: {
  projectId: number | string
}): Promise<RegisterContractItem[]> {
  return http
    .get<RegisterContractItem[] | OaEmptyResult>('/project/detail/get/contract', params)
    .then((res) => (Array.isArray(res) ? res : []))
}

/**
 * 新增项目合同：POST /project/detail/save/contract（旧 ContractRegister.vue:656-672）
 * @backend-debt(BD-452) 无权限与租户归属校验，返回无参 Result.success() 空串
 * @security-debt(SEC-450) ProjectDetailController.saveContract 0 权限注解
 */
export function saveRegisterContractApi(data: RegisterContractSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/detail/save/contract', data)
}

/**
 * 删除项目合同：GET /project/detail/remove/contract（旧 ContractRegister.vue:739-753）
 * @backend-debt(BD-452) 误用幂等 GET 写库软删且按 contractId 跨企无 entId 校验
 * @security-debt(SEC-450) ProjectDetailController.removeContract 0 权限注解与租户隔离
 */
export function removeRegisterContractApi(params: {
  contractId: number | string
}): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/project/detail/remove/contract', params)
}

/**
 * 保存合同附件关联：POST /project/detail/save/contractAttach（旧 ContractRegister.vue:802-805）
 * @backend-debt(BD-452) 直绑实体 StmProjectContractAttach 且成功载荷返回中文提示串 "上传成功"
 * @security-debt(SEC-450) ProjectDetailController.saveContractAttach 0 权限注解与租户隔离
 */
export function saveRegisterContractAttachApi(
  data: RegisterContractAttachPayload
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/detail/save/contractAttach', data)
}

/**
 * 删除合同附件关联：GET /project/detail/remove/contractAttach（旧 ContractRegister.vue:766-770）
 * @backend-debt(BD-452) 误用 GET 硬删附件关联且成功载荷返回中文提示串 "删除成功"
 * @security-debt(SEC-450) ProjectDetailController.removeContractAttach 0 权限注解与租户隔离
 */
export function removeRegisterContractAttachApi(params: {
  contractAttachId: number | string
}): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/project/detail/remove/contractAttach', params)
}

/**
 * 批量删除新合同：POST /project/newContract/delete（旧 ContractRegister.vue:820）
 * @backend-debt(BD-452) 接收裸 ID 数组批量删无 entId 校验，返回无参空串
 * @security-debt(SEC-450) ContractController.deleteContract 0 权限注解且无租户隔离
 */
export function deleteNewContractApi(ids: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/newContract/delete', ids)
}

/* ------------------------------------------------------------------ */
/* 七、合同归档（/busi/pccrecord/*）                                     */
/* ------------------------------------------------------------------ */

/**
 * 分页查询合同归档：POST /busi/pccrecord/pageList（旧 ContractArchive.vue:137-149）
 * @backend-debt(BD-453) 只读归档分页误用 POST 且无权限注解与租户隔离
 * @security-debt(SEC-450) PccRecordController.pageList 0 权限注解
 */
export function pageContractArchiveApi(
  params: ContractArchiveQueryParams
): Promise<PageResult<ContractArchiveItem>> {
  return http.post<PageResult<ContractArchiveItem>>('/busi/pccrecord/pageList', params)
}

/**
 * 导出合同归档：GET /busi/pccrecord/downExcel（旧 ContractArchive.vue:170-175，LI-113 ③）
 * @backend-debt(BD-453) 无条件全表拉取 getAll() 导出，且 OOXML Content-Type 与 .xls 文件名后缀冲突
 * @security-debt(SEC-450) PccRecordController.download 0 权限注解且跨租户全量导出
 */
export function exportContractArchiveApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/busi/pccrecord/downExcel', undefined, '合同流程归档表.xls')
}
