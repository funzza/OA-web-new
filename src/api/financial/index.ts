/**
 * 财务管理模块接口（任务卡 T-0024，T-0078 拆出 types.ts 并完成强类型与债务锚点收口）
 * 覆盖路由：/financialManagement、/financialManagement/InvoiceVerification、
 * /financialManagement/EnterpriseTaxNumber、/financialManagement/ExpenseCategories、
 * /financialManagement/ReimbursementPayment、/financialManagement/BankAccounts
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/financialManagement/index.js:7-56（6 条路由）
 * - src/views/financialManagement/InvoiceVerification.vue:254,377（上传与查验）
 * - src/views/financialManagement/EnterpriseTaxNumber.vue:168,205,220,226（公司税号管理）
 * - src/views/financialManagement/ExpenseCategories.vue:204,286-290,311（费用类别管理）
 * - src/views/financialManagement/ReimbursementPayment.vue:239,265-271,286,301（报销费用付款）
 * - src/views/financialManagement/BankAccounts.vue:297,341,371,379（银行账户信息管理）
 * 对照后端（只读核对，接口契约零改动）：
 * - InvoiceController.java:71-208、FileController.java:114-185
 * - TaxpayerIdentificationController.java:30-113、TaxpayerIdentificationMapper.xml:44,54
 * - ExpenseCategoryController.java:29-112
 * - ReimburseController.java:82-104、ProcessTaskController.java:640-666,1152-1178
 * - BankAccountController.java:38-123、BankAccountsServiceImpl.java:43-120、BankAccountsMapper.xml:33-65
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import { uploadAttachmentApi, type UploadedFileItem } from '@/api/file'
import type {
  BankAccountItem,
  BankAccountPageParams,
  BankAccountPayload,
  ExpenseCategoryDeletePayload,
  ExpenseCategoryItem,
  ExpenseCategoryPayload,
  FinishPaymentTaskPayload,
  InvoiceVerificationItem,
  ReimbursementPaymentItem,
  ReimbursementPaymentPageParams,
  TaxpayerIdentificationItem,
  TaxpayerIdentificationPageParams,
  TaxpayerIdentificationPayload,
  ValidateInvoicePayload
} from './types'

/** 精确 DTO 契约统一定位于 ./types，此处重导出保持既有导入路径 100% 兼容 */
export * from './types'

/* ------------------------------------------------------------------ */
/* 一、发票查验（/financialManagement/InvoiceVerification）             */
/* ------------------------------------------------------------------ */

/**
 * 上传发票文件（委托 src/api/file 的 uploadAttachmentApi，POST /upload，multipart 字段名 file）
 * 对照旧 InvoiceVerification.vue:254（util.uploadFile）与后端 FileController.java:114-185
 *
 * @backend-debt(BD-583) 发票文件先落通用上传接口再凭裸 fileId 触发查验，无业务归属与类型前置强校验
 */
export function uploadInvoiceFileApi(
  files: File | File[],
  onProgress?: (percent: number) => void
): Promise<UploadedFileItem[]> {
  return uploadAttachmentApi(files, onProgress)
}

/**
 * 核验发票（POST /invoice/validateInvoice，请求体 { fileId }）
 * 对照旧 InvoiceVerification.vue:377 与后端 InvoiceController.java:71-208
 *
 * @backend-debt(BD-583) 业务失败全部返回 code=0 仅靠中文文案 verificationResult 区分，异常兜底缓存 Redis 一周
 * @backend-debt(BD-002) HTTP 200 + code=0 承载文件加密/重复报销/税号不匹配等业务拒绝
 * @security-debt(SEC-581) InvoiceController.validateInvoice 缺权限注解、频控与 fileId 归属校验
 */
export function validateInvoiceApi(
  payload: ValidateInvoicePayload
): Promise<InvoiceVerificationItem> {
  return http.post<InvoiceVerificationItem>('/invoice/validateInvoice', payload)
}

/* ------------------------------------------------------------------ */
/* 二、公司税号管理（/financialManagement/EnterpriseTaxNumber）         */
/* ------------------------------------------------------------------ */

/**
 * 分页查询公司税号（POST /taxpayerIdentification/fuzzyPageQuery）
 * 对照旧 EnterpriseTaxNumber.vue:168 与后端 TaxpayerIdentificationController.java:102-113
 *
 * @backend-debt(BD-581) 全表无 ent_id 租户隔离；TaxpayerIdentificationMapper.xml:44,54 两处 CONCAT 漏逗号（LI-187）
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.parseInt 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON
 * @security-debt(SEC-581) TaxpayerIdentificationController 5 端点 0 权限注解
 */
