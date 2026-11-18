/**
 * 培训管理接口（人事档案域：/crm/training）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/crm/training/Training.vue（左栏培训安排 + 右栏培训记录）
 * 后端对照：StaffTrainPlanController.java（/staff/train）、StaffTrainRecordController.java（/staff/trainrecord）
 * 接口契约零改动：培训记录分页在旧 { pageNo, pageSize } 基础上按 LI-094 增加 filter.trainName 联动过滤
 * （后端 BaseQuery.filter → AbstractService.findByQuery 动态条件，记录表无 trainId 列，只能按名称关联）。
 *
 * 字段来源（T-0064 三方穿透核对，逐字段对齐）：
 * - DefStaffTrainPlan.java:12-49（seqId/staffId/entId/trainName/orgMan/beginDate/endDate）
 * - StaffTrainPlanDto.java:11-12（extends DefStaffTrainPlan + orgManName 组织人名称）
 * - DefStaffTrainPlanMapper.xml:8-22（BaseResultMap 列映射 + baseSql left join def_staff_base 取 orgManName）
 * - StmStaffTrainRecord.java:12-67（seqId/staffId/entId/trainName/beginDate/endDate/checkResult/appraisalResult/createTime/createMan）
 * - StmStaffTrainRecordMapper.xml:8-18（BaseResultMap 列映射）
 * - AbstractService.findByQuery:259-270（filter 逐项 andEqualTo，键为实体属性名，如 trainName → train_name）
 * - StaffTrainRecordController.page:124-125（@RequestBody BaseQuery，另注入 entId，前端只传 trainName）
 * 注意后端全局 Jackson2Object 将 null 序列化为 ""：主键/ID/日期字段一律声明 number | string 联合，
 * 消费侧必须显式判空（见 modules/crm-hr/composables/trainingPure.toFormIdValue），严禁裸 Number("") 变 0。
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/** 培训安排分页行（后端 StaffTrainPlanDto = DefStaffTrainPlan + join 的 orgManName） */
export interface TrainPlanItem {
  /** 主键ID（后端 seq_id BIGINT；Jackson null->"" 时可能是空串） */
  seqId: number | string
  /** 员工ID（保存时后端 setStaffId(getUserId()) 覆盖，前端不传） */
  staffId?: number | string
  /** 所属企业/顶级机构ID（保存时后端兜底 setEntId(getEntId())） */
  entId?: number | string
  trainName?: string
  /** 组织人员工ID（后端 org_man BIGINT，可空） */
  orgMan?: number | string
  /** 组织人名称（baseSql join def_staff_base.staff_name） */
  orgManName?: string
  /** 开始时间（后端 java.util.Date，全局 Jackson 格式 yyyy-MM-dd HH:mm:ss） */
  beginDate?: number | string
  /** 结束时间（同上） */
  endDate?: number | string
}

/** 培训安排分页参数（旧 Training.vue:486-489 仅 pageSize/pageNo；后端 page 收 Map<String,String>） */
export interface TrainPlanQueryParams {
  pageNo?: number
  pageSize?: number
}

/** 培训安排新增/修改请求体（旧 Training.vue:433-439 展平值，日期转毫秒） */
export interface TrainPlanSavePayload {
  seqId?: number | string
  trainName?: string
  orgMan?: number | string
  beginDate?: number | string
  endDate?: number | string
}

/** 培训记录分页行（后端 StmStaffTrainRecord） */
export interface TrainRecordItem {
  /** 主键ID（后端 seq_id BIGINT） */
  seqId: number | string
  /** 员工ID（保存时后端 setStaffId(getUserId()) 覆盖，前端不传） */
  staffId?: number | string
  /** 所属企业/顶级机构ID（后端兜底 setEntId(getEntId())） */
  entId?: number | string
  trainName?: string
  /** 开始日期（后端 begin_date DATE） */
  beginDate?: number | string
  /** 结束日期（后端 end_date DATE） */
  endDate?: number | string
  /** 考核情况（后端 check_result VARCHAR） */
  checkResult?: string
  /** 考评情况（后端 appraisal_result VARCHAR） */
  appraisalResult?: string
  /** 创建时间（后端 save 时 setCreateTime(new Date())，前端不传） */
  createTime?: number | string
  /** 创建人（后端 save 时 setCreateMan(getUserId())，前端不传） */
  createMan?: number | string
}

/**
 * 培训记录分页参数
 * 后端为 BaseQuery（filter/like/sort/ins + pageNo/pageSize），LI-094 联动按 trainName 过滤
 * （filter 键为实体属性名，AbstractService.findByQuery:267 andEqualTo 精确匹配）
 */
export interface TrainRecordQueryParams {
  pageNo?: number
  pageSize?: number
  filter?: { trainName?: string }
}

/** 培训记录新增/修改请求体（旧 Training.vue:565-571 展平值，日期转毫秒） */
export interface TrainRecordSavePayload {
  seqId?: number | string
  trainName?: string
  beginDate?: number | string
  endDate?: number | string
  checkResult?: string
  appraisalResult?: string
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
