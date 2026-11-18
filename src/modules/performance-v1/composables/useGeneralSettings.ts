/**
 * 考核总体设置页状态与读写流程（任务卡 T-0037「settings」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/setting/GeneralSettings.vue script 段 :212-537：
 * data :228-263、computed :269-289、methods :291-535，流程逐一对应；
 * 周期发现由 performance-shared 的 usePeriodDiscovery 承接（旧 periodDiscoveryMixin）。
 *
 * 边界（旧注释口径原样保留）：
 * - PUT 目标恒为用户所选周期（getPeriodParams），严禁用 GET 的 effectiveFromPeriod；
 * - settingsReadSeq 单调读守卫：已离开周期的迟到响应一律丢弃，杜绝跨周期串数据；
 * - 切换周期只读不写；有未保存修改须显式确认丢弃；保存在途禁止切换；
 * - 保存失败保留用户输入，版本冲突仅在用户确认后重读。
 */

import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  discoverPeriods,
  getV2Settings,
  listStaffCandidates,
  updateV2Settings,
  type StaffCandidateItem
} from '@/api/performance-v1'
import { usePeriodDiscovery } from '@/modules/performance-shared'
import type {
  DiscoveredPeriod,
  PeriodRouteQuery,
  UsePeriodDiscoveryReturn
} from '@/modules/performance-shared'
import {
  VERSION_CONFLICT_REASONS,
  buildUpdatePayload,
  createEmptySettingsForm,
  parseSettingsResource,
  samePeriodIdentity,
  saveErrorReason,
  saveErrorText,
  shortenedDeadlineFields,
  validateSettingsForm,
  type GeneralSettingsForm,
  type NullablePeriodIdentity,
  type ParsedGeneralSettings
} from './generalSettingsModel'

/** 部门考核人候选项（旧 :497-504 映射结果） */
export type FinalEvaluatorCandidate = {
  staffId: number
  staffName: string
}

export interface UseGeneralSettingsReturn {
  period: UsePeriodDiscoveryReturn
  loading: Ref<boolean>
  saving: Ref<boolean>
  error: Ref<string | null>
  version: Ref<number>
  periodFrozen: Ref<boolean>
  baseline: Ref<GeneralSettingsForm | null>
  effectiveFromPeriod: Ref<NullablePeriodIdentity>
  externalChannels: Ref<string[]>
  finalEvaluatorQuery: Ref<string>
  finalEvaluatorNameUnresolved: Ref<boolean>
  form: Ref<GeneralSettingsForm>
  finalEvaluatorPlaceholder: ComputedRef<string>
  periodSelectorValue: ComputedRef<string>
  showsSourceHint: ComputedRef<boolean>
  initPeriodAndSettings: () => Promise<unknown>
  loadSettings: () => Promise<ParsedGeneralSettings | null | void>
  saveSettings: () => Promise<unknown>
  handlePeriodSelectorChange: (value: unknown) => Promise<boolean>
  findPeriodOption: (value: unknown) => DiscoveredPeriod | null
  hasUnsavedChanges: () => boolean
  fetchFinalEvaluatorCandidates: (
    queryString: string,
    cb: (items: FinalEvaluatorCandidate[]) => void
  ) => void
  handleFinalEvaluatorSelect: (
    item: StaffCandidateItem | FinalEvaluatorCandidate | null | undefined
  ) => void
}

/** 错误对象 → 展示文案（旧 :530-534 messageOf） */
export function messageOf(err: unknown): string {
  if (!err) return '请求出错了'
  if (typeof err === 'string') return err
  const record = err as { message?: string; msg?: string }
  return record.message || record.msg || '请求出错了'
}

