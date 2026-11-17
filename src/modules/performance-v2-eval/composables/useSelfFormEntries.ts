/**
 * 员工自评页任务投影 composable（T-0039）
 *
 * 对照旧 `SelfForm.vue` methods 段（:549-689）承接：本人任务加载与竞态守卫、
 * 打开中任务对账（pending/history 迁移、提交后冻结解除、重开表单）、任务
 * 切换守卫（beforePeriodChange）。任务源唯一：GET /forms/me/entries；页面
 * 不调 discover、无周期选择器、绝不从 query/时钟取周期。
 */
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  formatHandlingPeriodLabel,
  isPermissionError,
  pageErrorText
} from '@/modules/performance-shared'
import { listMyFormEntries } from '@/api/performance-v2-eval'
import type { PerfFormValueMap } from '@/api/performance-v2-eval'
import type { SelfFormEntryMeta } from './selfFormEntries'
import {
  findEntryByPeriod,
  isEntriesPayload,
  isOpenableEntry,
  markEntry,
  taskPeriodOf
} from './selfFormEntries'
import { preservedResultOf } from './selfFormModel'
import { SELF_FORM_ERROR_TEXTS, formatDateTime } from './selfFormTexts'
import type { SelfFormState } from './selfFormState'

/** 文档 composable 提供的动作（避免双向依赖，经注入衔接） */
export interface SelfFormDocumentHooks {
  resetFormSurface(): void
  loadForm(options?: { manual?: boolean }): Promise<unknown>
  confirmReturnedTask(): Promise<boolean>
  /** 渲染器实时取值（保存体数据源，commands 使用） */
  collectWorkingFormData(): PerfFormValueMap
  /** 提交成功冻结面（commands 使用） */
  lockSubmittedSurface(): void
  /** 提交成功后的任务重载（旧 loadEntries({reloadOpenedForm:true})，视图注入） */
  reloadOpenedFormEntries(): Promise<unknown>
}

