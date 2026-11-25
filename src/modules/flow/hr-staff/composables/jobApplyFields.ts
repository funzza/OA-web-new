/**
 * 求职申请表单模型、默认值、分节导航与 FlowFieldGrid 字段 Schema 配置
 */

import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import type { HrStaffFormMeta } from './useHrStaffFlowBase'
import { HR_STAFF_IMPORTANCE_OPTIONS } from './hrStaffProgress'
import {
  JOB_APPLY_IS_PROJECT_OPTIONS,
  JOB_APPLY_MAX_EDUCATION_OPTIONS,
  JOB_APPLY_SEX_OPTIONS
} from './jobRecruitPure'

/** 求职申请表单数据（字段名与后端提交载荷保持一致） */
export type JobApplyFormData = HrStaffFormMeta & {
  /** 求职者姓名 */
  name: string
  /** 性别：1 男 / 0 女（默认 '1'，提交载荷取值保持不变） */
  sex: string
  /** 性别名称（只读展示） */
  sexName: string
  /** 年龄 */
  age: string
  /** 应聘岗位 */
  post: string
  /** 最高学历：1 初中 / 2 高中中专 / 3 专科 / 4 本科 / 5 研究生 */
  maxEducatiom: string
  /** 最高学历名称（只读展示） */
  maxEducatiomName: string
  /** 期望薪资 */
  salary: string
  /** 户籍所在地 */
  address: string
  /** 经历一 */
  company1: string
  startDate1: string
  endDate1: string
  description1: string
  remark1: string
  /** 经历二 */
  company2: string
  startDate2: string
  endDate2: string
  description2: string
  remark2: string
  /** 申请人意见 */
  suggest: string
  /** 是否与项目相关：1 是 / 0 否 */
  isProject: string
  /** 是否与项目相关名称（只读展示） */
  isProjectName: string
  projectId: string
  projectName: string
}

export function createDefaultJobApplyForm(): JobApplyFormData {
  return {
    wfTitle: '',
    importance: '1',
    wfId: '',
    wfInstId: '',
    nextStaffId: '',
    name: '',
    // 默认值为 '1'（男）；选项 女:'0' / 男:'1' 原样承接
    sex: '1',
    sexName: '',
    age: '',
    post: '',
    maxEducatiom: '3',
    maxEducatiomName: '',
    salary: '',
    address: '',
    company1: '',
    startDate1: '',
    endDate1: '',
    description1: '',
    remark1: '',
    company2: '',
    startDate2: '',
    endDate2: '',
    description2: '',
    remark2: '',
    suggest: '',
    applyMan: '',
    applyManName: '',
    orgName: '',
    applyDate: '',
    isProject: '1',
    isProjectName: '',
    projectId: '',
    projectName: ''
  }
}

export const JOB_APPLY_SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与紧急程度' },
  {
    id: 'section-candidate',
    number: '02',
    title: '求职者基本信息',
    subtitle: '求职者信息与应聘岗位'
  },
  {
    id: 'section-project',
    number: '03',
    title: '项目关联',
    subtitle: '是否与项目相关及关联项目'
  },
  { id: 'section-experience', number: '04', title: '工作经历', subtitle: '两段工作经历信息' },
  { id: 'section-suggest', number: '05', title: '申请人意见' },
  { id: 'section-attach', number: '06', title: '附件区域', subtitle: '相关附件上传与查看' }
]

export function buildJobApplyBaseFields(defaultWfTitle: string): FlowFieldSchema[] {
  return [
    {
      key: 'wfTitle',
      label: '流程标题',
      span: 2,
      readonly: true,
      placeholder: defaultWfTitle
    },
    {
      key: 'importance',
      label: '紧急程度',
      type: 'select',
      span: 2,
      options: HR_STAFF_IMPORTANCE_OPTIONS
    }
  ]
}

export const JOB_APPLY_CANDIDATE_FIELDS: FlowFieldSchema[] = [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'name', label: '求职者', required: true, placeholder: '请输入求职者姓名' },
  {
    key: 'sex',
    label: '性别',
    type: 'select',
    required: true,
    options: JOB_APPLY_SEX_OPTIONS,
    displayKey: 'sexName'
  },
  { key: 'age', label: '年龄', type: 'number', required: true, placeholder: '请输入年龄' },
  { key: 'post', label: '应聘岗位', required: true, placeholder: '请输入应聘岗位' },
  {
    key: 'maxEducatiom',
    label: '最高学历',
    type: 'select',
    required: true,
    options: JOB_APPLY_MAX_EDUCATION_OPTIONS,
    displayKey: 'maxEducatiomName'
  },
  {
    key: 'salary',
    label: '期望薪资',
    type: 'number',
    placeholder: '请输入期望薪资',
    sensitiveType: 'salary'
  },
  { key: 'address', label: '户籍所在地', placeholder: '请输入户籍所在地' }
]

export function buildJobApplyProjectFields(isProject: string): FlowFieldSchema[] {
  const fields: FlowFieldSchema[] = [
    {
      key: 'isProject',
      label: '是否与项目关联',
      type: 'select',
      options: JOB_APPLY_IS_PROJECT_OPTIONS,
      displayKey: 'isProjectName'
    }
  ]
  if (String(isProject) === '1') {
    fields.push({
      key: 'projectName',
      label: '关联项目名称',
      span: 2,
      placeholder: '点击选择项目'
    })
  }
  return fields
}

export const JOB_APPLY_SUGGEST_FIELDS: FlowFieldSchema[] = [
  {
    key: 'suggest',
    // 字段标签保持“处理意见”，区块标题为“申请人意见”
    label: '处理意见',
    type: 'textarea',
    span: 2,
    rows: 3,
    placeholder: '请输入处理意见..'
  }
]
