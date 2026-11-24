/**
 * 财务管理模块接口契约类型（T-0078 自 index.ts 拆出以严守 400 有效行红线）
 * 全部 interface 按后端真实 Domain/DTO/Mapper 字段与可空性定义，严禁伪类型与索引签名。
 * 对照后端（只读核对）：
 * - modules/finance/domain/ReimbursementInvoices.java:14-160
 * - modules/finance/domain/TaxpayerIdentification.java & TaxpayerIdentificationMapper.xml:1-77
 * - modules/finance/domain/ExpenseCategory.java
 * - modules/finance/dto/ReimbursementPayment.java:17-35
 * - modules/finance/domain/BankAccounts.java & BankAccountsMapper.xml:33-65
 *
 * @backend-debt(BD-001) 后端 Jackson2Object 全局将 null 序列化为空字符串 ""，可空数值/主键消费侧须显式判空
 * @backend-debt(BD-004) 64 位雪花主键兼容 number | string，严禁算术运算
 */

/* ------------------------------------------------------------------ */
/* 一、发票查验（/financialManagement/InvoiceVerification）             */
/* ------------------------------------------------------------------ */

/** 核验发票请求体（POST /invoice/validateInvoice，旧版仅传 fileId，可选 taxpayer） */
export interface ValidateInvoicePayload {
  fileId: number | string
  taxpayer?: string
}

/**
 * 发票核验结果行契约（POST /invoice/validateInvoice 的 data）
 * 字段对照后端 domain/ReimbursementInvoices.java:14-160（含 @Transient 核验派生字段）；
 * 后端无 originalName 字段，旧前端 originalName 取自上传响应的 fileName（旧 InvoiceVerification.vue:398）
 */
export interface InvoiceVerificationItem {
  fileId?: number | string
  fileName?: string
  invoiceName?: string
  consumptionType?: string
  invoiceCode?: string
  invoiceNumber?: string
  checkCode?: string
  issueDate?: string
  buyerName?: string
  buyerTaxId?: string
  sellerName?: string
  sellerTaxId?: string
  taxRate?: number | string
  taxAmount?: number | string
  priceExcludingTax?: number | string
  amountTotal?: number | string
  /** 核验结论文本，'核验正确' 为唯一成功值，其余为各类失败原因（后端 InvoiceController.java:51-61） */
  verificationResult?: string
  verificationStatus?: boolean
  verificationResultMsg?: string
  manualVerificationRequired?: boolean
}

/* ------------------------------------------------------------------ */
/* 二、公司税号管理（/financialManagement/EnterpriseTaxNumber）         */
/* ------------------------------------------------------------------ */

/** 公司税号行契约（POST /taxpayerIdentification/fuzzyPageQuery 列表行） */
export interface TaxpayerIdentificationItem {
  identificationId?: number | string
  companyName?: string
  taxNumber?: string
  state?: number | string
  createMan?: number | string
  createDate?: string
  modifyMan?: number | string
  modifyDate?: string
  deleteMark?: number | string
}

/** 公司税号分页查询参数（对齐旧 EnterpriseTaxNumber.vue:113-116 的 paramData，pageSize 固定 8） */
export interface TaxpayerIdentificationPageParams {
  pageNo?: number
  pageSize?: number
  query?: string
}

/** 公司税号新增/修改请求体（对齐旧 EnterpriseTaxNumber.vue:220,226；add 时 identificationId 为 null） */
export interface TaxpayerIdentificationPayload {
  identificationId: number | string | null
  companyName: string
  taxNumber: string
}

/* ------------------------------------------------------------------ */
/* 三、费用类别管理（/financialManagement/ExpenseCategories）           */
/* ------------------------------------------------------------------ */

/**
 * 费用类别行契约（GET /expenseCategories/fetchAll 返回的平铺全量数据）
 * 字段对照后端 domain/ExpenseCategory.java；JSON 键名为 leaf（getter isLeaf()），不是 isLeaf
 */
export interface ExpenseCategoryItem {
  id?: number | string
  code?: string
  parentCode?: string
  name?: string
  leaf?: boolean | number | string
  childrenSize?: number | string
  state?: number | string
  createMan?: number | string
  createDate?: string
  modifyMan?: number | string
  modifyDate?: string
  deleteMark?: number | string
}

