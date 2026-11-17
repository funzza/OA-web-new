/**
 * 人事考勤假勤类流程接口共享类型
 * 任务卡 T-0047 §4.1（可只读复用 @/api/flow/holiday 与 @/api/staff，严禁修改二者）
 * 对照旧前端基准 76d34685：src/views/flow/form/human_resource/ 下 6 个流程表单
 */

import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/** 流程基础信息载荷（旧代码 wfBaseMsg，提交时 wfTitle 一律取各表单 defWfTitle） */
export type { WfBaseMsgPayload }

/** 通用详情响应（业务实体 + 流程基础信息 + 附件） */
export interface HrAttendanceDetailResponse {
  wfBaseMsg?: WfBaseMsgPayload
  attachs?: UploadedFileItem[]
  attaches?: UploadedFileItem[]
}

/* ------------------------------------------------------------------ */
/* 考勤异常申诉（/busi/atten，对照 AttendanceUnusual.vue:372-595）        */
/* ------------------------------------------------------------------ */

/** 考勤异常申诉业务实体（详情返回） */
export interface AttenAllegeEntity {
  wfInstId?: number | string | null
  clockDate?: number | string | null
  clockType?: string | number | null
  clockTypeName?: string | null
  clockReason?: string | null
  applyDate?: number | string | null
  applyMan?: number | string | null
  applyManName?: string | null
  orgName?: string | null
  entId?: number | string | null
  finishState?: number | null
  createTime?: number | string | null
  finishTime?: number | string | null
}

/** 考勤异常申诉详情响应 */
export interface AttenDetailResponse extends HrAttendanceDetailResponse {
  attenAllege?: AttenAllegeEntity
}

/** 考勤异常申诉保存/提交载荷（旧 getDataAndReg:564-595） */
export interface AttenSaveSubmitPayload {
  attenAllege: {
    wfInstId?: number | string | null
    /** 毫秒时间戳 */
    clockDate: number | null
    clockType: string | number | null
    clockReason: string
    /** 毫秒时间戳 */
    applyDate: number | null
  }
  wfBaseMsg: WfBaseMsgPayload
  attachs: UploadedFileItem[]
}

/* ------------------------------------------------------------------ */
/* 出差申请（/busi/trip，对照 WorkTravelApply.vue:722-859）              */
/* ------------------------------------------------------------------ */

/** 同行人员（旧 togethers 元素） */
export interface TripTogetherItem {
  staffId?: number | string
  staffName?: string
  stationName?: string
}

/** 出差申请业务实体（详情返回，扁平结构 + togethers + attachs） */
export interface TripEntity {
  wfInstId?: number | string | null
  dest?: string
  vehicle?: string | number | null
  vehicleName?: string
  beginDate?: number | string | null
  endDate?: number | string | null
  beginHour?: string
  endHour?: string
  totalDays?: number | string | null
  totalHours?: number | string | null
  tripReason?: string
  applyMan?: number | string | null
  applyManName?: string
  orgName?: string
  applyDate?: number | string | null
  together?: string
  togethers?: TripTogetherItem[]
  entId?: number | string | null
  finishState?: number | null
  createTime?: number | string | null
  finishTime?: number | string | null
}

/** 出差申请详情响应（旧 getWorkApply:722-742，实体字段扁平挂载于 data 根） */
export interface TripDetailResponse extends HrAttendanceDetailResponse, TripEntity {}

/** 出差申请保存/提交载荷（旧 getUploadData:814-859，扁平字段 + wfBaseMsg + attachs） */
export interface TripSaveSubmitPayload {
  dest: string
  vehicle: string | number | null
  vehicleName?: string
  /** 毫秒时间戳（日期 + beginHour 合成） */
  beginDate: number | null
  /** 毫秒时间戳（日期 + endHour 合成） */
  endDate: number | null
  beginHour?: string
  endHour?: string
  totalDays?: number | string | null
  totalHours?: number | string | null
  tripReason: string
  applyMan?: number | string | null
  applyManName?: string
  orgName?: string
  /** 毫秒时间戳 */
  applyDate: number | null
  /** 同行人员 staffId 以 ; 连接 */
  together?: string
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: string | number
  nextStaffId?: number | string | null
  wfBaseMsg: WfBaseMsgPayload
  attachs: UploadedFileItem[]
}

