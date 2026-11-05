/**
 * 流程引擎配置管理模块类型定义
 * 对照旧前端：
 * - src/views/flow/manage/tache/Index.vue（环节配置）
 * - src/views/flow/manage/mod/Index.vue（流程模板与流程图绘制页签）
 * - src/views/flow/manage/apply/*（流程应用与环节调度规则）
 * - src/views/flow/manage/ruleGroup/*（规则组与虚拟部门人员）
 * - src/views/flow/base/draw/WfDraw.vue 与 show/WfModShow.vue（设计器/查看器）
 */

import type {
  FlowGroupItem,
  FlowGroupStaffItem,
  ModFlowLink,
  ModFlowNode,
  ProcAppItem,
  ProcModItem,
  StationItem,
  TacheItem,
  TacheRuleItem,
  VirtualOrgItem
} from '@/api/flow/engineManage'

export type {
  FlowGroupItem,
  FlowGroupSavePayload,
  FlowGroupStaffItem,
  ModFlowLink,
  ModFlowNode,
  ProcAppItem,
  ProcAppSavePayload,
  ProcModDetailData,
  ProcModItem,
  ProcModSavePayload,
  StationItem,
  TacheItem,
  TacheRuleItem,
  TacheRuleSavePayload,
  TacheSavePayload,
  VirtualOrgItem,
  VirtualOrgSavePayload
} from '@/api/flow/engineManage'

/** 启用状态下拉选项（旧三处 Index.vue stateOptions 统一口径：空值请选择 + 1 启用 + 0 停用） */
export interface EngineStateOption {
  value: number | string | null
  label: string
}

/** 统一下拉空选项（LI-080：严禁绑定字符串 'null'，统一使用 null 空值） */
export const ENGINE_STATE_OPTIONS: readonly EngineStateOption[] = [
  { value: null, label: '请选择...' },
  { value: 1, label: '已启用' },
  { value: 0, label: '已停用' }
] as const

/** 环节调度规则处理方式（ruleType）选项，对齐旧 ProcScheduEdit.vue:13-22 */
export interface TacheRuleTypeOption {
  value: number
  label: string
  /** 该处理方式需要的附加配置：none 无 / station 岗位 / org 机构 / staff 具体处理人 */
  attach: 'none' | 'station' | 'org' | 'staff'
}

export const TACHE_RULE_TYPE_OPTIONS: readonly TacheRuleTypeOption[] = [
  { value: 5, label: '由申请人处理', attach: 'none' },
  { value: 4, label: '机构分管领导处理', attach: 'org' },
  { value: 3, label: '指定机构负责人处理', attach: 'org' },
  { value: 1, label: '指定岗位处理', attach: 'station' },
  { value: 2, label: '直接上级处理', attach: 'none' },
  { value: 6, label: '指定具体处理人', attach: 'staff' },
  { value: 7, label: '发起人机构负责人处理', attach: 'none' },
  { value: 8, label: '根据业务地区处理', attach: 'none' }
] as const

/** 默认处理方式（旧 formData.ruleType.value = 5 由申请人处理） */
export const DEFAULT_TACHE_RULE_TYPE = 5

/**
 * 路由方式展示标签口径（对齐旧 ruleGroup/constants.js:82-92 getRoutingModeLabel）：
 * 无机构 → 默认；虚拟机构或已绑规则组 → 规则组；其余 → 机构。
 * 注意：routingMode 是派生展示值而非存储枚举，严禁在表单中提供下拉编辑。
 */
export type RoutingModeLabel = '默认' | '规则组' | '机构'

/** 环节编辑弹窗表单模型（字段对齐旧 TacheEdit.vue formData 与 TfmTache 实体） */
export interface TacheFormModel {
  seqId?: number | string
  tacheId?: number | string
  tacheName: string
  tacheCode: string
  tacheDesc: string
  tacheType: number | string
  listenerList: string
  listenerDesc: string
  state: number | string
}

/** 流程模板编辑弹窗表单模型（字段对齐旧 ProcModEdit.vue formData 与 FmProcessMod 实体） */
export interface ProcModFormModel {
  seqId?: number | string
  modId?: number | string
  modName: string
  modDesc: string
  modType: number | string
  modListener: string
  sort: number | string
  state: number | string
}

/** 流程应用编辑弹窗表单模型（字段对齐旧 ProcAppEdit.vue formData 与保存体） */
export interface ProcAppFormModel {
  seqId?: number | string
  appId?: number | string
  wfId: number | string
  /** 模板 ID 与模板 ID 备选字段均可缺省（校验器按二者其一判定，对齐旧 onOk） */
  procModId?: number | string
  procModName: string
  modId?: number | string
  modName?: string
  orgId?: number | string
  orgName?: string
  flowGroupId?: number | string
  flowGroupName?: string
  routingMode?: string
  appDesc: string
  state: number | string
}

/** 环节调度规则编辑弹窗表单模型 */
export interface TacheRuleFormModel {
  ruleId?: number | string
  seqId?: number | string
  appId?: number | string
  wfId?: number | string
  tacheId: number | string
  ruleType: number
  orgId?: number | string
  orgName?: string
  stationId?: number | string
  staffId?: number | string
  staffName?: string
  provincePlace?: string
  state: number | string
}

/** 规则组编辑弹窗表单模型（字段对齐旧 ruleGroup/constants.js RULE_GROUP_FORM_FIELDS） */
export interface FlowGroupFormModel {
  groupId?: number | string
  groupName: string
  groupDesc: string
  wfId?: number | string
  targetOrgId?: number | string
  targetOrgName?: string
  state: number | string
}

/** 虚拟部门编辑弹窗表单模型（字段对齐旧 VIRTUAL_ORG_FORM_FIELDS） */
export interface VirtualOrgFormModel {
  orgId?: number | string
  fullName: string
  orgCode: string
  shortName?: string
  upOrgId?: number | string
  orgType: number | string
  isVirtual: number | string
  state: number | string
}

/** 流程分类/流程列表下拉项（/wf/list 与 /wf/cate/list 返回行） */
export interface WfInfoItem {
  wfId?: number | string
  wfName?: string
  wfCateId?: number | string
  state?: number | string
  [key: string]: unknown
}

/** 流程模板选择器候选行（/flow/apply 选择流程模板弹窗复用 ProcModItem） */
export type ProcModCandidate = ProcModItem

/** 规则组工作台选中态 */
export interface RuleGroupSelection {
  group: FlowGroupItem | null
}

/** 视图层表格行类型别名（便于各视图统一下类型标注） */
export type EngineTableRow = Record<string, unknown>

/** 环节/规则组人员表格行 */
export type StaffTableRow = FlowGroupStaffItem

/** 虚拟部门表格行 */
export type VirtualOrgTableRow = VirtualOrgItem

/** 规则组表格行 */
export type FlowGroupTableRow = FlowGroupItem

/** 流程应用表格行 */
export type ProcAppTableRow = ProcAppItem

/** 流程模板表格行 */
export type ProcModTableRow = ProcModItem

/** 环节表格行 */
export type TacheTableRow = TacheItem

/** 环节调度规则表格行 */
export type TacheRuleTableRow = TacheRuleItem

/** 岗位表格行 */
export type StationTableRow = StationItem

/** 流程图节点行（设计器内部模型与保存契约共用） */
export type DiagramNode = ModFlowNode

/** 流程图连线行（设计器内部模型与保存契约共用） */
export type DiagramLink = ModFlowLink
