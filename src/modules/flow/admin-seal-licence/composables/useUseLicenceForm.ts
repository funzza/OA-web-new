/**
 * 证照使用申请表单状态与流程动作编排（任务卡 T-0049 流程 1）
 * 对照旧前端 UseLicenceApply.vue（932 行）：
 * - 516-533（init 新建/详情分支）、601-639（getDetail 回填）
 * - 534-549（vaildBegin/vaildEnd）、550-580（添加弹窗交互）、656-685（onEditOk/onDelete）
 * - 730-757（initformInfo）、759-821（onSubmit/onSave）
 * 框架固定模式对齐 src/modules/flow/holiday/composables/useHolidayForm.ts
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getLicenceUseInfoApi,
  saveLicenceUseApi,
  submitLicenceUseApi,
  type LicenceSelectRow,
  type LicenceUseDetail
} from '@/api/flow/admin-seal-licence'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { LicenceUseFormData } from '../types'
import { formatDateDisplay, getTodayDateStr } from '../utils/date'
import {
  buildLicenceUsePayload,
  buildLicenceUseWfTitle,
  checkUseBackTimeOrder,
  createInitialLicenceUseForm,
  mergeLicenceRowsById,
  toFormDateValue,
  validateLicenceUseForSubmit
} from './licence-pure'
import { hasNonEmptyValue, resolveSealLicenceSaveHint } from './formProgress'

/** 证照使用申请表单组合式函数（对齐 useHolidayForm 固定模式） */
export function useUseLicenceForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const isInitializing = ref(true)
  const switchType = ref(1)
  const opinion = ref('')
  const licences = ref<LicenceSelectRow[]>([])
  const delId = ref(0)
  const showLicenceModal = ref(false)
  const showProjectModal = ref(false)
  // 旧页面 data.wfInstId 取自路由且保存后不更新，证照信息库据此预勾选（原样承接）
  const gridWfInstId = ref<number | string>(Number(route.query.wfInstId) || 0)

  const form = reactive<LicenceUseFormData>(
    createInitialLicenceUseForm(
      (route.query.wfInstId as string) || null,
      (route.query.wfId as string) || null
    )
  )

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)

  // 旧页面打印按钮为注释态，不传 canPrint（打印不显示）
  const flowActions = computed(() => resolveFlowActions(flowState.value))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  const defaultWfTitle = computed(() =>
    buildLicenceUseWfTitle({
      userName: form.applyManName,
      isProject: form.isProject,
      projectName: form.projectName,
      useDesc: form.useDesc
    })
  )

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题自动生成' },
    { id: 'section-apply', number: '02', title: '申请信息', subtitle: '申请人、部门与关联项目' },
    {
      id: 'section-usetime',
      number: '03',
      title: '用证信息',
      subtitle: '拿证时间、还证时间与用途说明'
    },
    {
      id: 'section-licences',
      number: '04',
      title: '申请证照清单',
      subtitle: '从证照信息库勾选用证照'
    }
  ]

  const applyPendingCount = computed(() =>
    String(form.isProject) === '1' && !hasNonEmptyValue(form.projectName) ? 1 : 0
  )

  const useTimePendingCount = computed(() => {
    let missing = 0
    if (!hasNonEmptyValue(form.useTime)) missing += 1
    if (!hasNonEmptyValue(form.backTime)) missing += 1
    if (!hasNonEmptyValue(form.useDay)) missing += 1
    if (!hasNonEmptyValue(form.useDesc)) missing += 1
    return missing
  })

  const licencesPendingCount = computed(() => (licences.value.length > 0 ? 0 : 1))

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': 'done',
    'section-apply': applyPendingCount.value === 0 ? 'done' : 'todo',
    'section-usetime': useTimePendingCount.value === 0 ? 'done' : 'todo',
    'section-licences': licencesPendingCount.value === 0 ? 'done' : 'todo'
  }))

  const saveHint = computed(() => {
    const missingLabels: string[] = []
    if (applyPendingCount.value > 0) missingLabels.push('关联项目')
    if (!hasNonEmptyValue(form.useTime)) missingLabels.push('拿证时间')
    if (!hasNonEmptyValue(form.backTime)) missingLabels.push('预计还证时间')
    if (!hasNonEmptyValue(form.useDay)) missingLabels.push('借证天数')
    if (!hasNonEmptyValue(form.useDesc)) missingLabels.push('用途说明')
    if (licencesPendingCount.value > 0) missingLabels.push('申请证照清单')
    return resolveSealLicenceSaveHint(flowState.value, missingLabels)
  })

  // 旧 ok computed 边输入边算：编辑态下自动维护流程标题（新建即有值）
  watch(
    () => [form.isProject, form.projectName, form.useDesc],
    () => {
      if (isInitializing.value || !isFormEdit.value) return
      form.wfTitle = defaultWfTitle.value
    }
  )

  // 是否与项目关联为「否」时清空项目信息（旧 ok computed else 分支）
  watch(
    () => form.isProject,
    (val) => {
      if (isInitializing.value) return
      form.isProjectName = String(val) === '1' ? '是' : '否'
      if (String(val) !== '1') {
        form.bidId = ''
        form.projectName = ''
        form.projectCode = ''
      }
    }
  )

  // 拿证时间/预计还证时间互校验（旧 vaildBegin/vaildEnd）
  watch(
    () => form.useTime,
    (val) => {
      if (isInitializing.value || !isFormEdit.value) return
      const res = checkUseBackTimeOrder(val, form.backTime, 'useTime')
      if (!res.valid) {
        ElMessage.warning(res.message || '用证时间不能大于还证时间')
        form.useTime = ''
      }
    }
  )
  watch(
    () => form.backTime,
    (val) => {
      if (isInitializing.value || !isFormEdit.value) return
      const res = checkUseBackTimeOrder(form.useTime, val, 'backTime')
      if (!res.valid) {
        ElMessage.warning(res.message || '还证时间不能小于用证时间')
        form.backTime = ''
      }
    }
  )

  /** 详情回填：按字段名显式赋值（禁止旧式 hasOwnProperty 遍历） */
  function applyDetail(detail: LicenceUseDetail) {
    const wf = detail.wfBaseMsg || {}
    const use = detail.licenceUse || {}
    licences.value = detail.licences || []

    form.wfTitle = wf.wfTitle || ''
    form.importance =
      wf.importance !== undefined && wf.importance !== null ? String(wf.importance) : '1'
    form.wfId = (wf.wfId as string) || (route.query.wfId as string) || null
    form.isProject =
      use.isProject !== undefined && use.isProject !== null ? String(use.isProject) : '1'
    form.isProjectName = String(form.isProject) === '1' ? '是' : '否'
    form.applyManName = use.applyManName || ''
    form.orgName = use.orgName || ''
    form.applyMan = (use.applyMan ?? wf.applyMan ?? '') as string | number
    form.applyDate = formatDateDisplay(use.applyDate ?? wf.applyDate)
    // 编辑态为 Date 对象、只读态为 'YYYY-MM-DD' 展示串（模型字段按展示串声明，运行时双形态）
    form.useTime = toFormDateValue(use.useTime, isFormEdit.value) as string
    form.backTime = toFormDateValue(use.backTime, isFormEdit.value) as string
    form.useDay = use.useDay !== undefined && use.useDay !== null ? String(use.useDay) : ''
    form.bidId = (use.bidId ?? '') as string | number
    form.projectName = use.projectName || ''
    form.projectCode = use.projectCode || ''
    form.useDesc = use.useDesc || ''
  }

  async function initForm() {
    isInitializing.value = true
    try {
      const instId = route.query.wfInstId
      Object.assign(
        form,
        createInitialLicenceUseForm(
          (instId as string) || null,
          (route.query.wfId as string) || null
        )
      )
      licences.value = []
      delId.value = 0
      opinion.value = ''
      switchType.value = 1
      gridWfInstId.value = Number(instId) || 0

      if (instId && Number(instId) > 0) {
        form.wfInstId = instId as string
        const detail = await getLicenceUseInfoApi(instId as string)
        applyDetail(detail)
      } else {
        const u = authStore.userInfo
        form.wfId = (route.query.wfId as string) || null
        form.applyDate = getTodayDateStr()
        form.applyManName = u?.userName || ''
        form.applyMan = (u?.userId as string) || ''
        form.orgName = u?.orgName || ''
        form.isProjectName = String(form.isProject) === '1' ? '是' : '否'
      }
    } finally {
      isInitializing.value = false
    }
  }

  /* ---------------- 证照添加弹窗交互（旧 550-580 / 656-685） ---------------- */

  function addLicence() {
    showLicenceModal.value = true
  }

  /** 弹窗「确定」：按 licenceId 去重合并（旧 onEditOk） */
  function onLicenceConfirm(rows: LicenceSelectRow[]) {
    licences.value = mergeLicenceRowsById(licences.value, rows)
  }

  function onLicenceDelete(index: number) {
    const row = licences.value[index]
    if (!row) return
    ElMessageBox.confirm('提示', '您确认删除该条数据吗？', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
      .then(() => {
        // delId 变化触发 LicenceInfoGrid 移除勾选并重载
        delId.value = row.licenceId as number
        licences.value.splice(index, 1)
      })
      .catch(() => {
        // 用户取消删除
      })
  }

  /* ---------------- 关联项目选单（旧 doSelectProject/onProjectOk） ---------------- */

  function onProjectSelected(project: {
    bidId?: number | string
    projectName?: string
    projectCode?: string
  }) {
    form.bidId = (project.bidId ?? '') as string | number
    form.projectName = project.projectName || ''
    form.projectCode = project.projectCode || ''
    showProjectModal.value = false
  }

  /* ---------------- 保存/提交（旧 onSave/onSubmit） ---------------- */

  // 保存不做表单校验（旧 onSave 直接保存）
  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const res = await saveLicenceUseApi(buildLicenceUsePayload(form, licences.value))
        if (res !== undefined && res !== null && res !== '') {
          form.wfInstId = res as string
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const res = validateLicenceUseForSubmit(form, licences.value)
        if (!res.valid) {
          ElMessage.warning(res.message || '表单校验未通过')
          return false
        }
        return true
      },
      onSubmit: (staffId) =>
        submitLicenceUseApi(buildLicenceUsePayload(form, licences.value, staffId))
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
  const handlePrint = () => actionController.printProcess()

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.isH,
      route.query.taskId,
      route.query.tacheCode
    ],
    () => {
      void initForm()
    }
  )

  onMounted(() => {
    void initForm()
  })

  return {
    form,
    licences,
    delId,
    showLicenceModal,
    showProjectModal,
    gridWfInstId,
    opinion,
    switchType,
    sections,
    sectionStatus,
    applyPendingCount,
    useTimePendingCount,
    licencesPendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    defaultWfTitle,
    initForm,
    addLicence,
    onLicenceConfirm,
    onLicenceDelete,
    onProjectSelected,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
