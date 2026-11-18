/**
 * 员工考核设置列表 composable（T-0038 G4 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigs.vue`（只读参照
 * 基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a，1049 行）script 的
 * 列表加载/筛选分页/批量提交管道等价改写；周期发现复用 performance-shared
 * 的 usePeriodDiscovery（options.discover 注入本模块 discoverPeriods，
 * settings/employees 归 CONFIG 类，见 periodDiscoveryEntryClass.ts:27-36）。
 *
 * 行为要点（逐条对应旧实现）：
 * - 权限（旧 :486-494）：canRead=perf:empcfg:read、canWrite=perf:empcfg:save，
 *   进入页面时一次性判定；仅 canRead 才加载周期发现；写入口闸门
 *   canWriteSelectedPeriod = canWrite + hasValidPeriod + 周期域事实
 *   selectedPeriodWritable（旧 :458-464）；
 * - 列表（旧 :546-591）：periodType/periodKey/page/pageSize 必带，status 与
 *   staffName 仅非空时附加（staffName 为旧页面运行时附加参数，见 G4.md
 *   差异汇总 10）；isPermissionError → readPermissionDenied 面板，否则
 *   loadError = messageOf；summary 按**当前页**行 readiness 统计；
 * - 批量（旧 :823-921）：buildBatchPatch 前置校验（模板/方案值必须为
 *   normalizeEnabledVersionId 判 OK 的周期 enabledVersionId，发布组非空）→
 *   $confirm → operations = 已选行 map(staffId, patch, expectedVersion:
 *   row.version) → buildBatchPayload（版本单独归 expectedVersionByStaffId
 *   映射）→ 幂等键一次生成随 Idempotency-Key 发送 → 全成全败分流：
 *   committed===false 或 PERF_BATCH_VALIDATION_FAILED 且 details 非空 →
 *   batchErrors 全批展示（弹窗不关），否则关弹窗 + 成功提示 + 重载列表；
 * - 批量选项的加载/拦截在 BatchConfigDialog 内经地基
 *   PaginatedOptionSelect + useOptionList 承接（旧 :701-821）。
 *
 * 接口适配：接口经 options.api 可注入（单测 spy），缺省绑定
 * @/api/performance-v2-settings；新 api 层 resolve 解包后的 data（旧页面
 * 读 envelope.data，行为等价）；批量载荷 buildBatchPayload 产物经一处类型
 * 断言对齐 EmployeeBatchBody（同一 wire 形状的两个类型面，见 BatchOperation
 * 与 EmployeeBatchOperation 注释）。
 */
