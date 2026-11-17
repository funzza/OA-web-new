/**
 * 车辆类流程表单纯函数（用车申请 + 车辆调配申请，任务卡 T-0050 分片 A）
 * 复刻旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - UseCarApply.vue:340-368（日期联动 watch）、:554-589（initformInfo 载荷）、:603-629（onSubmit 校验链）
 * - CarSpotting.vue:815-852（initformInfo 载荷）、:920-983（checkForm 提交校验）
 * 载荷组装与校验收敛为纯函数供 composable 调用与单测覆盖（AGENTS.md §6 逻辑与视图分离）；
 * 接口契约零改动：键名、键集与旧页面逐字一致（含看似冗余参数原样保留）。
 */

import type {
  CanUseCarItem,
  CarSpottingEntity,
  CarSpottingSaveSubmitPayload,
  UseCarEntity,
  UseCarSaveSubmitPayload
} from '@/api/flow/admin-general'
import type { UploadedFileItem } from '@/api/file'
import type { CarSpottingFormModel, UseCarFormModel } from '../types'
import { WF_CODE_CAR_SPOTTING } from '../types'
import {
  buildCarSpottingWfTitle,
  isEmptyValue,
  isPositiveValue,
  toTimestampMs
} from '../utils/adminGeneralPure'

/* ------------------------------------------------------------------ */
/* 一、用车申请（旧 UseCarApply.vue）                                    */
/* ------------------------------------------------------------------ */

/** 创建用车申请初始表单模型 */
export function createInitialUseCarForm(
  wfInstId: number | string | null = null,
  wfId: number | string | null = null
): UseCarFormModel {
  return {
    wfInstId,
    wfId,
    wfTitle: '',
    importance: '1',
    nextStaffId: null,
    carId: '',
    carNo: '',
    useType: '',
    useTypeName: '',
    destination: '',
    beginTime: '',
    expectBackTime: '',
    endTime: '',
    beginMiles: '',
    endMiles: '',
    miles: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    useReason: ''
  }
}

/** 创建车辆调配申请初始表单模型 */
export function createInitialCarSpottingForm(
  wfInstId: number | string | null = null,
  wfId: number | string | null = null
): CarSpottingFormModel {
  return {
    nextStaffId: null,
    wfInstId,
    wfId,
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyManName: '',
    applyMan: '',
    applyDate: '',
    orgName: '',
    borrower: '',
    recipient: '',
    original: '',
    originalName: '',
    originalCompany: '',
    originalProject: '',
    originalProjectId: '',
    handoverTime: '',
    destination: '',
    destinationName: '',
    destinationCompany: '',
    destinationProject: '',
    destinationProjectId: '',
    licensePlate: '',
    annualInspectionTime: '',
    durationInsurance: '',
    violationNumber: '',
    remark: ''
  }
}

/**
 * 出发时间与（实际）返回时间联动校验（旧 UseCarApply.vue:341-350）
 * 注意：旧代码比较对象为 endTime（实际返回时间）而文案写“预计返回时间”，
 * 属旧代码文案错位，此处保真复刻，另行登记 legacy-issues 候选。
 */
export function checkUseCarBeginTimeLink(beginTime: unknown, endTime: unknown): string | null {
  if (isEmptyValue(beginTime) || isEmptyValue(endTime)) return null
  if (toTimestampMs(beginTime) > toTimestampMs(endTime)) return '开始时间不能晚于预计返回时间'
  return null
}

/** 实际返回时间与出发时间联动校验（旧 UseCarApply.vue:351-359） */
export function checkUseCarEndTimeLink(beginTime: unknown, endTime: unknown): string | null {
  if (isEmptyValue(beginTime) || isEmptyValue(endTime)) return null
  if (toTimestampMs(beginTime) > toTimestampMs(endTime)) return '返回时间不能早于开始时间'
  return null
}

