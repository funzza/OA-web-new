/**
 * 采购申请流程表单状态与流程动作编排（任务卡 T-0050）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - PurchaseApply.vue:263-327（表单模型）、:377-403（wfTitle 生成与 totalMoney 汇总）
 * - :446-462（init）、:483-505（详情回填）、:507-567（明细新增/修改/删除）
 * - :568-582（项目选择）、:661-678（载荷组装）、:680-734（提交校验与保存/提交）
 * 落实：D15（6 状态量原样承接）、D18（单文件 ≤ 400 行、纯函数拆入 toolPurchasePure）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import type { UploadedFileItem } from '@/api/file'
import type { BuildProjectItem } from '@/api/project/build'
import {
  getPurchaseInfoApi,
  savePurchaseApi,
  submitPurchaseApi,
  type PurchaseItem
} from '@/api/flow/admin-general'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { PurchaseFormModel } from '../types'
import { buildAdminGeneralSaveHint, buildNowDate, hasNonEmptyText } from '../utils/adminGeneralPure'
import {
  buildPurchasePayload,
  buildPurchaseTitle,
  calcPurchaseTotalMoney,
  createInitialPurchaseForm,
  mergeDetailIntoForm,
  resolveDetailApplyDate,
  resolveIsProjectName,
  validatePurchaseItemAddForm,
  type PurchaseItemAddForm
} from './toolPurchasePure'

export function usePurchaseApplyForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const itemDialogVisible = ref(false)
  const projectDialogVisible = ref(false)
  /** 明细弹窗编辑行下标，null 表示新增（旧 editRow :252） */
  const editRow = ref<number | null>(null)
  const osList = ref<PurchaseItem[]>([])

  const form = reactive<PurchaseFormModel>(
    createInitialPurchaseForm(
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

  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  /** 附件双向绑定 */
  const attachs = computed<UploadedFileItem[]>({
    get: () => form.attachs,
    set: (val) => {
      form.attachs = val
    }
  })

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '采购基础信息',
      subtitle: '项目关联、采购原因与申请信息'
    },
    { id: 'section-attach', number: '02', title: '附件区域', subtitle: '相关材料上传与查看' },
    { id: 'section-items', number: '03', title: '采购明细', subtitle: '添加拟采购物品并汇总金额' }
  ]

  /* ---------------- 填写进度状态联动（W3-02 P1-2） ---------------- */

  const purchaseMissingLabels = computed<string[]>(() =>
    osList.value.length === 0 ? ['采购明细'] : []
  )

  const itemsStatusText = computed(() =>
    osList.value.length > 0 ? `已添 ${osList.value.length} 项` : '待添加明细'
  )

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base':
      hasNonEmptyText(form.applyManName) && hasNonEmptyText(form.applyDate) ? 'done' : 'todo',
    'section-attach': 'optional',
    'section-items': osList.value.length > 0 ? 'done' : 'todo'
  }))

  const saveHint = computed(() =>
    buildAdminGeneralSaveHint(flowState.value, purchaseMissingLabels.value)
  )

  /** 明细弹窗当前编辑行（null 为新增态） */
  const editingRow = computed<PurchaseItem | null>(() =>
    editRow.value !== null ? (osList.value[editRow.value] ?? null) : null
  )

  /** 重算流程标题（旧 computed ok() :377-386 生成式，优先取申请人姓名防止审批人覆盖） */
  function recalcWfTitle() {
    form.wfTitle = buildPurchaseTitle({
      userName: form.applyManName || authStore.userInfo?.userName || '',
      isProject: form.isProject,
      projectName: form.projectName,
      reason: form.reason
    })
  }

  // isProject 联动（复刻旧 computed ok() :377-386 副作用）：
  // 变为非 '1' 时清空 projectId/projectName 并重算 wfTitle；变为 '1' 不动作
  watch(
    () => form.isProject,
    (val) => {
      if (String(val) !== '1') {
        form.projectId = ''
        form.projectName = ''
        recalcWfTitle()
      }
    }
  )

  // 项目名称/采购原因变化时重算 wfTitle
  watch(
    () => [form.projectName, form.reason],
    () => recalcWfTitle()
  )

  // 合计金额随明细同步（旧 computed totalMoney :396-403 副作用回写表单）
  watch(
    osList,
    () => {
      form.totalMoney = calcPurchaseTotalMoney(osList.value)
    },
    { deep: true, immediate: true }
  )

  async function initForm() {
    const instId = route.query.wfInstId
    Object.assign(
      form,
      createInitialPurchaseForm((instId as string) || null, (route.query.wfId as string) || null)
    )
    osList.value = []
    editRow.value = null
    opinion.value = ''
    switchType.value = 1

    const u = authStore.userInfo
    if (instId) {
      form.wfInstId = instId as string
      const res = await getPurchaseInfoApi(instId as string)
      osList.value = res.osList || []
      // 详情合并守卫复刻旧 PurchaseApply.vue:489-498：先合 wfBaseMsg 再合 res.data 平铺键
      mergeDetailIntoForm(form, res)
      if (form.isProject !== undefined && form.isProject !== null && form.isProject !== '') {
        form.isProject = String(form.isProject)
      }
      form.isProjectName = resolveIsProjectName(form.isProject)
      form.attachs = form.attachs || []
      form.applyDate = resolveDetailApplyDate(form.applyDate)
    } else {
      form.wfId = (route.query.wfId as string) || null
      form.applyDate = buildNowDate()
      form.applyMan = (u?.userId as string) || ''
      form.applyManName = u?.userName || ''
      form.orgName = u?.orgName || ''
      recalcWfTitle()
    }
  }

  /** 打开明细新增弹窗（旧 onAdd :545-551） */
  function openItemDialog() {
    editRow.value = null
    itemDialogVisible.value = true
  }

  /** 打开明细修改弹窗（旧 onEdit :553-560） */
  function openItemEditDialog(index: number) {
    if (!osList.value[index]) return
    editRow.value = index
    itemDialogVisible.value = true
  }

  /**
   * 明细弹窗确定（旧 onEditOk :507-540）
   * 校验不过时 warning 并保持弹窗打开（旧 evt.preventDefault() 语义）；
   * 通过时：编辑态覆盖该行 4 字段，否则 push 新行。
   */
  function handleItemConfirm(values: PurchaseItemAddForm): boolean {
    const errMsg = validatePurchaseItemAddForm(values)
    if (errMsg) {
      ElMessage.warning(errMsg)
      return false
    }
    if (editRow.value !== null) {
      const row = osList.value[editRow.value]
      if (row) {
        row.purchaseName = values.purchaseName
        row.price = values.price
        row.num = values.num ?? ''
        row.account = values.account ?? ''
      }
    } else {
      osList.value.push({
        purchaseName: values.purchaseName,
        price: values.price,
        num: values.num ?? '',
        account: values.account ?? ''
      })
    }
    editRow.value = null
    itemDialogVisible.value = false
    return true
  }

  /** 明细弹窗取消（旧 onCancelModal :542-544） */
  function handleItemDialogCancel() {
    editRow.value = null
    itemDialogVisible.value = false
  }

  /** 明细删除（旧 onDelete :562-567） */
  async function handleDeleteItem(index: number) {
    try {
      await ElMessageBox.confirm('您确认删除该条数据吗？', '提示', { type: 'warning' })
    } catch {
      return
    }
    osList.value.splice(index, 1)
  }

  /** 打开项目选择弹窗（旧 doSelectProject :569-574，flag=2 BuildModal 形态） */
  function openProjectDialog() {
    if (!isFormEdit.value) return
    projectDialogVisible.value = true
  }

  /** 项目选择回填（旧 onProjectOk :578-582） */
  function handleProjectConfirm(project: BuildProjectItem) {
    form.projectId = project.projectId
    form.projectName = project.projectName
    projectDialogVisible.value = false
  }

  /** 项目选择取消（旧 onProjectCancel :575-577） */
  function handleProjectDialogCancel() {
    projectDialogVisible.value = false
  }

  /**
   * 提交前校验（旧 onSubmit :680-693）
   * ① 明细为空 → '请添加采购明细'；
   * ② validateForm（wfTitle required，自动生成恒满足）。
   * 保存不走校验（旧 onSave :723-734 无校验）。
   */
  function checkBeforeSubmit(): boolean {
    if (!osList.value.length) {
      ElMessage.warning('请添加采购明细')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await savePurchaseApi(buildPurchasePayload(form, osList.value))
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkBeforeSubmit,
      onSubmit: (staffId) => submitPurchaseApi(buildPurchasePayload(form, osList.value, staffId))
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
    initForm,
    attachs,
    osList,
    editingRow,
    editRow,
    opinion,
    switchType,
    itemDialogVisible,
    projectDialogVisible,
    sections,
    sectionStatus,
    itemsStatusText,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    openItemDialog,
    openItemEditDialog,
    handleItemConfirm,
    handleItemDialogCancel,
    handleDeleteItem,
    openProjectDialog,
    handleProjectConfirm,
    handleProjectDialogCancel,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
