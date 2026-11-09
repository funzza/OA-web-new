/**
 * 培训管理纯函数（T-0022：/crm/training）
 * 提交载荷组装：日期统一转 epoch 毫秒。
 * 依据：旧 Training.vue:438-439（安排）、:569-571（记录）在保存前执行
 * `new Date(value).getTime()`；后端 DefStaffTrainPlan/StmStaffTrainRecord 的
 * beginDate/endDate 均为 java.util.Date，且全局 Jackson 日期格式固定为
 * yyyy-MM-dd HH:mm:ss（WebMvcConfigurer/Jackson2Object），
 * 故直接传 "YYYY-MM-DD" 字符串会 Unparseable date → HTTP 400。
 */

import type { TrainPlanFormModel, TrainRecordFormModel } from '../types'
import { toTimestamp } from './crmHrPure'
import type { TrainPlanSavePayload, TrainRecordSavePayload } from '@/api/crm/hr'

/** 组装培训安排保存载荷（日期转毫秒） */
export function buildTrainPlanPayload(form: TrainPlanFormModel): TrainPlanSavePayload {
  return {
    seqId: form.seqId,
    trainName: form.trainName,
    orgMan: form.orgMan,
    beginDate: toTimestamp(form.beginDate),
    endDate: toTimestamp(form.endDate)
  }
}

/** 组装培训记录保存载荷（日期转毫秒） */
export function buildTrainRecordPayload(form: TrainRecordFormModel): TrainRecordSavePayload {
  return {
    seqId: form.seqId,
    trainName: form.trainName,
    beginDate: toTimestamp(form.beginDate),
    endDate: toTimestamp(form.endDate),
    checkResult: form.checkResult,
    appraisalResult: form.appraisalResult
  }
}
