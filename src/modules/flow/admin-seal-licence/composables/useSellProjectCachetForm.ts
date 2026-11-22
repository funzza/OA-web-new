/**
 * 南昌县分公司合同用章申报审批备案表单状态与流程动作编排
 * 对照旧前端：sell_manage/ProjectContractCachetApply.vue（883 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * - init :571-594、详情 getDetail :614-640、载荷 initformInfo :695-721
 * - 提交 onSubmit :723-763、保存 onSave :764-776、万元提示 watch :485-501
 * 落实：L3（typeContract 建模为普通字符串字段、三个日期仅在回填后格式化一次）、
 *       L4（isFormEdit/isRecall 统一以创建人 recMan 接入 useFlowState）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getDictValuesApi } from '@/api'
import {
  getProjectCachetInfoApi,
  saveProjectCachetApi,
  submitProjectCachetApi
} from '@/api/flow/admin-seal-licence'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { DictValueOption, ProjectCachetFormData, UploadedFileItem } from '../types'
import { formatDateDisplay } from '../utils/date'
import {
  SELL_CACHET_FORM_TITLES,
  assignDetailFields,
  buildSellWfTitle,
  createInitialSellProjectCachetForm,
  shouldShowWanAmountTip
} from './sealSpecial'
import { buildSellSavePayload, validateSellSubmitForm } from './sealSpecialPayload'
import { hasNonEmptyValue, resolveSealLicenceSaveHint } from './formProgress'

export function useSellProjectCachetForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  // 合同类型取自路由 query.typeContract：1 工程项目合同 / 2 购销合同（旧 :320,576-578）
  // 旧代码用路由值整体替换 form.typeContract 导致详情回填写 .value 抛错（核对表 L3），
  // 新实现建模为普通字符串字段，类型安全承接
  const resolveRouteTypeContract = () => String(route.query.typeContract ?? '')

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const contractTypeList = ref<DictValueOption[]>([])
  // 万元单位金额一次性提示弹窗（旧 :321-324,486-501）
  const contractPriceTipVisible = ref(false)
  const outMoneyTipVisible = ref(false)
  const hasShowcontractPrice = ref(false)
  const hasShowoutputMoney = ref(false)

  const form = reactive<ProjectCachetFormData>(
    createInitialSellProjectCachetForm(
      resolveRouteTypeContract(),
      (route.query.wfInstId as string) || '',
      (route.query.wfId as string) || ''
    )
  )

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    // 旧 :540-545 isFormEdit/isRecall 以 recMan 判定创建人（L4 统一承接）
    creatorUserId: computed(() => form.recMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)

  // 旧页面打印按钮为注释态（:14 上方模板无打印按钮），不传 canPrint 即不显示打印
  const flowActions = computed(() => resolveFlowActions(flowState.value))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  const isProjectContract = computed(() => form.typeContract === '1')
  const formTitle = computed(
    () => SELL_CACHET_FORM_TITLES[form.typeContract ?? ''] ?? SELL_CACHET_FORM_TITLES['2']
  )
  const defaultWfTitle = computed(() =>
    buildSellWfTitle(
      authStore.userInfo?.userName || '',
      form.projectName,
      String(form.typeContract ?? '')
    )
  )

  /** 随合同类型切换的标签文案（旧 :53-54,86-87,96-97,112-113,130-131） */
  const typeLabels = computed(() =>
    isProjectContract.value
      ? {
          contractNum: '申报合同编号',
          projectDesc: '项目主要概况',
          recReason: '项目经理部合同用章申报理由(须附后：完整定稿合同)',
          signingDate: '签约日期',
          declarationDate: '申报日期'
        }
      : {
          contractNum: '合同编号',
          projectDesc: '合同主要概况',
          recReason: '分公司经理部用章申报理由(须附后完整定稿合同)',
          signingDate: '合同执行有效期',
          declarationDate: '签约日期'
        }
  )

  /** 合同类目下拉项（字典 contractCategory，旧 :573-575） */
  const contractCategoryOptions = computed(() =>
    contractTypeList.value.map((item) => ({
      label: String(item.valueName ?? ''),
      value: (item.keyValue ?? '') as string | number
    }))
  )

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '申报基础信息',
      subtitle: '流程标题、合同价与项目名称'
    },
    {
      id: 'section-contract',
      number: '02',
      title: '合同与申报信息',
      subtitle: '合同概况、申报理由与签约信息'
    },
    {
      id: 'section-out-account',
      number: '03',
      title: '转出账户信息',
      subtitle: '转出账户、转款日期与转款金额'
    },
    {
      id: 'section-in-account',
      number: '04',
      title: '转入账户信息',
      subtitle: '转入账户名称、账号与开户行'
    },
    { id: 'section-attach', number: '05', title: '附件区域', subtitle: '合同及相关材料上传与查看' }
  ]

  const basePendingCount = computed(() => (hasNonEmptyValue(form.projectName) ? 0 : 1))

  const contractPendingCount = computed(() => {
    let missing = 0
    if (!hasNonEmptyValue(form.applyCompany)) missing += 1
    if (!hasNonEmptyValue(form.signatory)) missing += 1
    return missing
  })

  const outAccountPendingCount = computed(() => {
    let missing = 0
    if (!hasNonEmptyValue(form.outName)) missing += 1
    if (!hasNonEmptyValue(form.outAccount)) missing += 1
    if (!hasNonEmptyValue(form.outBank)) missing += 1
    if (!hasNonEmptyValue(form.outMoney)) missing += 1
    return missing
  })

  const inAccountPendingCount = computed(() => {
    let missing = 0
    if (!hasNonEmptyValue(form.inName)) missing += 1
    if (!hasNonEmptyValue(form.inAccount)) missing += 1
    if (!hasNonEmptyValue(form.inBank)) missing += 1
    return missing
  })

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': basePendingCount.value === 0 ? 'done' : 'todo',
    'section-contract': contractPendingCount.value === 0 ? 'done' : 'todo',
    'section-out-account': outAccountPendingCount.value === 0 ? 'done' : 'todo',
    'section-in-account': inAccountPendingCount.value === 0 ? 'done' : 'todo',
    'section-attach': 'optional'
  }))

  const saveHint = computed(() => {
    const missingLabels: string[] = []
    if (!hasNonEmptyValue(form.projectName)) missingLabels.push('项目名称')
    if (!hasNonEmptyValue(form.applyCompany)) missingLabels.push('申请公司')
    if (!hasNonEmptyValue(form.signatory)) missingLabels.push('合同签约方')
    if (!hasNonEmptyValue(form.outName)) missingLabels.push('转出账号名称')
    if (!hasNonEmptyValue(form.outAccount)) missingLabels.push('转出账号')
    if (!hasNonEmptyValue(form.outBank)) missingLabels.push('转出开户行')
    if (!hasNonEmptyValue(form.outMoney)) missingLabels.push('转款金额')
    if (!hasNonEmptyValue(form.inName)) missingLabels.push('转入账户名称')
    if (!hasNonEmptyValue(form.inAccount)) missingLabels.push('转入账号')
    if (!hasNonEmptyValue(form.inBank)) missingLabels.push('转入开户行')
    return resolveSealLicenceSaveHint(flowState.value, missingLabels)
  })

  // 万元金额一次性提示（旧 watch :485-501）
  watch(
    () => form.contractPrice,
    () => {
      if (
        shouldShowWanAmountTip(form.contractPrice) &&
        isFormEdit.value &&
        !hasShowcontractPrice.value
      ) {
        contractPriceTipVisible.value = true
        hasShowcontractPrice.value = true
      }
    }
  )

  watch(
    () => form.outMoney,
    () => {
      if (shouldShowWanAmountTip(form.outMoney) && isFormEdit.value && !hasShowoutputMoney.value) {
        outMoneyTipVisible.value = true
        hasShowoutputMoney.value = true
      }
    }
  )

  /** 详情回填（旧 getDetail :614-640） */
  async function loadDetail() {
    if (!form.wfInstId || Number(form.wfInstId) <= 0) return
    const detail = await getProjectCachetInfoApi(form.wfInstId)
    const extend = detail.projectCachetExtend || {}
    attachs.value = [...((detail.fileInfos as UploadedFileItem[]) || [])]
    assignDetailFields(form, detail.wfBaseMsg)
    assignDetailFields(form, extend)
    if (form.contractType !== undefined && form.contractType !== null && form.contractType !== '') {
      form.contractType = String(form.contractType)
    }
    // 合同类目名称直接赋值（旧 :621）
    form.contractTypeName = extend.contractTypeName ?? ''
    // 旧 :632-634 三个日期格式化写在 entries 循环内导致重复执行（核对表 L3），
    // 新实现仅在回填后按原始返回值各格式化一次
    form.declarationDate = formatDateDisplay(extend.declarationDate)
    form.signingDate = formatDateDisplay(extend.signingDate)
    form.transferDate = formatDateDisplay(extend.transferDate)
    // typeContract 只认路由值，不被详情覆盖（旧代码整体替换后同样不回流）
    form.typeContract = resolveRouteTypeContract()
  }

  function handleContractTypeChange(val: string | number | null | undefined) {
    form.contractType = (val ?? '') as string | number
    const matched = contractCategoryOptions.value.find(
      (opt) => String(opt.value) === String(form.contractType)
    )
    form.contractTypeName = matched ? matched.label : ''
  }

  async function initForm() {
    const instId = (route.query.wfInstId as string) || ''
    Object.assign(
      form,
      createInitialSellProjectCachetForm(
        resolveRouteTypeContract(),
        instId,
        (route.query.wfId as string) || ''
      )
    )
    attachs.value = []
    contractPriceTipVisible.value = false
    outMoneyTipVisible.value = false
    hasShowcontractPrice.value = false
    hasShowoutputMoney.value = false
    opinion.value = ''
    switchType.value = 1

    // 合同类目字典（旧 :573-575）
    try {
      const dictList = await getDictValuesApi('contractCategory')
      contractTypeList.value = Array.isArray(dictList) ? dictList : []
    } catch {
      contractTypeList.value = []
    }
    if (instId) {
      form.wfInstId = instId
      await loadDetail()
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.recMan = (authStore.userInfo?.userId as string) || ''
    }
  }

  function getSaveSubmitPayload(nextStaffId?: number | string | null) {
    return buildSellSavePayload({
      form,
      attachs: attachs.value,
      wfTitle: defaultWfTitle.value,
      nextStaffId
    })
  }

  /** 提交前校验（旧 :726 validateForm + :733-736 projectName 非空） */
  function checkSubmitForm(): boolean {
    const result = validateSellSubmitForm(form)
    if (!result.valid) {
      ElMessage.warning(result.message || '表单校验未通过')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 :770 toast 文案「保存成功 ！」含多余空格，新实现用框架统一「保存成功！」
      onSave: async () => {
        const newInstId = await saveProjectCachetApi(getSaveSubmitPayload())
        // 旧 :772 保存后回写 wfInstId
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkSubmitForm,
      onSubmit: (staffId) => submitProjectCachetApi(getSaveSubmitPayload(staffId))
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

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.isH,
      route.query.taskId,
      route.query.tacheCode,
      route.query.typeContract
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
    handleContractTypeChange,
    attachs,
    opinion,
    switchType,
    contractCategoryOptions,
    contractPriceTipVisible,
    outMoneyTipVisible,
    formTitle,
    isProjectContract,
    typeLabels,
    sections,
    sectionStatus,
    basePendingCount,
    contractPendingCount,
    outAccountPendingCount,
    inAccountPendingCount,
    saveHint,
    defaultWfTitle,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel
  }
}
