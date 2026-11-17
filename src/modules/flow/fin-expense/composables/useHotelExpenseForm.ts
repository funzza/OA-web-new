/**
 * 招待费-住宿费月结审批表单组合式函数（T-0052 分片 B）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/HotelExpense.vue
 *  - 六状态量 / 动作编排 / 详情回填 / 审批日志：共享层 useFinExpenseBase
 *  - 流程标题：旧 computed.defWfTitle :433-435
 *  - 入住天数：旧 computed.days :437-444 与 getDays() :744-751
 *    （复刻为公共纯函数 computeStayDays，见 utils/finExpensePure）
 *  - 提交前校验：旧 checkForm() :820-859（顺序与文案不可变）
 *  - 保存/提交载荷：旧 initformInfo() :707-742（接口契约零改动）
 */

import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadedFileItem } from '@/api/file'
import { getProjectFormInfoApi } from '@/api/project/core'
import type { BuildProjectItem } from '@/api/project/build'
import {
  getHotelExpenseApi,
  saveHotelExpenseApi,
  submitHotelExpenseApi,
  type HotelExpenseEntity,
  type HotelExpenseSavePayload
} from '@/api/flow/fin-expense'
import type { HotelExpenseFormModel } from '../types'
import {
  computeStayDays,
  formatDateDisplay,
  formatDateToTimeStamp,
  isRequiredEmpty
} from '../utils/finExpensePure'
import { useFinExpenseBase } from './useFinExpenseBase'

/** 住宿费月结流程标题后缀（旧 HotelExpense.vue:433-435） */
const HOTEL_WF_TITLE_SUFFIX = '_住宿费月结费用审批申请表'

/** 生成住宿费月结流程标题（旧 computed.defWfTitle） */
export function buildHotelWfTitle(applyManName: string): string {
  return `${applyManName}${HOTEL_WF_TITLE_SUFFIX}`
}

/**
 * 提交前业务校验（旧 checkForm() :820-859，顺序与文案不可变）
 * 旧 onSave 仅执行无规则字段的 validateForm（恒为真），故该校验只用于提交前。
 */
export function checkHotelExpenseForm(form: HotelExpenseFormModel): {
  valid: boolean
  message: string
} {
  if (isRequiredEmpty(form.location)) return { valid: false, message: '请填写住宿地点！' }
  if (isRequiredEmpty(form.guest)) return { valid: false, message: '请填写招待人员！' }
  if (isRequiredEmpty(form.roomsNum)) return { valid: false, message: '请填写需用房间数！' }
  if (isRequiredEmpty(form.checkInDate)) return { valid: false, message: '请填写入住时间！' }
  if (isRequiredEmpty(form.leftDate)) return { valid: false, message: '请填写离开时间！' }
  if (form.checkInDate >= form.leftDate) {
    return { valid: false, message: '请正确填写入住及离开时间！' }
  }
  if (isRequiredEmpty(form.expense)) return { valid: false, message: '请填写预计费用！' }
  if (isRequiredEmpty(form.costOrg)) return { valid: false, message: '请填写费用归属！' }
  if (isRequiredEmpty(form.reason)) return { valid: false, message: '请填写招待事由！' }
  return { valid: true, message: '' }
}

/**
 * 组装业务实体载荷（旧 initformInfo() :707-742）
 * 扁平表单值 + wfCode，删除 applyDate，日期转毫秒时间戳，带入计算所得天数。
 */
export function buildHotelExpenseEntity(
  form: HotelExpenseFormModel,
  days: number | undefined
): HotelExpenseEntity {
  const entity: HotelExpenseEntity = { ...form, wfCode: 'hotelExpense' }
  delete entity.applyDate
  entity.checkInDate = formatDateToTimeStamp(form.checkInDate)
  entity.leftDate = formatDateToTimeStamp(form.leftDate)
  entity.days = days
  return entity
}

/** 住宿费月结审批表单编排 */
export function useHotelExpenseForm() {
  const form = reactive<HotelExpenseFormModel>({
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
    roomsNum: '',
    checkInDate: '',
    leftDate: '',
    days: '',
    costOrg: '',
    expense: ''
  })

  const base = useFinExpenseBase(form, { entityKey: 'hotelExpenseExtend' })
  const attaches = ref<UploadedFileItem[]>([])
  const showProjectModal = ref(false)

  /** 入住天数（旧 computed.days / getDays，任一侧为空返回 undefined） */
  const computedDays = computed(() => computeStayDays(form.checkInDate, form.leftDate))

  /** 天数只读展示（旧模板直接展示计算值，为裸数字、无单位后缀） */
  const daysDisplay = computed(() =>
    computedDays.value === undefined ? '' : String(computedDays.value)
  )

  /** 流程标题（旧 computed.defWfTitle） */
  const defWfTitle = computed(() => buildHotelWfTitle(form.applyManName))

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

  /** 详情回填（旧 getDetail() :670-705） */
  async function loadDetail(wfInstId: string): Promise<void> {
    const res = await getHotelExpenseApi(wfInstId)
    base.assignDetail(form, res, 'hotelExpenseExtend')
    attaches.value = res.attaches || []
    form.applyDate = formatDateDisplay(form.applyDate)
    form.checkInDate = formatDateDisplay(form.checkInDate)
    form.leftDate = formatDateDisplay(form.leftDate)
    if (!isRequiredEmpty(form.projectId)) {
      try {
        const projectInfo = await getProjectFormInfoApi(form.projectId)
        form.projectName = projectInfo?.projectName || ''
      } catch {
        // 项目名回填失败不阻断详情展示
      }
    }
  }

  /** 初始化：携带 wfInstId 取详情，否则新建（旧 init() :462-478） */
  async function init(): Promise<void> {
    base.resetFormState()
    attaches.value = []
    const wfInstId = base.route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      try {
        await loadDetail(String(wfInstId))
      } catch {
        ElMessage.error('获取住宿费月结审批详情失败')
      }
      await base.loadTaskLog()
    } else {
      base.initNewForm()
      form.wfTitle = defWfTitle.value
    }
  }

  /** 提交前校验（含提示文案） */
  function checkForm(): boolean {
    const result = checkHotelExpenseForm(form)
    if (!result.valid) {
      ElMessage.warning(result.message)
      return false
    }
    return true
  }

  /** 组装保存/提交载荷 */
  function buildPayload(nextStaffId?: string | number | null): HotelExpenseSavePayload {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    return {
      hotelExpenseExtend: buildHotelExpenseEntity(form, computedDays.value),
      wfBaseMsg: base.buildWfBaseMsg(defWfTitle.value),
      attaches: attaches.value
    }
  }

  /** 选择关联项目（旧 onProjectOk :659-664） */
  function handleSelectProject(project: BuildProjectItem) {
    form.projectId = project.projectId
    form.projectName = project.projectName
    showProjectModal.value = false
  }

  /** 清空关联项目（旧 clearProject :665-668） */
  function clearProject() {
    form.projectId = ''
    form.projectName = ''
  }

  /** 子组件字段更新（避免直接修改 prop） */
  function handleUpdateField<K extends keyof HotelExpenseFormModel>(
    field: K,
    value: HotelExpenseFormModel[K]
  ) {
    form[field] = value
  }

  const handleSave = () =>
    base.handleSave({
      buildPayload,
      saveApi: saveHotelExpenseApi
    })

  const handleSubmit = () =>
    base.handleSubmit({
      validate: checkForm,
      buildPayload,
      submitApi: submitHotelExpenseApi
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
    computedDays,
    daysDisplay,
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
