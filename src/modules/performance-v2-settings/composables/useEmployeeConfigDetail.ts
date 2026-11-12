/**
 * 员工考核配置编辑器——详情加载与只读闸门 composable（T-0038 G5）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * （只读参照 76d3468 基准）的 detail 域职责等价改写：
 * - loadDetail（旧 :934-1026）：GET /employee-configs/{staffId} 后按权威聚合
 *   回填表单；跨周期类型不符时不预填他型内容，仅对齐 cycleType（:972-979）；
 * - reloadDetail（旧 :1028-1034）：清保存错误/版本过期/结果未知/幂等键后重跑；
 * - verifyPeriodWritable（旧 :1045-1076）：entryClass=CONFIG 显式发现并比对
 *   路由周期，fail-closed——未核验/未命中/发现失败一律不可写；
 * - 只读闸门 computeds（旧 :631-688）：periodWritable / periodTypeMismatch /
 *   isReadOnly 四重闸门 / readOnlyReason 文案链。
 *
 * 接口适配：旧页面直接 import @/api/performanceV2 的 getEmployeeConfig /
 * discoverPeriods；本 composable 改为必填注入（fetchDetail / discover），
 * 由视图传入 @/api/performance-v2-settings 的同名函数。周期标签等展示统一
 * 走模型层 cycleTypeLabel（旧 :495-506 本地重复实现不迁，见核对表差异 §3.4）。
 */
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import {
  PERIOD_ENTRY_CLASS,
  findDiscoveredPeriod,
  isPermissionError,
  isPeriodConfigWritable,
  messageOf,
  parsePeriodDiscovery
} from '@/modules/performance-shared'
import type { EmployeeConfigAggregate } from '@/api/performance-v2-settings'
import {
  cycleTypeLabel,
  employeeConfigFailureText,
  resolveBoundTemplateEntry,
  resolveEvaluatorDisplayName,
  resolveStaffDisplayName
} from '../models/employee-config-display'
import type { StaffNamedRow } from '../models/employee-config-display'
import { departmentImpactDiffers } from '../models/employee-config-validation'

/** 路由周期目标（query 原样承接，缺失为 null；旧 :869-872） */
export interface EditorRoutePeriod {
  periodType: string | null
  periodKey: string | null
}

/** 编辑器考核人表单行（旧 :546-558 data 形状） */
export interface EvaluatorRow {
  staffId: string | number | null
  staffName: string
  weight: number | null
}

/** 编辑器表单状态（旧 :546-558 data 形状） */
export interface EmployeeConfigForm {
  enabled: boolean
  cycleType: string
  templateId: string | number | null
  personalSchemeId: string | number | null
  publisherGroupId: string | number | null
  evaluators: EvaluatorRow[]
  departmentImpact: { enabled: boolean; orgId: string | number | null; mode: string }
}

/** 周期可写核验状态（旧 :530-535，fail-closed 起始） */
export interface PeriodWritableState {
  checking: boolean
  verified: boolean
  writable: boolean
  reason: string | null
}

/** 员工归属部门只读投影的返回面（T-0041 边界：本卡不消费，见核对表 §3.3） */
export interface EmployeeOrgProjection {
  orgId: string | number | null
  orgName: string | null
}

/**
 * 绑定模板入口的展示视图（比模型 BoundTemplateEntry 更宽：state 仅作诊断
 * 字符串，容许视图层的跨类型拦截分支 PERIOD_MISMATCH——旧 :778-788）。
 */
export interface BoundTemplateEntryView {
  state?: string
  templateId: unknown
  templateRootId: unknown
  templateName: string | null
  canNavigate: boolean
  message: string
  diagnosticMessage?: string
}

