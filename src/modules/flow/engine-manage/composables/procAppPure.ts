/**
 * 流程应用表单校验、保存载荷构造与通用候选下拉加载纯函数
 */

import { ElMessage } from 'element-plus'
import {
  addProcAppApi,
  pageProcModApi,
  pageStationApi,
  pageVirtualOrgApi,
  updateProcAppApi,
  type ProcAppSavePayload,
  type ProcModItem,
  type ProcModPageParams,
  type StationItem,
  type VirtualOrgItem
} from '@/api/flow/engineManage'
import type { ProcAppFormModel } from '../types'

/** 流程应用编辑弹窗表单模型（共享 ProcAppFormModel + 规则组模式联动标记） */
export interface ProcAppEditFormModel extends ProcAppFormModel {
  /** 规则组模式：新建时规则组基础信息是否已确认 */
  ruleGroupReady?: boolean
  /** 规则组模式：编辑回填时已有规则组详情是否仍在加载 */
  ruleGroupLoading?: boolean
}

/** 流程应用表单校验（空字符串表示通过） */
export function validateProcAppForm(form: ProcAppEditFormModel): string {
  if (!form.modId && !form.procModId) {
    return '请选择流程模板！'
  }
  if (form.routingMode === 'org' && !form.orgId) {
    return '请选择处理机构'
  }
  if (form.routingMode === 'ruleGroup') {
    if (form.ruleGroupLoading) {
      return '规则组数据加载中，请稍候再试'
    }
    if (!form.ruleGroupReady && !form.flowGroupId) {
      return '请先配置规则组'
    }
  }
  return ''
}

/**
 * 构建流程应用保存入参：
 * 保存体含 seqId/modId/wfId/orgId/orgName/flowGroupId/flowGroupName/appDesc/state（不含 routingMode）；
 * 默认模式 orgId=0、orgName=''，非规则组模式不下发 flowGroupId/flowGroupName。
 */
export function buildProcAppPayload(form: ProcAppEditFormModel): ProcAppSavePayload {
  const payload: ProcAppSavePayload = {
    modId: form.modId ?? form.procModId,
    wfId: form.wfId,
    orgId: 0,
    orgName: '',
    appDesc: form.appDesc,
    state: form.state
  }
  if (form.seqId) {
    payload.seqId = form.seqId
  }
  if (form.routingMode === 'org') {
    payload.orgId = form.orgId
    payload.orgName = form.orgName ?? ''
  } else if (form.routingMode === 'ruleGroup') {
    payload.flowGroupId = form.flowGroupId
    payload.flowGroupName = form.flowGroupName
    // 规则组模式 orgId 取规则组虚拟部门（后端 add/update 也会用 targetOrgId 覆盖 orgId）
    payload.orgId = form.orgId ?? 0
    payload.orgName = form.orgName ?? ''
  }
  return payload
}

/** 保存流程应用（无 seqId 走新增，有 seqId 走修改） */
export async function saveProcApp(payload: ProcAppSavePayload): Promise<void> {
  if (payload.seqId) {
    await updateProcAppApi(payload)
    ElMessage.success('修改成功！')
  } else {
    await addProcAppApi(payload)
    ElMessage.success('添加成功！')
  }
}

/** 流程模板选择器初始查询参数（LI-080 修复③：选择器模式 state:1 用局部状态传入，严禁改模块级常量） */
export function createProcModSelectorQuery(): ProcModPageParams {
  return { pageNo: 1, pageSize: 10, modName: '', state: 1, entId: '', deleteMark: 0 }
}

/** 分页加载流程模板候选 */
export async function loadProcModCandidates(
  query: ProcModPageParams
): Promise<{ list: ProcModItem[]; total: number }> {
  const res = await pageProcModApi(query)
  return { list: res.list || [], total: res.total || 0 }
}

/** 加载岗位下拉选项（接口契约参数原样承接） */
export async function loadStationOptions(): Promise<StationItem[]> {
  const res = await pageStationApi({ pageNo: 1, pageSize: 999999, deleteMark: 0, state: 1 })
  return res.list || []
}

/** 加载虚拟部门下拉选项（接口契约参数原样承接） */
export async function loadVirtualOrgOptions(): Promise<VirtualOrgItem[]> {
  const res = await pageVirtualOrgApi({ pageNo: 1, pageSize: 9999, isVirtual: 1 })
  return res.list || []
}