/** 预计返回时间与出发时间联动校验（旧 UseCarApply.vue:360-368） */
export function checkUseCarExpectBackTimeLink(
  beginTime: unknown,
  expectBackTime: unknown
): string | null {
  if (isEmptyValue(beginTime) || isEmptyValue(expectBackTime)) return null
  if (toTimestampMs(expectBackTime) < toTimestampMs(beginTime))
    return '预计返回时间不能早于开始时间'
  return null
}

/**
 * 用车申请提交校验（旧 UseCarApply.vue:603-629 onSubmit + validator.js validateForm）
 * 旧 validateForm 按 form 声明序取首个失败字段（validator.js:486-488），带规则的字段序为：
 * wfTitle(恒非空) → useType → destination → beginTime → expectBackTime →
 * beginMiles → endMiles → miles → useReason；此处逐字复刻该顺序，
 * 里程三项非空时按旧 is_positive 语义校验（validator.js:84-86）。
 */
export function validateUseCarForm(form: UseCarFormModel): string | null {
  if (isEmptyValue(form.useType)) return '请选择申请用途'
  if (isEmptyValue(form.destination)) return '目的地不能为空'
  if (isEmptyValue(form.beginTime)) return '请选择出发时间'
  if (isEmptyValue(form.expectBackTime)) return '请选择预计返回时间'
  if (!isEmptyValue(form.beginMiles) && !isPositiveValue(form.beginMiles)) {
    return '外出公里数必须为有效数字'
  }
  if (!isEmptyValue(form.endMiles) && !isPositiveValue(form.endMiles)) {
    return '返回公里数必须为有效数字'
  }
  if (!isEmptyValue(form.miles) && !isPositiveValue(form.miles)) {
    return '实际用车公里数必须为有效数字'
  }
  if (isEmptyValue(form.useReason)) return '用车事由不能为空'
  return null
}

/**
 * 用车申请保存/提交载荷（旧 UseCarApply.vue:554-589 initformInfo，接口契约零改动）
 * carUse = 模型去掉 applyManName/applyDate 的全部键；三个日期转毫秒时间戳；
 * 提交时按 carId 从车辆列表匹配回填 carNo（旧 :565-569，松比较保真）。
 */
export function buildUseCarPayload(
  form: UseCarFormModel,
  carList: ReadonlyArray<CanUseCarItem>,
  nextStaffId?: number | string | null
): UseCarSaveSubmitPayload {
  const carUse: UseCarEntity = {
    wfInstId: form.wfInstId,
    wfId: form.wfId,
    wfTitle: form.wfTitle,
    importance: form.importance,
    nextStaffId: nextStaffId ?? form.nextStaffId ?? null,
    carId: form.carId,
    carNo: form.carNo,
    useType: form.useType,
    useTypeName: form.useTypeName,
    destination: form.destination,
    beginTime: toTimestampMs(form.beginTime),
    expectBackTime: toTimestampMs(form.expectBackTime),
    endTime: toTimestampMs(form.endTime),
    beginMiles: form.beginMiles,
    endMiles: form.endMiles,
    miles: form.miles,
    applyMan: form.applyMan,
    useReason: form.useReason
  }

  // 旧 UseCarApply.vue:565-569：carId 命中车辆列表时回填 carNo（JS 松比较保真）
  const selectedCarId: unknown = carUse.carId
  const matchedCar = carList.find((item) => (item.carId as unknown) == selectedCarId)
  if (matchedCar && matchedCar.carNo !== undefined) {
    carUse.carNo = matchedCar.carNo
  }

  return {
    carUse,
    wfBaseMsg: {
      wfInstId: carUse.wfInstId ?? undefined,
      wfId: carUse.wfId ?? undefined,
      wfTitle: carUse.wfTitle,
      importance: carUse.importance,
      nextStaffId: carUse.nextStaffId
    }
  }
}

/* ------------------------------------------------------------------ */
/* 二、车辆调配申请（旧 CarSpotting.vue）                                 */
/* ------------------------------------------------------------------ */

