/**
 * 合同管理流程模块领域类型与常量定义（任务卡 T-0099）
 * 覆盖：
 * - /flow/contractcachetapplynew（8 类自营/合作合同用章申报审批备案新版）
 * - /flow/AlterationOfContract（合同变更）
 *
 * 所有枚举与字典编码均对照旧前端 ContractCachetApplyNew.vue、AlterationOfContract.vue、
 * SignFlowDetailModal.vue 与后端 StmPccRecordMapper.xml / ProjectContractChange.java 逐字核对。
 */

export type {
  ContractAttachFileItem,
  ContractCachetNewDetail,
  ContractCachetNewSavePayload,
  ContractChangeDetail,
  ContractChangeEntity,
  ContractChangeOptionItem,
  ContractChangeSavePayload,
  ContractFileSealItem,
  ContractPccRecordEntity,
  ContractSealInfo,
  ContractSignAttachItem,
  ContractWfBaseMsg,
  ProjectBillMaterialQuery,
  ProjectBillMaterialRow,
  ProjectContractStats,
  SealSettingItem,
  SealSettingPageParams,
  SignAttachItem,
  SignFlowDetail,
  SignFlowSigner,
  WfBaseMsgPayload
} from '@/api/flow/contract-manage'

/** 合同管理流程 4 类合同类型编码（旧路由 query.type） */
export type ContractWorkflowTypeCode = '1' | '2' | '3' | '4'

/** 自营/合作项目标识（旧路由 query.isCooperation：1 自营 / 2 合作） */
export type ContractCooperationMode = '1' | '2'

/** 8 类自营/合作合同流程元数据定义 */
export interface ContractWorkflowMeta {
  /** 64 位雪花流程定义 ID（以字符串保存，比较时统一按 String 归一） */
  wfId: string
  contractTypeCode: ContractWorkflowTypeCode
  isCooperation: ContractCooperationMode
  /** 合同类型标题前缀（如 工程分包合同） */
  typeLabel: string
  /** 经营模式括号后缀（(自营项目) 或 (合作项目)） */
  modeLabel: string
  /** 完整流程名（如 工程分包合同(自营项目)） */
  wfName: string
}

/** 合同大类对应的数据字典编码（对照 StmPccRecordMapper.xml:55-63 & ContractCachetApplyNew.vue:1036-1051） */
export type ContractCategoryDictCode =
  'humanContract' | 'materialContract' | 'mechanicalContract' | 'otherContract'

/** 通用下拉选项结构 */
export interface ContractSelectOption {
  value: string
  label: string
}

/** 数据字典下拉项（对齐 GET /sm/dict/listDictVal 返回结构） */
export interface ContractDictOption {
  keyValue: string | number
  valueName: string
}

/** 8 类在用自营/合作合同流程清单（对照旧 SignFlowDetailModal.vue:158-167 & signature/types.ts:40-49） */
export const CONTRACT_MANAGE_WORKFLOW_LIST: ReadonlyArray<ContractWorkflowMeta> = [
  {
    wfId: '820116725460992',
    contractTypeCode: '1',
    isCooperation: '1',
    typeLabel: '工程分包合同',
    modeLabel: '(自营项目)',
    wfName: '工程分包合同(自营项目)'
  },
  {
    wfId: '820116725526528',
    contractTypeCode: '2',
    isCooperation: '1',
    typeLabel: '加工承揽合同',
    modeLabel: '(自营项目)',
    wfName: '加工承揽合同(自营项目)'
  },
  {
    wfId: '820117768015872',
    contractTypeCode: '3',
    isCooperation: '1',
    typeLabel: '采购租赁合同(含运输)',
    modeLabel: '(自营项目)',
    wfName: '采购租赁合同(含运输)(自营项目)'
  },
  {
    wfId: '820117768015873',
    contractTypeCode: '4',
    isCooperation: '1',
    typeLabel: '项目其他合同',
    modeLabel: '(自营项目)',
    wfName: '项目其他合同(自营项目)'
  },
  {
    wfId: '820117768081408',
    contractTypeCode: '1',
    isCooperation: '2',
    typeLabel: '工程分包合同',
    modeLabel: '(合作项目)',
    wfName: '工程分包合同(合作项目)'
  },
  {
    wfId: '820117768142848',
    contractTypeCode: '2',
    isCooperation: '2',
    typeLabel: '加工承揽合同',
    modeLabel: '(合作项目)',
    wfName: '加工承揽合同(合作项目)'
  },
  {
    wfId: '820117768208384',
    contractTypeCode: '3',
    isCooperation: '2',
    typeLabel: '采购租赁合同(含运输)',
    modeLabel: '(合作项目)',
    wfName: '采购租赁合同(含运输)(合作项目)'
  },
  {
    wfId: '820117768273920',
    contractTypeCode: '4',
    isCooperation: '2',
    typeLabel: '项目其他合同',
    modeLabel: '(合作项目)',
    wfName: '项目其他合同(合作项目)'
  }
]

/** 成本及费用归集选项（旧 ContractCachetApplyNew.vue:153-158） */
export const CONTRACT_BIG_CATEGORY_OPTIONS: ReadonlyArray<ContractSelectOption> = [
  { value: '1', label: '工费' },
  { value: '2', label: '材料费' },
  { value: '3', label: '机械费' },
  { value: '4', label: '其他费' }
]

/** 合同执行状态选项（旧 ContractCachetApplyNew.vue:321-326） */
export const CONTRACT_STATE_OPTIONS: ReadonlyArray<ContractSelectOption> = [
  { value: '1', label: '履行中' },
  { value: '2', label: '已解除' },
  { value: '3', label: '已终止' },
  { value: '4', label: '履行完毕' }
]

/** 是/否选项（isProject / isContractModel / numTentative） */
export const CONTRACT_YES_NO_OPTIONS: ReadonlyArray<ContractSelectOption> = [
  { value: '1', label: '是' },
  { value: '0', label: '否' }
]

/** 合同变更类别选项（旧 AlterationOfContract.vue:62-67 & ProjectContractChange.java:32） */
export const CONTRACT_CHANGE_CATEGORY_OPTIONS: ReadonlyArray<ContractSelectOption> = [
  { value: '1', label: '变更' },
  { value: '2', label: '解除' },
  { value: '3', label: '中止' }
]

/** 印章类别选项（旧 SealSetting.vue:248-255） */
export const CONTRACT_SEAL_TYPE_OPTIONS: ReadonlyArray<{ value: number; text: string }> = [
  { value: 101, text: '企业-公章' },
  { value: 102, text: '企业-人事专用章' },
  { value: 103, text: '企业-合同专用章' },
  { value: 104, text: '企业-财务专用章' },
  { value: 105, text: '企业-其他章' },
  { value: 201, text: '法人章' }
]

/** 合同统计卡片格式化后的展示结构 */
export interface ContractStatsSummaryView {
  validContractsCount: number
  validContractsTotalAmount: string
  validContractsTotalAmountPercentage: string
  validContractTotalAmountMaterial: string
  validContractTotalAmountLabor: string
  validContractTotalAmountMachine: string
  validContractTotalAmountOther: string
  pendingApprovalContractsCount: number
  pendingApprovalContractsTotalAmount: string
  pendingApprovalContractsTotalAmountPercentage: string
  pendingApprovalContractTotalAmountMaterial: string
  pendingApprovalContractTotalAmountLabor: string
  pendingApprovalContractTotalAmountMachine: string
  pendingApprovalContractTotalAmountOther: string
}
