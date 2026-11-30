/**
 * 合同管理流程接口契约类型（任务卡 T-0099）
 * 覆盖两张在用合同审批流程及配套读接口：
 * - 合同用章申报审批备案新版：/busi/pccrecord/{info,save,submit}
 * - 合同变更辅助读接口：/busi/pccrecord/{getAllContract,getContractFile,getSignedFile}
 * - 合同变更流程：/busi/projectContractChange/{info,save,submit}
 * - 项目合同金额统计：/project/contract/getContractStats
 * - 单据/附件签章流程详情：/esignFlow/{signFlowDetailByWfInstId,signFlowDetailByFileId}
 *
 * 后端三方穿透依据（只读）：
 * - modules/busi/domain/StmPccRecord.java:10-217、StmPccAttach.java:8-46
 * - modules/busi/dto/StmPccRecordExtend.java:15-64、WfPccRecord.java:16-71、PccAttachExtendFileInfo.java:14-21
 * - modules/busi/domain/ProjectContractChange.java:8-110、ProjectContractChangeAttach.java:6-31
 * - modules/busi/dto/ProjectContractChangeExtend.java:13-19、WfProjectContractChange.java:17-25、ProjectContractExtendFileInfo.java:14-22
 * - modules/esign/dto/FileSeal.java:12-15、SignFlowDetailVo.java:13-69、domain/DefSealInfo.java:9-64
 * - modules/project/dto/ProjectContractStats.java:12-41
 *
 * 注意：后端全局 Jackson2Object 将 JSON 中的 null 序列化为空字符串 ""，数值/雪花 ID/枚举字段
 * 统一采用 number | string 宽类型承载，消费侧严禁裸用 Number(val) 或 ??，必须做 val !== '' && val != null 守卫。
 */

import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

export type { WfBaseMsgPayload } from '@/api/flow/form-factory'
export type {
  SealSettingItem,
  SealSettingPageParams,
  SignAttachItem,
  SignFlowDetail,
  SignFlowSigner
} from '@/api/signature'
export type { ProjectBillMaterialQuery, ProjectBillMaterialRow } from '@/api/project/coreTypes'

/** 详情响应中的流程基础信息（兼容后端 WfBaseMsg 扩展回显字段） */
export interface ContractWfBaseMsg extends WfBaseMsgPayload {
  applyManName?: string
  orgName?: string
}

/** 合同附件基础文件项（后端 sys/dto/FileInfo.java:12-14） */
export interface ContractAttachFileItem {
  fileId: number | string
  fileName: string
  filePath?: string
}

/** 合同附件绑定的电子印章项（后端 esign/domain/DefSealInfo.java:15-63） */
export interface ContractSealInfo {
  seqId: number | string
  sealCode?: string
  sealName?: string
  sealType?: number | string
  ownershipOfSeal?: string
  relevanceEntity?: number | string | null
  relevanceEntityName?: string
  remark?: string
  createMan?: number | string
  createManName?: string
  createTime?: string
  modifyMan?: number | string
  modifyTime?: string
  state?: number | string
  deleteMark?: number | string
}

/**
 * 合同流程电子签章附件项
 * 对照后端：
 * - PccAttachExtendFileInfo.java:14-21（继承 StmPccAttach）
 * - ProjectContractExtendFileInfo.java:14-22（继承 ProjectContractChangeAttach）
 * 对照旧前端：
 * - ContractCachetApplyNew.vue:371-403,1305-1308
 * - AlterationOfContract.vue:208-240,777-780
 */
export interface ContractSignAttachItem extends ContractAttachFileItem {
  seqId?: number | string
  wfInstId?: number | string
  attachId?: number | string
  /** 后端持久化签章状态（0 未签 / 1 已签） */
  signed?: number | string | null
  esignFileId?: string
  customBizNum?: number | string | null
  /** 是否需盖对方法人章（后端 StmPccAttach / ProjectContractChangeAttach.corporateSeal） */
  corporateSeal?: boolean
  /** 详情回填的用印列表（DefSealInfo[]） */
  sealList?: ContractSealInfo[]
  /** 前端按文件启停电子签章标志：true 无需盖章 / false 需要盖章 */
  disableSignStatus?: boolean
  /** 签章完成/定位标记（旧模板 positioned == 1 / 0，兼容后端 signed） */
  positioned?: number | string | null
  /** 签章辅助定位外部地址（如有，须经 http/https 白名单校验后经 openExternalUrl 打开） */
  sealPositionUrl?: string
}

