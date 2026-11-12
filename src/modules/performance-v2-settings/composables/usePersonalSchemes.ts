/**
 * 个人考核系数方案列表页 composable（T-0038 G1 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/PersonalSchemes.vue`（只读参照
 * 基准 commit 76d3468，575 行）的 script 段（:211-561）等价改写：Vue 3 无
 * mixin，周期发现复用 performance-shared 的 `usePeriodDiscovery`（options.
 * discover 注入本模块 api 的 discoverPeriods，entryClass 经共享路由表解析
 * 为 CONFIG）；生命周期弹窗与提交复用地基 SchemeLifecycleDialog +
 * useSchemeLifecycle（注入个人侧 api 适配器）。行为零改动，逐条对照行号见
 * docs/checklists/fragments-t0038/G1.md。
 *
 * 接口适配（行为等价，见核对表差异汇总）：
 * - 旧页面消费 axios 风格封套（envelope.data）；新 api 层经 `http.request`
 *   已剥壳直接 resolve data（src/core/http/instance.ts:221-232），列表/详情
 *   字段直接取顶层；
 * - 错误分流所需 rejected 的保留失败 Result 与 performance-shared 谓词契约
 *   一致：旧链路 reject 的就是原始 Result（旧 httpAdapter.js:55-58），新链
 *   路 BusinessError 把它包在 `.raw`（src/core/http/types.ts:35-45），
 *   `unwrapResultError` 在本模块入口统一还原为原始 Result 再交给谓词（纯
 *   前端接线适配，业务语义零改动）。
 */
import { computed, reactive, ref } from 'vue'
import {
  deletePersonalScheme,
  disablePersonalScheme,
  discoverPeriods,
  enablePersonalScheme,
  listPersonalSchemes
} from '@/api/performance-v2-settings'
import type {
  PeriodRef,
  SchemeDisableBody,
  SchemeEnableBody,
  SchemeQuery,
  SchemeRecord
} from '@/api/performance-v2-settings'
import { usePermission } from '@/core/permission'
import { usePeriodDiscovery } from '@/modules/performance-shared'
import type { DiscoveredPeriod } from '@/modules/performance-shared'
import { useSchemeLifecycle } from './useSchemeLifecycle'
import type {
  LifecycleDialogExposed,
  LifecycleMessager,
  SchemeLifecycleAction,
  SchemeLifecycleApi
} from './useSchemeLifecycle'

/** 生命周期动作与详情抽屉事件共用的动作类型 */
export type { SchemeLifecycleAction }

// ===== 纯展示函数（旧页面 methods 的无状态部分，供视图与单测复用） =====

/**
 * 周期展示文案（旧 PersonalSchemes.vue:310-315）：MONTHLY→"(月度)"、
 * QUARTERLY→"(季度)"，其余原样 periodKey；空值返回空串。
 */
export function formatPeriodLabel(
  period: { periodType?: string | null; periodKey?: string | null } | null | undefined
): string {
  if (!period) return ''
  if (period.periodType === 'MONTHLY') return period.periodKey + ' (月度)'
  if (period.periodType === 'QUARTERLY') return period.periodKey + ' (季度)'
  return period.periodKey || ''
}

/** 状态 → el-tag 类型（旧 :316-319） */
export function schemeStatusType(
  status?: string | null
): 'warning' | 'success' | 'danger' | 'info' {
  const types: Record<string, 'warning' | 'success' | 'danger' | 'info'> = {
    DRAFT: 'warning',
    ENABLED: 'success',
    DISABLED: 'danger',
    DELETED: 'info'
  }
  return (status && types[status]) || 'info'
}

/** 状态 → 中文标签（旧 :320-323） */
export function schemeStatusLabel(status?: string | null): string {
  const labels: Record<string, string> = {
    DRAFT: '草稿',
    ENABLED: '已启用',
    DISABLED: '已停用',
    DELETED: '已删除'
  }
  return (status && labels[status]) || status || ''
}

/** 生命周期命令 → timeline 类型（旧 PersonalSchemeDetail.vue:602-604） */
export function lifecycleTagType(
  command?: string | null
): 'success' | 'primary' | 'danger' | 'info' {
  const types: Record<string, 'success' | 'primary' | 'danger' | 'info'> = {
    CREATE: 'success',
    UPDATE: 'primary',
    ENABLE: 'success',
    DISABLE: 'danger',
    DELETE: 'danger'
  }
  return (command && types[command]) || 'info'
}

