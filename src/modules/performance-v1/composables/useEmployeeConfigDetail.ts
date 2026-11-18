/**
 * 员工考核配置详情页状态与操作（任务卡 T-0037「settings」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/setting/EmployeeConfigDetail.vue script 段 :142-511：
 * data :164-223、computed :225-272、methods :278-511，流程逐一对应；
 * 规则判定与联动归一抽在 employeeConfigPure.ts（可单测）。
 *
 * 边界：等级方案只读展示（后端 gradeScale/options 未就绪，旧 :186/:344-345）；
 * 规则保存不发 gradeScaleCode；考核人成功后仅更新本地 evaluatorStaff 不重拉。
 */

import {
  computed,
  getCurrentInstance,
  onUnmounted,
  reactive,
  ref,
  watch,
  type ComputedRef,
  type Ref
} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getSettingsExtend,
  getStaffAssessmentRule,
  setEmployeeAssessmentRule,
  setEvaluatorStaff,
  setStaffPerformancePeriod,
  toggleStaffAssessment
} from '@/api/performance-v1'
import {
  DEFAULT_GRADE_SCALE_CODE,
  resolveGradeScaleName,
  validateAssessmentRule
} from '@/modules/performance-shared'
import type { StaffItem } from '@/api/staff'
import { useAuthStore } from '@/stores/auth'
import { isPartialAuthority } from './isPartialAuthority'
import {
  CARRY_FORWARD_OPTIONS,
  CONTENT_TYPE_OPTIONS,
  EVALUATION_TYPE_OPTIONS,
  configStatusTagType,
  configStatusText,
  createInitialRuleFormDefaults,
  createInitialStaffInfoDefaults,
  createStaffInfoState,
  cycleSwitchTexts,
  hasRuleChanges,
  isCycleDisabled,
  isScoreTableRule,
  normalizeRuleState,
  resolveRuleFormFields,
  type AssessmentRuleForm,
  type EmployeeConfigStaffInfo
} from './employeeConfigPure'
import { readEmployeeConfigRow, saveEmployeeSettingFilter } from './settingStorage'

export interface UseEmployeeConfigDetailReturn {
  staffInfo: EmployeeConfigStaffInfo
  ruleForm: AssessmentRuleForm
  ruleSaving: Ref<boolean>
  loading: Ref<boolean>
  partialAuthority: Ref<boolean>
  showEvaluatorModal: Ref<boolean>
  contentTypeOptions: Array<{ value: number; label: string }>
  evaluationTypeOptions: Array<{ value: number; label: string }>
  carryForwardOptions: Array<{ value: number; label: string }>
  hasForm: ComputedRef<boolean>
  cycleDisabled: ComputedRef<boolean>
  statusTextValue: ComputedRef<string>
  statusTagTypeValue: ComputedRef<'info' | 'warning' | 'success'>
  ruleChanged: ComputedRef<boolean>
  scoreTableRule: ComputedRef<boolean>
  gradeScaleCodeText: ComputedRef<string>
  goBack: () => void
  refreshAll: () => void
  enableAssessment: () => Promise<void>
  disableAssessment: () => Promise<void>
  switchCycle: (period: number) => Promise<void>
  viewForm: () => void
  editForm: () => void
  openEvaluatorModal: () => void
  onEvaluatorConfirm: (selection: StaffItem | StaffItem[]) => void
  saveAssessmentRule: () => Promise<void>
  onContentTypeChange: (value: number | string) => void
}

/** confirm → boolean（确定 true / 取消 false） */
async function confirmOk(message: string): Promise<boolean> {
  return ElMessageBox.confirm(message, '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(
    () => true,
    () => false
  )
}

