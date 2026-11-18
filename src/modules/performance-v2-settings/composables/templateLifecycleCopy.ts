/**
 * 模板生命周期文案纯函数（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue` 的标题映射
 * （:1175-1177）、三条确认文案（:1206-1233）与域门拒绝提示（:1127-1131）
 * 拆为模块级纯函数（D18 单文件 ≤400 行）。文案逐字承接旧实现。
 */
import type { TemplateDetail, TemplatePeriodRef } from '@/api/performance-v2-settings'
import { templateStatusLabel } from '../models/template-display'
import { isPresentValue } from '../models/valueGuards'

/** 生命周期动作 */
export type TemplateLifecycleAction = 'enable' | 'disable' | 'delete'

/** 标题映射（旧 getLifecycleTitle :1175-1177） */
export function lifecycleTitle(action: TemplateLifecycleAction): string {
  if (action === 'enable') return '启用模板'
  if (action === 'disable') return '停用模板'
  return '删除模板'
}

/** 三条确认文案（旧 getLifecycleMessage :1206-1233） */
export function lifecycleMessage(action: TemplateLifecycleAction, detail: TemplateDetail): string {
  const name = detail.name || ''
  const associated = isPresentValue(detail.associatedCount) ? detail.associatedCount : 0
  if (action === 'enable') {
    if (detail.status === 'ENABLED') {
      // 已启用根启用草稿：当前草稿取代选中可写周期的启用版本
      return (
        '确定要将模板「' +
        name +
        '」的当前草稿 v' +
        detail.currentDraftVersion +
        ' 启用为新版本吗？' +
        '（当前启用版本：v' +
        (isPresentValue(detail.activeVersion) ? detail.activeVersion : '-') +
        '，关联 ' +
        associated +
        ' 处）' +
        '启用后将在生效周期开始使用。'
      )
    }
    return (
      '确定要启用模板「' +
      name +
      '」吗？' +
      '（最新状态：草稿 v' +
      detail.version +
      '，关联 ' +
      associated +
      ' 处）' +
      '启用后将在生效周期开始使用。'
    )
  }
  if (action === 'disable') {
    return (
      '确定要停用模板「' +
      name +
      '」吗？' +
      '（最新状态：已启用 v' +
      detail.version +
      '，关联 ' +
      associated +
      ' 处）' +
      '停用后不再允许新的关联。'
    )
  }
  return (
    '确定要删除模板「' +
    name +
    '」的草稿吗？' +
    '（最新状态：草稿 v' +
    detail.version +
    '，未关联）此操作不可恢复。'
  )
}

/**
 * 域门不通过时的提示（旧 :1127-1131）。
 * 状态文案走模块内 templateStatusLabel（旧 :896-899 getStatusLabel 的等价实现），
 * 屏幕上不出现 ENABLED/DISABLED 等技术状态码（G4 返工）。
 */
export function gateRefusalMessage(
  action: TemplateLifecycleAction,
  detail: TemplateDetail
): string {
  if (
    action === 'delete' &&
    typeof detail.associatedCount === 'number' &&
    detail.associatedCount > 0
  ) {
    return '模板已关联 ' + detail.associatedCount + ' 处使用，无法删除草稿'
  }
  return '模板当前状态为「' + templateStatusLabel(detail.status) + '」，无法执行此操作'
}

/** 冻结重放弹窗文案（旧 openFrozenLifecycleModal :1185-1205） */
export function frozenReplayMessage(action: TemplateLifecycleAction): string {
  return (
    '上一次「' +
    lifecycleTitle(action) +
    '」操作结果未知。请重试提交，或取消后重新操作。重试不会重复提交。'
  )
}

/** 周期定位（旧 getPeriodParams 形状；文案模块复用其类型） */
export type { TemplatePeriodRef }
