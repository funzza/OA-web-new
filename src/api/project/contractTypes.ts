/**
 * 项目合同台账、开票收款与归档管理接口契约类型（任务卡 T-0034，T-0068 伪类型收敛）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/ContractIndex.vue / Contract.vue / ContractTest.vue
 * - src/views/project/TicketDetail.vue / InvoiceDetail.vue / ContractRegister.vue / ContractArchive.vue
 * 对照后端（只读核对，严禁修改）：
 * - ProjectConbookController.java（/project/conbook/*）
 * - ProjectContractController.java（/project/contract/*）
 * - ProjectDetailController.java（/project/detail 的 contract 系列接口）
 * - ContractController.java（/project/newContract/delete）
 * - PccRecordController.java（/busi/pccrecord/pageList、downExcel）
 * 说明：T-0068 起按后端 Domain/DTO 真实字段逐项收敛，全部移除字符串索引签名；
 * 金额/ID 字段保留 number | string 联合，以兼容后端 Jackson2Object 全局 null -> "" 序列化。
 */

import type { PageResult } from '@/types/api'

/* ------------------------------------------------------------------ */
/* 一、通用文件与在建项目（只读复用 src/api/project/build.ts 的既有类型）   */
/* ------------------------------------------------------------------ */

/**
 * 后端附件结构（sys/dto/FileInfo.java:12-14，仅 fileId/fileName/filePath 三字段）
 * fileType/url 为旧前端客户端补全或部分 info 接口回填的可选字段（见 src/api/file/index.ts）
 */
export interface ContractFileInfo {
  fileId: number | string
  fileName: string
  filePath?: string
  /** 旧前端上传成功后由客户端补的文件扩展名（非 SmFile.file_type 字典值） */
  fileType?: string
  /** 详情回填时后端附带的访问地址 */
  url?: string
}

/** 只读复用 build.ts 的在建项目契约类型（严禁修改 build.ts） */
export type {
  BuildProjectItem,
  BuildProjectPageResult,
  BuildProjectQueryParams,
  BuildRegistrantItem
} from './build'

/**
 * 合同台账项目索引查询参数（旧 ContractIndex.vue:214-228 paramData）
 * 采用类型别名而非 interface：需被赋给只读复用方 build.ts 的 BuildProjectQueryParams
 * （其带字符串索引签名），对象类型别名的隐式索引签名可合法承接（手法同
 * src/api/file/index.ts 的 UploadedFileItem）；属性读取仍按声明字段严格收敛。
 */
export type ProjectIndexQueryParams = {
  projectCates?: string
  projectName?: string
  manager?: string
  engineer?: string
  startTime?: string
  endTime?: string
  areaName?: string
  bidDate?: string
  contractor?: string
  pageNo?: number
  pageSize?: number
  projectState?: string
  isProvince?: string
}

/* ------------------------------------------------------------------ */
/* 二、合同项目台账 V1（/project/conbook/*）                             */
/* ------------------------------------------------------------------ */

/** 合同台账品种明细（后端 ConbookSpeciesDto：species/unitPrice/num 均为 String） */
export interface ConbookSpeciesItem {
  species?: string
  unitPrice?: string
  num?: string
}

/** 合同台账分页行（后端 ConbookVo：金额为 BigDecimal，附件为 List<FileInfo>） */
export interface ConbookItem {
  conbookId: number | string
  projectId?: number | string
  projectName?: string
  contractNo?: string
  contractName?: string
  contractPrice?: number | string
  contractDate?: string
  contractDuration?: string
  contractPlace?: string
  payment?: string
  contractor?: string
  invoiceAmount?: number | string
  payAmount?: number | string
  settlePrice?: number | string
  remark?: string
  species?: ConbookSpeciesItem[]
  attach?: ContractFileInfo[]
}

/** 合同台账详情（后端 ConbookVo + 编辑用 fileIds） */
export interface ConbookDetail extends ConbookItem {
  fileIds?: Array<number | string>
}

