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
import type { ApiResult, OaEmptyResult, PageResult } from '@/types/api'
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
  LedgerAttachEntry,
  LedgerAttachFile,
  LedgerId,
  LegalDetail,
  LegalItem,
  LegalPayload,
  LegalQueryParams
} from './ledgerTypes'

/* ------------------------------------------------------------------ */
/* 一、项目保证金（/project/finance/*Deposit*）                          */
/* 对照旧 Deposit.vue:412,566,572,515 与 store/modules/project/index.js:61-79 */
/* ------------------------------------------------------------------ */

/**
 * 分页查询项目保证金
 * 路径：POST /project/finance/pageDeposit（body=查询参数，startTime/endTime 旧版转毫秒时间戳）
 * @backend-debt(BD-430) 允许客户端传非空 entId 覆盖会话租户，且 Map 裸 Integer.valueOf 遇空串崩溃
 * @security-debt(SEC-431) pageDeposit 无权限注解且允许外传 entId 跨企查询
 */
export function pageDepositApi(params: DepositQueryParams): Promise<PageResult<DepositItem>> {
  return http.post<PageResult<DepositItem>>('/project/finance/pageDeposit', params)
}

/**
 * 新增保证金：POST /project/finance/saveDeposit
 * @backend-debt(BD-430) 64 位雪花主键 seqId 直接以 JSON number 返回且直绑持久化实体
 */
export function saveDepositApi(payload: DepositPayload): Promise<LedgerId> {
  return http.post<LedgerId>('/project/finance/saveDeposit', payload)
}

/**
 * 修改保证金：POST /project/finance/updateDeposit
 * @backend-debt(BD-430) 采用 updateByPrimaryKey 全列覆盖易抹空未回传字段（LI-181③），返回无参空串
 */
export function updateDepositApi(payload: DepositPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/finance/updateDeposit', payload)
}

/**
 * 删除保证金（单行）：GET /project/finance/removeDeposit?seqId=
 * @backend-debt(BD-430) 误用幂等 GET 执行软删且按 seqId 直查漏验 entId 归属
 * @security-debt(SEC-431) 单行删除缺失 entId 租户归属校验
 */
export function removeDepositApi(seqId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/project/finance/removeDeposit', { seqId })
}

/**
 * 批量删除保证金：POST /project/finance/removeDepositBatch（body=seqId 裸数组）
 * @backend-debt(BD-430) 接收裸数组批量删缺 entId 隔离且返回无参空串
 * @security-debt(SEC-431) 批量删除 SQL 缺失 ent_id 租户隔离
 */
export function removeDepositBatchApi(seqIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/finance/removeDepositBatch', seqIds)
}

/**
 * 导出保证金台账：GET /project/finance/outPutDeposit
 * LI-112④：Blob 带鉴权头下载（旧 Deposit.vue:450 改为鉴权流下载）
 * @backend-debt(BD-430) 导出流写出后末尾仍返 Result.success()
 */
export function outPutDepositApi(
  fallbackFilename = '项目保证金.xls'
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/finance/outPutDeposit', undefined, fallbackFilename)
}

/* ------------------------------------------------------------------ */
/* 二、项目资金台账（/project/finance/*Account*）                        */
/* 对照旧 Account.vue:816,873,957,1036,1119,1126 与 store:81-100        */
/* ------------------------------------------------------------------ */

/**
 * 分页查询项目资金台账：POST /project/finance/pageAccount（pageSize 旧固定 5）
 * @backend-debt(BD-430) 误用 POST 传 Map 裸 Integer.valueOf 且 0 权限注解
 * @security-debt(SEC-431) pageAccount 无权限注解
 */
export function pageAccountApi(params: AccountQueryParams): Promise<PageResult<AccountItem>> {
  return http.post<PageResult<AccountItem>>('/project/finance/pageAccount', params)
}

/**
 * 获取项目基础资金汇总：GET /project/finance/getBaseAccount?projectId=
 * @backend-debt(BD-430) 按 projectId 直查缺失 entId 校验
 * @security-debt(SEC-431) getBaseAccount 无权限注解与租户隔离
 */
