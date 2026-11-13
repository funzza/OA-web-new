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
/** 生命周期动作面（useTemplateLifecycle.open 的第一个入参） */
export type TemplateRowLifecycleAction = 'enable' | 'disable' | 'delete'

/** 列表行的最小读取面（旧 handleCommand 的 record） */
export interface TemplateRowRecord {
  templateId: string | number
  currentDraftVersion?: number | null
  effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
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
): (command: string, record: Record<string, unknown>) => void {
  return function handleCommand(command: string, record: Record<string, unknown>): void {
    // 双重断言：Record<string, unknown> 与 TemplateRowRecord 无足够重叠，
    // 直接 as 会报 TS2352；经 unknown 中转是本仓库既定的窄型口径
    const row = record as unknown as TemplateRowRecord
    if (command === 'edit') {
      deps.openEdit(row)
      return
    }
    if (command === 'push') {
      deps.openPush(row.templateId, row.currentDraftVersion ?? null)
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
