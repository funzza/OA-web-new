/**
 * 项目进度登记表单 composable
 * 对照旧前端 ProjectProgressRegistration.vue（759 行，基准 commit
 * 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 接口：/busi/projectProgress/{info,submit,save}（旧 store/modules/flow/form/project_manage/index.js:139-147）
 * 业务体键名 stmProjectProgressExtend、附件键名 attachList（旧 initformInfo:583-588）
 */

import { reactive, ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import {
  getProjectProgressInfoApi,
  saveProjectProgressApi,
  submitProjectProgressApi,
  type BuildProjectSelectItem
} from '@/api/flow/project-bid'
import type { UploadedFileItem } from '@/api/file'
import {
  mergeDeclaredValues,
  buildDefaultWfTitle,
  formatDateText,
  todayDateText
} from '../utils/projectBidPure'
import {
  applyWfBaseMsgValues,
  buildProjectProgressPayload,
  validateProjectProgressForm
} from '../utils/certProgressPure'
import type { FlowSectionItem } from '@/flow/types'

/** 项目进度登记表单模型（旧 data.form 扁平化；type 别名以获得隐式索引签名） */
export type ProjectProgressFormModel = {
  nextStaffId: string | number | null
  wfInstId: string | number | null
  wfId: string | number | null
  wfTitle: string
  importance: string | number
  isHide: string | number
  applyManName: string
  applyMan: string | number
  orgName: string
  applyDate: string
  projectId: string | number
  projectName: string
  projectCode: string
  completeProducation: string | number
  /** 以下三项为旧代码遗留隐藏字段（模板已注释），仅随载荷透传，不参与校验 */
  measuredAmount: string
  totalCost: string
  allocateFund: string
  remark: string
}

function createInitialForm(): ProjectProgressFormModel {
  return {
    nextStaffId: '',
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyManName: '',
    applyMan: '',
    orgName: '',
    applyDate: '',
    projectId: '',
    projectName: '',
    projectCode: '',
    completeProducation: '',
    measuredAmount: '',
    totalCost: '',
    allocateFund: '',
    remark: ''
  }
}

export function useProjectProgressForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const projectSelectVisible = ref(false)

  const form = reactive<ProjectProgressFormModel>(createInitialForm())

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)

  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  // 旧 defWfTitle computed（:403-405）
  const defaultWfTitle = computed(() =>
    buildDefaultWfTitle(form.projectName, form.applyManName, '项目进度登记')
  )

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '流程基础信息',
      subtitle: '流程标题由系统按规则自动生成'
    },
    {
      id: 'section-progress',
      number: '02',
      title: '进度登记信息',
      subtitle: '选择在建项目并填写上报计量产值与进度说明'
    },
    { id: 'section-attach', number: '03', title: '附件区域', subtitle: '相关证明材料上传与查看' }
  ]

  /** 旧 getDetail（:462-488）：wfBaseMsg/stmProjectProgressExtend 回填 + attachList */
  async function loadDetail() {
    if (form.wfInstId && Number(form.wfInstId) > 0) {
      const detail = await getProjectProgressInfoApi({ wfInstId: form.wfInstId as string })
      applyWfBaseMsgValues(
        form as unknown as Record<string, unknown>,
        detail?.wfBaseMsg as Record<string, unknown> | undefined
      )
      mergeDeclaredValues(
        form as unknown as Record<string, unknown>,
        detail?.stmProjectProgressExtend as Record<string, unknown> | undefined
      )
      // 旧代码附件读取键为 attachList（:471）
      attachs.value = (detail?.attachList as UploadedFileItem[]) || []
      // 旧 getDetail:484 本意格式化申请登记日期（同处 month 字段已删除导致整段不可达，
      // 疑似缺陷只登记不擅改）；此处仅对实际存在的 applyDate 生效
      if (form.applyDate !== undefined && form.applyDate !== null && form.applyDate !== '') {
        form.applyDate = formatDateText(form.applyDate)
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = (authStore.userInfo?.userId as string) || ''
      form.orgName = authStore.userInfo?.orgName || ''
    }
  }

  function openProjectSelect() {
    if (!isFormEdit.value) return
    projectSelectVisible.value = true
  }

  /** 旧 onProjectOk（:499-504） */
  function handleProjectConfirm(project: BuildProjectSelectItem) {
    projectSelectVisible.value = false
    form.projectId = (project.projectId ?? '') as string | number
    form.projectName = (project.projectName ?? '') as string
    form.projectCode = ((project as Record<string, unknown>).projectCode as string) ?? ''
  }

  function handleProjectCancel() {
    projectSelectVisible.value = false
  }

  /** 旧 onSubmit（:593-603）：validateForm（仅校验模板实际渲染且规则生效字段） */
  function checkBeforeSubmit(): boolean {
    const res = validateProjectProgressForm(form as unknown as Record<string, unknown>)
    if (!res.valid) {
      ElMessage.warning(res.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 onSave（:635-649）保存前不校验，原样保留
      onSave: async () => {
        const newInstId = await saveProjectProgressApi(
          buildProjectProgressPayload({
            form: form as unknown as Record<string, unknown>,
            attachs: attachs.value,
            defaultWfTitle: defaultWfTitle.value
          })
        )
        if (newInstId !== null && newInstId !== undefined && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkBeforeSubmit,
      onSubmit: async (staffId) => {
        // 旧 selDealManOk:687 选中人写回 form.nextStaffId（业务体与 wfBaseMsg 两处均携带）
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        await submitProjectProgressApi(
          buildProjectProgressPayload({
            form: form as unknown as Record<string, unknown>,
            attachs: attachs.value,
            defaultWfTitle: defaultWfTitle.value,
            nextStaffId: staffId
          })
        )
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
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => printWithFallback()

  onMounted(() => {
    form.wfInstId = (route.query.wfInstId as string) || ''
    loadDetail()
  })

  return {
    form,
    attachs,
    opinion,
    switchType,
    defaultWfTitle,
    sections,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    projectSelectVisible,
    openProjectSelect,
    handleProjectConfirm,
    handleProjectCancel,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
