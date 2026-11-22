/**
 * 内转资金申请表单组合式函数（T-0052 分片 A）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/InterTransferApply.vue
 *  - 六状态量 / 动作栏显隐 / 详情回填 / wfBaseMsg 组装 / 保存提交走公共 base；
 *  - 本文件只负责内转资金申请专属的字段模型、wfTitle 计算、必填校验与载荷组装。
 *
 * 接口契约（零改动）：
 *  - 详情为扁平 DTO（实体字段与 wfBaseMsg、attachs 同级），故 base 不传 entityKey；
 *  - 保存/提交载荷为「扁平表单值 + 内嵌 wfBaseMsg + attachs」，delete applyMan/applyDate；
 *  - wfBaseMsg 仅 4 键（wfId/wfTitle/importance/nextStaffId），用 omit 剔除 wfInstId/isHide。
 */

import { reactive, computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadedFileItem } from '@/api/file'
import {
  getInterTransferApi,
  saveInterTransferApi,
  submitInterTransferApi,
  type InterTransferSavePayload
} from '@/api/flow/fin-expense'
import type { InterTransferFormModel } from '../types'
import { useFinExpenseBase } from './useFinExpenseBase'
import { isRequiredEmpty, isValidNumber, formatDateDisplay } from '../utils/finExpensePure'

/** 内转资金申请表单初始化值（12 个基类字段 + 11 个专属字段全部赋初值） */
function createInitialForm(): InterTransferFormModel {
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
    openAccountName: '',
    outBankName: '',
    outAccount: '',
    outMoney: '',
    inOpenAccountName: '',
    inBankName: '',
    inAccount: '',
    inMoney: '',
    purpose: '',
    remark: ''
  }
}

/** 必填校验：逐条返回提示文案（顺序对照旧 data.form 字段插入序） */
export function validateInterTransfer(form: InterTransferFormModel): string {
  const checks: Array<[boolean, string]> = [
    [isRequiredEmpty(form.wfTitle), '标题不能为空'],
    [isRequiredEmpty(form.openAccountName), '汇出开户单位名称不能为空'],
    [isRequiredEmpty(form.outBankName), '转出银行名称不能为空'],
    [isRequiredEmpty(form.outAccount), '汇出账号不能为空'],
    [!isValidNumber(form.outMoney), '汇出金额必须为有效数字'],
    [isRequiredEmpty(form.inOpenAccountName), '汇入开户单位名称不能为空'],
    [isRequiredEmpty(form.inBankName), '转入银行名称不能为空'],
    [isRequiredEmpty(form.inAccount), '汇入账号不能为空'],
    [!isValidNumber(form.inMoney), '汇入金额必须为有效数字'],
    [isRequiredEmpty(form.purpose), '用途不能为空'],
    [isRequiredEmpty(form.remark), '备注不能为空']
  ]
  const hit = checks.find(([failed]) => failed)
  return hit ? hit[1] : ''
}

export function useInterTransferForm() {
  const form = reactive<InterTransferFormModel>(createInitialForm())
  const attaches = ref<UploadedFileItem[]>([])

  // 详情为扁平 DTO，不传 entityKey
  const base = useFinExpenseBase(form)

  // wfTitle 计算（旧 computed.ok :346）
  const defWfTitle = computed(
    () => `${form.applyManName}_${form.inOpenAccountName}_金额:${form.inMoney}(元)_内转资金申请`
  )

  // 保持新建/编辑态 form.wfTitle 与计算标题同步；查看/审批/归档态保留后端 wfBaseMsg.wfTitle
  watch(
    defWfTitle,
    (val) => {
      if (!base.route.query.wfInstId || base.flowState.value.isFormEdit || !form.wfTitle) {
        form.wfTitle = val
      }
    },
    { immediate: true }
  )

  /** 组装保存/提交载荷：扁平表单值 + 内嵌 wfBaseMsg(4 键) + attachs */
  function buildPayload(nextStaffId?: string | number | null): InterTransferSavePayload {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    form.wfTitle = defWfTitle.value
    const payload: InterTransferSavePayload = {
      ...form,
      wfBaseMsg: base.buildWfBaseMsg(defWfTitle.value, { omit: ['wfInstId', 'isHide'] }),
      attachs: attaches.value
    }
    delete payload.applyMan
    delete payload.applyDate
    return payload
  }

  function validate(): boolean {
    const message = validateInterTransfer(form)
    if (message) {
      ElMessage.warning(message)
      return false
    }
    return true
  }

  async function init() {
    base.resetFormState()
    attaches.value = []
    const wfInstId = base.route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      try {
        const res = await getInterTransferApi(String(wfInstId))
        base.assignDetail(form, res)
        form.applyDate = formatDateDisplay(form.applyDate)
        attaches.value = Array.isArray(res.attachs) ? res.attachs : []
      } catch {
        ElMessage.error('获取内转资金申请详情失败')
      }
      await base.loadTaskLog()
    } else {
      base.initNewForm()
      form.wfTitle = defWfTitle.value
    }
  }

  // 保存不执行业务校验（对齐旧 InterTransferApply.vue:583-597 onSave 直接 initformInfo→save；
  // 保存按钮 :disabled='!ok' 中 ok 恒 true）。校验仅在提交前执行。
  const handleSave = () =>
    base.handleSave({
      buildPayload,
      saveApi: saveInterTransferApi
    })

  const handleSubmit = () =>
    base.handleSubmit({
      validate,
      buildPayload,
      submitApi: submitInterTransferApi
    })

  return {
    ...base,
    form,
    attaches,
    defWfTitle,
    validate,
    buildPayload,
    init,
    handleSave,
    handleSubmit
  }
}
