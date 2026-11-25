/**
 * 离职申请：6 个交接环节弹窗、证书费用预填与交接汇总状态编排
 */

import { reactive, ref, type ComputedRef, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getCertExchangeApi,
  getHandoverResApi,
  saveAdminExchangeApi,
  saveCertExchangeApi,
  saveCertFeeExchangeApi,
  saveDeptExchangeApi,
  saveFinanceExchangeApi,
  saveHrExchangeApi
} from '@/api/flow/hr-staff'
import {
  applyHandoverSummary,
  createResignExchangeForms,
  getHandoverTacheMeta,
  validateHandoverRes,
  type ResignExchangeFormKey,
  type ResignExchangeForms,
  type ResignFormModel
} from './resignPure'

export function useResignHandover(deps: {
  form: ResignFormModel
  opinion: Ref<string>
  tacheCode: ComputedRef<string>
  handleFinishProc: () => Promise<unknown> | unknown
}) {
  const exchangeForms = reactive<ResignExchangeForms>(createResignExchangeForms())

  const certExchangeVisible = ref(false)
  const certFeeExchangeVisible = ref(false)
  const deptExchangeVisible = ref(false)
  const adminExchangeVisible = ref(false)
  const financeExchangeVisible = ref(false)
  const hrExchangeVisible = ref(false)
  const handoverSummaryVisible = ref(false)

  function closeHandoverDialogs() {
    certExchangeVisible.value = false
    certFeeExchangeVisible.value = false
    deptExchangeVisible.value = false
    adminExchangeVisible.value = false
    financeExchangeVisible.value = false
    hrExchangeVisible.value = false
  }

  function openHandoverDialog(formKey: ResignExchangeFormKey) {
    certExchangeVisible.value = formKey === 'certExchangeForm'
    certFeeExchangeVisible.value = formKey === 'certFeeExchangeForm'
    deptExchangeVisible.value = formKey === 'deptExchangeForm'
    adminExchangeVisible.value = formKey === 'adminExchangeForm'
    financeExchangeVisible.value = formKey === 'financeExchangeForm'
    hrExchangeVisible.value = formKey === 'hrExchangeForm'
  }

  function resetHandoverState() {
    Object.assign(exchangeForms, createResignExchangeForms())
    closeHandoverDialogs()
    handoverSummaryVisible.value = false
  }

  /** 证书费用环节先拉取三类证书交接情况预填 */
  async function prefillCertExchange() {
    certFeeExchangeVisible.value = true
    try {
      const res = await getCertExchangeApi(deps.form.handoverId)
      exchangeForms.certExchangeForm.professionalCertificatesEntry =
        res.professionalCertificatesEntry ?? ''
      exchangeForms.certExchangeForm.jobTitleCertificatesEntry = res.jobTitleCertificatesEntry ?? ''
      exchangeForms.certExchangeForm.functionalDepartmentCertificatesEntry =
        res.functionalDepartmentCertificatesEntry ?? ''
    } catch {
      // 预填失败时保留原值，交由用户手动填写
    }
  }

  /** 交接入口：校验审批意见并按当前环节打开对应交接弹窗 */
  function onHandOver() {
    if (!deps.opinion.value.trim()) {
      ElMessage.warning('请填写您的审批意见或建议')
      return
    }
    const meta = getHandoverTacheMeta(deps.tacheCode.value)
    if (!meta) return
    if (meta.formKey === 'certFeeExchangeForm') {
      void prefillCertExchange()
      return
    }
    openHandoverDialog(meta.formKey)
  }

  function callHandoverSaveApi(formKey: ResignExchangeFormKey): Promise<unknown> {
    const handoverId = deps.form.handoverId
    switch (formKey) {
      case 'certExchangeForm':
        return saveCertExchangeApi({ ...exchangeForms.certExchangeForm, handoverId })
      case 'certFeeExchangeForm':
        return saveCertFeeExchangeApi({ ...exchangeForms.certFeeExchangeForm, handoverId })
      case 'deptExchangeForm':
        return saveDeptExchangeApi({ ...exchangeForms.deptExchangeForm, handoverId })
      case 'adminExchangeForm':
        return saveAdminExchangeApi({ ...exchangeForms.adminExchangeForm, handoverId })
      case 'financeExchangeForm':
        return saveFinanceExchangeApi({ ...exchangeForms.financeExchangeForm, handoverId })
      case 'hrExchangeForm':
        return saveHrExchangeApi({ ...exchangeForms.hrExchangeForm, handoverId })
    }
  }

  /** 交接保存：组装表单 + handoverId → 完整性校验 → 保存 → 调度提交 */
  async function confirmHandover(formKey: ResignExchangeFormKey) {
    const payload = {
      ...exchangeForms[formKey],
      handoverId: deps.form.handoverId
    }
    if (!validateHandoverRes(payload)) {
      ElMessage.warning('请完整填写交接相关信息')
      return
    }
    closeHandoverDialogs()
    try {
      await callHandoverSaveApi(formKey)
    } catch {
      // 保存失败不进入调度提交
      return
    }
    await deps.handleFinishProc()
  }

  function onExchangeFieldChange(formKey: ResignExchangeFormKey, key: string, value: string) {
    const target = exchangeForms[formKey]
    if (key in target) {
      Reflect.set(target, key, value)
    }
  }

  /** 交接汇总：拉取交接结果并分发到 6 张交接表单 */
  async function showHandoverSummary() {
    handoverSummaryVisible.value = true
    try {
      const res = await getHandoverResApi(deps.form.handoverId)
      applyHandoverSummary(exchangeForms, res)
    } catch {
      // 汇总拉取失败时保持空值展示
    }
  }

  return {
    exchangeForms,
    handoverSummaryVisible,
    certExchangeVisible,
    certFeeExchangeVisible,
    deptExchangeVisible,
    adminExchangeVisible,
    financeExchangeVisible,
    hrExchangeVisible,
    resetHandoverState,
    onHandOver,
    confirmHandover,
    onExchangeFieldChange,
    showHandoverSummary
  }
}
