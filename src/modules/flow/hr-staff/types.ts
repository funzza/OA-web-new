/**
 * 人事招聘、入转离与合同社保类流程表单公共类型与纯函数
 * 任务卡：docs/tasks/T-0048.md §2.2（主 Agent 统筹建立，4 个分片 Subagent 共用）
 *
 * 本文件是 4 个分片（求职+招聘 / 入职+合同签署 / 转正+社保 / 离职）共同依赖的地基，
 * 只放与具体表单无关的公共类型、常量与纯函数；各表单专属模型放在各自的 composable 内。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 员工/岗位/职务选项：StaffEntryApply.vue:941-982
 * - 合同/协议附件用印：StaffEntryApply.vue:1360-1372、StaffContractSignApply.vue:630-643
 * - 证照行：ResignApply.vue:897-905、1240-1246
 * - 项目选择弹窗：src/views/project/show/ProjectList.vue:163-189
 */

import type { UploadedFileItem } from '@/api/file'

/* ------------------------------------------------------------------ */
/* 一、下拉选项公共类型                                                  */
/* ------------------------------------------------------------------ */

/** 员工状态下拉项（GET /staff/state/page 返回行） */
export interface HrStaffStateOption {
  stateId?: number | string
  stateName?: string
}

/** 岗位下拉项（GET /staff/station/page 返回行） */
export interface HrStaffStationOption {
  stationId?: number | string
  shortName?: string
  stationName?: string
  postId?: number | string
}

/** 职务下拉项（GET /staff/post/page 返回行） */
export interface HrStaffPostOption {
  postId?: number | string
  shortName?: string
  postName?: string
}

/** 员工选择项（选人弹窗回传行） */
export interface HrStaffStaffOption {
  staffId?: number | string
  staffName?: string
  orgId?: number | string
  orgName?: string
  stationId?: number | string
  stationName?: string
  postId?: number | string
  postName?: string
  mobile?: string
}

/** 机构选择项（选部门弹窗回传节点） */
export interface HrStaffOrgOption {
  orgId?: number | string
  fullName?: string
  shortName?: string
  orgName?: string
}

/** 缴费公司字典项（GET /custom/dict/getDictValByKeyCode?keyCode=payCompany） */
export interface HrStaffPayCompanyOption {
  keyValue?: string | number
  valueName?: string
}

/* ------------------------------------------------------------------ */
/* 二、合同/协议附件与用印公共类型                                       */
/* ------------------------------------------------------------------ */

/** 附件上的签章项（旧 StaffEntryApply.vue:1366 的 sealList 元素，取 seal.seqId） */
export interface HrStaffSealItem {
  seqId?: number | string
  sealName?: string
  sealId?: string
  sealCode?: string
}

/** 待签署合同/协议附件（含用印开关与签章列表） */
export interface HrStaffContractAttach extends UploadedFileItem {
  /** 是否设置为无需签章（旧 toggleSignStatus/disableSign/enableSign） */
  disableSignStatus?: boolean
  /** 拖章定位标记（LI-022 已下线，仅保留字段兼容） */
  positioned?: number | string
  sealPositionUrl?: string
  /** 该附件所需签章列表 */
  sealList?: HrStaffSealItem[]
}

/** 用印文件清单项（仅线上签章启用时组装，旧 StaffEntryApply.vue:1363-1368） */
export interface HrStaffFileSeal {
  fileId?: number | string
  sealIdList?: Array<number | string>
}

/** 员工入职/合同签署共用的合同/协议行 */
export interface HrStaffContractRow {
  /** 合同/协议生效起始时间（YYYY-MM-DD，提交时转毫秒时间戳） */
  startDate?: string
  /** 合同/协议生效结束时间（YYYY-MM-DD，提交时转毫秒时间戳） */
  endDate?: string
  /** 合同/协议类别 */
  contractType?: number | string
  remark?: string
  /** 待签署合同/协议附件 */
  attachs?: HrStaffContractAttach[]
}