import { computed, reactive, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { usePermission } from '@/core/permission'
import {
  batchEmployeeConfigs,
  discoverPeriods,
  generateIdempotencyKey,
  listEmployeeConfigs
} from '@/api/performance-v2-settings'
import type {
  EmployeeBatchBody,
  EmployeeBatchData,
  EmployeeBatchErrorWire,
  EmployeeConfigAggregate,
  EmployeeConfigListQuery,
  EmployeeConfigPageData,
  EmployeeConfigSummary,
  OaId
} from '@/api/performance-v2-settings'
import {
  isPermissionError,
  messageOf,
  reasonOf,
  validationDetailsOf
} from '@/modules/performance-shared'
import { usePeriodDiscovery } from '@/modules/performance-shared'
import type {
  UsePeriodDiscoveryOptions,
  UsePeriodDiscoveryReturn
} from '@/modules/performance-shared'

type RouteLike = UsePeriodDiscoveryOptions['route']
import { buildBatchPayload } from '../models/employee-config-validation'
import type { BatchOperation } from '../models/employee-config-validation'
import { normalizeEnabledVersionId } from '../models/template-scheme-options'

/** 批量操作类型（旧 :266-271 四选项） */
export type BatchOperationType = 'template' | 'personalScheme' | 'publisherGroup' | 'enabled'

/** 批量弹窗表单值（旧 data.batchForm :429-435；enabled 默认 true） */
export interface BatchConfigForm {
  operationType: BatchOperationType
  templateId: unknown
  personalSchemeId: unknown
  publisherGroupId: unknown
  enabled: boolean
}

/** buildBatchPatch 结果：ok 为 false 时 warning 为前置校验文案（不发确认框） */
export interface BatchPatchResult {
  ok: boolean
  patch: Partial<EmployeeConfigAggregate>
  warning: string
}

/** 批量校验失败展示行（旧 :901-903/:914-916 映射形状） */
export interface BatchErrorItem {
  staffId?: OaId
  staffName?: string
  code?: string
  reason?: string
}

/** 提示注入面（结构兼容 ElMessage，便于单测 spy） */
export interface EmployeeConfigsMessager {
  success(message: string): void
  warning(message: string): void
  error(message: string): void
}

/** 确认弹窗配置项 */
export interface EmployeeConfigsConfirmOptions {
  confirmButtonText?: string
  cancelButtonText?: string
  type?: 'warning' | 'info' | 'success' | 'error'
}

/** 确认弹窗注入面（结构兼容 ElMessageBox.confirm，便于单测 spy） */
export type EmployeeConfigsConfirm = (
  message: string,
  title: string,
  options?: EmployeeConfigsConfirmOptions
) => Promise<unknown>

/** 列表与批量 api 注入面（签名同 @/api/performance-v2-settings 对应函数） */
export interface EmployeeConfigsApi {
  list: (params: EmployeeConfigListQuery) => Promise<EmployeeConfigPageData>
  batch: (body: EmployeeBatchBody, idempotencyKey?: string) => Promise<EmployeeBatchData>
}

/** 注入选项 */
export interface UseEmployeeConfigsOptions {
  /** 当前路由（页面传 useRoute()；settings/employees → CONFIG 类） */
  route?: RouteLike | null
  /** 列表与批量 api 注入（缺省绑定 @/api/performance-v2-settings） */
  api?: EmployeeConfigsApi
  /** 确认弹窗（缺省 ElMessageBox.confirm；单测注入 spy） */
  confirm?: EmployeeConfigsConfirm
  /** 提示（缺省 ElMessage；单测注入 spy） */
  message?: EmployeeConfigsMessager
  /** 幂等键生成注入（缺省 api 层 generateIdempotencyKey） */
  generateIdempotencyKey?: () => string
}

/** useEmployeeConfigs 返回面 */
export interface UseEmployeeConfigsReturn {
  /** 周期发现/选择面（usePeriodDiscovery 原样透出） */
  period: UsePeriodDiscoveryReturn
  /** 页面读权限（perf:empcfg:read；进入页面一次性判定，旧 :487） */
  canRead: Ref<boolean>
  /** 页面写权限（perf:empcfg:save；进入页面一次性判定，旧 :488） */
  canWrite: Ref<boolean>
  /** 写入口闸门：平台授权 + 已选发现周期 + 周期域事实可写（旧 :458-464） */
  canWriteSelectedPeriod: ComputedRef<boolean>
  /** 列表行（旧 data.items） */
  items: Ref<EmployeeConfigSummary[]>
  /** 列表加载中（旧 data.listLoading） */
  listLoading: Ref<boolean>
  /** 列表加载失败文案（旧 data.loadError） */
  loadError: Ref<string | null>
  /** 数据范围拒绝面板（旧 data.readPermissionDenied） */
  readPermissionDenied: Ref<boolean>
  /** 筛选（旧 data.filters；周期切换时重置） */
  filters: { status: string; staffKeyword: string }
  /** 服务端分页（旧 data.pagination 去死字段 hasNext，见 G4.md 差异汇总 2） */
  pagination: { page: number; pageSize: number; total: number }
  /** 本页口径汇总（旧 data.summaryCounts） */
  summaryCounts: { ready: number; incomplete: number }
  /** 已选行（旧 data.selectedRows） */
  selectedRows: Ref<EmployeeConfigSummary[]>
  /** 批量弹窗可见性（旧 data.batchDialogVisible） */
  batchDialogVisible: Ref<boolean>
  /** 批量弹窗重建 key（等价旧 openBatchDialog 的全新选项态 + token 失效，见 G4.md 差异汇总 3） */
  batchDialogKey: Ref<number>
  /** 批量提交中（旧 data.batchSaving） */
  batchSaving: Ref<boolean>
  /** 批量校验失败展示行（旧 data.batchErrors；全成全败） */
  batchErrors: Ref<BatchErrorItem[]>
  /** 按当前周期/筛选/分页加载列表（旧 loadList，含 hasValidPeriod 与迟到响应守卫） */
  loadList(): void
  /** 筛选/翻页变化：重置页码并重载（旧 handleFilterChange） */
  handleFilterChange(): void
  /** 翻页（旧 handlePageChange） */
  handlePageChange(page: number): void
  /** 页大小变化：重置页码并重载（旧 handlePageSizeChange） */
  handlePageSizeChange(size: number): void
  /** 周期切换：重置筛选与页码并重载（旧 onPeriodChanged :518-524） */
  resetForPeriodChange(): void
  /** 选择变化（旧 handleSelectionChange） */
  handleSelectionChange(selection: EmployeeConfigSummary[]): void
  /** 打开批量弹窗：清错误 + 递增重建 key（旧 openBatchDialog :687-719 的页面侧） */
  openBatchDialog(): void
  /** 当前选中周期（调用点均在 hasValidPeriod 守卫内；弹窗选项与批量载荷共用） */
  currentSelectedPeriod(): { periodType: string; periodKey: string }
  /** 弹窗确认入口：确认框 → 批量提交管道（旧 submitBatch 确认后的 :861-867） */
  submitBatch(patch: Partial<EmployeeConfigAggregate>): void
  /** 行操作文案（旧 rowActionLabel :676-679） */
  rowActionLabel(row: EmployeeConfigSummary | null | undefined): string
}

/**
 * 构建批量 patch 并做提交前置校验（旧 submitBatch :823-858）。模板/方案值
 * 必须是可选行提交的周期 enabledVersionId（冻结绑定 SPEC）："加载更多"伪
 * 值、禁用行哨兵或其他非正整数形态在此拒绝；发布组非空；启用直接通过。
 * default 分支照旧承接为空 patch（正常 UI 下不可达，旧 :856-857 原样）。
 */
export function buildBatchPatch(form: BatchConfigForm): BatchPatchResult {
  switch (form.operationType) {
    case 'template':
      if (normalizeEnabledVersionId(form.templateId).kind !== 'OK') {
        return { ok: false, patch: {}, warning: '请选择本期可用的模板' }
      }
      // OK 判定已保证正整数 number 形态；patch 提交原值（旧 :837 原样保留）
      return { ok: true, patch: { templateId: form.templateId as number }, warning: '' }
    case 'personalScheme':
      if (normalizeEnabledVersionId(form.personalSchemeId).kind !== 'OK') {
        return { ok: false, patch: {}, warning: '请选择本期可用的个人方案' }
      }
      return { ok: true, patch: { personalSchemeId: form.personalSchemeId as number }, warning: '' }
    case 'publisherGroup':
      if (!form.publisherGroupId) {
        return { ok: false, patch: {}, warning: '请选择发布组' }
      }
      return {
        ok: true,
        patch: { publisherGroupId: form.publisherGroupId as string | number },
        warning: ''
      }
    case 'enabled':
      return { ok: true, patch: { enabled: form.enabled }, warning: '' }
    default:
      return { ok: true, patch: {}, warning: '' }
  }
}

/** 周期展示文案（旧 EmployeeConfigs.vue:497-502：月度/季度 + 空格 + periodKey） */
export function formatPeriodLabel(
  period: { periodType?: string | null; periodKey?: string | null } | null | undefined
): string {
  if (!period) return ''
  const typeLabel = period.periodType === 'MONTHLY' ? '月度' : '季度'
  return typeLabel + ' ' + period.periodKey
}

/** 提取并校验单条批量错误行（兼容 EmployeeBatchErrorWire 与异常 details unknown[]） */
function toBatchErrorItem(item: EmployeeBatchErrorWire | unknown): BatchErrorItem {
  if (!item || typeof item !== 'object') return {}
  const staffId =
    'staffId' in item && (typeof item.staffId === 'number' || typeof item.staffId === 'string')
      ? item.staffId
      : undefined
  const staffName =
    'staffName' in item && typeof item.staffName === 'string' ? item.staffName : undefined
  const code = 'code' in item && typeof item.code === 'string' ? item.code : undefined
  const reason = 'reason' in item && typeof item.reason === 'string' ? item.reason : undefined
  const message = 'message' in item && typeof item.message === 'string' ? item.message : undefined
  return {
    staffId,
    staffName,
    code,
    reason: reason || message
  }
}

/** 批量失败行归一（旧 :901-903 与 :914-916：reason 优先、message 兜底） */
function mapBatchErrors(list: ReadonlyArray<EmployeeBatchErrorWire | unknown>): BatchErrorItem[] {
  return list.map(toBatchErrorItem)
}

/**
 * 员工考核设置列表状态与批量提交管道。
 */
export function useEmployeeConfigs(options: UseEmployeeConfigsOptions): UseEmployeeConfigsReturn {
  const api = options.api || {
    list: listEmployeeConfigs,
    batch: batchEmployeeConfigs
  }
  const confirmFn: EmployeeConfigsConfirm =
    options.confirm ||
    ((message, title, confirmOpts) => ElMessageBox.confirm(message, title, confirmOpts))
  const messager: EmployeeConfigsMessager = options.message || {
    success: (msg) => {
      ElMessage.success(msg)
    },
    warning: (msg) => {
      ElMessage.warning(msg)
    },
    error: (msg) => {
      ElMessage.error(msg)
    }
  }
  const generateKey = options.generateIdempotencyKey || generateIdempotencyKey

  // ===== 权限（旧 :486-494 created 一次性判定） =====
  const { hasPermission } = usePermission()
  const canRead = ref(hasPermission('perf:empcfg:read'))
  const canWrite = ref(hasPermission('perf:empcfg:save'))

  // ===== 列表状态（旧 :399-422 data，死字段 hasNext 不迁移） =====
  const listLoading = ref(false)
  const loadError = ref<string | null>(null)
  const readPermissionDenied = ref(false)
  const items = ref<EmployeeConfigSummary[]>([])
  const filters = reactive({ status: '', staffKeyword: '' })
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const summaryCounts = reactive({ ready: 0, incomplete: 0 })

  // ===== 批量状态（旧 :424-444 data 的页面侧） =====
  const selectedRows = ref<EmployeeConfigSummary[]>([])
  const batchDialogVisible = ref(false)
  const batchDialogKey = ref(0)
  const batchSaving = ref(false)
  const batchErrors = ref<BatchErrorItem[]>([])

  // ===== 周期变更联动（旧 onPeriodChanged :518-524；loadList 为函数声明
  // 提升，此处先引用后定义安全） =====
  function resetForPeriodChange(): void {
    filters.status = ''
    filters.staffKeyword = ''
    pagination.page = 1
    loadList()
  }

  const period = usePeriodDiscovery({
    discover: discoverPeriods,
    route: options.route ?? null,
    onPeriodChanged: resetForPeriodChange
  })
  const { selectedPeriod } = period

  /** 当前选中周期（hasValidPeriod 守卫内调用） */
  function currentSelectedPeriod(): { periodType: string; periodKey: string } {
    return {
      periodType: selectedPeriod.periodType as string,
      periodKey: selectedPeriod.periodKey as string
    }
  }

  const canWriteSelectedPeriod = computed(
    () => canWrite.value && period.hasValidPeriod.value && period.selectedPeriodWritable.value
  )

  // ===== 列表加载（旧 loadList :546-591） =====
  // 迟到响应守卫（LI-135）：序号自增 + 请求周期快照双校验，口径同
  // usePersonalSchemes 的 acceptSchemeListResponse 与 useDepartmentSchemes
  // 的 acceptListResponse——周期切换、筛选、翻页触发的重载均令更早发出的
  // 请求过期，其慢响应不得回写当前列表。
  let listRequestSeq = 0

  /** 响应接受判定：序号为最新且请求周期仍为当前选中周期 */
  function acceptListResponse(
    seq: number,
    requestPeriod: { periodType: string; periodKey: string }
  ): boolean {
    const selected = {
      periodType: selectedPeriod.periodType || '',
      periodKey: selectedPeriod.periodKey || ''
    }
    return (
      seq === listRequestSeq &&
      selected.periodType === requestPeriod.periodType &&
      selected.periodKey === requestPeriod.periodKey
    )
  }

  function loadList(): void {
    if (!period.hasValidPeriod.value) return

    const current = currentSelectedPeriod()
    // 请求序号自增：本次请求之后的任何重载都令本次响应过期（LI-135）
    const seq = listRequestSeq + 1
    listRequestSeq = seq
    listLoading.value = true
    loadError.value = null
    readPermissionDenied.value = false

    // staffName 对齐后端 PerformanceV2EmployeeConfigController.listConfigs
    const params: EmployeeConfigListQuery = {
      periodType: current.periodType,
      periodKey: current.periodKey,
      page: pagination.page,
      pageSize: pagination.pageSize
    }
    if (filters.status) {
      params.status = filters.status
    }
    if (filters.staffKeyword) {
      params.staffName = filters.staffKeyword
    }

    api
      .list(params)
      .then(function (data) {
        // 迟到响应拒收：慢响应绝不覆盖已切换周期的展示（LI-135）
        if (!acceptListResponse(seq, current)) return
        const pageData = data || ({} as EmployeeConfigPageData)
        items.value = pageData.items || []
        pagination.total = pageData.total || 0

        // 本页口径汇总（旧 :575-582）
        summaryCounts.ready = items.value.filter(function (i) {
          return i.readiness === 'READY'
        }).length
        summaryCounts.incomplete = items.value.filter(function (i) {
          return i.readiness === 'INCOMPLETE'
        }).length

        listLoading.value = false
      })
      .catch(function (error: unknown) {
        // 迟到失败静默丢弃：错误态归属最新一次请求（LI-135）
        if (!acceptListResponse(seq, current)) return
        listLoading.value = false
        if (isPermissionError(error)) {
          readPermissionDenied.value = true
        } else {
          loadError.value = messageOf(error)
        }
      })
  }

  /** 筛选/翻页变化（旧 handleFilterChange :530-533） */
  function handleFilterChange(): void {
    pagination.page = 1
    loadList()
  }

  /** 翻页（旧 handlePageChange :535-538） */
  function handlePageChange(page: number): void {
    pagination.page = page
    loadList()
  }

  /** 页大小变化（旧 handlePageSizeChange :540-544） */
  function handlePageSizeChange(size: number): void {
    pagination.pageSize = size
    pagination.page = 1
    loadList()
  }

  // ===== 批量入口（旧 handleSelectionChange :683-685 / openBatchDialog :687-709） =====
  function handleSelectionChange(selection: EmployeeConfigSummary[]): void {
    selectedRows.value = selection
  }

  function openBatchDialog(): void {
    batchErrors.value = []
    // 旧实现每次打开以全新 createOptionState + 组件级 token 自增废弃上一
    // 弹窗的在途选项响应（:701-709）；本实现递增 key 重建弹窗实例承载同等
    // 语义（表单默认值也随实例初始化，等价旧 :690-696 的 batchForm 重置）。
    batchDialogKey.value += 1
    batchDialogVisible.value = true
  }

  // ===== 批量提交管道（旧 submitBatch 确认后 :861-921） =====
  function submitBatch(patch: Partial<EmployeeConfigAggregate>): void {
    confirmFn(
      '确认对已选 ' +
        selectedRows.value.length +
        ' 名员工执行批量配置？全成全败，任一校验失败则全批不保存。',
      '批量配置确认',
      { type: 'warning' }
    ).then(
      function () {
        doBatchSubmit(patch)
      },
      function () {
        // 取消：静默（旧 :867）
      }
    )
  }

  function doBatchSubmit(patch: Partial<EmployeeConfigAggregate>): void {
    batchSaving.value = true
    batchErrors.value = []

    // 各行乐观锁版本取列表行 version，绝不借用（旧 :880-886）
    const operations: BatchOperation[] = selectedRows.value.map(function (row) {
      return {
        staffId: row.staffId,
        patch: patch,
        expectedVersion: row.version as number
      }
    })

    const current = currentSelectedPeriod()
    const payload = buildBatchPayload(
      { periodType: current.periodType, periodKey: current.periodKey },
      operations
    )

    // 幂等键一次生成（旧 :893）；本次提交内绝不重生成
    const idempotencyKey = generateKey()

    // buildBatchPayload 产物与 EmployeeBatchBody 为同一 wire 形状的两个
    // 类型面（models BatchOperation.patch: unknown vs api patch: Partial<...>）
    api
      .batch(payload as EmployeeBatchBody, idempotencyKey)
      .then(function (data) {
        batchSaving.value = false
        const result = data || ({} as EmployeeBatchData)

        if (result.committed === false) {
          // 批量校验失败：全批未保存，逐行展示（旧 :899-903）
          batchErrors.value = mapBatchErrors(result.errors || [])
        } else {
          batchDialogVisible.value = false
          messager.success('批量配置成功')
          loadList()
        }
      })
      .catch(function (error: unknown) {
        batchSaving.value = false
        // 拒绝态 details 读 error.data.details（旧 :912），共享层
        // validationDetailsOf 同源（periodDiscovery 之外的 resultReasons 面）
        const details = validationDetailsOf(error)
        if (reasonOf(error) === 'PERF_BATCH_VALIDATION_FAILED' && details.length > 0) {
          batchErrors.value = mapBatchErrors(details)
        } else {
          messager.error(messageOf(error))
        }
      })
  }

  /** 行操作文案（旧 rowActionLabel :676-679） */
  function rowActionLabel(row: EmployeeConfigSummary | null | undefined): string {
    if (!canWriteSelectedPeriod.value) return '查看'
    return row && row.readiness === 'INCOMPLETE' ? '配置考核' : '编辑'
  }

  // 仅 canRead 才加载周期发现（旧 :489-493；错误态由模板渲染）
  if (canRead.value) {
    void period.loadDiscoveredPeriods().catch(function () {
      // 错误已写入 periodDiscovery.error
    })
  }

  return {
    period,
    canRead,
    canWrite,
    canWriteSelectedPeriod,
    items,
    listLoading,
    loadError,
    readPermissionDenied,
    filters,
    pagination,
    summaryCounts,
    selectedRows,
    batchDialogVisible,
    batchDialogKey,
    batchSaving,
    batchErrors,
    loadList,
    handleFilterChange,
    handlePageChange,
    handlePageSizeChange,
    resetForPeriodChange,
    handleSelectionChange,
    openBatchDialog,
    currentSelectedPeriod,
    submitBatch,
    rowActionLabel
  }
}
