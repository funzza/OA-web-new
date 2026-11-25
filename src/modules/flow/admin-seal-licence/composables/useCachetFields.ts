/**
 * 公章使用申请 FlowFieldGrid 字段 Schema 配置
 */

import type { FlowFieldSchema } from '@/flow/types'
import { formatDisplayWfTitle } from './formProgress'

export function buildUseCachetBaseFields(defaultWfTitle: string): FlowFieldSchema[] {
  return [
    {
      key: 'wfTitle',
      label: '流程标题',
      type: 'textarea',
      span: 2,
      readonly: true,
      rows: 1,
      placeholder: formatDisplayWfTitle(defaultWfTitle)
    },
    { key: 'isHide', label: '隐私程度', slotName: 'field-isHide' }
  ]
}

export function buildUseCachetApplyFields(showProjectArea: boolean): FlowFieldSchema[] {
  const fields: FlowFieldSchema[] = [
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '申请部门', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true }
  ]
  if (showProjectArea) {
    fields.push(
      {
        key: 'projectName',
        label: '关联项目名称',
        span: 2,
        slotName: 'field-projectName',
        placeholder: '点击选择项目'
      },
      { key: 'projectCode', label: '关联项目编号', span: 2, readonly: true }
    )
  }
  return fields
}

export function buildUseCachetSealFields(): FlowFieldSchema[] {
  return [
    {
      key: 'sealDescs',
      label: '公章名称',
      span: 2,
      required: true,
      hint: '支持多选，选中后实时汇总于下方',
      slotName: 'field-sealDescs'
    },
    {
      key: 'useDesc',
      label: '用途说明',
      type: 'textarea',
      span: 2,
      required: true,
      rows: 3,
      maxlength: 500,
      placeholder: '请输入用途说明..'
    },
    { key: 'practiceSeal', label: '执业印鉴名称', maxlength: 30 }
  ]
}
