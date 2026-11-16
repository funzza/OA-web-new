/**
 * 保证金返还申请表单状态与流程动作编排
 * 对照旧前端 BailBackApply.vue（636 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - data.form 字段与校验规则：:164-247（depositType/backAmount/backDate 必填，bidName 仅提示不校验）
 * - 万元金额五位数提示 watch：:262-270（backAmount，单位万元）
 * - 六状态量：:298-323；init/getDetail/选单回填：:341-416
 * - initformInfo 载荷：:439-458（扁平表单 + wfBaseMsg 四键，backDate 走 formatTimeStamp，无附件）
 * - onSubmit（先查项目再 validateForm）：:460-491；onSave（校验全注释直接保存）：:506-532
 * - 打印：:360-378；旧表单无附件区域、无 applyDate 字段，行为原样承接
 * 落实：D15 六状态承接、D18 单文件 ≤400 行、接口契约零改动
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getDictValuesApi } from '@/api/sys/dict'
import {
  getDepBackApi,
  saveDepBackApi,
  submitDepBackApi,
  type BidProjectSelectItem,
  type ProjectBidFlowPayload
} from '@/api/flow/project-bid'
import type { FlowSectionItem } from '@/flow/types'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { ProjectBidDictItem } from '../types'
import { buildDefaultWfTitle, formatDateText, mergeDeclaredValues } from '../utils/projectBidPure'
import {
  buildBailBackPayload,
  toLegacyEditDate,
  validateBailBackForm
} from '../utils/bailGuaranteePure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

/** 保证金返还申请表单模型（旧 BailBackApply.vue:164-247 data.form 扁平化，无 applyDate） */
export interface BailBackFormModel {
  wfInstId: string | number
  wfId: string | number
  wfTitle: string
  importance: string | number
  nextStaffId: string | number
  applyMan: string | number
  applyManName: string
  bidId: string | number
  bidName: string
  projectCode: string | number
  projectCateName: string
  depositType: string | number
  depositTypeName: string
  backAmount: string | number
  /** 编辑态为 Date（旧 vue-datepicker-local 绑定），只读态为 yyyy-MM-dd 文本 */
  backDate: string | Date
  remark: string
  [key: string]: unknown
}

function createForm(): BailBackFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    bidId: '',
    bidName: '',
    projectCode: '',
    projectCateName: '',
    depositType: '',
    depositTypeName: '',
    backAmount: '',
    backDate: '',
    remark: ''
  }
}

export function useBailBackForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const depositTypeList = ref<ProjectBidDictItem[]>([])
  const showProjectModal = ref(false)
  const form = reactive<BailBackFormModel>(createForm())
  const wanPrompt = useWanAmountPrompt()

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

  /** 旧 ok computed（:282-285）：申请人_项目名_保证金返还申请，编辑态实时覆盖 wfTitle */
  const defWfTitle = computed(() =>
    buildDefaultWfTitle(authStore.userInfo?.userName, form.bidName, '保证金返还申请')
  )
  const resolvedWfTitle = computed(() => (isFormEdit.value ? defWfTitle.value : form.wfTitle))

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题' },
    {
      id: 'section-bail-back',
      number: '02',
      title: '保证金返还信息',
      subtitle: '选择投标项目并填写返还金额与返还日期'
    }
  ]

  // 旧 watch 语义：返还金额变更且处于编辑态时提示一次（:262-270）
  watch(
    () => form.backAmount,
    (val) => {
      wanPrompt.checkAmount('backAmount', val, isFormEdit.value)
    }
  )

  // 旧 ok computed（:282-285）副作用：编辑态实时生成流程标题并写回表单；只读态保留后端标题
  watch(resolvedWfTitle, (title) => {
    if (isFormEdit.value) {
      form.wfTitle = title
    }
  })

  async function initForm() {
    // 获取保证金类型字典值（旧 :343-345）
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
        const detail = await getDepBackApi({ wfInstId: String(instId) })
        const data = (detail || {}) as Record<string, unknown>
        // 旧 getDetail：先回填 wfBaseMsg，再回填 data（均只覆盖表单已声明键）
        mergeDeclaredValues(form, data.wfBaseMsg as Record<string, unknown>)
        mergeDeclaredValues(form, data)
        if (form.backDate) {
          // 旧 :392-398：编辑态转 Date 供日期控件，只读态格式化为文本
          form.backDate = isFormEdit.value
            ? toLegacyEditDate(form.backDate)
            : formatDateText(form.backDate)
        }
      } catch {
        ElMessage.error('获取保证金返还申请详情失败')
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = (authStore.userInfo?.userId as string) || ''
    }
  }

  /** 旧 doSelectProject（:401-406）：仅编辑态可打开选单 */
  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  /**
   * 旧 onProjectOk（:410-416）：回填 bidId/bidName/projectCode/projectCateName
   * 旧 ProjectModal flag=3（保证金返回）在旧组件中已被注释且不参与请求，新选单不传 flag
   */
  function handleProjectConfirm(project: BidProjectSelectItem) {
    showProjectModal.value = false
    const row = project as unknown as Record<string, unknown>
    form.bidId = project.bidId ?? ''
    form.bidName = project.projectName ?? ''
    form.projectCode = (row.projectCode as string | number) ?? ''
    form.projectCateName = (row.projectCateName as string) ?? ''
  }

  /** 旧 initformInfo（:439-458） */
  function buildPayload(): ProjectBidFlowPayload {
    return buildBailBackPayload(form, resolvedWfTitle.value) as ProjectBidFlowPayload
  }

  /** FlowFieldGrid 编辑值合并（原地写入 reactive 表单，保持 composable 闭包内同一对象引用） */
  function mergeFormUpdate(next: Record<string, unknown>) {
    Object.assign(form, next)
  }

  /** 旧 onSave（:506-532）：校验全注释，直接保存，保存后回写 wfInstId */
  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveDepBackApi(buildPayload())
        if (newInstId !== undefined && newInstId !== null && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  /** 旧 onSubmit（:460-491）：先查项目再 validateForm，随后选人/提交 */
  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const result = validateBailBackForm(form)
        if (!result.valid) {
          ElMessage.warning(result.message)
          return false
        }
        return true
      },
      onSubmit: (staffId) => {
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        return submitDepBackApi(buildPayload())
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
    opinion,
    switchType,
    depositTypeList,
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
