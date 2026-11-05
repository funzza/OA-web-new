/**
 * 流程引擎配置管理接口类型定义
 * 从 engineManage.ts 拆出以满足 D18 单文件 400 行门禁；
 * 页面侧统一从 '@/api/flow/engineManage' 引入（该文件再导出以下全部类型）。
 * 字段口径以后端实体与旧前端提交字段为准（详见各接口注释）。
 */

/** 环节配置项（/process/tache/page 返回行） */
export interface TacheItem {
  tacheId?: number | string
  seqId?: number | string
  tacheName?: string
  tacheCode?: string
  tacheDesc?: string
  tacheType?: number | string
  state?: number | string
  entId?: number | string
  [key: string]: unknown
}

/** 环节保存入参（新增/修改共用，对齐 TfmTache 实体与旧 TacheEdit 提交字段） */
export interface TacheSavePayload {
  seqId?: number | string
  tacheId?: number | string
  tacheName: string
  tacheCode?: string
  tacheDesc?: string
  tacheType?: number | string
  listenerList?: string
  listenerDesc?: string
  state?: number | string
  [key: string]: unknown
}

/** 环节分页查询参数 */
export interface TachePageParams {
  pageNo?: number
  pageSize?: number
  tacheName?: string
  state?: number | string | null
  entId?: number | string
  deleteMark?: number
  [key: string]: unknown
}

/** 流程模板项（/process/mod/page 返回行） */
export interface ProcModItem {
  modId?: number | string
  seqId?: number | string
  modName?: string
  modDesc?: string
  modType?: number | string
  modListener?: string
  sort?: number | string
  state?: number | string
  entId?: number | string
  [key: string]: unknown
}

/** 流程模板保存入参（新增/修改共用，对齐 FmProcessMod 实体与旧 ProcModEdit 提交字段） */
export interface ProcModSavePayload {
  seqId?: number | string
  modId?: number | string
  modName: string
  modDesc?: string
  modType?: number | string
  modListener?: string
  sort?: number | string
  state?: number | string
  [key: string]: unknown
}

/** 流程模板分页查询参数 */
export interface ProcModPageParams {
  pageNo?: number
  pageSize?: number
  /** 模板名称模糊查询（后端 ProcessModController:110 与 TfmProcessAppMapper:58 均读取 modName） */
  modName?: string
  state?: number | string | null
  entId?: number | string
  deleteMark?: number
  [key: string]: unknown
}

/** 流程应用项（/process/app/page 返回行） */
export interface ProcAppItem {
  seqId?: number | string
  appId?: number | string
  wfId?: number | string
  wfName?: string
  procModId?: number | string
  modId?: number | string
  modName?: string
  procModName?: string
  orgId?: number | string
  orgName?: string
  orgIsVirtual?: number | string
  flowGroupId?: number | string
  flowGroupName?: string
  appDesc?: string
  state?: number | string
  [key: string]: unknown
}

/** 流程应用保存入参（新增/修改共用，对齐旧 ProcAppEdit onOk 提交字段） */
export interface ProcAppSavePayload {
  seqId?: number | string
  appId?: number | string
  wfId?: number | string
  modId?: number | string
  modName?: string
  procModId?: number | string
  orgId?: number | string
  orgName?: string
  flowGroupId?: number | string
  flowGroupName?: string
  routingMode?: string
  appDesc?: string
  state?: number | string
  [key: string]: unknown
}

/** 流程应用分页查询参数（旧 ProcAppGrid paramData：modName/entId/pageNo/pageSize/wfId） */
export interface ProcAppPageParams {
  pageNo?: number
  pageSize?: number
  wfId?: number | string
  modName?: string
  state?: number | string | null
  entId?: number | string
  [key: string]: unknown
}

/** 环节调度规则项（/process/tacherule/page 返回行） */
export interface TacheRuleItem {
  ruleId?: number | string
  seqId?: number | string
  appId?: number | string
  wfId?: number | string
  modId?: number | string
  tacheId?: number | string
  tacheName?: string
  ruleType?: number | string
  ruleTypeName?: string
  orgId?: number | string
  orgName?: string
  stationId?: number | string
  stationName?: string
  staffId?: number | string
  staffName?: string
  provincePlace?: string
  state?: number | string
  [key: string]: unknown
}