/* ------------------------------------------------------------------ */
/* 外出申请（/busi/out，对照 OutApply.vue:500-592）                      */
/* ------------------------------------------------------------------ */

/** 外出申请业务实体（详情返回，扁平结构） */
export interface OutEntity {
  wfInstId?: number | string | null
  totalHours?: number | string | null
  outReason?: string
  beginDate?: number | string | null
  endDate?: number | string | null
  beginHour?: string
  endHour?: string
  applyMan?: number | string | null
  applyManName?: string
  orgName?: string
  applyDate?: number | string | null
  entId?: number | string | null
  finishState?: number | null
  createTime?: number | string | null
  finishTime?: number | string | null
}

/** 外出申请详情响应 */
export interface OutDetailResponse extends HrAttendanceDetailResponse, OutEntity {}

/** 外出申请保存/提交载荷（旧 getUploadData:573-592，扁平字段 + wfBaseMsg + attachs） */
export interface OutSaveSubmitPayload {
  totalHours: number | string | null
  outReason: string
  /** 毫秒时间戳（日期 + beginHour 合成） */
  beginDate: number | null
  /** 毫秒时间戳（日期 + endHour 合成） */
  endDate: number | null
  beginHour?: string
  endHour?: string
  importance?: string | number
  wfTitle?: string
  wfId?: number | string | null
  wfInstId?: number | string | null
  nextStaffId?: number | string | null
  applyMan?: number | string | null
  applyManName?: string
  orgName?: string
  /** 毫秒时间戳 */
  applyDate: number | null
  wfBaseMsg: WfBaseMsgPayload
  attachs: UploadedFileItem[]
}

/* ------------------------------------------------------------------ */
/* 加班申请（/busi/overtime，对照 WorkOvertime.vue:367-454）             */
/* ------------------------------------------------------------------ */

/** 加班申请业务实体（详情返回） */
export interface OvertimeEntity {
  wfInstId?: number | string | null
  beginTime?: number | string | null
  endTime?: number | string | null
  workHours?: number | string | null
  isHoliday?: string | number | null
  isHolidayName?: string
  workReason?: string
  applyDate?: number | string | null
  applyMan?: number | string | null
  applyManName?: string | null
  orgName?: string | null
  entId?: number | string | null
  finishState?: number | null
  createTime?: number | string | null
  finishTime?: number | string | null
}

/** 加班申请详情响应 */
export interface OvertimeDetailResponse extends HrAttendanceDetailResponse {
  overtime?: OvertimeEntity
}

/** 加班申请保存/提交载荷（旧 getUploadData:423-454，无附件） */
export interface OvertimeSaveSubmitPayload {
  overtime: {
    wfInstId?: number | string | null
    /** 毫秒时间戳 */
    beginTime: number | null
    /** 毫秒时间戳 */
    endTime: number | null
    workHours: number | string | null
    isHoliday: string | number | null
    workReason: string
    /** 毫秒时间戳 */
    applyDate: number | null
    applyMan?: number | string | null
  }
  wfBaseMsg: WfBaseMsgPayload
}

/* ------------------------------------------------------------------ */
/* 销假流程（/busi/resumptionFromLeave，对照 ResumptionFromLeave.vue:679-826） */
/* ------------------------------------------------------------------ */

/** 关联休假记录选项（旧 getRelevanceFlow:679-698） */
export interface HolidayRecordItem {
  /** 选项值：原休假流程 wfInstId */
  wfInstId?: number | string
  wfTitle?: string
  beginDate?: number | string | null
  endDate?: number | string | null
  beginHour?: string
  endHour?: string
  /** 休假类型（用于回填销假类别 type） */
  holidayType?: string | number | null
}

