/**
 * 员工档案纯函数（T-0022：/crm/staff）
 * 表单默认值工厂、提交校验（LI-093 ② 全部阻断）、保存载荷组装。
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/crm/staff/StaffEdit.vue:295-346,417-426,529-558,629-688（表单/兼职/回填/提交）
 * - src/views/crm/staff/Staff.vue:435-458,887-978,1159-1203,1349-1401（详情/经历/保存）
 */

import type {
  EduFormModel,
  ExperienceMode,
  PartTimeRowModel,
  PrecvFormModel,
  ProjectFormModel,
  StaffDetailFormModel,
  StaffFormModel,
  StaffQueryModel
} from '../types'
import { isValidEmail, toTimestamp, validateIdCard } from './crmHrPure'
import type {
  StaffDetailItem,
  StaffEducationItem,
  StaffPartTimeInfo,
  StaffPrecvItem,
  StaffProjectItem,
  StaffSavePayload,
  CrmStaffItem
} from '@/api/crm/hr'

/** 三类经历本地暂存上限（旧 Staff.vue:878-886,1447-1464） */
export const EXPERIENCE_MAX_COUNT: Record<ExperienceMode, number> = {
  precv: 3,
  project: 3,
  edu: 2
}

/** 经历弹窗标题前缀（旧 Staff.vue:672,679,1453,1462） */
export const EXPERIENCE_TITLE: Record<ExperienceMode, { add: string; edit: string; over: string }> =
  {
    precv: { add: '添加工作经历', edit: '编辑工作经历', over: '最多只能添加三条工作经历信息哦！' },
    project: {
      add: '添加项目经历',
      edit: '编辑项目经历',
      over: '最多只能添加三条项目经历信息哦！'
    },
    edu: { add: '添加教育经历', edit: '编辑教育经历', over: '最多只能保存两条教育信息哦！' }
  }

/** 员工列表查询默认值（旧 StaffGrid.vue:79-85；state 默认 1 即只显示有效员工） */
export function createStaffQuery(): StaffQueryModel {
  return {
    pageNo: 1,
    pageSize: 10,
    entId: '',
    orgId: '',
    staffName: '',
    stationName: '',
    deleteMark: 0,
    state: 1
  }
}

/** 员工编辑表单默认值（旧 StaffEdit.vue:295-346） */
export function createStaffForm(): StaffFormModel {
  return {
    staffId: '',
    staffState: 1,
    staffName: '',
    sex: '0',
    staffNo: '',
    orgId: 0,
    orgName: '',
    superiorId: '',
    superior: '',
    postId: '',
    stationId: '',
    company: '',
    project: '',
    birthday: '',
    birthdayMonth: '',
    age: '',
    officeDate: '',
    mobile: '',
    email: '',
    emergency: '',
    emergencyPhone: '',
    province: '',
    county: '',
    address: '',
    idCard: '',
    jobLevel: '',
    imageId: ''
  }
}

/** 兼职行默认值（旧 StaffEdit.vue:417-426，初始即带 1 行空白行） */
export function createPartTimeRow(): PartTimeRowModel {
  return {
    orgId: '',
    orgName: '',
    superiorId: '',
    superior: '',
    postId: '',
    stationId: '',
    company: '',
    project: ''
  }
}

/** 员工详细信息表单默认值（旧 Staff.vue:435-458） */
export function createStaffDetailForm(): StaffDetailFormModel {
  return {
    staffId: '',
    inTime: '',
    nextDate: '',
    workYear: '',
    idCard: '',
    startWorkDate: '',
    professionWorkYear: '',
    professionManageYear: '',
    departureTime: '',
    departureReason: '',
    idTerm: '',
    maritalStatus: '',
    politicalStatus: '',
    partTimeList: []
  }
}

/** 工作经历表单默认值（旧 Staff.vue:460-489） */
export function createPrecvForm(): PrecvFormModel {
  return { companyName: '', post: '', beginDate: '', endDate: '' }
}

