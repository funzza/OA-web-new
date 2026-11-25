/**
 * 流程规则组与虚拟部门表单校验及确认框纯函数
 */

import { ElMessageBox } from 'element-plus'
import type { FlowGroupItem } from '@/api/flow/engineManage'
import type { FlowGroupFormModel, VirtualOrgFormModel } from '../types'

/** 下拉选项（空值统一 null，LI-080：严禁绑定字符串 'null'） */
export interface RuleGroupOption {
  value: number | string | null
  label: string
}

/** 工作台外部数据源（组件 props 只读引用） */
export interface RuleGroupSource {
  embedded?: boolean
  wfId?: number | string | null
  targetOrgId?: number | string | null
  flowGroupId?: number | string | null
}

/** 工作台选中规则组回调 */
export interface RuleGroupHooks {
  onGroupSelected?: (group: FlowGroupItem | null) => void
}

const CONFIRM_OPTIONS = {
  type: 'warning',
  confirmButtonText: '确定',
  cancelButtonText: '取消'
} as const

/** 规则组编辑表单校验（返回空字符串表示通过） */
export function validateFlowGroupForm(form: FlowGroupFormModel): string {
  const groupName = String(form.groupName ?? '').trim()
  if (!groupName) return '请输入规则组名称'
  if (groupName.length > 50) return '名称不超过50字'
  if (String(form.groupDesc ?? '').length > 255) return '说明不超过255字'
  if (form.wfId === undefined || form.wfId === null || form.wfId === '') {
    return '请选择流程类型'
  }
  if (form.targetOrgId === undefined || form.targetOrgId === null || form.targetOrgId === '') {
    return '请选择虚拟部门'
  }
  return ''
}

/** 虚拟部门编辑表单校验（返回空字符串表示通过） */
export function validateVirtualOrgForm(form: VirtualOrgFormModel): string {
  const fullName = String(form.fullName ?? '').trim()
  if (!fullName) return '请输入部门名称'
  if (fullName.length > 50) return '名称不超过50字'
  const orgCode = String(form.orgCode ?? '').trim()
  if (!orgCode) return '请输入部门编码'
  if (orgCode.length > 20) return '编码不超过20字'
  return ''
}

/** 统一确认框：确认返回 true，取消/关闭返回 false */
export async function confirmRuleGroupAction(message: string): Promise<boolean> {
  try {
    await ElMessageBox.confirm(message, '提示', CONFIRM_OPTIONS)
    return true
  } catch {
    return false
  }
}