/** 合同/协议类别选项（旧 StaffContractSignApply.vue:390-401 的 staffContractType） */
export const HR_STAFF_CONTRACT_TYPE_OPTIONS: ReadonlyArray<{
  value: number
  text: string
}> = [
  { value: 1, text: '劳动合同' },
  { value: 2, text: '劳务用工合同' },
  { value: 3, text: '退休返聘协议' },
  { value: 4, text: '兼职合同' },
  { value: 5, text: '实习协议' },
  { value: 6, text: '保密协议' },
  { value: 7, text: '驾驶员安全行车协议' },
  { value: 8, text: '培训服务协议' },
  { value: 9, text: '临时用工协议' },
  { value: 10, text: '其他合同' }
]

/**
 * 员工入职流程「性别」选项
 * 严格对照旧 StaffEntryApply.vue:669-678：男 0 / 女 1 / 保密 2（数值）。
 * 注意：各旧表单的性别取值口径并不统一——本常量仅适用于员工入职流程；
 * 求职申请（旧 JobApply.vue:79-82）为字符串 '0'=女 / '1'=男，且无「保密」，
 * 已在 jobRecruitPure.ts 中以 JOB_APPLY_SEX_OPTIONS 单独定义。
 * 提交载荷的取值属于接口契约，严禁跨表单"统一"。
 */
export const HR_STAFF_STAFF_ENTRY_SEX_OPTIONS: ReadonlyArray<{
  label: string
  value: number
}> = [
  { label: '男', value: 0 },
  { label: '女', value: 1 },
  { label: '保密', value: 2 }
]

/** 员工职级选项（旧 StaffEntryApply.vue:680-686 的 levelOptions） */
export const HR_STAFF_JOB_LEVEL_OPTIONS: ReadonlyArray<{ label: string; value: number }> = [
  { label: '基层员工', value: 0 },
  { label: '管理层员工', value: 1 }
]

/** 社保六险一金开关键名 */
export type HrStaffInsuranceKey =
  | 'pensionInsurance'
  | 'employmentInjuryInsurance'
  | 'unemploymentInsurance'
  | 'medicalInsurance'
  | 'maternityInsurance'
  | 'housingProvidentFund'

/** 社保六险一金选项（旧 SocialSecurityTransfer.vue:415-422 的 insurances） */
export const HR_STAFF_INSURANCE_OPTIONS: ReadonlyArray<{
  label: string
  value: HrStaffInsuranceKey
}> = [
  { label: '养老保险', value: 'pensionInsurance' },
  { label: '工伤保险', value: 'employmentInjuryInsurance' },
  { label: '失业保险', value: 'unemploymentInsurance' },
  { label: '医疗保险', value: 'medicalInsurance' },
  { label: '生育保险', value: 'maternityInsurance' },
  { label: '公积金', value: 'housingProvidentFund' }
]

/** 最高学历选项与文案映射（旧 JobApply.vue:665-683） */
export const HR_STAFF_MAX_EDUCATION_NAME_MAP: Readonly<Record<string, string>> = {
  1: '初中',
  2: '高中/中专',
  3: '专科',
  4: '本科',
  5: '研究生'
}

/** 离职类型选项（旧 ResignApply.vue:768-772 的 dimissionType） */
export const HR_STAFF_DIMISSION_TYPE_OPTIONS: ReadonlyArray<{ label: string; value: string }> = [
  { label: '辞职', value: '辞职' },
  { label: '合同期满', value: '合同期满' },
  { label: '其它', value: '其它' }
]

/* ------------------------------------------------------------------ */
/* 三、证照与交接公共类型                                                */
/* ------------------------------------------------------------------ */

/** 离职申请关联的证照行 */
export interface HrStaffLicenceRow {
  licenceId?: number | string
  /** 证照到期时间（YYYY-MM-DD，提交时转毫秒时间戳） */
  expiration?: string
  ownerName?: string
  cateName?: string
  professionalName?: string
  licenceNo?: string
  owner?: number | string
  cate?: number | string
  professional?: number | string
}

/** 离职申请《离职申请表》附件 */
export type HrStaffResignAttach = UploadedFileItem

/* ------------------------------------------------------------------ */
/* 四、项目选择辅助                                                      */
/* ------------------------------------------------------------------ */

