/**
 * 人事考勤假勤类流程共享业务类型定义
 * 任务卡 T-0047 §2.2（共享层由主 Agent 建立，分片 Subagent 只读复用）
 * 对照旧前端：src/views/flow/form/human_resource/ 下 6 个流程表单（基准 76d34685）
 */

import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { ReturnEarlyRelevanceFlowItem } from '@/api/flow/hr-attendance'

/** 流程基础信息字段（6 个表单共有的新建态默认值来源） */
export type AttendanceFlowBaseForm = {
  applyMan?: string | number
  applyManName?: string
  applyDate?: string
  orgId?: string | number
  orgName?: string
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  /** 流程标题输入框绑定值（实际提交使用各表单 defWfTitle） */
  wfTitle?: string
  /** 紧急程度：0 普通 / 1 紧急 / 2 特急；考勤假勤 6 表旧默认均为 '1' */
  importance?: string | number
}

/** 通用流程详情响应外壳（业务实体键名随表单不同） */
export interface AttendanceFlowDetailResponse {
  wfBaseMsg?: WfBaseMsgPayload
  attachs?: UploadedFileItem[]
  attaches?: UploadedFileItem[]
}

/** 下拉选项（标签/值） */
export interface AttendanceFlowOption {
  label: string
  value: string | number
}

/** 外出表单数据（扁平结构，对照旧 form 数据项 :206-270；applyDate 详情态保留后端原始值） */
export type OutApplyFormData = {
  importance: string
  nextStaffId: string | number | null
  wfTitle: string
  wfId: string | number | null
  wfInstId: string | number | null
  totalHours: string | number
  outReason: string
  beginDate: string
  endDate: string
  applyMan: string | number
  applyManName: string
  orgName: string
  applyDate: string | number | null
  beginHour: string
  endHour: string
}

export function createDefaultOutForm(
  wfId: string | number | null = null,
  wfInstId: string | number | null = null
): OutApplyFormData {
  return {
    importance: '1',
    nextStaffId: null,
    wfTitle: '',
    wfId,
    wfInstId,
    totalHours: '',
    outReason: '',
    beginDate: '',
    endDate: '',
    applyMan: '',
    applyManName: '',
    orgName: '',
    applyDate: '',
    beginHour: '',
    endHour: ''
  }
}

/** 出差表单数据（扁平结构，对照旧 form 数据项 :379-511；applyDate 详情态保留后端原始值） */
export type WorkTravelFormData = {
  wfTitle: string
  importance: string
  applyMan: string | number
  applyManName: string
  applyDate: string | number | null
  orgName: string
  wfInstId: string | number | null
  wfId: string | number | null
  nextStaffId: string | number | null
  dest: string
  vehicle: string | number
  vehicleName: string
  beginDate: string
  beginHour: string
  endDate: string
  endHour: string
  totalDays: string | number
  /** 旧表单遗留字段：联动时置 0 并随载荷提交（接口契约零改动） */
  totalHours: string | number
  tripReason: string
  together: string
}

export function createDefaultTravelForm(
  wfInstId: string | number | null = null,
  wfId: string | number | null = null
): WorkTravelFormData {
  return {
    wfTitle: '',
    importance: '1',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    wfInstId,
    wfId,
    nextStaffId: null,
    dest: '',
    vehicle: '',
    vehicleName: '',
    beginDate: '',
    beginHour: '',
    endDate: '',
    endHour: '',
    totalDays: '',
    totalHours: '',
    tripReason: '',
    together: ''
  }
}

/** 提前返岗表单数据模型（字段与默认值对照旧 data:202-285） */
export type ReturnToWorkEarlyFormData = {
  wfTitle: string
  /** 紧急程度，旧默认 '1'（旧 data:218-220，模板无编辑控件） */
  importance: string | number
  /** 旧 data:221-223 声明默认 '0'，随扁平字典进入载荷 */
  isHide: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
  /** 申请部门 ID（旧 data:241，模板无展示控件，随扁平字典进入载荷） */
  applyOrg: string | number
  /** 关联流程类别：0 外出流程 / 1 出差流程 */
  relevanceFlowType: number | string | null
  /** 编辑态为选中的流程对象；详情态为 wfInstId（旧 getUploadData:727 取出 wfInstId） */
  relevanceFlow: ReturnEarlyRelevanceFlowItem | string | number | null
  relevanceFlowTitle: string
  returnToWorkEarlyDate: string | null
  returnToWorkEarlyHour: string
  /** 实际出差/外出时间（小时），自动计算（旧 calculateWorkHours:884-935） */
  actualTimeOnOutOrTrip: string | number | null
  reason: string
  wfInstId: string | number | null
  wfId: string | number | null
  nextStaffId: string | number | null
}

/** 返岗日期/时刻校验共用入参（hour 仅时刻校验使用） */
export interface ReturnEarlyCheckInput {
  /** 返岗日期 yyyy-MM-dd */
  date: string | null
  /** 返岗时刻 HH:mm */
  hour?: string | null
  /** 原流程开始时间（选中关联流程时记录，旧 relevanceFlowChange:806-815） */
  flowBegin: Date | null
  /** 原流程结束时间 */
  flowEnd: Date | null
  now?: Date
  holidays?: string[]
  workDays?: string[]
}

export function createDefaultReturnEarlyForm(
  wfInstId: string | number | null = null,
  wfId: string | number | null = null
): ReturnToWorkEarlyFormData {
  return {
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    applyOrg: '',
    relevanceFlowType: null,
    relevanceFlow: null,
    relevanceFlowTitle: '',
    returnToWorkEarlyDate: null,
    returnToWorkEarlyHour: '',
    actualTimeOnOutOrTrip: '',
    reason: '',
    wfInstId,
    wfId,
    nextStaffId: null
  }
}