/**
 * 合同电子签章提交项（后端 esign/dto/FileSeal.java:12-15）
 * 说明：StmPccRecordServiceImpl.java:155,211 与 ProjectContractChangeServiceImpl.java:160
 * 对 fileSealList 直接调 isEmpty() 无判空，前端保存/提交必须恒传数组（空则传 []）防止 NPE。
 */
export interface ContractFileSealItem {
  fileId: number | string
  /** 对齐旧前端 initformInfo:1356 / 845 原样附带字段，后端 FileSeal 忽略未知键 */
  corporateSeal?: boolean
  sealIdList: Array<number | string>
}

/* ------------------------------------------------------------------ */
/* 一、合同用章申报审批备案新版（/busi/pccrecord/*）                     */
/* ------------------------------------------------------------------ */

/**
 * 合同用章申报审批备案业务实体
 * 对照后端 StmPccRecord.java:10-217 + StmPccRecordExtend.java:15-64 + StmPccRecordMapper.xml:36-75
 */
export interface ContractPccRecordEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  entId?: number | string
  entName?: string
  projectId?: number | string | null
  projectName?: string
  /** 是否与项目关联：1 是 / 0 否 */
  isProject?: number | string
  isProjectName?: string
  /** 非合同范本理由 */
  reason?: string
  /** 工程造价（万元） */
  projectPrice?: number | string | null
  /** 合同暂估含税总价（元） */
  contractPrice?: number | string | null
  /** 是否为合同范本：1 是 / 0 否 */
  isContractModel?: number | string
  isContractModelName?: string
  /** 申报合同编号 */
  contractNum?: string
  /** 项目主要概况 */
  projectDesc?: string
  /** 签约方（全称） */
  signatory?: string
  /** 合同价款结算支付开票约定 */
  contractAppoint?: string
  /** 合同类别流程分支字段 */
  contractType?: string
  /** 数量是否以实际发生为准：1 是 / 0 否 */
  numTentative?: string | number
  numTentativeName?: string
  /** 项目经理部合同用章申报理由 */
  recReason?: string
  /** 项目承包人 */
  contractor?: string
  /** 备案人（发起人 userId） */
  recMan?: number | string
  /** 兼容旧模板 form.applyMan */
  applyMan?: number | string
  applyManName?: string
  /** 合同类别字典值（随 contractBigCategory 切换字典） */
  contractCategory?: number | string | null
  contractCategoryName?: string
  /** 成本及费用归集：1 工费 / 2 材料费 / 3 机械费 / 4 其他费 */
  contractBigCategory?: number | string | null
  contractBigCategoryName?: string
  /** 税率及发票性质 */
  taxTax?: string
  /** 合同报审/备案日期（保存提交前按旧前端逻辑剔除，由后端 doSave 写入） */
  recDate?: number | string | null
  /** 合同名称 */
  contractName?: string
  /** 项目所属地 */
  projectPlace?: string
  /** 签约方负责人 */
  signatoryPrincipal?: string
  /** 合同签约日期（后端历史拼写 contractSingnDate，严禁擅改） */
  contractSingnDate?: number | string | null
  /** 合同生效日期 */
  contractOperantDate?: number | string | null
  /** 合同期限 */
  contractPeriod?: string
  /** 合同执行状态：1 履行中 / 2 已解除 / 3 已终止 / 4 履行完毕 */
  contractState?: number | string | null
  contractStateName?: string
  /** 签约方负责人电话 */
  signatoryPhone?: string
  createTime?: string | number | null
  /** 完成状态：1 完成 / 0 未完成 / 2 取消 */
  finishState?: number | string | null
  finishTime?: string | number | null
  changeType?: number | string | null
  changePrice?: number | string | null
  changeLock?: boolean | number | string | null
  changeWfInstId?: number | string | null
  canSignSeal?: boolean
}

/** 合同用章申报审批备案新版详情响应（GET /busi/pccrecord/info，对应 WfPccRecord.java） */
export interface ContractCachetNewDetail {
  wfBaseMsg?: ContractWfBaseMsg
  pccRecord?: ContractPccRecordEntity
  fileInfos?: ContractSignAttachItem[]
  fileSealList?: ContractFileSealItem[]
  onlineSealAttachInfos?: ContractAttachFileItem[]
}