/**
 * V1 台账行装饰字段（前端本地生成，非后端字段；见 contractPayloadPure.decorateConbookRows）
 */
export interface ConbookRowExtras {
  orderNum?: number
  speciesText?: string
  unitPriceText?: string
  numText?: string
}

/** V1 台账表格行（后端行 + 装饰字段） */
export type ConbookRowItem = ConbookItem & ConbookRowExtras

/** 合同台账分页查询参数（后端 ConbookQueryDto） */
export interface ConbookQueryParams {
  pageNo?: number
  pageSize?: number
  conbookId?: number | string
  projectId?: number | string
  projectName?: string
  contractName?: string
  contractor?: string
  contractDateFrom?: string
  contractDateTo?: string
}

/** 合同台账新增/修改载荷（后端 ConbookDto：contractPrice 为 String，其余金额为 BigDecimal） */
export interface ConbookSavePayload {
  conbookId?: number | string
  projectId?: number | string
  projectName?: string
  contractNo?: string
  contractName?: string
  contractPrice?: string
  /**
   * 合同签订日期：后端 ConbookDto.java:58 为 java.util.Date 且无字段级 @JsonFormat，
   * 受 application.yml:41-42 全局 date-format=yyyy-MM-dd HH:mm:ss 约束，
   * 反序列化仅接收毫秒时间戳或该格式字符串；el-date-picker 产出的 "YYYY-MM-DD"
   * 会触发 Jackson InvalidFormatException 400，故保存前必须经 toTimestamp 转毫秒时间戳
   * （写法同 ConbookTakeSavePayload.payDate / ConbookInvoiceSavePayload.invoiceDate）
   */
  contractDate?: number | string
  contractDuration?: string
  contractPlace?: string
  payment?: string
  contractor?: string
  settlePrice?: number | string
  remark?: string
  species?: ConbookSpeciesItem[]
  fileIds?: Array<number | string>
}

/* ------------------------------------------------------------------ */
/* 三、付款/收款信息（/project/conbook/*Take）                           */
/* ------------------------------------------------------------------ */

/** 付款信息分页行（后端 ConbookTakeVo） */
export interface ConbookTakeItem {
  takeId: number | string
  conbookId?: number | string
  projectName?: string
  contractPrice?: number | string
  payDate?: string
  payAmount?: number | string
  payee?: string
  payAccount?: string
  payPeople?: string
  remark?: string
  attach?: ContractFileInfo[]
}

/** 付款信息表格行（后端行 + decorateTakeRows 生成的台账ID展示文本） */
export type ConbookTakeRowItem = ConbookTakeItem & { conbookIdText?: string | number }

/** 付款信息分页查询参数（后端 ConbookTakeQueryDto） */
export interface ConbookTakeQueryParams {
  pageNo?: number
  pageSize?: number
  conbookId?: number | string
  payDateFrom?: number | string
  payDateTo?: number | string
  payee?: string
  payAccount?: string
  payPeople?: string
}

/** 付款信息新增/修改载荷（后端 ConbookTakeDto：payDate 由前端转毫秒时间戳） */
export interface ConbookTakeSavePayload {
  takeId?: number | string
  conbookId?: number | string
  payDate?: number | string
  payAmount?: number | string
  payee?: string
  payAccount?: string
  payPeople?: string
  remark?: string
  fileIds?: Array<number | string>
}

/* ------------------------------------------------------------------ */
/* 四、开票信息（/project/conbook/*Invoice）                            */
/* ------------------------------------------------------------------ */

/** 开票信息分页行（后端 ConbookInvoiceVo） */
export interface ConbookInvoiceItem {
  invoiceId: number | string
  conbookId?: number | string
  projectName?: string
  contractPrice?: number | string
  invoiceDate?: string
  invoiceAmount?: number | string
  invoiceUnit?: string
  goodsDesc?: string
  invoiceCate?: string
  invoiceCateName?: string
  invoiceCode?: string
  remark?: string
}

