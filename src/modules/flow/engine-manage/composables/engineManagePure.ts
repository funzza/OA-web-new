/**
 * 流程引擎配置管理共享纯函数
 * 依据：
 * - 旧 src/common/js/utils/util.js:594-627（checkBatchOption 批量选择校验）
 * - 旧 src/views/flow/manage/tache/Index.vue:247-298 与 mod/Index.vue:248-300（批量操作确认与提示文案）
 * - 旧 src/views/flow/manage/ruleGroup/constants.js:57-92（状态枚举与路由方式派生标签）
 * - 旧 src/views/flow/manage/apply/ProcScheduEdit.vue:196-211, 371-463（调度规则表单校验与指派模式清理）
 * - 旧 src/views/flow/manage/tache/Index.vue:48-51 与 mod/Index.vue:43-46（表格启用状态文案）
 */

import { DEFAULT_TACHE_RULE_TYPE, type RoutingModeLabel, type TacheRuleFormModel } from '../types'

/** 批量操作类型：1 删除 / 2 启用 / 3 停用 */
export type EngineBatchType = 1 | 2 | 3

/** 批量操作元数据（确认文案与成功文案，对齐旧 Index.vue batchOption） */
export const ENGINE_BATCH_META: Record<
  EngineBatchType,
  { confirmMsg: string; successMsg: string; actionText: string }
> = {
  1: { confirmMsg: '您确认删除选中的信息吗？', successMsg: '删除成功！', actionText: '删除' },
  2: { confirmMsg: '您确认启用选中的信息吗？', successMsg: '启用成功！', actionText: '启用' },
  3: { confirmMsg: '您确认停用选中的信息吗？', successMsg: '停用成功！', actionText: '停用' }
}

/** 批量选择校验结果 */
export interface EngineBatchCheckResult {
  isOk: boolean
  error: string
  ids: Array<number | string>
}

/**
 * 归一化后端可能返回空串 ""（Jackson2Object 兜底）的枚举数字字段
 */
export function normalizeEngineNumber(value: unknown, fallback: number): number {
  if (value === null || value === undefined) return fallback
  if (typeof value === 'string' && value.trim() === '') return fallback
  const num = Number(value)
  return Number.isNaN(num) ? fallback : num
}

/**
 * 批量操作选择校验（对齐旧 util.checkBatchOption）
 * 空选择、重复启用/停用均拦截；ids 按 idName 字段原样收集（保留 number/string 原值）。
 */
export function checkEngineBatchOption<T extends { state?: number | string }>(params: {
  lists: T[]
  type: EngineBatchType
  idName: keyof T & string
}): EngineBatchCheckResult {
  const { lists, type, idName } = params
  const ids: Array<number | string> = []
  let error = ''

  if (lists && lists.length) {
    for (const item of lists) {
      const id = item[idName]
      if ((typeof id === 'number' || typeof id === 'string') && id !== '') {
        ids.push(id)
      }
      if (type === 2 && item.state != 0) {
        error = '不能启用已经启用的信息！'
      } else if (type === 3 && item.state != 1) {
        error = '不能停用已经停用的信息！'
      }
    }
  } else {
    error = '请选择需要操作的信息！'
  }

  return { isOk: !error, error, ids }
}

/** 环节/流程模板表格启用状态文案（旧 tache/mod Index.vue：0 未启用 / 1 已启用） */
export function getTacheGridStateLabel(state: unknown): string {
  if (state === undefined || state === null || state === '') return '-'
  return Number(state) === 1 ? '已启用' : '未启用'
}

/** 规则组状态枚举（旧 ruleGroup/constants.js:57-60） */
export const RULE_GROUP_STATE_ENUM = {
  DISABLED: { value: 0, label: '无效' },
  ENABLED: { value: 1, label: '有效' }
} as const

/** 规则组状态文案（旧 getStateLabel） */
export function getRuleGroupStateLabel(state: unknown): string {
  if (Number(state) === RULE_GROUP_STATE_ENUM.ENABLED.value)
    return RULE_GROUP_STATE_ENUM.ENABLED.label
  if (Number(state) === RULE_GROUP_STATE_ENUM.DISABLED.value) {
    return RULE_GROUP_STATE_ENUM.DISABLED.label
  }
  return '未知'
}

