/**
 * 人事档案域视图/表单模型（T-0022）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 各页面 data/formData；
 * 默认值工厂统一放在 composables/（crmHrPure.ts、staffPure.ts），本文件只声明契约。
 */

import type { StaffPartTimeInfo } from '@/api/crm/hr'

/* ------------------------------------------------------------------ */
/* 员工管理 /crm/staff                                                 */
/* ------------------------------------------------------------------ */

/** 员工列表查询模型（旧 StaffGrid.vue:79-85 paramData + 运行时 orgId/entId/state） */
export interface StaffQueryModel {
  pageNo: number
  pageSize: number
  entId: number | string
  orgId: number | string
  staffName: string
  stationName: string
  deleteMark: number
  state: number | string
}

/** 兼职信息行模型（旧 StaffEdit.vue:417-426） */
export interface PartTimeRowModel {
  orgId: number | string
  orgName: string
  superiorId: number | string
  superior: string
  postId: number | string
  stationId: number | string
  company: string
  project: string
}

/** 员工编辑弹窗表单模型（旧 StaffEdit.vue:295-346 formData） */
export interface StaffFormModel {
  staffId: number | string
  staffState: number | string
  staffName: string
  sex: number | string
  staffNo: string
  orgId: number | string
  orgName: string
  superiorId: number | string
  superior: string
  postId: number | string
  stationId: number | string
  company: string
  project: string
  birthday: string
  birthdayMonth: string
  age: number | string
  officeDate: string
  mobile: string
  email: string
  emergency: string
  emergencyPhone: string
  province: string
  county: string
  address: string
  idCard: string
  jobLevel: number | string
  imageId: number | string
}

/** 员工详细信息表单模型（旧 Staff.vue:435-458 formData） */
export interface StaffDetailFormModel {
  staffId: number | string
  inTime: string
  nextDate: string
  workYear: string
  idCard: string
  startWorkDate: string
  professionWorkYear: string
  professionManageYear: string
  departureTime: string
  departureReason: string
  idTerm: string
  maritalStatus: number | string
  politicalStatus: number | string
  /** 兼职信息（GET /staff/base/infoDetail 的 StaffDetailExtend.partTimeList，后端 StaffPartTimeDto 行） */
  partTimeList: StaffPartTimeInfo[]
}

/** 工作经历表单模型（旧 Staff.vue:460-489 fromPrecv） */
export interface PrecvFormModel {
  companyName: string
  post: string
  beginDate: string
  endDate: string
}

/** 项目经历表单模型（旧 Staff.vue:536-566 formProjectData） */
export interface ProjectFormModel {
  beginDate: string
  endDate: string
  scale: string
  post: string
}

/** 教育经历表单模型（旧 Staff.vue:493-535 formEducation） */
export interface EduFormModel {
  education: number | string
  mode: string
  beginDate: string
  endDate: string
  school: string
  major: string
}

/** 经历弹窗模式 */
export type ExperienceMode = 'precv' | 'project' | 'edu'

/** 机构/上级选择目标（LI-093 ③：主表与兼职行显式区分，杜绝状态串台） */
export type PickTarget = { kind: 'main' } | { kind: 'partTime'; index: number }

/* ------------------------------------------------------------------ */
/* 员工状态 /crm/staffstate                                            */
/* ------------------------------------------------------------------ */

/** 员工状态查询模型（旧 StaffState.vue:172-177 filter + 分页） */
export interface StaffStateQueryModel {
  pageNo: number
  pageSize: number
  entId: number | string
  state: number | string
  deleteMark: number | string
  stateName: string
}

/** 员工状态表单模型（旧 StaffState.vue:80-110 formData，布尔开关提交时转 1/0） */
export interface StaffStateFormModel {
  stateId: number | string
  stateName: string
  sort: number
  remark: string
  state: boolean
  isDisable: boolean
}

/* ------------------------------------------------------------------ */
/* 职务管理 /crm/duty                                                  */
/* ------------------------------------------------------------------ */

/** 职务类型查询模型（旧 Duty.vue:500-504） */
export interface PostCateQueryModel {
  pageNo: number
  pageSize: number
  entId: number | string
  deleteMark: number
}

/** 职务类型表单模型（旧 Duty.vue:127-155 typeData） */
export interface PostCateFormModel {
  postCateId: number | string
  shortName: string
  fullName: string
  sort: number
}

/** 职务查询模型（旧 Duty.vue:582-586） */
export interface PostQueryModel {
  pageNo: number
  pageSize: number
  deleteMark: number
  postCateId: number | string
}

/** 职务表单模型（旧 Duty.vue:156-187 postData） */
export interface PostFormModel {
  postId: number | string
  shortName: string
  fullName: string
  sort: number
}

/* ------------------------------------------------------------------ */
/* 岗位管理 /crm/post                                                  */
/* ------------------------------------------------------------------ */

/** 岗位查询模型（旧 Post.vue:265-268） */
export interface StationQueryModel {
  pageNo: number
  pageSize: number
  deleteMark: number
}

/** 岗位表单模型（旧 Post.vue:96-140 postData） */
export interface StationFormModel {
  stationId: number | string
  postId: number | string
  shortName: string
  fullName: string
  sort: number
  type: number | string
  stationDuty: string
  qualifications: string
  remark: string
}

/* ------------------------------------------------------------------ */
/* 培训管理 /crm/training                                              */
/* ------------------------------------------------------------------ */

/** 培训安排查询模型（旧 Training.vue:243-247） */
export interface TrainPlanQueryModel {
  pageNo: number
  pageSize: number
}

