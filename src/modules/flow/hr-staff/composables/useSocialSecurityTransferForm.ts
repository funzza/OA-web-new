/**
 * 社保增、减员申请表单状态与流程动作编排
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 C
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * SocialSecurityTransfer.vue:509-531（init）、711-850（提交/保存）、853-901（详情回填）
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  getCustomDictValByKeyCodeApi,
  getSocialSecurityTransferInfoApi,
  saveSocialSecurityTransferApi,
  submitSocialSecurityTransferApi,
  type DictValueItem
} from '@/api/flow/hr-staff'
import type { UploadedFileItem } from '@/api/file'
import { useHrStaffFlowBase } from './useHrStaffFlowBase'
import {
  buildInsuranceRows,
  buildPayCompanyOptions,
  buildSocialSecurityDefWfTitle,
  buildSocialSecurityPayload,
  collectSelectedInsuranceKeys,
  createEmptyInsuranceRow,
  createSocialSecurityForm,
  mergeSocialSecurityDetail,
  restoreInsuranceSelection,
  validateRelatedCompany,
  validateSocialSecurityForm,
  type HrStaffInsuranceRow,
  type SocialSecurityFormModel
} from './socialSecurityPure'
import { computeSocialSecurityProgress } from './hrStaffProgress'
import { extractSavedWfInstId } from './regularSocialPure'
import type { HrStaffInsuranceKey } from '../types'

/** 缴费公司自定义字典键码（旧 SocialSecurityTransfer.vue:511 与 store/modules/system/dict） */
const PAY_COMPANY_KEY_CODE = 'payCompany'

export function useSocialSecurityTransferForm() {
  const route = useRoute()

  const form = reactive<SocialSecurityFormModel>(createSocialSecurityForm())
  const attachs = ref<UploadedFileItem[]>([])
  const companyList = ref<DictValueItem[]>([])
  /** 社保种类明细行：旧代码以 selected 多选驱动 6 个 0/1 标志位，此处等价落为可增删明细行 */
  const insuranceRows = ref<HrStaffInsuranceRow[]>([createEmptyInsuranceRow()])

  const base = useHrStaffFlowBase(form)
  const { flowState, shellActions, actionController } = base

  const isFormEdit = computed(() => flowState.value.isFormEdit)
  const defWfTitle = computed(() =>
    buildSocialSecurityDefWfTitle({
      departmentName: form.departmentName,
      staffName: form.staffName,
      type: form.type,
      applyManName: form.applyManName
    })
  )

  /** 勾选的险种键集合（提交时驱动 6 个 0/1 标志位） */
  const selected = computed<HrStaffInsuranceKey[]>(() =>
    collectSelectedInsuranceKeys(insuranceRows.value)
  )

  const progressState = computed(() =>
    computeSocialSecurityProgress({
      form,
      attachCount: attachs.value.length,
      state: flowState.value
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const saveHint = computed(() => progressState.value.saveHint)

  /** 缴费公司下拉选项：显示 valueName、取值 keyValue（旧 511-514） */
  const companyOptions = computed(() => buildPayCompanyOptions(companyList.value))

  /* -------------------- 明细行增删 -------------------- */

  function addInsuranceRow() {
    insuranceRows.value.push(createEmptyInsuranceRow())
  }

  function removeInsuranceRow(index: number) {
    insuranceRows.value.splice(index, 1)
  }

  /* -------------------- 详情加载 -------------------- */

  async function loadCompanyList() {
    try {
      const list = await getCustomDictValByKeyCodeApi(PAY_COMPANY_KEY_CODE)
      companyList.value = Array.isArray(list) ? list : []
    } catch {
      companyList.value = []
    }
  }

  async function loadDetail(wfInstId: number | string) {
    const detail = await getSocialSecurityTransferInfoApi(wfInstId)
    attachs.value = detail.fileInfos || []
    mergeSocialSecurityDetail(form, detail)
    // 旧 862-877：先清空 selected，再按 6 个险种字段是否为 1 回填为明细行
    insuranceRows.value = buildInsuranceRows(
      restoreInsuranceSelection(detail.socialSecurityTransfer)
    )
  }

  /* -------------------- 初始化 -------------------- */

  function resetFormState() {
    Object.assign(form, createSocialSecurityForm())
    attachs.value = []
    insuranceRows.value = [createEmptyInsuranceRow()]
    base.resetBaseState()
  }

  async function init() {
    resetFormState()
    await loadCompanyList()
    const wfInstId = route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      await loadDetail(String(wfInstId))
    } else {
      base.fillCreateDefaults()
      insuranceRows.value = [createEmptyInsuranceRow()]
    }
  }

  /* -------------------- 保存 / 提交 -------------------- */

  function checkForm(): boolean {
    const result = validateSocialSecurityForm(form)
    if (!result.valid) {
      ElMessage.warning(result.message)
      return false
    }
    return true
  }

  /** 提交额外校验：关联公司必选（旧 725-728，仅提交时拦截） */
  function checkRelatedCompany(): boolean {
    const result = validateRelatedCompany(form.relatedCompany)
    if (!result.valid) {
      ElMessage.warning(result.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    base.handleSave({
      validate: checkForm,
      onSave: async () => {
        const payload = buildSocialSecurityPayload(form, {
          defWfTitle: defWfTitle.value,
          attaches: attachs.value,
          selected: selected.value
        })
        const result = await saveSocialSecurityTransferApi(payload)
        base.applySavedWfInstId(extractSavedWfInstId(result))
      }
    })

  const handleSubmit = () =>
    base.handleSubmit({
      taskId: base.routeTaskId.value,
      validate: () => checkForm() && checkRelatedCompany(),
      onSubmit: async (nextStaffId) => {
        if (nextStaffId !== undefined && nextStaffId !== null) {
          form.nextStaffId = nextStaffId
        }
        const payload = buildSocialSecurityPayload(form, {
          defWfTitle: defWfTitle.value,
          attaches: attachs.value,
          selected: selected.value
        })
        const result = await submitSocialSecurityTransferApi(payload)
        base.applySavedWfInstId(extractSavedWfInstId(result))
      }
    })

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.taskId,
      route.query.procInstId,
      route.query.tacheCode,
      route.query.isH
    ],
    () => {
      void init()
    }
  )

  onMounted(init)

  return {
    form,
    attachs,
    companyList,
    companyOptions,
    insuranceRows,
    selected,
    opinion: base.opinion,
    switchType: base.switchType,
    flowState,
    shellActions,
    actionController,
    isFormEdit,
    sectionStatus,
    saveHint,
    defWfTitle,
    addInsuranceRow,
    removeInsuranceRow,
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
