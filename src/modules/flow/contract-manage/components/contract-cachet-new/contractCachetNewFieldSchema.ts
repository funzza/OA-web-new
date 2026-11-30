/**
 * 合同用章申报审批备案新版表单字段 Schema（区块 01～03）
 * 供 ContractCachetNewFormBody.vue 消费，实现编辑/只读/打印单份定义驱动。
 */
import type { FlowFieldSchema } from '@/flow/types'
import {
  CONTRACT_BIG_CATEGORY_OPTIONS,
  CONTRACT_STATE_OPTIONS,
  CONTRACT_YES_NO_OPTIONS,
  type ContractDictOption
} from '../../types'

export function buildContractCachetBaseFields(
  isProject: string | number,
  defaultWfTitle: string
): FlowFieldSchema[] {
  const fields: FlowFieldSchema[] = [
    {
      key: 'wfTitle',
      label: '流程标题',
      type: 'textarea',
      span: 2,
      readonly: true,
      rows: 1,
      placeholder: defaultWfTitle
    },
    {
      key: 'isProject',
      label: '是否与项目关联',
      type: 'select',
      required: true,
      displayKey: 'isProjectName',
      options: CONTRACT_YES_NO_OPTIONS.map((o) => ({ label: o.label, value: o.value }))
    },
    {
      key: 'projectPrice',
      label: '工程造价(万元)',
      type: 'number',
      unit: '万元',
      placeholder: '请输入工程造价(万元)'
    }
  ]

  if (String(isProject) === '1') {
    fields.push(
      {
        key: 'projectName',
        label: '项目名称',
        required: true,
        slotName: 'field-projectName',
        placeholder: '点击选择项目'
      },
      {
        key: 'projectPlace',
        label: '项目所属地',
        readonly: true
      }
    )
  }

  return fields
}

export function buildContractCachetCostFields(params: {
  contractTypeOptions: ContractDictOption[]
  showMaterialSelect: boolean
  isContractModel: string | number
}): FlowFieldSchema[] {
  const fields: FlowFieldSchema[] = [
    {
      key: 'contractBigCategory',
      label: '成本费用归集',
      type: 'select',
      required: true,
      displayKey: 'contractBigCategoryName',
      options: CONTRACT_BIG_CATEGORY_OPTIONS.map((o) => ({ label: o.label, value: o.value }))
    },
    {
      key: 'contractCategory',
      label: '合同类别',
      type: 'select',
      required: true,
      displayKey: 'contractCategoryName',
      options: params.contractTypeOptions.map((item) => ({
        label: item.valueName,
        value: String(item.keyValue)
      }))
    }
  ]

  if (params.showMaterialSelect) {
    fields.push(
      {
        key: 'materielName',
        label: '材料名称',
        slotName: 'field-materielName',
        placeholder: '请选择或从材料归总清单选用'
      },
      {
        key: 'materielNum',
        label: '材料数量',
        maxlength: 100,
        placeholder: '请输入材料数量'
      }
    )
  }

  fields.push(
    {
      key: 'contractNum',
      label: '申报合同编号',
      required: true,
      maxlength: 100
    },
    {
      key: 'contractName',
      label: '合同名称',
      required: true,
      maxlength: 30,
      placeholder: '请确保所填准确无误'
    },
    {
      key: 'contractPrice',
      label: '合同暂估含税总价(元)',
      type: 'number',
      unit: '元',
      placeholder: '请输入含税总价(元)'
    },
    {
      key: 'isContractModel',
      label: '是否为合同范本',
      type: 'select',
      required: true,
      displayKey: 'isContractModelName',
      options: CONTRACT_YES_NO_OPTIONS.map((o) => ({ label: o.label, value: o.value }))
    }
  )

  if (String(params.isContractModel) === '0') {
    fields.push({
      key: 'reason',
      label: '非合同范本理由',
      span: 2,
      placeholder: '选择为非合同范本时必须填写理由'
    })
  }

  return fields
}

export const CONTRACT_CACHET_NEW_SIGN_FIELDS: FlowFieldSchema[] = [
  {
    key: 'taxTax',
    label: '税率及发票性质',
    required: true,
    maxlength: 100
  },
  {
    key: 'numTentative',
    label: '数量是否以实际发生为准',
    type: 'select',
    required: true,
    displayKey: 'numTentativeName',
    options: CONTRACT_YES_NO_OPTIONS.map((o) => ({ label: o.label, value: o.value }))
  },
  {
    key: 'signatory',
    label: '签约方(全称)',
    maxlength: 100,
    placeholder: '如签章对象为个人，请保持此字段为空'
  },
  {
    key: 'signatoryPrincipal',
    label: '签约方负责人',
    required: true,
    maxlength: 30,
    placeholder: '请确保所填准确无误'
  },
  {
    key: 'signatoryPhone',
    label: '签约方负责人电话',
    required: true,
    maxlength: 30,
    sensitiveType: 'phone',
    placeholder: '请输入11位手机号'
  },
  {
    key: 'contractSingnDate',
    label: '合同签约日期',
    type: 'date',
    required: true,
    placeholder: '请选择合同签约日期'
  },
  {
    key: 'contractOperantDate',
    label: '合同生效日期',
    type: 'date',
    required: true,
    placeholder: '请选择合同生效日期'
  },
  {
    key: 'contractPeriod',
    label: '合同期限',
    required: true
  },
  {
    key: 'contractState',
    label: '合同执行状态',
    type: 'select',
    required: true,
    displayKey: 'contractStateName',
    options: CONTRACT_STATE_OPTIONS.map((o) => ({ label: o.label, value: o.value }))
  },
  {
    key: 'contractor',
    label: '承包人',
    required: true,
    maxlength: 30
  },
  {
    key: 'recDate',
    label: '合同报审日期',
    readonly: true
  },
  {
    key: 'contractAppoint',
    label: '合同价款结算支付开票约定',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 4,
    placeholder: '具体的结算时间节点，所有的付款时间节点，提供发票时间节点。'
  },
  {
    key: 'recReason',
    label: '项目经理部合同用章申报理由(须附后：完整定稿合同)',
    type: 'textarea',
    span: 2,
    rows: 4,
    placeholder: '请输入合同用章申报理由'
  }
]
