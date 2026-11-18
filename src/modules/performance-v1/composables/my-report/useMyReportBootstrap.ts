/**
 * 我的绩效考核表——初始化链 composable（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue`：
 * - :300-327 initializeForm 主链与异常兜底
 * - :329-331 checkSource（query 契约：无 staffId 即员工本人模式）
 * - :333-352 getPerformanceSettings / getPersonalSetting
 * - :403-412 getQuery（员工模式取登录用户 staffId/entId）
 * - :430-477 fetchFormJson（3 次重试 + 网络错误弹窗）
 * - :480-495 getFormData（contentStorage 存量数据解析）
 * - :497-543 fetchFormData / setFormViewMode / executeViewMode / globalDisableEdit
 * - :1198-1216 getStaffAssessmentRule（异常降级 + gradeOptions fallback）
 * 状态量按旧实际迁移（不引入流程六状态量）；接口调用全部收口 src/api/performance-v1。
 */
import { getCurrentInstance, nextTick, onUnmounted, ref, type Ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import {
  getEmployeeEvaluationData,
  getJson,
  getPersonalSetting,
  getStaffAssessmentRule,
  type EvaluationFormDataMap
} from '@/api/performance-v1'
import {
  normalizeVFormDocument,
  type VFormDocument,
  type VFormFieldCtrl,
  type VFormDataModel
} from '@/flow/dynamic-form'
import {
  DEFAULT_GRADE_SCALE_CODE,
  normalizeGradeOptions,
  type GradeOptionItem
} from '@/modules/performance-shared'
import { useAuthStore } from '@/stores'
import type { UsePerformanceSettingsReturn } from '@/modules/performance-v1/composables/usePerformanceSettings'
import { backfillGradeAsString, parseContentFormData } from './myReportFormData'
import { resolveReportGuardState } from './myReportGuardState'

/** 本页对渲染层的结构化 API 依赖（VFormJsonRenderer defineExpose 子集） */
export interface MyReportRendererApi {
  setFormJson(json: unknown): void
  setFormData(data: EvaluationFormDataMap | null | undefined): void
  /** 无参/true 形态：el-form 校验通过才 resolve（与旧 vendored getFormData 语义一致） */
  getFormData(needValidation: true): Promise<VFormDataModel>
  getFieldWidgets(): VFormFieldCtrl[]
  disableWidgets(list: Array<VFormFieldCtrl | null | undefined>): void
  enableWidgets?(list: Array<VFormFieldCtrl | null | undefined>): void
  setGlobalDisabled?(flag: boolean): void
  setFieldValue(name: string, value: unknown): void
  resetForm(): void
}

/** 初始化链共享状态 refs（便于视图初始化与路由切换全量重置） */
export interface MyReportBootstrapRefs {
  isFormMenu: Ref<boolean>
  staffId: Ref<string>
  entId: Ref<string>
  mode: Ref<string>
  performanceCycle: Ref<number | string | undefined>
  isDisabled: Ref<boolean>
  ratingFormId: Ref<number | string | '' | undefined>
  contentType: Ref<number | string>
  evaluationType: Ref<number | string>
  carryForwardEnabled: Ref<number | string>
  gradeScaleCode: Ref<string>
  gradeOptions: Ref<GradeOptionItem[]>
  employeeFormState: Ref<number | string | '' | undefined>
  leaderFormFillInTime: Ref<string>
  refusalNote: Ref<string | null | undefined>
  contentFormData: Ref<EvaluationFormDataMap>
  employeeList: Ref<EvaluationFormDataMap>
  globalReadonly: Ref<boolean>
  employeeEdit: Ref<boolean>
  leaderEdit: Ref<boolean>
  shouldShowAdditionalContent: Ref<boolean>
  timeOut: Ref<boolean>
  performanceDisable: Ref<boolean>
  notConfiguredForm: Ref<boolean>
  alreadyScored: Ref<boolean>
  formJson: Ref<VFormDocument>
  formLock: Ref<boolean>
}

/** 初始化链依赖的状态与能力（由页面注入） */
export interface MyReportBootstrapDeps extends MyReportBootstrapRefs {
  settingsExtend: UsePerformanceSettingsReturn
  getRenderer: () => MyReportRendererApi | null
  startCountdown: () => void
}

/** 创建初始化链共享状态 refs（旧 Report.vue:122-233 默认值） */
export function createMyReportBootstrapRefs(): MyReportBootstrapRefs {
  return {
    isFormMenu: ref(false),
    staffId: ref(''),
    entId: ref(''),
    mode: ref(''),
    performanceCycle: ref<number | string | undefined>(0),
    isDisabled: ref(false),
    ratingFormId: ref<number | string | '' | undefined>(''),
    contentType: ref<number | string>(0),
    evaluationType: ref<number | string>(0),
    carryForwardEnabled: ref<number | string>(0),
    gradeScaleCode: ref(''),
    gradeOptions: ref<GradeOptionItem[]>([]),
    employeeFormState: ref<number | string | '' | undefined>(''),
    leaderFormFillInTime: ref(''),
    refusalNote: ref<string | null | undefined>(''),
    contentFormData: ref<EvaluationFormDataMap>({}),
    employeeList: ref<EvaluationFormDataMap>({}),
    globalReadonly: ref(false),
    employeeEdit: ref(false),
    leaderEdit: ref(false),
    shouldShowAdditionalContent: ref(true),
    timeOut: ref(false),
    performanceDisable: ref(false),
    notConfiguredForm: ref(false),
    alreadyScored: ref(false),
    formJson: ref<VFormDocument>(createEmptyReportFormJson()),
    formLock: ref(true)
  }
}

/** 全量重置初始化链状态 refs（保持 formLock=true，待 runInitializeChain 结尾解锁） */
export function resetBootstrapRefs(refs: MyReportBootstrapRefs): void {
  refs.isFormMenu.value = false
  refs.staffId.value = ''
  refs.entId.value = ''
  refs.mode.value = ''
  refs.performanceCycle.value = 0
  refs.isDisabled.value = false
  refs.ratingFormId.value = ''
  refs.contentType.value = 0
  refs.evaluationType.value = 0
  refs.carryForwardEnabled.value = 0
  refs.gradeScaleCode.value = ''
  refs.gradeOptions.value = []
  refs.employeeFormState.value = ''
  refs.leaderFormFillInTime.value = ''
  refs.refusalNote.value = ''
  refs.contentFormData.value = {}
  refs.employeeList.value = {}
  refs.globalReadonly.value = false
  refs.employeeEdit.value = false
  refs.leaderEdit.value = false
  refs.shouldShowAdditionalContent.value = true
  refs.timeOut.value = false
  refs.performanceDisable.value = false
  refs.notConfiguredForm.value = false
  refs.alreadyScored.value = false
  refs.formJson.value = createEmptyReportFormJson()
  refs.formLock.value = true
}

/** 旧 data 默认空表单文档（:124-143），经归一补齐 schema 缺省键 */
export function createEmptyReportFormJson(): VFormDocument {
  return normalizeVFormDocument({
    widgetList: [],
    formConfig: {
      modelName: 'formData',
      refName: 'vForm',
      rulesName: 'rules',
      labelWidth: 80,
      labelPosition: 'left',
      size: '',
      labelAlign: 'label-left-align',
      cssCode: '',
      customClass: '',
      functions: '',
      layoutType: 'PC'
    }
  })
}

export function useMyReportBootstrap(deps: MyReportBootstrapDeps) {
  const route = useRoute()
  let bootstrapSeq = 0
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let retrySleepResolve: ((proceed: boolean) => void) | null = null

  function clearBootstrapTimers(): void {
    if (retryTimer !== null) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
    if (retrySleepResolve) {
      const resolve = retrySleepResolve
      retrySleepResolve = null
      resolve(false)
    }
  }

  function waitRetryDelay(ms: number): Promise<boolean> {
    clearBootstrapTimers()
    return new Promise((resolve) => {
      retrySleepResolve = resolve
      retryTimer = setTimeout(() => {
        retryTimer = null
        retrySleepResolve = null
        resolve(true)
      }, ms)
    })
  }

  /** 旧 checkSource :329-331：无 query.staffId 即员工本人模式 */
  function checkSource(): void {
    deps.isFormMenu.value = !route.query.staffId
  }

  /** 旧 getQuery :403-412：领导模式取 query 并清 entId；员工模式取登录用户信息并清 mode */
  function getQuery(): void {
    if (!deps.isFormMenu.value) {
      const rawStaffId = route.query.staffId
      const rawMode = route.query.mode
      deps.staffId.value = Array.isArray(rawStaffId)
        ? String(rawStaffId[0] ?? '')
        : String(rawStaffId ?? '')
      deps.mode.value = Array.isArray(rawMode) ? String(rawMode[0] ?? '') : String(rawMode ?? '')
      deps.entId.value = ''
    } else {
      // 与旧 util.storage.local.get('userInfo') 同一存储键（auth store 初始化自 swStorage 'userInfo'）
      const { userInfo } = useAuthStore()
      deps.staffId.value = userInfo?.staffId != null ? String(userInfo.staffId) : ''
      deps.entId.value = userInfo?.entId != null ? String(userInfo.entId) : ''
      deps.mode.value = ''
    }
  }

  /** 旧 getStaffAssessmentRule :1198-1216：异常降级默认值 + gradeOptions fallback */
  async function loadStaffAssessmentRule(seq: number): Promise<void> {
    try {
      const rule = await getStaffAssessmentRule({ staffId: deps.staffId.value })
      if (seq !== bootstrapSeq) return
      if (rule) {
        deps.contentType.value = Number(rule.contentType) || 0
        deps.evaluationType.value = Number(rule.evaluationType) || 0
        deps.carryForwardEnabled.value = Number(rule.carryForwardEnabled) || 0
        deps.performanceCycle.value = Number(rule.performanceCycle) || 0
        deps.gradeScaleCode.value = rule.gradeScaleCode || DEFAULT_GRADE_SCALE_CODE
      }
    } catch (error) {
      if (seq !== bootstrapSeq) return
      console.error('getStaffAssessmentRule failed:', error)
    }
    if (seq !== bootstrapSeq) return
    deps.gradeOptions.value = normalizeGradeOptions(null)
  }

  /** 旧 getPersonalSetting :343-352：data=='' 视为无个人设置 */
  async function loadPersonalSetting(seq: number): Promise<void> {
    const res = await getPersonalSetting()
    if (seq !== bootstrapSeq) return
    if (res != '') {
      deps.performanceCycle.value =
        res.performanceCycle != null && res.performanceCycle !== '' ? res.performanceCycle : 0
      deps.isDisabled.value = res.disableAssessment == 1
      deps.ratingFormId.value = res.ratingFormId
    }
  }

  /** 旧 getFormData :480-495：存量填报数据解析与状态量回填 */
  async function loadContentFormData(seq: number): Promise<void> {
    const data = await getEmployeeEvaluationData({ staffId: deps.staffId.value })
    if (seq !== bootstrapSeq) return
    const parsed = parseContentFormData(data)
    if (parsed) {
      deps.contentFormData.value = parsed.contentFormData
      deps.employeeFormState.value = parsed.employeeFormState
      deps.refusalNote.value = parsed.refusalNote
      if (parsed.leaderFormFillInTime) {
        deps.leaderFormFillInTime.value = parsed.leaderFormFillInTime
      }
    }
  }

  /** 四拦截态判定并落状态（旧 shouldStartCountdown :354-394），命中即起倒计时 */
  function applyGuardState(): void {
    const result = resolveReportGuardState({
      isFormMenu: deps.isFormMenu.value,
      performanceCycle: deps.performanceCycle.value,
      enableEmployeePerformance: deps.settingsExtend.enableEmployeePerformance.value,
      enableManagerPerformance: deps.settingsExtend.enableManagerPerformance.value,
      employeeReportDeadline: deps.settingsExtend.employeeReportDeadline.value ?? '',
      managerReportDeadline: deps.settingsExtend.managerReportDeadline.value ?? '',
      employeeFormState: deps.employeeFormState.value,
      ratingFormId: deps.ratingFormId.value,
      isDisabled: deps.isDisabled.value,
      leaderFormFillInTime: deps.leaderFormFillInTime.value
    })
    deps.timeOut.value = result.timeOut
    deps.performanceDisable.value = result.performanceDisable
    deps.notConfiguredForm.value = result.notConfiguredForm
    deps.isDisabled.value = result.isDisabled
    deps.alreadyScored.value = result.alreadyScored
    deps.shouldShowAdditionalContent.value = result.proceed
    if (!result.proceed) {
      deps.startCountdown()
    }
  }

  /** 旧 fetchFormJson :430-477：3 次重试；空数据落未配置态；耗尽弹网络错误 */
  async function fetchFormJson(
    seq: number,
    maxRetries = 3,
    retryCount = 0
  ): Promise<boolean | undefined> {
    if (seq !== bootstrapSeq) return false
    const param = { staffId: deps.staffId.value, entId: deps.entId.value }
    try {
      const res = await getJson(param)
      if (seq !== bootstrapSeq) return false
      if (res == '') {
        deps.shouldShowAdditionalContent.value = false
        deps.notConfiguredForm.value = true
        deps.startCountdown()
      } else {
        const normalized = normalizeVFormDocument(res)
        deps.formJson.value = normalized
        const renderer = deps.getRenderer()
        if (!renderer) {
          throw new Error('表单引用不存在')
        }
        renderer.setFormJson(normalized)
      }
    } catch {
      if (seq !== bootstrapSeq) return false
      if (retryCount < maxRetries - 1) {
        const proceed = await waitRetryDelay(2000 * (retryCount + 1))
        if (!proceed || seq !== bootstrapSeq) return false
        return fetchFormJson(seq, maxRetries, retryCount + 1)
      }
      alertNetworkError(seq)
      deps.shouldShowAdditionalContent.value = false
      deps.notConfiguredForm.value = true
      return false
    }
  }

  /** 旧 handleNetworkError :466-477：可重试弹窗，确认后重走初始化链 */
  function alertNetworkError(seq: number): void {
    if (seq !== bootstrapSeq) return
    ElMessageBox.alert('网络连接异常，请检查网络后重试', '提示', {
      confirmButtonText: '重试',
      showCancelButton: true,
      cancelButtonText: '取消',
      callback: (action: 'confirm' | 'cancel' | 'close') => {
        if (seq !== bootstrapSeq) return
        if (action === 'confirm') {
          void runInitializeChain()
        }
      }
    })
  }

  /** 旧 fetchFormData :497-512：回填存量数据（LI-046 等级先 String 化） */
  async function applyContentFormData(): Promise<void> {
    if (!deps.isFormMenu.value && deps.employeeFormState.value == 0) {
      return
    }
    const stored = deps.contentFormData.value
    if (!(JSON.stringify(stored) === '{}')) {
      deps.employeeList.value = stored
      backfillGradeAsString(deps.employeeList.value)
      const renderer = deps.getRenderer()
      if (!renderer) {
        throw new Error('表单引用不存在')
      }
      renderer.resetForm()
      renderer.setFormData(deps.employeeList.value)
    }
  }

  /** 旧 setFormViewMode :514-531：员工已提交/领导 read → 全表只读 */
  function setFormViewMode(): void {
    if (deps.isFormMenu.value) {
      if (deps.employeeFormState.value == 1) {
        deps.globalReadonly.value = true
      } else {
        deps.employeeEdit.value = true
      }
    } else if (deps.mode.value == 'read') {
      deps.globalReadonly.value = true
    } else {
      deps.leaderEdit.value = true
    }
  }

  /** 旧 executeViewMode + globalDisableEdit :534-543 */
  function executeViewMode(): void {
    if (!deps.globalReadonly.value) return
    const renderer = deps.getRenderer()
    if (!renderer) {
      throw new Error('表单引用不存在')
    }
    renderer.disableWidgets(renderer.getFieldWidgets())
  }

  /**
   * 旧 initializeForm :300-327：主链顺序与异常兜底一致，
   * 末尾 formLock 翻转解锁 formChange（:320）。
   */
  async function runInitializeChain(): Promise<void> {
    const seq = ++bootstrapSeq
    clearBootstrapTimers()
    try {
      checkSource()
      getQuery()
      await loadStaffAssessmentRule(seq)
      if (seq !== bootstrapSeq) return
      await deps.settingsExtend.loadPerformanceSettings()
      if (seq !== bootstrapSeq) return
      if (deps.isFormMenu.value) {
        await loadPersonalSetting(seq)
        if (seq !== bootstrapSeq) return
      }
      await loadContentFormData(seq)
      if (seq !== bootstrapSeq) return
      applyGuardState()
      if (deps.shouldShowAdditionalContent.value) {
        // 拦截态切换回正常态时需等待 VFormJsonRenderer 挂载就绪
        await nextTick()
        if (seq !== bootstrapSeq) return
        const jsonResult = await fetchFormJson(seq)
        if (seq !== bootstrapSeq) return
        if (jsonResult !== false && deps.shouldShowAdditionalContent.value) {
          await applyContentFormData()
          if (seq !== bootstrapSeq) return
          setFormViewMode()
          executeViewMode()
        }
      }
      deps.formLock.value = !deps.formLock.value
    } catch {
      if (seq !== bootstrapSeq) return
      ElMessageBox.alert('页面加载失败，请刷新页面重试', '提示', {
        confirmButtonText: '确定'
      })
    }
  }

  /** 作废未完成初始化请求、清理重试定时器并复位全部依赖 refs */
  function resetBootstrapState(): void {
    bootstrapSeq += 1
    clearBootstrapTimers()
    resetBootstrapRefs(deps)
  }

  if (getCurrentInstance()) {
    onUnmounted(() => {
      bootstrapSeq += 1
      clearBootstrapTimers()
    })
  }

  return { runInitializeChain, resetBootstrapState }
}