/** 项目经历表单默认值（旧 Staff.vue:536-566） */
export function createProjectForm(): ProjectFormModel {
  return { beginDate: '', endDate: '', scale: '', post: '' }
}

/** 教育经历表单默认值（旧 Staff.vue:493-535） */
export function createEduForm(): EduFormModel {
  return { education: '', mode: '', beginDate: '', endDate: '', school: '', major: '' }
}

/** 表单校验结果 */
export interface StaffFormCheckResult {
  isOk: boolean
  error: string
}

/**
 * 兼职信息是否整体为空（旧 StaffEdit.vue:629-643 partTimeInfoIsNull）
 */
export function isPartTimeAllNull(rows: PartTimeRowModel[]): boolean {
  return rows.every((row) =>
    Object.values(row).every((value) => value === '' || value === null || value === undefined)
  )
}

/**
 * 兼职信息是否存在未填完整的行（旧 StaffEdit.vue:645-660 partTimeContentCheck）
 */
export function hasPartTimeEmptyField(rows: PartTimeRowModel[]): boolean {
  return rows.some((row) =>
    Object.values(row).some((value) => value === '' || value === null || value === undefined)
  )
}

/**
 * 员工提交校验（LI-093 ②：旧 Staff.vue:1357-1376 三段校验 toast 后漏 return 仍继续提交）
 * 顺序与旧一致：员工姓名 → 邮箱 → 身份证；任一项不合法即阻断
 */
export function validateStaffSubmit(
  form: StaffFormModel,
  partTimeInfoList: PartTimeRowModel[]
): StaffFormCheckResult {
  if (!String(form.staffName ?? '').trim()) {
    return { isOk: false, error: '请填写员工姓名！' }
  }
  if (form.email && form.email.length && !isValidEmail(form.email)) {
    return { isOk: false, error: '请输入正确的邮箱！' }
  }
  if (!form.idCard) {
    return { isOk: false, error: '请输入身份证号！' }
  }
  if (!validateIdCard(form.idCard)) {
    return { isOk: false, error: '身份证号码错误！请核对后重新提交' }
  }
  if (!isPartTimeAllNull(partTimeInfoList) && hasPartTimeEmptyField(partTimeInfoList)) {
    return {
      isOk: false,
      error: '如员工存在身兼多职情况，需完整填写所有兼职信息，请核对后重新提交'
    }
  }
  return { isOk: true, error: '' }
}

/**
 * 组装员工新增/修改载荷（旧 StaffEdit.onOk + Staff.vue staffSaveHandler）
 * - birthday/officeDate 转 epoch 毫秒（空值不转，修旧 NaN 缺陷）
 * - orgId 为空时回填左侧树选中机构
 * - 兼职整体为空时提交 []，否则原样提交
 */
export function buildStaffSavePayload(params: {
  form: StaffFormModel
  partTimeInfoList: PartTimeRowModel[]
  selectedOrgId?: number | string
}): StaffSavePayload {
  const { form, partTimeInfoList, selectedOrgId } = params
  const orgId =
    form.orgId !== undefined && form.orgId !== null && form.orgId !== '' && Number(form.orgId) > 0
      ? form.orgId
      : (selectedOrgId ?? form.orgId)
  const payload: StaffSavePayload = {
    staffId: form.staffId,
    staffState: form.staffState,
    staffName: form.staffName,
    sex: form.sex,
    staffNo: form.staffNo,
    orgId,
    orgName: form.orgName,
    superiorId: form.superiorId,
    superior: form.superior,
    postId: form.postId,
    stationId: form.stationId,
    company: form.company,
    project: form.project,
    birthday: toTimestamp(form.birthday),
    birthdayMonth: form.birthdayMonth,
    age: form.age,
    officeDate: toTimestamp(form.officeDate),
    mobile: form.mobile,
    email: form.email,
    emergency: form.emergency,
    emergencyPhone: form.emergencyPhone,
    province: form.province,
    county: form.county,
    address: form.address,
    idCard: form.idCard,
    jobLevel: form.jobLevel,
    imageId: form.imageId,
    partTimeInfoList: isPartTimeAllNull(partTimeInfoList)
      ? []
      : (partTimeInfoList as unknown as StaffPartTimeInfo[])
  }
  return payload
}

