/**
 * 绩效考核打分页（Score）状态与动作（T-0037 subordinate 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/subordinatePerformanceMangement/Score.vue：
 * - init（:170-191）：三请求全量刷新；列表与报送检查失败吞错（旧 .catch(() => {})），
 *   设置加载失败吞错（旧为未捕获 rejection，错误提示同样由 http 拦截器统一弹出）
 * - 查看/评分跳转（:207-212）、关联/取消关联（:214-242）、报送链路（:262-322）、
 *   周期切换（:324-327）、评分禁用判定（:330-340 isSubordinateNotAssessable）
 * - 旧页表格无加载态（:22 引用的 loading 未在 data 定义，emptyText 恒「没有数据」），保持无 loading
 */
import { computed, getCurrentInstance, onUnmounted, ref, type ComputedRef, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  bindOrgPerformance,
  checkCurrentDateSubmission,
  getSubordinatePerformanceAssessmentList,
  submitCurrentPeriodPerformance,
  unBindOrgPerformance
} from '@/api/performance-v1'
import type { SubordinateAssessmentItem } from '@/api/performance-v1'
import {
  STATUS_DISPLAY_TEXT,
  STATUS_TAG_TYPE,
  getOrgPerformanceLevelText,
  getScoreDisplay,
  getSubordinateStatus,
  isSubordinateNotAssessable,
  type PerformanceStatus
} from '@/modules/performance-shared'
import { usePerformanceSettings } from './usePerformanceSettings'
import {
  buildDeadlineMsg,
  buildSubmissionRoster,
  buildSubmitConfirmMessage,
  buildUnfinishedToastMessage,
  findDepartmentCoefficient,
  isDeadlineExpired,
  type SubmissionRoster
} from './subordinateScorePure'

/** 视图消费接口（含 ref 与动作，供模板与单测使用） */
export interface SubordinateScoreViewReturn {
  performanceCycle: Ref<number>
  formList: Ref<SubordinateAssessmentItem[]>
  haveSubmitted: Ref<boolean>
  isSubmissionExpired: ComputedRef<boolean>
  deadlineMsg: ComputedRef<string>
  init: () => Promise<void>
  changePerformanceCycle: (cycle: number) => void
  statusText: (item: SubordinateAssessmentItem) => string
  statusTagType: (item: SubordinateAssessmentItem) => 'info' | 'warning' | 'danger' | 'success'
  scoreDisplay: (item: SubordinateAssessmentItem) => unknown
  orgPerformanceLevelText: (level: unknown) => string
  notAssessable: (item: SubordinateAssessmentItem) => boolean
  examine: (staffId: unknown) => void
  rating: (staffId: unknown) => void
  bindItem: (item: SubordinateAssessmentItem) => Promise<void>
  unBindItem: (staffId: unknown) => Promise<void>
  checkSubordinatePerformanceList: () => void
}

