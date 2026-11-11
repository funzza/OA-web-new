/**
 * 项目财务、结算与法务台账接口函数（任务卡 T-0033）
 * 收敛 /project/finance/*、/project/invoice/*、/project/equirementRetal/*、
 * /project/goosPur/*、/project/legal/* 及合同选择弹窗 POST /project/contract/getContractWindow。
 * 契约类型统一定义于 src/api/project/ledgerTypes.ts。
 *
 * 落实 LI-112（docs/legacy-issues.md 已裁定，依据 D17）：
 * - ① 物资采购单行/批量删除统一 POST /project/goosPur/delGoodsPur
 *      （旧 MaterialPurchase.vue:1091 批量删除误写 /project/goods/delGoodsPur 导致 404）；
 * - ③ 发票付款页死方法 getDetail()（旧 InvoicePay.vue:1022-1046）与错误导出不迁移；
 * - ④ 导出/模板下载统一 downloadAndSaveBlob 带鉴权头下载，URL 严禁拼接明文 ?token=。
 *
 * 只读复用：在建项目选择弹窗接口 import { pageBuildProjectApi, listBuildRegistrantApi }
 * from '@/api/project/build'（严禁修改该文件，任务卡 §3.2/§4）。
 */

import { http, downloadAndSaveBlob } from '@/core/http'
import type { PageResult } from '@/types/api'
import type {
  AccountItem,
  AccountPayload,
  AccountQueryParams,
  BaseAccountSummary,
  ContractWindowPageResult,
  ContractWindowParams,
  DepositItem,
  DepositPayload,
  DepositQueryParams,
  EquipmentQueryParams,
  EquipmentRentalDetail,
  EquipmentRentalItem,
  EquipmentRentalPayload,
  GoodsPurDetail,
  GoodsPurItem,
  GoodsPurPayload,
  GoodsPurQueryParams,
  InvoicePayDetail,
  InvoicePayPageResult,
  InvoicePayPayload,
  InvoiceQueryParams,
  LegalDetail,
  LegalItem,
  LegalPayload,
  LegalQueryParams,
  LedgerAttachEntry,
  LedgerAttachFile
} from './ledgerTypes'

/* ------------------------------------------------------------------ */
/* 一、项目保证金（/project/finance/*Deposit*）                          */
/* 对照旧 Deposit.vue:412,566,572,515 与 store/modules/project/index.js:61-79 */
/* ------------------------------------------------------------------ */

/**
 * 分页查询项目保证金
 * 路径：POST /project/finance/pageDeposit（body=查询参数，startTime/endTime 旧版转毫秒时间戳）
 */
export function pageDepositApi(params: DepositQueryParams) {
  return http.post<PageResult<DepositItem>>('/project/finance/pageDeposit', params)
}

/** 新增保证金：POST /project/finance/saveDeposit */
export function saveDepositApi(payload: DepositPayload) {
  return http.post('/project/finance/saveDeposit', payload)
}

/** 修改保证金：POST /project/finance/updateDeposit */
export function updateDepositApi(payload: DepositPayload) {
  return http.post('/project/finance/updateDeposit', payload)
}

/** 删除保证金（单行）：GET /project/finance/removeDeposit?seqId= */
export function removeDepositApi(seqId: number | string) {
  return http.get('/project/finance/removeDeposit', { seqId })
}

/** 批量删除保证金：POST /project/finance/removeDepositBatch（body=seqId 裸数组） */
export function removeDepositBatchApi(seqIds: Array<number | string>) {
  return http.post('/project/finance/removeDepositBatch', seqIds)
}

/**
 * 导出保证金台账：GET /project/finance/outPutDeposit
 * LI-112④：Blob 带鉴权头下载（旧 Deposit.vue:450 window.open 拼 ?token= 不迁移）
 */
export function outPutDepositApi(fallbackFilename = '项目保证金.xls') {
  return downloadAndSaveBlob('/project/finance/outPutDeposit', undefined, fallbackFilename)
}

/* ------------------------------------------------------------------ */
/* 二、项目资金台账（/project/finance/*Account*）                        */
/* 对照旧 Account.vue:816,873,957,1036,1119,1126 与 store:81-100        */
/* ------------------------------------------------------------------ */

/** 分页查询项目资金台账：POST /project/finance/pageAccount（pageSize 旧固定 5） */
export function pageAccountApi(params: AccountQueryParams) {
  return http.post<PageResult<AccountItem>>('/project/finance/pageAccount', params)
}

