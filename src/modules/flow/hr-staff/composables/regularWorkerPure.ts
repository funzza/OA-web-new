/**
 * 员工转正申请纯函数
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 C
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - RegularWorkerApply.vue:284-390（表单字段与默认值）
 * - RegularWorkerApply.vue:466-468（defWfTitle 计算）
 * - RegularWorkerApply.vue:714-748（提交组装 initformInfo）
 * - RegularWorkerApply.vue:811-855（详情回填 getDetail）
 * - RegularWorkerApply.vue:857-898（关联求职申请流程）
 * 公共小工具（必填判定/枚举归一/已知键合并）见 regularSocialPure.ts
 */

import type { UploadedFileItem } from '@/api/file'
import type {
  JobApplyFlowItem,
  RegularWorkerDetailResponse,
  RegularWorkerExtendEntity,
  RegularWorkerSavePayload
} from '@/api/flow/hr-staff'
import { HR_STAFF_WF_CODES, formatDateText, toTimeStamp } from '../types'
import {
  isEmptyFieldValue,
  mergeKnownKeys,
  normalizeEnumText,
  type FormCheckResult
} from './regularSocialPure'

/** 员工转正表单模型（键集合与旧 RegularWorkerApply.vue:284-390 的 form 完全一致） */
export interface RegularWorkerFormModel {
  nextStaffId: number | string
  wfInstId: number | string
  wfId: number | string
  wfTitle: string
  importance: number | string
  isHide: number | string
  applyManName: string
  applyMan: number | string
  applyDate: string
  orgName: string
  projectId: number | string
  projectName: string
  /** 职位（岗位名称） */
  postName: string
  /** 直属上级 */
  superior: string
  /** 中心/部门负责人 */
  principal: string
  /** 入职时间（YYYY-MM-DD，提交转毫秒时间戳） */
  hireDate: string
  /** 试用期结束时间（YYYY-MM-DD，提交转毫秒时间戳） */
  probationPeriodEndDate: string
  /** 试用期个人总结 */
  probationPeriodSummary: string
  /** 关联求职申请单标题（只读展示） */
  jobApplyWfInstIdName: string
  /** 关联求职申请流程实例 ID */
  relationJobApplyWfInstId: number | string
  [key: string]: unknown
}

/** 新建态默认值：员工转正表单（默认值与旧 data() 一致） */
export function createRegularWorkerForm(): RegularWorkerFormModel {
  return {
    nextStaffId: '',
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyManName: '',
    applyMan: '',
    applyDate: '',
    orgName: '',
    projectId: '',
    projectName: '',
    postName: '',
    superior: '',
    principal: '',
    hireDate: '',
    probationPeriodEndDate: '',
    probationPeriodSummary: '',
    jobApplyWfInstIdName: '',
    relationJobApplyWfInstId: ''
  }
}

/**
 * 转正申请默认流程标题
 * 旧 RegularWorkerApply.vue:466-468：orgName + '_' + applyManName + '_转正申请表'
 */
export function buildRegularWorkerDefWfTitle(input: {
  orgName?: string
  applyManName?: string
}): string {
  return `${input.orgName ?? ''}_${input.applyManName ?? ''}_转正申请表`
}

/**
 * 转正申请必填校验
 * 复刻旧 validateForm 的字段遍历顺序（按 form 键插入顺序取首个失败字段），
 * 提示文与旧 ruleTexts 逐字一致
 */
export function validateRegularWorkerForm(form: RegularWorkerFormModel): FormCheckResult {
  const requiredFields: Array<{ key: keyof RegularWorkerFormModel; message: string }> = [
    { key: 'postName', message: '职位不能为空' },
    { key: 'superior', message: '直属上级不能为空' },
    { key: 'principal', message: '中心/部门负责人不能为空' },
    { key: 'hireDate', message: '入职时间不能为空' },
    { key: 'probationPeriodEndDate', message: '试用期结束时间不能为空' },
    { key: 'probationPeriodSummary', message: '试用期个人总结不能为空' }
  ]
  for (const field of requiredFields) {
    if (isEmptyFieldValue(form[field.key])) {
      return { valid: false, message: field.message }
    }
  }
  return { valid: true, message: '' }
}

