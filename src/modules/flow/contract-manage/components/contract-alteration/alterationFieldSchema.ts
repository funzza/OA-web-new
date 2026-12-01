/**
 * 合同变更流程字段 Schema、分节定义、进度统计与关联路由分流纯函数（任务卡 T-0099）
 */
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import { CONTRACT_CHANGE_CATEGORY_OPTIONS } from '../../types'
import {
  hasNonEmptyValue,
  isContractManageWfId,
  parseSafeNumber
} from '../../utils/contractManagePure'
import type { AlterationOfContractFormData } from './alterationFormHelpers'

/** 填表说明固定文案（对照旧 AlterationOfContract.vue:252-256） */
export const CONTRACT_ALTERATION_INSTRUCTIONS: readonly string[] = [
  '解除：合同已签约，双方均未履行任何合同项下的义务。',
  '中止：合同已签约，双方已履行合同项内部分业务，提前结束合同关系。',
  '变更：对原合同内容进行修改或调整。'
]

/** 员工劳动合同电子签章流程 ID（对照旧 SignFlowDetailModal.vue:168） */
export const STAFF_CONTRACT_SIGN_APPLY_WF_ID = '1276823719124992'

/** 流程表单右侧分节导航清单 */
export const CONTRACT_ALTERATION_SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程与合同信息', subtitle: '项目、合同与变更类别' },
  {
    id: 'section-detail',
    number: '02',
    title: '金额与签约方信息',
    subtitle: '变更金额、签约方及说明'
  },
  {
    id: 'section-original-files',
    number: '03',
    title: '原合同附件',
    subtitle: '原合同与已签章合同附件'
  },
  {
    id: 'section-attach',
    number: '04',
    title: '变更附件与用印',
    subtitle: '上传附件及电子签章配置'
  }
]

/**
 * 按签署详情返回的 wfId 解析关联 OA 流程路径（对照旧 SignFlowDetailModal.vue:158-201）
 * - 8 类自营/合作合同用章流程 -> /flow/contractcachetapplynew
 * - 员工劳动合同签章流程 -> /flow/StaffContractSignApply
 * - 其余（合同变更流程自身等） -> /flow/AlterationOfContract
 */
export function resolveRelatedSignFlowPath(wfId: number | string | null | undefined): string {
  if (isContractManageWfId(wfId)) {
    return '/flow/contractcachetapplynew'
  }
  if (hasNonEmptyValue(wfId) && String(wfId).trim() === STAFF_CONTRACT_SIGN_APPLY_WF_ID) {
    return '/flow/StaffContractSignApply'
  }
  return '/flow/AlterationOfContract'
}

/** 统计区块 01 待填必填项数 */
export function countAlterationBasePending(form: AlterationOfContractFormData): number {
  let missing = 0
  if (!hasNonEmptyValue(form.projectId)) missing += 1
  if (!hasNonEmptyValue(form.changeCategory)) missing += 1
  if (!hasNonEmptyValue(form.contractId)) missing += 1
  return missing
}

/** 统计区块 02 待填必填项数 */
export function countAlterationDetailPending(form: AlterationOfContractFormData): number {
  let missing = 0
  if (form.changeCategory === '1' && parseSafeNumber(form.revisedContractAmount) === null) {
    missing += 1
  }
  if (form.changeCategory === '3') {
    if (parseSafeNumber(form.paidAmount) === null) missing += 1
    if (parseSafeNumber(form.receivedInvoiceAmount) === null) missing += 1
    if (parseSafeNumber(form.settlementAmount) === null) missing += 1
  }
  if (!hasNonEmptyValue(form.remark)) missing += 1
  return missing
}

/** 统计区块 02 必填项总数（按变更类别动态计算） */
export function countAlterationDetailTotal(changeCategory: string): number {
  if (changeCategory === '1') return 2
  if (changeCategory === '3') return 4
  return 1
}

/** 构造区块 01 基础字段 Schema（流程标题已收束至页头 FlowMetaStrip） */
export function buildAlterationBaseFields(): FlowFieldSchema[] {
  return [
    {
      key: 'projectName',
      label: '项目名称',
      required: true,
      slotName: 'field-projectName',
      placeholder: '点击选择项目'
    },
    {
      key: 'changeCategory',
      label: '变更类别',
      type: 'select',
      required: true,
      placeholder: '请选择变更类别',
      options: CONTRACT_CHANGE_CATEGORY_OPTIONS.map((item) => ({
        label: item.label,
        value: item.value
      }))
    },
    {
      key: 'contractName',
      label: '变更合同',
      span: 2,
      required: true,
      slotName: 'field-contractName',
      placeholder: '请选择变更合同'
    }
  ]
}

/** 构造区块 02 金额与签约方字段 Schema */
export function buildAlterationDetailFields(changeCategory: string): FlowFieldSchema[] {
  const fields: FlowFieldSchema[] = []
  if (changeCategory === '1') {
    fields.push(
      { key: 'originalContractAmount', label: '原合同金额', readonly: true, unit: '元' },
      {
        key: 'revisedContractAmount',
        label: '变更后金额',
        type: 'number',
        required: true,
        unit: '元',
        placeholder: '请输入变更后金额'
      }
    )
  } else if (changeCategory === '3') {
    fields.push(
      {
        key: 'paidAmount',
        label: '已付金额',
        type: 'number',
        required: true,
        unit: '元',
        placeholder: '请输入已付金额'
      },
      {
        key: 'receivedInvoiceAmount',
        label: '已收发票',
        type: 'number',
        required: true,
        unit: '元',
        placeholder: '请输入已收发票金额'
      },
      {
        key: 'settlementAmount',
        label: '结算金额',
        type: 'number',
        required: true,
        unit: '元',
        placeholder: '请输入结算金额'
      }
    )
  }

  fields.push(
    {
      key: 'signatory',
      label: '签约方(全称)',
      maxlength: 100,
      slotName: 'field-signatory',
      placeholder: '如签章对象为个人，请保持此字段为空'
    },
    {
      key: 'signatoryPrincipal',
      label: '签约方负责人',
      maxlength: 30,
      placeholder: '请确保所填准确无误'
    },
    {
      key: 'signatoryPhone',
      label: '签约方负责人电话',
      maxlength: 30,
      sensitiveType: 'phone',
      placeholder: '请确保所填准确无误'
    },
    {
      key: 'remark',
      label: '说明',
      type: 'textarea',
      span: 2,
      rows: 5,
      required: true,
      placeholder: '请填写合同变更说明'
    }
  )

  return fields
}
