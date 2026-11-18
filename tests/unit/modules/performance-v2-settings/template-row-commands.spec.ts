/**
 * T-0041 单测：列表行操作命令分发（旧 `Templates.vue:1053-1059` handleCommand）。
 *
 * 分发逻辑自 `views/TemplatesView.vue` 拆到 `composables/templateRowCommands.ts`
 * （D18 单文件 ≤400 行），此处独立锁定命令路由表，避免拆分后行为漂移：
 * - edit → 编辑入口（templateId）
 * - push → 推送弹窗（templateId + currentDraftVersion，缺省 null）
 * - enable / enableNewVersion / disable / delete → 同一条生命周期管道，
 *   且 enableNewVersion 映射为 enable（域门按权威 currentDraftVersion 判定）
 * - 未知命令不产生任何动作（旧同样无默认分支）
 */
import { describe, expect, it, vi } from 'vitest'
import { createRowCommandDispatcher } from '@/modules/performance-v2-settings/composables/templateRowCommands'
import type { TemplateRowRecord } from '@/modules/performance-v2-settings/composables/templateRowCommands'

function harness() {
  const deps = {
    openEdit: vi.fn(),
    openPush: vi.fn(),
    openLifecycle: vi.fn()
  }
  return { deps, handleCommand: createRowCommandDispatcher(deps) }
}

const ROW: TemplateRowRecord = {
  templateId: 42,
  currentDraftVersion: 7,
  effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' }
}

describe('行命令分发（旧 Templates.vue:1053-1059）', () => {
  it('edit → 打开编辑入口并带上行记录', () => {
    const { deps, handleCommand } = harness()
    handleCommand('edit', ROW)
    expect(deps.openEdit).toHaveBeenCalledTimes(1)
    expect(deps.openEdit).toHaveBeenCalledWith(ROW)
    expect(deps.openPush).not.toHaveBeenCalled()
    expect(deps.openLifecycle).not.toHaveBeenCalled()
  })

  it('push → 推送弹窗带 templateId 与 currentDraftVersion', () => {
    const { deps, handleCommand } = harness()
    handleCommand('push', ROW)
    expect(deps.openPush).toHaveBeenCalledWith(42, 7)
  })

  it('push 且无草稿版本 → 第二个入参为 null（不传 undefined）', () => {
    const { deps, handleCommand } = harness()
    handleCommand('push', { templateId: 42 })
    expect(deps.openPush).toHaveBeenCalledWith(42, null)
  })

  it('push 且 row.templateId 为空串 → 回退读取 row.id', () => {
    const { deps, handleCommand } = harness()
    handleCommand('push', { templateId: '', id: 88, currentDraftVersion: 3 })
    expect(deps.openPush).toHaveBeenCalledWith(88, 3)
  })

  it('push 且 row.templateId 与 row.id 均为空串 → 不透传无效主键', () => {
    const { deps, handleCommand } = harness()
    handleCommand('push', { templateId: '', id: '' })
    expect(deps.openPush).not.toHaveBeenCalled()
  })

  it('enable/disable/delete → 生命周期管道，动作原样透传', () => {
    const { deps, handleCommand } = harness()
    const row = ROW
    handleCommand('enable', row)
    handleCommand('disable', row)
    handleCommand('delete', row)
    expect(deps.openLifecycle.mock.calls.map((call) => call[0])).toEqual([
      'enable',
      'disable',
      'delete'
    ])
    // 行记录（含 effectiveFromPeriod）原样交给生命周期预读
    expect(deps.openLifecycle).toHaveBeenLastCalledWith('delete', ROW)
    expect(deps.openEdit).not.toHaveBeenCalled()
    expect(deps.openPush).not.toHaveBeenCalled()
  })

  it('enableNewVersion → 映射为 enable（新版本启用由域门判定）', () => {
    const { deps, handleCommand } = harness()
    handleCommand('enableNewVersion', ROW)
    expect(deps.openLifecycle).toHaveBeenCalledTimes(1)
    expect(deps.openLifecycle.mock.calls[0][0]).toBe('enable')
    expect(deps.openLifecycle.mock.calls[0][1]).toBe(ROW)
  })

  it('未知命令 → 不产生任何动作（旧无默认分支）', () => {
    const { deps, handleCommand } = harness()
    handleCommand('unknown-command', ROW)
    expect(deps.openEdit).not.toHaveBeenCalled()
    expect(deps.openPush).not.toHaveBeenCalled()
    expect(deps.openLifecycle).not.toHaveBeenCalled()
  })
})