export function getBaseAccountApi(projectId: number | string): Promise<BaseAccountSummary> {
  return http.get<BaseAccountSummary>('/project/finance/getBaseAccount', { projectId })
}

/**
 * 新增资金台账：POST /project/finance/saveAccount
 * @backend-debt(BD-430) 64 位雪花主键裸返 JSON number
 */
export function saveAccountApi(payload: AccountPayload): Promise<LedgerId> {
  return http.post<LedgerId>('/project/finance/saveAccount', payload)
}

/**
 * 修改资金台账：POST /project/finance/updateAccount
 * @backend-debt(BD-430) 底层走 updateByPrimaryKey 全列覆盖（LI-181③）且返回无参空串
 */
export function updateAccountApi(payload: AccountPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/finance/updateAccount', payload)
}

/**
 * 删除资金台账（单行）：GET /project/finance/removeAccount?seqId=
 * @backend-debt(BD-430) 误用幂等 GET 软删且漏验 entId 归属
 * @security-debt(SEC-431) removeAccount 无租户归属校验
 */
export function removeAccountApi(seqId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/project/finance/removeAccount', { seqId })
}

/**
 * 批量删除资金台账：POST /project/finance/removeAccountBatch（body=seqId 裸数组）
 * @backend-debt(BD-430) 接收裸数组批量删缺 entId 隔离且返回无参空串
 * @security-debt(SEC-431) removeAccountBatch 缺租户隔离
 */
export function removeAccountBatchApi(seqIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/finance/removeAccountBatch', seqIds)
}

/**
 * 查询资金台账附件：GET /project/finance/getAccountAttachs?accountId=
 * 响应为 List<FileInfo>（fileId/fileName/filePath）
 * @backend-debt(BD-430) 循环 N+1 查文件表且无 entId 归属校验
 * @security-debt(SEC-431) getAccountAttachs 0 权限注解
 */
export function getAccountAttachsApi(accountId: number | string): Promise<LedgerAttachFile[]> {
  return http.get<LedgerAttachFile[]>('/project/finance/getAccountAttachs', { accountId })
}

/**
 * 批量删除资金台账附件：POST /project/finance/removeAccountAccount（保留后端原路径名，body=attachId 裸数组）
 * @backend-debt(BD-430) 路径错拼 removeAccountAccount、判空写为 size()<0 恒为假，硬删附件无 entId 校验
 * @security-debt(SEC-431) removeAccountAccount 0 权限注解与租户隔离
 */
export function removeAccountAttachApi(seqIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/finance/removeAccountAccount', seqIds)
}

/**
 * 导出资金台账：GET /project/finance/outPutAccount（LI-112④ Blob 下载）
 * @backend-debt(BD-430) 导出流写出后仍返 Result.success()
 */
export function outPutAccountApi(
  fallbackFilename = '项目台帐.xls'
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/finance/outPutAccount', undefined, fallbackFilename)
}

/* ------------------------------------------------------------------ */
/* 三、发票付款台账（/project/invoice/*）                                */
/* 对照旧 InvoicePay.vue:1058,1151,1171,1231,1274,1477,1548,1557        */
/* ------------------------------------------------------------------ */

/**
 * 分页查询发票付款台账：POST /project/invoice/getInvoice
 * @backend-debt(BD-431) 后端仅返回 PageInfo 缺失顶部汇总条消费的 invoiceData 字段（LI-184）且 POST 传 Map 裸转整型
 * @security-debt(SEC-431) getInvoice 无权限注解
 */
export function getInvoiceApi(params: InvoiceQueryParams): Promise<InvoicePayPageResult> {
  return http.post<InvoicePayPageResult>('/project/invoice/getInvoice', params)
}

/**
 * 发票台账详情：GET /project/invoice/getInvoiceById?id=（返回 attach/invoiceList/statementList）
 * @backend-debt(BD-431) 判空校验漏写 return 且仅返附件与子表不返主表列（LI-181③）
 * @security-debt(SEC-431) getInvoiceById 0 权限注解且无 entId 归属校验
 */
export function getInvoiceByIdApi(id: number | string): Promise<InvoicePayDetail> {
  return http.get<InvoicePayDetail>('/project/invoice/getInvoiceById', { id })
}