/**
 * 路由方式派生展示标签（旧 constants.js:82-86 getRoutingModeLabel）
 * 无机构 → 默认；虚拟机构或已绑规则组 → 规则组；其余 → 机构。
 */
export function resolveRoutingModeLabel(item: {
  orgId?: number | string | null
  orgIsVirtual?: number | string | boolean | null
  flowGroupId?: number | string | null
}): RoutingModeLabel {
  if (!item.orgId || Number(item.orgId) === 0) return '默认'
  if (item.orgIsVirtual || item.flowGroupId) return '规则组'
  return '机构'
}

/** 调度规则处理方式附加配置类型（供视图按 ruleType 显隐岗位/机构/处理人选择） */
export type TacheRuleAttach = 'none' | 'station' | 'org' | 'staff'

/** 处理方式 → 附加配置映射（旧 ProcScheduEdit.vue 模板 v-if 逻辑提炼） */
export const TACHE_RULE_ATTACH_MAP: Record<number, TacheRuleAttach> = {
  1: 'station', // 指定岗位处理
  3: 'org', // 指定机构负责人处理
  4: 'org', // 机构分管领导处理
  6: 'staff' // 指定具体处理人
}

/** 获取处理方式需要的附加配置 */
export function getTacheRuleAttach(ruleType: unknown): TacheRuleAttach {
  return TACHE_RULE_ATTACH_MAP[Number(ruleType)] ?? 'none'
}

/**
 * 调度规则表单校验（对齐旧 ProcScheduEdit.vue:196-211 ok 计算与 :420-433 数据有误提示）
 * @returns 校验信息，空字符串表示通过
 */
export function validateTacheRuleForm(form: TacheRuleFormModel): string {
  if (form.tacheId === '' || form.tacheId === undefined || form.tacheId === null) {
    return '环节不能为空'
  }
  const ruleType = Number(form.ruleType ?? DEFAULT_TACHE_RULE_TYPE)
  if ((ruleType === 3 || ruleType === 4) && !form.orgId) {
    return '请选择处理机构！'
  }
  if (ruleType === 1 && !form.stationId) {
    return '请选择处理岗位！'
  }
  if (ruleType === 6 && !form.staffId) {
    return '请选择具体处理人！'
  }
  return ''
}

/**
 * 构建调度规则保存入参（对齐旧 ProcScheduEdit.vue:390-440 onOk）
 * 1. 收集表单值；2. 缺省 wfId/appId 由当前选中流程/模板补齐；
 * 3. 按处理方式清理无关指派字段（LI-080：纯函数化，杜绝模块级锁）；
 * 4. provincePlace 以逗号拼接。
 */
export function buildTacheRulePayload(
  form: TacheRuleFormModel,
  context: { wfId?: number | string; appId?: number | string; provincePlace?: string[] }
): TacheRuleFormModel {
  const params: TacheRuleFormModel = { ...form }

  if (!params.wfId && context.wfId !== undefined) {
    params.wfId = context.wfId
  }
  if (!params.appId && context.appId !== undefined) {
    params.appId = context.appId
  }

  const ruleType = Number(params.ruleType ?? DEFAULT_TACHE_RULE_TYPE)

  // 清理条件数据（对齐旧 :408-417）
  if (ruleType === 1) {
    params.staffId = ''
    params.orgId = ''
    params.orgName = ''
  } else if (ruleType === 6) {
    params.stationId = ''
    params.orgId = ''
    params.orgName = ''
  } else if (ruleType === 3 || ruleType === 4) {
    params.staffId = ''
    params.staffName = ''
    params.stationId = ''
  }

  params.provincePlace = (context.provincePlace ?? []).join(',')

  return params
}

/** 是否新增（无 ruleId 走新增接口） */
export function isNewTacheRule(form: TacheRuleFormModel): boolean {
  return !form.ruleId
}
