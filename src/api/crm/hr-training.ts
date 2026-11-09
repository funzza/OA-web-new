/**
 * 培训管理接口（人事档案域：/crm/training）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/crm/training/Training.vue（左栏培训安排 + 右栏培训记录）
 * 后端对照：StaffTrainPlanController.java（/staff/train）、StaffTrainRecordController.java（/staff/trainrecord）
 * 接口契约零改动：培训记录分页在旧 { pageNo, pageSize } 基础上按 LI-094 增加 filter.trainName 联动过滤
 *（后端 BaseQuery.filter → AbstractService.findByQuery 动态条件，记录表无 trainId 列，只能按名称关联）。
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/** 培训安排分页行（后端 DefStaffTrainPlan + join 的 orgManName） */
export interface TrainPlanItem {
  seqId: number | string
  trainName?: string
  orgMan?: number | string
  orgManName?: string
  beginDate?: number | string
  endDate?: number | string
  [key: string]: unknown
}

/** 培训安排分页参数（旧 Training.vue:488-489 仅 pageSize/pageNo） */
export interface TrainPlanQueryParams {
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 培训安排新增/修改请求体（旧 Training.vue:433-439 展平值，日期转毫秒） */
export interface TrainPlanSavePayload {
  seqId?: number | string
  trainName?: string
  orgMan?: number | string
  beginDate?: number | string
  endDate?: number | string
  [key: string]: unknown
}

/** 培训记录分页行（后端 StmStaffTrainRecord） */
export interface TrainRecordItem {
  seqId: number | string
  trainName?: string
  beginDate?: number | string
  endDate?: number | string
  checkResult?: string
  appraisalResult?: string
  [key: string]: unknown
}

/**
 * 培训记录分页参数
 * 后端为 BaseQuery（filter/like/sort/ins + pageNo/pageSize），LI-094 联动按 trainName 过滤
 */
export interface TrainRecordQueryParams {
  pageNo?: number
  pageSize?: number
  filter?: { trainName?: string; [key: string]: unknown }
  [key: string]: unknown
}

/** 培训记录新增/修改请求体（旧 Training.vue:565-571 展平值，日期转毫秒） */
export interface TrainRecordSavePayload {
  seqId?: number | string
  trainName?: string
  beginDate?: number | string
  endDate?: number | string
  checkResult?: string
  appraisalResult?: string
  [key: string]: unknown
}

/** 分页查询培训安排：POST /staff/train/page */
export function pageTrainPlanApi(
  params?: TrainPlanQueryParams
): Promise<PageResult<TrainPlanItem>> {
  return http.post<PageResult<TrainPlanItem>>('/staff/train/page', params)
}

/** 新增培训安排：POST /staff/train/save */
export function saveTrainPlanApi(data: TrainPlanSavePayload): Promise<unknown> {
  return http.post('/staff/train/save', data)
}

/** 修改培训安排：POST /staff/train/update */
export function updateTrainPlanApi(data: TrainPlanSavePayload): Promise<unknown> {
  return http.post('/staff/train/update', data)
}

/** 删除培训安排：GET /staff/train/delete */
export function deleteTrainPlanApi(seqId: number | string): Promise<unknown> {
  return http.get('/staff/train/delete', { seqId })
}

/** 分页查询培训记录：POST /staff/trainrecord/page */
export function pageTrainRecordApi(
  params?: TrainRecordQueryParams
): Promise<PageResult<TrainRecordItem>> {
  return http.post<PageResult<TrainRecordItem>>('/staff/trainrecord/page', params)
}

/** 新增培训记录：POST /staff/trainrecord/save */
export function saveTrainRecordApi(data: TrainRecordSavePayload): Promise<unknown> {
  return http.post('/staff/trainrecord/save', data)
}

/** 修改培训记录：POST /staff/trainrecord/update */
export function updateTrainRecordApi(data: TrainRecordSavePayload): Promise<unknown> {
  return http.post('/staff/trainrecord/update', data)
}

/** 删除培训记录：GET /staff/trainrecord/delete */
export function deleteTrainRecordApi(seqId: number | string): Promise<unknown> {
  return http.get('/staff/trainrecord/delete', { seqId })
}