/**
 * 新增发票台账：POST /project/invoice/saveInvoice
 * @backend-debt(BD-431) 64 位雪花主键裸返 JSON number
 */
export function saveInvoiceApi(payload: InvoicePayPayload): Promise<LedgerId> {
  return http.post<LedgerId>('/project/invoice/saveInvoice', payload)
}

/**
 * 修改发票台账：POST /project/invoice/modInvoice
 * @backend-debt(BD-431) 走 updateByPrimaryKey 全列覆盖（LI-181③），无权限注解且返回无参空串
 * @security-debt(SEC-431) modInvoice 0 权限注解与租户归属校验
 */
export function modInvoiceApi(payload: InvoicePayPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/invoice/modInvoice', payload)
}

/**
 * 删除发票台账（单行与批量均传 id 裸数组）：POST /project/invoice/delInvoice
 * @backend-debt(BD-431) 注释掉权限注解且批量删无 ent_id 隔离，返回无参空串
 * @security-debt(SEC-431) delInvoice 0 权限注解与租户隔离
 */
export function delInvoiceApi(ids: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/invoice/delInvoice', ids)
}

/**
 * 查询发票台账附件：GET /project/invoice/getInvoiceAttachs?invoiceId=（响应 List<FileInfo>）
 * @backend-debt(BD-431) 循环 N+1 查文件表且无 entId 校验
 * @security-debt(SEC-431) getInvoiceAttachs 0 权限注解
 */
export function getInvoiceAttachsApi(invoiceId: number | string): Promise<LedgerAttachFile[]> {
  return http.get<LedgerAttachFile[]>('/project/invoice/getInvoiceAttachs', { invoiceId })
}

/**
 * 批量删除发票台账附件：POST /project/invoice/romoveInvoiceAttach（保留后端 romove 拼写，body=attachId 裸数组）
 * @backend-debt(BD-431) 路径错拼 romoveInvoiceAttach、判空写错为 size()<0 且硬删无 entId 校验
 * @security-debt(SEC-431) romoveInvoiceAttach 0 权限注解与租户隔离
 */
export function removeInvoiceAttachApi(seqIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/invoice/romoveInvoiceAttach', seqIds)
}

/* ------------------------------------------------------------------ */
/* 四、设备租赁费结算单（/project/equirementRetal/*）                    */
/* 对照旧 EquipmentRental.vue:824,835,858,934,1000,1022,1055,1076,1168,1177 */
/* ------------------------------------------------------------------ */

/**
 * 分页查询设备租赁结算单：POST /project/equirementRetal/pageEqument
 * @backend-debt(BD-432) 路径错拼 equirementRetal 且完全未注入 entId 租户过滤，裸 Integer.valueOf
 * @security-debt(SEC-431) pageEqument 0 权限注解且缺失租户隔离
 */
export function pageEqumentApi(
  params: EquipmentQueryParams
): Promise<PageResult<EquipmentRentalItem>> {
  return http.post<PageResult<EquipmentRentalItem>>('/project/equirementRetal/pageEqument', params)
}

/**
 * 设备租赁结算单详情：GET /project/equirementRetal/getEquById?id=（返回 attach/mrList）
 * @backend-debt(BD-432) id 判空校验漏写 return 且缺失 entId 归属校验
 * @security-debt(SEC-431) getEquById 0 权限注解与租户隔离
 */
export function getEquByIdApi(id: number | string): Promise<EquipmentRentalDetail> {
  return http.get<EquipmentRentalDetail>('/project/equirementRetal/getEquById', { id })
}

/**
 * 新增设备租赁结算单：POST /project/equirementRetal/addEquirementRetal
 * @backend-debt(BD-432) 路径错拼 equirementRetal 且 64 位雪花主键裸返 number
 */
export function addEquirementRetalApi(payload: EquipmentRentalPayload): Promise<LedgerId> {
  return http.post<LedgerId>('/project/equirementRetal/addEquirementRetal', payload)
}