/** 费用类别新增/修改请求体（对齐旧 ExpenseCategories.vue:311；add 时 parentCode 可缺省） */
export interface ExpenseCategoryPayload {
  id?: number | string
  code: string
  name: string
  parentCode?: string
}

/** 费用类别删除请求体（对齐旧 ExpenseCategories.vue:286-290，仅三项） */
export interface ExpenseCategoryDeletePayload {
  id: number | string
  code: string
  parentCode: string
}

/* ------------------------------------------------------------------ */
/* 四、报销费用付款（/financialManagement/ReimbursementPayment）        */
/* ------------------------------------------------------------------ */

/**
 * 报销付款行契约（POST /reimburse/getPayment 列表行）
 * 字段对照后端 dto/ReimbursementPayment.java:17-35；accountNumber 后端已解密、
 * accountOwner 为空时后端回填 applyManName（ReimburseController.java:97-100）
 */
export interface ReimbursementPaymentItem {
  wfInstId?: number | string
  procInstId?: number | string
  tacheCode?: string
  wfTitle?: string
  applyMan?: number | string
  applyManName?: string
  applyTime?: string
  finishTime?: string
  totalAmount?: number | string
  accountOwner?: string
  depositBank?: string
  accountNumber?: string
  submitTime?: string
  taskId?: number | string
  /** 0 未付款 / 1 已付款 */
  finishState?: number | string
  valid?: number | string
  /** 0 正常 / 1 收款信息有误 */
  invalid?: number | string
  /** 出纳（当前办理人）userId，仅本人可付款 */
  cashier?: number | string
  accountId?: number | string
}

/** 报销付款分页查询参数（对齐旧 ReimbursementPayment.vue:186-190 的 paramData；finishState '' 全部 / '0' 未付款 / '1' 已付款） */
export interface ReimbursementPaymentPageParams {
  pageNo?: number
  pageSize?: number
  query?: string
  finishState?: string | number
}

/** 付款操作请求体（对齐旧 ReimbursementPayment.vue:265-271；note 固定'已完成付款'，wfInstId 后端不读但旧版原样传） */
export interface FinishPaymentTaskPayload {
  note: string
  taskId: number | string
  wfInstId: number | string
}

/* ------------------------------------------------------------------ */
/* 五、银行账户信息管理（/financialManagement/BankAccounts）            */
/* ------------------------------------------------------------------ */

/**
 * 银行账户行契约（POST /bankAccount/pageAccounts 列表行）
 * 后端 SQL 仅返回 9 列（BankAccountsMapper.xml:33-65），实体其余字段为 null；
 * accountOwner 对公取 account_owner、对私取 sm_user.user_name；accountNumber 已解密
 */
export interface BankAccountItem {
  accountId?: number | string
  /** 0 私人账户 / 1 对公账户 */
  isCorporateAccount?: number | string
  accountByUserId?: number | string
  accountOwner?: string
  depositBank?: string
  accountNumber?: string
  /** 1 页面手动录入（可编辑/删除）/ 0 报销流程自动记录 */
  isRecordManually?: number | string
  /** 0 未验证 / 1 已验证（被报销流程引用） */
  valid?: number | string
  /** 0 正常 / 1 收款信息有误 */
  invalid?: number | string
}

/**
 * 银行账户分页查询参数（对齐旧 BankAccounts.vue:212-215,277-283）
 * 同时携带 pageNo 与 pageNum（pageNum=pageNo）兼容后端；
 * isCorporateAccount: null 全部 / '1' 对公 / '0' 对私
 */
export interface BankAccountPageParams {
  pageNo?: number
  pageNum?: number
  pageSize?: number
  isCorporateAccount?: number | string | null
  accountOwner?: string
  accountNumber?: string
}

/** 银行账户新增/修改请求体（对齐旧 BankAccounts.vue:371,379 的 bankAccount 全对象） */
export interface BankAccountPayload {
  accountId?: number | string | null
  isCorporateAccount?: number | string
  accountByUserId?: number | string
  accountOwner?: string
  accountNumber?: string
  depositBank?: string
}
