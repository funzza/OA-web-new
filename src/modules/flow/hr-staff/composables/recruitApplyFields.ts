/**
 * 招聘申请表单模型、默认值与 FlowFieldGrid 字段 Schema 配置
 */

import type { FlowFieldSchema } from '@/flow/types'
import type { HrStaffFormMeta } from './useHrStaffFlowBase'
import { HR_STAFF_IMPORTANCE_OPTIONS } from './hrStaffProgress'
import {
  RECRUIT_JOB_CATEGORY_OPTIONS,
  RECRUIT_REQUIRE_AGE_OPTIONS,
  RECRUIT_REQUIRE_EDUCATION_OPTIONS,
  RECRUIT_REQUIRE_SEX_OPTIONS,
  isBlankLike
} from './jobRecruitPure'

/** 招聘申请表单数据 */
export type RecruitApplyFormData = HrStaffFormMeta & {
  /** 岗位名称 */
  postName: string
  /** 需求人数 */
  numberNeeded: string
  /** 期望到岗时间（YYYY-MM-DD，提交时转毫秒时间戳） */
  expectDate: string
  /** 性别要求：0 不限 / 1 男 / 2 女 */
  requireSex: number | string
  requireSexName: string
  /** 年龄要求：0 无要求 / 1 有要求 */
  requireAge: number | string
  requireAgeName: string
  /** 年龄下限 */
  requireAgeMin: string
  /** 年龄上限 */
  requireAgeMax: string
  /** 学历要求：0 不限 / 1 大专及以上 / 2 本科及以上 / 3 硕士及以上 */
  requireEducation: number | string
  requireEducationName: string
  /** 经验要求 */
  requireExperience: string
  /** 其他要求 */
  requireOther: string
  /** 工作类别：0 合同工 / 1 实习生 */
  jobCategory: number | string
  jobCategoryName: string
  /** 工作地址 */
  jobAddress: string
  /** 岗位职责 */
  jobDuty: string
  /** 建议薪资 */
  salaryRecommendations: string
  projectId: string
  projectName: string
}

export function createDefaultRecruitForm(): RecruitApplyFormData {
  return {
    wfTitle: '',
    importance: '1',
    isHide: '0',
    wfId: '',
    wfInstId: '',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    postName: '',
    numberNeeded: '',
    expectDate: '',
    requireSex: 0,
    requireSexName: '',
    requireAge: 0,
    requireAgeName: '',
    requireAgeMin: '',
    requireAgeMax: '',
    requireEducation: 0,
    requireEducationName: '',
    requireExperience: '',
    requireOther: '',
    jobCategory: 0,
    jobCategoryName: '',
    jobAddress: '',
    jobDuty: '',
    salaryRecommendations: '',
    projectId: '',
    projectName: ''
  }
}

export function buildRecruitBaseFields(defaultWfTitle: string): FlowFieldSchema[] {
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

export const RECRUIT_APPLICANT_FIELDS: FlowFieldSchema[] = [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'postName', label: '岗位名称', required: true, placeholder: '请输入岗位名称' },
  { key: 'numberNeeded', label: '需求人数', required: true, placeholder: '请输入需求人数' },
  { key: 'expectDate', label: '期望到岗时间', type: 'date', required: true }
]

export function buildRecruitRequirementFields(
  isFormEdit: boolean,
  requireAge: number | string
): FlowFieldSchema[] {
  const fields: FlowFieldSchema[] = [
    {
      key: 'requireSex',
      label: '性别要求',
      type: 'select',
      required: true,
      options: RECRUIT_REQUIRE_SEX_OPTIONS,
      displayKey: 'requireSexName'
    },
    {
      key: 'requireAge',
      label: '年龄要求',
      type: 'select',
      required: true,
      options: RECRUIT_REQUIRE_AGE_OPTIONS,
      displayKey: 'requireAgeName'
    }
  ]
  // 年龄要求为“有要求”时才展示年龄上下限，且仅可编辑态渲染
  if (isFormEdit && Number(requireAge) === 1) {
    fields.push({
      key: 'requireAgeMin',
      label: '年龄要求区间',
      span: 2,
      slotName: 'field-requireAgeRange',
      placeholder: 'xx岁'
    })
  }
  fields.push(
    {
      key: 'requireEducation',
      label: '学历要求',
      type: 'select',
      required: true,
      options: RECRUIT_REQUIRE_EDUCATION_OPTIONS,
      displayKey: 'requireEducationName'
    },
    { key: 'requireExperience', label: '经验要求', placeholder: '请输入经验要求' },
    {
      key: 'requireOther',
      label: '其他要求',
      type: 'textarea',
      span: 2,
      rows: 2,
      placeholder: '请输入其他要求'
    },
    {
      key: 'jobCategory',
      label: '人员类别',
      type: 'select',
      required: true,
      options: RECRUIT_JOB_CATEGORY_OPTIONS,
      displayKey: 'jobCategoryName'
    },
    { key: 'jobAddress', label: '工作地点', required: true, placeholder: '请输入工作地点' },
    {
      key: 'jobDuty',
      label: '岗位职责',
      type: 'textarea',
      span: 2,
      rows: 3,
      required: true,
      placeholder: '请输入岗位职责'
    },
    {
      key: 'salaryRecommendations',
      label: '薪资建议',
      required: true,
      placeholder: '包括试用期工资（80%）及转正工资',
      sensitiveType: 'salary'
    }
  )
  return fields
}

export function buildRecruitProjectFields(
  isFormEdit: boolean,
  projectId: string
): FlowFieldSchema[] {
  if (!isFormEdit && isBlankLike(projectId)) return []
  return [
    { key: 'projectName', label: '关联项目', span: 2, placeholder: '如与项目相关请选择相应项目' }
  ]
}
