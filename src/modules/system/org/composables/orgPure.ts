/**
 * 机构部门模块纯函数（T-0014）
 * 全部为无副作用纯函数，供机构树面板、详情表格、下属列表与编辑弹窗复用，便于单测
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/system/org/Index.vue:76-95（下属类型推导与企业匹配判定）
 * - src/views/system/org/OrgTree.vue:277-284,330-366（upOrgId 归算与节点 tpl 渲染）
 * - src/views/system/org/OrgEdit.vue:119-159,319-325（表单校验与提交归一）
 * - src/views/system/org/OrgInfo.vue:19-23 / OrgGrid.vue:25-29（机构类型中文名）
 */

import type { OrgPageItem, OrgTreeNode, SaveOrgPayload } from '@/api/sys/org'
import {
  ORG_SORT_DEFAULT,
  ORG_TYPE_OPTIONS,
  type OrgFormModel,
  type SelectedOrgNode
} from '../types'

// 表单模型与选中机构类型自 types 再导出，供弹窗/视图/单测按机构模块统一引用
export type { OrgFormModel, SelectedOrgNode } from '../types'

/** 表单校验结果 */
export interface OrgFormCheckResult {
  isOk: boolean
  error: string
}

/** 机构树节点标签渲染结果 */
export interface OrgTreeNodeLabel {
  /** 类型前缀，如【企业】 */
  prefix: string
  /** 节点名称：shortName || fullName || orgName */
  name: string
  /** 是否已停用（state 为 0 / '0'） */
  stopped: boolean
}

/** 上级机构归算入参 */
export interface ResolveUpOrgIdParams {
  /** top 顶级添加 / sub 下属添加 / edit 编辑 */
  addType?: 'top' | 'sub' | 'edit' | string
  /** 当前选中的机构节点（可空） */
  selectedOrg?: SelectedOrgNode | null
  /** 表单或行上的 upOrgId，-1 表示未指定上级 */
  upOrgId?: number | string | null
}

/** 读取字符串字段，非字符串按空串处理 */
function readString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/**
 * 非空判据（兼作类型窄化）：排除 undefined / null / 空串
 * 后端 Jackson2Object 全局把 null 序列化为 ""，空串不得裸转 0（组织树中 0 代表虚拟根）
 */