/** composable 注入项（页面传入 api 模块函数与响应式 getter） */
export interface UseEmployeeConfigDetailOptions {
  /** GET /employee-configs/{staffId}（api 层已剥壳返回聚合） */
  fetchDetail: (
    staffId: string,
    params: { periodType: string; periodKey: string }
  ) => Promise<EmployeeConfigAggregate>
  /** GET /periods/discover（返回完整 Result 信封，供共享层 parsePeriodDiscovery） */
  discover: (params?: Record<string, unknown>) => Promise<unknown>
  /** 当前路由员工 id */
  staffId: () => string
  /** 当前路由周期目标 */
  period: () => EditorRoutePeriod
  /** 员工配置写权限（isReadOnly 第一重闸门） */
  canWrite: () => boolean
  /** 模板编辑/管理权限（旧 canReadTemplate && canSaveTemplate，绑定模板入口门槛） */
  canManageTemplates: () => boolean
  /** 每次 loadDetail 起始回调（页面用于复位版本过期/结果未知标志，旧 :939-940） */
  beforeLoad?: () => void
  /** reloadDetail 起始回调（页面用于复位保存错误与幂等键，旧 :1029-1032） */
  beforeReload?: () => void
  /** 非跨类型回填后的考核人行回调（页面回灌已选员工缓存，旧 :1007-1009） */
  onEvaluatorsLoaded?: (rows: EvaluatorRow[]) => void
}

/** 新表单默认形状（旧 :546-558 data 字面量） */
function defaultForm(): EmployeeConfigForm {
  return {
    enabled: true,
    cycleType: 'MONTHLY',
    templateId: null,
    personalSchemeId: null,
    publisherGroupId: null,
    evaluators: [],
    departmentImpact: { enabled: false, orgId: null, mode: 'REGULAR' }
  }
}

/** 聚合中部门影响行的宽松读取视图 */
interface AggregateDepartmentImpact {
  enabled?: boolean | null
  orgId?: string | number | null
  mode?: string | null
}