/** 开票信息分页查询参数（后端 InvoiceQueryDto） */
export interface InvoiceQueryParams {
  pageNo?: number
  pageSize?: number
  conbookId?: number | string
  invoiceCate?: string
  goodsDesc?: string
  invoiceUnit?: string
  invoiceDateFrom?: number | string
  invoiceDateTo?: number | string
}

/** 开票信息新增/修改载荷（后端 ConbookInvoiceDto：invoiceDate 由前端转毫秒时间戳） */
export interface ConbookInvoiceSavePayload {
  invoiceId?: number | string
  conbookId?: number | string
  invoiceDate?: number | string
  invoiceAmount?: number | string
  invoiceUnit?: string
  goodsDesc?: string
  invoiceCate?: string
  invoiceCode?: string
  remark?: string
}

/* ------------------------------------------------------------------ */
/* 五、合同项目台账 V2（/project/contract/*）                            */
/* ------------------------------------------------------------------ */

/**
 * 合同大类汇总项（后端 SumContractData：bigCount/bigType 为 Integer，其余为 BigDecimal）
 * LI-117：后端字段拼写为 bigInvocie（历史拼写错误），旧前端读 bigInvoice 恒为 undefined；
 * 故此处双键并存，取值口径统一为 bigInvocie ?? bigInvoice（见 useProjectContractPure）。
 */
export interface ContractSummaryItem {
  bigCount?: number
  bigType?: number | string
  bigPrice?: number | string
  bigInvocie?: number | string
  /** 非后端字段：LI-117 双键兼容兜底（后端 SumContractData 无此属性） */
  bigInvoice?: number | string
  bigAccount?: number | string
}

/** 合同品种明细（后端 ContractSpeciesDto） */
export interface ContractSpeciesItem {
  speciesName?: string
  species?: string
  cSpecies?: string
  specification?: string
  unit?: string
  unitPrice?: number | string
  num?: number | string
  rental?: number | string
}

/** 其他合同品种明细（后端 ContractOtherSpeciesDto） */
export interface ContractOtherSpeciesItem {
  projectName?: string
  cProjectName?: string
  workContent?: string
  contractingCosts?: string
  species?: string
  unit?: string
  unitPrice?: number | string
  num?: number | string
  rental?: number | string
}

/** 合同台账分页行（后端 ContractVo；modifyTime 后端为 String，日期字段后端为 Date） */
export interface ContractItem {
  contractId: number | string
  projectId?: number | string
  projectName?: string
  contractBigCategory?: number | string
  contractCategory?: number | string
  contractCategoryName?: string
  contractName?: string
  contractNo?: string
  signatory?: string
  signatoryPrincipal?: string
  signatoryPhone?: string
  taxTax?: string
  contractPrice?: number | string
  contractAppoint?: string
  contractRemark?: string
  remark?: string
  numTentative?: number | string
  contractSingnDate?: string
  contractOperantDate?: string
  contractPeriod?: string
  receiveInvoice?: number | string
  receiveAccount?: number | string
  receiveCount?: number | string
  contractEnd?: number | string
  contractRelieve?: number | string
  confirmationLetter?: number | string
  listingCount?: number | string
  contractState?: number | string
  contractDate?: string
  /** 登记人：后端 ContractVo.java:31 真实属性名为 registerName */
  registerName?: string
  modifyByName?: string
  modifyTime?: string
  attach?: ContractFileInfo[]
  species?: ContractSpeciesItem[]
  otherSpecies?: ContractOtherSpeciesItem[]
}

/** V2 台账行装饰字段（前端本地生成，非后端字段；见 contractPayloadPure.decorateContractRows） */
export interface ContractRowExtras {
  orderNum?: number
  contractBigCategoryName?: string
  contractEndName?: string
  contractRelieveName?: string
  confirmationLetterName?: string
  listingCountName?: string
  contractStateName?: string
  numTentativeName?: string
}

/** V2 台账表格行（后端行 + 装饰字段） */
export type ContractRowItem = ContractItem & ContractRowExtras

