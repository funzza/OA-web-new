/**
 * 保证金支付申请表单状态与流程动作编排
 * 对照旧前端 BailPayApply.vue（907 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - data.form 字段与校验规则：:287-456（outName/outAccount/outBank 必填；inName/inAccount/inBank
 *   的 required 被注释保持非必填；depositDesc 仅 branch==2 展示且必填）
 * - 万元金额五位数提示 watch：:459-483（deposit/bidAmount/transferAmount 三处）
 * - 六状态量：:511-536；init/getDetail/选单回填：:555-644
 * - initformInfo 载荷：:702-723；onSubmit（先查项目、branch==1 跳过 depositDesc）：:725-761；
 *   onSave（校验全注释直接保存）：:775-801；打印：:578-596
 * 落实：D15 六状态承接、D18 单文件 ≤400 行、接口契约零改动
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getDictValuesApi } from '@/api/sys/dict'
import {
  getDepPayApi,
  saveDepPayApi,
  submitDepPayApi,
  type BidProjectSelectItem,
  type ProjectBidFlowPayload
} from '@/api/flow/project-bid'
import type { UploadedFileItem } from '@/api/file'
import type { FlowSectionItem } from '@/flow/types'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { ProjectBidDictItem } from '../types'
import {
  buildDefaultWfTitle,
  formatDateText,
  mergeDeclaredValues,
  todayDateText
} from '../utils/projectBidPure'
import {
  buildBailPayPayload,
  isOldViewMode,
  toLegacyEditDate,
  validateBailPayForm
} from '../utils/bailGuaranteePure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

/** 保证金支付申请表单模型（旧 BailPayApply.vue:287-438 data.form 扁平化） */
export interface BailPayFormModel {
  wfInstId: string | number
  wfId: string | number
  wfTitle: string
  importance: string | number
  nextStaffId: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  bidName: string
  bidId: string | number
  openDate: string
  depositType: string | number
  depositTypeName: string
  deposit: string | number
  bidAmount: string | number
  transferAmount: string | number
  /** 编辑态为 Date（旧 vue-datepicker-local 绑定），只读态为 yyyy-MM-dd 文本 */
  endDate: string | Date
  inName: string
  inAccount: string
  inBank: string
  outName: string
  outAccount: string
  outBank: string
  remark: string
  depositDesc: string
  [key: string]: unknown
}

/** 旧 watch 万元提示字段（BailPayApply.vue:459-483） */
const WAN_AMOUNT_KEYS = ['deposit', 'bidAmount', 'transferAmount'] as const

function createForm(): BailPayFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    bidName: '',
    bidId: '',
    openDate: '',
    depositType: '',
    depositTypeName: '',
    deposit: '',
    bidAmount: '',
    transferAmount: '',
    endDate: '',
    inName: '',
    inAccount: '',
    inBank: '',
    outName: '',
    outAccount: '',
    outBank: '',
    remark: '',
    depositDesc: ''
  }
}