/**
 * 转正申请保存/提交载荷
 * 复刻旧 RegularWorkerApply.vue:714-748：
 * - regularWorkerExtend 取全部表单键（删除 applyDate），wfCode 固定 regularWorkerApply；
 * - hireDate / probationPeriodEndDate 经 toTimeStamp 转毫秒时间戳；
 * - wfBaseMsg 的 wfTitle 取 defWfTitle（非表单 wfTitle）
 */
export function buildRegularWorkerPayload(
  form: RegularWorkerFormModel,
  options: {
    defWfTitle: string
    attaches: UploadedFileItem[]
    nextStaffId?: number | string | null
  }
): RegularWorkerSavePayload {
  const nextStaffId = options.nextStaffId ?? form.nextStaffId
  const regularWorkerExtend: RegularWorkerExtendEntity = {
    wfInstId: form.wfInstId,
    wfId: form.wfId,
    wfTitle: form.wfTitle,
    importance: form.importance,
    isHide: form.isHide,
    nextStaffId,
    applyMan: form.applyMan,
    applyManName: form.applyManName,
    orgName: form.orgName,
    projectId: form.projectId,
    projectName: form.projectName,
    postName: form.postName,
    superior: form.superior,
    principal: form.principal,
    hireDate: toTimeStamp(form.hireDate),
    probationPeriodEndDate: toTimeStamp(form.probationPeriodEndDate),
    probationPeriodSummary: form.probationPeriodSummary,
    jobApplyWfInstIdName: form.jobApplyWfInstIdName,
    relationJobApplyWfInstId: form.relationJobApplyWfInstId,
    wfCode: HR_STAFF_WF_CODES.regularWorkerApply
  }
  return {
    regularWorkerExtend,
    wfBaseMsg: {
      wfInstId: form.wfInstId,
      wfId: form.wfId,
      wfTitle: options.defWfTitle,
      importance: form.importance,
      isHide: form.isHide,
      nextStaffId
    },
    attaches: options.attaches
  }
}

/**
 * 转正申请详情回填
 * 复刻旧 RegularWorkerApply.vue:811-855：先合并 wfBaseMsg 再合并 regularWorkerExtend
 * （后者覆盖前者），applyDate/hireDate/probationPeriodEndDate 格式化为 YYYY-MM-DD
 */
export function mergeRegularWorkerDetail(
  form: RegularWorkerFormModel,
  detail: RegularWorkerDetailResponse
): void {
  mergeKnownKeys(form, detail.wfBaseMsg as Record<string, unknown> | undefined)
  mergeKnownKeys(form, detail.regularWorkerExtend as Record<string, unknown> | undefined)
  form.importance = normalizeEnumText(form.importance)
  form.applyDate = formatDateText(form.applyDate)
  form.hireDate = formatDateText(form.hireDate)
  form.probationPeriodEndDate = formatDateText(form.probationPeriodEndDate)
}

/**
 * 确保已关联的求职申请流程仍在候选列表中
 * 复刻旧 RegularWorkerApply.vue:490-501 与 832-837：按 wfInstId 去重后追加
 */
export function appendLinkedJobApplyFlow(
  list: JobApplyFlowItem[],
  linked: { wfInstId?: number | string | null; wfTitle?: string }
): JobApplyFlowItem[] {
  const linkedId = linked.wfInstId
  if (linkedId === undefined || linkedId === null || linkedId === '') return list
  const exists = list.some((item) => String(item.wfInstId) === String(linkedId))
  if (exists) return list
  return [...list, { wfInstId: linkedId, wfTitle: linked.wfTitle ?? '' }]
}

/** 关联流程跳转地址（旧 RegularWorkerApply.vue:894-898 的 showFlow） */
export function buildJobApplyFlowPath(wfInstId: number | string): string {
  return `/flow/jobapply?wfInstId=${wfInstId}`
}
