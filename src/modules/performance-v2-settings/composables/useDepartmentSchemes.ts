/**
 * 部门考核系数方案列表 composable（T-0038 G2 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/DepartmentSchemes.vue`（只读参照
 * 基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）的周期选择/列表
 * 加载/筛选/分页管道等价改写，并按任务卡要求修复两项旧部门页纯前端缺陷
 * （D17 授权，详见 docs/checklists/fragments-t0038/G2.md 差异汇总）：
 * - 切周期不清旧行：旧 DepartmentSchemes.vue:268 仅重置页码后重载，上一
 *   周期的行在请求在途期间继续展示——对照旧 PersonalSchemes.vue:330-340
 *   补齐清行/清总数/清响应周期快照；
 * - listDepartmentSchemes 无迟到响应守卫：旧 DepartmentSchemes.vue:272-289
 *   then/catch 均无 seq/周期校验，慢响应会把上一周期的行写进当前周期——
 *   对照旧 PersonalSchemes.vue:238-239/345-347/380-403 补齐 listRequestSeq
 *   与周期快照双重守卫（成功拒收迟到行；失败仅清非本周期的残留行）。
 *
 * 周期发现复用 performance-shared 的 usePeriodDiscovery（options.discover
 * 注入本模块 discoverPeriods；settings/department-schemes 归 CONFIG 类，
 * 见 periodDiscoveryEntryClass.ts:27-36）；接口经 options.api 可注入
 * （单测 mock），缺省绑定 @/api/performance-v2-settings。
 */