export function useEmployeeConfigDetail(): UseEmployeeConfigDetailReturn {
  const staffInfo = createStaffInfoState()

  /** 考核规则表单（旧 :187-192，gradeScaleCode 只读展示不入表单） */
  const ruleForm = reactive<AssessmentRuleForm>(createInitialRuleFormDefaults())
  const ruleFormSnapshot = ref<Partial<AssessmentRuleForm> | null>(null)
  const ruleSaving = ref(false)
  const loading = ref(false)
  let loadSeq = 0

  /** 全局设置（旧 :197-198 默认 true；读取失败保持启用假设 :313-321） */
  const enableEmployeePerformance = ref(true)
  const enableManagerPerformance = ref(true)

  /** 权限（旧 :200-202） */
  const partialAuthority = ref(false)

  /** 考核人弹窗（旧 :203-206） */
  const showEvaluatorModal = ref(false)
  const selectedEvaluatorStaff = ref<StaffItem | null>(null)
  const selectedAssessedStaffId = ref<string | number>('')

  /** 下拉选项（旧 :210-221） */
  const contentTypeOptions = CONTENT_TYPE_OPTIONS
  const evaluationTypeOptions = EVALUATION_TYPE_OPTIONS
  const carryForwardOptions = CARRY_FORWARD_OPTIONS

  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const hasForm = computed(() => Boolean(staffInfo.formId) && staffInfo.formId !== '')
  const cycleDisabled = computed(() =>
    isCycleDisabled(
      staffInfo.performanceCycle,
      enableEmployeePerformance.value,
      enableManagerPerformance.value
    )
  )
  const statusTextValue = computed(() => configStatusText(staffInfo, cycleDisabled.value))
  const statusTagTypeValue = computed(() => configStatusTagType(staffInfo, cycleDisabled.value))
  const ruleChanged = computed(() => hasRuleChanges(ruleForm, ruleFormSnapshot.value))
  const scoreTableRule = computed(() => isScoreTableRule(ruleForm.contentType))
  const gradeScaleCodeText = computed(() =>
    resolveGradeScaleName(staffInfo.gradeScaleCode || DEFAULT_GRADE_SCALE_CODE)
  )

  /** query staffId（旧 :288-293 readRouteQuery） */
  function readRouteQuery() {
    const raw = route.query.staffId
    const staffId = Array.isArray(raw) ? raw[0] : raw
    if (staffId != null && staffId !== '') {
      staffInfo.staffId = staffId
    }
  }

  /** 行缓存回退（旧 :295-301 readCachedRow） */
  function readCachedRow() {
    const cached = readEmployeeConfigRow(staffInfo.staffId)
    if (cached) {
      Object.assign(staffInfo, cached)
    }
  }

  /** 全局启用开关（旧 :313-321，失败保持启用假设） */
  async function getPerformanceSettings(seq: number) {
    try {
      const data = await getSettingsExtend()
      if (seq !== loadSeq) return
      enableEmployeePerformance.value = Boolean(data?.enableEmployeePerformance)
      enableManagerPerformance.value = Boolean(data?.enableManagerPerformance)
    } catch {
      // fallback: assume enabled（旧 :318-320）
    }
  }

  /** 组装规则表单（旧 :361-368） */
  function applyRuleForm(source: {
    contentType?: number | string | null
    evaluationType?: number | string | null
    carryForwardEnabled?: number | string | null
  }) {
    Object.assign(ruleForm, resolveRuleFormFields(staffInfo.staffId, source))
  }

  /** 拉取考核规则，失败回退缓存行（旧 :323-342 loadAssessmentRule） */
  async function loadAssessmentRule(seq: number) {
    try {
      const rule = await getStaffAssessmentRule({ staffId: staffInfo.staffId })
      if (seq !== loadSeq) return
      if (rule) {
        Object.assign(staffInfo, rule)
        applyRuleForm(rule)
      } else {
        applyRuleForm(staffInfo)
      }
    } catch {
      if (seq !== loadSeq) return
      // 规则接口失败时，回退到列表缓存行数据（旧 :338-341）
      applyRuleForm(staffInfo)
    }
  }

  /**
   * 装载后的状态归一（旧 :347-359 normalizeState）：快照先于联动归一采集
   * （旧时序原样，快照值与归一值不一致时保存按钮即刻可用），指标评分表
   * 强制分数制且不续入。
   */
  function normalizeState() {
    const snapshot = {
      contentType: ruleForm.contentType,
      evaluationType: ruleForm.evaluationType,
      carryForwardEnabled: ruleForm.carryForwardEnabled
    }
    const normalized = normalizeRuleState(ruleForm)
    ruleForm.contentType = normalized.contentType
    ruleForm.evaluationType = normalized.evaluationType
    ruleForm.carryForwardEnabled = normalized.carryForwardEnabled
    ruleFormSnapshot.value = snapshot
  }

  /** 内容结构切换联动（旧 :372-378 onContentTypeChange） */
  function onContentTypeChange(value: number | string) {
    const normalized = normalizeRuleState({
      contentType: value,
      evaluationType: ruleForm.evaluationType,
      carryForwardEnabled: ruleForm.carryForwardEnabled
    })
    ruleForm.contentType = normalized.contentType
    ruleForm.evaluationType = normalized.evaluationType
    ruleForm.carryForwardEnabled = normalized.carryForwardEnabled
  }

  /** 保存考核规则（旧 :380-408；失败提示走统一拦截器，输入不丢弃） */
  async function saveAssessmentRule() {
    const validation = validateAssessmentRule({
      formId: staffInfo.formId,
      contentType: ruleForm.contentType !== '' ? Number(ruleForm.contentType) : undefined,
      evaluationType: ruleForm.evaluationType !== '' ? Number(ruleForm.evaluationType) : undefined,
      carryForwardEnabled:
        ruleForm.carryForwardEnabled !== '' ? Number(ruleForm.carryForwardEnabled) : undefined
    })
    if (!validation.valid) {
      ElMessage.warning(validation.message)
      return
    }
    ruleSaving.value = true
    try {
      await setEmployeeAssessmentRule({
        staffId: ruleForm.staffId,
        contentType: ruleForm.contentType,
        evaluationType: ruleForm.evaluationType,
        carryForwardEnabled: ruleForm.carryForwardEnabled
      })
      ElMessage.success('考核规则配置成功')
      ruleFormSnapshot.value = {
        contentType: ruleForm.contentType,
        evaluationType: ruleForm.evaluationType,
        carryForwardEnabled: ruleForm.carryForwardEnabled
      }
    } catch {
      // 错误提示由 http 统一拦截器弹出
    } finally {
      ruleSaving.value = false
    }
  }

  /** 返回列表并写回页码（旧 :410-414 goBack） */
  function goBack() {
    saveEmployeeSettingFilter(route.query.curPage)
    void router.push({ path: '/performance/EmployeeSetting' })
  }

  /** 刷新（旧 :416-425 refreshAll） */
  function refreshAll() {
    const seq = ++loadSeq
    loading.value = true
    Promise.all([getPerformanceSettings(seq), loadAssessmentRule(seq)])
      .catch(() => {
        // 拦截器已提示
      })
      .finally(() => {
        if (seq !== loadSeq) return
        normalizeState()
        loading.value = false
      })
  }

  /** 启用考核（旧 :427-437） */
  async function enableAssessment() {
    const ok = await confirmOk('确认启用该员工的绩效考核？启用后该员工需参与绩效考核。')
    if (!ok) return
    try {
      await toggleStaffAssessment({ staffId: staffInfo.staffId, status: '0' })
      ElMessage.success('启用成功')
      staffInfo.disableAssessment = 0
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  /** 停用考核（旧 :439-449） */
  async function disableAssessment() {
    const ok = await confirmOk(
      '选择停用，则该员工无需参与绩效考核，您选择停用绩效考核的是：' +
        staffInfo.staffName +
        '。您确认停用吗？'
    )
    if (!ok) return
    try {
      await toggleStaffAssessment({ staffId: staffInfo.staffId, status: '1' })
      ElMessage.success('停用成功，该员工已无需参与绩效考核。')
      staffInfo.disableAssessment = 1
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  /** 周期切换（旧 :451-463 switchCycle；同值直接返回） */
  async function switchCycle(period: number) {
    if (staffInfo.performanceCycle == period) return
    const texts = cycleSwitchTexts(period)
    const ok = await confirmOk('确认将该员工的考核周期切换为' + texts.confirmSuffix + '？')
    if (!ok) return
    try {
      await setStaffPerformancePeriod({ staffId: staffInfo.staffId, period })
      ElMessage.success('考核周期已切换为' + texts.successSuffix)
      staffInfo.performanceCycle = period
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  /** 查看考核表（旧 :465-470 viewForm） */
  function viewForm() {
    void router.push({
      path: '/performance/FormRender',
      query: { formId: staffInfo.formId, staffId: staffInfo.staffId, entId: staffInfo.entId }
    })
  }

  /** 编辑考核表（旧 :472-483 editForm） */
  function editForm() {
    void router.push({
      path: '/performance/FormDesigner',
      query: {
        staffId: staffInfo.staffId,
        createMan: authStore.userInfo?.staffId,
        orgId: staffInfo.orgId,
        entId: staffInfo.entId,
        curPage: route.query.curPage
      }
    })
  }

  /** 打开考核人弹窗（旧 :485-489 openEvaluatorModal） */
  function openEvaluatorModal() {
    selectedAssessedStaffId.value = staffInfo.staffId
    selectedEvaluatorStaff.value = null
    showEvaluatorModal.value = true
  }

  /** 保存考核人（旧 :495-509；成功仅更新本地 evaluatorStaff 不重拉） */
  async function saveEvaluatorRelation() {
    const evaluator = selectedEvaluatorStaff.value
    if (!evaluator || !evaluator.staffId) {
      ElMessage.warning('请选择考核人')
      return
    }
    const ok = await confirmOk(
      '您正在将 ' +
        staffInfo.staffName +
        ' 的考核人配置为：' +
        evaluator.staffName +
        '，您确认提交吗？'
    )
    if (!ok) return
    try {
      await setEvaluatorStaff({
        assessedStaffId: selectedAssessedStaffId.value,
        evaluatorStaffId: evaluator.staffId
      })
      ElMessage.success('考核人配置成功')
      staffInfo.evaluatorStaff = evaluator.staffName
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  /** 选人弹窗单选回传 → 保存考核人关系（旧 :491-509） */
  function onEvaluatorConfirm(selection: StaffItem | StaffItem[]) {
    const staff = Array.isArray(selection) ? selection[0] : selection
    selectedEvaluatorStaff.value = staff ?? null
    void saveEvaluatorRelation()
  }

  /** 全量复位详情状态并作废未完成请求 */
  function resetConfigDetailState() {
    loadSeq += 1
    Object.assign(staffInfo, createInitialStaffInfoDefaults())
    Object.assign(ruleForm, createInitialRuleFormDefaults())
    ruleFormSnapshot.value = null
    ruleSaving.value = false
    loading.value = false
    showEvaluatorModal.value = false
    selectedEvaluatorStaff.value = null
    selectedAssessedStaffId.value = ''
    enableEmployeePerformance.value = true
    enableManagerPerformance.value = true
  }

  /** 初始化（旧 :279-286 init 顺序原样） */
  async function init() {
    const seq = ++loadSeq
    readRouteQuery()
    readCachedRow()
    partialAuthority.value = isPartialAuthority()
    await getPerformanceSettings(seq)
    if (seq !== loadSeq) return
    await loadAssessmentRule(seq)
    if (seq !== loadSeq) return
    normalizeState()
  }

  const ownPath = route.path
  watch(
    () => route.query,
    () => {
      if (route.path !== ownPath) return
      resetConfigDetailState()
      void init()
    }
  )

  if (getCurrentInstance()) {
    onUnmounted(() => {
      loadSeq += 1
    })
  }

  void init()

  return {
    staffInfo,
    ruleForm,
    ruleSaving,
    loading,
    partialAuthority,
    showEvaluatorModal,
    contentTypeOptions,
    evaluationTypeOptions,
    carryForwardOptions,
    hasForm,
    cycleDisabled,
    statusTextValue,
    statusTagTypeValue,
    ruleChanged,
    scoreTableRule,
    gradeScaleCodeText,
    goBack,
    refreshAll,
    enableAssessment,
    disableAssessment,
    switchCycle,
    viewForm,
    editForm,
    openEvaluatorModal,
    onEvaluatorConfirm,
    saveAssessmentRule,
    onContentTypeChange
  }
}