/**
 * 修改设备租赁结算单：POST /project/equirementRetal/modEquirementRetal
 * @backend-debt(BD-432) 无权限注解与租户校验，返回无参空串
 * @security-debt(SEC-431) modEquirementRetal 0 权限注解与租户隔离
 */
export function modEquirementRetalApi(payload: EquipmentRentalPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/equirementRetal/modEquirementRetal', payload)
}

/**
 * 删除设备租赁结算单（单行与批量均传 id 裸数组）：POST /project/equirementRetal/delEqument
 * @backend-debt(BD-432) 与冗余端点 /delEquirementRetal 并存，成功返回字符串 "OK" 且无 entId 隔离
 * @security-debt(SEC-431) delEqument 0 权限注解与租户隔离
 */
export function delEqumentApi(ids: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/equirementRetal/delEqument', ids)
}

/**
 * 提交审核（body 为裸 Long，对齐后端 @RequestBody Long sqlId）：POST /project/equirementRetal/controllerSubmit
 * @backend-debt(BD-432) 接收裸 Long 请求体且成功返回大小写漂移字符串 "Ok"
 * @security-debt(SEC-431) controllerSubmit 0 权限注解与租户隔离
 */
export function submitEquipmentApi(sqlId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/equirementRetal/controllerSubmit', sqlId)
}

/**
 * 查询设备台账附件：GET /project/equirementRetal/getEquipmentAttachs?equipmentId=（响应 List<FileInfo>）
 * @backend-debt(BD-432) 循环 N+1 查文件表且无 entId 校验
 * @security-debt(SEC-431) getEquipmentAttachs 0 权限注解
 */
export function getEquipmentAttachsApi(equipmentId: number | string): Promise<LedgerAttachFile[]> {
  return http.get<LedgerAttachFile[]>('/project/equirementRetal/getEquipmentAttachs', {
    equipmentId
  })
}

/**
 * 批量删除设备台账附件：POST /project/equirementRetal/removeEquirementRetalAttach（body=attachId 裸数组）
 * @backend-debt(BD-432) 判空条件误写为 size()<0 且硬删附件无 entId 校验
 * @security-debt(SEC-431) removeEquirementRetalAttach 0 权限注解与租户隔离
 */
export function removeEquipmentAttachApi(seqIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/equirementRetal/removeEquirementRetalAttach', seqIds)
}

/* ------------------------------------------------------------------ */
/* 五、物资采购结算单（/project/goosPur/*）                              */
/* 对照旧 MaterialPurchase.vue:759,954,1023,1051,1092,1113,1207,1216,1232 */
/* ------------------------------------------------------------------ */

/**
 * 分页查询物资采购结算单：POST /project/goosPur/pageGoodsPur
 * @backend-debt(BD-433) 类名与路径错拼 Projcet/goosPur，分页完全缺失 entId 租户过滤且裸转整型
 * @security-debt(SEC-431) pageGoodsPur 0 权限注解且缺失租户隔离
 */
export function pageGoodsPurApi(params: GoodsPurQueryParams): Promise<PageResult<GoodsPurItem>> {
  return http.post<PageResult<GoodsPurItem>>('/project/goosPur/pageGoodsPur', params)
}

/**
 * 物资采购结算单详情：GET /project/goosPur/getGoodsPur?id=（返回 attach/osList）
 * @backend-debt(BD-433) id 判空校验漏写 return 且缺失 entId 归属校验
 * @security-debt(SEC-431) getGoodsPur 0 权限注解与租户隔离
 */
export function getGoodsPurApi(id: number | string): Promise<GoodsPurDetail> {
  return http.get<GoodsPurDetail>('/project/goosPur/getGoodsPur', { id })
}

/**
 * 新增物资采购结算单：POST /project/goosPur/addGoosPur
 * @backend-debt(BD-433) 路径错拼 goosPur/addGoosPur 且 64 位雪花主键裸返 number
 */
export function addGoosPurApi(payload: GoodsPurPayload): Promise<LedgerId> {
  return http.post<LedgerId>('/project/goosPur/addGoosPur', payload)
}

/**
 * 修改物资采购结算单：POST /project/goosPur/modmodGoosPur（保留后端双写 modmod 拼写）
 * @backend-debt(BD-433) 路径双写 modmodGoosPur、先全删再重插明细与附件且无权限与租户校验
 * @security-debt(SEC-431) modmodGoosPur 0 权限注解与租户隔离
 */
