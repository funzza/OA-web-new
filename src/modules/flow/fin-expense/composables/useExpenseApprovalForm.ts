/**
 * 费用审批单（不用于费用报销）表单组合式函数（T-0052 分片 A）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/ExpenseApproval.vue
 *  - 六状态量 / 动作栏显隐 / 详情回填 / wfBaseMsg 组装 / 保存提交走公共 base；
 *  - 本文件只负责费用审批单专属的字段模型、isProject 联动、付款类型互斥、
 *    wfTitle 双形态、提交前额外校验、字典加载与载荷组装。
 *
 * 接口契约（零改动）：
 *  - 详情业务实体键 finexpense，附件键 fileInfos，payTypes/payCompanys 顶层返回；
 *  - 保存/提交载荷 { finexpense, wfBaseMsg(5 键,无 isHide), fileInfos, payTypes, payCompanys }；
 *  - delete applyManName/applyDate，payMonth 转毫秒时间戳，finexpense 内加 wfCode='finexpense'。
 */

import { reactive, computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadedFileItem } from '@/api/file'
import { getCustomDictValByKeyCodeApi, type DictValueItem } from '@/api/sys/dict'
import {
  getExpApprovalApi,
  saveExpApprovalApi,
  submitExpApprovalApi,
  type BidProjectItem,
  type ExpenseApprovalSavePayload,
  type FinexpenseEntity
} from '@/api/flow/fin-expense'
import type { ExpenseApprovalFormModel } from '../types'
import { useFinExpenseBase } from './useFinExpenseBase'
import {
  isRequiredEmpty,
  isValidNumber,
  formatDateDisplay,
  formatMonthDisplay,
  formatDateToTimeStamp
} from '../utils/finExpensePure'

const WF_TITLE_SUFFIX = '费用审批单（不用于费用报销）'

/** 费用审批单表单初始化值（12 个基类字段 + 专属字段全部赋初值） */
function createInitialForm(): ExpenseApprovalFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    nextStaffId: null,
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    entId: '',
    orgId: '',
    payTypes: [],
    payCompanys: [],
    payMoney: '',
    payMonth: '',
    outName: '',
    outAccount: '',
    outBank: '',
    remark: '',
    isProject: '1',
    isProjectName: '是',
    bidId: '',
    projectName: '',
    projectCode: '',
    practiceSeal: ''
  }
}

/** 付款类型互斥判定：勾选值中同时含 3 或 6（旧 v == 3 || v == 6 宽松比较的等价实现） */
function isExclusivePayType(v: string | number | boolean): boolean {
  // 对齐 Element Plus el-checkbox-group 的 CheckboxValueType（含 boolean），并过滤空值（Number('')=0）
  if (typeof v === 'boolean' || v === '') return false
  const n = Number(v)
  return n === 3 || n === 6
}

/** 是否需要回退付款类型选择（含 3 或 6 且已选数量 > 1） */
export function shouldRevertPayTypeSelection(
  selectedValues: Array<string | number | boolean>
): boolean {
  return selectedValues.some(isExclusivePayType) && selectedValues.length > 1
}

/** 通用必填校验：逐条返回提示文案（顺序对照旧 data.form 字段插入序，bidId 条件必填垫底） */
export function validateExpenseApproval(form: ExpenseApprovalFormModel): string {
  const checks: Array<[boolean, string]> = [
    [isRequiredEmpty(form.wfTitle), '标题不能为空'],
    [isRequiredEmpty(form.payTypes), '付款类型不能为空'],
    [isRequiredEmpty(form.payCompanys), '付款单位不能为空'],
    [!isValidNumber(form.payMoney), '付款金额必须为有效数字'],
    [isRequiredEmpty(form.payMonth), '付款日期不能为空'],
    [isRequiredEmpty(form.outName), '收款单位不能为空'],
    [isRequiredEmpty(form.outAccount), '收款单位账号不能为空'],
    [isRequiredEmpty(form.outBank), '收款单位开户行不能为空'],
    [isRequiredEmpty(form.remark), '备注不能为空']
  ]
  if (Number(form.isProject) === 1) {
    checks.push([isRequiredEmpty(form.bidId), '请选择项目！'])
  }
  const hit = checks.find(([failed]) => failed)
  return hit ? hit[1] : ''
}

