/**
 * 员工入职表单模型定义、初始值工厂与详情回填规范化纯函数
 */

import { deriveBirthInfoFromIdCard } from '../components/entry-contract-sign/entryContractSignPure'
import { normalizeImportanceValue } from './hrStaffProgress'
import { formatDateText } from '../types'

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
