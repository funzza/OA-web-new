/**
 * 模板列表行操作命令分发（T-0041，自 `views/TemplatesView.vue` 拆出）
 *
 * 对应旧 `Templates.vue:1053-1059` 的 `handleCommand`：列表行「更多」菜单与
 * 行内按钮发出的命令统一在此分发。拆出原因：D18 单文件 ≤400 有效行（视图追加
 * B2 关闭面后已 411 行）；同时使分发逻辑可独立单测（路由表见下）。
 *
 * 命令路由（与旧逐条一致）：
 * - `edit` → 设计器编辑入口（templateId）
 * - `push` → 推送弹窗（templateId + currentDraftVersion）
 * - `enable` / `enableNewVersion` / `disable` / `delete` → 同一条生命周期管道
 *   （`enableNewVersion` 映射为 `enable`，由域门按权威 currentDraftVersion 判定）
 * - 其余命令忽略（旧同样无默认分支）
 */
import { pickNonEmptyId } from '../models/valueGuards'

/** 生命周期动作面（useTemplateLifecycle.open 的第一个入参） */
export type TemplateRowLifecycleAction = 'enable' | 'disable' | 'delete'

/** 列表行的最小读取面（旧 handleCommand 的 record） */
export interface TemplateRowRecord {
  id?: string | number
  templateId?: string | number
  name?: string
  status?: string
  version?: number | null
  activeVersion?: number | null
  currentDraftVersion?: number | null
  rootVersion?: number | null
  enabledVersionId?: number | null
  declaredKpiTotal?: number | null
  effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
  associatedCount?: number | null
}

/** 分发依赖（页面接线注入） */
export interface TemplateRowCommandDeps {
  /** 编辑入口（旧 handleEdit） */
  openEdit(record: TemplateRowRecord): void
  /** 推送弹窗（旧 push.open） */
  openPush(templateId: string | number, draftVersion: number | null): void
  /** 生命周期弹窗（旧 lifecycle.open） */
  openLifecycle(action: TemplateRowLifecycleAction, record: TemplateRowRecord): void
}

/** 创建行命令分发器（旧 handleCommand） */
export function createRowCommandDispatcher(
  deps: TemplateRowCommandDeps
): (command: string, record: TemplateRowRecord) => void {
  return function handleCommand(command: string, record: TemplateRowRecord): void {
    const row = record
    if (command === 'edit') {
      deps.openEdit(row)
      return
    }
    if (command === 'push') {
      const id = pickNonEmptyId(row.templateId, row.id)
      if (id == null) return
      deps.openPush(id, row.currentDraftVersion ?? null)
      return
    }
    // enable/enableNewVersion/disable/delete 四命令走同一条生命周期管道
    if (
      command === 'enable' ||
      command === 'enableNewVersion' ||
      command === 'disable' ||
      command === 'delete'
    ) {
      deps.openLifecycle(command === 'enableNewVersion' ? 'enable' : command, row)
    }
  }
}
