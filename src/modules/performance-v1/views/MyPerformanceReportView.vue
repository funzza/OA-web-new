<template>
  <div class="my-performance-report">
    <!-- 驳回意见提示卡（旧 Report.vue:6-12） -->
    <div v-if="refusalNoteVisible" class="refusal-note-card">
      <p class="refusal-title">{{ isFormMenu ? '领导驳回意见：' : '您的驳回意见：' }}</p>
      <p class="refusal-content">{{ refusalNote }}</p>
    </div>

    <!-- 主内容区（旧 Report.vue:15-60） -->
    <div v-if="shouldShowAdditionalContent" class="report-main">
      <!-- 状态信息栏：仅员工本人模式（旧 :18-31） -->
      <ReportStatusBar
        v-if="isFormMenu"
        :performance-cycle="performanceCycle"
        :deadline-text="reportDeadlineText"
        :status-text="currentStatusText"
        :status-tag-type="currentStatusTagType"
      />

      <!-- 领导模式评分说明（旧 :33-43） -->
      <div v-if="!isFormMenu" class="leader-description">
        <el-button type="primary" link @click="toggleDescription">
          {{ showDescription ? '收起' : '查看' }}评分说明
        </el-button>
        <transition name="fade">
          <div v-if="showDescription" class="leader-description-body">
            <span
              >如员工工作表现较差或较为优异（打分较高或较低），对其评分后需填写评分说明，简单阐述;</span
            ><br />
            <span>如员工表现一般（分数正常水平），无需填写评分说明，建议不填;</span><br />
            <span>例：考核总分在90以下或95以上,需在员工表现较差/较好的指标上填写评分说明。</span
            ><br />
          </div>
        </transition>
      </div>

      <VFormJsonRenderer
        ref="formRendererRef"
        :form-json="formJson"
        :form-data="formDataProp"
        :option-data="optionData"
        @form-change="onFormChange"
      />

      <!-- 员工模式按钮（旧 :47-52） -->
      <template v-if="isFormMenu">
        <el-button
          v-if="employeeFormState != 1"
          type="primary"
          :disabled="globalReadonly || alreadyScored"
          @click="validateContent"
        >
          填写完成
        </el-button>
        <el-tag v-else-if="alreadyScored" type="success">已评分，不可修改</el-tag>
        <el-tag v-else type="info">已提交，不可修改</el-tag>
      </template>

      <!-- 领导模式按钮（旧 :54-58） -->
      <template v-else>
        <el-button type="primary" :disabled="leaderActionDisabled" @click="markingAction">
          提交评分
        </el-button>
        <el-button
          v-if="isWorkPlan"
          type="warning"
          :disabled="leaderActionDisabled"
          @click="openRefusalDialog"
        >
          驳回
        </el-button>
      </template>
    </div>

    <!-- 四拦截态：展示顺序与旧 v-else-if 链一致（旧 :62-89） -->
    <ReportInterceptState
      v-else-if="notConfiguredForm"
      kind="notConfigured"
      :seconds="countdownSeconds"
    />
    <ReportInterceptState v-else-if="isDisabled" kind="disabled" :seconds="countdownSeconds" />
    <ReportInterceptState
      v-else-if="performanceDisable"
      kind="performanceDisable"
      :seconds="countdownSeconds"
    />
    <ReportInterceptState
      v-else-if="timeOut"
      kind="timeOut"
      :seconds="countdownSeconds"
      :deadline="reportDeadlineText"
    />

    <!-- 确认弹窗（旧 :91-98） -->
    <ReportConfirmDialog
      ref="confirmDialogRef"
      :visible="showModal"
      :enable-employee-performance="enableEmployeePerformanceFlag"
      :submitted="employeeSubmitted"
      :form-json="formJson"
      :option-data="optionData"
      @update:visible="showModal = $event"
      @open="openConfirmDialog"
      @close="closeConfirmDialog"
      @submit="saveEmployeeReportAction"
      @save-draft="saveDraft"
    />

    <!-- 驳回意见弹窗（旧 :100-105） -->
    <ReportRefusalDialog
      :visible="showRefusal"
      :refusal-note="refusalNote"
      @update:visible="showRefusal = $event"
      @update:refusal-note="refusalNote = $event"
      @confirm="doRefusal"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 绩效考核表填报（T-0037 report 组核心页）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue`（1302 行）等价迁移：
 * 初始化链/四拦截态/状态量见 useMyReportBootstrap，分数联动见
 * useMyReportFormChange，提交校验纯函数见 myReportValidation。
 * 行为与旧页一致（含导出无、等级制 String/Number 往返、90/95 评分说明门槛等）。
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { VFormJsonRenderer, type VFormDocument } from '@/flow/dynamic-form'
import {
  CONTENT_TYPE,
  EVALUATION_TYPE,
  STATUS_DISPLAY_TEXT,
  STATUS_TAG_TYPE,
  type GradeOptionItem
} from '@/modules/performance-shared'
import {
  marking as markingApi,
  refusal as refusalApi,
  saveEmployeeReport as saveEmployeeReportApi
} from '@/api/performance-v1'
import { useCountdownGuard } from '@/modules/performance-v1/composables/useCountdownGuard'
import { usePerformanceSettings } from '@/modules/performance-v1/composables/usePerformanceSettings'
import {
  createEmptyReportFormJson,
  useMyReportBootstrap,
  type MyReportRendererApi
} from '@/modules/performance-v1/composables/my-report/useMyReportBootstrap'
import { useMyReportFormChange } from '@/modules/performance-v1/composables/my-report/useMyReportFormChange'
import {
  checkRegularFormData,
  checkWorkPlanFormData,
  validateGradeSubmission,
  validateScoreSubmission
} from '@/modules/performance-v1/composables/my-report/myReportValidation'
import {
  extractRegularEmployeeReportData,
  extractSupervisionEngineerReportData
} from '@/modules/performance-v1/composables/my-report/myReportFormData'
import { resolveCurrentStatus } from '@/modules/performance-v1/composables/my-report/myReportGuardState'
import ReportInterceptState from '@/modules/performance-v1/components/my-report/ReportInterceptState.vue'
import ReportStatusBar from '@/modules/performance-v1/components/my-report/ReportStatusBar.vue'
import ReportConfirmDialog from '@/modules/performance-v1/components/my-report/ReportConfirmDialog.vue'
import ReportRefusalDialog from '@/modules/performance-v1/components/my-report/ReportRefusalDialog.vue'

// ---------- 状态量（按旧实际迁移，旧 Report.vue:122-233） ----------
const isFormMenu = ref(false)
const staffId = ref('')
const entId = ref('')
const mode = ref('')
const performanceCycle = ref<number | string | undefined>(0)
const isDisabled = ref(false)
const ratingFormId = ref<number | string | '' | undefined>('')
const contentType = ref<number | string>(0)
const evaluationType = ref<number | string>(0)
const carryForwardEnabled = ref<number | string>(0)
const gradeScaleCode = ref('')
const gradeOptions = ref<GradeOptionItem[]>([])
const employeeFormState = ref<number | string | '' | undefined>('')
const leaderFormFillInTime = ref('')
const refusalNote = ref<string | null | undefined>('')
const alreadyScored = ref(false)
const formLock = ref(true)
const globalReadonly = ref(false)
const employeeEdit = ref(false)
const leaderEdit = ref(false)
const shouldShowAdditionalContent = ref(true)
const timeOut = ref(false)
const performanceDisable = ref(false)
const notConfiguredForm = ref(false)
const contentFormData = ref<Record<string, unknown>>({})
const employeeList = ref<Record<string, unknown>>({})
const leaderList = ref<Record<string, unknown>>({})
const showModal = ref(false)
const showRefusal = ref(false)
const showDescription = ref(false)
const formJson = ref<VFormDocument>(createEmptyReportFormJson())
// 旧 :form-data="formData" 绑定值从未被赋值（恒为空对象），数据回填走渲染层
// setFormData 指令式调用，这里保持同一形态（稳定空对象避免深度 watch 触发）
const formDataProp: Record<string, unknown> = {}
const optionData: Record<string, unknown> = {}

const formRendererRef = ref<MyReportRendererApi | null>(null)
const confirmDialogRef = ref<InstanceType<typeof ReportConfirmDialog> | null>(null)

const { seconds: countdownSeconds, startCountdown } = useCountdownGuard()
const settingsExtend = usePerformanceSettings()

// ---------- 计算属性（旧 computed :237-283 与模板表达式） ----------
const isWorkPlan = computed(() => contentType.value === CONTENT_TYPE.WORK_PLAN)
const isGradeEvaluation = computed(() => evaluationType.value === EVALUATION_TYPE.GRADE)

const currentStatus = computed(() =>
  resolveCurrentStatus({
    isFormMenu: isFormMenu.value,
    refusalNote: refusalNote.value,
    employeeFormState: employeeFormState.value,
    alreadyScored: alreadyScored.value,
    leaderFormFillInTime: leaderFormFillInTime.value
  })
)
const currentStatusText = computed(() => STATUS_DISPLAY_TEXT[currentStatus.value] || '待填写')
const currentStatusTagType = computed(() => STATUS_TAG_TYPE[currentStatus.value] || 'info')
const reportDeadlineText = computed(() =>
  performanceCycle.value == 0
    ? (settingsExtend.employeeReportDeadline.value ?? '')
    : (settingsExtend.managerReportDeadline.value ?? '')
)
const refusalNoteVisible = computed(
  () => refusalNote.value != '' && refusalNote.value != undefined && employeeFormState.value != 1
)
const leaderActionDisabled = computed(
  () => globalReadonly.value || (refusalNote.value != '' && employeeFormState.value != 1)
)
const employeeSubmitted = computed(() => employeeFormState.value == 1)
const enableEmployeePerformanceFlag = computed(() => settingsExtend.enableEmployeePerformance.value)

// ---------- 初始化链（旧 :300-327，逻辑在 useMyReportBootstrap） ----------
const { runInitializeChain } = useMyReportBootstrap({
  isFormMenu,
  staffId,
  entId,
  mode,
  performanceCycle,
  isDisabled,
  ratingFormId,
  contentType,
  evaluationType,
  carryForwardEnabled,
  gradeScaleCode,
  gradeOptions,
  employeeFormState,
  leaderFormFillInTime,
  refusalNote,
  contentFormData,
  employeeList,
  globalReadonly,
  employeeEdit,
  leaderEdit,
  shouldShowAdditionalContent,
  timeOut,
  performanceDisable,
  notConfiguredForm,
  alreadyScored,
  formJson,
  formLock,
  settingsExtend,
  getRenderer: () => formRendererRef.value,
  startCountdown: () => startCountdown()
})

onMounted(() => {
  void runInitializeChain()
})

// ---------- formChange 联动（旧 :576-729，逻辑在 useMyReportFormChange） ----------
const { handleFormChange } = useMyReportFormChange({
  formLock,
  isWorkPlan,
  contentFormData,
  employeeList,
  leaderList,
  getRenderer: () => formRendererRef.value
})

function onFormChange(fieldName: string, newValue: unknown): void {
  handleFormChange(fieldName, newValue)
}

// ---------- 员工保存/提交（旧 :546-548、731-793、935-946） ----------
function validateContent(): void {
  showModal.value = true
}

/** 旧 openFunction :731-736：弹窗打开时复制当前表单为只读展示 */
function openConfirmDialog(): void {
  void confirmDialogRef.value?.prepareReadOnlyForm(employeeList.value)
}

/** 旧 closeFunction :757-760：空实现，保留钩子契约 */
function closeConfirmDialog(): void {
  // 与旧一致：不做任何处理
}

/** 旧 sendEmployeeReport :762-789：提取数据附 employee_form_state 后 POST */
async function sendEmployeeReport(nextState: number, message: string): Promise<void> {
  const renderer = formRendererRef.value
  if (!renderer) return
  // 无参/true 形态：el-form 校验通过才继续（与旧 vendored getFormData 一致）
  const formValues = await renderer.getFormData(true)
  const employeeReportData = isWorkPlan.value
    ? extractSupervisionEngineerReportData(formValues)
    : extractRegularEmployeeReportData(formValues)
  employeeReportData.employee_form_state = nextState
  saveEmployeeReportApi({ employeeReportData, staffId: staffId.value })
    .then(() => {
      showModal.value = false
      ElMessage.success({ message, duration: 1500 })
    })
    .catch(() => {
      // 后端错误已由 http 层默认提示；防止 unhandled rejection 并清理弹窗（旧 :784-787）
      showModal.value = false
    })
}

/** 旧 saveDraft :935-937 */
function saveDraft(): void {
  void sendEmployeeReport(0, '草稿保存成功，请及时完成修改并提交')
}

/** 旧 saveEmployeeReport :939-946：先 checkFormData，通过后提交并置只读 */
function saveEmployeeReportAction(): void {
  void checkFormData().then((valid) => {
    if (valid) {
      void sendEmployeeReport(1, '提交成功！')
      globalReadonly.value = true
    }
  })
}

/** 旧 checkFormData :791-932：工作计划行校验 / 评分表自评非空校验 */
function checkFormData(): Promise<boolean> {
  const renderer = formRendererRef.value
  if (!renderer) return Promise.resolve(false)
  if (isWorkPlan.value) {
    return renderer.getFormData(true).then((formData) => {
      const result = checkWorkPlanFormData(formData)
      if (!result.isValid) {
        showModal.value = false
        warningToast(result.message ?? '')
        return false
      }
      return true
    })
  }
  return renderer.getFormData(true).then((formData) => {
    const result = checkRegularFormData(formData)
    if (!result.isValid) {
      showModal.value = false
      warningToast(result.message ?? '')
      // 旧 :923-925：延迟 1500ms 才 resolve(false)
      return new Promise<boolean>((resolve) => {
        setTimeout(() => resolve(false), 1500)
      })
    }
    return true
  })
}

// ---------- 领导打分（旧 :1002-1107） ----------
function markingAction(): void {
  const renderer = formRendererRef.value
  if (!renderer) return
  void renderer.getFormData(true).then((formData) => {
    const result = isGradeEvaluation.value
      ? validateGradeSubmission(formData, gradeOptions.value)
      : validateScoreSubmission(formData)
    if (!result.isValid) {
      if (result.message) warningToast(result.message)
      if (result.closeConfirmDialog) showModal.value = false
      return
    }
    markingApi({ leadFormData: result.cleanedFormData, staffId: staffId.value })
      .then(() => {
        ElMessage.success({ message: '打分完成!', duration: 1500 })
        history.back()
      })
      .catch(() => {
        // 后端错误已由 http 层默认提示（旧 :1016-1018 仅防 unhandled rejection）
      })
  })
}

// ---------- 驳回（旧 :549-574） ----------
function openRefusalDialog(): void {
  showRefusal.value = true
}

function doRefusal(): void {
  const note = refusalNote.value
  if (note == '' || note == undefined || note == null) {
    showRefusal.value = false
    warningToast('驳回请批示意见')
    return
  }
  refusalApi({ staffId: staffId.value, refusalNote: note }).then(() => {
    showRefusal.value = false
    ElMessage.success({ message: '驳回成功，请提醒员工及时重新填写考核表上报', duration: 2000 })
    history.back()
  })
}

// ---------- 其他（旧 :1194-1196） ----------
function toggleDescription(): void {
  showDescription.value = !showDescription.value
}

/** 旧 showWarningMessage :1109-1111 */
function warningToast(message: string): void {
  ElMessage.warning({ message, duration: 1500 })
}
</script>

<style scoped lang="scss">
.my-performance-report {
  width: 90%;
  margin: auto;
}

.refusal-note-card {
  padding: 16px;
  margin-bottom: 16px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
}

.refusal-title {
  margin: 0 0 8px 0;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.refusal-content {
  margin: 0;
  font-size: var(--font-size-small);
  color: var(--perf-muted-title);
}

.report-main {
  padding: 24px;
  background: var(--card);
  border-radius: var(--radius-button);
}

.leader-description {
  margin-bottom: 12px;
}

.leader-description-body {
  font-size: var(--font-size-small);
  color: var(--perf-muted-title);
}
</style>
