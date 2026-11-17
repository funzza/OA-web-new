/**
 * 招待费-酒店签单审批表单组合式函数（T-0052 分片 B）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/BoardExpense.vue
 *  - 六状态量 / 动作编排 / 详情回填 / 审批日志：共享层 useFinExpenseBase
 *  - 流程标题：旧 computed.defWfTitle :402-404
 *  - 提交前校验：旧 checkForm() :762-792（顺序与文案不可变）
 *  - 保存/提交载荷：旧 initformInfo() :667-697（接口契约零改动）
 */

import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadedFileItem } from '@/api/file'
import { getProjectFormInfoApi } from '@/api/project/core'
import type { BuildProjectItem } from '@/api/project/build'
import {
  getBoardExpenseApi,
  saveBoardExpenseApi,
  submitBoardExpenseApi,
  type BoardExpenseEntity,
  type BoardExpenseSavePayload
} from '@/api/flow/fin-expense'
import type { BoardExpenseFormModel } from '../types'
import { formatDateDisplay, formatDateToTimeStamp, isRequiredEmpty } from '../utils/finExpensePure'
import { useFinExpenseBase } from './useFinExpenseBase'

/** 酒店签单流程标题后缀（旧 BoardExpense.vue:402-404） */
const BOARD_WF_TITLE_SUFFIX = '_酒店签单费用审批申请表'

/** 生成酒店签单流程标题（旧 computed.defWfTitle） */
export function buildBoardWfTitle(applyManName: string): string {
  return `${applyManName}${BOARD_WF_TITLE_SUFFIX}`
}

/**
 * 提交前业务校验（旧 checkForm() :762-792，顺序与文案不可变）
 * 旧 onSave 仅执行无规则字段的 validateForm（恒为真），故该校验只用于提交前。
 */
export function checkBoardExpenseForm(form: BoardExpenseFormModel): {
  valid: boolean
  message: string
} {
  if (isRequiredEmpty(form.location)) return { valid: false, message: '请填写用餐地点！' }
  if (isRequiredEmpty(form.guest)) return { valid: false, message: '请填写招待人员！' }
  if (isRequiredEmpty(form.guestNum)) return { valid: false, message: '请填写招待人数！' }
  if (isRequiredEmpty(form.mealDate)) return { valid: false, message: '请填写用餐时间！' }
  if (isRequiredEmpty(form.expense)) return { valid: false, message: '请填写预估费用！' }
  if (isRequiredEmpty(form.costOrg)) return { valid: false, message: '请填写费用归属！' }
  if (isRequiredEmpty(form.reason)) return { valid: false, message: '请填写招待事由！' }
  return { valid: true, message: '' }
}

/**
 * 组装业务实体载荷（旧 initformInfo() :667-697）
 * 扁平表单值 + wfCode，删除 applyDate，用餐时间转毫秒时间戳。
 */
export function buildBoardExpenseEntity(form: BoardExpenseFormModel): BoardExpenseEntity {
  const entity: BoardExpenseEntity = { ...form, wfCode: 'boardExpense' }
  delete entity.applyDate
  entity.mealDate = formatDateToTimeStamp(form.mealDate)
  return entity
}

/** 酒店签单审批表单编排 */
export function useBoardExpenseForm() {
  const form = reactive<BoardExpenseFormModel>({
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    entId: '',
    orgId: '',
    projectId: '',
    projectName: '',
    location: '',
    reason: '',
    guest: '',
    guestNum: '',
    mealDate: '',
    costOrg: '',
    expense: ''
  })

  const base = useFinExpenseBase(form, { entityKey: 'boardExpenseExtend' })
  const attaches = ref<UploadedFileItem[]>([])
  const showProjectModal = ref(false)

  /** 流程标题（旧 computed.defWfTitle） */
  const defWfTitle = computed(() => buildBoardWfTitle(form.applyManName))

  // 新建/编辑态随申请人同步表单标题；查看/审批/归档态保留后端 wfBaseMsg.wfTitle
  watch(
    defWfTitle,
    (val) => {
      if (!base.route.query.wfInstId || base.flowState.value.isFormEdit || !form.wfTitle) {
        form.wfTitle = val
      }
    },
    { immediate: true }
  )

  /** 详情回填（旧 getDetail() :630-665） */
  async function loadDetail(wfInstId: string): Promise<void> {
    const res = await getBoardExpenseApi(wfInstId)
    base.assignDetail(form, res, 'boardExpenseExtend')
    attaches.value = res.attaches || []
    form.applyDate = formatDateDisplay(form.applyDate)
    form.mealDate = formatDateDisplay(form.mealDate)
    if (!isRequiredEmpty(form.projectId)) {
      try {
        const projectInfo = await getProjectFormInfoApi(form.projectId)
        form.projectName = projectInfo?.projectName || ''
      } catch {
        // 项目名回填失败不阻断详情展示
      }
    }
  }

  /** 初始化：携带 wfInstId 取详情，否则新建（旧 init() :422-438） */
  async function init(): Promise<void> {
    base.resetFormState()
    attaches.value = []
    const wfInstId = base.route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      try {
        await loadDetail(String(wfInstId))
      } catch {
        ElMessage.error('获取酒店签单审批详情失败')
      }
      await base.loadTaskLog()
    } else {
      base.initNewForm()
      form.wfTitle = defWfTitle.value
    }
  }

  /** 提交前校验（含提示文案） */
  function checkForm(): boolean {
    const result = checkBoardExpenseForm(form)
    if (!result.valid) {
      ElMessage.warning(result.message)
      return false
    }
    return true
  }

  /** 组装保存/提交载荷 */
  function buildPayload(nextStaffId?: string | number | null): BoardExpenseSavePayload {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    return {
      boardExpenseExtend: buildBoardExpenseEntity(form),
      wfBaseMsg: base.buildWfBaseMsg(defWfTitle.value),
      attaches: attaches.value
    }
  }

  /** 选择关联项目（旧 onProjectOk :619-624） */
  function handleSelectProject(project: BuildProjectItem) {
    form.projectId = project.projectId
    form.projectName = project.projectName
    showProjectModal.value = false
  }

  /** 清空关联项目（旧 clearProject :625-628） */
  function clearProject() {
    form.projectId = ''
    form.projectName = ''
  }

  /** 子组件字段更新（避免直接修改 prop） */
  function handleUpdateField<K extends keyof BoardExpenseFormModel>(
    field: K,
    value: BoardExpenseFormModel[K]
  ) {
    form[field] = value
  }

  const handleSave = () =>
    base.handleSave({
      buildPayload,
      saveApi: saveBoardExpenseApi
    })

  const handleSubmit = () =>
    base.handleSubmit({
      validate: checkForm,
      buildPayload,
      submitApi: submitBoardExpenseApi
    })

  return {
    form,
    attaches,
    taskLogList: base.taskLogList,
    showProjectModal,
    opinion: base.opinion,
    switchType: base.switchType,
    route: base.route,
    actionController: base.actionController,
    flowState: base.flowState,
    shellActions: base.shellActions,
    defWfTitle,
    init,
    checkForm,
    buildPayload,
    handleSelectProject,
    clearProject,
    handleUpdateField,
    handleSave,
    handleSubmit,
    handleFinishProc: base.handleFinishProc,
    handleBackDirect: base.handleBackDirect,
    handleRecall: base.handleRecall,
    handleCancel: base.handleCancel,
    handlePrint: base.handlePrint
  }
}