export function modmodGoosPurApi(payload: GoodsPurPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/goosPur/modmodGoosPur', payload)
}

/**
 * 删除物资采购结算单（单行与批量统一本函数）：POST /project/goosPur/delGoodsPur
 * LI-112①：新仓单行/批量均传 id 裸数组至后端正确路径（ProjcetGoodsPurController.java:96）
 * @backend-debt(BD-433) 注释掉权限注解、存在冗余 /delContract 端点且返回字符串 "OK"，SQL 漏 ent_id
 * @security-debt(SEC-431) delGoodsPur 0 权限注解与租户隔离
 */
export function delGoodsPurApi(ids: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/goosPur/delGoodsPur', ids)
}

/**
 * 提交审核（body 为裸 Long）：POST /project/goosPur/controllerSubmit
 * @backend-debt(BD-433) 接收裸 Long 且控制器与服务双层套壳 Result.success(Result.success(rows))
 * @security-debt(SEC-431) controllerSubmit 0 权限注解与租户隔离
 */
export function submitGoodsPurApi(
  sqlId: number | string
): Promise<ApiResult<number> | OaEmptyResult> {
  return http.post<ApiResult<number> | OaEmptyResult>('/project/goosPur/controllerSubmit', sqlId)
}

/**
 * 查询物资采购结算单附件：GET /project/goosPur/getGoodsPurAttach?sqlId=
 * 响应为 List<Map>：[{ attInfo: FileInfo, seqId }]（与其余附件接口结构不同）
 * @backend-debt(BD-433) 注释掉 entId 过滤、未判空 smFileService.findById 即 copyProperties 易 NPE 且返回结构异构
 * @security-debt(SEC-431) getGoodsPurAttach 0 权限注解且注释掉租户隔离
 */
export function getGoodsPurAttachApi(sqlId: number | string): Promise<LedgerAttachEntry[]> {
  return http.get<LedgerAttachEntry[]>('/project/goosPur/getGoodsPurAttach', { sqlId })
}

/**
 * 批量删除物资采购结算单附件：POST /project/goosPur/removeGoodsPurAttach
 * 注意：后端 ProjcetGoodsPurController.java 实测无该映射（仅有 getGoodsPurAttach），
 * 旧前端亦无调用；按任务卡 §6.5 接口清单定义但不挂载任何调用，候选后端缺陷已上报（核对表第九节 A3）
 * @backend-debt(BD-433) 后端控制器缺失附件删除映射端点（调用即 404）
 */
export function removeGoodsPurAttachApi(seqIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/goosPur/removeGoodsPurAttach', seqIds)
}

/* ------------------------------------------------------------------ */
/* 六、法务台账（/project/legal/*）                                      */
/* 对照旧 LegalStanding.vue:836,945,960,992,1023,1041,1088,1109,1208,1217 */
/* ------------------------------------------------------------------ */

/**
 * 分页查询法务台账：POST /project/legal/getLegal
 * @backend-debt(BD-434) StmProjectLegalMapper.xml:67,73-75 在 LEFT JOIN 后于 WHERE 过滤 pro.ent_id 隐式退化为 INNER JOIN 吞掉无关联项目记录（LI-185）
 * @security-debt(SEC-431) getLegal 0 权限注解
 */
export function getLegalApi(params: LegalQueryParams): Promise<PageResult<LegalItem>> {
  return http.post<PageResult<LegalItem>>('/project/legal/getLegal', params)
}

/**
 * 法务台账详情：GET /project/legal/getLegalById?id=（返回 attach）
 * @backend-debt(BD-434) id 判空漏写 return 且仅返附件不返主表字段（LI-181③），无 entId 校验
 * @security-debt(SEC-431) getLegalById 0 权限注解与租户隔离
 */
export function getLegalByIdApi(id: number | string): Promise<LegalDetail> {
  return http.get<LegalDetail>('/project/legal/getLegalById', { id })
}

