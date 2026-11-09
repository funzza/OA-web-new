/**
 * 电子签章管理模块类型与常量定义
 * 线级契约类型统一定义于 src/api/signature/index.ts，此处仅做 re-export 与查询参数/选项常量收敛
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

export type {
  EntitySettingItem,
  EntitySettingPageParams,
  EntitySettingPayload,
  EsignBaseSettingPayload,
  EsignEntitySettingPayload,
  EsignSettingInfo,
  OrgIdAndNameItem,
  RescindFlowResponse,
  SealRelevancePayload,
  SealSettingItem,
  SealSettingPageParams,
  SealSettingPayload,
  SignAttachItem,
  SignFlowDetail,
  SignFlowItem,
  SignFlowPageParams,
  SignFlowSigner,
  SignRecordItem,
  SignRecordPageParams
} from '@/api/signature'

/** 印章类别选项（对齐旧 SealSetting.vue:248-255 的 sealTypeList，值为数字编码） */
export const SEAL_TYPE_OPTIONS = [
  { value: 101, text: '企业-公章' },
  { value: 102, text: '企业-人事专用章' },
  { value: 103, text: '企业-合同专用章' },
  { value: 104, text: '企业-财务专用章' },
  { value: 105, text: '企业-其他章' },
  { value: 201, text: '法人章' }
]

/** 合同类关联 OA 流程 wfId 集合（旧 SignRecord.vue:217-226 与 SignFlowManage.vue:268-277 逐字一致） */
export const CONTRACT_WF_ID_LIST = [
  { wfId: 820116725460992, wfName: '工程分包合同(自营项目)' },
  { wfId: 820116725526528, wfName: '加工承揽合同(自营项目)' },
  { wfId: 820117768015872, wfName: '采购租赁合同(含运输)(自营项目)' },
  { wfId: 820117768015873, wfName: '项目其他合同(自营项目)' },
  { wfId: 820117768081408, wfName: '工程分包合同(合作项目)' },
  { wfId: 820117768142848, wfName: '加工承揽合同(合作项目)' },
  { wfId: 820117768208384, wfName: '采购租赁合同(含运输)(合作项目)' },
  { wfId: 820117768273920, wfName: '项目其他合同(合作项目)' }
]

/** 员工合同签申流程 wfId（旧 SignFlowManage.vue:278 与 SignFlowDetailModal.vue:168 逐字一致） */
export const STAFF_CONTRACT_SIGN_APPLY_WF_ID = 1276823719124992

/** 合同类关联 OA 流程跳转路径（旧 SignRecord.vue:299 与 SignFlowManage.vue:418） */
export const CONTRACT_WF_URL = '/flow/contractCachetApplyNew?wfInstId='

/** 员工合同签申流程跳转路径（旧 SignFlowManage.vue:419 与 SignFlowDetailModal.vue:192） */
export const STAFF_CONTRACT_SIGN_URL = '/flow/StaffContractSignApply?wfInstId='

/** 合同类别选项（对齐旧 SignRecord.vue:228-238，含旧版重复的"采购类合同"，原样保留） */
export const CONTRACT_CATEGORY_OPTIONS = [
  '分包类合同',
  '采购类合同',
  '运输类合同',
  '承揽加工合同',
  '租赁类合同',
  '采购类合同',
  '技术服务类合同',
  '其他类合同',
  '保险类合同'
]

/** 签章流程签署状态下拉选项（对齐旧 SignFlowManage.vue:235-241 的 sigFlowStatusType） */
export const SIGN_FLOW_STATUS_OPTIONS = [
  { value: 1, text: '签署中' },
  { value: 2, text: '已完成' },
  { value: 3, text: '撤销' },
  { value: 5, text: '过期' },
  { value: 7, text: '拒签' }
]

/** 签章流程默认勾选状态（旧 SignFlowManage.vue:164：1 签署中 2 已完成 3 撤销 5 过期 7 拒签） */
export const DEFAULT_SIGN_FLOW_STATUS = [1, 2, 3, 5, 7]

/**
 * 签章记录查询初始参数（对齐旧 SignRecord.vue:142-155 的 paramData）
 * 说明：旧 paramData 的 entTime 为永不被模板绑定的拼写死键（模板绑定 endTime），新实现不保留；
 * contractNum 无查询入口但后端强制读取，按契约零改动恒传空串
 */
export const DEFAULT_SIGN_RECORD_QUERY = {
  pageNo: 1,
  pageSize: 10,
  createName: '',
  createOrgId: null as number | string | null,
  wfId: null as number | string | null,
  wfInstName: '',
  projectName: '',
  contractCategory: '',
  contractNum: '',
  contractName: '',
  startTime: null as string | null,
  endTime: null as string | null
}

/** 印章设置查询初始参数（对齐旧 SealSetting.vue:152-160 的 paramData，state 仅嵌入态传值） */
export const DEFAULT_SEAL_SETTING_QUERY = {
  pageNo: 1,
  pageSize: 10,
  sealCode: '',
  sealName: '',
  sealType: '' as number | string,
  ownershipOfSeal: '',
  state: '' as number | string
}

/** 签章主体查询初始参数（对齐旧 EntitySetting.vue:92-95 的 paramData，无筛选项） */
export const DEFAULT_ENTITY_SETTING_QUERY = {
  pageNo: 1,
  pageSize: 10
}

/** 印章弹窗表单初始模型（对齐旧 SealSetting.vue:239-246 的 sealInfo） */
export const SEAL_FORM_DEFAULTS = {
  sealCode: '',
  sealName: '',
  sealType: '' as number | string,
  ownershipOfSeal: '',
  relevanceEntity: '' as number | string,
  remark: ''
}

/** 印章弹窗表单模型 */
export interface SealFormModel {
  sealCode: string
  sealName: string
  sealType: number | string
  ownershipOfSeal: string
  relevanceEntity: number | string
  remark: string
}

/** 签章主体弹窗表单初始模型（对齐旧 EntitySetting.vue:170-176 的 entityInfo） */
export const ENTITY_FORM_DEFAULTS = {
  orgId: '',
  orgName: '',
  transactorName: '',
  transactorPhone: '',
  remark: ''
}

/** 签章主体弹窗表单模型 */
export interface EntityFormModel {
  orgId: string
  orgName: string
  transactorName: string
  transactorPhone: string
  remark: string
}

/** 签章流程查询初始参数（对齐旧 SignFlowManage.vue:154-166 的 paramData；默认时间为当月 1 日至当天） */
export interface SignFlowQuery {
  pageNo: number
  pageSize: number
  signFlowStatus: number[]
  signFlowStartTimeFrom: string
  signFlowStartTimeTo: string
  signFlowFinishTimeFrom: string
  signFlowFinishTimeTo: string
  initiatorOrgId: string
}
