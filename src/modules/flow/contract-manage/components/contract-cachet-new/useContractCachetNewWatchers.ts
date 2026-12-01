/**
 * 合同用章申报审批备案新版表单联动 watch 与分区进度计算
 */
import { computed, watch, type ComputedRef, type Ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import type {
  FlowSectionItem,
  FlowSectionPendingMap,
  FlowSectionStatusMap,
  FlowState
} from '@/flow/types'
import type { ContractDictOption, ContractSignAttachItem } from '../../types'
import {
  getContractBigCategoryLabel,
  hasNonEmptyValue,
  isProjectPriceWarningTriggered,
  stripAllWhitespace
} from '../../utils/contractManagePure'
import type { ContractCachetNewFormState } from './contractCachetNewFormPure'

export const CONTRACT_CACHET_NEW_SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '基础与项目关联', subtitle: '项目关联与工程造价' },
  { id: 'section-cost', number: '02', title: '成本归集与合同主体', subtitle: '类别、编号与金额' },
  { id: 'section-sign', number: '03', title: '签约方与履约约定', subtitle: '税务、日期与承包人' },
  { id: 'section-attach', number: '04', title: '附件与电子签章', subtitle: '上传、用印与进度' }
]

export function useContractCachetNewProgress(
  form: ContractCachetNewFormState,
  flowState: ComputedRef<FlowState>
) {
  const progressCounts = computed(() => {
    const needProject = String(form.isProject) === '1'
    const baseTotal = needProject ? 2 : 1
    let basePending = hasNonEmptyValue(form.isProject) ? 0 : 1
    if (needProject && !hasNonEmptyValue(form.projectName)) basePending += 1

    const costValues = [
      form.contractBigCategory,
      form.contractCategory,
      form.contractNum,
      form.contractName,
      form.isContractModel
    ]
    const costPending = costValues.filter((val) => !hasNonEmptyValue(val)).length

    const signValues = [
      form.taxTax,
      form.numTentative,
      form.signatoryPrincipal,
      form.signatoryPhone,
      form.contractSingnDate,
      form.contractOperantDate,
      form.contractPeriod,
      form.contractState,
      form.contractAppoint,
      form.contractor
    ]
    const signPending = signValues.filter((val) => !hasNonEmptyValue(val)).length

    const totalRequired = baseTotal + costValues.length + signValues.length
    const totalPending = basePending + costPending + signPending
    return {
      basePending,
      costPending,
      signPending,
      totalRequired,
      filledRequired: Math.max(0, totalRequired - totalPending)
    }
  })

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': progressCounts.value.basePending === 0 ? 'done' : 'todo',
    'section-cost': progressCounts.value.costPending === 0 ? 'done' : 'todo',
    'section-sign': progressCounts.value.signPending === 0 ? 'done' : 'todo',
    'section-attach': 'optional'
  }))

  const sectionPendingCounts = computed<FlowSectionPendingMap>(() => ({
    'section-base': progressCounts.value.basePending,
    'section-cost': progressCounts.value.costPending,
    'section-sign': progressCounts.value.signPending,
    'section-attach': 0
  }))

  const filledRequired = computed(() => progressCounts.value.filledRequired)
  const totalRequired = computed(() => progressCounts.value.totalRequired)

  const saveHint = computed(() => {
    if (flowState.value.isH) return '该流程已归档，当前处于只读查看模式。'
    if (flowState.value.isOprate) return '请核对合同信息及附件，填写审批意见后提交或点击知晓。'
    if (!flowState.value.isFormEdit) return '当前处于流程查看模式。'
    return '填写完整合同信息与附件用印配置后，可保存草稿或直接提交审批。'
  })

  return {
    sections: CONTRACT_CACHET_NEW_SECTIONS,
    sectionStatus,
    sectionPendingCounts,
    filledRequired,
    totalRequired,
    saveHint
  }
}

export interface ContractCachetWatcherDeps {
  form: ContractCachetNewFormState
  attachs: Ref<ContractSignAttachItem[]>
  isFormEdit: ComputedRef<boolean>
  isHydratingDetail: Ref<boolean>
  hasShowProjectPriceTip: Ref<boolean>
  defaultWfTitle: ComputedRef<string>
  contractTypeOptions: ComputedRef<ContractDictOption[]>
  showMaterialSelect: ComputedRef<boolean>
  workflowMeta: ComputedRef<{ typeLabel: string; modeLabel: string }>
  resetProjectData: () => void
}

export function bindContractCachetNewWatchers(deps: ContractCachetWatcherDeps): void {
  const {
    form,
    attachs,
    isFormEdit,
    isHydratingDetail,
    hasShowProjectPriceTip,
    defaultWfTitle,
    contractTypeOptions,
    showMaterialSelect,
    workflowMeta,
    resetProjectData
  } = deps

  watch(
    () => [
      form.isProject,
      form.projectName,
      form.signatory,
      workflowMeta.value.typeLabel,
      workflowMeta.value.modeLabel,
      isFormEdit.value
    ],
    () => {
      if (!isFormEdit.value || isHydratingDetail.value) return
      form.wfTitle = defaultWfTitle.value
    }
  )

  watch(
    () => form.isProject,
    (val) => {
      form.isProjectName = String(val) === '1' ? '是' : '否'
      if (isHydratingDetail.value || String(val) === '1') return
      form.projectId = ''
      form.projectName = ''
      form.projectPlace = ''
      form.projectPrice = ''
      form.projectDesc = ''
      resetProjectData()
    }
  )

  watch(
    () => form.projectPrice,
    (val) => {
      if (hasShowProjectPriceTip.value || !isFormEdit.value || isHydratingDetail.value) return
      if (isProjectPriceWarningTriggered(val)) {
        hasShowProjectPriceTip.value = true
        void ElMessageBox.alert('金额单位为万元，您确定输入金额正确吗？', '提示', {
          confirmButtonText: '我知道了',
          type: 'warning'
        })
      }
    }
  )

  watch(
    () => form.contractBigCategory,
    (val, oldVal) => {
      form.contractBigCategoryName = getContractBigCategoryLabel(val)
      if (isHydratingDetail.value || String(val) === String(oldVal)) return
      form.contractCategory = ''
      form.contractCategoryName = ''
      form.materielName = ''
      form.materielUnit = ''
      form.materielNum = ''
    }
  )

  watch(
    () => form.contractCategory,
    (val) => {
      const matched = contractTypeOptions.value.find((o) => String(o.keyValue) === String(val))
      if (matched) {
        form.contractCategoryName = matched.valueName
      } else if (!hasNonEmptyValue(val)) {
        form.contractCategoryName = ''
      }
      if (!isHydratingDetail.value && !showMaterialSelect.value) {
        form.materielName = ''
        form.materielUnit = ''
        form.materielNum = ''
      }
    }
  )

  watch(
    () => form.signatory,
    (val) => {
      const cleaned = stripAllWhitespace(val)
      if (cleaned !== val) {
        form.signatory = cleaned
        return
      }
      if (!cleaned && isFormEdit.value && attachs.value.some((item) => item.corporateSeal)) {
        attachs.value = attachs.value.map((item) =>
          item.corporateSeal ? { ...item, corporateSeal: false } : item
        )
      }
    }
  )
}