import { computed, reactive, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { discoverPeriods, listDepartmentSchemes } from '@/api/performance-v2-settings'
import type {
  PeriodRef,
  SchemePageData,
  SchemeQuery,
  SchemeRecord
} from '@/api/performance-v2-settings'
import { usePeriodDiscovery } from '@/modules/performance-shared'
import type {
  UsePeriodDiscoveryOptions,
  UsePeriodDiscoveryReturn
} from '@/modules/performance-shared'
import { pickNonEmptyId } from '../models/valueGuards'

type RouteLike = UsePeriodDiscoveryOptions['route']

/** 列表 api 注入面（单测可替换为 spy） */
export interface DepartmentSchemesApi {
  list: (params?: SchemeQuery) => Promise<SchemePageData>
}

/** 注入选项 */
export interface UseDepartmentSchemesOptions {
  /** 当前路由（页面传 useRoute()；settings/department-schemes → CONFIG） */
  route?: RouteLike | null
  /** 列表 api 注入（缺省绑定 @/api/performance-v2-settings） */
  api?: DepartmentSchemesApi
  /** 切周期清行后的页面副作用（对照旧 PersonalSchemes.vue:338 关闭详情抽屉） */
  onPeriodSwitchCleanup?: () => void
}

/** useDepartmentSchemes 返回面（显式类型，兼容 vue-tsc -b 声明产出） */
export interface UseDepartmentSchemesReturn {
  /** 周期发现/选择面（usePeriodDiscovery 原样透出） */
  period: UsePeriodDiscoveryReturn
  /** 详情/编辑弹窗的周期参数（旧页面 props.period = selectedPeriod） */
  detailPeriod: ComputedRef<PeriodRef>
  /** 方案列表行（旧 data.schemes） */
  schemes: Ref<SchemeRecord[]>
  /** 列表加载中（旧 data.listLoading） */
  listLoading: Ref<boolean>
  /** 状态筛选（旧 data.filters.status） */
  filters: { status: string }
  /** 分页状态（旧 data.pagination） */
  pagination: { current: number; pageSize: number; total: number }
  /** 按当前周期/筛选/分页加载列表（旧 loadSchemes，含守卫） */
  loadSchemes: () => void
  /** 状态筛选变化：重置页码并重载（旧 handleFilterChange） */
  handleFilterChange: () => void
  /** 页大小变化（旧 handleSizeChange） */
  handleSizeChange: (size: number) => void
  /** 翻页（旧 handleCurrentChange） */
  handleCurrentChange: (page: number) => void
}

/** 周期展示文案（旧 DepartmentSchemes.vue:250-255 等三页同构收口，文案逐字一致） */
export function formatPeriodLabel(
  period: { periodType?: string | null; periodKey?: string | null } | null | undefined
): string {
  if (!period) return ''
  if (period.periodType === 'MONTHLY') return period.periodKey + ' (月度)'
  if (period.periodType === 'QUARTERLY') return period.periodKey + ' (季度)'
  return period.periodKey || ''
}

/** 方案状态 tag 类型（旧 DepartmentSchemes.vue:256-257 同构收口） */
export type SchemeStatusTagType = 'success' | 'warning' | 'danger' | 'info'

/** 方案状态 → el-tag type（旧 DepartmentSchemes.vue:256-257 同构收口） */
export function getStatusType(status?: string | null): SchemeStatusTagType {
  const map: Record<string, SchemeStatusTagType> = {
    DRAFT: 'warning',
    ENABLED: 'success',
    DISABLED: 'danger',
    DELETED: 'info'
  }
  return map[status || ''] || 'info'
}

/** 方案状态 → 中文标签（旧 DepartmentSchemes.vue:259-260 同构收口） */
export function getStatusLabel(status?: string | null): string {
  const map: Record<string, string> = {
    DRAFT: '草稿',
    ENABLED: '已启用',
    DISABLED: '已停用',
    DELETED: '已删除'
  }
  return map[status || ''] || status || ''
}

/** 表格默认槽位行（Element Plus DefaultRow）与方案行的公共入参形状 */
export type SchemeRowLike = SchemeRecord

/** 行/详情资源的根 id 字段（后端 PerformanceV2SchemeResource.java:19 schemeId） */
export function recordSchemeId(record: SchemeRowLike): string | number {
  return pickNonEmptyId(record.schemeId, record.id) ?? ''
}

/**
 * 方案列表行 → 生命周期 composable 的记录形状（旧页面直接读
 * row.schemeId/name/rootVersion，字段名与后端
 * PerformanceV2SchemeResource.java:19-29 一致）。
 */
export function toLifecycleRecord(row: SchemeRowLike): {
  schemeId: string | number
  name: string
  rootVersion: number | null | undefined
} {
  return {
    schemeId: recordSchemeId(row),
    name: String(row.name ?? ''),
    rootVersion: row.rootVersion
  }
}

/**
 * 部门考核系数方案列表管道（周期发现 + 列表加载守卫）。
 */
export function useDepartmentSchemes(
  options: UseDepartmentSchemesOptions = {}
): UseDepartmentSchemesReturn {
  const listApi = options.api || { list: listDepartmentSchemes }

  // —— 列表状态（旧 DepartmentSchemes.vue:201-204 data）
  const schemes = ref<SchemeRecord[]>([])
  const listLoading = ref(false)
  const filters = reactive({ status: '' })
  const pagination = reactive({ current: 1, pageSize: 20, total: 0 })

  // —— 迟到响应守卫（缺陷修复：口径同旧 PersonalSchemes.vue:238-239）
  let listRequestSeq = 0
  let schemesPeriod: PeriodRef | null = null

  /** 周期身份相等判定（旧 PersonalSchemes.vue:341-344 samePeriod） */
  function samePeriod(
    left: PeriodRef | null | undefined,
    right: PeriodRef | null | undefined
  ): boolean {
    if (!left || !right) return false
    return left.periodType === right.periodType && left.periodKey === right.periodKey
  }

  /** 响应接受判定（缺陷修复：seq 最新 且 请求周期仍为当前选中周期） */
  function acceptListResponse(seq: number, requestPeriod: PeriodRef): boolean {
    const selected: PeriodRef = {
      periodType: period.selectedPeriod.periodType || '',
      periodKey: period.selectedPeriod.periodKey || ''
    }
    return seq === listRequestSeq && samePeriod(requestPeriod, selected)
  }

  /** 按当前周期/筛选/分页加载列表（旧 DepartmentSchemes.vue:272-289 + 守卫） */
  function loadSchemes(): void {
    if (!period.hasValidPeriod.value) return
    const requestPeriod: PeriodRef = {
      periodType: period.selectedPeriod.periodType as string,
      periodKey: period.selectedPeriod.periodKey as string
    }
    const seq = listRequestSeq + 1
    listRequestSeq = seq
    listLoading.value = true
    const base = period.getPeriodParams()
    const params: SchemeQuery = {
      page: pagination.current,
      pageSize: pagination.pageSize
    }
    if (base.periodType && base.periodKey) {
      params.periodType = base.periodType
      params.periodKey = base.periodKey
    }
    if (filters.status) params.status = filters.status
    listApi.list(params).then(
      function (data) {
        // 迟到响应拒收：慢响应绝不覆盖已切换周期的展示（缺陷修复）
        if (!acceptListResponse(seq, requestPeriod)) return
        schemes.value = data.items || []
        pagination.total = data.total || 0
        schemesPeriod = { periodType: requestPeriod.periodType, periodKey: requestPeriod.periodKey }
        listLoading.value = false
      },
      function () {
        // 普通读：全局拦截器已提示一次后端 message，本页不重复提示；
        // 迟到失败静默丢弃（对照旧 PersonalSchemes.vue:391-403）
        if (!acceptListResponse(seq, requestPeriod)) return
        if (!samePeriod(schemesPeriod, requestPeriod)) {
          schemes.value = []
          pagination.total = 0
          schemesPeriod = null
        }
        listLoading.value = false
      }
    )
  }

  /**
   * 周期切换回调（缺陷修复：对照旧 PersonalSchemes.vue:330-340 补齐清行，
   * 旧 DepartmentSchemes.vue:268 仅 `this.pagination.current = 1; this.loadSchemes()`）。
   */
  function handlePeriodChanged(): void {
    pagination.current = 1
    schemes.value = []
    pagination.total = 0
    schemesPeriod = null
    options.onPeriodSwitchCleanup?.()
    loadSchemes()
  }

  /** 状态筛选变化（旧 DepartmentSchemes.vue:269） */
  function handleFilterChange(): void {
    pagination.current = 1
    loadSchemes()
  }

  /** 页大小变化（旧 DepartmentSchemes.vue:270） */
  function handleSizeChange(size: number): void {
    pagination.pageSize = size
    pagination.current = 1
    loadSchemes()
  }

  /** 翻页（旧 DepartmentSchemes.vue:271） */
  function handleCurrentChange(page: number): void {
    pagination.current = page
    loadSchemes()
  }

  const period = usePeriodDiscovery({
    discover: discoverPeriods,
    route: options.route ?? null,
    onPeriodChanged: handlePeriodChanged
  })

  /** 详情/编辑弹窗的周期参数（旧页面 props.period = selectedPeriod） */
  const detailPeriod = computed<PeriodRef>(() => ({
    periodType: period.selectedPeriod.periodType || '',
    periodKey: period.selectedPeriod.periodKey || ''
  }))

  return {
    period,
    detailPeriod,
    schemes,
    listLoading,
    filters,
    pagination,
    loadSchemes,
    handleFilterChange,
    handleSizeChange,
    handleCurrentChange
  }
}