/** 合同台账分页响应（后端 Result.data = { pageInfo, sunContractData }；sunContractData 为后端原拼写） */
export interface ContractPageResult {
  pageInfo: PageResult<ContractItem>
  sunContractData?: ContractSummaryItem[]
}

/** 合同台账分页查询参数（后端 ContractQueryDto） */
export interface ContractQueryParams {
  pageNo?: number
  pageSize?: number
  contractId?: number | string
  contractNo?: string
  projectId?: number | string
  projectName?: string
  contractState?: number | string
  contractBigCategory?: number | string
  contractCategory?: number | string
  contractName?: string
  signatory?: string
}

/** 合同台账新增/修改载荷（后端 ContractVo；签约/生效日期由前端转毫秒时间戳） */
export interface ContractSavePayload {
  contractId?: number | string
  projectId?: number | string
  contractBigCategory?: number | string
  contractCategory?: number | string
  contractName?: string
  contractNo?: string
  signatory?: string
  signatoryPrincipal?: string
  signatoryPhone?: string
  taxTax?: string
  contractPrice?: number | string
  contractAppoint?: string
  contractRemark?: string
  remark?: string
  numTentative?: number | string
  contractSingnDate?: number | string
  contractOperantDate?: number | string
  contractPeriod?: string
  receiveInvoice?: number | string
  receiveAccount?: number | string
  receiveCount?: number | string
  contractEnd?: number | string
  contractRelieve?: number | string
  confirmationLetter?: number | string
  listingCount?: number | string
  contractState?: number | string
  contractDate?: string
  registerName?: string
  fileIds?: Array<number | string>
  species?: ContractSpeciesItem[]
  otherSpecies?: ContractOtherSpeciesItem[]
}

/** 合同台账导出参数（后端 ProjectContractController.outputContract 仅识别以下 filter） */
export interface ContractExportParams {
  projectName?: string
  contractNo?: string
  contractName?: string
  contractBigCategory?: string
  contractCategory?: string
  signatory?: string
  contractState?: string
}

/* ------------------------------------------------------------------ */
/* 六、合同登记（/project/detail 的 contract 系列接口）                    */
/* ------------------------------------------------------------------ */

/** 合同登记返回结构（后端 ContractAttachDto；flag 0=旧合同 1=新合同） */
export interface RegisterContractItem {
  type?: number | string
  contractName?: string
  projectId?: number | string
  contractId?: number | string
  flag?: number | string
  fileInfos?: ContractFileInfo[]
}

/** 新增合同登记载荷（后端 ContractAttachDto，旧 ContractRegister.vue:656-663） */
export interface RegisterContractSavePayload {
  projectId: number | string
  type: number | string
  contractName: string
  fileInfos: ContractFileInfo[]
}

/** 合同附件关联载荷（后端 StmProjectContractAttach） */
export interface RegisterContractAttachPayload {
  contractId: number | string
  attachId: number | string
}

/* ------------------------------------------------------------------ */
/* 七、合同归档（/busi/pccrecord/*）                                     */
/* ------------------------------------------------------------------ */

/**
 * 合同归档分页行（后端 ContractArchiveDto）
 * index 为旧前端按 startRow 自增生成的前端序号（旧 ContractArchive.vue:142-146）；
 * wfInstId/contractPrice 后端为 String，兼容 number 形态的 mock 数据。
 */
export interface ContractArchiveItem {
  index?: number
  wfInstId?: number | string
  wfTitle?: string
  contractNum?: string
  signatory?: string
  contractName?: string
  contractPrice?: number | string
  contractSignDate?: string
  createTime?: string
  createMan?: string
  /** 是否备案（后端 ContractArchiveDto.java:24，当前归档列表列未展示，按契约补齐） */
  isArchive?: string
  /** 流程状态（后端 ContractArchiveDto.java:25，当前归档列表列未展示，按契约补齐） */
  wfState?: string
  remark?: string
}

/** 合同归档查询参数（后端 pageList 仅识别 pageNo/pageSize/state） */
export interface ContractArchiveQueryParams {
  pageNo?: number
  pageSize?: number
  state: number | string
}
