/**
 * 求职申请与招聘申请共用纯函数与静态配置（T-0048 分片 A）
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 A（求职申请 + 招聘申请）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 求职申请 JobApply.vue：319-483（form 定义）、549-551（defWfTitle）、
 *   663-694（详情回填联动）、699-738（提交载荷组装）
 * - 招聘申请 RecruitApply.vue：356-533（form 定义）、602-604（defWfTitle）、
 *   945-978（名称映射）、812-841（提交载荷组装）
 *
 * 本文件只放纯函数与常量（不依赖 vue / 组件 / DOM），供两个 composable 复用并配直接单测；
 * 日期转换与项目选择辅助复用地基 src/modules/flow/hr-staff/types.ts，不重复实现。
 */

import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FlowSectionItem } from '@/flow/types'
import type {
  JobApplyEntity,
  JobApplySavePayload,
  RecruitExtendEntity,
  RecruitSavePayload
} from '@/api/flow/hr-staff'
import { HR_STAFF_MAX_EDUCATION_NAME_MAP, toTimeStamp } from '../types'
import type { HrStaffFormMeta } from './useHrStaffFlowBase'

/* ------------------------------------------------------------------ */
/* 一、下拉选项常量（旧代码内联在模板或 data 中，原样搬移为可单测常量）        */
/* ------------------------------------------------------------------ */

/**
 * 求职申请-性别选项（旧 JobApply.vue:79-82 模板内联 options）
 * 旧口径为 女:'0' / 男:'1'（默认值 '1'，即男），与 :663 的 `sex == 1 ? '男' : '女'`
 * 映射完全自洽；提交载荷取值与旧库历史数据一致，严禁改动（接口契约零改动）。
 */
export const JOB_APPLY_SEX_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '女', value: '0' },
  { label: '男', value: '1' }
]

/** 求职申请-最高学历选项（旧 JobApply.vue:105-111 模板内联 options） */
export const JOB_APPLY_MAX_EDUCATION_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '初中', value: '1' },
  { label: '高中/中专', value: '2' },
  { label: '专科', value: '3' },
  { label: '本科', value: '4' },
  { label: '研究生', value: '5' }
]

/** 求职申请-是否与项目相关选项（旧 JobApply.vue:138-142 模板内联 options） */
export const JOB_APPLY_IS_PROJECT_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '是', value: '1' },
  { label: '否', value: '0' }
]

/** 招聘申请-性别要求选项（旧 RecruitApply.vue:337-341） */
export const RECRUIT_REQUIRE_SEX_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '不限', value: 0 },
  { label: '男', value: 1 },
  { label: '女', value: 2 }
]

/** 招聘申请-年龄要求选项（旧 RecruitApply.vue:352-355） */
export const RECRUIT_REQUIRE_AGE_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '无要求', value: 0 },
  { label: '有要求', value: 1 }
]

/** 招聘申请-学历要求选项（旧 RecruitApply.vue:342-347） */
export const RECRUIT_REQUIRE_EDUCATION_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '不限', value: 0 },
  { label: '大专及以上', value: 1 },
  { label: '本科及以上', value: 2 },
  { label: '硕士及以上', value: 3 }
]

/** 招聘申请-工作类别选项（旧 RecruitApply.vue:348-351，模板标签为“人员类别”） */
export const RECRUIT_JOB_CATEGORY_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '合同工', value: 0 },
  { label: '实习生', value: 1 }
]

/** 招聘申请-用表说明（旧 RecruitApply.vue:244-256） */
export const RECRUIT_APPLY_INSTRUCTIONS: string[] = [
  '基层岗位（专员级）招聘周期：1个月；',
  '中层岗位（部门正副职）、中级专业性人才招聘周期：1-2个月；',
  '高层岗位（中心正副职、副总级）、高级专业性人才招聘周期：2-3个月；',
  '（实际情况可根据岗位的需求紧急程度进行小幅度调整）',
  '招聘执行人根据以上招聘要求进行招聘，并向岗位复试人提供符合以上要求的不少于3位候选人，若岗位复试人均不予聘用则进入下一个招聘周期。'
]

