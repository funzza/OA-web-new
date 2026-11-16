/**
 * 私车公用费用审批 · 表单编排组合式函数（T-0052 分片 C）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/PrivateCarUse.vue
 *  - 六状态量与动作栏：computed :524-548 / 模板按钮 :15-22
 *  - 详情回填 getDetail：:774-817
 *  - 载荷组装 initformInfo：:819-852
 *  - 保存 / 提交 / 调度：onSave :854 / onSubmit :878 / onFinishProc :701
 *
 * 职责边界：只负责表单状态、详情回填、载荷组装与动作编排；
 * 流程公共能力（状态机、动作栏、wfBaseMsg、审批日志）复用
 * ../composables/useFinExpenseBase，禁止在此直调 axios。
 */

import { ref, reactive, computed } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getPrivateCarUseApi,
  savePrivateCarUseApi,
  submitPrivateCarUseApi,
  type PrivateCarUseEntity,
  type PrivateCarUseSavePayload
} from '@/api/flow/fin-expense'
import { getProjectFormInfoApi } from '@/api/project/core'
import type { BuildProjectItem } from '@/api/project/build'
import type { UploadedFileItem } from '@/api/file'
import type { PrivateCarUseFormModel } from '../types'
import { PRIVATE_CAR_TYPE_OPTIONS } from '../types'
import {
  formatDateDisplay,
  formatDateToTimeStamp,
  isRequiredEmpty,
  mapCarTypeName,
  mapPublicTransportName
} from '../utils/finExpensePure'
import { useFinExpenseBase } from './useFinExpenseBase'

/** 业务实体键名（旧代码 res.data.privateCarUseExtend） */
const ENTITY_KEY = 'privateCarUseExtend'

/** 流程编码（旧 initformInfo :829 固定写死） */
const WF_CODE = 'privateCarUse'

/**
 * 必填校验清单（旧 checkForm :919-961，提示文案原样保留）
 * 旧 onSave :854-875 只跑未声明 rules 的 validateForm（恒为 true），
 * 不调 checkForm；业务校验只发生在 onSubmit :888。
 * 故本表单「保存不拦、提交前拦」，与其余 7 个表单口径一致。
 */
const REQUIRED_CHECKS: Array<{ key: string; message: string }> = [
  { key: 'useDate', message: '请填写用车时间！' },
  { key: 'carType', message: '请选择车辆类型！' },
  { key: 'beginLocation', message: '请填写用车起始地！' },
  { key: 'endLocation', message: '请填写用车目的地！' },
  { key: 'miles', message: '请填写往返公里数！' },
  { key: 'colleague', message: '请填写随行人员及人数！' },
  { key: 'havePublicTransport', message: '请选择是否有公共交通！' },
  { key: 'costOrg', message: '请填写费用归属！' },
  { key: 'expense', message: '请填写预计费用！' },
  { key: 'reason', message: '请填写用车事由！' }
]

/** 表单必填校验：返回首条未通过项（旧 checkForm 逐条 return 语义） */
export function validatePrivateCarUseForm(form: Record<string, unknown>): {
  valid: boolean
  message: string
} {
  for (const item of REQUIRED_CHECKS) {
    if (isRequiredEmpty(form[item.key])) {
      return { valid: false, message: item.message }
    }
  }
  return { valid: true, message: '' }
}

/** 新建态表单初值（旧 data.form :345-480 的 value 字段） */
function createInitialForm(): PrivateCarUseFormModel {
  return {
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
    carType: '',
    carTypeName: '',
    projectId: '',
    projectName: '',
    reason: '',
    useDate: '',
    beginLocation: '',
    endLocation: '',
    miles: '',
    colleague: '',
    havePublicTransport: '',
    havePublicTransportName: '',
    costOrg: '',
    expense: '',
    isProject: ''
  }
}

