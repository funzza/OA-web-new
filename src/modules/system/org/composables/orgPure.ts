/**
 * 机构部门模块纯函数（T-0014）
 * 全部为无副作用纯函数，供机构树面板、详情表格、下属列表与编辑弹窗复用，便于单测
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/system/org/Index.vue:76-95（下属类型推导与企业匹配判定）
 * - src/views/system/org/OrgTree.vue:277-284,330-366（upOrgId 归算与节点 tpl 渲染）
 * - src/views/system/org/OrgEdit.vue:119-159,319-325（表单校验与提交归一）
 * - src/views/system/org/OrgInfo.vue:19-23 / OrgGrid.vue:25-29（机构类型中文名）
 */

import type { OrgTreeNode, SaveOrgPayload } from '@/api/sys/org'
import { ORG_TYPE_OPTIONS, type OrgFormModel } from '../types'

// 表单模型自 types 再导出，供弹窗/视图/单测按机构模块统一引用
export type { OrgFormModel } from '../types'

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
  selectedOrg?: Record<string, unknown> | null
  /** 表单或行上的 upOrgId，-1 表示未指定上级 */
  upOrgId?: number | string | null
}

/** 读取字符串字段，非字符串按空串处理 */
function readString(value: unknown): string {
  return typeof value === 'string' ? value : ''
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
 */
export function formatOrgTreeNodeLabel(
  node?: OrgTreeNode | Record<string, unknown> | null
): OrgTreeNodeLabel {
  const item = (node ?? {}) as Record<string, unknown>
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
    return (selectedOrg?.orgId as number | string | undefined) ?? 0
  }
  return (upOrgId ?? 0) as number | string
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
 * 构造机构新增/修改请求体（旧 OrgEdit.vue:319-325）
 * state 布尔转 0/1、sort 转数字、orgId 仅编辑态回传，其余字段原样
 */
export function buildOrgPayload(form: OrgFormModel): SaveOrgPayload {
  const payload: SaveOrgPayload = {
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