/** 生命周期命令 → 中文（旧 PersonalSchemeDetail.vue:605-607） */
export function lifecycleCommandLabel(command?: string | null): string {
  const labels: Record<string, string> = {
    CREATE: '创建',
    UPDATE: '更新',
    ENABLE: '启用',
    DISABLE: '停用',
    DELETE: '删除'
  }
  return (command && labels[command]) || command || ''
}

/** 周期身份相等（旧 :341-344 samePeriod） */
export function samePeriod(
  left: { periodType?: string | null; periodKey?: string | null } | null | undefined,
  right: { periodType?: string | null; periodKey?: string | null } | null | undefined
): boolean {
  if (!left || !right) return false
  return left.periodType === right.periodType && left.periodKey === right.periodKey
}

/**
 * 关联人数表头提示文案（旧 :278-289 associatedCountHint）：句子点名「已接受
 * 列表响应」的周期，且仅当该响应仍属当前选中周期；周期切换或读取失败期间
 * 保持通用句式，旧计数绝不冒充新周期计数。
 */
export function associatedCountHintText(
  schemesPeriod: PeriodRef | null,
  selectedPeriod: { periodType?: string | null; periodKey?: string | null } | null
): string {
  const periodLabel = samePeriod(schemesPeriod, selectedPeriod)
    ? formatPeriodLabel(schemesPeriod)
    : ''
  return periodLabel
    ? '按所选周期 ' + periodLabel + ' 当期生效的员工配置统计；未来才生效的配置不计入'
    : '按所选考核周期当期生效的员工配置统计；未来才生效的配置不计入'
}

/**
 * 可查看版本集合（旧 PersonalSchemeDetail.vue:372-383 availableVersions）：
 * activeVersion + currentDraftVersion + lifecycleHistory[].targetVersion
 * 去重后倒序。
 */
export function collectAvailableVersions(scheme: SchemeRecord | null): number[] {
  const versions: number[] = []
  if (!scheme) return []
  if (scheme.activeVersion) versions.push(scheme.activeVersion)
  if (scheme.currentDraftVersion) versions.push(scheme.currentDraftVersion)
  const history = (scheme.lifecycleHistory as Array<{ targetVersion?: number }> | undefined) || []
  history.forEach(function (entry) {
    if (entry.targetVersion && versions.indexOf(entry.targetVersion) === -1) {
      versions.push(entry.targetVersion)
    }
  })
  return versions.sort(function (a, b) {
    return b - a
  })
}

/**
 * 把新链路的 rejected 值还原为旧链路口径：
 * - HTTP 200 业务失败（preserveResultError）→ BusinessError 将原始 Result
 *   包在 `.raw`（src/core/http/types.ts:35-45），还原为原始 Result 交谓词
 *   （旧 httpAdapter.js:55-58 reject 的就是原始 Result）；
 * - 传输层失败（HTTP ≥400 或无响应，src/core/http/instance.ts:178-211）→
 *   旧链路 reject 的 Error 对象不带数值 code，isUnknownResultError 判为
 *   「业务结果未知」；新链路 BusinessError 的 code 恒为数值会破坏该判别，
 *   故还原为仅携带 message 的普通 Error，保持「未知」语义（转移弹窗的
 *   transportUnknown 阶段依赖它）。
 */
export function unwrapResultError(error: unknown): unknown {
  const candidate = error as { code?: unknown; message?: unknown; raw?: unknown } | null
  if (!candidate || typeof candidate !== 'object' || typeof candidate.code !== 'number') {
    // 非统一通道 rejection（普通 Error / 字符串）原样透传
    return error
  }
  if (!('raw' in candidate)) {
    // 已是原始 Result 本体（旧链路口径直传）——原样透传给谓词
    return error
  }
  const message =
    typeof candidate.message === 'string' && candidate.message
      ? candidate.message
      : '操作失败，请稍后重试'
  if (candidate.code >= 400) {
    // HTTP 状态失败：业务结果未知（旧链路对非 200 一律按未知处理）
    return new Error(message)
  }
  const raw = candidate.raw
  if (
    raw &&
    typeof raw === 'object' &&
    typeof (raw as { code?: unknown }).code === 'number' &&
    'data' in (raw as Record<string, unknown>)
  ) {
    return raw
  }
  // 无响应/响应体非 Result：业务结果未知
  return new Error(message)
}