/** 招聘申请-表单分节导航 */
export const RECRUIT_APPLY_SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与紧急程度' },
  {
    id: 'section-applicant',
    number: '02',
    title: '招聘申请基本信息',
    subtitle: '招聘岗位与期望到岗时间'
  },
  {
    id: 'section-requirement',
    number: '03',
    title: '招聘要求',
    subtitle: '性别、年龄、学历与岗位职责等要求'
  },
  {
    id: 'section-project',
    number: '04',
    title: '项目关联',
    subtitle: '与项目相关时选择相应项目'
  },
  { id: 'section-attach', number: '05', title: '附件区域', subtitle: '相关附件上传与查看' }
]

/* ------------------------------------------------------------------ */
/* 二、旧代码宽松相等口径的复刻                                          */
/* 旧模板/方法大量使用 `== 0`、`!= ''` 等宽松比较，迁移时按同一口径复刻，     */
/* 避免“顺手修正”导致接口参数或展示文案发生变化（接口契约零改动）。            */
/* ------------------------------------------------------------------ */

/** 复刻旧代码 `value == 0`：0、'0'、''、false 均视为 0 */
export function isLooseZero(value: unknown): boolean {
  return value === 0 || value === '0' || value === '' || value === false
}

/** 复刻旧代码 `value != ''` 的取反：''、0、false 均视为空 */
export function isBlankLike(value: unknown): boolean {
  return value === '' || value === 0 || value === false
}

/* ------------------------------------------------------------------ */
/* 三、只读展示名称映射                                                  */
/* ------------------------------------------------------------------ */

/** 性别名称（旧 JobApply.vue:663 `sex == 1 ? '男' : '女'`） */
export function mapSexName(sex: unknown): string {
  return String(sex) === '1' ? '男' : '女'
}

/** 最高学历名称（旧 JobApply.vue:665-683 switch 映射） */
export function mapMaxEducationName(maxEducatiom: unknown): string {
  return HR_STAFF_MAX_EDUCATION_NAME_MAP[String(maxEducatiom)] ?? ''
}

/** 是否与项目相关名称（旧 JobApply.vue:686 `isProject == 1 ? '是' : '否'`） */
export function mapIsProjectName(isProject: unknown): string {
  return String(isProject) === '1' ? '是' : '否'
}

/** 性别要求名称（旧 RecruitApply.vue:945-957 switch 映射，default 为“不限”） */
export function mapRequireSexName(requireSex: unknown): string {
  switch (Number(requireSex)) {
    case 1:
      return '男'
    case 2:
      return '女'
    default:
      return '不限'
  }
}

/** 学历要求名称（旧 RecruitApply.vue:959-975 switch 映射，default 为“不限”） */
export function mapRequireEducationName(requireEducation: unknown): string {
  switch (Number(requireEducation)) {
    case 1:
      return '大专及以上'
    case 2:
      return '本科及以上'
    case 3:
      return '硕士及以上'
    default:
      return '不限'
  }
}

/** 年龄要求名称（旧 RecruitApply.vue:977 `requireAge == 0 ? '无要求' : '有要求'`） */
export function mapRequireAgeName(requireAge: unknown): string {
  return isLooseZero(requireAge) ? '无要求' : '有要求'
}

/** 工作类别名称（旧 RecruitApply.vue:978 `jobCategory == 0 ? '合同工' : '实习生'`） */
export function mapJobCategoryName(jobCategory: unknown): string {
  return isLooseZero(jobCategory) ? '合同工' : '实习生'
}

/** 由 projectId 反推“是否与项目相关”标志（旧 JobApply.vue:685 `projectId != '' ? '1' : '0'`） */
export function resolveIsProjectFlag(projectId: unknown): string {
  return isBlankLike(projectId) ? '0' : '1'
}

/* ------------------------------------------------------------------ */
/* 四、默认流程标题（defWfTitle）                                        */
/* ------------------------------------------------------------------ */

/**
 * 求职申请默认流程标题
 * 旧 JobApply.vue:549-551：`applyManName + '_求职者:' + name + '_岗位:' + post + '_' + '求职申请表'`
 */
export function buildJobApplyDefaultWfTitle(parts: {
  applyManName?: string
  name?: string
  post?: string
}): string {
  return `${parts.applyManName ?? ''}_求职者:${parts.name ?? ''}_岗位:${parts.post ?? ''}_求职申请表`
}

/**
 * 招聘申请默认流程标题
 * 旧 RecruitApply.vue:602-604：
 * `orgName + '_' + applyManName + '_招聘申请_岗位:_' + postName + '_人数:_' + numberNeeded + '_招聘申请表'`
 */