/** 环节调度规则保存入参（新增/修改共用，对齐旧 ProcScheduEdit onOk 提交字段） */
export interface TacheRuleSavePayload {
  ruleId?: number | string
  seqId?: number | string
  appId?: number | string
  wfId?: number | string
  modId?: number | string
  tacheId?: number | string
  ruleType?: number | string
  orgId?: number | string
  orgName?: string
  stationId?: number | string
  staffId?: number | string
  staffName?: string
  provincePlace?: string
  state?: number | string
  [key: string]: unknown
}

/** 环节调度规则分页查询参数（旧 ProcScheduGrid paramData：entId/wfId/appId/ruleType/tacheId） */
export interface TacheRulePageParams {
  pageNo?: number
  pageSize?: number
  appId?: number | string
  wfId?: number | string
  ruleType?: number | string
  tacheId?: number | string
  entId?: number | string
  deleteMark?: number
  [key: string]: unknown
}

/** 规则组项（/flowGroup/page 返回行） */
export interface FlowGroupItem {
  groupId?: number | string
  groupName?: string
  groupDesc?: string
  wfId?: number | string
  wfName?: string
  targetOrgId?: number | string
  targetOrgName?: string
  staffCount?: number | string
  state?: number | string
  [key: string]: unknown
}

/** 规则组保存入参 */
export interface FlowGroupSavePayload {
  groupId?: number | string
  groupName?: string
  groupDesc?: string
  wfId?: number | string
  targetOrgId?: number | string
  targetOrgName?: string
  state?: number | string
  [key: string]: unknown
}

/** 规则组分页查询参数 */
export interface FlowGroupPageParams {
  pageNo?: number
  pageSize?: number
  groupName?: string
  wfId?: number | string | null
  state?: number | string | null
  [key: string]: unknown
}

/** 虚拟部门项（/flowGroup/virtualOrg/page 返回行） */
export interface VirtualOrgItem {
  orgId?: number | string
  orgName?: string
  fullName?: string
  orgCode?: string
  shortName?: string
  upOrgId?: number | string
  upOrgFullName?: string
  isVirtual?: number | string
  state?: number | string
  [key: string]: unknown
}

/** 虚拟部门保存入参 */
export interface VirtualOrgSavePayload {
  orgId?: number | string
  fullName?: string
  orgName?: string
  orgCode?: string
  shortName?: string
  upOrgId?: number | string
  orgType?: number | string
  isVirtual?: number | string
  remark?: string
  [key: string]: unknown
}

/** 规则组人员项（/flowGroup/staffList 返回行） */
export interface FlowGroupStaffItem {
  staffId?: number | string
  staffName?: string
  orgId?: number | string
  orgName?: string
  stationId?: number | string
  stationName?: string
  dutyName?: string
  [key: string]: unknown
}

/** 岗位分页项（/staff/station/page 返回行，旧 listAllStation） */
export interface StationItem {
  stationId?: number | string
  stationName?: string
  shortName?: string
  fullName?: string
  state?: number | string
  [key: string]: unknown
}

/** 流程图节点（/process/mod/infoDetail 返回 nodeDataArray JSON 字符串解析后） */
export interface ModFlowNode {
  key: string
  stepType: string
  text?: string
  tacheId?: string
  figure?: string
  fill?: string
  loc?: string
  remark?: string
  [key: string]: unknown
}

/** 流程图连线（linkDataArray JSON 字符串解析后） */
export interface ModFlowLink {
  lineId: string
  from: string
  to: string
  text?: string
  condition?: string
  [key: string]: unknown
}

/** 流程图详情数据（infoDetail / infoDetailByWfId 返回，两个数组字段为 JSON 字符串） */
export interface ProcModDetailData {
  modId?: number | string
  modName?: string
  nodeDataArray?: string
  linkDataArray?: string
  [key: string]: unknown
}

/** 模板流程图保存载荷（POST /process/mod/saveDetail 入参，对齐旧 WfDraw.vue:329-336） */
export interface ModSavePayload {
  class: string
  modelData: string
  modId: string
  nodeDataArray: string
  linkDataArray: string
  [key: string]: unknown
}

/** 流程简要信息项（GET /wf/list 返回行，规则组流程类型下拉） */
export interface WfInfoItem {
  wfId?: number | string
  wfName?: string
  wfCateId?: number | string
  baseUrl?: string
  mobUrl?: string
  state?: number | string
  deleteMark?: number | string
  [key: string]: unknown
}

/** 流程分类项（GET /wf/cate/list 返回行，左侧流程分类筛选） */
export interface WfCateItem {
  wfCateId?: number | string
  cateName?: string
  cateIcon?: string
  state?: number | string
  deleteMark?: number | string
  [key: string]: unknown
}
