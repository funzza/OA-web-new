/**
 * T-0039 员工自评任务投影 composable 单测
 * 覆盖：beforePeriodChange 四道守卫（冻结/未知命令/忙/脏确认）、单 pending
 * 自动打开、openEntry 冻结期静默拒绝、pending 消失后的 history 对账与
 * reloadOpenedForm 重载。文档动作经记录式 stub 注入。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ElMessage, ElMessageBox } from 'element-plus'
import { createSelfFormState } from '@/modules/performance-v2-eval/composables/selfFormState'
import type { SelfFormEntryMeta } from '@/modules/performance-v2-eval/composables/selfFormEntries'
import { markEntry } from '@/modules/performance-v2-eval/composables/selfFormEntries'
import { useSelfFormEntries } from '@/modules/performance-v2-eval/composables/useSelfFormEntries'
import type { SelfFormDocumentHooks } from '@/modules/performance-v2-eval/composables/useSelfFormEntries'

const pendingEntry: SelfFormEntryMeta = {
  periodType: 'MONTHLY',
  periodKey: '2026-10',
  formId: 3,
  state: 'DRAFT',
  selfReportDeadlineAt: null,
  hardLockAt: null,
  readOnlyReason: '',
  listKind: 'pending'
}

function wired() {
  const state = createSelfFormState()
  const calls: string[] = []
  const doc: SelfFormDocumentHooks = {
    resetFormSurface: () => void calls.push('reset'),
    loadForm: (options?: { manual?: boolean }) => {
      calls.push('loadForm' + (options && options.manual ? ':manual' : ''))
      return Promise.resolve()
    },
    confirmReturnedTask: () => {
      calls.push('confirmReturned')
      return Promise.resolve(true)
    },
    collectWorkingFormData: () => ({}),
    lockSubmittedSurface: () => void calls.push('lock'),
    reloadOpenedFormEntries: () => {
      calls.push('reloadEntries')
      return Promise.resolve()
    }
  }
  const entriesApi = useSelfFormEntries(state, doc)
  return { state, entriesApi, calls }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
})

describe('beforePeriodChange 守卫（旧 :664-689）', () => {
  it('提交后冻结拦截并警告', async () => {
    const { state, entriesApi } = wired()
    state.postSubmitRefreshPending.value = true
    expect(entriesApi.beforePeriodChange()).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('提交已完成，正在读取最新任务，请稍后重试读取')
  })

  it('未知命令拦截', async () => {
    const { state, entriesApi } = wired()
    state.unknownCommand.value = { action: 'save', body: {} as never, key: 'k' }
    expect(entriesApi.beforePeriodChange()).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('存在结果未知的命令，请先重试原请求')
  })

  it('保存/提交忙拦截', async () => {
    const { state, entriesApi } = wired()
    state.saving.value = true
    expect(entriesApi.beforePeriodChange()).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('保存或提交处理中，请等待完成后再切换任务')
  })

  it('脏内容弹确认；确认放行、取消阻止', async () => {
    const { state, entriesApi } = wired()
    state.dirty.value = true
    await expect(entriesApi.beforePeriodChange()).resolves.toBe(true)
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '当前自评内容尚未保存，切换任务将丢弃未保存的修改，是否继续？',
      '切换任务',
      expect.objectContaining({ confirmButtonText: '丢弃并切换' })
    )
    vi.mocked(ElMessageBox.confirm).mockRejectedValue('cancel' as never)
    await expect(entriesApi.beforePeriodChange()).resolves.toBe(false)
  })

  it('干净状态直接放行', async () => {
    const { entriesApi } = wired()
    expect(entriesApi.beforePeriodChange()).toBe(true)
  })
})

describe('任务对账 reconcileActiveEntry（旧 :582-632）', () => {
  it('无打开任务时单 pending 自动打开（markEntry + loadForm）', async () => {
    const { state, entriesApi, calls } = wired()
    state.entries.pending = [pendingEntry]
    await entriesApi.reconcileActiveEntry()
    expect(state.activeEntry.value).toEqual(markEntry(pendingEntry, 'pending'))
    expect(calls).toEqual(['loadForm'])
  })

  it('0 个可办理任务不自动打开（缺考核期 fail-closed）', async () => {
    const { state, entriesApi, calls } = wired()
    state.entries.pending = [{ ...pendingEntry, periodKey: '' }]
    await entriesApi.reconcileActiveEntry()
    expect(state.activeEntry.value).toBeNull()
    expect(calls).toEqual([])
  })

  it('打开中的 pending 消失且 history 有对应条目：切 history + 重读', async () => {
    const { state, entriesApi, calls } = wired()
    state.activeEntry.value = pendingEntry
    state.postSubmitRefreshPending.value = true
    state.entries.history = [{ ...pendingEntry, state: 'SUBMITTED' }]
    await entriesApi.reconcileActiveEntry()
    expect(state.activeEntry.value?.listKind).toBe('history')
    expect(state.postSubmitRefreshPending.value).toBe(false)
    expect(calls).toEqual(['reset', 'loadForm'])
  })

  it('pending 仍在且 REJECTED 时经 confirmReturnedTask 解冻', async () => {
    const { state, entriesApi, calls } = wired()
    state.activeEntry.value = markEntry({ ...pendingEntry, state: 'REJECTED' }, 'pending')
    state.postSubmitRefreshPending.value = true
    state.entries.pending = [{ ...pendingEntry, state: 'REJECTED' }]
    await entriesApi.reconcileActiveEntry()
    expect(state.postSubmitRefreshPending.value).toBe(true)
    expect(calls).toEqual(['confirmReturned'])
  })

  it('pending 仍在且非 REJECTED：冻结保持、不重读', async () => {
    const { state, entriesApi, calls } = wired()
    state.activeEntry.value = pendingEntry
    state.postSubmitRefreshPending.value = true
    state.entries.pending = [pendingEntry]
    await entriesApi.reconcileActiveEntry()
    expect(state.postSubmitRefreshPending.value).toBe(true)
    expect(calls).toEqual([])
  })

  it('reloadOpenedForm 时重置表单面并重读', async () => {
    const { state, entriesApi, calls } = wired()
    state.activeEntry.value = pendingEntry
    state.reloadOpenedForm.value = true
    state.entries.pending = [pendingEntry]
    await entriesApi.reconcileActiveEntry()
    expect(calls).toEqual(['reset', 'loadForm'])
    expect(state.reloadOpenedForm.value).toBe(false)
  })
})

describe('openEntry / backToTaskList / returnToPending', () => {
  it('冻结期 openEntry 静默拒绝（旧 :637 行为原样）', async () => {
    const { state, entriesApi, calls } = wired()
    state.postSubmitRefreshPending.value = true
    await expect(entriesApi.openEntry(pendingEntry, 'pending')).resolves.toBe(false)
    expect(calls).toEqual([])
  })

  it('缺考核期条目不可打开', async () => {
    const { entriesApi } = wired()
    await expect(entriesApi.openEntry({ ...pendingEntry, periodKey: '' }, 'pending')).resolves.toBe(
      false
    )
  })

  it('正常打开经守卫后重置并加载', async () => {
    const { state, entriesApi, calls } = wired()
    await expect(entriesApi.openEntry(pendingEntry, 'pending')).resolves.toBe(true)
    expect(state.activeEntry.value?.listKind).toBe('pending')
    expect(calls).toEqual(['reset', 'loadForm'])
  })

  it('returnToPending：单 pending 直接打开，否则回选择器', async () => {
    const { state, entriesApi, calls } = wired()
    state.entries.pending = [pendingEntry]
    await entriesApi.returnToPending()
    expect(state.activeEntry.value?.listKind).toBe('pending')
    expect(calls).toEqual(['reset', 'loadForm'])
    state.entries.pending = []
    state.activeEntry.value = markEntry({ ...pendingEntry, state: 'SUBMITTED' }, 'history')
    await entriesApi.returnToPending()
    expect(state.activeEntry.value).toBeNull()
    expect(calls).toEqual(['reset', 'loadForm', 'reset'])
  })
})
