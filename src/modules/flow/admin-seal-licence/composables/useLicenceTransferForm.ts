/**
 * 证照转出、借调、注销申请表单状态与流程动作编排（任务卡 T-0049 流程 3）
 * 对照旧前端 LicenceTransferApply.vue（922 行）：
 * - 526-545（init 新建/详情分支）、885-909（getDetail 回填）
 * - 721-794（添加弹窗交互 onAddOk/onModRowClick/treeSel）、590-619（附件增删）
 * - 796-824（initformInfo）、826-883（onSubmit/onSave）
 * 旧页面打印按钮启用（resolveFlowActions 传 canPrint: true）
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getLicenceTransferInfoApi,
  saveLicenceTransferApi,
  submitLicenceTransferApi,
  type LicenceSelectRow,
  type LicenceTransferDetail
} from '@/api/flow/admin-seal-licence'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { LicenceTransferFormData, LicenceTransferTypeOption, UploadedFileItem } from '../types'
import { formatDateDisplay, getTodayDateStr } from '../utils/date'
import {
  buildLicenceTransferPayload,
  buildLicenceTransferWfTitle,
  createInitialLicenceTransferForm,
  mergeLicenceRowsById,
  validateLicenceTransferForSubmit,
  withTransferRowDefaults
} from './licence-pure'
import { resolveSealLicenceSaveHint } from './formProgress'

/** 办理类型下拉项（旧 LicenceTransferApply.vue:396-401 typeOptions） */
export const LICENCE_TRANSFER_TYPE_OPTIONS: LicenceTransferTypeOption[] = [
  { text: '请选择...', value: '' },
  { text: '转出', value: 0 },
  { text: '借调', value: 1 },
  { text: '注销', value: 2 }
]

/** 证照转出借调注销申请表单组合式函数（对齐 useHolidayForm 固定模式） */
export function useLicenceTransferForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const isInitializing = ref(true)
  const switchType = ref(1)
  const opinion = ref('')
  const licences = ref<LicenceSelectRow[]>([])
  const attaches = ref<UploadedFileItem[]>([])
  const delId = ref(0)
  const showLicenceModal = ref(false)
  // 旧页面 data.wfInstId 取自路由且保存后不更新，证照信息库据此预勾选（原样承接）
  const gridWfInstId = ref<number | string>(Number(route.query.wfInstId) || 0)
  const typeOptions = LICENCE_TRANSFER_TYPE_OPTIONS

  const form = reactive<LicenceTransferFormData>(
    createInitialLicenceTransferForm(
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

  // 旧页面打印按钮启用（显式允许打印）
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  const defWfTitle = computed(() => buildLicenceTransferWfTitle(form.applyManName))

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题自动生成' },
    { id: 'section-apply', number: '02', title: '申请信息', subtitle: '申请人、部门与办理类型' },
    {
      id: 'section-receiver',
      number: '03',
      title: '接收单位信息',
      subtitle: '接收单位、联系人与备注说明'
    },
    { id: 'section-licences', number: '04', title: '证照明细', subtitle: '从证照信息库勾选证照' },
    { id: 'section-attaches', number: '05', title: '附件区域', subtitle: '相关证明材料上传与查看' }
  ]

  const licencesPendingCount = computed(() => (licences.value.length > 0 ? 0 : 1))

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': 'done',
    'section-apply': 'done',
    'section-receiver': 'optional',
    'section-licences': licencesPendingCount.value === 0 ? 'done' : 'todo',
    'section-attaches': 'optional'
  }))

  const saveHint = computed(() => {
    const missingLabels = licencesPendingCount.value > 0 ? ['证照明细'] : []
    return resolveSealLicenceSaveHint(flowState.value, missingLabels)
  })

  /** 详情回填：按字段名显式赋值（禁止旧式 hasOwnProperty 遍历） */
  function applyDetail(detail: LicenceTransferDetail) {
    const wf = detail.wfBaseMsg || {}
    const ext = detail.licenceTransferExtend || {}
    licences.value = detail.licenseList || []
    attaches.value = detail.attaches || []

    form.wfTitle = wf.wfTitle || ''
    form.importance =
      wf.importance !== undefined && wf.importance !== null ? String(wf.importance) : '1'
    form.wfId = (wf.wfId as string) || (route.query.wfId as string) || null
    const rawIsHide = ext.isHide ?? wf.isHide
    form.isHide =
      rawIsHide !== undefined && rawIsHide !== null && rawIsHide !== '' ? String(rawIsHide) : '0'
    form.applyManName = ext.applyManName || ''
    form.applyMan = (ext.applyMan ?? wf.applyMan ?? '') as string | number
    form.orgName = ext.orgName || ''
    // 旧代码：申请时间始终格式化展示（该字段模板恒只读）
    form.applyDate = formatDateDisplay(ext.applyDate ?? wf.applyDate)
    form.type =
      ext.type !== undefined &&
      ext.type !== null &&
      ext.type !== '' &&
      !Number.isNaN(Number(ext.type))
        ? Number(ext.type)
        : ''
    form.receiverEnterprise = ext.receiverEnterprise || ''
    form.linkMan = ext.linkMan || ''
    form.phone = ext.phone || ''
    form.remark = ext.remark || ''
  }

  async function initForm() {
    isInitializing.value = true
    try {
      const instId = route.query.wfInstId
      Object.assign(
        form,
        createInitialLicenceTransferForm(
          (instId as string) || null,
          (route.query.wfId as string) || null
        )
      )
      licences.value = []
      attaches.value = []
      delId.value = 0
      opinion.value = ''
      switchType.value = 1
      gridWfInstId.value = Number(instId) || 0

      if (instId && Number(instId) > 0) {
        form.wfInstId = instId as string
        const detail = await getLicenceTransferInfoApi(instId as string)
        applyDetail(detail)
      } else {
        const u = authStore.userInfo
        form.wfId = (route.query.wfId as string) || null
        form.applyDate = getTodayDateStr()
        form.applyManName = u?.userName || ''
        form.applyMan = (u?.userId as string) || ''
        form.orgName = u?.orgName || ''
      }
    } finally {
      isInitializing.value = false
    }
  }

  /* ---------------- 证照添加弹窗交互（旧 721-794） ---------------- */

  function addLicence() {
    showLicenceModal.value = true
  }

  /** 弹窗「确定」：按 licenceId 去重并注入默认值（旧 onAddOk） */
  function onLicenceConfirm(rows: LicenceSelectRow[]) {
    const withDefaults = rows.map(withTransferRowDefaults)
    licences.value = mergeLicenceRowsById(licences.value, withDefaults)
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

  /* ---------------- 保存/提交（旧 onSave/onSubmit） ---------------- */

  // 保存不做表单校验（旧 onSave 直接保存）
  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const res = await saveLicenceTransferApi(
          buildLicenceTransferPayload(form, licences.value, attaches.value)
        )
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
        const res = validateLicenceTransferForSubmit(licences.value)
        if (!res.valid) {
          ElMessage.warning(res.message || '表单校验未通过')
          return false
        }
        return true
      },
      onSubmit: (staffId) =>
        submitLicenceTransferApi(
          buildLicenceTransferPayload(form, licences.value, attaches.value, staffId)
        )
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
    attaches,
    delId,
    showLicenceModal,
    gridWfInstId,
    typeOptions,
    opinion,
    switchType,
    sections,
    sectionStatus,
    licencesPendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    defWfTitle,
    initForm,
    addLicence,
    onLicenceConfirm,
    onLicenceDelete,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