export function buildRecruitApplyDefaultWfTitle(parts: {
  orgName?: string
  applyManName?: string
  postName?: string
  numberNeeded?: string | number
}): string {
  const orgName = parts.orgName ?? ''
  const applyManName = parts.applyManName ?? ''
  const postName = parts.postName ?? ''
  const numberNeeded = parts.numberNeeded ?? ''
  return `${orgName}_${applyManName}_招聘申请_岗位:_${postName}_人数:_${numberNeeded}_招聘申请表`
}

/* ------------------------------------------------------------------ */
/* 五、详情回填合并（只覆盖表单已有键）                                    */
/* ------------------------------------------------------------------ */

/**
 * 把详情响应合并进表单：仅覆盖表单已声明的键
 * 旧 JobApply.vue:648-657 用 `this.form[n] !== undefined` 判定、
 * 旧 RecruitApply.vue:929-939 用 `this.form.hasOwnProperty(n)` 判定，两者等价
 */
export function mergeFormValues<T extends object>(target: T, source: object | null | undefined): T {
  for (const [n, v] of Object.entries(source ?? {})) {
    if (Object.prototype.hasOwnProperty.call(target, n)) {
      Reflect.set(target, n, v)
    }
  }
  return target
}

/* ------------------------------------------------------------------ */
/* 六、保存/提交载荷组装（接口契约零改动）                                  */
/* ------------------------------------------------------------------ */

/**
 * 求职申请业务实体组装
 * 旧 JobApply.vue:699-723：逐字段取值 → 四个日期转毫秒时间戳 →
 * isProject 为 0 时清空 projectId → 删除 applyManName/applyDate → 固定 wfCode='jobApply'
 */
export function buildJobApplyFormInfo(form: object): JobApplyEntity {
  const formInfo: JobApplyEntity = {}
  for (const [n, v] of Object.entries(form)) {
    if (n === 'applyManName' || n === 'applyDate') continue
    Reflect.set(formInfo, n, v)
  }
  formInfo.startDate1 = toTimeStamp(
    Reflect.get(form, 'startDate1') as string | number | Date | null | undefined
  )
  formInfo.startDate2 = toTimeStamp(
    Reflect.get(form, 'startDate2') as string | number | Date | null | undefined
  )
  formInfo.endDate1 = toTimeStamp(
    Reflect.get(form, 'endDate1') as string | number | Date | null | undefined
  )
  formInfo.endDate2 = toTimeStamp(
    Reflect.get(form, 'endDate2') as string | number | Date | null | undefined
  )
  if (isLooseZero(formInfo.isProject)) {
    formInfo.projectId = ''
  }
  formInfo.wfCode = 'jobApply'
  return formInfo
}

/** 求职申请 wfBaseMsg（旧 JobApply.vue:725-731，键集合不含 isHide） */
export function buildJobApplyWfBaseMsg(form: HrStaffFormMeta, wfTitle: string): WfBaseMsgPayload {
  return {
    wfInstId: form.wfInstId ?? undefined,
    wfId: form.wfId ?? undefined,
    wfTitle,
    importance: form.importance,
    nextStaffId: form.nextStaffId
  }
}

/** 求职申请保存/提交载荷（旧 JobApply.vue:733-737：jobApply + wfBaseMsg + fileInfos） */
export function buildJobApplySavePayload(params: {
  form: JobApplyEntity & HrStaffFormMeta
  wfTitle: string
  fileInfos: UploadedFileItem[]
}): JobApplySavePayload {
  return {
    jobApply: buildJobApplyFormInfo(params.form),
    wfBaseMsg: buildJobApplyWfBaseMsg(params.form, params.wfTitle),
    fileInfos: params.fileInfos
  }
}

/**
 * 招聘申请业务实体组装
 * 旧 RecruitApply.vue:812-825：逐字段取值 → 删除 applyDate →
 * expectDate 转毫秒时间戳 → 固定 wfCode='recruitApply'
 */
export function buildRecruitFormInfo(form: object): RecruitExtendEntity {
  const formInfo: RecruitExtendEntity = {}
  for (const [n, v] of Object.entries(form)) {
    if (n === 'applyDate') continue
    Reflect.set(formInfo, n, v)
  }
  formInfo.wfCode = 'recruitApply'
  formInfo.expectDate = toTimeStamp(
    Reflect.get(form, 'expectDate') as string | number | Date | null | undefined
  )
  return formInfo
}

