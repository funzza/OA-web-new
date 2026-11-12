/**
 * 个人考核结果页主编排 composable（T-0039）
 *
 * 移植自旧 `PersonalResult.vue` 脚本（只读参照 76d3468 基准）：权限三码
 * created 判定（:582-585）、周期发现接入与周期切换 veto/重置（:684-754）、
 * GET /results/me 加载与分类（:774-835）、本人异议进度（:842-861）、展示
 * 计算属性（:462-580）。异步防陈旧：result/confirm/objection/objections/
 * formView 5 个单调 seq，过期响应一律丢弃（旧 :429-458 与各 then/catch 守卫）。
 * 旧页死代码（ignoreRouteIdentity、department* 系列、resultErrorCode 等 15+
 * 未引用成员）不迁移，详见核对表「疑似旧问题」。
 */
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import type { DiscoveredPeriod } from '@/modules/performance-shared'
import {
  isPersonalResultDeniedError,
  isPersonalResultPeriodError,
  pageErrorText,
  reasonOf,
  usePeriodDiscovery
} from '@/modules/performance-shared'
import {
  discoverPeriods,
  getMyObjections,
  getMyResult,
  type PerfV2Period
} from '@/api/performance-v2-eval'
import { usePermission } from '@/core/permission'
import {
  formatBusinessDateTime,
  formatResultScore,
  objectionMasterStatusLabel,
  RESULT_VIEWS,
  resultStatusLabel,
  resultStatusTagType,
  type ResultViewName
} from './personalResultDisplay'
import {
  canOfferPersonalResultConfirm,
  canOfferPersonalResultObjection,
  classifyResultView,
  parseOwnObjectionsData,
  parsePersonalResultData,
  personalResultActionNote,
  personalResultObjectionCandidates,
  publishedDisplay,
  unpublishedDisplay,
  type ConfirmationProjection,
  type OwnObjectionRow,
  type PublishedDisplay,
  type UnpublishedDisplay
} from './personalResultModel'
import { PERSONAL_RESULT_ERROR_TEXTS } from './personalResultErrorTexts'
import { usePersonalResultCommands } from './usePersonalResultCommands'
import { usePersonalResultFormView } from './usePersonalResultFormView'

/** 本页权限码（与旧系统一致，PersonalResult.vue:582-584） */
const PERMISSION_READ = 'perf:self:read'
const PERMISSION_CONFIRM = 'perf:self:confirm'
const PERMISSION_OBJECTION = 'perf:self:objection'

/** 周期身份完整时构造 PerfV2Period，否则 null（fail-closed 不发裸参数请求） */
function toPeriodIdentity(
  period: { periodType: string | null; periodKey: string | null } | null
): PerfV2Period | null {
  if (!period || !period.periodType || !period.periodKey) return null
  return { periodType: period.periodType, periodKey: period.periodKey }
}