export function pageTaxpayerApi(
  params?: TaxpayerIdentificationPageParams
): Promise<PageResult<TaxpayerIdentificationItem>> {
  return http.post<PageResult<TaxpayerIdentificationItem>>(
    '/taxpayerIdentification/fuzzyPageQuery',
    params
  )
}

/**
 * 新增公司税号（POST /taxpayerIdentification/add，后端 TaxpayerIdentificationController.java:30-48）
 *
 * @backend-debt(BD-581) 直绑 TaxpayerIdentification 实体且无 ent_id 租户列
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 * @security-debt(SEC-581) 缺权限注解且直绑持久化实体
 */
export function addTaxpayerApi(data: TaxpayerIdentificationPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/taxpayerIdentification/add', data)
}

/**
 * 修改公司税号（POST /taxpayerIdentification/update，后端 TaxpayerIdentificationController.java:77-92）
 *
 * @backend-debt(BD-581) 直绑实体更新且无 ent_id 隔离校验
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 * @security-debt(SEC-581) 缺权限注解且直绑持久化实体
 */
export function updateTaxpayerApi(data: TaxpayerIdentificationPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/taxpayerIdentification/update', data)
}

/**
 * 删除公司税号（POST /taxpayerIdentification/delete，请求体为整行对象，逻辑删除）
 * 对照后端 TaxpayerIdentificationController.java:94-99
 *
 * @backend-debt(BD-581) delete 内部调 update(entity) 却丢弃返回值强返 Result.success()，漏传 taxNumber 时静默假成功
 * @backend-debt(BD-014) 忽略内部校验失败 Result.error 返回值导致假成功控制流缺陷
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @security-debt(SEC-581) 缺权限注解且直绑实体，任意登录员工可删企业税号
 */
export function deleteTaxpayerApi(data: TaxpayerIdentificationItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/taxpayerIdentification/delete', data)
}

/* ------------------------------------------------------------------ */
/* 三、费用类别管理（/financialManagement/ExpenseCategories）           */
/* ------------------------------------------------------------------ */

/**
 * 查询全部费用类别（平铺数组，前端按点分编码组装树，GET /expenseCategories/fetchAll）
 * 对照旧 ExpenseCategories.vue:204-209 与后端 ExpenseCategoryController.java:76-82
 *
 * @backend-debt(BD-582) 费用科目表无 ent_id 租户隔离，全量平铺拉取
 * @backend-debt(BD-001) 可空列经 Jackson2Object 序列化为 ""
 * @security-debt(SEC-581) ExpenseCategoryController 全部 5 端点 0 权限注解
 */
export function fetchAllExpenseCategoriesApi(): Promise<ExpenseCategoryItem[]> {
  return http.get<ExpenseCategoryItem[]>('/expenseCategories/fetchAll')
}

/**
 * 新增费用类别（POST /expenseCategories/add，后端 ExpenseCategoryController.java:29-57）
 *
 * @backend-debt(BD-582) 更新父节点 childrenSize/leaf 与保存子节点缺 @Transactional 保护且直绑实体
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 * @security-debt(SEC-581) 缺权限注解且直绑 ExpenseCategory 实体
 */
export function addExpenseCategoryApi(data: ExpenseCategoryPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/expenseCategories/add', data)
}

/**
 * 修改费用类别（POST /expenseCategories/update，后端 ExpenseCategoryController.java:59-74）
 *
 * @backend-debt(BD-582) 直绑 ExpenseCategory 实体更新，未同步校验子树编码一致性且无 ent_id 隔离
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 * @security-debt(SEC-581) 缺权限注解且直绑持久化实体
 */
export function updateExpenseCategoryApi(data: ExpenseCategoryPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/expenseCategories/update', data)
}

/**
 * 删除费用科目（POST /expenseCategories/delete，后端 ExpenseCategoryController.java:84-112）
 *
 * @backend-debt(BD-582) 缺事务、仅查一层直接子级、循环误改 category 漏改 child 审计列且 childrenSize 无下限防负
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 * @security-debt(SEC-581) 缺权限注解，任意登录员工可级联删除报销费用科目树
 */
export function deleteExpenseCategoryApi(
  data: ExpenseCategoryDeletePayload
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/expenseCategories/delete', data)
}

/* ------------------------------------------------------------------ */
/* 四、报销费用付款（/financialManagement/ReimbursementPayment）        */
/* ------------------------------------------------------------------ */

/**
 * 分页查询报销付款列表（POST /reimburse/getPayment）
 * 对照旧 ReimbursementPayment.vue:239 与后端 ReimburseController.java:82-104
 *
 * @backend-debt(BD-584) ReimburseController:89 注释 cashier 本人过滤致全员付款单裸露，且循环明文解密银行卡号（LI-171）
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.parseInt 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON
 * @security-debt(SEC-580) 缺权限注解且解密下发全库报销收款银行卡明文
 */