export function useGeneralSettings(route: {
  path?: string
  query?: PeriodRouteQuery
}): UseGeneralSettingsReturn {
  const loading = ref(false)
  const saving = ref(false)
  const error = ref<string | null>(null)
  const version = ref(0)
  const periodFrozen = ref(false)
  const baseline = ref<GeneralSettingsForm | null>(null)
  // 单调读守卫（旧 :236-238）
  let settingsReadSeq = 0
  // 最近一次 GET 应答配置版本的来源周期（仅展示，严禁作为 PUT 目标，旧 :239-244）
  const effectiveFromPeriod = ref<NullablePeriodIdentity>({ periodType: null, periodKey: null })
  const externalChannels = ref<string[]>([])
  const finalEvaluatorQuery = ref('')
  const finalEvaluatorNameUnresolved = ref(false)
  const form = ref<GeneralSettingsForm>(createEmptySettingsForm())

  const period = usePeriodDiscovery({
    // 口径适配（T-0035 缺陷，页面侧收敛不改共享层）：旧 mixin 的
    // parsePeriodDiscovery 读完整 Result 信封（result.data.items），而
    // v2-settings.ts 的 discoverPeriods 已剥信封返回裸载荷——直接注入会在
    // 解析处抛「周期发现响应无效」。此处回包一层 { data } 恢复旧口径。
    discover: (params) =>
      discoverPeriods(params as { entryClass?: string; periodType?: string }).then((payload) => ({
        data: payload
      })),
    route,
    // 旧 :301-303 onPeriodChanged → loadSettings（读失败已落 error 态，此处吞掉 rejection）
    onPeriodChanged: () => {
      loadSettings().catch(() => {})
    }
  })

  const finalEvaluatorPlaceholder = computed(() =>
    finalEvaluatorNameUnresolved.value
      ? '已配置的部门考核人姓名未解析，请重新搜索选择'
      : '输入姓名搜索部门考核人'
  )

  const periodSelectorValue = computed(() =>
    period.hasValidPeriod.value
      ? period.selectedPeriod.periodType + '|' + period.selectedPeriod.periodKey
      : ''
  )

  // 来源提示仅在应答配置来自与所选目标不同的周期时才有意义（旧 :282-288）
  const showsSourceHint = computed(() =>
    Boolean(
      period.hasValidPeriod.value &&
      !loading.value &&
      !error.value &&
      effectiveFromPeriod.value.periodType &&
      effectiveFromPeriod.value.periodKey &&
      !samePeriodIdentity(effectiveFromPeriod.value, period.selectedPeriod)
    )
  )

  /** 发现默认目标周期（CONFIG 入口），失败态由模板的可重试错误态承接（旧 :292-299） */
  function initPeriodAndSettings(): Promise<unknown> {
    return period.loadDiscoveredPeriods().catch(() => {
      // 模板以 periodDiscovery.error 展示可重试错误
    })
  }

  /** 读取所选周期配置（旧 :305-349） */
  function loadSettings(): Promise<ParsedGeneralSettings | null | void> {
    const target = period.getPeriodParams()
    if (!target.periodType || !target.periodKey) {
      return Promise.resolve()
    }
    const seq = ++settingsReadSeq
    loading.value = true
    error.value = null
    return getV2Settings({ periodType: target.periodType, periodKey: target.periodKey })
      .then((payload) => {
        if (seq !== settingsReadSeq) {
          // 用户已离开该周期的迟到应答：丢弃
          return null
        }
        const parsed = parseSettingsResource(payload)
        if (parsed.period && !samePeriodIdentity(parsed.period, target)) {
          throw new Error('服务器返回的配置周期与请求目标不一致，请重试')
        }
        version.value = parsed.version
        effectiveFromPeriod.value = parsed.effectiveFromPeriod
        externalChannels.value = parsed.externalChannels
        periodFrozen.value = parsed.periodFrozen
        form.value = parsed.form
        // baseline 是快照而非同一对象：缩短确认须看见加载后的用户编辑
        baseline.value = Object.assign({}, parsed.form)
        // 姓名未解析时保留稳定 ID 并如实提示，绝不把 ID 当姓名展示（旧 :333-338）
        finalEvaluatorNameUnresolved.value = Boolean(
          parsed.form.finalEvaluatorStaffId && !parsed.form.finalEvaluatorName
        )
        finalEvaluatorQuery.value = parsed.form.finalEvaluatorName || ''
        loading.value = false
        return parsed
      })
      .catch((err: unknown) => {
        if (seq !== settingsReadSeq) {
          return null
        }
        loading.value = false
        error.value = messageOf(err)
        return Promise.reject(err)
      })
  }

  /** 缩短任一截止日期须明确确认；取消归一为 { cancelled: true }（旧 :469-486） */
  function confirmShortenedDeadlines(): Promise<{ cancelled: true } | undefined> {
    const shortened = shortenedDeadlineFields(form.value, baseline.value)
    if (!shortened.length) {
      return Promise.resolve(undefined)
    }
    const lines = shortened
      .map((item) => item.label + '：' + item.from + ' → ' + item.to)
      .join('；')
    return ElMessageBox.confirm(
      '本次保存将缩短以下截止日期，请确认：' + lines,
      '缩短截止日期确认',
      { confirmButtonText: '确认缩短并保存', cancelButtonText: '取消', type: 'warning' }
    ).then(
      () => undefined,
      () => ({ cancelled: true as const })
    )
  }

  /**
   * 保存失败处理（旧 :400-420）：映射业务文案并保留输入；版本冲突追加
   * 可选重读，仅确认后丢弃修改，绝不静默重放或覆盖表单。
   */
  function handleSaveError(err: unknown): Promise<unknown> {
    const reason = saveErrorReason(err)
    const text = saveErrorText(err, '保存失败，请稍后重试')
    ElMessage.error(text)
    if (reason && VERSION_CONFLICT_REASONS.indexOf(reason) !== -1) {
      return ElMessageBox.confirm(
        text + '。要现在重新读取最新配置吗？未保存的修改将被丢弃。',
        '配置版本冲突',
        {
          confirmButtonText: '重新读取最新配置',
          cancelButtonText: '保留我的修改',
          type: 'warning'
        }
      )
        .then(() => loadSettings())
        .catch(() => Promise.reject(err))
    }
    return Promise.reject(err)
  }

  /** 保存（旧 :351-392） */
  function saveSettings(): Promise<unknown> {
    // PUT 目标是用户所选周期，绝非 GET 的 effectiveFromPeriod 源周期
    const target = period.getPeriodParams()
    if (!target.periodType || !target.periodKey) {
      ElMessage.warning('请先选择要配置的考核周期')
      return Promise.resolve()
    }
    const check = validateSettingsForm(form.value)
    if (!check.valid) {
      ElMessage.error(check.errors[0].message)
      return Promise.resolve()
    }

    const payload = buildUpdatePayload(form.value, target, version.value, externalChannels.value)

    return confirmShortenedDeadlines().then((confirmation) => {
      if (confirmation && confirmation.cancelled) {
        // 用户取消缩短确认：不发送请求，表单内容原样保留
        return undefined
      }
      saving.value = true
      return updateV2Settings(payload)
        .then(() => {
          saving.value = false
          ElMessage.success('绩效考核设置保存成功!')
          // 重读同一目标；保存期间禁止切换，目标不会漂移
          return loadSettings()
        })
        .catch((err: unknown) => {
          saving.value = false
          return handleSaveError(err)
        })
    })
  }

  /** 选择器值 'periodType|periodKey' → 发现项（旧 :452-459） */
  function findPeriodOption(value: unknown): DiscoveredPeriod | null {
    const parts = typeof value === 'string' ? value.split('|') : []
    if (parts.length !== 2) return null
    return (
      period.periodDiscovery.items.find(
        (item) => item.periodType === parts[0] && item.periodKey === parts[1]
      ) || null
    )
  }

  /** 是否存在未保存修改（旧 :461-464） */
  function hasUnsavedChanges(): boolean {
    if (!baseline.value) return false
    return JSON.stringify(form.value) !== JSON.stringify(baseline.value)
  }

  /** 周期选择器变更（旧 :429-450）：resolve 为是否已应用切换 */
  function handlePeriodSelectorChange(value: unknown): Promise<boolean> {
    const target = findPeriodOption(value)
    if (!target) return Promise.resolve(false)
    if (saving.value) {
      ElMessage.warning('正在保存，请等待保存完成后再切换周期')
      return Promise.resolve(false)
    }
    if (hasUnsavedChanges()) {
      return (
        ElMessageBox.confirm(
          '当前修改尚未保存，切换周期将丢弃这些修改。确定要切换吗？',
          '切换配置周期',
          { confirmButtonText: '丢弃修改并切换', cancelButtonText: '留在当前周期', type: 'warning' }
        )
          .then(() => period.applyPeriodFromDiscovery(target))
          // 取消切换：留在当前周期；选择器绑定值未变，显示自动还原
          .catch(() => false)
      )
    }
    return Promise.resolve(period.applyPeriodFromDiscovery(target))
  }

  /** 部门考核人候选搜索（旧 :488-511）：固定 pageSize 20，空关键词/失败回调 [] */
  function fetchFinalEvaluatorCandidates(
    queryString: string,
    cb: (items: FinalEvaluatorCandidate[]) => void
  ): void {
    const kw = String(queryString || '').trim()
    if (!kw) {
      cb([])
      return
    }
    listStaffCandidates({ staffName: kw, pageSize: 20 })
      .then((data) => {
        const list = data && data.list ? data.list : []
        const mapped = list
          .map((item) => ({
            staffId: Number(item.staffId || item.id || item.staff_id),
            staffName: String(item.staffName || item.name || item.staff_name || '')
          }))
          .filter((item) => item.staffId && item.staffName)
        cb(mapped)
      })
      .catch(() => {
        cb([])
      })
  }

  /** 选中部门考核人（旧 :513-519） */
  function handleFinalEvaluatorSelect(
    item: StaffCandidateItem | FinalEvaluatorCandidate | null | undefined
  ): void {
    if (!item || item.staffId == null) return
    form.value.finalEvaluatorStaffId = Number(item.staffId)
    form.value.finalEvaluatorName = (item.staffName as string) || ''
    finalEvaluatorQuery.value = form.value.finalEvaluatorName
    finalEvaluatorNameUnresolved.value = false
  }

  return {
    period,
    loading,
    saving,
    error,
    version,
    periodFrozen,
    baseline,
    effectiveFromPeriod,
    externalChannels,
    finalEvaluatorQuery,
    finalEvaluatorNameUnresolved,
    form,
    finalEvaluatorPlaceholder,
    periodSelectorValue,
    showsSourceHint,
    initPeriodAndSettings,
    loadSettings,
    saveSettings,
    handlePeriodSelectorChange,
    findPeriodOption,
    hasUnsavedChanges,
    fetchFinalEvaluatorCandidates,
    handleFinalEvaluatorSelect
  }
}