export function useEmployeeConfigDetail(options: UseEmployeeConfigDetailOptions): {
  loading: Ref<boolean>
  loadError: Ref<string | null>
  permissionDenied: Ref<boolean>
  config: Ref<EmployeeConfigAggregate | null>
  form: Ref<EmployeeConfigForm>
  staffName: Ref<string>
  employeeOrg: Ref<EmployeeOrgProjection>
  employeeOrgLoaded: Ref<boolean>
  periodState: Ref<PeriodWritableState>
  periodWritable: ComputedRef<boolean>
  periodTypeMismatch: ComputedRef<boolean>
  isReadOnly: ComputedRef<boolean>
  readOnlyReason: ComputedRef<string>
  departmentImpactChanged: ComputedRef<boolean>
  boundTemplateEntry: ComputedRef<BoundTemplateEntryView>
  loadDetail(): Promise<void>
  reloadDetail(): Promise<void>
  verifyPeriodWritable(): Promise<PeriodWritableState>
  reset(): void
} {
  const loading = ref(false)
  const loadError = ref<string | null>(null)
  const permissionDenied = ref(false)
  const config = ref<EmployeeConfigAggregate | null>(null)
  const form = ref<EmployeeConfigForm>(defaultForm())
  const staffName = ref('')
  const employeeOrg = ref<EmployeeOrgProjection>({ orgId: null, orgName: null })
  const employeeOrgLoaded = ref(false)
  const periodState = ref<PeriodWritableState>({
    checking: false,
    verified: false,
    writable: false,
    reason: null
  })

  /** 服务端核验的周期可写性（旧 :631-633，未核验即不可写） */
  const periodWritable = computed(() => periodState.value.verified && periodState.value.writable)

  /**
   * 跨周期类型不符（旧 :640-648）：详情携带的绑定 cycleType 与路由目标
   * periodType 不等。fail-closed：跨类型内容不能作为本期配置提交。
   */
  const periodTypeMismatch = computed(() => {
    const data = config.value
    const period = options.period()
    return Boolean(
      data && data.cycleType && period && period.periodType && data.cycleType !== period.periodType
    )
  })

  /** 只读四重闸门（旧 :659-668） */
  const isReadOnly = computed(() => {
    if (!options.canWrite()) return true
    if (!periodWritable.value) return true
    if (periodTypeMismatch.value) return true
    if (config.value && config.value.readiness === 'FROZEN') return true
    return false
  })

  /** 周期类型中文标签统一走模型（旧本地 formatCycleTypeName 不迁，差异 §3.4） */
  function cycleTypeName(type: unknown): string {
    return cycleTypeLabel({ cycleType: type as string | null | undefined }) || '-'
  }

  /** 只读原因文案链（旧 :670-688） */
  const readOnlyReason = computed(() => {
    const period = options.period()
    if (!options.canWrite()) return '当前为只读模式，您没有员工配置写入权限'
    if (!periodState.value.verified) {
      return periodState.value.checking
        ? '正在校验周期状态…'
        : periodState.value.reason || '周期状态校验失败，请稍后重试'
    }
    if (!periodState.value.writable) {
      return periodState.value.reason || '该周期当前状态不允许配置写入（仅草稿/预检周期可配置）'
    }
    if (periodTypeMismatch.value) {
      const data = config.value
      return (
        '读到的配置周期（' +
        cycleTypeName(data && data.cycleType) +
        '）与当前目标（' +
        cycleTypeName(period && period.periodType) +
        '）不符，已阻止作为本期内容提交；请重新读取或返回列表重新选择周期'
      )
    }
    if (config.value && config.value.readiness === 'FROZEN') {
      return '该周期已冻结，只能查看，不能修改'
    }
    return ''
  })

  /** 保存将改变部门影响联动设置（旧 :702-707，比较在模型层） */
  const departmentImpactChanged = computed(() =>
    departmentImpactDiffers(
      form.value.departmentImpact,
      config.value && (config.value.departmentImpact as AggregateDepartmentImpact | undefined)
    )
  )

  /**
   * 绑定模板入口（旧 :774-794）：跨类型时直接拦截（PERIOD_MISMATCH 文案，
   * 旧本地 formatCycleTypeName 统一为模型标签——见核对表差异 §3.4）；
   * 其余走模型 resolveBoundTemplateEntry（根标识可用 + 模板编辑权限 +
   * periodWritable 三闸门；T-0041 边界：导航动作由视图改跳模板管理占位路由）。
   */
  const boundTemplateEntry = computed<BoundTemplateEntryView>(() => {
    if (periodTypeMismatch.value) {
      const data = config.value
      const period = options.period()
      return {
        state: 'PERIOD_MISMATCH',
        templateId: null,
        templateRootId: null,
        templateName: null,
        canNavigate: false,
        message:
          '检测到跨周期类型配置（' +
          cycleTypeName(data && data.cycleType) +
          '），已阻止作为当前' +
          cycleTypeName(period && period.periodType) +
          '配置绑定',
        diagnosticMessage: ''
      }
    }
    const data = config.value
    return resolveBoundTemplateEntry(
      {
        templateId: data ? data.templateId : undefined,
        templateRootId: data ? (data as { templateRootId?: unknown }).templateRootId : undefined,
        templateName: (data ? (data as { templateName?: unknown }).templateName : null) as
          string | null | undefined
      },
      options.canManageTemplates(),
      periodWritable.value
    )
  })

  /** 详情加载（旧 :934-1026） */
  function loadDetail(): Promise<void> {
    if (options.beforeLoad) options.beforeLoad()
    loading.value = true
    loadError.value = null
    permissionDenied.value = false
    const period = options.period()
    const staffId = options.staffId()
    return options
      .fetchDetail(staffId, {
        periodType: String(period.periodType || ''),
        periodKey: String(period.periodKey || '')
      })
      .then((data) => {
        config.value = data
        // 页头姓名：live 目录名优先，配置版本快照兜底，绝不从 staffId 捏造（旧 :949-951）
        staffName.value = resolveStaffDisplayName(data as StaffNamedRow)
        // 归属部门严格读取：缺失/非法一律 null，绝不按名称猜 id（旧 :953-962）
        const rawOrg = data as { orgId?: unknown; orgName?: unknown }
        employeeOrg.value = {
          orgId: rawOrg.orgId != null ? (rawOrg.orgId as string | number) : null,
          orgName: rawOrg.orgName != null ? (rawOrg.orgName as string) : null
        }
        employeeOrgLoaded.value = true

        const mismatch = Boolean(
          data &&
          data.cycleType &&
          period &&
          period.periodType &&
          data.cycleType !== period.periodType
        )
        if (mismatch) {
          // 跨类型：不预填他型模板/方案/考核人，保留当前目标表单输入原样，
          // 仅将 cycleType 对齐路由目标周期（旧 :972-979）
          form.value.cycleType = (period && period.periodType) || 'MONTHLY'
        } else {
          const impact = (data.departmentImpact || {}) as AggregateDepartmentImpact
          const rows: EvaluatorRow[] = (data.evaluators || []).map((e) => {
            const row = e as { staffId?: string | number; weight?: number | string | null }
            return {
              staffId: row.staffId != null ? row.staffId : null,
              staffName: resolveEvaluatorDisplayName(e as { nameSnapshot?: string | null }),
              weight: typeof row.weight === 'number' ? row.weight : null
            }
          })
          form.value = {
            enabled: data.enabled !== false,
            cycleType: (period && period.periodType) || data.cycleType || 'MONTHLY',
            templateId: (data.templateId as string | number | null | undefined) || null,
            personalSchemeId: (data.personalSchemeId as string | number | null | undefined) || null,
            publisherGroupId: (data.publisherGroupId as string | number | null | undefined) || null,
            evaluators: rows,
            departmentImpact: {
              enabled: impact.enabled === true,
              orgId: impact.orgId ? impact.orgId : null,
              mode: impact.mode ? impact.mode : 'REGULAR'
            }
          }
          if (options.onEvaluatorsLoaded) options.onEvaluatorsLoaded(rows)
        }
        loading.value = false
      })
      .catch((error: unknown) => {
        loading.value = false
        if (isPermissionError(error)) {
          permissionDenied.value = true
        } else {
          loadError.value = employeeConfigFailureText(error)
        }
      })
  }

  /** 重读详情（旧 :1028-1034）：先清保存错误/版本过期/结果未知/幂等键 */
  function reloadDetail(): Promise<void> {
    if (options.beforeReload) options.beforeReload()
    return loadDetail()
  }

  /**
   * 核验路由周期的配置写入资格（旧 :1045-1076）。路由 query 仅标识待核验
   * 周期；周期状态取自当前发现项（periodStatus / configWritable），伪造或
   * 过期 query 永远打不开保存按钮。fail-closed：核验完成前、周期不在可
   * 读取范围、发现本身失败——一律只读。
   */
  function verifyPeriodWritable(): Promise<PeriodWritableState> {
    periodState.value = { ...periodState.value, checking: true }
    return options
      .discover({ entryClass: PERIOD_ENTRY_CLASS.CONFIG })
      .then((result) => {
        // 编辑器为 CONFIG 冻结路径：不做 HANDLING 权威分支（entryClass 传 undefined，
        // 与旧页面调用 parsePeriodDiscovery(result) 单参语义一致）
        const parsed = parsePeriodDiscovery(result, undefined)
        const period = options.period()
        const item = findDiscoveredPeriod(parsed.items, {
          periodType: String(period.periodType || ''),
          periodKey: String(period.periodKey || '')
        })
        periodState.value = {
          checking: false,
          verified: true,
          writable: item ? isPeriodConfigWritable(item) : false,
          reason: item ? null : '当前周期不在可读取的考核周期中，配置为只读'
        }
        return periodState.value
      })
      .catch((rejection: unknown) => {
        periodState.value = {
          checking: false,
          verified: true,
          writable: false,
          // 发现是恢复感知的（保留 Result），页面拥有单次失败展示
          reason: messageOf(rejection, '周期状态校验失败，请稍后重试')
        }
        return periodState.value
      })
  }

  /** 整体重置（动态路由参数变化时由视图调用；表单周期种子按旧 :873-875 预置） */
  function reset(): void {
    loading.value = false
    loadError.value = null
    permissionDenied.value = false
    config.value = null
    form.value = defaultForm()
    const period = options.period()
    if (period && period.periodType) form.value.cycleType = period.periodType
    staffName.value = ''
    employeeOrg.value = { orgId: null, orgName: null }
    employeeOrgLoaded.value = false
    periodState.value = { checking: false, verified: false, writable: false, reason: null }
  }

  return {
    loading,
    loadError,
    permissionDenied,
    config,
    form,
    staffName,
    employeeOrg,
    employeeOrgLoaded,
    periodState,
    periodWritable,
    periodTypeMismatch,
    isReadOnly,
    readOnlyReason,
    departmentImpactChanged,
    boundTemplateEntry,
    loadDetail,
    reloadDetail,
    verifyPeriodWritable,
    reset
  }
}