/** 合同用章申报审批备案新版保存/提交载荷（POST /busi/pccrecord/{save,submit}） */
export interface ContractCachetNewSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  pccRecord: ContractPccRecordEntity
  fileInfos: ContractSignAttachItem[]
  fileSealList: ContractFileSealItem[]
}

/* ------------------------------------------------------------------ */
/* 二、合同变更可选原合同项（POST /busi/pccrecord/getAllContract）       */
/* ------------------------------------------------------------------ */

/**
 * 合同变更可选原合同行
 * 对照后端 PccRecordController.java:155-199（局部内部类 contractResult）
 */
export interface ContractChangeOptionItem {
  /** 原合同流程实例 ID（来自 stm_pcc_record.wf_inst_id） */
  contractId: number | string
  /** 后端拼接展示串：{签约方}_{合同名}_{编号}____合同额：{金额}元 / (无合同额) */
  contractName: string
  /** 原合同金额（元） */
  contractPrice?: number | string | null
}

/* ------------------------------------------------------------------ */
/* 三、合同变更流程（/busi/projectContractChange/*）                     */
/* ------------------------------------------------------------------ */

/**
 * 合同变更业务实体
 * 对照后端 ProjectContractChange.java:8-110 + ProjectContractChangeExtend.java:13-19
 * + ProjectContractChangeMapper.xml:24-40
 */
export interface ContractChangeEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  entId?: number | string
  projectId?: number | string | null
  projectName?: string
  contractId?: number | string | null
  contractName?: string
  /** 变更类别：1 变更 / 2 解除 / 3 中止 */
  changeCategory?: number | string | null
  changeCategoryName?: string
  /** 原合同金额（元） */
  originalContractAmount?: number | string | null
  /** 变更后合同金额（元，changeCategory = 1 时生效） */
  revisedContractAmount?: number | string | null
  /** 已付金额（元，changeCategory = 3 时生效） */
  paidAmount?: number | string | null
  /** 已收发票金额（元，changeCategory = 3 时生效） */
  receivedInvoiceAmount?: number | string | null
  /** 结算金额（元，changeCategory = 3 时生效） */
  settlementAmount?: number | string | null
  /** 补充说明 */
  remark?: string
  applyMan?: number | string | null
  applyManName?: string
  applyOrg?: number | string | null
  applyDate?: string | number | null
  createTime?: string | number | null
  finishState?: number | string | null
  finishTime?: string | number | null
  signatory?: string
  signatoryPrincipal?: string
  signatoryPhone?: string
}

/** 合同变更流程详情响应（GET /busi/projectContractChange/info，对应 WfProjectContractChange.java） */
export interface ContractChangeDetail {
  wfBaseMsg?: ContractWfBaseMsg
  contractChangeExtend?: ContractChangeEntity
  attaches?: ContractSignAttachItem[]
  fileSealList?: ContractFileSealItem[]
}

/** 合同变更流程保存/提交载荷（POST /busi/projectContractChange/{save,submit}） */
export interface ContractChangeSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  contractChangeExtend: ContractChangeEntity
  attaches: ContractSignAttachItem[]
  fileSealList: ContractFileSealItem[]
}

/* ------------------------------------------------------------------ */
/* 四、项目合同统计（POST /project/contract/getContractStats）           */
/* ------------------------------------------------------------------ */

/**
 * 项目已审/待审合同统计汇总
 * 对照后端 ProjectContractStats.java:12-140（金额由后端 setter 统一折算为万元，保留 6 位小数）
 */
export interface ProjectContractStats {
  pendingApprovalContractsCount?: number | string
  pendingApprovalContractsTotalAmount?: number | string
  validContractsCount?: number | string
  validContractsTotalAmount?: number | string
  validContractTotalAmountMaterial?: number | string
  validContractTotalAmountLabor?: number | string
  validContractTotalAmountMachine?: number | string
  validContractTotalAmountOther?: number | string
  pendingApprovalContractTotalAmountMaterial?: number | string
  pendingApprovalContractTotalAmountLabor?: number | string
  pendingApprovalContractTotalAmountMachine?: number | string
  pendingApprovalContractTotalAmountOther?: number | string
}
