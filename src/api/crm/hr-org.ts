/**
 * 组织职务接口（人事档案域：员工状态 / 职务类型 / 职务 / 岗位）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/crm/state/StaffState.vue（/crm/staffstate）
 * - src/views/crm/duty_manage/Duty.vue（/crm/duty）
 * - src/views/crm/post_manage/Post.vue（/crm/post）
 * 后端对照（字段逐项核对，严禁瞎编）：
 * - StaffStateController.java（/staff/state）+ domain/DefStaffState.java
 * - PostController.java（/staff/post）+ domain/DefPostCate.java、domain/DefPostInfo.java、dto/PostExtend.java
 * - StationController.java（/staff/station）+ domain/DefStationInfo.java、dto/StationExtend.java
 * - resources/mapper/staff/DefStaffStateMapper.xml、DefPostCateMapper.xml、DefPostInfoMapper.xml、DefStationInfoMapper.xml
 * 接口契约零改动：含 deleteCate 的裸 Long body、delete/enableBatch 等裸 id 数组 body 形态。
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import type { HrSavedId } from './hr-staff'

/* ------------------------------------------------------------------ */
/* 员工状态 /staff/state                                                */
/* ------------------------------------------------------------------ */

/** 员工状态分页行（后端 DefStaffState，全字段真实声明） */
export interface StaffStateItem {
  stateId: number | string
  entId?: number | string
  stateName?: string
  /** 是否禁用账号 1 是 0 否 */
  isDisable?: number | string
  remark?: string
  sort?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 员工状态分页查询参数（旧 StaffState.vue:172-177 filter 恒为空串 + 分页；
 * 后端 page 为 @RequestParam Map，六参恒传）
 */
export interface StaffStateQueryParams {
  pageNo?: number
  pageSize?: number
  entId?: number | string
  state?: number | string
  deleteMark?: number | string
  stateName?: string
}

/** 员工状态新增/修改请求体（旧 StaffState.vue:437-443 展平值，布尔转 1/0；state/isDisable 提交为数字） */
export interface StaffStateSavePayload {
  stateId?: number | string
  entId?: number | string
  stateName?: string
  state?: number
  isDisable?: number
  remark?: string
  sort?: number | string
}

/**
 * 分页查询员工状态：GET /staff/state/page（StaffStateController.java:47-50）
 * @backend-debt(BD-001) 可空字段经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-005) 入参为弱类型 Map<String, String> 手工解析分页参数
 * @backend-debt(BD-502) 读接口无权限注解，供人员表单下拉与台账管理复用
 */
export function pageStaffStateApi(
  params?: StaffStateQueryParams
): Promise<PageResult<StaffStateItem>> {
  return http.get<PageResult<StaffStateItem>>('/staff/state/page', params)
}

/**
 * 新增员工状态：POST /staff/state/add（StaffStateController.java:70-89）
 * @backend-debt(BD-004) 返回 64 位雪花主键裸 Long
 * @backend-debt(BD-502) 直绑 DefStaffState 实体且仅 entId 为空时回填，且第 84 行硬编码强制 state=1 覆盖入参（LI-099）
 * @security-debt(SEC-503) 实体直绑存在 entId 覆盖面
 */
export function addStaffStateApi(data: StaffStateSavePayload): Promise<HrSavedId> {
  return http.post<HrSavedId>('/staff/state/add', data)
}

/**
 * 修改员工状态：POST /staff/state/update（StaffStateController.java:95-111）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-502) 直绑 DefStaffState 实体且未校验原记录归属当前 entId
 * @security-debt(SEC-503) 实体直绑与跨租户单主键更新隐患
 */
export function updateStaffStateApi(data: StaffStateSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/state/update', data)
}

/**
 * 删除员工状态：GET /staff/state/delete（StaffStateController.java:117-129）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 软删写操作误用幂等 GET 动词
 * @backend-debt(BD-502) findById 后直接软删未校验 entId 归属
 */
export function deleteStaffStateApi(stateId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/state/delete', { stateId })
}

/**
 * 启用员工状态：GET /staff/state/enable（StaffStateController.java:151-163）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态变更误用 GET 动词
 * @backend-debt(BD-502) 单行启用未校验 entId 归属且与批量 POST 协议分裂
 */
export function enableStaffStateApi(stateId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/state/enable', { stateId })
}

/**
 * 停用员工状态：GET /staff/state/disable（StaffStateController.java:185-197）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态变更误用 GET 动词
 * @backend-debt(BD-502) 单行停用未校验 entId 归属且与批量 POST 协议分裂
 */
export function disableStaffStateApi(stateId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/state/disable', { stateId })
}

/**
 * 批量删除员工状态：POST /staff/state/deleteBatch（裸 id 数组；StaffStateController.java:135-145）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组请求体与空串响应
 * @backend-debt(BD-502) 单行 GET 与批量裸数组 POST 协议割裂
 */
export function deleteStaffStateBatchApi(stateIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/state/deleteBatch', stateIds)
}

/**
 * 批量启用员工状态：POST /staff/state/enableBatch（裸 id 数组；StaffStateController.java:169-179）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组请求体与空串响应
 * @backend-debt(BD-502) 单行 GET 与批量裸数组 POST 协议割裂
 */
export function enableStaffStateBatchApi(stateIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/state/enableBatch', stateIds)
}

/**
 * 批量停用员工状态：POST /staff/state/disableBatch（裸 id 数组；StaffStateController.java:203-213）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组请求体与空串响应
 * @backend-debt(BD-502) 单行 GET 与批量裸数组 POST 协议割裂
 */
export function disableStaffStateBatchApi(
  stateIds: Array<number | string>
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/state/disableBatch', stateIds)
}

/* ------------------------------------------------------------------ */
/* 职务类型 /staff/post（pageCate 系列）                                */
/* ------------------------------------------------------------------ */

/** 职务类型分页行（后端 DefPostCate 全字段真实声明） */
export interface PostCateItem {
  postCateId: number | string
  entId?: number | string
  shortName?: string
  fullName?: string
  sort?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 职务类型分页查询参数（旧 Duty.vue:500-504：entId 恒空串 + deleteMark + 分页）
 */
export interface PostCateQueryParams {
  pageNo?: number
  pageSize?: number
  entId?: number | string
  deleteMark?: number
}

/** 职务类型新增/修改请求体（旧 Duty.vue:528-532 展平值） */
export interface PostCateSavePayload {
  postCateId?: number | string
  entId?: number | string
  shortName?: string
  fullName?: string
  sort?: number | string
}

/**
 * 分页查询职务类型：GET /staff/post/pageCate（PostController.java:56-73）
 * @backend-debt(BD-001) 可空字段序列化为空串 ""
 * @backend-debt(BD-005) Map<String, String> 裸 Integer.valueOf 解析分页参数
 * @backend-debt(BD-502) 第 65 行仅在 entId 空白时才回填会话租户，外传 entId 可跨企查询
 */
export function pagePostCateApi(params?: PostCateQueryParams): Promise<PageResult<PostCateItem>> {
  return http.get<PageResult<PostCateItem>>('/staff/post/pageCate', params)
}

/**
 * 新增职务类型：POST /staff/post/addCate（PostController.java:93-112）
 * @backend-debt(BD-004) 返回 64 位雪花主键裸 Long
 * @backend-debt(BD-502) 直绑 DefPostCate 实体且允许外传 entId 覆盖默认租户
 * @security-debt(SEC-503) 实体 Mass Assignment 风险
 */
export function addPostCateApi(data: PostCateSavePayload): Promise<HrSavedId> {
  return http.post<HrSavedId>('/staff/post/addCate', data)
}

/**
 * 修改职务类型：POST /staff/post/updateCate（PostController.java:118-131）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-502) 直绑 DefPostCate 实体且未校验目标记录归属当前 entId
 * @security-debt(SEC-503) 实体 Mass Assignment 与跨租户更新隐患
 */
export function updatePostCateApi(data: PostCateSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/post/updateCate', data)
}

/**
 * 删除职务类型
 * 路径：POST /staff/post/deleteCate，请求体为裸 Long（后端 PostController.java:137-158）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 请求体直接接收裸标量 @RequestBody Long 非结构化载荷
 * @backend-debt(BD-502) 查询与软删均未拼接当前会话 entId 条件
 */
export function deletePostCateApi(postCateId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/post/deleteCate', postCateId)
}

/**
 * 批量删除职务类型：POST /staff/post/deleteCateBatch（裸 id 数组；PostController.java:164-174）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-502) 与单删裸 Long 协议割裂
 */
export function deletePostCateBatchApi(
  postCateIds: Array<number | string>
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/post/deleteCateBatch', postCateIds)
}

/* ------------------------------------------------------------------ */
/* 职务 /staff/post（page 系列）                                        */
/* ------------------------------------------------------------------ */

/** 职务分页行（后端 DefPostInfo + PostExtend.postCateName，全字段真实声明） */
export interface PostItem {
  postId: number | string
  postCateId?: number | string
  /** 职务类别名称（PostExtend，DefPostInfoMapper.xml:25 join pc.full_name） */
  postCateName?: string
  entId?: number | string
  shortName?: string
  fullName?: string
  pinyin?: string
  initial?: string
  sort?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 职务分页查询参数（旧 Duty.vue:582-586；初始 postCateId 为空串表示不过滤）
 */
export interface PostQueryParams {
  pageNo?: number
  pageSize?: number
  deleteMark?: number
  postCateId?: number | string
}

/** 职务新增/修改请求体（旧 Duty.vue:682-688 展平值 + 新增时补 postCateId） */
export interface PostSavePayload {
  postId?: number | string
  postCateId?: number | string
  entId?: number | string
  shortName?: string
  fullName?: string
  sort?: number | string
}

/**
 * 分页查询职务：GET /staff/post/page（PostController.java:180-183）
 * @backend-debt(BD-001) 可空字段经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-005) 入参采用弱类型 Map<String, String> 手工分页
 * @backend-debt(BD-502) 读接口无权限注解，同时服务于职务管理与人员/入职表单下拉
 */
export function pagePostApi(params?: PostQueryParams): Promise<PageResult<PostItem>> {
  return http.get<PageResult<PostItem>>('/staff/post/page', params)
}

/**
 * 新增职务：POST /staff/post/add（PostController.java:203-224）
 * @backend-debt(BD-004) 返回 64 位雪花主键裸 Long
 * @backend-debt(BD-502) 直绑 DefPostInfo 实体且允许外传 entId 覆盖默认租户
 * @security-debt(SEC-503) 实体 Mass Assignment 风险
 */
export function addPostApi(data: PostSavePayload): Promise<HrSavedId> {
  return http.post<HrSavedId>('/staff/post/add', data)
}

/**
 * 修改职务：POST /staff/post/update（PostController.java:230-245）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-502) 直绑 DefPostInfo 实体且未核验目标职务归属当前 entId
 * @security-debt(SEC-503) 实体 Mass Assignment 与跨租户更新隐患
 */
export function updatePostApi(data: PostSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/post/update', data)
}

/**
 * 删除职务：POST /staff/post/delete（裸 postId 数组，单条删除亦包数组；PostController.java:251-261）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-502) 职务删除仅提供批量数组端点，与同控制器 deleteCate 协议形态分裂
 */
export function deletePostApi(postIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/post/delete', postIds)
}

/**
 * 启用职务：GET /staff/post/enablePost（PostController.java:267-279）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态变更误用 GET 动词
 * @backend-debt(BD-502) findById 更新未核验 entId 租户归属
 */
export function enablePostApi(postId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/post/enablePost', { postId })
}

/**
 * 停用职务：GET /staff/post/disablePost（PostController.java:301-313）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态变更误用 GET 动词
 * @backend-debt(BD-502) findById 更新未核验 entId 租户归属
 */
export function disablePostApi(postId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/post/disablePost', { postId })
}

/**
 * 批量启用职务：POST /staff/post/enablePostBatch（裸 id 数组；PostController.java:285-295）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-502) 单行 GET 与批量 POST 协议割裂
 */
export function enablePostBatchApi(postIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/post/enablePostBatch', postIds)
}

/**
 * 批量停用职务：POST /staff/post/disablePostBatch（裸 id 数组；PostController.java:319-329）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-502) 单行 GET 与批量 POST 协议割裂
 */
export function disablePostBatchApi(postIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/post/disablePostBatch', postIds)
}

/* ------------------------------------------------------------------ */
/* 岗位 /staff/station                                                  */
/* ------------------------------------------------------------------ */

/** 岗位分页行（后端 DefStationInfo + StationExtend.postName/postCateName，全字段真实声明） */
export interface StationItem {
  stationId: number | string
  stationCode?: string
  postId?: number | string
  /** 职务名称（StationExtend，DefStationInfoMapper.xml:30 join pi.full_name） */
  postName?: string
  /** 职务类别名称（StationExtend，DefStationInfoMapper.xml:30 join pc.full_name） */
  postCateName?: string
  entId?: number | string
  shortName?: string
  fullName?: string
  pinyin?: string
  initial?: string
  stationDuty?: string
  qualifications?: string
  remark?: string
  sort?: number | string
  /** 岗位类别 0 基层员工 / 1 管理层员工（DefStationInfo.java:114 type） */
  type?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 岗位分页查询参数（旧 Post.vue:265-268；StaffEdit 岗位下拉按 postId 过滤时复用）
 */
export interface StationQueryParams {
  pageNo?: number
  pageSize?: number
  deleteMark?: number
  postId?: number | string
}

/** 岗位新增/修改请求体（旧 Post.vue:461-465 展平值） */
export interface StationSavePayload {
  stationId?: number | string
  postId?: number | string
  entId?: number | string
  shortName?: string
  fullName?: string
  stationDuty?: string
  qualifications?: string
  remark?: string
  sort?: number | string
  type?: number | string
}

/**
 * 分页查询岗位：GET /staff/station/page（StationController.java:56-59）
 * @backend-debt(BD-001) 可空字段经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-005) 入参采用弱类型 Map<String, String> 手工分页
 * @backend-debt(BD-502) 读接口无权限注解，供岗位管理与人员/入职表单下拉复用
 */
export function pageStationApi(params?: StationQueryParams): Promise<PageResult<StationItem>> {
  return http.get<PageResult<StationItem>>('/staff/station/page', params)
}

/**
 * 新增岗位：POST /staff/station/add（StationController.java:79-100）
 * @backend-debt(BD-004) 返回 64 位雪花主键裸 Long
 * @backend-debt(BD-502) 直绑 DefStationInfo 实体且允许外传 entId 覆盖默认租户
 * @security-debt(SEC-503) 实体 Mass Assignment 风险
 */
export function addStationApi(data: StationSavePayload): Promise<HrSavedId> {
  return http.post<HrSavedId>('/staff/station/add', data)
}

/**
 * 修改岗位：POST /staff/station/update（StationController.java:106-124）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-502) 直绑 DefStationInfo 实体且未核验目标岗位归属当前 entId
 * @security-debt(SEC-503) 实体 Mass Assignment 与跨租户更新隐患
 */
export function updateStationApi(data: StationSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/station/update', data)
}

/**
 * 删除岗位：GET /staff/station/delete（StationController.java:198-210）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 软删写操作误用幂等 GET 动词
 * @backend-debt(BD-502) findById 软删未校验 entId 归属
 */
export function deleteStationApi(stationId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/station/delete', { stationId })
}

/**
 * 启用岗位：GET /staff/station/enable（StationController.java:130-142）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态变更误用 GET 动词
 * @backend-debt(BD-502) findById 启用未校验 entId 归属
 */
export function enableStationApi(stationId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/station/enable', { stationId })
}

/**
 * 停用岗位：GET /staff/station/disable（StationController.java:164-176）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态变更误用 GET 动词
 * @backend-debt(BD-502) findById 停用未校验 entId 归属
 */
export function disableStationApi(stationId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/station/disable', { stationId })
}

/**
 * 批量删除岗位：POST /staff/station/deleteBatch（裸 id 数组；StationController.java:216-226）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-502) 单行 GET 与批量 POST 协议割裂
 */
export function deleteStationBatchApi(stationIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/station/deleteBatch', stationIds)
}

/**
 * 批量启用岗位：POST /staff/station/enableBatch（裸 id 数组；StationController.java:148-158）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-502) 单行 GET 与批量 POST 协议割裂
 */
export function enableStationBatchApi(stationIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/station/enableBatch', stationIds)
}

/**
 * 批量停用岗位：POST /staff/station/disableBatch（裸 id 数组；StationController.java:182-192）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-502) 单行 GET 与批量 POST 协议割裂
 */
export function disableStationBatchApi(stationIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/station/disableBatch', stationIds)
}