/** 获取项目基础资金汇总：GET /project/finance/getBaseAccount?projectId= */
export function getBaseAccountApi(projectId: number | string) {
  return http.get<BaseAccountSummary>('/project/finance/getBaseAccount', { projectId })
}

/** 新增资金台账：POST /project/finance/saveAccount */
export function saveAccountApi(payload: AccountPayload) {
  return http.post('/project/finance/saveAccount', payload)
}

/** 修改资金台账：POST /project/finance/updateAccount */
export function updateAccountApi(payload: AccountPayload) {
  return http.post('/project/finance/updateAccount', payload)
}

/** 删除资金台账（单行）：GET /project/finance/removeAccount?seqId= */
export function removeAccountApi(seqId: number | string) {
  return http.get('/project/finance/removeAccount', { seqId })
}

/** 批量删除资金台账：POST /project/finance/removeAccountBatch（body=seqId 裸数组） */
export function removeAccountBatchApi(seqIds: Array<number | string>) {
  return http.post('/project/finance/removeAccountBatch', seqIds)
}

/**
 * 查询资金台账附件：GET /project/finance/getAccountAttachs?accountId=
 * 响应为 List<FileInfo>（fileId/fileName/filePath）
 */
export function getAccountAttachsApi(accountId: number | string) {
  return http.get<LedgerAttachFile[]>('/project/finance/getAccountAttachs', { accountId })
}

/** 批量删除资金台账附件：POST /project/finance/removeAccountAccount（保留后端原路径名，body=attachId 裸数组） */
export function removeAccountAttachApi(seqIds: Array<number | string>) {
  return http.post('/project/finance/removeAccountAccount', seqIds)
}

/** 导出资金台账：GET /project/finance/outPutAccount（LI-112④ Blob 下载） */
export function outPutAccountApi(fallbackFilename = '项目台帐.xls') {
  return downloadAndSaveBlob('/project/finance/outPutAccount', undefined, fallbackFilename)
}

/* ------------------------------------------------------------------ */
/* 三、发票付款台账（/project/invoice/*）                                */
/* 对照旧 InvoicePay.vue:1058,1151,1171,1231,1274,1477,1548,1557        */
/* ------------------------------------------------------------------ */

/**
 * 分页查询发票付款台账：POST /project/invoice/getInvoice
 * 响应 data 直接为 PageInfo，并带 invoiceData 汇总（发票/结算/付款总额）
 */
export function getInvoiceApi(params: InvoiceQueryParams) {
  return http.post<InvoicePayPageResult>('/project/invoice/getInvoice', params)
}

/** 发票台账详情：GET /project/invoice/getInvoiceById?id=（返回 attach/invoiceList/statementList） */
export function getInvoiceByIdApi(id: number | string) {
  return http.get<InvoicePayDetail>('/project/invoice/getInvoiceById', { id })
}

/** 新增发票台账：POST /project/invoice/saveInvoice */
export function saveInvoiceApi(payload: InvoicePayPayload) {
  return http.post('/project/invoice/saveInvoice', payload)
}

/** 修改发票台账：POST /project/invoice/modInvoice */
export function modInvoiceApi(payload: InvoicePayPayload) {
  return http.post('/project/invoice/modInvoice', payload)
}

/** 删除发票台账（单行与批量均传 id 裸数组）：POST /project/invoice/delInvoice */
export function delInvoiceApi(ids: Array<number | string>) {
  return http.post('/project/invoice/delInvoice', ids)
}

/** 查询发票台账附件：GET /project/invoice/getInvoiceAttachs?invoiceId=（响应 List<FileInfo>） */
export function getInvoiceAttachsApi(invoiceId: number | string) {
  return http.get<LedgerAttachFile[]>('/project/invoice/getInvoiceAttachs', { invoiceId })
}

/** 批量删除发票台账附件：POST /project/invoice/romoveInvoiceAttach（保留后端 romove 拼写，body=attachId 裸数组） */
export function removeInvoiceAttachApi(seqIds: Array<number | string>) {
  return http.post('/project/invoice/romoveInvoiceAttach', seqIds)
}

/* ------------------------------------------------------------------ */
/* 四、设备租赁费结算单（/project/equirementRetal/*）                    */
/* 对照旧 EquipmentRental.vue:824,835,858,934,1000,1022,1055,1076,1168,1177 */
/* ------------------------------------------------------------------ */

/** 分页查询设备租赁结算单：POST /project/equirementRetal/pageEqument */
export function pageEqumentApi(params: EquipmentQueryParams) {
  return http.post<PageResult<EquipmentRentalItem>>('/project/equirementRetal/pageEqument', params)
}

