/**
 * 员工入职表单模型定义、初始值工厂与详情回填规范化纯函数
 */

import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import { deriveBirthInfoFromIdCard } from '../components/entry-contract-sign/entryContractSignPure'
import { normalizeImportanceValue } from './hrStaffProgress'
import {
  HR_STAFF_JOB_LEVEL_OPTIONS,
  HR_STAFF_STAFF_ENTRY_SEX_OPTIONS,
  formatDateText
} from '../types'

export const STAFF_ENTRY_SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '入职状态', subtitle: '选择员工入职状态' },
  {
    id: 'section-staff',
    number: '02',
    title: '员工基本信息',
    subtitle: '员工档案、机构上级与职务岗位'
  },
  {
    id: 'section-contact',
    number: '03',
    title: '联系与户籍信息',
    subtitle: '联系方式、户籍与证件信息'
  },
  {
    id: 'section-contract',
    number: '04',
    title: '入职签署合同/协议',
    subtitle: '合同有效期、类别与附件用印'
  }
]

export const STAFF_ENTRY_BASE_FIELDS: FlowFieldSchema[] = [
  { key: 'staffState', label: '员工状态', required: true, slotName: 'field-staffState' }
]

export const STAFF_ENTRY_STAFF_FIELDS: FlowFieldSchema[] = [
  { key: 'staffName', label: '员工姓名', required: true },
  {
    key: 'sex',
    label: '性别',
    required: true,
    type: 'select',
    // 旧 StaffEntryApply.vue:669-678 口径：男 0 / 女 1 / 保密 2（数值，提交载荷取值不可改动）
    options: [...HR_STAFF_STAFF_ENTRY_SEX_OPTIONS]
  },
  { key: 'orgName', label: '员工机构', required: true, slotName: 'field-orgName' },
  { key: 'superior', label: '员工上级', required: true, slotName: 'field-superior' },
  { key: 'postId', label: '职务', required: true, slotName: 'field-postId' },
  { key: 'stationId', label: '岗位', required: true, slotName: 'field-stationId' },
  { key: 'company', label: '所在公司', required: true },
  { key: 'project', label: '所在项目', required: true },
  {
    key: 'jobLevel',
    label: '员工职级',
    required: true,
    type: 'select',
    // 旧 StaffEntryApply.vue:680-686 levelOptions：基层员工 0 / 管理层员工 1
    options: [...HR_STAFF_JOB_LEVEL_OPTIONS]
  },
  { key: 'officeDate', label: '入职日期', required: true, type: 'date' },
  {
    key: 'birthday',
    label: '出生日期',
    required: true,
    type: 'date',
    placeholder: '可通过填写身份证号自动计算填充'
  },
  { key: 'age', label: '年龄', placeholder: '可通过填写身份证号自动计算填充' }
]

export const STAFF_ENTRY_CONTACT_FIELDS: FlowFieldSchema[] = [
  { key: 'mobile', label: '移动电话', required: true, sensitiveType: 'phone' },
  { key: 'email', label: '电子邮箱', required: true },
  { key: 'emergency', label: '紧急联系人', required: true },
  { key: 'emergencyPhone', label: '紧急联系人电话', required: true, sensitiveType: 'phone' },
  { key: 'province', label: '户籍省份', required: true },
  { key: 'county', label: '户籍县市', required: true },
  { key: 'idCard', label: '身份证号', required: true, sensitiveType: 'idCard' },
  { key: 'address', label: '现居地', required: true }
]

/** 员工入职表单模型（键名与后端提交载荷零改动） */
export type StaffEntryFormModel = {
  staffId: number | string
  importance: number | string
  nextStaffId: number | string | null
  wfTitle: string
  wfId: number | string | null
  wfInstId: number | string | null
  applyManName: string
  applyMan: number | string | null
  createOrgName: string
  applyDate: string
  /** 员工状态（/staff/state/page 下拉） */
  staffState: number | string
  staffName: string
  sex: number | string
  /** 员工机构 */
  orgId: number | string
  orgName: string
  /** 员工上级 */
  superior: string
  superiorId: number | string
  /** 职务（/staff/post/page） */
  postId: number | string
  /** 岗位（/staff/station/page） */
  stationId: number | string
  company: string
  project: string
  jobLevel: number | string
  officeDate: string
  birthday: string
  birthdayMonth: number | string
  age: number | string
  mobile: string
  email: string
  emergency: string
  emergencyPhone: string
  province: string
  county: string
  idCard: string
  address: string
  isHide?: number | string
}

/** 员工入职新建态全字段初始值 */
export function createDefaultStaffEntryForm(): StaffEntryFormModel {
  return {
    staffId: '',
    importance: '1',
    nextStaffId: '',
    wfTitle: '',
    wfId: '',
    wfInstId: '',
    applyManName: '',
    applyMan: '',
    createOrgName: '',
    applyDate: '',
    staffState: '',
    staffName: '',
    sex: '',
    orgId: '',
    orgName: '',
    superior: '',
    superiorId: '',
    postId: '',
    stationId: '',
    company: '',
    project: '',
    jobLevel: '',
    officeDate: '',
    birthday: '',
    birthdayMonth: '',
    age: '',
    mobile: '',
    email: '',
    emergency: '',
    emergencyPhone: '',
    province: '',
    county: '',
    idCard: '',
    address: ''
  }
}

/** 详情合入后的数值枚举归一、日期格式化与 18 位身份证缺省反推 */
export function normalizeStaffEntryDetail(form: StaffEntryFormModel): void {
  form.importance = normalizeImportanceValue(form.importance)
  if (form.sex !== '' && form.sex !== null && form.sex !== undefined) {
    form.sex = Number(form.sex)
  }
  if (form.jobLevel !== '' && form.jobLevel !== null && form.jobLevel !== undefined) {
    form.jobLevel = Number(form.jobLevel)
  }
  // 统一将后端时间戳规范化为 YYYY-MM-DD 展示串
  form.applyDate = formatDateText(form.applyDate as string)
  form.officeDate = formatDateText(form.officeDate as string)
  form.birthday = formatDateText(form.birthday as string)
  if (String(form.idCard ?? '').length === 18) {
    const derived = deriveBirthInfoFromIdCard(String(form.idCard))
    if (!form.birthday) form.birthday = derived.birthday
    if (
      form.birthdayMonth === '' ||
      form.birthdayMonth === null ||
      form.birthdayMonth === undefined
    ) {
      form.birthdayMonth = derived.birthdayMonth
    }
    if (form.age === '' || form.age === null || form.age === undefined) {
      form.age = derived.age
    }
  }
}
