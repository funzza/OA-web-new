/**
 * 建造师费用审批 · 表单编排组合式函数（T-0052 分片 D）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/ConstructorExpense.vue
 *  - 六状态量与动作栏显隐：:338-355（computed，收敛至 useFinExpenseBase）
 *  - 流程标题计算：:356-358（defWfTitle）
 *  - 详情回填：:584-619（getDetail）
 *  - 保存/提交载荷：:621-651（initformInfo）
 *  - 提交前校验：:716-742（checkForm，顺序与文案不可变）
 *  - 保存 / 提交流转：:653-715（onSave / onSubmit / doSubmit）
 *
 * 与旧代码的差异说明：
 *  1. 旧 initformInfo 依赖 validateForm（字段无 rules 时恒过），故保存不做额外校验，
 *     仅提交跑 checkForm 六条校验——本实现原样保持（保存不拦截空字段）。
 *  2. 旧页面 projectId / projectName 仅在 doSelectProject 等死代码中出现（模板未挂选择器），
 *     故不提供项目选择 UI，仅保留详情回填与载荷透传。
 */

import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getConstructorExpenseApi,
  saveConstructorExpenseApi,
  submitConstructorExpenseApi,
  type ConstructorExpenseEntity,
  type ConstructorExpenseSavePayload
} from '@/api/flow/fin-expense'
import { getProjectFormInfoApi } from '@/api/project/core'
import type { UploadedFileItem } from '@/api/file'
import type { ConstructorExpenseFormModel } from '../types'
import {
  formatDateDisplay,
  formatDateToTimeStamp,
  verifyBankAccount
} from '../utils/finExpensePure'
import { useFinExpenseBase } from './useFinExpenseBase'

/** 流程编码（旧代码 :630 固定写死） */
const WF_CODE = 'constructorExpense'

export function useConstructorExpenseForm() {
  // 12 个基类字段 + 建造师费用专属字段，全部赋初值（旧 data.form :221-300）
  const form = reactive<ConstructorExpenseFormModel>({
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
    contractor: '',
    subject: '',
    hiringDate: '',
    bank: '',
    account: '',
    remark: '',
    projectId: '',
    projectName: ''
  })

  const attaches = ref<UploadedFileItem[]>([])

  // 流程公共六状态、动作栏、详情回填与保存/提交接线
  const base = useFinExpenseBase(form)

  /** 流程标题（旧 computed.defWfTitle :356-358） */
  const defWfTitle = computed(() => `${form.applyManName}_建造师费用审批申请表`)

  // 旧页面标题输入框直接绑定 defWfTitle（只读），此处同步回 form.wfTitle，
  // 供共享申请信息区展示；载荷中实体 wfTitle 随之带上计算值（后端实体无该字段，忽略）
  watch(
    defWfTitle,
    (val) => {
      form.wfTitle = val
    },
    { immediate: true }
  )

  /**
   * 提交前校验（旧 checkForm :716-742，顺序与文案不可变）
   * 旧代码失败时 return undefined（假值），此处统一返回布尔值
   */
  function checkForm(): boolean {
    if (form.contractor === '') {
      ElMessage.warning('请填写建造师姓名！')
      return false
    }
    if (form.subject === '') {
      ElMessage.warning('请填写专业类别！')
      return false
    }
    if (form.hiringDate === '' || form.hiringDate === undefined) {
      ElMessage.warning('请填写聘用时间！')
      return false
    }
    if (form.bank === '') {
      ElMessage.warning('请填写开户银行！')
      return false
    }
    if (form.account === '') {
      ElMessage.warning('请填写银行账号！')
      return false
    }
    if (!verifyBankAccount(String(form.account))) {
      ElMessage.warning('银行账号无效，请检查！')
      return false
    }
    return true
  }

  /** 详情回填（旧 getDetail :584-619） */
  async function loadDetail(wfInstId: number | string): Promise<void> {
    const res = await getConstructorExpenseApi(wfInstId)
    base.assignDetail(form, res, 'constructorExpenseExtend')
    if (res?.attaches) attaches.value = res.attaches
    // 详情态 applyDate / hiringDate 为毫秒时间戳，统一格式化为 YYYY-MM-DD
    form.applyDate = formatDateDisplay(form.applyDate)
    form.hiringDate = formatDateDisplay(form.hiringDate)
    // projectId 非空时回填项目名（旧 :607-613）
    if (form.projectId !== '' && form.projectId !== null && form.projectId !== undefined) {
      try {
        const projInfo = await getProjectFormInfoApi(form.projectId)
        form.projectName = projInfo?.projectName || ''
      } catch {
        // 项目名回填失败不阻断详情展示
      }
    }
  }

  /** 初始化（旧 init :376-392） */
  async function init(): Promise<void> {
    const wfInstId = base.route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      try {
        await loadDetail(String(wfInstId))
      } catch {
        ElMessage.error('获取建造师费用详情失败')
      }
    } else {
      base.initNewForm()
    }
    await base.loadTaskLog()
  }

  /** 组装保存/提交载荷（旧 initformInfo :621-651） */
  function buildPayload(nextStaffId?: number | string | null): ConstructorExpenseSavePayload {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    const entity: Record<string, unknown> = { ...form, wfCode: WF_CODE }
    delete entity.applyDate
    entity.hiringDate = formatDateToTimeStamp(form.hiringDate)
    return {
      constructorExpenseExtend: entity as ConstructorExpenseEntity,
      wfBaseMsg: base.buildWfBaseMsg(defWfTitle.value),
      attaches: attaches.value
    }
  }

  /** 保存（旧 onSave :653-673；旧代码仅跑字段级 validateForm，本表单无 rules 故不额外拦截） */
  const handleSave = () =>
    base.handleSave({
      buildPayload,
      saveApi: saveConstructorExpenseApi,
      onSaved: (res) => {
        const wfInstId = (res as { wfInstId?: number | string } | null)?.wfInstId
        if (wfInstId) form.wfInstId = String(wfInstId)
      }
    })

  /** 提交（旧 onSubmit :676-715：checkForm → 检查选人 → doSubmit） */
  const handleSubmit = () =>
    base.handleSubmit({
      validate: checkForm,
      buildPayload,
      submitApi: submitConstructorExpenseApi
    })

  return {
    form,
    attaches,
    route: base.route,
    router: base.router,
    authStore: base.authStore,
    flowState: base.flowState,
    shellActions: base.shellActions,
    actionController: base.actionController,
    opinion: base.opinion,
    switchType: base.switchType,
    taskLogList: base.taskLogList,
    defWfTitle,
    checkForm,
    buildPayload,
    init,
    handleSave,
    handleSubmit,
    handleFinishProc: base.handleFinishProc,
    handleBackDirect: base.handleBackDirect,
    handleRecall: base.handleRecall,
    handleCancel: base.handleCancel,
    handlePrint: base.handlePrint
  }
}
