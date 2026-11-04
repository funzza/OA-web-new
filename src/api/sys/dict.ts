/**
 * 数据字典接口函数
 * 来源后端：SysDictController.java:55, CustomDictController.java:51
 * 来源旧前端：src/store/modules/system/dict/index.js:110-115, 191-198
 */

import { http } from '@/core/http'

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