export function usePrivateCarUseForm() {
  const form = reactive<PrivateCarUseFormModel>(createInitialForm())
  const attaches = ref<UploadedFileItem[]>([])
  const showProjectModal = ref(false)

  const base = useFinExpenseBase(form, { entityKey: ENTITY_KEY })

  /** 流程标题（旧 computed.defWfTitle :545-547） */
  const defWfTitle = computed(() => `${form.applyManName}_私车公用费用审批申请表`)

  /** 车辆类型下拉选项（旧 data.carTypeOptions :484-489，去掉空占位项） */
  const carTypeOptions = PRIVATE_CAR_TYPE_OPTIONS

  /** 是否有公共交通单选项（旧模板 :156-159） */
  const publicTransportOptions = [
    { text: '无', value: 0 },
    { text: '有', value: 1 }
  ]

  /**
   * 详情回填 + 派生只读展示字段
   * 对照旧 getDetail :774-817
   */
  async function init(): Promise<void> {
    const wfInstId = base.route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      try {
        const res = await getPrivateCarUseApi(String(wfInstId))
        base.assignDetail(form, res, ENTITY_KEY)
        if (res.attaches) attaches.value = res.attaches

        // 日期展示格式化（旧 :794-795）
        form.applyDate = formatDateDisplay(form.applyDate)
        form.useDate = formatDateDisplay(form.useDate)
        // 只读态展示字段派生（旧 :798-801）
        form.havePublicTransportName = mapPublicTransportName(form.havePublicTransport)
        form.carTypeName = mapCarTypeName(form.carType)
        // 项目名回填（旧 :804-811）
        if (!isRequiredEmpty(form.projectId)) {
          try {
            const project = await getProjectFormInfoApi(form.projectId)
            if (project?.projectName) form.projectName = project.projectName
          } catch {
            // 回填失败时保留详情返回值，不阻断表单渲染
          }
        }
      } catch {
        ElMessage.error('获取私车公用费用审批详情失败')
      }
      await base.loadTaskLog()
    } else {
      base.initNewForm()
    }
  }

  /**
   * 组装保存/提交载荷（旧 initformInfo :819-852）
   * 注意 isProject 反直觉口径：未选项目 → 1（是），已选项目 → 0，
   * 与字段名直觉相反，属旧代码原样逻辑，已登记核对表问题专节。
   */
  function buildPayload(nextStaffId?: string | number | null): PrivateCarUseSavePayload {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    const privateCarUseExtend: PrivateCarUseEntity = {
      ...form,
      wfCode: WF_CODE,
      useDate: formatDateToTimeStamp(form.useDate),
      isProject: isRequiredEmpty(form.projectId) ? 1 : 0
    }
    // 旧代码 delete formInfo.applyDate（:828）
    delete privateCarUseExtend.applyDate

    return {
      privateCarUseExtend,
      wfBaseMsg: base.buildWfBaseMsg(defWfTitle.value),
      attaches: attaches.value
    }
  }

  /**
   * 保存（旧 onSave :854-875）
   * 旧代码 onSave 仅跑未声明 rules 的 validateForm（恒为 true），
   * 不调 checkForm，故保存不做业务校验；校验仅在提交前执行（见 handleSubmit）。
   */
  const handleSave = () =>
    base.handleSave({
      buildPayload: () => buildPayload(),
      saveApi: savePrivateCarUseApi,
      onSaved: (res) => {
        const wfInstId = (res as { wfInstId?: number | string } | null)?.wfInstId
        if (wfInstId !== undefined && wfInstId !== null) form.wfInstId = wfInstId
      }
    })

  /** 提交（旧 onSubmit :878-918 → doSubmit :909-918） */
  const handleSubmit = () =>
    base.handleSubmit({
      validate: () => {
        const check = validatePrivateCarUseForm(form as unknown as Record<string, unknown>)
        if (!check.valid) {
          ElMessage.warning(check.message)
          return false
        }
        return true
      },
      buildPayload: (nextStaffId) => buildPayload(nextStaffId),
      submitApi: submitPrivateCarUseApi
    })

  /** 选择关联项目（旧 onProjectOk :763-768） */
  function handleSelectProject(project: BuildProjectItem) {
    form.projectId = project.projectId
    form.projectName = project.projectName
    showProjectModal.value = false
  }

  /** 清空关联项目（旧 clearProject :769-772） */
  function clearProject() {
    form.projectId = ''
    form.projectName = ''
  }

  return {
    form,
    attaches,
    showProjectModal,
    defWfTitle,
    carTypeOptions,
    publicTransportOptions,
    ...base,
    init,
    buildPayload,
    handleSave,
    handleSubmit,
    handleSelectProject,
    clearProject
  }
}