export function usePersonalResult() {
  const route = useRoute()
  const router = useRouter()
  const { hasPermission } = usePermission()

  // 页面权限三码（旧 created 钩子判定；canRead=false 只渲染无权限视图且不发现周期）
  const canRead = ref(hasPermission(PERMISSION_READ))
  const canConfirm = ref(hasPermission(PERMISSION_CONFIRM))
  const canObject = ref(hasPermission(PERMISSION_OBJECTION))

  // ---- 结果读取状态（旧 data :428-437 与 resetResultSurface :723-731） ----
  const resultLoading = ref(false)
  const resultRequestSeq = ref(0)
  const resultError = ref<string | null>(null)
  const resultDenied = ref(false)
  const resultPeriodInvalid = ref(false)
  const resultNotOpen = ref(false)
  const view = ref<ResultViewName | null>(null)
  const unpublished = ref<UnpublishedDisplay | null>(null)
  const published = ref<PublishedDisplay | null>(null)

  // ---- 本人异议进度状态（旧 data :448-451） ----
  const ownObjections = ref<OwnObjectionRow[]>([])
  const objectionsLoading = ref(false)
  const objectionsRequestSeq = ref(0)
  const objectionsError = ref<string | null>(null)

  /**
   * 刷新 GET /results/me（旧 loadResult，:774-835）。确认/异议成功后的刷新
   * 显式携带命令捕获的原周期；非周期身份实参（如裸方法引用转发的 DOM
   * event）回退为当前周期，绝不泄漏 undefined 周期参数。
   */
  function loadResult(periodOverride?: PerfV2Period | null): Promise<unknown> {
    let override = periodOverride
    if (override && (typeof override !== 'object' || !override.periodType || !override.periodKey)) {
      override = null
    }
    if (!periodDiscovery.hasValidPeriod.value && !override) return Promise.resolve()
    const seq = ++resultRequestSeq.value
    const period = override || toPeriodIdentity(periodDiscovery.getPeriodParams())
    if (!period) return Promise.resolve()
    resultLoading.value = true
    resultError.value = null
    resultDenied.value = false
    resultPeriodInvalid.value = false
    resultNotOpen.value = false
    return getMyResult(period)
      .then((data) => {
        if (seq !== resultRequestSeq.value) return
        const parsed = parsePersonalResultData(data)
        const classified = classifyResultView(parsed.currentResult)
        view.value = classified
        unpublished.value =
          classified === RESULT_VIEWS.UNPUBLISHED ? unpublishedDisplay(parsed.currentResult) : null
        published.value =
          classified === RESULT_VIEWS.PUBLISHED ? publishedDisplay(parsed.currentResult) : null
        resultLoading.value = false
        if (published.value && canObject.value) {
          loadMyObjections()
        }
      })
      .catch((error: unknown) => {
        if (seq !== resultRequestSeq.value) return
        resultLoading.value = false
        view.value = null
        unpublished.value = null
        published.value = null
        if (reasonOf(error) === 'PERF_EMPLOYEE_ASSESSMENT_DISABLED') {
          // 考核未开启是业务空态而非失败：无错误样式、无重试按钮。
          resultNotOpen.value = true
          resultError.value = null
          return
        }
        if (isPersonalResultDeniedError(error)) {
          resultDenied.value = true
          resultError.value = null
          return
        }
        if (isPersonalResultPeriodError(error)) {
          resultPeriodInvalid.value = true
          resultError.value = pageErrorText(
            error,
            PERSONAL_RESULT_ERROR_TEXTS,
            '加载个人考核结果失败，请重试'
          )
          return
        }
        resultError.value = pageErrorText(
          error,
          PERSONAL_RESULT_ERROR_TEXTS,
          '加载个人考核结果失败，请重试'
        )
      })
  }

  /**
   * 加载本人异议进度（旧 loadMyObjections，:842-861）：仅传周期，不用
   * status/page/pageSize 过滤。普通读失败：全局拦截器已展示一次后端
   * message，页面只保留固定文案。
   */
  function loadMyObjections(): Promise<void> {
    if (!periodDiscovery.hasValidPeriod.value) return Promise.resolve()
    const identity = toPeriodIdentity(periodDiscovery.getPeriodParams())
    if (!identity) return Promise.resolve()
    const seq = ++objectionsRequestSeq.value
    objectionsLoading.value = true
    objectionsError.value = null
    return getMyObjections(identity)
      .then((data) => {
        if (seq !== objectionsRequestSeq.value) return
        ownObjections.value = parseOwnObjectionsData(data)
        objectionsLoading.value = false
      })
      .catch(() => {
        if (seq !== objectionsRequestSeq.value) return
        objectionsLoading.value = false
        ownObjections.value = []
        objectionsError.value = '异议进度加载失败，请重试'
      })
  }

  // ---- 命令与评分详情弹窗（先于周期钩子装配，onPeriodChanged 需要它们） ----
  const commands = usePersonalResultCommands({
    published: () => published.value,
    confirmation: () => confirmation.value,
    canOfferConfirm: () => canOfferConfirm.value,
    canOfferObjection: () => canOfferObjection.value,
    hasValidPeriod: () => periodDiscovery.hasValidPeriod.value,
    getPeriodParams: () => periodDiscovery.getPeriodParams(),
    selectedPeriod: () => periodDiscovery.selectedPeriod,
    loadResult,
    resultRefreshFailed: () =>
      Boolean(resultError.value || resultDenied.value || resultPeriodInvalid.value)
  })
  const formView = usePersonalResultFormView({
    hasValidPeriod: () => periodDiscovery.hasValidPeriod.value,
    getPeriodParams: () => toPeriodIdentity(periodDiscovery.getPeriodParams())
  })

  /**
   * 周期切换成功 → 清空全部结果/确认/异议/进度/弹窗状态并递增请求序号，
   * 再重载结果（旧 onPeriodChanged + resetResultSurface，:719-754）。
   */
  function resetResultSurface(): void {
    resultError.value = null
    resultDenied.value = false
    resultPeriodInvalid.value = false
    resultNotOpen.value = false
    view.value = null
    unpublished.value = null
    published.value = null
    objectionsRequestSeq.value++
    objectionsLoading.value = false
    objectionsError.value = null
    ownObjections.value = []
    commands.resetCommandSurface()
    formView.resetFormViewSurface()
  }

  /** 写请求在途时禁止切换周期（旧 beforePeriodChange veto，:702-718） */
  function beforePeriodChange(): boolean {
    if (commands.confirmSubmitting.value) {
      ElMessage.warning('确认请求处理中，请等待完成后再切换考核周期')
      return false
    }
    if (commands.objectionSubmitting.value) {
      ElMessage.warning('异议请求处理中，请等待完成后再切换考核周期')
      return false
    }
    return true
  }

  function onPeriodChanged(): void {
    resetResultSurface()
    loadResult()
  }

  // ---- 周期发现（HISTORY 冻结表按路由解析，共享 composable 注入 api） ----
  const periodDiscovery = usePeriodDiscovery({
    discover: discoverPeriods,
    route: route as unknown as { path?: string; query?: Record<string, unknown> },
    beforePeriodChange,
    onPeriodChanged
  })

  /** 周期发现失败（旧 retryDiscovery，:684-694）：页面自有文案覆盖原始 rejection */
  function retryDiscovery(): Promise<unknown> {
    return periodDiscovery.loadDiscoveredPeriods().catch((error: unknown) => {
      if (isPersonalResultDeniedError(error)) {
        periodDiscovery.periodDiscovery.error = '无权限访问个人考核结果周期'
        return
      }
      periodDiscovery.periodDiscovery.error = pageErrorText(
        error,
        PERSONAL_RESULT_ERROR_TEXTS,
        '周期发现失败，请稍后重试'
      )
    })
  }

  // ---- 展示计算属性（旧 computed :462-524） ----
  const selectedPeriodValue = computed({
    get: () => {
      const selected = periodDiscovery.selectedPeriod
      if (!selected.periodType || !selected.periodKey) return ''
      return selected.periodType + '|' + selected.periodKey
    },
    set: () => {}
  })

  const unpublishedHint = computed(() => {
    if (unpublished.value && unpublished.value.status === 'PENDING_DEPARTMENT_RESULT') {
      return '部门评定尚未完成，本期结果还未形成。'
    }
    if (unpublished.value && unpublished.value.status === 'CALCULATED_PENDING_PUBLICATION') {
      return '本期考核结果已计算完成，等待发布。'
    }
    return '结果待发布'
  })

  const confirmation = computed<ConfirmationProjection | null>(() =>
    published.value && published.value.confirmation ? published.value.confirmation : null
  )

  const canOfferConfirm = computed(() =>
    canOfferPersonalResultConfirm(published.value, canConfirm.value)
  )

  const canOfferObjection = computed(() =>
    canOfferPersonalResultObjection(published.value, canObject.value)
  )

  /** 双 PUBLISHED_PENDING_CONFIRMATION 且 roundNo>1（旧 reconfirmHint，:488-493） */
  const reconfirmHint = computed(() => {
    const round = confirmation.value
    if (!published.value || published.value.status !== 'PUBLISHED_PENDING_CONFIRMATION')
      return false
    if (!round || round.status !== 'PUBLISHED_PENDING_CONFIRMATION') return false
    return typeof round.roundNo === 'number' && round.roundNo > 1
  })

  /** 确认截止展示文本：「暂无」转空、不渲染（旧 actionDeadlineText，:494-500） */
  const actionDeadlineText = computed(() => {
    const actions = published.value && published.value.actions
    if (!actions || !actions.deadline) return ''
    const text = formatBusinessDateTime(actions.deadline)
    return text === '暂无' ? '' : text
  })

  /** 确认与异议均不可提供时的封锁说明（旧 confirmBlockedReason，:504-511） */
  const actionClosedNote = computed<string | null>(() => {
    if (!published.value) return null
    if (canOfferConfirm.value || canOfferObjection.value) return null
    return personalResultActionNote(published.value, canConfirm.value, canObject.value)
  })

  const objectionCandidates = computed(() => personalResultObjectionCandidates(published.value))

  const showObjectionProgress = computed(
    () =>
      objectionsLoading.value || Boolean(objectionsError.value) || ownObjections.value.length > 0
  )

  /** 周期下拉 change → 解析 periodType|periodKey（旧 handlePeriodSelectChange，:696-701） */
  function handlePeriodSelectChange(value: string | unknown): void {
    if (!value) return
    const parts = String(value).split('|')
    periodDiscovery.applyPeriodFromDiscovery({
      periodType: parts[0],
      periodKey: parts[1]
    } as DiscoveredPeriod)
  }

  /**
   * 周期下拉选项标签（旧 formatPeriodLabel，:640-646）。入参为结构化最小面：
   * 既接受发现项（含服务端 label），也接受选择器周期身份（旧页即以
   * selectedPeriod 直传，无 label 时按类型拼后缀）。
   */
  function formatPeriodLabel(
    item: { label?: unknown; periodType?: unknown; periodKey?: unknown } | null | undefined
  ): string {
    if (!item) return ''
    if (item.label) return String(item.label)
    if (item.periodType === 'MONTHLY') return String(item.periodKey) + ' (月度)'
    if (item.periodType === 'QUARTERLY') return String(item.periodKey) + ' (季度)'
    return String(item.periodKey)
  }

  /** 无权限/读被拒视图的返回按钮（旧 $router.go(-1)） */
  function goBack(): void {
    router.go(-1)
  }

  // 页面初始化（旧 created :582-585）：canRead=false 不发起周期发现
  if (canRead.value) {
    retryDiscovery()
  }

  return {
    canRead,
    canConfirm,
    canObject,
    resultLoading,
    resultError,
    resultDenied,
    resultPeriodInvalid,
    resultNotOpen,
    view,
    unpublished,
    published,
    ownObjections,
    objectionsLoading,
    objectionsError,
    selectedPeriodValue,
    unpublishedHint,
    confirmation,
    canOfferConfirm,
    canOfferObjection,
    reconfirmHint,
    actionDeadlineText,
    actionClosedNote,
    objectionCandidates,
    showObjectionProgress,
    periodReady: periodDiscovery.periodReady,
    noPeriodsAvailable: periodDiscovery.noPeriodsAvailable,
    hasValidPeriod: periodDiscovery.hasValidPeriod,
    periodDiscovery: periodDiscovery.periodDiscovery,
    selectedPeriod: periodDiscovery.selectedPeriod,
    retryDiscovery,
    loadResult,
    loadMyObjections,
    handlePeriodSelectChange,
    formatPeriodLabel,
    goBack,
    commands,
    formView,
    // 模板展示辅助（旧 methods 直挂）
    resultStatusLabel,
    resultStatusTagType,
    objectionMasterStatusLabel,
    formatResultScore,
    formatBusinessDateTime
  }
}

export type UsePersonalResult = ReturnType<typeof usePersonalResult>