export function useBailPayForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const depositTypeList = ref<ProjectBidDictItem[]>([])
  const showProjectModal = ref(false)
  /** 旧 data.oldViewMode（:455）：true 为万元旧视图，false 为元口径 */
  const oldViewMode = ref(false)
  const form = reactive<BailPayFormModel>(createForm())
  const wanPrompt = useWanAmountPrompt()

  /** 总/分公司区分（旧 init :556 读取 $route.query.branch） */
  const branch = computed(() => route.query.branch)

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })
  const isFormEdit = computed(() => flowState.value.isFormEdit)

  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))

  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  /** 旧 ok computed（:495-498）：申请人_项目名_保证金支付申请，编辑态实时覆盖 wfTitle */
  const defWfTitle = computed(() =>
    buildDefaultWfTitle(authStore.userInfo?.userName, form.bidName, '保证金支付申请')
  )
  const resolvedWfTitle = computed(() => (isFormEdit.value ? defWfTitle.value : form.wfTitle))

  const sections = computed<FlowSectionItem[]>(() => {
    const items: FlowSectionItem[] = [
      { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题' },
      {
        id: 'section-bid',
        number: '02',
        title: '项目与投标保证金信息',
        subtitle: '选择投标项目并填写保证金与到账截止日期'
      },
      {
        id: 'section-out-account',
        number: '03',
        title: '转出账户信息',
        subtitle: '转出账户名称、账号与开户行'
      }
    ]
    // 保证金配比情况说明：仅总公司（branch==2）展示（旧 :165-171）
    if (String(branch.value) === '2') {
      items.push({
        id: 'section-deposit-desc',
        number: String(items.length + 1).padStart(2, '0'),
        title: '保证金配比情况说明',
        subtitle: '描述各方保证金的配比关系及利息情况'
      })
    }
    items.push(
      {
        id: 'section-in-account',
        number: String(items.length + 1).padStart(2, '0'),
        title: '转入账户信息',
        subtitle: '转入账户名称、账号与开户行'
      },
      {
        id: 'section-attach',
        number: String(items.length + 1).padStart(2, '0'),
        title: '附件区域',
        subtitle: '汇款单等相关证明材料上传与查看'
      }
    )
    return items
  })

  // 旧 watch 语义：任一万元字段变更且处于编辑态时提示一次（:459-483）
  watch(
    WAN_AMOUNT_KEYS.map((key) => () => form[key]),
    (values) => {
      values.forEach((val, idx) =>
        wanPrompt.checkAmount(WAN_AMOUNT_KEYS[idx], val, isFormEdit.value)
      )
    }
  )

  // 旧 ok computed（:495-498）副作用：编辑态实时生成流程标题并写回表单；只读态保留后端标题
  watch(resolvedWfTitle, (title) => {
    if (isFormEdit.value) {
      form.wfTitle = title
    }
  })

  async function initForm() {
    // 获取保证金类型字典值（旧 :559-561）
    try {
      const dictRes = await getDictValuesApi('depositType')
      depositTypeList.value = dictRes || []
    } catch {
      depositTypeList.value = []
    }

    const instId = route.query.wfInstId
    if (instId) {
      form.wfInstId = String(instId)
      try {
        const detail = await getDepPayApi({ wfInstId: String(instId) })
        const data = (detail || {}) as Record<string, unknown>
        // 旧 getDetail：先回填 wfBaseMsg，再回填 data（均只覆盖表单已声明键）
        mergeDeclaredValues(form, data.wfBaseMsg as Record<string, unknown>)
        mergeDeclaredValues(form, data)
        oldViewMode.value = isOldViewMode(data.transferAmountType)
        attachs.value = (data.attachs as UploadedFileItem[]) || []
        form.applyDate = formatDateText(form.applyDate)
        form.openDate = formatDateText(form.openDate)
        if (form.endDate) {
          // 旧 :618-624：编辑态转 Date 供日期控件，只读态格式化为文本
          form.endDate = isFormEdit.value
            ? toLegacyEditDate(form.endDate)
            : formatDateText(form.endDate)
        }
      } catch {
        ElMessage.error('获取保证金支付申请详情失败')
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = (authStore.userInfo?.userId as string) || ''
    }
  }

  /** 旧 doSelectProject（:629-634）：仅编辑态可打开选单 */
  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  /** 旧 onProjectOk（:638-644）：回填 bidId/bidName/bidAmount/openDate */
  function handleProjectConfirm(project: BidProjectSelectItem) {
    showProjectModal.value = false
    form.bidId = project.bidId ?? ''
    form.bidName = project.projectName ?? ''
    form.bidAmount = project.projectCost ?? ''
    form.openDate = formatDateText(project.bidOpenDate)
  }

  /** 旧 initformInfo（:702-723） */
  function buildPayload(): ProjectBidFlowPayload {
    return buildBailPayPayload(form, attachs.value, resolvedWfTitle.value) as ProjectBidFlowPayload
  }

  /**
   * FlowFieldGrid 编辑值合并（原地写入 reactive 表单，保持 composable 闭包内同一对象引用）
   * 说明：FlowFieldGrid 以整件快照方式 emit update:modelValue，若由模板 v-model 直接改写
   * 绑定会断开 composable 内部引用，故显式合并（详见任务汇报「共享层改进建议」）
   */
  function mergeFormUpdate(next: Record<string, unknown>) {
    Object.assign(form, next)
  }

  /** 旧 onSave（:775-801）：校验全注释，直接保存，保存后回写 wfInstId */
  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveDepPayApi(buildPayload())
        if (newInstId !== undefined && newInstId !== null && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  /** 旧 onSubmit（:725-761）：先查项目 → branch==1 跳过 depositDesc → validateForm → 选人/提交 */
  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const result = validateBailPayForm(form, branch.value)
        if (!result.valid) {
          ElMessage.warning(result.message)
          return false
        }
        return true
      },
      onSubmit: (staffId) => {
        // 旧 selDealManOk（:835-844）：选人后写 nextStaffId 再提交
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        return submitDepPayApi(buildPayload())
      }
    })

  const handleFinishProc = () =>
    actionController.finishProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      note: opinion.value
    })

  const handleBackDirect = () => actionController.openBackDirect()
  const handleRecall = () => actionController.recallProcess(route.query.taskId as string)
  const handleCancel = () =>
    actionController.cancelProcess({
      wfInstId: form.wfInstId,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => printWithFallback()

  onMounted(() => {
    initForm()
  })

  return {
    form,
    attachs,
    opinion,
    switchType,
    depositTypeList,
    oldViewMode,
    sections,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    wanPrompt,
    defWfTitle,
    resolvedWfTitle,
    showProjectModal,
    openProjectModal,
    handleProjectConfirm,
    mergeFormUpdate,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
