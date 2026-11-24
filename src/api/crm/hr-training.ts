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
import type { OaEmptyResult, PageResult } from '@/types/api'
import type { HrSavedId } from './hr-staff'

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

/**
 * 分页查询培训安排：POST /staff/train/page（StaffTrainPlanController.java:119-123）
 * @backend-debt(BD-001) 可空组织人 ID 与日期列序列化为空串 ""
 * @backend-debt(BD-005) 入参采用弱类型 Map<String, String> 手工分页
 * @backend-debt(BD-006) 纯只读列表查询误用 POST 动词
 * @backend-debt(BD-505) 读接口无权限注解，且与培训记录表缺少外键关联
 */
export function pageTrainPlanApi(
  params?: TrainPlanQueryParams
): Promise<PageResult<TrainPlanItem>> {
  return http.post<PageResult<TrainPlanItem>>('/staff/train/page', params)
}

/**
 * 新增培训安排：POST /staff/train/save（StaffTrainPlanController.java:45-56，返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 新增安排返回无参空串（与培训记录新增返回 seqId 不一致）
 * @backend-debt(BD-505) 直绑 DefStaffTrainPlan 实体允许外传 entId 覆盖，且把 staffId 覆写为登录人 userId
 * @security-debt(SEC-503) 实体 Mass Assignment 风险
 */
export function saveTrainPlanApi(data: TrainPlanSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/train/save', data)
}

/**
 * 修改培训安排：POST /staff/train/update（StaffTrainPlanController.java:64-69）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-505) 直绑实体且无 seqId 判空与 entId 归属校验
 * @security-debt(SEC-503) 实体 Mass Assignment 与跨租户更新隐患
 */
export function updateTrainPlanApi(data: TrainPlanSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/train/update', data)
}

/**
 * 删除培训安排：GET /staff/train/delete（StaffTrainPlanController.java:76-83）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 物理硬删除误用 GET 动词
 * @backend-debt(BD-505) 按 seqId 直接物理硬删且无 entId 归属校验（同类 deleteBatch 更误用 GET+@RequestBody）
 */
export function deleteTrainPlanApi(seqId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/train/delete', { seqId })
}

/**
 * 分页查询培训记录：POST /staff/trainrecord/page（StaffTrainRecordController.java:123-129）
 * @backend-debt(BD-001) 可空日期列序列化为空串 ""
 * @backend-debt(BD-005) 暴露框架底层 BaseQuery 动态查询构造器，空 filter 触发 NPE
 * @backend-debt(BD-006) 纯只读分页误用 POST 动词
 * @backend-debt(BD-505) 培训记录表缺失 trainPlanId 外键，联动只能依赖 trainName 精确匹配（LI-094）
 * @security-debt(SEC-502) 零权限注解且全仓唯一直绑 @RequestBody BaseQuery，可操控任意动态排序/查询条件
 */
export function pageTrainRecordApi(
  params?: TrainRecordQueryParams
): Promise<PageResult<TrainRecordItem>> {
  return http.post<PageResult<TrainRecordItem>>('/staff/trainrecord/page', params)
}

/**
 * 新增培训记录：POST /staff/trainrecord/save（StaffTrainRecordController.java:45-58）
 * @backend-debt(BD-004) 返回 64 位雪花主键裸 Long
 * @backend-debt(BD-505) 直绑 StmStaffTrainRecord 实体，仅 entId 为空时才回填当前租户
 * @security-debt(SEC-502) 零权限注解且允许外传 entId 跨企业污染培训台账
 */
export function saveTrainRecordApi(data: TrainRecordSavePayload): Promise<HrSavedId> {
  return http.post<HrSavedId>('/staff/trainrecord/save', data)
}

/**
 * 修改培训记录：POST /staff/trainrecord/update（StaffTrainRecordController.java:98-105）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-505) 直绑实体修改且未校验原记录归属当前 entId
 * @security-debt(SEC-502) 零权限注解，任意员工可跨租户篡改他人培训记录
 */
export function updateTrainRecordApi(data: TrainRecordSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/trainrecord/update', data)
}

/**
 * 删除培训记录：GET /staff/trainrecord/delete（StaffTrainRecordController.java:67-73）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 物理硬删除误用 GET 动词
 * @backend-debt(BD-505) 按 seqId 直接物理硬删且无 entId 归属核验
 * @security-debt(SEC-502) 零权限注解，任意登录员工可凭 seqId 物理删除培训记录
 */
export function deleteTrainRecordApi(seqId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/trainrecord/delete', { seqId })
}
