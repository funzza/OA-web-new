/**
 * 模板设计器恢复态文案纯函数（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/TemplateEditor.vue` 的恢复态展示面
 * 拆出（只读参照 76d3468578c79a71bf2c14c58f364049fc76109a：:1223-1239
 * formatRecoveryIdentity、:1173-1178 formatPeriodLabel、:507-521 两条告警标题、
 * :1208-1213 getDisplayedPeriod 的所有者周期口径）。与 useTemplateDesigner 的
 * 状态编排分离：纯函数便于单测，同时满足 D18 单文件 ≤400 行。
 *
 * 恢复纪律：身份与周期一律取自被提交命令的所有者（旧 staleCommand /
 * replayPending），绝不用活动 props——编辑器可能已被重开到别的模板。
 */
import { formatPeriodLabel } from './template-display'
import type { TemplatePeriodRef } from './template-model'

/**
 * 恢复所有者的最小读取面（旧 staleCommand / replayPending 的字段集）。
 * 旧 stale 所有者另存 resourceId；本实现的命令面按 kind 分存 templateId /
 * presetId，故此处只读这两个 id 字段。
 */
export interface TemplateRecoveryOwnerLike {
  kind?: 'template' | 'preset'
  operation?: string
  method?: string
  templateId?: string | number | null
  presetId?: string | number | null
  name?: string
  targetPeriod?: TemplatePeriodRef | null
}

/** 所有者资源 id（旧 getOwnerResourceId :1219-1221） */
export function recoveryOwnerResourceId(owner: TemplateRecoveryOwnerLike): string | number | null {
  return owner.kind === 'preset' ? (owner.presetId ?? null) : (owner.templateId ?? null)
}

/**
 * 恢复身份文案（旧 formatRecoveryIdentity :1223-1239）。
 * 周期经 formatPeriodLabel（旧 :1173-1178，本模块 template-display.ts 同源），
 * 不在此重复实现。
 */
export function formatRecoveryIdentity(
  owner: TemplateRecoveryOwnerLike | null | undefined
): string {
  if (!owner) return ''
  const periodLabel = formatPeriodLabel(owner.targetPeriod)
  const name = owner.name || ''
  if (owner.operation === 'preset-copy') return '复制标准母版「' + name + '」'
  if (owner.operation === 'preset-edit') return '编辑标准母版「' + name + '」'
  if (owner.operation === 'preset-create') return '新建标准母版「' + name + '」'
  if (owner.operation === 'copy') {
    return '复制模板「' + name + '」· 目标 ' + periodLabel
  }
  if (owner.operation === 'edit' || owner.method === 'PUT') {
    return '编辑模板 #' + recoveryOwnerResourceId(owner) + '「' + name + '」· ' + periodLabel
  }
  return '新建模板「' + name + '」· ' + periodLabel
}

/** 恢复态只读周期标签（旧 displayedPeriodLabel 的所有者口径 :1208-1213） */
export function recoveryOwnerPeriodLabel(
  owner: TemplateRecoveryOwnerLike | null | undefined
): string {
  if (!owner) return ''
  return formatPeriodLabel(owner.targetPeriod)
}

/** stale 告警标题（旧 staleAlertTitle :507-515） */
export function buildStaleAlertTitle(
  identity: string,
  staleReady: boolean,
  staleNewRootVersion: number | null,
  staleNewStatus: string | null
): string {
  let head = '数据已被他人更新'
  if (identity) head += ' — ' + identity
  if (staleReady) {
    head += '（最新版本 v' + staleNewRootVersion + '，状态「' + staleNewStatus + '」）'
  }
  return head
}

/** 冻结重放告警标题（旧 replayAlertTitle :516-521） */
export function buildReplayAlertTitle(identity: string): string {
  let head = '上次提交结果未知，本次提交已冻结'
  if (identity) head += ' — ' + identity
  return head
}
