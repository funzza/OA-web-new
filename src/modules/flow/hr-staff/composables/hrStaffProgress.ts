/**
 * 人事员工异动类流程（7 张视图）公共进度计算、紧急程度权威枚举与展示层标题收敛纯函数
 * 对照后端权威契约：WfBaseMsg.java:17（importance: 1 一般 2 重要 3 紧急）
 * 对照旧前端权威契约：Index.vue:32-34（1 正常 / 2 重要 / 3 紧急）
 * 对照标杆：src/modules/flow/admin-seal-licence/composables/formProgress.ts
 */

import type { UploadedFileItem } from '@/api/file'
import type {
  FlowFieldSchema,
  FlowSectionStatus,
  FlowSectionStatusMap,
  FlowState
} from '@/flow/types'
import { validateContractRows } from '../components/entry-contract-sign/entryContractSignPure'
import type { HrStaffContractRow, HrStaffLicenceRow } from '../types'
import type { JobApplyFormData } from './useJobApplyForm'
import type { RecruitApplyFormData } from './useRecruitApplyForm'
import type { StaffEntryFormModel } from './useStaffEntryForm'
import type { StaffContractSignFormModel } from './useStaffContractSignForm'
import type { RegularWorkerFormModel } from './regularWorkerPure'
import type { ResignFormModel } from './resignPure'
import type { SocialSecurityFormModel } from './socialSecurityPure'

/** 紧急程度权威选项（后端 WfBaseMsg.java:17 / 旧前端 Index.vue:32-34：1 正常 / 2 重要 / 3 紧急） */
export const HR_STAFF_IMPORTANCE_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '正常', value: '1' },
  { label: '重要', value: '2' },
  { label: '紧急', value: '3' }
]

/** 通用表单进度计算输出 */
export interface HrStaffProgressState {
  sectionStatus: FlowSectionStatusMap
  saveHint: string
}

type FlowProgressMode = Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>

/** 必填字段非空判定（防御后端 Jackson null -> "" 陷阱：数字 0 / '0' 视为有值，纯空格视为空） */
export function hasNonEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (value instanceof Date) return !Number.isNaN(value.getTime())
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return value.trim() !== ''
  return true
}

/** 紧急程度枚举值归一（兼容后端数值型 1/2/3 与字符串 '1'/'2'/'3'，空串/null 回落默认值） */
export function normalizeImportanceValue(value: unknown, fallback = '1'): string {
  if (value === null || value === undefined || value === '') return fallback
  return String(value)
}

/**
 * 界面展示层清理新建空段导致的前导/尾部下划线与连续双下划线（__）
 * 注意：仅用于只读展示层，严禁改动提交给后端的 wfTitle / defWfTitle 拼接协议（D17）
 */
export function formatDisplayWfTitle(raw: string | null | undefined): string {
  if (!raw) return '—'
  const cleaned = raw
    .replace(/_{2,}/g, '_')
    .replace(/^[\s_]+|[\s_]+$/g, '')
    .replace(/_\s+_/g, '_')
  return cleaned || '—'
}

/** 分态动态底部提示文案（编辑态缺失必填项 / 审批办理态 / 已归档或只读查阅态） */
export function resolveHrStaffSaveHint(state: FlowProgressMode, missingLabels: string[]): string {
  if (!state.isFormEdit) {
    if (state.isOprate) return '当前为审批办理态，可填写处理意见后办理或回退。'
    if (state.isH) return '当前为已归档只读查阅态，仅支持流转查阅与打印。'
    return '当前为只读查阅态，仅支持流转查阅与打印。'
  }
  if (missingLabels.length === 0) return '必填信息已完整，可保存或提交申请。'
  const preview =
    missingLabels.length > 4
      ? `${missingLabels.slice(0, 3).join('、')} 等`
      : missingLabels.join('、')
  return `还差 ${missingLabels.length} 项必填：${preview}`
}

function requiredStatus(isFormEdit: boolean, missingCount: number): FlowSectionStatus {
  return !isFormEdit || missingCount === 0 ? 'done' : 'todo'
}

function missingOf(items: Array<[string, unknown]>): string[] {
  return items.filter(([, val]) => !hasNonEmptyValue(val)).map(([label]) => label)
}

/* ---------------- 1. 求职申请（JobApplyView） ---------------- */

export function computeJobApplyProgress(params: {
  form: Partial<JobApplyFormData>
  attachCount: number
  state: FlowProgressMode
}): HrStaffProgressState {
  const { form, attachCount, state } = params
  const baseMissing = missingOf([['紧急程度', form.importance]])
  const candidateMissing = missingOf([
    ['求职者', form.name],
    ['性别', form.sex],
    ['年龄', form.age],
    ['应聘岗位', form.post],
    ['最高学历', form.maxEducatiom]
  ])
  const projectMissing = missingOf([['是否与项目关联', form.isProject]])
  const hasExp = hasNonEmptyValue(form.company1) || hasNonEmptyValue(form.company2)
  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-candidate': requiredStatus(state.isFormEdit, candidateMissing.length),
      'section-project': requiredStatus(state.isFormEdit, projectMissing.length),
      'section-experience': hasExp ? 'done' : 'optional',
      'section-suggest': hasNonEmptyValue(form.suggest) ? 'done' : 'optional',
      'section-attach': attachCount > 0 ? 'done' : 'optional'
    },
    saveHint: resolveHrStaffSaveHint(state, [
      ...baseMissing,
      ...candidateMissing,
      ...projectMissing
    ])
  }
}