function isProvided(value: unknown): value is string | number | boolean {
  if (value === undefined || value === null || value === '') return false
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

/**
 * 标识/枚举字段窄化：数字原样、非空字符串原样，
 * 其余形态（含 ""/null/undefined）回落 undefined
 * 后端 Jackson2Object 全局把 null 序列化为 ""，空串不得进入 SaveOrgPayload
 * （空串 entId/orgType 落到后端会被当 0 或非法值，且 Number("") === 0 陷阱同源）
 */
export function pickId(value: unknown): number | string | undefined {
  if (value === '' || value === null || value === undefined) return undefined
  if (typeof value === 'number' || typeof value === 'string') return value
  return undefined
}

/**
 * 枚举/数值字段归一：非空值转有限 number，空值或非有限值回落 fallback
 * 后端 Jackson2Object 全局把 null 序列化为 ""，严禁裸 Number('') 变 0——
 * 公司类别 type 的 0（公司总部）是合法值，故不得用真假值判断把 0 当空
 */
function toEnumNumber(value: unknown, fallback: number | ''): number | '' {
  if (value === '' || value === null || value === undefined) return fallback
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

/**
 * 状态列判据归一（铁律四：后端 Jackson null -> ""）
 * 空形态（""/null/undefined）与非有限值 → null；有限数字 → number
 * 供详情表格/下属列表模板与单测复用，避免裸 Number("") === 0 把空值误判为「无效」
 */
export function toStateFlag(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

/** 排序校验：空值 → 无效的数字；非有限数字或负数 → 大于等于0的数字（旧 OrgEdit.vue:154-158 规则） */
function checkSort(sort: unknown): string {
  if (sort === '' || sort === null || sort === undefined) {
    return '无效的数字'
  }
  const num = Number(sort)
  if (!Number.isFinite(num) || num < 0) {
    return '大于等于0的数字'
  }
  return ''
}

/**
 * 下属机构类型推导（旧 Index.vue:76-84）
 * 企业 1 → [2, 3]；分部 2 → [3]；其他（含空值）→ []
 */
export function getSubOrgTypes(orgType?: number | string | null): number[] {
  const type = Number(orgType)
  if (type === 1) return [2, 3]
  if (type === 2) return [3]
  return []
}

/**
 * 企业匹配判定（LI-071）
 * 任一为空 → false，否则按字符串相等比较；
 * 修复旧 Index.vue:86-95 未判空 userInfo 直接读取 .entId 的崩溃隐患
 */
export function isSameEnterprise(
  selectedEntId?: number | string | null,
  userEntId?: number | string | null
): boolean {
  if (selectedEntId === undefined || selectedEntId === null || selectedEntId === '') return false
  if (userEntId === undefined || userEntId === null || userEntId === '') return false
  return String(selectedEntId) === String(userEntId)
}

/**
 * 机构类型中文名（旧 OrgInfo.vue:19-23 / OrgGrid.vue:25-29）
 * 供详情表格与下属列表共用，选项以 types.ts 的 ORG_TYPE_OPTIONS 为单一来源
 */
export function getOrgTypeLabel(orgType?: number | string | null): string {
  const matched = ORG_TYPE_OPTIONS.find((item) => item.value === Number(orgType))
  return matched ? matched.label : '-'
}

/**
 * 机构树节点标签格式化（旧 OrgTree.vue:330-366 tpl）
 * orgTypeName 非空时优先作前缀；名称取 shortName || fullName || orgName；
 * state 为假值（0 / '0' / 空）时标记已停用（任务卡 §4.2(3)1：!node.state 即带 ##已停用）
 * 仅消费类型/名称/状态字段，入参取 OrgTreeNode 的部分字段（Partial），
 * 虚拟根与半加载节点同样可渲染
 */
export function formatOrgTreeNodeLabel(node?: Partial<OrgTreeNode> | null): OrgTreeNodeLabel {
  const item = node ?? {}
  const orgTypeName = readString(item.orgTypeName).trim()
  const orgType = Number(item.orgType)
  let prefix = ''
  if (orgTypeName) {
    prefix = `【${orgTypeName}】`
  } else if (orgType === 1) {
    prefix = '【企业】'
  } else if (orgType === 2) {
    prefix = '【分部】'
  } else if (orgType === 3) {
    prefix = '【部门】'
  }
  const name = readString(item.shortName) || readString(item.fullName) || readString(item.orgName)
  return { prefix, name, stopped: !item.state }
}

/**
 * 上级机构 upOrgId 归算（LI-071）
 * 1. addType === 'top' 或选中机构为企业（orgType == 1）→ 0（企业与机构分离）
 * 2. upOrgId < 0（未指定上级）→ selectedOrg?.orgId ?? 0
 * 3. 否则原样返回
 * 修复旧 OrgTree.vue:277-284：第二个 if 未判空 selectedOrg，添加顶级必抛 TypeError
 */
export function resolveUpOrgId(params: ResolveUpOrgIdParams): number | string {
  const { addType, selectedOrg, upOrgId } = params
  if (addType === 'top' || Number(selectedOrg?.orgType) === 1) {
    return 0
  }
  if (upOrgId !== undefined && upOrgId !== null && Number(upOrgId) < 0) {
    return selectedOrg?.orgId ?? 0
  }
  return upOrgId ?? 0
}

/**
 * 新建机构编辑表单默认值（旧 OrgEdit.vue:106-168 formData）
 * 必须显式列出全部字段（含可选主键与员工 ID 置 undefined）：
 * 弹窗重开时以 Object.assign(form, createOrgForm()) 全量重置，
 * 缺列字段会残留上一条记录的主键 ID 或员工选择（铁律五）
 * orgType/type 归一为有限 number（铁律四）：旧前端 formData.orgType 初值为字符串 '1'
 * （旧 OrgEdit.vue:126-132，依赖 bootstrap-vue 宽松相等），Element Plus el-select/
 * el-radio 为严格相等，字符串会错显裸字符；公司类别 type 的 0 为合法值，严禁用真假值判空
 * @param fixedOrgType 固定机构类型（>0 时禁用类型下拉），-1 表示不固定
 * @param row 编辑回填行数据（新增传 null）
 */
export function createOrgForm(fixedOrgType = -1, row?: OrgPageItem | null): OrgFormModel {
  // 默认机构类型取有限 number：旧前端初值为字符串 '1'（旧 OrgEdit.vue:126-132，
  // 依赖 bootstrap-vue 宽松相等），Element Plus el-select/el-radio 为严格相等
  const defaultOrgType = fixedOrgType > 0 ? fixedOrgType : 1
  const form: OrgFormModel = {
    orgId: undefined,
    upOrgId: -1,
    shortName: '',
    fullName: '',
    orgType: defaultOrgType,
    orgDesc: '',
    orgMan: undefined,
    orgManName: '',
    orgLeader: undefined,
    orgLeaderName: '',
    sort: ORG_SORT_DEFAULT,
    state: true,
    type: ''
  }
  if (!row) return form

  // isProvided 兼作类型窄化：排除 undefined/null/空串后即为 number | string
  if (isProvided(row.orgId)) {
    form.orgId = row.orgId
  }
  form.upOrgId = isProvided(row.upOrgId) ? row.upOrgId : -1
  form.shortName = row.shortName ?? ''
  form.fullName = row.fullName ?? ''
  // 非空值归一为有限 number（空值/非有限回落默认），与 ORG_TYPE_OPTIONS 数值严格相等
  form.orgType = toEnumNumber(row.orgType, defaultOrgType)
  form.orgDesc = row.orgDesc ?? ''
  form.orgMan = isProvided(row.orgMan) ? row.orgMan : undefined
  form.orgManName = row.orgManName ?? ''
  form.orgLeader = isProvided(row.orgLeader) ? row.orgLeader : undefined
  form.orgLeaderName = row.orgLeaderName ?? ''
  form.sort = isProvided(row.sort) ? row.sort : ORG_SORT_DEFAULT
  form.state = isProvided(row.state) ? Number(row.state) === 1 : true
  form.type = toEnumNumber(row.type, '')
  return form
}

/**
 * 机构编辑表单校验（旧 OrgEdit.vue:119-159 规则语义）
 * 全称空 → 全称不能为空；类型空 → 类型不能为空；
 * 排序空 → 无效的数字，非有限数字或负数 → 大于等于0的数字
 */
export function validateOrgForm(form: OrgFormModel): OrgFormCheckResult {
  if (!form || !String(form.fullName ?? '').trim()) {
    return { isOk: false, error: '全称不能为空' }
  }
  if (form.orgType === undefined || form.orgType === null || form.orgType === '') {
    return { isOk: false, error: '类型不能为空' }
  }
  const sortError = checkSort(form.sort)
  if (sortError) {
    return { isOk: false, error: sortError }
  }
  return { isOk: true, error: '' }
}

/**
 * 构造机构停用/启用请求体（旧 OrgInfo.vue:326-335 经 updateSmOrg 全量提交）
 * 后端 updateOrg 为「null字段也要更新」的全列更新（SmOrgServiceImpl.java:87-88
 * updateByPrimaryKey），故必须回传行上全部 SmOrg 列（含创建时间/创建人/is_virtual/
 * 评价开关），否则全列更新会把它们置空；展示类扩展字段（orgTypeName/orgManName 等）
 * 非 sm_org 列，不透传
 */
export function buildOrgStatePayload(row: OrgPageItem, state: 0 | 1): SaveOrgPayload {
  return {
    orgId: row.orgId,
    entId: pickId(row.entId),
    orgCode: row.orgCode,
    shortName: row.shortName,
    fullName: row.fullName,
    pinyin: row.pinyin,
    initial: row.initial,
    orgType: pickId(row.orgType),
    upOrgId: pickId(row.upOrgId),
    sort: pickId(row.sort),
    orgMan: pickId(row.orgMan),
    orgDesc: row.orgDesc,
    orgLeader: pickId(row.orgLeader),
    isLeaf: pickId(row.isLeaf),
    state,
    type: pickId(row.type),
    createTime: row.createTime,
    createManId: pickId(row.createManId),
    modifyTime: row.modifyTime,
    modifyManId: pickId(row.modifyManId),
    deleteMark: pickId(row.deleteMark),
    isVirtual: pickId(row.isVirtual),
    disableSelfEvaluation: pickId(row.disableSelfEvaluation),
    disableMutualEvaluation: pickId(row.disableMutualEvaluation),
    disablePerformance: pickId(row.disablePerformance)
  }
}

/**
 * 构造机构新增/修改请求体（旧 OrgEdit.vue:319-325 onOk + loadFormFieldData:248-262 整行回传语义）
 * 后端 updateOrg 为「null字段也要更新」的全列更新（SmOrgServiceImpl.java:87-88），
 * 故编辑态必须把行上非表单字段（entId/orgCode/isLeaf/deleteMark/isVirtual/评价开关/
 * 创建时间与创建人）一并回传，否则全列更新会把它们置空；新增态行数据为空，
 * 这些字段由后端 addOrg 兜底生成（SmOrgServiceImpl.java:92-124）
 * state 布尔转 0/1、sort 转数字、orgId 仅编辑态回传，其余字段原样
 */
export function buildOrgPayload(form: OrgFormModel, row?: OrgPageItem | null): SaveOrgPayload {
  const payload: SaveOrgPayload = {
    entId: pickId(row?.entId),
    orgCode: row?.orgCode,
    pinyin: row?.pinyin,
    initial: row?.initial,
    isLeaf: pickId(row?.isLeaf),
    deleteMark: pickId(row?.deleteMark),
    isVirtual: pickId(row?.isVirtual),
    disableSelfEvaluation: pickId(row?.disableSelfEvaluation),
    disableMutualEvaluation: pickId(row?.disableMutualEvaluation),
    disablePerformance: pickId(row?.disablePerformance),
    createTime: row?.createTime,
    createManId: pickId(row?.createManId),
    upOrgId: form.upOrgId,
    shortName: form.shortName,
    fullName: form.fullName,
    orgType: form.orgType,
    orgDesc: form.orgDesc,
    orgMan: form.orgMan,
    orgManName: form.orgManName,
    orgLeader: form.orgLeader,
    orgLeaderName: form.orgLeaderName,
    sort: Number(form.sort),
    state: form.state ? 1 : 0,
    type: form.type
  }
  if (form.orgId !== undefined && form.orgId !== null && form.orgId !== '') {
    payload.orgId = form.orgId
  }
  return payload
}