/** 提交前校验：先跑旧 onSubmit :679-694 的三条额外校验，再跑通用必填 */
export function validateExpenseApprovalForSubmit(form: ExpenseApprovalFormModel): string {
  if (Number(form.isProject) === 1 && isRequiredEmpty(form.projectName)) {
    return '请选择项目！'
  }
  if (!form.payTypes || form.payTypes.length === 0) {
    return '请选择付款类型！'
  }
  if (!form.payCompanys || form.payCompanys.length === 0) {
    return '请选择付款单位！'
  }
  return validateExpenseApproval(form)
}

export function useExpenseApprovalForm() {
  const form = reactive<ExpenseApprovalFormModel>(createInitialForm())
  const attaches = ref<UploadedFileItem[]>([])
  const payTypeList = ref<DictValueItem[]>([])
  const payCompanyList = ref<DictValueItem[]>([])
  const showProjectModal = ref(false)

  // 详情业务实体键为 finexpense
  const base = useFinExpenseBase(form, { entityKey: 'finexpense' })

  // wfTitle 计算（旧 computed.ok :440/447，isProject=1/0 两种形态，注意双下划线）
  const defWfTitle = computed(() =>
    Number(form.isProject) === 1
      ? `${form.applyManName}_${form.projectName}_${WF_TITLE_SUFFIX}`
      : `${form.applyManName}__${WF_TITLE_SUFFIX}`
  )

  // 付款类型/单位下拉选项（编译期收敛 keyValue 可选性，运行期保留原始值以对齐旧 :label=item.keyValue 契约）
  const payTypeOptions = computed(() =>
    payTypeList.value.map((item) => ({
      value: item.keyValue as string | number,
      label: String(item.valueName ?? '')
    }))
  )
  const payCompanyOptions = computed(() =>
    payCompanyList.value.map((item) => ({
      value: item.keyValue as string | number,
      label: String(item.valueName ?? '')
    }))
  )

  watch(
    defWfTitle,
    (val) => {
      if (!base.route.query.wfInstId || base.flowState.value.isFormEdit || !form.wfTitle) {
        form.wfTitle = val
      }
    },
    { immediate: true }
  )

  /** 是否与项目关联切换：派生展示名，为否时清空项目相关字段（旧 ok computed 分支） */
  function handleIsProjectChange(val: string | number) {
    form.isProject = val
    form.isProjectName = Number(val) === 1 ? '是' : '否'
    if (Number(val) !== 1) {
      form.bidId = ''
      form.projectName = ''
      form.projectCode = ''
    }
  }

  /**
   * 付款类型多选互斥（旧 handleCheckboxChange :845-854）
   * 入参类型对齐 Element Plus `el-checkbox-group` 的 `@change` 载荷
   * （`CheckboxValueType[]`，含 boolean），与 shouldRevertPayTypeSelection 的入参一致。
   */
  function handlePayTypeChange(selectedValues: Array<string | number | boolean>) {
    if (shouldRevertPayTypeSelection(selectedValues)) {
      ElMessage.warning('请先取消已选类别！(五险/在途类付款需单独申请)')
      form.payTypes.splice(selectedValues.length - 1, 1)
    }
  }

  /** 组装保存/提交载荷（旧 initformInfo :649-677） */
  function buildPayload(nextStaffId?: string | number | null): ExpenseApprovalSavePayload {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    form.wfTitle = defWfTitle.value
    const finexpense: FinexpenseEntity = {
      ...form,
      wfCode: 'finexpense',
      payMonth: formatDateToTimeStamp(form.payMonth)
    }
    delete finexpense.applyManName
    delete finexpense.applyDate
    return {
      finexpense,
      wfBaseMsg: base.buildWfBaseMsg(form.wfTitle, { omit: ['isHide'] }),
      fileInfos: attaches.value,
      payTypes: form.payTypes,
      payCompanys: form.payCompanys
    }
  }

  function validateSubmit(): boolean {
    const message = validateExpenseApprovalForSubmit(form)
    if (message) {
      ElMessage.warning(message)
      return false
    }
    return true
  }

  async function loadDicts() {
    const [types, companys] = await Promise.all([
      getCustomDictValByKeyCodeApi('payTypeList').catch(() => [] as DictValueItem[]),
      getCustomDictValByKeyCodeApi('payCompany').catch(() => [] as DictValueItem[])
    ])
    payTypeList.value = types
    payCompanyList.value = companys
  }

  async function init() {
    base.resetFormState()
    attaches.value = []
    await loadDicts()
    const wfInstId = base.route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      try {
        const res = await getExpApprovalApi(String(wfInstId))
        base.assignDetail(form, res, 'finexpense')
        // 后端 stm_exp_approval.is_project 为 Integer（详情返回数字 1/0），
        // 而 el-select 选项值为字符串 '1'/'0'（旧 b-form-select :71-75 同为字符串，
        // 原生 select 按字符串匹配，故旧页显示「是/否」）；Element Plus 按严格相等匹配，
        // 直写数字会匹配不到选项而在详情/只读态显示裸数字，故回填时规范化为字符串。
        form.isProject =
          form.isProject === '' || form.isProject === null || form.isProject === undefined
            ? '1'
            : String(form.isProject)
        form.payTypes = (res.payTypes as Array<string | number>) || []
        form.payCompanys = (res.payCompanys as Array<string | number>) || []
        attaches.value = res.fileInfos || []
        form.applyDate = formatDateDisplay(form.applyDate)
        form.payMonth = formatMonthDisplay(form.payMonth)
        form.isProjectName = Number(form.isProject) === 1 ? '是' : '否'
      } catch {
        ElMessage.error('获取费用审批单详情失败')
      }
      await base.loadTaskLog()
    } else {
      base.initNewForm()
      form.wfTitle = defWfTitle.value
    }
  }

  function doSelectProject() {
    if (!base.flowState.value.isFormEdit || Number(form.isProject) === 0) return
    showProjectModal.value = true
  }

  function handleProjectConfirm(project: BidProjectItem) {
    form.bidId = project.bidId ?? ''
    form.projectName = project.projectName ?? ''
    form.projectCode = project.projectCode ?? ''
    showProjectModal.value = false
  }

  function handleProjectCancel() {
    showProjectModal.value = false
  }

  // 保存不执行业务校验（对齐旧 ExpenseApproval.vue:732-743 onSave 直接 initformInfo→save；
  // 保存按钮 :disabled='!ok' 中 ok 恒 true）。校验仅在提交前执行。
  // wfInstId 回写由 useFinExpenseBase.handleSave 统一处理（T-0060：后端返回裸 Long）。
  const handleSave = () =>
    base.handleSave({
      buildPayload,
      saveApi: saveExpApprovalApi
    })

  const handleSubmit = () =>
    base.handleSubmit({
      validate: validateSubmit,
      buildPayload,
      submitApi: submitExpApprovalApi
    })

  return {
    ...base,
    form,
    attaches,
    payTypeList,
    payCompanyList,
    payTypeOptions,
    payCompanyOptions,
    showProjectModal,
    defWfTitle,
    validateSubmit,
    buildPayload,
    handleIsProjectChange,
    handlePayTypeChange,
    doSelectProject,
    handleProjectConfirm,
    handleProjectCancel,
    init,
    handleSave,
    handleSubmit
  }
}