/**
 * 组装员工详细信息保存载荷（旧 Staff.vue:1179-1203）
 * departureTime/nextDate/inTime 转 epoch 毫秒；身份证不合法由调用方阻断
 */
export function buildStaffDetailPayload(
  form: StaffDetailFormModel,
  staffId: number | string
): StaffDetailItem {
  return {
    ...form,
    staffId,
    departureTime: toTimestamp(form.departureTime),
    nextDate: toTimestamp(form.nextDate),
    inTime: toTimestamp(form.inTime)
  }
}

/** 组装工作经历保存载荷（旧 Staff.vue:1086-1099，日期转毫秒） */
export function buildPrecvPayload(
  staffId: number | string,
  precvs: Array<Record<string, unknown>>
): { staffId: number | string; precvs: StaffPrecvItem[] } {
  return {
    staffId,
    precvs: precvs.map((item) => ({
      ...item,
      beginDate: toTimestamp(item.beginDate),
      endDate: toTimestamp(item.endDate)
    })) as StaffPrecvItem[]
  }
}

/** 组装项目经历保存载荷（旧 Staff.vue:1072-1085，日期转毫秒） */
export function buildProjectPayload(
  staffId: number | string,
  projects: Array<Record<string, unknown>>
): { staffId: number | string; projects: StaffProjectItem[] } {
  return {
    staffId,
    projects: projects.map((item) => ({
      ...item,
      beginDate: toTimestamp(item.beginDate),
      endDate: toTimestamp(item.endDate)
    })) as StaffProjectItem[]
  }
}

/**
 * 组装教育经历保存载荷（旧 Staff.vue:1056-1070，显式传 entId: ''，日期转毫秒）
 */
export function buildEduPayload(
  staffId: number | string,
  educations: Array<Record<string, unknown>>
): { entId: number | string; staffId: number | string; educations: StaffEducationItem[] } {
  return {
    entId: '',
    staffId,
    educations: educations.map((item) => ({
      ...item,
      beginDate: toTimestamp(item.beginDate),
      endDate: toTimestamp(item.endDate)
    })) as StaffEducationItem[]
  }
}

/**
 * 合并员工编辑数据：详情接口（GET /staff/base/info）优先，兼职列表保留列表行数据
 * 后端详情接口不查询兼职表（DefStaffBaseServiceImpl/DefStaffBaseMapper.xml 的 info 分支），
 * info.partTimeInfoList 恒为空；若直接用详情覆盖行数据，保存时后端
 * （DefStaffPartTimeServiceImpl）先软删再全量重插会导致既有兼职丢失。
 */
export function mergeStaffEditRow(row: CrmStaffItem, info?: CrmStaffItem | null): CrmStaffItem {
  if (!info) {
    return row
  }
  return {
    ...row,
    ...info,
    partTimeInfoList:
      Array.isArray(info.partTimeInfoList) && info.partTimeInfoList.length > 0
        ? info.partTimeInfoList
        : row.partTimeInfoList
  }
}

/**
 * 教育经历学历名称反查（旧 Staff.vue:965-970,1044-1051：按 education 匹配字典 keyValue 补 educationName）
 */
export function fillEducationName(
  item: Record<string, unknown>,
  educationList: Array<{ keyValue?: string | number; valueName?: string }>
): Record<string, unknown> {
  const matched = educationList.find(
    (dict) => String(dict.keyValue ?? '') === String(item.education ?? '')
  )
  return matched ? { ...item, educationName: matched.valueName ?? '' } : { ...item }
}
