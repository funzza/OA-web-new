/**
 * 人事考勤假勤类流程共享业务类型定义
 * 任务卡 T-0047 §2.2（共享层由主 Agent 建立，分片 Subagent 只读复用）
 * 对照旧前端：src/views/flow/form/human_resource/ 下 6 个流程表单（基准 76d34685）
 */

import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/** 流程基础信息字段（6 个表单共有的新建态默认值来源） */
export interface AttendanceFlowBaseForm {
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
  [key: string]: unknown
}

/** 通用流程详情响应外壳（业务实体键名随表单不同） */
export interface AttendanceFlowDetailResponse {
  wfBaseMsg?: WfBaseMsgPayload
  attachs?: UploadedFileItem[]
  attaches?: UploadedFileItem[]
  [key: string]: unknown
}

/** 下拉选项（标签/值） */
export interface AttendanceFlowOption {
  label: string
  value: string | number
}
