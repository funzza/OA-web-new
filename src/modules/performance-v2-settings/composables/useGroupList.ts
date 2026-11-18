/**
 * 发布组列表 composable（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）的列表段：loadList :1237-1267、状态过滤
 * :1268-1271、分页 :1272-1275、周期切换重置 :1214-1220、当前页组行解析
 * :1199-1203 与重复入组行展开 :1030-1035。API 注入返回新 api 层已解包的
 * 分页 data（旧消费信封 data 字段，形状一致）。
 */
import { computed, reactive, ref } from 'vue'
import { isPermissionError, messageOf, preservedResultOf } from '@/modules/performance-shared'
import type {
  PublicationGroupItem,
  PublicationGroupPageData,
  PublicationGroupQuery
} from '@/api/performance-v2-settings'
import {
  expandDuplicateMemberships,
  parseListChecks,
  type CandidateRow,
  type ListChecksView
} from '../models/publication-group-core'
import { isPresentValue } from '../models/valueGuards'

/** 注入选项 */
export interface UseGroupListOptions {
  /** 列表接口注入（GET /publication-groups） */
  listPublicationGroups: (params: PublicationGroupQuery) => Promise<PublicationGroupPageData>
  /** 当前选中周期（无效期返回 null；loadList fail closed 不发请求） */
  getPeriod: () => { periodType: string; periodKey: string } | null
}

/** useGroupList 返回面（reactive 门面） */
export type GroupListController = ReturnType<typeof useGroupList>

export function useGroupList(options: UseGroupListOptions) {
  const items = ref<PublicationGroupItem[]>([])
  const listLoading = ref(false)
  const listError = ref<string | null>(null)
  const statusFilter = ref('')
  /** 旧 :875 pagination { page:1, pageSize:10, total:0, hasNext:false } */
  const pagination = reactive({ page: 1, pageSize: 10, total: 0, hasNext: false })
  const checks = ref<ListChecksView>(parseListChecks(null))

  /**
   * 列表加载（旧 :1237-1267）。status 过滤非空才携带（旧 :1250）。
   */
  function loadList(): Promise<unknown> {
    const period = options.getPeriod()
    if (!period) return Promise.resolve()
    listLoading.value = true
    listError.value = null
    const params: PublicationGroupQuery = {
      periodType: period.periodType,
      periodKey: period.periodKey,
      page: pagination.page,
      pageSize: pagination.pageSize
    }
    if (statusFilter.value) params.status = statusFilter.value
    return options.listPublicationGroups(params).then(
      (data) => {
        const payload = (data || {}) as PublicationGroupPageData
        items.value = payload.items || []
        pagination.total = payload.total || 0
        pagination.hasNext = payload.hasNext === true
        checks.value = parseListChecks(payload.checks || null)
        listLoading.value = false
        return payload
      },
      (rejection) => {
        listLoading.value = false
        listError.value = isPermissionError(preservedResultOf(rejection))
          ? '无权限读取发布组配置'
          : messageOf(rejection)
        return null
      }
    )
  }

  /** 状态过滤变化：回第 1 页重载（旧 :1268-1271） */
  function handleStatusFilterChange(): void {
    pagination.page = 1
    loadList()
  }

  /** 翻页（旧 :1272-1275） */
  function handlePageChange(newPage: number): void {
    pagination.page = newPage
    loadList()
  }

  /** 周期切换重置：回第 1 页、清状态过滤、重载（旧 onPeriodChanged :1214-1220） */
  function resetForPeriodChange(): void {
    pagination.page = 1
    statusFilter.value = ''
    loadList()
  }

  /** 从当前列表页解析组行（重复入组跳转用，旧 :1199-1203） */
  function groupRowOnPage(groupId: unknown): PublicationGroupItem | null {
    if (!isPresentValue(groupId)) return null
    return (
      items.value.find(function (item) {
        return isPresentValue(item.groupId) && String(item.groupId) === String(groupId)
      }) || null
    )
  }

  /**
   * 重复入组诊断展开为每 (员工, 组) 一行（旧 :1030-1035 + 模型 :363-377）；
   * 组行不在当前页时 row 为 null，模板不渲染编辑动作。
   */
  const duplicateMembershipRows = computed(() =>
    expandDuplicateMemberships(
      checks.value.duplicateMemberships,
      (groupId) => groupRowOnPage(groupId) as unknown
    )
  )

  return reactive({
    items,
    listLoading,
    listError,
    statusFilter,
    pagination,
    checks,
    duplicateMembershipRows,
    loadList,
    handleStatusFilterChange,
    handlePageChange,
    resetForPeriodChange,
    groupRowOnPage
  })
}

/** 候选行视图类型再导出（组件 props 使用） */
export type { CandidateRow }
