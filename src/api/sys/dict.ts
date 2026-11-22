/**
 * 数据字典接口函数
 * 来源后端：SysDictController.java:55, CustomDictController.java:51
 * 来源旧前端：src/store/modules/system/dict/index.js:110-115, 191-198
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/**
 * 数据字典值项
 * 字段来源：后端 domain/SmDictValue.java（valueId/keyId/keyValue/valueName/valueDesc/
 * dataType/dataValue/sort/state/createTime/createManId/modifyTime/modifyManId/deleteMark）
 * 与 domain/DefDictValue.java（自定义字典多 entId）；无 keyCode 字段（编码归属 SmDictKey）
 * 后端 Jackson2Object 全局把 null 序列化为 ""，故全部字段声明为可选
 * 采用 type 别名而非 interface：使卡外带索引签名的字典选项数组可合法承接本类型
 * （TS 隐式索引签名仅对象类型别名享有），字段契约不变
 */
export type DictValueItem = {
  valueId?: number | string
  keyId?: number | string
  entId?: number | string
  keyValue?: string | number
  valueName?: string
  valueDesc?: string
  dataType?: number | string
  dataValue?: string
  sort?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 获取系统数据字典值（用于首页信息大类 infoBigCate 等）
 * 路径：GET /sm/dict/getDictValByKeyCode
 */
export function getSmDictValByKeyCodeApi(keyCode: string): Promise<DictValueItem[]> {
  return http.get<DictValueItem[]>('/sm/dict/getDictValByKeyCode', { keyCode })
}

/**
 * 别名：按字典键编码获取自定义数据字典值（G-004 根因修复）
 * 对照旧前端：src/store/modules/system/dict/index.js（getDictValByKeyCode -> /custom/dict/getDictValByKeyCode）、
 * HolidayApply.vue:579 (getDictValByKeyCode('holidayType'))、UseCachetApply.vue (sealDesc)
 */
export function getDictValuesApi(keyCode: string): Promise<DictValueItem[]> {
  return getCustomDictValByKeyCodeApi(keyCode)
}

/**
 * 获取自定义数据字典值（用于日程类型 schType 等，注意前缀为 /custom/dict 而非 /sm/dict）
 * 路径：GET /custom/dict/getDictValByKeyCode
 */
export function getCustomDictValByKeyCodeApi(keyCode: string): Promise<DictValueItem[]> {
  return http.get<DictValueItem[]>('/custom/dict/getDictValByKeyCode', { keyCode })
}

/* ------------------------------------------------------------------ */
/* 以下为 T-0014 系统字典 / 自定义字典管理页（/system/smdict、/system/userdict）契约 */
/* 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：      */
/* src/store/modules/system/dict/index.js 与 src/views/system/dict/ 下各网格 */
/* ------------------------------------------------------------------ */

/**
 * 字典 KEY（分类）项契约（分页行）
 * 字段来源：后端 domain/SmDictKey.java 与 domain/DefDictKey.java（字段一致）
 */
export interface DictKeyItem {
  keyId: number | string
  keyName?: string
  keyCode?: string
  keyType?: number | string
  sort?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 字典值项契约（分页行）
 * 字段来源：后端 domain/SmDictValue.java 与 domain/DefDictValue.java（自定义多 entId）
 */
export interface DictValItem {
  valueId: number | string
  keyId?: number | string
  entId?: number | string
  keyValue?: string | number
  valueName?: string
  valueDesc?: string
  dataType?: number | string
  dataValue?: string
  sort?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 字典 KEY 分页查询参数（对齐旧 paramData：pageNo/pageSize/keyName/state）
 * 后端 SysDictController.java:78-111 pageDictKey / CustomDictController.java:75-106
 */
export interface DictKeyPageQueryParams {
  pageNo?: number
  pageSize?: number
  keyName?: string
  state?: string | number
  deleteMark?: number
}

/**
 * 字典值分页查询参数（对齐旧 paramData：pageNo/pageSize/keyId/valueName/state）
 * 后端 SysDictController.java:228-265 pageDictVal / CustomDictController pageDictVal
 */
export interface DictValPageQueryParams {
  pageNo?: number
  pageSize?: number
  keyId?: number | string
  valueName?: string
  state?: string | number
  deleteMark?: number
}

/** 字典 KEY 新增/修改请求体（任务卡 §4.1(1)(3)，@RequestBody SmDictKey/DefDictKey） */
export interface SaveDictKeyPayload {
  keyId?: number | string
  keyName: string
  keyCode: string
  keyType?: number | string
  sort: number
  state: number
}

/** 字典值新增/修改请求体（@RequestBody SmDictValue/DefDictValue） */
export interface SaveDictValPayload {
  valueId?: number | string
  keyId?: number | string
  keyValue: string | number
  valueName: string
  valueDesc?: string
  sort: number
  state: number
}

/** 分页查询系统字典 KEY：GET /sm/dict/pageDictKey */
export function pageSmDictKeyApi(
  params?: DictKeyPageQueryParams
): Promise<PageResult<DictKeyItem>> {
  return http.get<PageResult<DictKeyItem>>('/sm/dict/pageDictKey', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 新增系统字典 KEY：POST /sm/dict/addDictKey */
export function addSmDictKeyApi(data: SaveDictKeyPayload): Promise<unknown> {
  return http.post('/sm/dict/addDictKey', data)
}

/** 修改系统字典 KEY：POST /sm/dict/updateDictKey */
export function updateSmDictKeyApi(data: SaveDictKeyPayload): Promise<unknown> {
  return http.post('/sm/dict/updateDictKey', data)
}

/** 删除系统字典 KEY：GET /sm/dict/deleteDictKey */
export function deleteSmDictKeyApi(keyId: number | string): Promise<unknown> {
  return http.get('/sm/dict/deleteDictKey', { keyId })
}

/** 分页查询系统字典值：GET /sm/dict/pageDictVal */
export function pageSmDictValApi(
  params?: DictValPageQueryParams
): Promise<PageResult<DictValItem>> {
  return http.get<PageResult<DictValItem>>('/sm/dict/pageDictVal', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 新增系统字典值：POST /sm/dict/addDictVal */
export function addSmDictValApi(data: SaveDictValPayload): Promise<unknown> {
  return http.post('/sm/dict/addDictVal', data)
}

/** 修改系统字典值：POST /sm/dict/updateDictVal */
export function updateSmDictValApi(data: SaveDictValPayload): Promise<unknown> {
  return http.post('/sm/dict/updateDictVal', data)
}

/** 删除系统字典值：GET /sm/dict/deleteDictVal */
export function deleteSmDictValApi(valueId: number | string): Promise<unknown> {
  return http.get('/sm/dict/deleteDictVal', { valueId })
}

/** 分页查询自定义字典 KEY：GET /custom/dict/pageDictKey */
export function pageUserDictKeyApi(
  params?: DictKeyPageQueryParams
): Promise<PageResult<DictKeyItem>> {
  return http.get<PageResult<DictKeyItem>>('/custom/dict/pageDictKey', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 新增自定义字典 KEY：POST /custom/dict/addDictKey */
export function addUserDictKeyApi(data: SaveDictKeyPayload): Promise<unknown> {
  return http.post('/custom/dict/addDictKey', data)
}

/** 修改自定义字典 KEY：POST /custom/dict/updateDictKey */
export function updateUserDictKeyApi(data: SaveDictKeyPayload): Promise<unknown> {
  return http.post('/custom/dict/updateDictKey', data)
}

/** 删除自定义字典 KEY：GET /custom/dict/deleteDictKey */
export function deleteUserDictKeyApi(keyId: number | string): Promise<unknown> {
  return http.get('/custom/dict/deleteDictKey', { keyId })
}

/** 分页查询自定义字典值：GET /custom/dict/pageDictVal */
export function pageUserDictValApi(
  params?: DictValPageQueryParams
): Promise<PageResult<DictValItem>> {
  return http.get<PageResult<DictValItem>>('/custom/dict/pageDictVal', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 新增自定义字典值：POST /custom/dict/addDictVal */
export function addUserDictValApi(data: SaveDictValPayload): Promise<unknown> {
  return http.post('/custom/dict/addDictVal', data)
}

/** 修改自定义字典值：POST /custom/dict/updateDictVal */
export function updateUserDictValApi(data: SaveDictValPayload): Promise<unknown> {
  return http.post('/custom/dict/updateDictVal', data)
}

/** 删除自定义字典值：GET /custom/dict/deleteDictVal */
export function deleteUserDictValApi(valueId: number | string): Promise<unknown> {
  return http.get('/custom/dict/deleteDictVal', { valueId })
}

/**
 * 批量删除自定义字典值：POST /custom/dict/deleteDictValBatch
 * 请求体为 valueId JSON 数组（对齐旧 user/value/DictValGrid.vue:294 与 store/actions.js:26-30，
 * 后端 CustomDictController.java:407 为 @RequestBody List<Long> valueIds）
 */
export function deleteUserDictValBatchApi(valueIds: Array<number | string>): Promise<unknown> {
  return http.post('/custom/dict/deleteDictValBatch', valueIds)
}