/** 销假业务实体（详情返回） */
export interface ResumptionFromLeaveEntity {
  wfInstId?: number | string | null
  wfCode?: string | null
  relevanceFlow?: number | string | null
  relevanceFlowName?: string | null
  beginDate?: number | string | null
  endDate?: number | string | null
  beginHour?: string
  endHour?: string
  totalDays?: number | string | null
  reason?: string
  type?: string | number | null
  typeName?: string | null
  applyDate?: number | string | null
  applyMan?: number | string | null
  applyManName?: string | null
  orgName?: string | null
  entId?: number | string | null
  finishState?: number | null
  createTime?: number | string | null
  finishTime?: number | string | null
}

/** 销假详情响应（附件键为旧拼写 attaches，见 ResumptionFromLeave.vue:751） */
export interface ResumptionFromLeaveDetailResponse extends HrAttendanceDetailResponse {
  resumptionFromLeave?: ResumptionFromLeaveEntity
}

/** 销假保存/提交载荷（旧 formInfoInit:718-753，附件键保留旧拼写 attaches） */
export interface ResumptionFromLeaveSaveSubmitPayload {
  resumptionFromLeave: {
    wfInstId?: number | string | null
    wfCode: 'ResumptionFromLeave'
    relevanceFlow: number | string | null
    /** 毫秒时间戳 */
    beginDate: number | null
    /** 毫秒时间戳 */
    endDate: number | null
    beginHour: string
    endHour: string
    totalDays: number | string | null
    reason: string
    type: string | number | null
    /** 毫秒时间戳 */
    applyDate: number | null
  }
  wfBaseMsg: WfBaseMsgPayload
  attaches: UploadedFileItem[]
}

/* ------------------------------------------------------------------ */
/* 提前返岗（/busi/returnToWorkEarly，对照 ReturnToWorkEarlyApply.vue:680-755） */
/* ------------------------------------------------------------------ */

/** 可关联的外出/出差流程项（旧 getRelevanceFlowByOut/Trip 返回元素） */
export interface ReturnEarlyRelevanceFlowItem {
  wfInstId?: number | string
  wfTitle?: string
  beginDate?: number | string | null
  endDate?: number | string | null
}

/** 提前返岗业务实体（详情返回，旧键名 returnToWorkEarlyExtend） */
export interface ReturnToWorkEarlyEntity {
  wfInstId?: number | string | null
  wfCode?: string | null
  relevanceFlow?: number | string | null
  relevanceFlowTitle?: string
  relevanceFlowType?: number | string | null
  relevanceFlowTypeName?: string
  returnToWorkEarlyDate?: number | string | null
  returnToWorkEarlyHour?: string
  actualTimeOnOutOrTrip?: number | string | null
  reason?: string
  applyDate?: number | string | null
  applyMan?: number | string | null
  applyManName?: string
  orgName?: string
  applyOrg?: number | string | null
  isHide?: string | number | null
  entId?: number | string | null
  finishState?: number | null
  createTime?: number | string | null
  finishTime?: number | string | null
}

/** 提前返岗详情响应（附件键为旧拼写 attaches，见 ReturnToWorkEarlyApply.vue:711） */
export interface ReturnToWorkEarlyDetailResponse extends HrAttendanceDetailResponse {
  returnToWorkEarlyExtend?: ReturnToWorkEarlyEntity
}

/** 提前返岗保存/提交载荷（旧 getUploadData:726-755） */
export interface ReturnToWorkEarlySaveSubmitPayload {
  wfBaseMsg: WfBaseMsgPayload
  returnToWorkEarlyExtend: {
    wfInstId?: number | string | null
    wfId?: number | string | null
    wfTitle?: string
    importance?: string | number
    nextStaffId?: number | string | null
    applyMan?: number | string | null
    applyManName?: string
    orgName?: string
    relevanceFlow: number | string | null
    relevanceFlowTitle?: string
    relevanceFlowType: number | string | null
    relevanceFlowTypeName?: string
    /** 毫秒时间戳（日期 + returnToWorkEarlyHour 合成） */
    returnToWorkEarlyDate: number | null
    returnToWorkEarlyHour: string
    actualTimeOnOutOrTrip: number | string | null
    reason: string
    /** 毫秒时间戳 */
    applyDate: number | null
    wfCode: 'returnToWorkEarlyApply'
    applyOrg?: number | string
    isHide?: string | number
  }
  attaches: UploadedFileItem[]
}