/** 项目选择弹窗查询参数（严格对齐旧 src/views/project/show/ProjectList.vue:176-188 的 param） */
export interface HrStaffProjectQuery {
  /** 项目类别（传 key_vaule，旧代码恒传空串） */
  projectCate: string
  /** 工程名称关键字 */
  keyword: string
  /** 登记人 */
  registrant: string | number
  /** 投标项目经理（旧代码恒传空串） */
  manager: string
  /** 项目总工（旧代码恒传空串） */
  engineer: string
  /** 登记起始日期（旧代码恒传空串） */
  startTime: string
  /** 登记结束日期（旧代码恒传空串） */
  endTime: string
  /** 归属地（旧代码恒传空串） */
  areaName: string
  /** 中标年（旧代码恒传空串） */
  bidDate: string
  pageNo: number
  pageSize: number
}

/** 项目选择弹窗每页条数（旧 ProjectList.vue:187 恒为 5） */
export const HR_STAFF_PROJECT_PAGE_SIZE = 5

/**
 * 构造项目选择弹窗的初始查询参数
 * 对齐旧 ProjectList.vue:176-188，七个恒空的筛选项原样保留（接口契约零改动）
 */
export function createHrStaffProjectQuery(): HrStaffProjectQuery {
  return {
    projectCate: '',
    keyword: '',
    registrant: '',
    manager: '',
    engineer: '',
    startTime: '',
    endTime: '',
    areaName: '',
    bidDate: '',
    pageNo: 1,
    pageSize: HR_STAFF_PROJECT_PAGE_SIZE
  }
}

/** 项目选择回传行（与 @/api/project/build 的 BuildProjectItem 结构一致） */
export interface HrStaffProjectItem {
  projectId?: number | string
  projectCateName?: string
  projectName?: string
  registrantName?: string
  projectCate?: number | string
  registrant?: number | string
}

/** 携带项目关联字段的表单片段 */
export interface HrStaffProjectFields {
  projectId?: number | string | null
  projectName?: string
}

/**
 * 项目选择辅助：把选中项目回填到表单
 * 对齐旧 JobApply.vue:918-923、RecruitApply.vue:911-916、RegularWorkerApply.vue:703-708、
 * ResignApply.vue:1078-1083 的 onProjectOk（只回填 projectId 与 projectName 两个字段）
 */
export function applyProjectSelection<T extends HrStaffProjectFields>(
  form: T,
  project: HrStaffProjectItem | null | undefined
): T {
  if (!project) return form
  form.projectId = project.projectId ?? ''
  form.projectName = project.projectName ?? ''
  return form
}

/** 项目选择辅助：清空项目关联（对齐旧 clearProject） */
export function clearProjectSelection<T extends HrStaffProjectFields>(form: T): T {
  form.projectId = ''
  form.projectName = ''
  return form
}

/* ------------------------------------------------------------------ */
/* 五、日期纯函数（复刻旧 src/common/js/utils/util.js）                  */
/* ------------------------------------------------------------------ */

/**
 * 日期字符串转毫秒时间戳
 * 复刻旧 util.js:172-175：空值返回 ''，否则返回 new Date(value).getTime()
 * 旧表单提交前对 startDate1/endDate1/officeDate/birthday/hireDate/expiration 等均走此转换
 */
export function toTimeStamp(value: string | number | Date | null | undefined): number | string {
  if (!value) return ''
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? time : ''
}

/**
 * 毫秒时间戳或日期串格式化为 YYYY-MM-DD
 * 复刻旧 util.js:117-165 的 format(timeSpan, 'yyyy-MM-dd') 主路径
 */
export function formatDateText(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const date = value instanceof Date ? value : new Date(value as string | number)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 当天日期字符串 YYYY-MM-DD（复刻旧 util.js:544-555 的 getNowDate） */
export function getTodayDateText(): string {
  return formatDateText(new Date())
}

/* ------------------------------------------------------------------ */
/* 六、流程编码常量（提交时旧代码固定写入 wfCode）                        */
/* ------------------------------------------------------------------ */

/** 各流程表单的 wfCode（旧 getDataAndReg/initformInfo 中固定赋值） */
export const HR_STAFF_WF_CODES = {
  jobApply: 'jobApply',
  recruitApply: 'recruitApply',
  staffEntryApply: 'staffEntryApply',
  staffContractSignApply: 'staffContractSignApply',
  regularWorkerApply: 'regularWorkerApply',
  resignApply: 'resignApply',
  socialSecurityTransfer: 'SocialSecurityTransfer'
} as const
