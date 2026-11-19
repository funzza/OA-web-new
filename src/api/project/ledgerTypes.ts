/**
 * 项目财务、结算与法务台账接口契约类型（任务卡 T-0033 / T-0068 拆分）
 * 覆盖路由：/project/deposit、/project/account、/project/invoicepay、
 * /project/equipmentRental、/project/materialPurchase、/project/legal
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/Deposit.vue、Account.vue、InvoicePay.vue、
 *   EquipmentRental.vue、MaterialPurchase.vue、LegalStanding.vue
 * 对照后端（只读）：
 * - ProjectFinanceController.java、ProjectInvoicePayController.java、
 *   ProjectEquirementRetalController.java、ProjcetGoodsPurController.java、
 *   ProjectLegalController.java、ProjectContractController.java
 * 契约零改动：路径、HTTP 方法、参数名、字段名与旧页面/后端逐字一致
 * （含 goosPur / modmodGoosPur / romoveInvoiceAttach / equirementRetal /
 *   removeAccountAccount / legallDownload 等历史拼写，原样保留）
 *
 * T-0068：公共基类收敛于本文件，各业务域契约拆分至同目录 ledgerSubTypes.ts
 * 并由本文件重导出（页面/组件仍统一自本文件导入，导入路径不变）。
 * 伪类型清零：原各类型的字符串索引签名全部移除，字段逐一对齐后端/旧前端。
 */

/** 台账主键（雪花 ID 19 位，超 JS 安全整数，统一按 number | string 承载） */
export type LedgerId = number | string

/* ------------------------------------------------------------------ */
/* 一、通用附件契约与公共基类                                           */
/* ------------------------------------------------------------------ */

/** 附件文件元数据（后端 FileInfo，资金/发票/设备三个附件接口直接返回该结构） */
export interface LedgerAttachFile {
  fileId: LedgerId
  fileName: string
  filePath?: string
}

/** 附件条目（物资采购/法务两个附件接口返回 List<Map>：{ attInfo, seqId }） */
export interface LedgerAttachEntry {
  attInfo?: LedgerAttachFile
  seqId?: LedgerId
}

/** 台账行公共字段（各页列表行共有） */
export interface LedgerItemBase {
  seqId?: LedgerId
  orderNum?: number
}

/** 台账分页查询参数公共字段（旧各页 paramData 公共部分；仅保证金页将起止日转毫秒时间戳，故放宽为 string | number） */
export interface LedgerPageQueryBase {
  pageNo?: number
  pageSize?: number
  projectName?: string
  projectId?: string
  startTime?: string | number
  endTime?: string | number
}

/** 台账保存体公共字段（seqId 有无区分新增/修改，fileIds 为附件 ID 集合） */
export interface LedgerPayloadBase {
  seqId?: LedgerId | ''
  fileIds?: LedgerId[]
}

/** 带登记人信息的保存体公共字段（发票/设备/物资/法务四页） */
export interface LedgerRegisterPayloadBase extends LedgerPayloadBase {
  register?: LedgerId | ''
  registerName?: string
  registerTime?: number | string
}

/* ------------------------------------------------------------------ */
/* 二、各业务域契约（拆分至 ledgerSubTypes.ts，此处重导出，导入路径不变）   */
/* ------------------------------------------------------------------ */

export type {
  AccountItem,
  AccountPayload,
  AccountQueryParams,
  BaseAccountSummary,
  ContractWindowItem,
  ContractWindowPageResult,
  ContractWindowParams,
  DepositItem,
  DepositPayload,
  DepositQueryParams,
  EquipmentDetailRow,
  EquipmentQueryParams,
  EquipmentRentalDetail,
  EquipmentRentalItem,
  EquipmentRentalPayload,
  GoodsPurDetail,
  GoodsPurDetailRow,
  GoodsPurItem,
  GoodsPurPayload,
  GoodsPurQueryParams,
  InvoiceDetailRow,
  InvoicePayDetail,
  InvoicePayItem,
  InvoicePayPageResult,
  InvoicePayPayload,
  InvoiceQueryParams,
  InvoiceStatementRow,
  InvoiceSummaryData,
  LegalDetail,
  LegalItem,
  LegalPayload,
  LegalQueryParams
} from './ledgerSubTypes'