/** 培训安排表单模型（旧 Training.vue:126-154 formData） */
export interface TrainPlanFormModel {
  seqId: number | string
  trainName: string
  orgMan: number | string
  beginDate: string
  endDate: string
}

/** 培训记录查询模型（旧 Training.vue:261-265 + LI-094 联动过滤） */
export interface TrainRecordQueryModel {
  pageNo: number
  pageSize: number
  /** LI-094：左栏选中培训安排的 trainName，空串表示全量 */
  trainNameFilter: string
}

/** 培训记录表单模型（旧 Training.vue:155-194 recordData） */
export interface TrainRecordFormModel {
  seqId: number | string
  trainName: string
  beginDate: string
  endDate: string
  checkResult: string
  appraisalResult: string
}

/* ------------------------------------------------------------------ */
/* 合同管理 /crm/contract、/crm/staffContract                           */
/* ------------------------------------------------------------------ */

/** 合同模板查询模型（旧 Contract.vue:264-268，tplName 恒空串） */
export interface ContractTplQueryModel {
  pageNo: number
  pageSize: number
  tplName: string
}

/** 合同模板表单模型（旧 Contract.vue:154-174 templetData + 单文件附件态） */
export interface ContractTplFormModel {
  tplId: number | string
  tplName: string
  tplType: number | string
  tplFileId: number | string
  fileName: string
  filePath: string
}

/** 合同种类查询模型（右栏无分页，仅按 tplId 拉取） */
export interface ContractCateQueryModel {
  tplId: number | string
}

/** 合同种类表单模型（旧 Contract.vue:129-153 cateData） */
export interface ContractCateFormModel {
  contractCateId: number | string
  cateName: string
  isJoin: number | string
  remindDay: number
}

/** 员工合同查询模型（旧 StaffContract.vue:157-165 paramData） */
export interface StaffContractQueryModel {
  pageNo: number
  pageSize: number
  staffName: string
  contractType: number | string
  remark: string
  startTime: string
  endTime: string
}

/** 员工合同表单模型（旧 StaffContract.vue:168-229 formData） */
export interface StaffContractFormModel {
  staffContractId: number | string
  staffId: number | string
  staffName: string
  orgId: number | string
  orgName: string
  contractType: number | string
  startDate: string
  endDate: string
  remark: string
}

/* ------------------------------------------------------------------ */
/* 花名册 /crm/rosterManage                                            */
/* ------------------------------------------------------------------ */

/** 花名册查询模型（旧 RosterManage.vue:173-176） */
export interface RosterQueryModel {
  pageNo: number
  pageSize: number
}

/* ------------------------------------------------------------------ */
/* 选项常量（旧页面硬编码选项，原样保留）                               */
/* ------------------------------------------------------------------ */

/** 性别（旧 StaffEdit.vue:394-403） */
export const SEX_OPTIONS = [
  { value: 0, label: '男' },
  { value: 1, label: '女' },
  { value: 2, label: '保密' }
]

/** 员工职级（旧 StaffEdit.vue:405-411） */
export const JOB_LEVEL_OPTIONS = [
  { value: 0, label: '基层员工' },
  { value: 1, label: '管理层员工' }
]

/** 婚姻状况（旧 Staff.vue:612-624） */
export const MARITAL_STATUS_OPTIONS = [
  { value: 0, label: '未婚' },
  { value: 1, label: '已婚' },
  { value: 2, label: '离异' },
  { value: 3, label: '未知' }
]

/** 政治面貌（旧 Staff.vue:625-637） */
export const POLITICAL_STATUS_OPTIONS = [
  { value: 0, label: '团员' },
  { value: 1, label: '党员' },
  { value: 2, label: '群众' },
  { value: 3, label: '未知' }
]

/** 岗位类别（旧 Post.vue:202-205 typeOptions） */
export const STATION_TYPE_OPTIONS = [
  { value: 0, label: '基层员工' },
  { value: 1, label: '管理层员工' }
]

/** 合同种类-是否为入职合同（旧 Contract.vue:211-217 states） */
export const IS_JOIN_OPTIONS = [
  { value: 1, label: '是' },
  { value: 0, label: '否' }
]

/** 员工合同类型（旧 StaffContract.vue:288-299 staffContractType，值为数字） */
export const STAFF_CONTRACT_TYPE_OPTIONS = [
  { value: 1, label: '劳动合同' },
  { value: 2, label: '劳务用工合同' },
  { value: 3, label: '退休返聘协议' },
  { value: 4, label: '兼职合同' },
  { value: 5, label: '实习协议' },
  { value: 6, label: '保密协议' },
  { value: 7, label: '驾驶员安全行车协议' },
  { value: 8, label: '培训服务协议' },
  { value: 9, label: '临时用工协议' },
  { value: 10, label: '其他合同' }
]

/** 员工合同类型名称映射（旧 StaffContract.vue:530-561 switch，default 其他合同） */
export const STAFF_CONTRACT_TYPE_LABEL_MAP: Record<string, string> = {
  1: '劳动合同',
  2: '劳务用工合同',
  3: '退休返聘协议',
  4: '兼职合同',
  5: '实习协议',
  6: '保密协议',
  7: '驾驶员安全行车协议',
  8: '培训服务协议',
  9: '临时用工协议',
  10: '其他合同'
}

/** 员工状态/职务/岗位的启用停用状态映射（state：1 启用 / 0 停用） */
export const STATE_LABEL_MAP: Record<string, string> = {
  0: '停用',
  1: '启用'
}
