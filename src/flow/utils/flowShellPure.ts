/**
 * FlowShell 派生计算与滚动辅助纯函数（T-0112 抽离以严守 max-lines <= 400）
 */

import type { FlowActionVisibility, FlowSectionItem, FlowSectionStatusMap } from '../types'

export const DEFAULT_FLOW_ACTIONS: FlowActionVisibility = {
  showSave: false,
  showSubmit: false,
  showFinishProc: false,
  showBackDirect: false,
  showRecall: false,
  showCancel: false,
  showPrint: false
}

export interface FlowMobileProgress {
  label: string
  percent: number
}

/** 构造含内置「您的意见」分节在内的完整导航分节列表与序号 */
export function buildFlowSectionsWithOpinion(
  sections: readonly FlowSectionItem[] | undefined,
  showOpinionBox: boolean
): { allSections: FlowSectionItem[]; opinionSectionNumber: string } {
  const base = sections ? [...sections] : []
  const opinionSectionNumber = String(base.length + 1).padStart(2, '0')
  if (showOpinionBox) {
    base.push({
      id: 'section-opinion',
      number: opinionSectionNumber,
      title: '您的意见'
    })
  }
  return { allSections: base, opinionSectionNumber }
}

/** 计算小屏顶部紧凑填写进度条数据（只读态或无必填追踪时返回 null） */
export function computeFlowMobileProgress(params: {
  isReadonlyMode: boolean
  filledRequired?: number
  totalRequired?: number
  sectionStatus?: FlowSectionStatusMap
  allSections: readonly FlowSectionItem[]
}): FlowMobileProgress | null {
  if (params.isReadonlyMode) return null
  if (
    typeof params.totalRequired === 'number' &&
    Number.isFinite(params.totalRequired) &&
    params.totalRequired > 0
  ) {
    const total = Math.floor(params.totalRequired)
    const filled = Math.min(
      total,
      Math.max(
        0,
        typeof params.filledRequired === 'number' && Number.isFinite(params.filledRequired)
          ? Math.floor(params.filledRequired)
          : 0
      )
    )
    return { label: `${filled} / ${total} 必填`, percent: Math.round((filled / total) * 100) }
  }

  const statusMap = params.sectionStatus
  if (!statusMap || params.allSections.length === 0) return null
  const tracked = params.allSections.filter((sec) => {
    const st = statusMap[sec.id]
    return st === 'done' || st === 'todo'
  })
  if (tracked.length === 0) return null
  const doneCount = tracked.filter((sec) => statusMap[sec.id] === 'done').length
  return {
    label: `${doneCount} / ${tracked.length} 必填`,
    percent: Math.round((doneCount / tracked.length) * 100)
  }
}

/** 平滑滚动至指定流程分节（遵循 prefers-reduced-motion） */
export function scrollToFlowSection(id: string): void {
  if (typeof document === 'undefined') return
  const el = document.getElementById(id)
  if (!el) return
  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
}