/** 招聘申请 wfBaseMsg（旧 RecruitApply.vue:827-834，键集合含 isHide） */
export function buildRecruitWfBaseMsg(form: HrStaffFormMeta, wfTitle: string): WfBaseMsgPayload {
  return {
    wfInstId: form.wfInstId ?? undefined,
    wfId: form.wfId ?? undefined,
    wfTitle,
    importance: form.importance,
    isHide: form.isHide,
    nextStaffId: form.nextStaffId
  }
}

/** 招聘申请保存/提交载荷（旧 RecruitApply.vue:836-839：recruitExtend + wfBaseMsg + attaches） */
export function buildRecruitSavePayload(params: {
  form: RecruitExtendEntity & HrStaffFormMeta
  wfTitle: string
  attaches: UploadedFileItem[]
}): RecruitSavePayload {
  return {
    recruitExtend: buildRecruitFormInfo(params.form),
    wfBaseMsg: buildRecruitWfBaseMsg(params.form, params.wfTitle),
    attaches: params.attaches
  }
}

/* ------------------------------------------------------------------ */
/* 七、保存/提交前必填校验                                               */
/* 旧代码走 validateForm + rules:'required'（validator.js:88-95、478-507）， */
/* 口径为 null / undefined / '' 视为未填，取首个未填字段的 ruleTexts 提示。     */
/* ------------------------------------------------------------------ */

/** 必填校验规则项 */
export interface RequiredFieldRule {
  key: string
  ruleText: string
}

/** 求职申请必填规则（旧 JobApply.vue:338-380、468-472 的 rules:'required' 声明顺序） */
export const JOB_APPLY_REQUIRED_RULES: ReadonlyArray<RequiredFieldRule> = [
  { key: 'name', ruleText: '求职者姓名不能为空' },
  { key: 'sex', ruleText: '请选择求职者性别' },
  { key: 'age', ruleText: '年龄不能为空' },
  { key: 'post', ruleText: '应聘岗位不能为空' },
  { key: 'maxEducatiom', ruleText: '最高学历不能为空' },
  // 旧代码 isProject 声明了 required 但未配 ruleTexts，未填时回落默认文案
  { key: 'isProject', ruleText: '信息有误，请检查！' }
]

/** 招聘申请必填规则（旧 RecruitApply.vue:398-500 的 rules:'required' 声明顺序） */
export const RECRUIT_APPLY_REQUIRED_RULES: ReadonlyArray<RequiredFieldRule> = [
  { key: 'postName', ruleText: '岗位不能为空' },
  { key: 'numberNeeded', ruleText: '需求人数不能为空' },
  { key: 'expectDate', ruleText: '期望到岗时间不能为空' },
  { key: 'requireSex', ruleText: '性别要求不能为空' },
  { key: 'requireAge', ruleText: '年龄要求不能为空' },
  { key: 'requireEducation', ruleText: '学历要求不能为空' },
  { key: 'jobCategory', ruleText: '工作类别不能为空' },
  { key: 'jobAddress', ruleText: '工作地址不能为空' },
  { key: 'jobDuty', ruleText: '岗位职责不能为空' },
  { key: 'salaryRecommendations', ruleText: '建议薪资不能为空' }
]

/**
 * 返回首个未填必填项的提示文案；全部通过时返回空串
 */
export function findRequiredFieldError(
  form: object,
  rules: ReadonlyArray<RequiredFieldRule>
): string {
  for (const rule of rules) {
    const value = Reflect.get(form, rule.key)
    if (value === null || value === undefined || value === '') {
      return rule.ruleText
    }
  }
  return ''
}

/**
 * 从保存响应中取出流程实例 ID
 * 旧 JobApply.vue:635 / RecruitApply.vue:860 直接取 `res.data` 作为 wfInstId（即响应体就是 ID 本身），
 * 而接口层把响应建模为 `{ wfInstId }`；此处两种形态都兼容，避免依赖某一端的具体结构。
 */
export function extractSavedWfInstId(res: unknown): number | string | null | undefined {
  if (res === null || res === undefined || res === '') return undefined
  if (typeof res === 'number' || typeof res === 'string') return res
  const obj = res as { wfInstId?: number | string | null }
  return obj.wfInstId
}