/* ---------------- 2. 招聘申请（RecruitApplyView） ---------------- */

export function computeRecruitApplyProgress(params: {
  form: Partial<RecruitApplyFormData>
  attachCount: number
  state: FlowProgressMode
}): HrStaffProgressState {
  const { form, attachCount, state } = params
  const baseMissing = missingOf([['紧急程度', form.importance]])
  const applicantMissing = missingOf([
    ['岗位名称', form.postName],
    ['需求人数', form.numberNeeded],
    ['期望到岗时间', form.expectDate]
  ])
  const requirementMissing = missingOf([
    ['性别要求', form.requireSex],
    ['年龄要求', form.requireAge],
    ['学历要求', form.requireEducation],
    ['人员类别', form.jobCategory],
    ['工作地点', form.jobAddress],
    ['岗位职责', form.jobDuty],
    ['薪资建议', form.salaryRecommendations]
  ])
  const hasProject = hasNonEmptyValue(form.projectId) || hasNonEmptyValue(form.projectName)
  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-applicant': requiredStatus(state.isFormEdit, applicantMissing.length),
      'section-requirement': requiredStatus(state.isFormEdit, requirementMissing.length),
      'section-project': hasProject ? 'done' : 'optional',
      'section-attach': attachCount > 0 ? 'done' : 'optional'
    },
    saveHint: resolveHrStaffSaveHint(state, [
      ...baseMissing,
      ...applicantMissing,
      ...requirementMissing
    ])
  }
}

/* ---------------- 3. 员工入职（StaffEntryApplyView） ---------------- */

export function computeStaffEntryProgress(params: {
  form: Partial<StaffEntryFormModel>
  contractInfos: HrStaffContractRow[]
  state: FlowProgressMode
}): HrStaffProgressState {
  const { form, contractInfos, state } = params
  const baseMissing = missingOf([['员工状态', form.staffState]])
  const staffMissing = missingOf([
    ['员工姓名', form.staffName],
    ['性别', form.sex],
    ['员工机构', form.orgId],
    ['员工上级', form.superiorId],
    ['职务', form.postId],
    ['岗位', form.stationId],
    ['所在公司', form.company],
    ['所在项目', form.project],
    ['员工职级', form.jobLevel],
    ['入职日期', form.officeDate],
    ['出生日期', form.birthday]
  ])
  const contactMissing = missingOf([
    ['移动电话', form.mobile],
    ['电子邮箱', form.email],
    ['紧急联系人', form.emergency],
    ['紧急联系人电话', form.emergencyPhone],
    ['户籍省份', form.province],
    ['户籍县市', form.county],
    ['身份证号', form.idCard],
    ['现居地', form.address]
  ])
  const contractValid = validateContractRows(contractInfos, { requireNonEmptyRows: true }).valid
  const contractMissing = contractValid ? [] : ['入职合同/协议']
  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-staff': requiredStatus(state.isFormEdit, staffMissing.length),
      'section-contact': requiredStatus(state.isFormEdit, contactMissing.length),
      'section-contract': requiredStatus(state.isFormEdit, contractMissing.length)
    },
    saveHint: resolveHrStaffSaveHint(state, [
      ...baseMissing,
      ...staffMissing,
      ...contactMissing,
      ...contractMissing
    ])
  }
}

/* ---------------- 4. 员工合同签署（StaffContractSignApplyView） ---------------- */

export function computeStaffContractSignProgress(params: {
  form: Partial<StaffContractSignFormModel>
  contractInfos: HrStaffContractRow[]
  state: FlowProgressMode
}): HrStaffProgressState {
  const { form, contractInfos, state } = params
  const baseMissing = missingOf([['签署对象', form.signByStaffId]])
  const contractValid =
    contractInfos.length > 0 &&
    validateContractRows(contractInfos, { requireNonEmptyRows: false }).valid
  const contractMissing = contractValid ? [] : ['签署合同/协议']
  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-contract': requiredStatus(state.isFormEdit, contractMissing.length)
    },
    saveHint: resolveHrStaffSaveHint(state, [...baseMissing, ...contractMissing])
  }
}

/* ---------------- 5. 员工转正（RegularWorkerApplyView） ---------------- */