/** 设备租赁结算单详情：GET /project/equirementRetal/getEquById?id=（返回 attach/mrList） */
export function getEquByIdApi(id: number | string) {
  return http.get<EquipmentRentalDetail>('/project/equirementRetal/getEquById', { id })
}

/** 新增设备租赁结算单：POST /project/equirementRetal/addEquirementRetal */
export function addEquirementRetalApi(payload: EquipmentRentalPayload) {
  return http.post('/project/equirementRetal/addEquirementRetal', payload)
}

/** 修改设备租赁结算单：POST /project/equirementRetal/modEquirementRetal */
export function modEquirementRetalApi(payload: EquipmentRentalPayload) {
  return http.post('/project/equirementRetal/modEquirementRetal', payload)
}

/** 删除设备租赁结算单（单行与批量均传 id 裸数组）：POST /project/equirementRetal/delEqument */
export function delEqumentApi(ids: Array<number | string>) {
  return http.post('/project/equirementRetal/delEqument', ids)
}

/** 提交审核（body 为裸 Long，对齐后端 @RequestBody Long sqlId）：POST /project/equirementRetal/controllerSubmit */
export function submitEquipmentApi(sqlId: number | string) {
  return http.post('/project/equirementRetal/controllerSubmit', sqlId)
}

/** 查询设备台账附件：GET /project/equirementRetal/getEquipmentAttachs?equipmentId=（响应 List<FileInfo>） */
export function getEquipmentAttachsApi(equipmentId: number | string) {
  return http.get<LedgerAttachFile[]>('/project/equirementRetal/getEquipmentAttachs', {
    equipmentId
  })
}

/** 批量删除设备台账附件：POST /project/equirementRetal/removeEquirementRetalAttach（body=attachId 裸数组） */
export function removeEquipmentAttachApi(seqIds: Array<number | string>) {
  return http.post('/project/equirementRetal/removeEquirementRetalAttach', seqIds)
}

/* ------------------------------------------------------------------ */
/* 五、物资采购结算单（/project/goosPur/*）                              */
/* 对照旧 MaterialPurchase.vue:759,954,1023,1051,1092,1113,1207,1216,1232 */
/* ------------------------------------------------------------------ */

/** 分页查询物资采购结算单：POST /project/goosPur/pageGoodsPur */
export function pageGoodsPurApi(params: GoodsPurQueryParams) {
  return http.post<PageResult<GoodsPurItem>>('/project/goosPur/pageGoodsPur', params)
}

/** 物资采购结算单详情：GET /project/goosPur/getGoodsPur?id=（返回 attach/osList） */
export function getGoodsPurApi(id: number | string) {
  return http.get<GoodsPurDetail>('/project/goosPur/getGoodsPur', { id })
}

/** 新增物资采购结算单：POST /project/goosPur/addGoosPur */
export function addGoosPurApi(payload: GoodsPurPayload) {
  return http.post('/project/goosPur/addGoosPur', payload)
}

/** 修改物资采购结算单：POST /project/goosPur/modmodGoosPur（保留后端双写 modmod 拼写） */
export function modmodGoosPurApi(payload: GoodsPurPayload) {
  return http.post('/project/goosPur/modmodGoosPur', payload)
}

/**
 * 删除物资采购结算单（单行与批量统一本函数）：POST /project/goosPur/delGoodsPur
 * LI-112①：旧 MaterialPurchase.vue:1091 批量删除误写 /project/goods/delGoodsPur（404），
 * 新仓单行/批量均传 id 裸数组至后端正确路径（ProjcetGoodsPurController.java:96）
 */
export function delGoodsPurApi(ids: Array<number | string>) {
  return http.post('/project/goosPur/delGoodsPur', ids)
}

/** 提交审核（body 为裸 Long）：POST /project/goosPur/controllerSubmit */
export function submitGoodsPurApi(sqlId: number | string) {
  return http.post('/project/goosPur/controllerSubmit', sqlId)
}

/**
 * 查询物资采购结算单附件：GET /project/goosPur/getGoodsPurAttach?sqlId=
 * 响应为 List<Map>：[{ attInfo: FileInfo, seqId }]（与其余附件接口结构不同）
 */
export function getGoodsPurAttachApi(sqlId: number | string) {
  return http.get<LedgerAttachEntry[]>('/project/goosPur/getGoodsPurAttach', { sqlId })
}

