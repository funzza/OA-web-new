/**
 * 组织职务接口（人事档案域：员工状态 / 职务类型 / 职务 / 岗位）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/crm/state/StaffState.vue（/crm/staffstate）
 * - src/views/crm/duty_manage/Duty.vue（/crm/duty）
 * - src/views/crm/post_manage/Post.vue（/crm/post）
 * 后端对照（字段逐项核对，严禁瞎编）：
 * - StaffStateController.java（/staff/state）+ domain/DefStaffState.java
 *   （stateId/entId/stateName/isDisable/remark/sort/state/createTime/createManId/modifyTime/modifyManId/deleteMark）
 * - PostController.java（/staff/post）+ domain/DefPostCate.java、domain/DefPostInfo.java、dto/PostExtend.java
 *   （DefPostInfo：postId/entId/shortName/fullName/pinyin/initial/postCateId/sort/state/审计四字段；
 *     PostExtend 追加 postCateName；DefPostCate：postCateId/entId/shortName/fullName/sort/state/审计四字段）
 * - StationController.java（/staff/station）+ domain/DefStationInfo.java、dto/StationExtend.java
 *   （DefStationInfo：stationId/stationCode/entId/shortName/fullName/pinyin/initial/postId/stationDuty/
 *     qualifications/remark/sort/state/type/审计四字段；StationExtend 追加 postName/postCateName）
 * - resources/mapper/staff/DefStaffStateMapper.xml、DefPostCateMapper.xml、DefPostInfoMapper.xml、DefStationInfoMapper.xml
 * 接口契约零改动：含 deleteCate 的裸 Long body、delete/enableBatch 等裸 id 数组 body 形态。
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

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

/** 分页查询员工状态：GET /staff/state/page */
export function pageStaffStateApi(
  params?: StaffStateQueryParams
): Promise<PageResult<StaffStateItem>> {
  return http.get<PageResult<StaffStateItem>>('/staff/state/page', params)
}

/** 新增员工状态：POST /staff/state/add */
export function addStaffStateApi(data: StaffStateSavePayload): Promise<unknown> {
  return http.post('/staff/state/add', data)
}

/** 修改员工状态：POST /staff/state/update */
export function updateStaffStateApi(data: StaffStateSavePayload): Promise<unknown> {
  return http.post('/staff/state/update', data)
}

/** 删除员工状态：GET /staff/state/delete */
export function deleteStaffStateApi(stateId: number | string): Promise<unknown> {
  return http.get('/staff/state/delete', { stateId })
}

/** 启用员工状态：GET /staff/state/enable */
export function enableStaffStateApi(stateId: number | string): Promise<unknown> {
  return http.get('/staff/state/enable', { stateId })
}

/** 停用员工状态：GET /staff/state/disable */
export function disableStaffStateApi(stateId: number | string): Promise<unknown> {
  return http.get('/staff/state/disable', { stateId })
}

/** 批量删除员工状态：POST /staff/state/deleteBatch（裸 id 数组） */
export function deleteStaffStateBatchApi(stateIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/state/deleteBatch', stateIds)
}

/** 批量启用员工状态：POST /staff/state/enableBatch（裸 id 数组） */
export function enableStaffStateBatchApi(stateIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/state/enableBatch', stateIds)
}

/** 批量停用员工状态：POST /staff/state/disableBatch（裸 id 数组） */
export function disableStaffStateBatchApi(stateIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/state/disableBatch', stateIds)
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

/** 分页查询职务类型：GET /staff/post/pageCate */
export function pagePostCateApi(params?: PostCateQueryParams): Promise<PageResult<PostCateItem>> {
  return http.get<PageResult<PostCateItem>>('/staff/post/pageCate', params)
}

/** 新增职务类型：POST /staff/post/addCate */
export function addPostCateApi(data: PostCateSavePayload): Promise<unknown> {
  return http.post('/staff/post/addCate', data)
}

/** 修改职务类型：POST /staff/post/updateCate */
export function updatePostCateApi(data: PostCateSavePayload): Promise<unknown> {
  return http.post('/staff/post/updateCate', data)
}

/**
 * 删除职务类型
 * 路径：POST /staff/post/deleteCate，请求体为裸 Long（后端 @RequestBody Long postCateId）
 */
export function deletePostCateApi(postCateId: number | string): Promise<unknown> {
  return http.post('/staff/post/deleteCate', postCateId)
}

/** 批量删除职务类型：POST /staff/post/deleteCateBatch（裸 id 数组） */
export function deletePostCateBatchApi(postCateIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/post/deleteCateBatch', postCateIds)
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

/** 分页查询职务：GET /staff/post/page */
export function pagePostApi(params?: PostQueryParams): Promise<PageResult<PostItem>> {
  return http.get<PageResult<PostItem>>('/staff/post/page', params)
}

/** 新增职务：POST /staff/post/add */
export function addPostApi(data: PostSavePayload): Promise<unknown> {
  return http.post('/staff/post/add', data)
}

/** 修改职务：POST /staff/post/update */
export function updatePostApi(data: PostSavePayload): Promise<unknown> {
  return http.post('/staff/post/update', data)
}

/** 删除职务：POST /staff/post/delete（裸 postId 数组，单条删除亦包数组） */
export function deletePostApi(postIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/post/delete', postIds)
}

/** 启用职务：GET /staff/post/enablePost */
export function enablePostApi(postId: number | string): Promise<unknown> {
  return http.get('/staff/post/enablePost', { postId })
}

/** 停用职务：GET /staff/post/disablePost */
export function disablePostApi(postId: number | string): Promise<unknown> {
  return http.get('/staff/post/disablePost', { postId })
}

/** 批量启用职务：POST /staff/post/enablePostBatch（裸 id 数组） */
export function enablePostBatchApi(postIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/post/enablePostBatch', postIds)
}

/** 批量停用职务：POST /staff/post/disablePostBatch（裸 id 数组） */
export function disablePostBatchApi(postIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/post/disablePostBatch', postIds)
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

/** 分页查询岗位：GET /staff/station/page */
export function pageStationApi(params?: StationQueryParams): Promise<PageResult<StationItem>> {
  return http.get<PageResult<StationItem>>('/staff/station/page', params)
}

/** 新增岗位：POST /staff/station/add */
export function addStationApi(data: StationSavePayload): Promise<unknown> {
  return http.post('/staff/station/add', data)
}

/** 修改岗位：POST /staff/station/update */
export function updateStationApi(data: StationSavePayload): Promise<unknown> {
  return http.post('/staff/station/update', data)
}

/** 删除岗位：GET /staff/station/delete */
export function deleteStationApi(stationId: number | string): Promise<unknown> {
  return http.get('/staff/station/delete', { stationId })
}

/** 启用岗位：GET /staff/station/enable */
export function enableStationApi(stationId: number | string): Promise<unknown> {
  return http.get('/staff/station/enable', { stationId })
}

/** 停用岗位：GET /staff/station/disable */
export function disableStationApi(stationId: number | string): Promise<unknown> {
  return http.get('/staff/station/disable', { stationId })
}

/** 批量删除岗位：POST /staff/station/deleteBatch（裸 id 数组） */
export function deleteStationBatchApi(stationIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/station/deleteBatch', stationIds)
}

/** 批量启用岗位：POST /staff/station/enableBatch（裸 id 数组） */
export function enableStationBatchApi(stationIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/station/enableBatch', stationIds)
}

/** 批量停用岗位：POST /staff/station/disableBatch（裸 id 数组） */
export function disableStationBatchApi(stationIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/station/disableBatch', stationIds)
}