export function getReimbursementPaymentApi(
  params?: ReimbursementPaymentPageParams
): Promise<PageResult<ReimbursementPaymentItem>> {
  return http.post<PageResult<ReimbursementPaymentItem>>('/reimburse/getPayment', params)
}

/**
 * 单笔付款（POST /process/inst/finishTask，后端 ProcessTaskController.java:640-666）
 *
 * @backend-debt(BD-585) 以万能 Map<String,String> 接收任务载荷并静默忽略前端透传的 wfInstId
 * @backend-debt(BD-006) 审批命令使用非强类型 Map 入参
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 */
export function finishPaymentTaskApi(data: FinishPaymentTaskPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/inst/finishTask', data)
}

/**
 * 批量付款（POST /process/inst/finishTaskBatch，后端 ProcessTaskController.java:1152-1178）
 *
 * @backend-debt(BD-585) 循环逐笔执行并 catch 仅 System.out.println 吞掉单笔失败，无部分失败回执恒返空成功
 * @backend-debt(BD-014) 批量处理静默吞异常伪装全量成功
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 */
export function finishPaymentTaskBatchApi(
  data: FinishPaymentTaskPayload[]
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/inst/finishTaskBatch', data)
}

/**
 * 标记收款信息有误（GET /bankAccount/setInvalid，参数 { accountId }）
 * 对照旧 ReimbursementPayment.vue:301 与后端 BankAccountController.java:113-123
 *
 * @backend-debt(BD-580) findById 未判空易 NPE，先解密再调 updateAccount 重加密，无 ent_id/归属校验（LI-171）
 * @backend-debt(BD-006) 写库状态变更误用幂等 GET
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @security-debt(SEC-580) BankAccountController 0 权限注解，任意用户可置无效他人收款卡
 */
export function setBankAccountInvalidApi(accountId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/bankAccount/setInvalid', { accountId })
}

/* ------------------------------------------------------------------ */
/* 五、银行账户信息管理（/financialManagement/BankAccounts）            */
/* ------------------------------------------------------------------ */

/**
 * 分页查询银行账户（POST /bankAccount/pageAccounts）
 * 对照旧 BankAccounts.vue:297 与后端 BankAccountController.java:38-58、BankAccountsMapper.xml:33-65
 *
 * @backend-debt(BD-580) 无 ent_id 与本人过滤循环解密全库银行卡；AES 密钥非 32 字节时 decryptAccountNumber:110 抛异常（LI-171）
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.valueOf 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页误用 POST JSON
 * @security-debt(SEC-580) 全裸无鉴权分页解密下发全库私人卡与对公账户明文
 */
export function pageBankAccountsApi(
  params?: BankAccountPageParams
): Promise<PageResult<BankAccountItem>> {
  return http.post<PageResult<BankAccountItem>>('/bankAccount/pageAccounts', params)
}

/**
 * 新增银行账户（POST /bankAccount/save，后端 BankAccountController.java:61-81）
 *
 * @backend-debt(BD-580) 直绑 BankAccounts 实体、单机 synchronized 锁且 encryptAccountNumber 异常吞错返 null 落库（LI-171）
 * @backend-debt(BD-014) 加密/盲索引异常仅 printStackTrace 静默返 null
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @security-debt(SEC-580) 0 权限注解且允许外传任意 accountByUserId 冒充他人绑卡
 */
export function saveBankAccountApi(data: BankAccountPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/bankAccount/save', data)
}

/**
 * 修改银行账户（POST /bankAccount/update，后端 BankAccountController.java:83-96）
 *
 * @backend-debt(BD-580) 直绑 BankAccounts 实体更新且未校验原账户归属与 ent_id，加解密吞错返 null（LI-171）
 * @backend-debt(BD-014) 加密/盲索引异常仅 printStackTrace 静默返 null
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @security-debt(SEC-580) 0 权限注解且无归属校验，可篡改任意他人收款账户
 */
export function updateBankAccountApi(data: BankAccountPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/bankAccount/update', data)
}

/**
 * 删除银行账户（POST /bankAccount/delete，请求体为整行对象，软删）
 * 对照后端 BankAccountController.java:98-106
 *
 * @backend-debt(BD-580) 软删误走 updateAccount 用请求体 accountNumber 重算盲索引并重加密覆写，且无归属校验
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 * @security-debt(SEC-580) 0 权限注解且直绑实体，任意用户可软删他人收款账户
 */
export function deleteBankAccountApi(data: BankAccountItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/bankAccount/delete', data)
}