/**
 * 新增法务台账：POST /project/legal/addLegal
 * @backend-debt(BD-434) 64 位雪花主键裸返 number 且含字段拼写 caseIdCloseName（LI-181②）
 */
export function addLegalApi(payload: LegalPayload): Promise<LedgerId> {
  return http.post<LedgerId>('/project/legal/addLegal', payload)
}

/**
 * 修改法务台账：POST /project/legal/modLegal
 * @backend-debt(BD-434) 走 updateByPrimaryKey 全列覆盖（LI-181③），0 权限注解且返回无参空串
 * @security-debt(SEC-431) modLegal 0 权限注解与租户归属校验
 */
export function modLegalApi(payload: LegalPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/legal/modLegal', payload)
}

/**
 * 删除法务台账（单行与批量均传 id 裸数组）：POST /project/legal/delLegal
 * @backend-debt(BD-434) 注释掉权限注解且 delLegal SQL 缺失 ent_id 隔离，返回无参空串
 * @security-debt(SEC-431) delLegal 0 权限注解与租户隔离
 */
export function delLegalApi(ids: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/legal/delLegal', ids)
}

/**
 * 导出法务台账：GET /project/legal/outPutLegal（后端仅用 projectName/legalNo 过滤）
 * LI-112②④：查询参数经 buildLegalExportParams 修复后随 Blob 下载传递
 * @backend-debt(BD-434) 0 权限注解且流写出后仍返 Result.success()
 * @security-debt(SEC-431) outPutLegal 无权限注解
 */
export function outPutLegalApi(
  params?: LegalQueryParams,
  fallbackFilename = '法务台账.xls'
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/legal/outPutLegal', params, fallbackFilename)
}

/**
 * 法务台账 Excel 模板下载：GET /project/legal/legallDownload（保留后端双 l 拼写）
 * 实测为模板文件下载（ProjectLegalController.java:181-202，static/templates/legal.xlsx），
 * 非 Result JSON 响应，走 downloadBlob 通道
 * @backend-debt(BD-434) 模板路径错拼 legallDownload 且控制器方法返回 String 并在流写出后返 null
 */
export function downloadLegalTemplateApi(
  fallbackFilename = '法务台账.xlsx'
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/legal/legallDownload', undefined, fallbackFilename)
}

/**
 * 查询法务台账附件：GET /project/legal/getLegalAttachs?sqlId=（响应 List<Map>：[{ attInfo, seqId }]）
 * @backend-debt(BD-434) 注释掉 entId 过滤、未判空 smFileService.findById 即 copyProperties 易 NPE 且返回结构异构
 * @security-debt(SEC-431) getLegalAttachs 0 权限注解与租户隔离
 */
export function getLegalAttachsApi(sqlId: number | string): Promise<LedgerAttachEntry[]> {
  return http.get<LedgerAttachEntry[]>('/project/legal/getLegalAttachs', { sqlId })
}

/**
 * 批量删除法务台账附件：POST /project/legal/removeLegalAttach
 * 注意：后端 ProjectLegalController.java 实测无该映射（仅有 getLegalAttachs），
 * 旧前端亦无调用；按任务卡 §6.6 接口清单定义但不挂载任何调用，候选后端缺陷已上报（核对表第九节 A3）
 * @backend-debt(BD-434) 后端控制器缺失法务附件删除映射端点（调用即 404）
 */
export function removeLegalAttachApi(seqIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/legal/removeLegalAttach', seqIds)
}

/* ------------------------------------------------------------------ */
/* 七、选择弹窗（合同 / 在建项目）                                       */
/* ------------------------------------------------------------------ */

/**
 * 分页查询项目合同（合同选择弹窗）
 * 路径：POST /project/contract/getContractWindow（响应 data 包一层 pageInfo）
 * 对照旧 show/ProjectContractList.vue:229 与 ProjectContractController.java:162-176
 * @backend-debt(BD-435) 误用 POST 且允许客户端传入非空 entId 覆盖会话租户
 * @security-debt(SEC-431) getContractWindow 0 权限注解且可跨企指定 entId 查询
 */
export function pageContractWindowApi(
  params: ContractWindowParams
): Promise<ContractWindowPageResult> {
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
