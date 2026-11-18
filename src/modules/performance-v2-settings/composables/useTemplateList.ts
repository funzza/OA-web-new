/**
 * 模板管理列表 composable（T-0041 移植）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue`（只读参照
 * 76d3468578c79a71bf2c14c58f364049fc76109a，1924 行）的列表/筛选/分页/
 * 行可见性/关联员工视图等价改写：Vue 3 无 mixin，周期发现复用
 * performance-shared 的 `usePeriodDiscovery`（settings/templates 归 CONFIG
 * 类，见 periodDiscoveryEntryClass.ts:29）。
 *
 * 行为要点（逐条对应旧实现）：
 * - 权限（旧 :867-877）：canRead=perf:template:read、canWrite=perf:template:save，
 *   进入页面一次性判定；仅 canRead 才加载周期发现；写入口闸门
 *   canWriteSelectedPeriod = canWrite + hasValidPeriod + 周期域事实
 *   selectedPeriodWritable（旧 :766-771）
 * - 列表（旧 :988-1023）：periodType/periodKey/page/pageSize 必带，status 与
 *   staffName 仅非空时附加；listRequestSeq 单调序号丢弃过期响应；失败
 *   fail-closed 清行并置 listError（旧 :1012-1022）
 * - 行可见性（旧 :1472-1489）：rowMoreVisible / rowConfigWriteVisible /
 *   rowNewVersionEnableVisible 三个谓词逐字对齐
 * - 关联员工（旧 :954-978）：staffAssociationView 三态（unavailable/empty/
 *   正常），数据唯一来源是列表响应，无逐行请求、无客户端 join
 * - 冻结期提示（旧 :859-865）：frozenPeriodNewVersionHint
 */
