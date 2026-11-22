/**
 * 办公用品领取流程表单状态与流程动作编排（任务卡 T-0050）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - OfficeToolApply.vue:219-259（表单模型）、:307-310（wfTitle 生成）、:366-388（init）
 * - :408-431（详情回填）、:433-475（物资选择弹窗）、:463-469（明细删除）
 * - :519-537（载荷组装）、:539-624（提交校验与保存/提交）
 * - GoodsInfoGrid.vue:54-59,178-247（物资选择弹窗数据源与勾选态）
 * 落实：D15（6 状态量原样承接）、D18（单文件 ≤ 400 行、纯函数拆入 toolPurchasePure）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getOsUseInfoApi,
  saveOsUseApi,
  submitOsUseApi,
  type OfficeToolGoodsItem
} from '@/api/flow/admin-general'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { OfficeToolFormModel } from '../types'
import {
  buildAdminGeneralSaveHint,
  buildNowDate,
  buildOfficeToolWfTitle,
  hasNonEmptyText
} from '../utils/adminGeneralPure'
import {
  buildOfficeToolPayload,
  checkGoodsList,
  createInitialOfficeToolForm,
  initSelectedGoodsRows,
  mergeDetailIntoForm,
  mergeSelectedGoodsList,
  resolveDetailApplyDate
} from './toolPurchasePure'

export function useOfficeToolForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const goodsDialogVisible = ref(false)
  /** 表格行删除后同步物资选择弹窗勾选态（旧 GoodsInfoGrid.vue:144-153 delId 监听） */
  const removedGoodsId = ref<number | string | null>(null)
  const saveGoodsList = ref<OfficeToolGoodsItem[]>([])

  const form = reactive<OfficeToolFormModel>(
    createInitialOfficeToolForm(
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

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '流程基础信息',
      subtitle: '流程标题、领用人与领取日期'
    },
    {
      id: 'section-items',
      number: '02',
      title: '领用明细',
      subtitle: '添加物资并填写领用数量与备注'
    }
  ]

  /* ---------------- 填写进度状态联动（W3-02 P1-2） ---------------- */

  const itemsMissingLabels = computed<string[]>(() => {
    if (saveGoodsList.value.length === 0) return ['领用明细']
    if (!checkGoodsList(saveGoodsList.value)) return ['有效领用数量']
    return []
  })

  const itemsStatusText = computed(() => {
    if (saveGoodsList.value.length === 0) return '待添加明细'
    if (!checkGoodsList(saveGoodsList.value)) return '待完善数量'
    return `已添 ${saveGoodsList.value.length} 项`
  })

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base':
      hasNonEmptyText(form.applyManName) && hasNonEmptyText(form.applyDate) ? 'done' : 'todo',
    'section-items': itemsMissingLabels.value.length === 0 ? 'done' : 'todo'
  }))

  const saveHint = computed(() =>
    buildAdminGeneralSaveHint(flowState.value, itemsMissingLabels.value)
  )

  async function initForm() {
    const instId = route.query.wfInstId
    Object.assign(
      form,
      createInitialOfficeToolForm((instId as string) || null, (route.query.wfId as string) || null)
    )
    saveGoodsList.value = []
    removedGoodsId.value = null
    opinion.value = ''
    switchType.value = 1

    const u = authStore.userInfo
    if (instId) {
      form.wfInstId = instId as string
      const res = await getOsUseInfoApi(instId as string)
      saveGoodsList.value = res.resultList || []
      // 详情合并守卫复刻旧 OfficeToolApply.vue:417-426：先合 wfBaseMsg 再合 res.data 平铺键
      mergeDetailIntoForm(form, res)
      form.applyDate = resolveDetailApplyDate(form.applyDate)
    } else {
      form.wfId = (route.query.wfId as string) || null
      form.applyDate = buildNowDate()
      form.applyMan = (u?.userId as string) || ''
      form.applyManName = u?.userName || ''
      form.orgName = u?.orgName || ''
      // wfTitle 只读：旧 computed ok() :307-310 每次渲染覆盖，新实现 init 时设定即可
      form.wfTitle = buildOfficeToolWfTitle(u?.userName || '')
    }
  }

  /** 打开物资选择弹窗（旧 onAdd :470-475） */
  function openGoodsDialog() {
    goodsDialogVisible.value = true
  }

  /** 物资选择弹窗确定（旧 onModRowClick :433-439 + onEditOk :441-458 逐条复刻） */
  function handleGoodsConfirm(selected: OfficeToolGoodsItem[]) {
    goodsDialogVisible.value = false
    const rows = initSelectedGoodsRows(selected)
    saveGoodsList.value = mergeSelectedGoodsList(saveGoodsList.value, rows)
  }

  /** 物资选择弹窗取消 */
  function handleGoodsDialogCancel() {
    goodsDialogVisible.value = false
  }

  /** 明细删除（旧 onDelete :463-469） */
  async function handleDeleteGoods(index: number) {
    try {
      await ElMessageBox.confirm('您确认删除该条数据吗？', '提示', { type: 'warning' })
    } catch {
      return
    }
    const row = saveGoodsList.value[index]
    removedGoodsId.value = row?.goodsId ?? null
    saveGoodsList.value.splice(index, 1)
  }

  /**
   * 提交前校验（旧 onSubmit :539-561）
   * ① 明细为空 → '请添加领用明细信息'；
   * ② 每行领用数量需 > 0 且不超过库存 → '请正确填写物资领用数量,或检查领用数量是否超过物资余量'（旧文案半角逗号逐字保留）；
   * ③ validateForm（wfTitle required，自动生成恒满足）。
   * 保存不走校验（旧 onSave :613-624 无校验）。
   */
  function checkBeforeSubmit(): boolean {
    if (!saveGoodsList.value.length) {
      ElMessage.warning('请添加领用明细信息')
      return false
    }
    if (!checkGoodsList(saveGoodsList.value)) {
      ElMessage.warning('请正确填写物资领用数量,或检查领用数量是否超过物资余量')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveOsUseApi(buildOfficeToolPayload(form, saveGoodsList.value))
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkBeforeSubmit,
      onSubmit: (staffId) =>
        submitOsUseApi(buildOfficeToolPayload(form, saveGoodsList.value, staffId))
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
    saveGoodsList,
    opinion,
    switchType,
    goodsDialogVisible,
    removedGoodsId,
    sections,
    sectionStatus,
    itemsStatusText,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    openGoodsDialog,
    handleGoodsConfirm,
    handleGoodsDialogCancel,
    handleDeleteGoods,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
