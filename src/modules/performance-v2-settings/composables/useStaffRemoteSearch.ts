/**
 * 员工考核配置编辑器——考核人远程搜索 composable（T-0038 G5）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * （只读参照 76d3468 基准）的搜索域职责等价改写：
 * - searchStaff（旧 :1277-1298）：GET /staff/base/page（pageSize=20），
 *   空关键词清空候选；staffSearchSeq 单调递增做乱序保护——迟到的旧搜索
 *   响应绝不覆盖新搜索结果；失败时保留旧候选列表、仅结束 loading；
 * - rememberSelectedStaff（旧 :1307-1316）：已提交考核人行按 String(staffId)
 *   缓存，首见姓名定格、后补空姓名，绝不按姓名回填或以裸 id 充当姓名；
 * - staffOptionsView（旧 :733-753）：当前候选在前、已选缓存补后，按
 *   staffId 字符串键合并去重——已提交的行在任意后续搜索/候选刷新后仍
 *   保持可见且值不变。
 *
 * 接口适配：旧页面直接 import @/api/performanceV2/directoryApi 的
 * listStaffCandidates；本 composable 改为必填注入 fetchCandidates，由视图
 * 传入 @/api/performance-v2-settings 的同名函数。
 */
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import type { StaffCandidate, StaffCandidatesData } from '@/api/performance-v2-settings'

/** 候选/已选行的展示视图（staffName 允许空串，展示层兜底"未记录姓名"） */
export interface StaffOptionRow {
  staffId: string | number
  staffName: string
}

/** composable 注入项 */
export interface UseStaffRemoteSearchOptions {
  /** 员工候选分页读取（页面注入 api 模块函数；页面固定传 pageSize=20） */
  fetchCandidates: (params: { staffName: string; pageSize: number }) => Promise<StaffCandidatesData>
}

export function useStaffRemoteSearch(options: UseStaffRemoteSearchOptions): {
  staffOptions: Ref<StaffCandidate[]>
  staffSearchLoading: Ref<boolean>
  staffOptionsView: ComputedRef<StaffOptionRow[]>
  search(keyword: string): void
  rememberSelectedStaff(staffId: unknown, staffName?: string | null): void
  candidateNameOf(staffId: unknown): string
  reset(): void
} {
  /** 当前远程搜索候选行（下拉实时选项列表，旧 :588-591） */
  const staffOptions = ref<StaffCandidate[]>([])
  const staffSearchLoading = ref(false)
  /** 单调搜索序号：旧搜索的迟到响应永不覆盖新搜索（旧 :593-595） */
  let staffSearchSeq = 0
  /** 已提交考核人行缓存，键为 String(staffId)（旧 :596-602） */
  const selectedStaffCache = ref<Record<string, StaffOptionRow>>({})

  /**
   * 远程搜索（旧 :1277-1298）。候选行身份在提交时另行入缓存，
   * 列表整体替换不影响已提交行的展示。
   */
  function search(keyword: string): void {
    if (!keyword || keyword.length < 1) {
      staffOptions.value = []
      return
    }
    const seq = ++staffSearchSeq
    staffSearchLoading.value = true
    options
      .fetchCandidates({ staffName: keyword, pageSize: 20 })
      .then((data) => {
        // 乱序保护：旧搜索的迟到响应不覆盖新搜索的候选列表
        if (seq !== staffSearchSeq) return
        staffOptions.value = (data && data.list) || []
        staffSearchLoading.value = false
      })
      .catch(() => {
        if (seq !== staffSearchSeq) return
        // 失败保持旧候选列表：已提交行经 staffOptionsView 保持显示
        staffSearchLoading.value = false
      })
  }

  /**
   * 记录一次已提交的考核人身份（旧 :1307-1316）。staffId 为空跳过；
   * 首见姓名定格，仅在缓存姓名为空时允许后补——展示名只来自用户真实
   * 选中或服务端快照，绝不按姓名匹配回填。
   */
  function rememberSelectedStaff(staffId: unknown, staffName?: string | null): void {
    if (staffId === null || staffId === undefined || staffId === '') return
    const key = String(staffId)
    const existing = selectedStaffCache.value[key]
    const name = typeof staffName === 'string' ? staffName : ''
    if (!existing) {
      selectedStaffCache.value[key] = { staffId: staffId as string | number, staffName: name }
    } else if (name && !existing.staffName) {
      selectedStaffCache.value[key] = { ...existing, staffName: name }
    }
  }

  /** 当前候选列表中某人候选行的已记录姓名（未在候选中返回空串） */
  function candidateNameOf(staffId: unknown): string {
    const picked = staffOptions.value.find((s) => String(s.staffId) === String(staffId))
    return (picked && picked.staffName) || ''
  }

  /**
   * 合并去重后的选项视图（旧 :733-753）：当前候选在前、已提交缓存补后，
   * String(staffId) 键去重，身份键永不按姓名匹配。
   */
  const staffOptionsView = computed<StaffOptionRow[]>(() => {
    const merged: StaffOptionRow[] = []
    const seen: Record<string, boolean> = {}
    const list = staffOptions.value || []
    for (const row of list) {
      const key = String(row.staffId)
      if (seen[key]) continue
      seen[key] = true
      merged.push({ staffId: row.staffId, staffName: row.staffName || '' })
    }
    for (const key of Object.keys(selectedStaffCache.value)) {
      if (seen[key]) continue
      seen[key] = true
      merged.push(selectedStaffCache.value[key])
    }
    return merged
  })

  /** 整体重置（动态路由参数变化时由视图调用） */
  function reset(): void {
    staffOptions.value = []
    staffSearchLoading.value = false
    selectedStaffCache.value = {}
  }

  return {
    staffOptions,
    staffSearchLoading,
    staffOptionsView,
    search,
    rememberSelectedStaff,
    candidateNameOf,
    reset
  }
}