/**
 * 批量删除物资采购结算单附件：POST /project/goosPur/removeGoodsPurAttach
 * 注意：后端 ProjcetGoodsPurController.java 实测无该映射（仅有 getGoodsPurAttach），
 * 旧前端亦无调用；按任务卡 §6.5 接口清单定义但不挂载任何调用，候选后端缺陷已上报（核对表第九节 A3）
 */
export function removeGoodsPurAttachApi(seqIds: Array<number | string>) {
  return http.post('/project/goosPur/removeGoodsPurAttach', seqIds)
}

/* ------------------------------------------------------------------ */
/* 六、法务台账（/project/legal/*）                                      */
/* 对照旧 LegalStanding.vue:836,945,960,992,1023,1041,1088,1109,1208,1217 */
/* ------------------------------------------------------------------ */

/** 分页查询法务台账：POST /project/legal/getLegal */
export function getLegalApi(params: LegalQueryParams) {
  return http.post<PageResult<LegalItem>>('/project/legal/getLegal', params)
}

/** 法务台账详情：GET /project/legal/getLegalById?id=（返回 attach） */
export function getLegalByIdApi(id: number | string) {
  return http.get<LegalDetail>('/project/legal/getLegalById', { id })
}

/** 新增法务台账：POST /project/legal/addLegal */
export function addLegalApi(payload: LegalPayload) {
  return http.post('/project/legal/addLegal', payload)
}

/** 修改法务台账：POST /project/legal/modLegal */
export function modLegalApi(payload: LegalPayload) {
  return http.post('/project/legal/modLegal', payload)
}

/** 删除法务台账（单行与批量均传 id 裸数组）：POST /project/legal/delLegal */
export function delLegalApi(ids: Array<number | string>) {
  return http.post('/project/legal/delLegal', ids)
}

/**
 * 导出法务台账：GET /project/legal/outPutLegal（后端仅用 projectName/legalNo 过滤）
 * LI-112②④：查询参数经 buildLegalExportParams 修复后随 Blob 下载传递，不再拼 ?token=
 */
export function outPutLegalApi(
  params?: Record<string, unknown>,
  fallbackFilename = '法务台账.xls'
) {
  return downloadAndSaveBlob('/project/legal/outPutLegal', params, fallbackFilename)
}

/**
 * 法务台账 Excel 模板下载：GET /project/legal/legallDownload（保留后端双 l 拼写）
 * 实测为模板文件下载（ProjectLegalController.java:181-202，static/templates/legal.xlsx），
 * 非 Result JSON 响应，走 downloadBlob 通道
 */
export function downloadLegalTemplateApi(fallbackFilename = '法务台账.xlsx') {
  return downloadAndSaveBlob('/project/legal/legallDownload', undefined, fallbackFilename)
}

/** 查询法务台账附件：GET /project/legal/getLegalAttachs?sqlId=（响应 List<Map>：[{ attInfo, seqId }]） */
export function getLegalAttachsApi(sqlId: number | string) {
  return http.get<LedgerAttachEntry[]>('/project/legal/getLegalAttachs', { sqlId })
}

/**
 * 批量删除法务台账附件：POST /project/legal/removeLegalAttach
 * 注意：后端 ProjectLegalController.java 实测无该映射（仅有 getLegalAttachs），
 * 旧前端亦无调用；按任务卡 §6.6 接口清单定义但不挂载任何调用，候选后端缺陷已上报（核对表第九节 A3）
 */
export function removeLegalAttachApi(seqIds: Array<number | string>) {
  return http.post('/project/legal/removeLegalAttach', seqIds)
}

/* ------------------------------------------------------------------ */
/* 七、选择弹窗（合同 / 在建项目）                                       */
/* ------------------------------------------------------------------ */

/**
 * 分页查询项目合同（合同选择弹窗）
 * 路径：POST /project/contract/getContractWindow（响应 data 包一层 pageInfo）
 * 对照旧 show/ProjectContractList.vue:229 与 ProjectContractController.java:162-176
 */
export function pageContractWindowApi(params: ContractWindowParams) {
  return http.post<ContractWindowPageResult>('/project/contract/getContractWindow', params)
}

/**
 * 分页查询在建项目（项目选择弹窗）
 * 只读复用 src/api/project/build 的 pageBuildProjectApi（POST /project/build/page），
 * 严禁修改该文件；此处仅做 re-export 收口，便于弹窗组件单层导入
 */
export { pageBuildProjectApi, listBuildRegistrantApi } from '@/api/project/build'
export type {
  BuildProjectItem,
  BuildProjectPageResult,
  BuildProjectQueryParams,
  BuildRegistrantItem
} from '@/api/project/build'
