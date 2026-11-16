/**
 * 外地经营证明开具/注销申请表单（共享工厂 + 开具入口）
 * 对照旧前端 ForeignBusiCert.vue 与 ForeignBusiCancel.vue（两文件逐行同构，差异仅
 * 页面标题、defWfTitle 后缀与 furtherOper.wfCode；注销入口见 useForeignBusiCancelForm.ts）
 * 依据：T-0051 §2.2 第 4 条、D15 六状态、D18 门禁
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
  getFurtherOperInfoApi,
  saveFurtherOperApi,
  submitFurtherOperApi,
  getBuildProjectDetailApi,
  type BuildProjectSelectItem
} from '@/api/flow/project-bid'
import {
  mergeDeclaredValues,
  buildDefaultWfTitle,
  joinProvinceCity,
  todayDateText
} from '../utils/projectBidPure'
import {
  applyWfBaseMsgValues,
  buildForeignOperPayload,
  validateForeignOperForm
} from '../utils/certProgressPure'
import type { FlowSectionItem } from '@/flow/types'

/** 开具/注销差异化配置（旧两文件仅有的实质差异） */
export interface ForeignOperFormConfig {
  /** 旧 getUploadData:448 furtherOper.wfCode */
  wfCode: string
  /** 旧 defWfTitle 后缀（页面标题） */
  wfTitleSuffix: string
}

/** 外经证表单模型（旧 data.form 扁平化；type 别名以获得隐式索引签名） */
export type ForeignOperFormModel = {
  importance: string | number
  wfTitle: string
  wfId: string | number | null
  nextStaffId: string | number | null
  wfInstId: string | number | null
  projectName: string
  projectId: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  bidDate: string | number
  applyPrice: string | number
  bidPrice: string | number
  contractor: string
  contractorPhone: string | number
  address: string
}

function createInitialForm(): ForeignOperFormModel {
  return {
    // 旧 form.wfBaseMsg.importance 默认 '1'（ForeignBusiCert.vue:185-187）
    importance: '1',
    wfTitle: '',
    wfId: '',
    nextStaffId: '',
    wfInstId: '',
    projectName: '',
    projectId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    bidDate: '',
    applyPrice: '',
    bidPrice: '',
    contractor: '',
    contractorPhone: '',
    address: ''
  }
}

/**
 * 外经证开具/注销共享表单编排
 * 对照旧前端 ForeignBusiCert.vue:362-520（init/getBusiCert/getProjectMsg/onProjectOk/
 * getUploadData/onSubmit/doSubmit/onSave）
 */
export function useForeignOperForm(config: ForeignOperFormConfig) {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const projectSelectVisible = ref(false)

  const form = reactive<ForeignOperFormModel>(createInitialForm())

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

  // 旧 defWfTitle computed（:338-340）
  const defaultWfTitle = computed(() =>
    buildDefaultWfTitle(form.applyManName, form.projectName, config.wfTitleSuffix)
  )

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '流程基础信息',
      subtitle: '流程标题由系统按规则自动生成'
    },
    {
      id: 'section-project',
      number: '02',
      title: '项目信息',
      subtitle: '点击选择在建项目后自动回填项目基础信息'
    }
  ]

  /** 旧 getProjectMsg（:402-411）：project/build/get 恒带 isH:0，回填 5 项 */
  async function loadProjectMsg(projectId: string | number) {
    if (projectId === '' || projectId === null || projectId === undefined) return
    const detail = await getBuildProjectDetailApi(projectId)
    const base = detail?.projectBase || {}
    form.bidDate = (base.bidDate ?? '') as string | number
    form.bidPrice = (base.bidPrice ?? '') as string | number
    form.contractor = (base.contractor ?? '') as string
    form.contractorPhone = (base.contractorPhone ?? '') as string | number
    form.address = joinProvinceCity(base.provinceName, base.cityName)
  }

  /** 旧 init + getBusiCert（:362-400） */
  async function loadDetail() {
    if (form.wfInstId && Number(form.wfInstId) > 0) {
      const detail = await getFurtherOperInfoApi({ wfInstId: form.wfInstId as string })
      applyWfBaseMsgValues(
        form as unknown as Record<string, unknown>,
        detail?.wfBaseMsg as Record<string, unknown> | undefined
      )
      mergeDeclaredValues(
        form as unknown as Record<string, unknown>,
        detail?.furtherOper as Record<string, unknown> | undefined
      )
      await loadProjectMsg(form.projectId)
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = (authStore.userInfo?.userId as string) || ''
    }
  }

  function openProjectSelect() {
    if (!isFormEdit.value) return
    projectSelectVisible.value = true
  }

  /** 旧 onProjectOk（:417-426） */
  function handleProjectConfirm(project: BuildProjectSelectItem) {
    projectSelectVisible.value = false
    form.projectId = (project.projectId ?? '') as string | number
    form.projectName = (project.projectName ?? '') as string
    form.bidDate = (project.bidDate ?? '') as string | number
    form.bidPrice = (project.bidPrice ?? '') as string | number
    form.contractor = (project.contractor ?? '') as string
    form.contractorPhone = (project.contractorPhone ?? '') as string | number
    form.address = joinProvinceCity(project.provinceName, project.cityName)
  }

  function handleProjectCancel() {
    projectSelectVisible.value = false
  }

  /** 旧 onSubmit（:457-487）：projectName 必选拦截 + validateForm */
  function checkBeforeSubmit(): boolean {
    if (!form.projectName) {
      ElMessage.warning('请选择项目！')
      return false
    }
    const res = validateForeignOperForm(form as unknown as Record<string, unknown>)
    if (!res.valid) {
      ElMessage.warning(res.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 onSave（:498-520）保存前不校验（校验代码被注释），原样保留
      onSave: async () => {
        const newInstId = await saveFurtherOperApi(
          buildForeignOperPayload({
            form: form as unknown as Record<string, unknown>,
            wfCode: config.wfCode,
            defaultWfTitle: defaultWfTitle.value
          })
        )
        if (newInstId !== null && newInstId !== undefined && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
        // 旧 onSave:517 保存后 getBusiCert 重取
        await loadDetail()
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkBeforeSubmit,
      onSubmit: async (staffId) => {
        await submitFurtherOperApi(
          buildForeignOperPayload({
            form: form as unknown as Record<string, unknown>,
            wfCode: config.wfCode,
            defaultWfTitle: defaultWfTitle.value,
            nextStaffId: staffId
          })
        )
        // 旧 doSubmit:492 提交后清空 wfInstId
        form.wfInstId = ''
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

/** 外地经营证明开具申请（wfCode: 'furtherOper'，旧 ForeignBusiCert.vue:448） */
export function useForeignBusiCertForm() {
  return useForeignOperForm({
    wfCode: 'furtherOper',
    wfTitleSuffix: '外地经营证明审批申请'
  })
}