import { computed, reactive, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { usePermission } from '@/core/permission'
import { listTemplates } from '@/api/performance-v2-settings'
import type {
  TemplateListData,
  TemplateListItem,
  TemplateListQuery
} from '@/api/performance-v2-settings'
import { usePeriodDiscovery } from '@/modules/performance-shared'
import type {
  UsePeriodDiscoveryOptions,
  UsePeriodDiscoveryReturn
} from '@/modules/performance-shared'

type RouteLike = UsePeriodDiscoveryOptions['route']
import { formatPeriodLabel, staffAssociationView } from '../models/template-display'

export { formatPeriodLabel, staffAssociationView }
export type { StaffAssociationView } from '../models/template-display'

/** 行可见性谓词的读取面（列表行投影） */
export interface TemplateRowView {
  status?: string
  currentDraftVersion?: number | null
}

/** 列表 api 注入面（签名同 @/api/performance-v2-settings 的 listTemplates） */
export interface TemplateListApi {
  list: (params?: TemplateListQuery) => Promise<TemplateListData>
}

/** 注入选项 */
export interface UseTemplateListOptions {
  /** 当前路由（页面传 useRoute()；settings/templates → CONFIG 类） */
  route?: RouteLike | null
  /** 列表 api 注入（缺省绑定 @/api/performance-v2-settings） */
  api?: TemplateListApi
  /** 周期发现请求函数（业务页注入自身 api 模块的 discoverPeriods） */
  discoverPeriods: UsePeriodDiscoveryOptions['discover']
  /** 周期选中变更回调（旧 onPeriodChanged） */
  onPeriodChanged?: () => void
}

/** useTemplateList 返回面 */
export interface UseTemplateListReturn {
  /** 周期发现/选择面（usePeriodDiscovery 原样透出） */
  period: UsePeriodDiscoveryReturn
  /** 页面读权限（perf:template:read；旧 :869） */
  canRead: Ref<boolean>
  /** 页面写权限（perf:template:save；旧 :870） */
  canWrite: Ref<boolean>
  /** 写入口闸门：平台授权 + 已选发现周期 + 周期域事实可写（旧 :766-771） */
  canWriteSelectedPeriod: ComputedRef<boolean>
  /** 列表行（旧 data.templates） */
  items: Ref<TemplateListItem[]>
  /** 列表加载中（旧 data.listLoading） */
  listLoading: Ref<boolean>
  /** 列表失败文案（旧 data.listError；fail-closed 时清空行） */
  listError: Ref<string | null>
  /** 筛选（旧 data.filters；reactive 使筛选值可回显；姓名搜索 trim 后生效） */
  filters: { status: string; staffName: string }
  /** 服务端分页（旧 data.pagination；reactive 使翻页后可回显） */
  pagination: { current: number; pageSize: number; total: number }
  /** 冻结期提示（旧 frozenPeriodNewVersionHint） */
  frozenPeriodNewVersionHint: ComputedRef<boolean>
  /** 按当前周期/筛选/分页加载列表（旧 loadTemplates，含 hasValidPeriod 守卫） */
  loadTemplates(): void
  /**
   * 状态筛选变化：写入筛选值（空串=全部状态）→ 重置页码 → 重载
   * （旧 v-model="filters.status" 写入 + handleFilterChange :929-932）
   */
  handleFilterChange(status?: string): void
  /**
   * 姓名搜索框实时回显：只写过滤器值、不重载（旧 v-model="filters.staffName"
   * 语义；旧 :99-110 只有 Enter/clear/搜索按钮才触发 handleStaffNameSearch）
   */
  updateStaffNameFilter(value: string): void
  /** 关联员工姓名搜索：trim 后重置分页重载（旧 handleStaffNameSearch :933-943） */
  handleStaffNameSearch(value?: string): void
  /** 翻页（旧 handleCurrentChange） */
  handleCurrentChange(page: number): void
  /** 页大小变化：重置页码并重载（旧 handleSizeChange） */
  handleSizeChange(size: number): void
  /** 周期切换：清空行/总数/页码/错误后重载（旧 onPeriodChanged） */
  resetForPeriodChange(): void
  /** 当前周期定位参数（旧 getPeriodParams()） */
  getPeriodParams(): { periodType: string; periodKey: string } | null
  /** ENABLED 行「更多」菜单可见性（旧 rowMoreVisible） */
  rowMoreVisible(row: TemplateRowView | null | undefined): boolean
  /** ENABLED 行「编辑/停用」可见性（旧 rowConfigWriteVisible） */
  rowConfigWriteVisible(row: TemplateRowView | null | undefined): boolean
  /** ENABLED 行「启用新版本」可见性（旧 rowNewVersionEnableVisible） */
  rowNewVersionEnableVisible(row: TemplateRowView | null | undefined): boolean
}

/** 模板列表失败兜底文案（旧 :1019） */
const LIST_ERROR_MESSAGE = '模板列表加载失败，请点击重试'

export function useTemplateList(options: UseTemplateListOptions): UseTemplateListReturn {
  const { hasPermission } = usePermission()
  const listApi: TemplateListApi = options.api || { list: listTemplates }

  const canRead = ref(hasPermission('perf:template:read'))
  const canWrite = ref(hasPermission('perf:template:save'))
  const items = ref<TemplateListItem[]>([])
  const listLoading = ref(false)
  const listError = ref<string | null>(null)
  // 筛选与分页必须是 reactive：普通对象的字段变更不会驱动子组件 prop 更新，
  // 筛选值与分页 current 因此无法回显（旧页面 v-model 直写 data 字段）
  const filters = reactive({ status: '', staffName: '' })
  const pagination = reactive({ current: 1, pageSize: 20, total: 0 })

  /** 单调请求身份：只有最新请求的响应可以落地（旧 listRequestSeq） */
  let listRequestSeq = 0

  const period = usePeriodDiscovery({
    discover: options.discoverPeriods,
    route: options.route ?? null,
    onPeriodChanged: () => {
      resetForPeriodChange()
      options.onPeriodChanged?.()
    }
  })
  // selectedPeriod 是 reactive 普通对象（T-0038 同口径，无 .value）
  const selectedPeriod = period.selectedPeriod

  // 旧 Templates.vue:874-876 created：仅 canRead 才加载周期发现。
  // 失败已由共享层写入 periodDiscovery.error 并以 rejection 冒泡，此处兜底
  // 捕获避免未处理拒绝（页面经错误告警 + 重试呈现）。
  if (canRead.value) {
    void period.loadDiscoveredPeriods().catch(() => {
      // 错误态由共享层周期发现持有
    })
  }

  const hasValidPeriod = computed(() =>
    Boolean(selectedPeriod.periodType && selectedPeriod.periodKey)
  )
  const selectedPeriodWritable = computed(() => period.selectedPeriodWritable.value === true)
  const canWriteSelectedPeriod = computed(
    () => canWrite.value && hasValidPeriod.value && selectedPeriodWritable.value
  )

  // 周期首次选中（发现成功）也要加载列表：onPeriodChanged 只在周期**变化**时
  // 触发，首次自动选中不触发，故以 watch 兜底
  watch(hasValidPeriod, (valid) => {
    if (valid && items.value.length === 0 && !listError.value && !listLoading.value) {
      loadTemplates()
    }
  })

  /** 冻结期提示（旧 :859-865） */
  const frozenPeriodNewVersionHint = computed(
    () =>
      canWrite.value &&
      hasValidPeriod.value &&
      !selectedPeriodWritable.value &&
      items.value.some((row) => row.status === 'ENABLED' && Boolean(row.currentDraftVersion))
  )

  function getPeriodParams(): { periodType: string; periodKey: string } | null {
    if (!selectedPeriod.periodType || !selectedPeriod.periodKey) return null
    return { periodType: selectedPeriod.periodType, periodKey: selectedPeriod.periodKey }
  }

  function loadTemplates(): void {
    const params = getPeriodParams()
    if (!params) return
    const seq = (listRequestSeq += 1)
    listLoading.value = true
    listError.value = null
    const request: TemplateListQuery = {
      ...params,
      page: pagination.current,
      pageSize: pagination.pageSize
    }
    if (filters.status) request.status = filters.status
    if (filters.staffName) request.staffName = filters.staffName
    listApi
      .list(request)
      .then((data) => {
        // 丢弃已不是最新请求的响应（周期切换、筛选变化或更新的刷新抢先）
        if (seq !== listRequestSeq) return
        items.value = (data && data.items) || []
        pagination.total = (data && data.total) || 0
        listLoading.value = false
      })
      .catch(() => {
        if (seq !== listRequestSeq) return
        listLoading.value = false
        // fail closed：显式错误态替换表格，陈旧行绝不能在错误周期/状态下被写
        listError.value = LIST_ERROR_MESSAGE
        items.value = []
        pagination.total = 0
      })
  }

  /**
   * 状态筛选变化：写入筛选值（空串=全部状态）→ 重置页码 → 重载。
   * 入参省略时只做重置与重载（保持既有调用面）。
   */
  function handleFilterChange(status?: string): void {
    if (status !== undefined) filters.status = String(status || '')
    pagination.current = 1
    loadTemplates()
  }

  /**
   * 姓名搜索框实时回显（旧 v-model="filters.staffName" 语义）：键入即改
   * 过滤器值但不重载；Enter/清空/搜索按钮才走 handleStaffNameSearch。
   */
  function updateStaffNameFilter(value: string): void {
    filters.staffName = String(value || '')
  }

  /**
   * 关联员工姓名搜索：写入（可选载荷）→ trim（空白输入视为清除，取完整
   * 列表）→ 重置分页 → 重载（旧 handleStaffNameSearch :933-943）。
   */
  function handleStaffNameSearch(value?: string): void {
    if (value !== undefined) filters.staffName = String(value || '')
    filters.staffName = String(filters.staffName || '').trim()
    pagination.current = 1
    loadTemplates()
  }

  function handleCurrentChange(page: number): void {
    pagination.current = page
    loadTemplates()
  }

  function handleSizeChange(size: number): void {
    pagination.pageSize = size
    pagination.current = 1
    loadTemplates()
  }

  /** 新周期从空开始：上一周期的行绝不可在新周期下继续可见/可操作 */
  function resetForPeriodChange(): void {
    items.value = []
    pagination.total = 0
    pagination.current = 1
    listError.value = null
    loadTemplates()
  }

  return {
    period,
    canRead,
    canWrite,
    canWriteSelectedPeriod,
    items,
    listLoading,
    listError,
    filters,
    pagination,
    frozenPeriodNewVersionHint,
    loadTemplates,
    handleFilterChange,
    updateStaffNameFilter,
    handleStaffNameSearch,
    handleCurrentChange,
    handleSizeChange,
    resetForPeriodChange,
    getPeriodParams,
    rowMoreVisible: (row) => canWrite.value && Boolean(row) && row?.status === 'ENABLED',
    rowConfigWriteVisible: (row) =>
      canWriteSelectedPeriod.value && Boolean(row) && row?.status === 'ENABLED',
    rowNewVersionEnableVisible: (row) =>
      canWriteSelectedPeriod.value &&
      Boolean(row) &&
      row?.status === 'ENABLED' &&
      Boolean(row?.currentDraftVersion)
  }
}
