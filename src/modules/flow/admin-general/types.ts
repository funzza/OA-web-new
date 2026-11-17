/**
 * 行政后勤流程表单业务类型与共享常量（任务卡 T-0050）
 * 覆盖用车申请、车辆调配申请、办公用品领取、采购申请、请款单申请、入退宿申请 6 条流程表单。
 * 表单模型字段与旧前端 form 键集逐一对应（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - UseCarApply.vue:217-327、CarSpotting.vue:315-441
 * - OfficeToolApply.vue:219-259、PurchaseApply.vue:263-327
 * - FinancialInvitationApply.vue:370-498、StateOutApply.vue:240-315
 * 说明：本文件为主 Agent 建卡时冻结的共享类型，各分片 Subagent 只读；
 * 分片特有类型（如明细行扩展态）在各分片自有文件中定义。
 */

import type { UploadedFileItem } from '@/api/file'

/* ------------------------------------------------------------------ */
/* 一、表单数据模型（键集与旧 form 一一对应，提交载荷按模型显式组装）        */
/* ------------------------------------------------------------------ */

/** 用车申请表单模型（旧 UseCarApply.vue:217-327） */
export interface UseCarFormModel {
  wfInstId: number | string | null
  wfId: number | string | null
  wfTitle: string
  importance: string
  nextStaffId: number | string | null
  carId: string | number
  carNo: string
  useType: string | number
  useTypeName: string
  destination: string
  beginTime: string
  expectBackTime: string
  endTime: string
  beginMiles: string | number
  endMiles: string | number
  miles: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  useReason: string
}

/** 车辆调配申请表单模型（旧 CarSpotting.vue:315-441） */
export interface CarSpottingFormModel {
  nextStaffId: number | string | null
  wfInstId: number | string | null
  wfId: number | string | null
  wfTitle: string
  importance: string
  isHide: string
  applyManName: string
  applyMan: string | number
  applyDate: string
  orgName: string
  borrower: string
  recipient: string
  original: string | number
  originalName: string
  originalCompany: string
  originalProject: string
  originalProjectId: string | number
  handoverTime: string
  destination: string | number
  destinationName: string
  destinationCompany: string
  destinationProject: string
  destinationProjectId: string | number
  licensePlate: string
  annualInspectionTime: string
  durationInsurance: string
  violationNumber: string | number
  remark: string
}

/** 办公用品领取表单模型（旧 OfficeToolApply.vue:219-259） */
export interface OfficeToolFormModel {
  nextStaffId: number | string | null
  wfInstId: number | string | null
  wfId: number | string | null
  wfTitle: string
  importance: string
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
}

/** 采购申请表单模型（旧 PurchaseApply.vue:263-327） */
export interface PurchaseFormModel {
  nextStaffId: number | string | null
  projectId: string | number
  wfInstId: number | string | null
  attachs: UploadedFileItem[]
  wfId: number | string | null
  wfTitle: string
  isProject: string | number
  isProjectName: string
  projectName: string
  reason: string
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
  totalMoney: number | string
}

/** 请款单申请表单模型（旧 FinancialInvitationApply.vue:370-498） */
export interface FinPayFormModel {
  nextStaffId: number | string | null
  wfInstId: number | string | null
  wfId: number | string | null
  attachs: UploadedFileItem[]
  wfTitle: string
  importance: string
  applyMan: string | number
  applyManName: string
  applyDate: string
  projectName: string
  projectId: string | number
  projectCode: string
  depositDisplay: string | number
  transferAmount: string | number
  orgname: string
  outBank: string
  outName: string
  outAccount: string
  jbName: string
  zzinfo: string
  remark: string
  zzremark: string
  contant: string | string[]
  depositDesc: string
  depositType: string
}

/** 入退宿申请表单模型（旧 StateOutApply.vue:240-315） */
export interface StayFormModel {
  nextStaffId: number | string | null
  wfInstId: number | string | null
  wfId: number | string | null
  wfTitle: string
  stayPerson: string
  sex: string | number
  sexName: string
  stayNumber: string
  inOutStayName: string
  inOutStay: string | number
  isContinue: string | number
  isContinueName: string
  remark: string
  phone: string
  applyManName: string
  applyMan: string | number
  applyDate: string
  orgName: string
}

/* ------------------------------------------------------------------ */
/* 二、共享选项常量（与旧前端下拉 options 逐字一致）                       */
/* ------------------------------------------------------------------ */

/** 车辆所在地/调配目的地选项（旧 CarSpotting.vue:443-448） */
export const CAR_LOCATION_OPTIONS: ReadonlyArray<{ label: string; value: string | number }> = [
  { label: '公司总部', value: 1 },
  { label: '分公司', value: 2 },
  { label: '项目部', value: 3 }
]

/** 性别选项（旧 StateOutApply.vue:71-74） */
export const STAY_SEX_OPTIONS: ReadonlyArray<{ label: string; value: string | number }> = [
  { label: '男', value: '1' },
  { label: '女', value: '0' }
]

/** 入退住选项（旧 StateOutApply.vue:91-94） */
export const IN_OUT_STAY_OPTIONS: ReadonlyArray<{ label: string; value: string | number }> = [
  { label: '入宿', value: '1' },
  { label: '退宿', value: '0' }
]

/** 是否长期入住选项（旧 StateOutApply.vue:111-114） */
export const IS_CONTINUE_OPTIONS: ReadonlyArray<{ label: string; value: string | number }> = [
  { label: '是', value: '1' },
  { label: '否', value: '0' }
]

/** 是否与项目关联选项（旧 PurchaseApply.vue:70-73） */
export const YES_NO_OPTIONS: ReadonlyArray<{ label: string; value: string | number }> = [
  { label: '是', value: '1' },
  { label: '否', value: '0' }
]

/** 请款单附件类型（旧 FinancialInvitationApply.vue:198-291，attachType 1~5） */
export const FIN_PAY_ATTACH_TYPES: ReadonlyArray<{ type: number; label: string }> = [
  { type: 1, label: '资金申请单' },
  { type: 2, label: '合作方签字扫描件' },
  { type: 3, label: '合作方签字照片' },
  { type: 4, label: '小视频' },
  { type: 5, label: '附件上传' }
]

/** 请款单业务流程编码（旧 CarSpotting.vue:824 / StateOutApply.vue:527 同族约定） */
export const WF_CODE_CAR_SPOTTING = 'carSpotting'
export const WF_CODE_STATE_OUT_APPLY = 'stateOutApply'

/** 请款单调用 dapay 接口所需的保证金类型（旧 FinancialInvitationApply.vue:507-513） */
export const FIN_PAY_DEPOSIT_TYPE = '4'