export function useSubordinateScore(): SubordinateScoreViewReturn {
  const router = useRouter()
  const authStore = useAuthStore()
  const settingsComposable = usePerformanceSettings()

  /** 考核周期：0 月度 / 1 季度（旧 :133） */
  const performanceCycle = ref(0)
  /** 下属考核列表（旧 :119 formList） */
  const formList = ref<SubordinateAssessmentItem[]>([])
  /** 本期是否已报送（旧 :121 haveSubmitted） */
  const haveSubmitted = ref(false)

  /** 初始化/刷新序号：防止周期切换或卸载后过期请求回写覆盖 */
  let initSeq = 0
  if (getCurrentInstance()) {
    onUnmounted(() => {
      initSeq += 1
    })
  }

  /** 全量刷新（旧 :170-191 init：列表、报送检查、扩展设置三请求并发） */
  async function init(): Promise<void> {
    const seq = ++initSeq
    // 旧 :172-175：evaluatorStaffId 取登录用户 staffId；未登录为 undefined（序列化时丢弃，与旧一致）
    const evaluatorStaffId = authStore.userInfo?.staffId as number | string
    const cycle = performanceCycle.value

    await Promise.all([
      getSubordinatePerformanceAssessmentList({
        evaluatorStaffId,
        performanceCycle: cycle
      })
        .then((list) => {
          if (seq === initSeq) {
            formList.value = list
          }
        })
        .catch(() => {
          // 旧 :180 .catch(() => {}) 吞错，错误提示由 http 拦截器统一弹出
        }),
      checkCurrentDateSubmission({
        performanceCycle: cycle
      })
        .then((submitted) => {
          if (seq === initSeq) {
            haveSubmitted.value = submitted
          }
        })
        .catch(() => {
          // 同上
        }),
      // 旧 :190 getPerformanceSettings；经地基组 usePerformanceSettings 复用
      settingsComposable.loadPerformanceSettings().catch(() => {
        // 同上
      })
    ])
  }

  /** 周期切换后全量刷新（旧 :324-327 changePerformanceCycle） */
  function changePerformanceCycle(cycle: number): void {
    performanceCycle.value = cycle
    void init()
  }

  /** 状态文案（旧 :252-255）：STATUS_DISPLAY_TEXT 兜底「待填写」 */
  function statusText(item: SubordinateAssessmentItem): string {
    const status = getSubordinateStatus(item)
    return STATUS_DISPLAY_TEXT[status] || '待填写'
  }

  /** 状态 tag 类型（旧 :257-260）：STATUS_TAG_TYPE 兜底 'info' */
  function statusTagType(
    item: SubordinateAssessmentItem
  ): 'info' | 'warning' | 'danger' | 'success' {
    const status: PerformanceStatus = getSubordinateStatus(item)
    return STATUS_TAG_TYPE[status] || 'info'
  }

  /** 评分/等级展示（旧 :42-44 getScoreDisplay） */
  function scoreDisplay(item: SubordinateAssessmentItem): unknown {
    return getScoreDisplay(item)
  }

  /** 部门考核评级文案（旧 :46-51/:244-246） */
  function orgPerformanceLevelText(level: unknown): string {
    return getOrgPerformanceLevelText(level)
  }

  /** 评分按钮禁用判定（旧 :330-340）：selfEvaluation 传 employeeFormState，与旧一致 */
  function notAssessable(item: SubordinateAssessmentItem): boolean {
    return isSubordinateNotAssessable({
      haveSubmitted: haveSubmitted.value,
      formId: item.formId,
      // api 层 disableAssessment 宽标 number|string，shared 入参窄标 number|boolean|null，
      // 运行时透传旧页 item.disableAssessment 原值，此处仅类型层桥接
      disableAssessment: item.disableAssessment as number | boolean | null | undefined,
      selfEvaluation: item.employeeFormState,
      performanceCycle: performanceCycle.value,
      enableSkipSelfEvaluationEmployee: settingsComposable.enableSkipSelfEvaluationEmployee.value,
      enableSkipSelfEvaluationManager: settingsComposable.enableSkipSelfEvaluationManager.value
    })
  }

  /** 查看（旧 :207-209）：跳填报页只读态 */
  function examine(staffId: unknown): void {
    router.push({
      path: '/performance/MyPerformanceReport',
      query: { staffId: staffId as number | string, mode: 'read' }
    })
  }

  /** 评分（旧 :210-212）：跳填报页编辑态 */
  function rating(staffId: unknown): void {
    router.push({
      path: '/performance/MyPerformanceReport',
      query: { staffId: staffId as number | string, mode: 'write' }
    })
  }

  /** 关联部门绩效（旧 :214-231 bindOrgPerformance） */
  async function bindItem(item: SubordinateAssessmentItem): Promise<void> {
    const coefficient = findDepartmentCoefficient(item.orgPerformanceScoreLevel)
    if (!coefficient) {
      // 旧 :217-220：评级不存在阻断
      ElMessage.warning('部门考核评级不存在，无法关联部门绩效')
      return
    }
    try {
      await bindOrgPerformance({
        staffId: item.staffId as number | string,
        // 蛇形参数名为后端契约，原样保留（任务卡约束 2）
        org_performance_coefficient: coefficient
      })
      ElMessage.success('关联成功')
      void init()
    } catch {
      // 失败不刷新（旧 then 才刷新），提示由拦截器统一弹出
    }
  }

  /** 取消关联部门绩效（旧 :233-242 unBindOrgPerformance） */
  async function unBindItem(staffId: unknown): Promise<void> {
    try {
      const message = await unBindOrgPerformance({ staffId: staffId as number | string })
      // 旧 :239 toast("恭喜", res.data)：提示文案为后端返回
      ElMessage.success(String(message ?? ''))
      void init()
    } catch {
      // 失败不刷新，提示由拦截器统一弹出
    }
  }

  /** 报送校验链（旧 :262-308）：未打分 toast 阻断，否则 confirm 后报送 */
  function checkSubordinatePerformanceList(): void {
    const roster: SubmissionRoster = buildSubmissionRoster(formList.value)

    if (roster.unFinishPerformanceNames != '') {
      ElMessage.error(buildUnfinishedToastMessage(roster.unFinishPerformanceNames))
      return
    }

    ElMessageBox.confirm(buildSubmitConfirmMessage(roster), '提示', { type: 'warning' })
      .then(() => {
        void submitCurrentPeriod(roster.staffSize)
      })
      .catch(() => {
        // 用户取消（旧 msg.confirm 的 catch(e => {})），无动作
      })
  }

  /** 报送当期（旧 :310-322）：置 haveSubmitted 并 toast 成功 */
  async function submitCurrentPeriod(staffSize: number): Promise<void> {
    try {
      await submitCurrentPeriodPerformance({
        staffSize,
        performanceCycle: performanceCycle.value
      })
      haveSubmitted.value = true
      ElMessage.success('本期绩效考核报送成功!')
    } catch {
      // 失败不置已报送（旧 then 才置位），提示由拦截器统一弹出
    }
  }

  /** 截止时间是否超时（旧 :140-150；deadline 空值时 Invalid Date 恒未超时，与旧一致） */
  const isSubmissionExpired = computed(() =>
    performanceCycle.value == 0
      ? isDeadlineExpired(settingsComposable.employeeSubmissionDeadline.value)
      : isDeadlineExpired(settingsComposable.managerSubmissionDeadline.value)
  )

  /** 报送截止条幅文案（旧 :151-162） */
  const deadlineMsg = computed(() =>
    performanceCycle.value == 0
      ? buildDeadlineMsg(settingsComposable.employeeSubmissionDeadline.value)
      : buildDeadlineMsg(settingsComposable.managerSubmissionDeadline.value)
  )

  return {
    performanceCycle,
    formList,
    haveSubmitted,
    isSubmissionExpired,
    deadlineMsg,
    init,
    changePerformanceCycle,
    statusText,
    statusTagType,
    scoreDisplay,
    orgPerformanceLevelText,
    notAssessable,
    examine,
    rating,
    bindItem,
    unBindItem,
    checkSubordinatePerformanceList
  }
}