/**
 * 车辆调配申请提交校验（旧 CarSpotting.vue:920-983 checkForm，13 步顺序与文案逐条复刻）
 * 旧代码用 `=== ''`（日期另加 `=== undefined`）判空；新实现统一走 isEmptyValue 空值口径，
 * 以兼容 el-date-picker 清空后置 null 与后端返 null 的差异（旧写法会漏检 null）。
 */
export function validateCarSpottingForm(form: CarSpottingFormModel): string | null {
  if (isEmptyValue(form.borrower)) return '请填写借用人！'
  if (isEmptyValue(form.recipient)) return '请填写接收人！'
  if (isEmptyValue(form.original)) return '请选择车辆原所在地！'
  if (String(form.original) === '2' && isEmptyValue(form.originalCompany)) {
    return '请选择车辆原所在分公司！'
  }
  if (String(form.original) === '3' && isEmptyValue(form.originalProject)) {
    return '请选择车辆原所在项目部！'
  }
  if (isEmptyValue(form.destination)) return '请选择车辆调配目的地！'
  if (String(form.destination) === '2' && isEmptyValue(form.destinationCompany)) {
    return '请选择车辆调配分公司！'
  }
  if (String(form.destination) === '3' && isEmptyValue(form.destinationProject)) {
    return '请选择车辆调配项目部！'
  }
  if (isEmptyValue(form.handoverTime)) return '请填写交接时间！'
  if (isEmptyValue(form.licensePlate)) return '请填写车牌号！'
  if (isEmptyValue(form.annualInspectionTime)) return '请填写车辆年检时间！'
  if (isEmptyValue(form.durationInsurance)) return '请填写车辆保险到期时间！'
  if (isEmptyValue(form.remark)) return '请填写借调事由！'
  return null
}

/**
 * 车辆调配申请保存/提交载荷（旧 CarSpotting.vue:815-852 initformInfo，接口契约零改动）
 * carSpottingExtend = 模型全部键（删 applyDate）+ wfCode='carSpotting'，三个日期转毫秒时间戳；
 * wfBaseMsg.wfTitle 取生成式 defWfTitle（旧 :506-508，取申请人姓名而非当前用户）；
 * attaches 为载荷顶层键（旧 :849）。
 */
export function buildCarSpottingPayload(
  form: CarSpottingFormModel,
  attaches: UploadedFileItem[],
  nextStaffId?: number | string | null
): CarSpottingSaveSubmitPayload {
  const resolvedNextStaffId = nextStaffId ?? form.nextStaffId ?? null

  const carSpottingExtend: CarSpottingEntity = {
    nextStaffId: resolvedNextStaffId,
    wfInstId: form.wfInstId,
    wfId: form.wfId,
    wfTitle: form.wfTitle,
    importance: form.importance,
    isHide: form.isHide,
    applyManName: form.applyManName,
    applyMan: form.applyMan,
    orgName: form.orgName,
    borrower: form.borrower,
    recipient: form.recipient,
    original: form.original,
    originalName: form.originalName,
    originalCompany: form.originalCompany,
    originalProject: form.originalProject,
    originalProjectId: form.originalProjectId,
    handoverTime: toTimestampMs(form.handoverTime),
    destination: form.destination,
    destinationName: form.destinationName,
    destinationCompany: form.destinationCompany,
    destinationProject: form.destinationProject,
    destinationProjectId: form.destinationProjectId,
    licensePlate: form.licensePlate,
    annualInspectionTime: toTimestampMs(form.annualInspectionTime),
    durationInsurance: toTimestampMs(form.durationInsurance),
    violationNumber: form.violationNumber,
    remark: form.remark,
    wfCode: WF_CODE_CAR_SPOTTING
  }

  return {
    carSpottingExtend,
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: buildCarSpottingWfTitle(form.applyManName),
      importance: form.importance,
      isHide: form.isHide,
      nextStaffId: resolvedNextStaffId
    },
    attaches
  }
}