/** 以还原后的保留失败 Result 继续 reject（api 适配器共用） */
function rejectUnwrapped(error: unknown): Promise<never> {
  return Promise.reject(unwrapResultError(error))
}

// ===== 列表页 composable =====

/** usePersonalSchemes 注入选项 */
export interface UsePersonalSchemesOptions {
  /** 当前路由（传 useRoute()；共享层经路径表解析 entryClass=CONFIG） */
  route?: { path?: string; query?: Record<string, unknown> } | null
  /** 幂等键生成注入（缺省内置 UUID v4；单测注入序列 spy） */
  generateIdempotencyKey?: () => string
  /** 提示注入（缺省 ElMessage；单测注入 spy 断言生命周期分流文案） */
  message?: LifecycleMessager
}

/**
 * 个人考核系数方案列表页状态与行为（旧 PersonalSchemes.vue:211-561）。
 */
export function usePersonalSchemes(options: UsePersonalSchemesOptions = {}) {
  const { hasPermission } = usePermission()

  // 页面授权（旧 created :291-297：canRead=perf:scheme:read、
  // canWrite=perf:scheme:save；有读权限才触发周期发现）
  const canRead = ref(hasPermission('perf:scheme:read'))
  const canWrite = ref(hasPermission('perf:scheme:save'))

  // 详情抽屉状态（旧 data :240-242；先声明再接线周期回调，规避 setup 求值顺序）
  const detailVisible = ref(false)
  const currentSchemeId = ref<string | number | null>(null)
  const readOnlyVersion = ref<number | null>(null)

  // 周期发现（旧 mixin → usePeriodDiscovery；CONFIG 入口；周期切换回调）
  const periodDiscovery = usePeriodDiscovery({
    discover: discoverPeriods,
    route: options.route || null,
    onPeriodChanged: handlePeriodChanged
  })
  if (canRead.value) {
    void periodDiscovery.loadDiscoveredPeriods()
  }

  /**
   * 平台授权 + 选中周期 + 周期域状态三重与（旧 :272-277 canWriteSelectedPeriod
   * 注释：配置写仅在周期处于 DRAFT/PREFLIGHTED 时合法，其后端以
   * PERF_PERIOD_FROZEN 拒绝）。
   */
  const canWriteSelectedPeriod = computed(
    () =>
      canWrite.value &&
      periodDiscovery.hasValidPeriod.value &&
      periodDiscovery.selectedPeriodWritable.value
  )

  // 列表状态（旧 data :227-260 的列表部分）
  const schemes = ref<SchemeRecord[]>([])
  const listLoading = ref(false)
  const filters = ref({ status: '' })
  const pagination = reactive({ current: 1, pageSize: 20, total: 0 })
  /**
   * 人数与周期句同源于一次被接受的列表响应（旧 :235-239 注释）：切换即双清，
   * 迟到/失败的另一请求不得给旧计数贴新周期标签。
   */
  let listRequestSeq = 0
  const schemesPeriod = ref<PeriodRef | null>(null)

  /** 周期选择器绑定值（旧 computed :263-271；set 为空，变更只走 change 事件） */
  const selectedPeriodValue = computed<string>({
    get: () =>
      periodDiscovery.selectedPeriod.periodType && periodDiscovery.selectedPeriod.periodKey
        ? periodDiscovery.selectedPeriod.periodType + '|' + periodDiscovery.selectedPeriod.periodKey
        : '',
    set: () => {}
  })

  /** 选择器 change → 从发现项应用周期（旧 :324-329 handlePeriodSelectChange） */
  function handlePeriodSelectChange(value: string): void {
    if (!value) return
    const parts = value.split('|')
    periodDiscovery.applyPeriodFromDiscovery({
      periodType: parts[0],
      periodKey: parts[1]
    } as DiscoveredPeriod)
  }

  /**
   * 周期切换（旧 :330-340 onPeriodChanged）：先清行/total/周期句并关详情
   * 抽屉，再发起新请求——抽屉人数属于它加载的那个周期。
   */
  function handlePeriodChanged(): void {
    pagination.current = 1
    schemes.value = []
    pagination.total = 0
    schemesPeriod.value = null
    detailVisible.value = false
    loadSchemes()
  }

  /** 迟到响应接受条件（旧 :345-347 acceptSchemeListResponse）：序号 + 周期双校验 */
  function acceptSchemeListResponse(seq: number, period: PeriodRef): boolean {
    return seq === listRequestSeq && samePeriod(period, periodDiscovery.selectedPeriod)
  }

  /** 状态筛选变更：回第 1 页再查（旧 :348-351） */
  function handleFilterChange(): void {
    pagination.current = 1
    loadSchemes()
  }

  /** 页容量变更：回第 1 页再查（旧 :352-356） */
  function handleSizeChange(size: number): void {
    pagination.pageSize = size
    pagination.current = 1
    loadSchemes()
  }

  /** 页码变更（旧 :357-360） */
  function handleCurrentChange(page: number): void {
    pagination.current = page
    loadSchemes()
  }

  /** 关联人数表头提示（旧 computed :278-289） */
  const associatedCountHint = computed(() =>
    associatedCountHintText(schemesPeriod.value, periodDiscovery.selectedPeriod)
  )

  /**
   * 方案列表读取（旧 :361-404 loadSchemes）：普通读，失败由公共拦截器提示
   * 一次，本页不重复 toast；迟到失败直接忽略；当期失败仅在行已属同一周期时
   * 保留，切换后的周期保持空。
   */
  function loadSchemes(): void {
    if (!periodDiscovery.hasValidPeriod.value) return
    const period: PeriodRef = {
      periodType: periodDiscovery.selectedPeriod.periodType as string,
      periodKey: periodDiscovery.selectedPeriod.periodKey as string
    }
    const seq = listRequestSeq + 1
    listRequestSeq = seq
    listLoading.value = true
    const base = periodDiscovery.getPeriodParams()
    const params: SchemeQuery = {
      periodType: base.periodType as string,
      periodKey: base.periodKey as string,
      page: pagination.current,
      pageSize: pagination.pageSize
    }
    if (filters.value.status) params.status = filters.value.status

    listPersonalSchemes(params).then(
      function (page) {
        if (!acceptSchemeListResponse(seq, period)) return
        schemes.value = page.items || []
        pagination.total = page.total || 0
        schemesPeriod.value = { periodType: period.periodType, periodKey: period.periodKey }
        listLoading.value = false
      },
      function () {
        if (!acceptSchemeListResponse(seq, period)) return
        if (!samePeriod(schemesPeriod.value, period)) {
          schemes.value = []
          pagination.total = 0
          schemesPeriod.value = null
        }
        listLoading.value = false
      }
    )
  }

  /** 手动刷新（旧 :75 刷新按钮 → loadSchemes） */
  function refresh(): void {
    loadSchemes()
  }

  // 详情抽屉 handlers（旧 :420-424/:543-558）
  /** 打开详情抽屉（旧 :420-424 handleViewDetail；根 id 取行 schemeId） */
  function handleViewDetail(record: SchemeRecord): void {
    currentSchemeId.value = schemeRowId(record)
    readOnlyVersion.value = null
    detailVisible.value = true
  }

  /** 详情内生命周期事件上抛（旧 :555-559 handleLifecycleFromDetail） */
  function handleLifecycleFromDetail(payload: {
    action: SchemeLifecycleAction
    record: SchemeRecord
  }): void {
    openLifecycle(payload.action, payload.record)
  }

  // 编辑器状态（旧 data :243-245 + handlers :405-419/:539-554）
  const editorVisible = ref(false)
  const editorSchemeId = ref<string | number | null>(null)
  const copyFromId = ref<string | number | null>(null)

  /** 新建（旧 :405-409） */
  function handleCreate(): void {
    editorSchemeId.value = null
    copyFromId.value = null
    editorVisible.value = true
  }

  /** 复制（旧 :410-414） */
  function handleCopy(record: SchemeRecord): void {
    editorSchemeId.value = null
    copyFromId.value = schemeRowId(record)
    editorVisible.value = true
  }

  /** 编辑（旧 :415-419；DISABLED 行的「编辑新版本」同走此入口） */
  function handleEdit(record: SchemeRecord): void {
    editorSchemeId.value = schemeRowId(record)
    copyFromId.value = null
    editorVisible.value = true
  }

  /** 编辑器保存成功：关弹窗并重载列表（旧 :539-542） */
  function handleEditorSaved(): void {
    editorVisible.value = false
    loadSchemes()
  }

  /** 详情抽屉内编辑（旧 :543-548） */
  function handleEditFromDetail(schemeId: string | number): void {
    detailVisible.value = false
    editorSchemeId.value = schemeId
    copyFromId.value = null
    editorVisible.value = true
  }

  /** 详情抽屉内复制（旧 :549-554） */
  function handleCopyFromDetail(schemeId: string | number): void {
    detailVisible.value = false
    editorSchemeId.value = null
    copyFromId.value = schemeId
    editorVisible.value = true
  }

  // 生命周期（旧 modal :246-259 + handlers :425-478 + 弹窗模板 → 地基组件）
  const lifecycleDialogRef = ref<LifecycleDialogExposed | null>(null)

  /** 打开生命周期弹窗（旧 handleEnable/handleDisable/handleDelete :431-478） */
  function openLifecycle(action: SchemeLifecycleAction, record: SchemeRecord): void {
    lifecycle.open(action, {
      schemeId: schemeRowId(record),
      name: String(record.name ?? ''),
      rootVersion: record.rootVersion
    })
  }

  /**
   * 个人侧生命周期 api 适配器：先 unwrap BusinessError → 原始 Result，再交
   * 给地基 useSchemeLifecycle 的错误分流（旧 handleLifecycleError :515-538）。
   * body 形状与旧 confirmLifecycle 一致（expectedVersion=rootVersion；
   * enable 携带 confirm，disable/delete 携带 reason）。
   */
  const lifecycleApi: SchemeLifecycleApi = {
    enable: function (schemeId, body, idempotencyKey) {
      return enablePersonalScheme(
        schemeId,
        body as unknown as SchemeEnableBody,
        idempotencyKey
      ).catch(rejectUnwrapped)
    },
    disable: function (schemeId, body, idempotencyKey) {
      return disablePersonalScheme(
        schemeId,
        body as unknown as SchemeDisableBody,
        idempotencyKey
      ).catch(rejectUnwrapped)
    },
    delete: function (schemeId, body, idempotencyKey) {
      return deletePersonalScheme(
        schemeId,
        body as unknown as SchemeDisableBody,
        idempotencyKey
      ).catch(rejectUnwrapped)
    }
  }

  const lifecycle = useSchemeLifecycle({
    api: lifecycleApi,
    // CONFIG 页选中周期恒有效（写按钮被 canWriteSelectedPeriod 门控）；null
    // 身份仅在 HANDLING 权威缺失时出现，此处与旧 getPeriodParams() 透传一致
    getPeriodParams: function () {
      return periodDiscovery.getPeriodParams() as unknown as PeriodRef | null
    },
    dialogRef: lifecycleDialogRef,
    generateIdempotencyKey: options.generateIdempotencyKey,
    message: options.message,
    onActionSuccess: function () {
      loadSchemes()
    },
    onRefreshNeeded: function () {
      loadSchemes()
    }
  })

  return {
    // 权限与周期
    canRead,
    canWrite,
    canWriteSelectedPeriod,
    periodDiscovery,
    selectedPeriodValue,
    handlePeriodSelectChange,
    // 列表
    schemes,
    listLoading,
    filters,
    pagination,
    associatedCountHint,
    loadSchemes,
    refresh,
    handleFilterChange,
    handleSizeChange,
    handleCurrentChange,
    // 详情抽屉
    detailVisible,
    currentSchemeId,
    readOnlyVersion,
    handleViewDetail,
    handleLifecycleFromDetail,
    openLifecycle,
    // 编辑器
    editorVisible,
    editorSchemeId,
    copyFromId,
    handleCreate,
    handleCopy,
    handleEdit,
    handleEditorSaved,
    handleEditFromDetail,
    handleCopyFromDetail,
    // 生命周期
    lifecycleDialogRef,
    lifecycle
  }
}

/** 列表页方案行的根 id（后端 PerformanceV2SchemeResource.java:19 schemeId） */
export function schemeRowId(record: SchemeRecord): string | number {
  return (record.schemeId as string | number | undefined) ?? (record.id as string | number)
}

/** 生命周期弹窗（SchemeLifecycleDialog）模板 ref 类型别名 */
export type { LifecycleDialogExposed }