/** 任务投影 composable 动作集 */
export function useSelfFormEntries(state: SelfFormState, doc: SelfFormDocumentHooks) {
  /** 打开中任务的周期身份（旧 activeTaskPeriod，:534-536） */
  function activeTaskPeriod() {
    return taskPeriodOf(state.activeEntry.value)
  }

  function issueTitle(issue: unknown): string {
    const record = issue as { message?: unknown } | null
    if (record && typeof record.message === 'string' && record.message) return record.message
    return '当前有一项任务说明需要查看'
  }

  function issuePeriodLabel(issue: unknown): string {
    if (!isOpenableEntry(issue)) return ''
    return formatHandlingPeriodLabel(issue)
  }

  /** 加载本人任务（旧 loadEntries，:549-581；entries.requestSeq 竞态守卫） */
  function loadEntries(options?: { reloadOpenedForm?: boolean }): Promise<unknown> {
    const seq = ++state.entries.requestSeq
    const reloadOpenedForm = Boolean(options && options.reloadOpenedForm)
    state.entries.loading = true
    state.entries.error = null
    state.reloadOpenedForm.value = reloadOpenedForm
    return listMyFormEntries().then(
      (data) => {
        if (seq !== state.entries.requestSeq) return
        state.entries.loading = false
        if (!isEntriesPayload(data)) {
          state.entries.error = '本人任务响应无效，请稍后重试'
          return
        }
        state.entries.pending = (data.pending as SelfFormEntryMeta[]) || []
        state.entries.history = (data.history as SelfFormEntryMeta[]) || []
        state.entries.issues = data.issues || []
        state.entries.loaded = true
        state.entries.error = null
        return reconcileActiveEntry()
      },
      (error: unknown) => {
        if (seq !== state.entries.requestSeq) return
        state.entries.loading = false
        if (isPermissionError(preservedResultOf(error))) {
          state.entries.error = '无权限读取本人考核任务'
          return
        }
        state.entries.error = pageErrorText(
          preservedResultOf(error),
          SELF_FORM_ERROR_TEXTS,
          '加载本人任务失败，请稍后重试'
        )
      }
    )
  }

  /** 打开中任务对账（旧 reconcileActiveEntry，:582-632） */
  function reconcileActiveEntry(): Promise<unknown> {
    const current = state.activeEntry.value
    const reloadOpenedForm = state.reloadOpenedForm.value
    state.reloadOpenedForm.value = false
    if (current) {
      const period = taskPeriodOf(current)
      const historyItem = findEntryByPeriod(state.entries.history, period)
      const pendingItem = findEntryByPeriod(state.entries.pending, period)
      if (current.listKind === 'pending' && !pendingItem && historyItem) {
        state.activeEntry.value = markEntry(historyItem, 'history')
        state.postSubmitRefreshPending.value = false
        doc.resetFormSurface()
        return doc.loadForm()
      }
      if (pendingItem && current.listKind === 'pending') {
        state.activeEntry.value = markEntry(pendingItem, 'pending')
        if (state.postSubmitRefreshPending.value && pendingItem.state === 'REJECTED') {
          return doc.confirmReturnedTask()
        }
        if (state.postSubmitRefreshPending.value && !reloadOpenedForm) {
          return Promise.resolve()
        }
        if (reloadOpenedForm) {
          doc.resetFormSurface()
          return doc.loadForm()
        }
        return Promise.resolve()
      }
      if (historyItem && current.listKind === 'history') {
        state.activeEntry.value = markEntry(historyItem, 'history')
        state.postSubmitRefreshPending.value = false
        if (reloadOpenedForm) {
          doc.resetFormSurface()
          return doc.loadForm()
        }
        return Promise.resolve()
      }
      state.activeEntry.value = null
      state.postSubmitRefreshPending.value = true
      doc.resetFormSurface()
      return Promise.resolve()
    }
    if (state.entries.pending.length === 1 && isOpenableEntry(state.entries.pending[0])) {
      state.activeEntry.value = markEntry(state.entries.pending[0], 'pending')
      return doc.loadForm()
    }
    return Promise.resolve()
  }

  /** 打开一条任务（旧 openEntry，:633-645；冻结期静默 return false，登记于核对表） */
  function openEntry(entry: SelfFormEntryMeta, listKind?: 'pending' | 'history'): Promise<boolean> {
    const next = markEntry(entry, listKind || (entry && entry.listKind) || 'pending')
    if (!isOpenableEntry(next)) return Promise.resolve(false)
    if (state.postSubmitRefreshPending.value) return Promise.resolve(false)
    return Promise.resolve(beforePeriodChange()).then((allowed) => {
      if (!allowed) return false
      state.postSubmitRefreshPending.value = false
      state.activeEntry.value = next
      doc.resetFormSurface()
      return doc.loadForm().then(() => true)
    })
  }

  /** 返回任务列表（旧 backToTaskList，:646-654） */
  function backToTaskList(): Promise<boolean> {
    return Promise.resolve(beforePeriodChange()).then((allowed) => {
      if (!allowed) return false
      state.activeEntry.value = null
      doc.resetFormSurface()
      return true
    })
  }

  /** 返回待办（旧 returnToPending，:655-663）：pending 恰 1 条直接打开，否则回选择器 */
  function returnToPending(): Promise<boolean> {
    const pending = state.entries.pending
    if (pending.length === 1 && isOpenableEntry(pending[0])) {
      return openEntry(markEntry(pending[0], 'pending'), 'pending')
    }
    state.activeEntry.value = null
    doc.resetFormSurface()
    return Promise.resolve(true)
  }

  /** 切换/返回守卫（旧 beforePeriodChange，:664-689） */
  function beforePeriodChange(): boolean | Promise<boolean> {
    if (state.postSubmitRefreshPending.value) {
      ElMessage.warning('提交已完成，正在读取最新任务，请稍后重试读取')
      return false
    }
    if (state.unknownCommand.value) {
      ElMessage.warning('存在结果未知的命令，请先重试原请求')
      return false
    }
    if (state.saving.value || state.submitting.value) {
      ElMessage.warning('保存或提交处理中，请等待完成后再切换任务')
      return false
    }
    if (state.dirty.value) {
      return ElMessageBox.confirm(
        '当前自评内容尚未保存，切换任务将丢弃未保存的修改，是否继续？',
        '切换任务',
        { confirmButtonText: '丢弃并切换', cancelButtonText: '取消', type: 'warning' }
      ).then(
        () => true,
        () => false
      )
    }
    return true
  }

  return {
    activeTaskPeriod,
    issueTitle,
    issuePeriodLabel,
    loadEntries,
    reconcileActiveEntry,
    openEntry,
    backToTaskList,
    returnToPending,
    beforePeriodChange,
    formatDateTime
  }
}