export function computeRegularWorkerProgress(params: {
  form: Partial<RegularWorkerFormModel>
  attachCount: number
  state: FlowProgressMode
}): HrStaffProgressState {
  const { form, attachCount, state } = params
  const baseMissing = missingOf([['紧急程度', form.importance]])
  const applyMissing = missingOf([
    ['岗位名称', form.postName],
    ['直属上级', form.superior],
    ['中心/部门负责人', form.principal],
    ['入职日期', form.hireDate],
    ['试用期结束日期', form.probationPeriodEndDate],
    ['试用期个人总结', form.probationPeriodSummary]
  ])
  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-apply': requiredStatus(state.isFormEdit, applyMissing.length),
      'section-attach': attachCount > 0 ? 'done' : 'optional'
    },
    saveHint: resolveHrStaffSaveHint(state, [...baseMissing, ...applyMissing])
  }
}

/* ---------------- 6. 离职申请（ResignApplyView） ---------------- */

export function computeResignApplyProgress(params: {
  form: Partial<ResignFormModel>
  showCertificateRow: boolean
  licences: HrStaffLicenceRow[]
  attach: UploadedFileItem | null | undefined
  handoverSummaryVisible: boolean
  state: FlowProgressMode
}): HrStaffProgressState {
  const { form, showCertificateRow, licences, attach, handoverSummaryVisible, state } = params
  const dimissionVal = form.dimissionTypeName === '其它' ? '' : form.dimissionTypeName
  const baseItems: Array<[string, unknown]> = [
    ['入职日期', form.hireDate],
    ['预计离职日期', form.expectedDepartureTime],
    ['离职类型', dimissionVal]
  ]
  if (showCertificateRow) {
    baseItems.push(['是否有证书在公司注册', form.haveCertificate])
    if (String(form.haveCertificate ?? '') === '1') {
      baseItems.push(['公司注册证照', licences.length > 0 ? '1' : ''])
    }
  }
  baseItems.push(['离职原因', form.cause])
  const baseMissing = missingOf(baseItems)
  const attachMissing = attach && hasNonEmptyValue(attach.fileId) ? [] : ['离职申请表附件']

  const sectionStatus: FlowSectionStatusMap = {
    'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
    'section-attach': requiredStatus(state.isFormEdit, attachMissing.length)
  }
  if (licences.length > 0) sectionStatus['section-licences'] = 'done'
  if (handoverSummaryVisible) sectionStatus['section-handover'] = 'done'
  return {
    sectionStatus,
    saveHint: resolveHrStaffSaveHint(state, [...baseMissing, ...attachMissing])
  }
}

/* ---------------- 7. 社保增、减员（SocialSecurityTransferView） ---------------- */

export function computeSocialSecurityProgress(params: {
  form: Partial<SocialSecurityFormModel>
  attachCount: number
  state: FlowProgressMode
}): HrStaffProgressState {
  const { form, attachCount, state } = params
  const baseMissing = missingOf([
    ['紧急程度', form.importance],
    ['办理类型', form.type]
  ])
  const socialMissing = missingOf([
    ['姓名', form.staffName],
    ['部门', form.departmentName],
    ['基数', form.base],
    ['单位部分', form.enterprise],
    ['个人部分', form.personal],
    ['总计', form.amount],
    ['关联公司', form.relatedCompany],
    ['开始时间', form.startDate],
    ['结束时间', form.endDate],
    ['备注说明', form.remark]
  ])
  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-social': requiredStatus(state.isFormEdit, socialMissing.length),
      'section-attach': attachCount > 0 ? 'done' : 'optional'
    },
    saveHint: resolveHrStaffSaveHint(state, [...baseMissing, ...socialMissing])
  }
}

/** 离职申请主区块字段定义（抽离至纯函数以保持 ResignApplyView 单文件 ≤ 400 有效行） */
export function buildResignBaseFields(params: {
  isFormEdit: boolean
  projectId: number | string | null | undefined
  showCertificateRow: boolean
}): FlowFieldSchema[] {
  const fields: FlowFieldSchema[] = [
    { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true },
    { key: 'orgName', label: '所在部门', readonly: true },
    { key: 'stationName', label: '所在岗位', readonly: true }
  ]
  if (params.isFormEdit || String(params.projectId ?? '') !== '') {
    fields.push({
      key: 'projectName',
      label: '关联项目',
      span: 2,
      slotName: 'field-project',
      readonly: !params.isFormEdit
    })
  }
  fields.push(
    { key: 'hireDate', label: '入职日期', required: true, slotName: 'field-hireDate' },
    {
      key: 'expectedDepartureTime',
      label: '预计离职日期',
      required: true,
      slotName: 'field-expectedDepartureTime'
    },
    { key: 'dimissionTypeName', label: '离职类型', required: true, slotName: 'field-dimissionType' }
  )
  if (params.showCertificateRow) {
    fields.push({
      key: 'haveCertificate',
      label: '是否有证书在公司注册',
      required: true,
      slotName: 'field-haveCertificate'
    })
  }
  fields.push({
    key: 'cause',
    label: '离职原因',
    type: 'textarea',
    span: 2,
    rows: 3,
    required: true,
    placeholder: '请输入离职原因..'
  })
  return fields
}
