/**
 * 数据字典接口函数
 * 来源后端：SysDictController.java:55, CustomDictController.java:51
 * 来源旧前端：src/store/modules/system/dict/index.js:110-115, 191-198
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/** 数据字典值项 */
export interface DictValueItem {
  valueId?: number | string
  keyId?: number | string
  keyCode?: string
  keyValue?: string | number
  valueName?: string
  valueDesc?: string
  [key: string]: unknown
}

/**
 * 获取系统数据字典值（用于首页信息大类 infoBigCate 等）
 * 路径：GET /sm/dict/getDictValByKeyCode
 */
export function getSmDictValByKeyCodeApi(keyCode: string): Promise<DictValueItem[]> {
  return http.get<DictValueItem[]>('/sm/dict/getDictValByKeyCode', { keyCode })
}

/**
 * 别名：按字典键编码获取系统字典值
 * 对照旧前端：HolidayApply.vue:579 (getDictValByKeyCode('holidayType'))
 */
export function getDictValuesApi(keyCode: string): Promise<DictValueItem[]> {
  return getSmDictValByKeyCodeApi(keyCode)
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

/** 字典 KEY（分类）项契约（分页行） */
export interface DictKeyItem {
  keyId: number | string
  keyName?: string
  keyCode?: string
  keyType?: number | string
  sort?: number | string
  state?: number | string
  [key: string]: unknown
}

/** 字典值项契约（分页行） */
export interface DictValItem {
  valueId: number | string
  keyId?: number | string
  keyValue?: string | number
  valueName?: string
  valueDesc?: string
  sort?: number | string
  state?: number | string
  [key: string]: unknown
}

/** 字典 KEY 分页查询参数（对齐旧 paramData：pageNo/pageSize/keyName/state） */
export interface DictKeyPageQueryParams {
  pageNo?: number
  pageSize?: number
  keyName?: string
  state?: string | number
  [key: string]: unknown
}

/** 字典值分页查询参数（对齐旧 paramData：pageNo/pageSize/keyId/valueName/state） */
export interface DictValPageQueryParams {
  pageNo?: number
  pageSize?: number
  keyId?: number | string
  valueName?: string
  state?: string | number
  [key: string]: unknown
}

/** 字典 KEY 新增/修改请求体（任务卡 §4.1(1)(3)） */
export interface SaveDictKeyPayload {
  keyId?: number | string
  keyName: string
  keyCode: string
  keyType?: number | string
  sort: number
  state: number
}

/** 字典值新增/修改请求体（任务卡 §4.1(1)(3)） */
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
