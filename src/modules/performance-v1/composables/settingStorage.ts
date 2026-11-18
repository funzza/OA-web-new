/**
 * 员工考核设置列表页 ↔ 员工考核配置详情页的会话缓存（任务卡 T-0037「settings」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - EmployeeSetting.vue:466-468（「配置」写行缓存）、:342-347（返回时读页码并清除）
 * - EmployeeConfigDetail.vue:157-158（键常量）、:295-301（读行缓存）、
 *   :410-414（返回写页码）
 *
 * 旧经 util.storage.session（带 _SW_ 信封的 sessionStorage 包装）；读写双方
 * 均为本模块新页，故改用原生 sessionStorage 存 JSON，键名与旧严格一致。
 * 存储不可用或内容损坏时静默回落（读返回 null、写忽略），不影响页面主流程。
 */

import type { EmployeeAssessmentConfigItem } from '@/api/performance-v1'

/** 行缓存键前缀（旧 EmployeeConfigDetail.vue:157） */
export const EMPLOYEE_CONFIG_ROW_KEY_PREFIX = 'performance_employee_config_row_'

/** 列表页过滤/页码回写键（旧 EmployeeConfigDetail.vue:158） */
export const EMPLOYEE_SETTING_FILTER_KEY = 'performance_employee_setting_filter'

/** 可注入的最小存储面（单测传内存实现） */
export type SettingStorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function resolveStorage(storage?: SettingStorageLike | null): SettingStorageLike | null {
  if (storage) return storage
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null
  } catch {
    return null
  }
}

function readJson<T>(key: string, storage?: SettingStorageLike | null): T | null {
  const store = resolveStorage(storage)
  if (!store) return null
  try {
    const text = store.getItem(key)
    return text == null ? null : (JSON.parse(text) as T)
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown, storage?: SettingStorageLike | null): void {
  const store = resolveStorage(storage)
  if (!store) return
  try {
    store.setItem(key, JSON.stringify(value))
  } catch {
    // 存储写满等异常静默容错
  }
}

/** 行缓存键 */
export function employeeConfigRowKey(staffId: unknown): string {
  return EMPLOYEE_CONFIG_ROW_KEY_PREFIX + String(staffId ?? '')
}

/** 列表页点击「配置」时缓存整行数据供详情页使用（旧 EmployeeSetting.vue:468） */
export function saveEmployeeConfigRow(
  staffId: unknown,
  row: unknown,
  storage?: SettingStorageLike | null
): void {
  writeJson(employeeConfigRowKey(staffId), row, storage)
}

/** 详情页读取列表页缓存的行数据（旧 EmployeeConfigDetail.vue:295-301） */
export function readEmployeeConfigRow<T = EmployeeAssessmentConfigItem>(
  staffId: unknown,
  storage?: SettingStorageLike | null
): T | null {
  const cached = readJson<T>(employeeConfigRowKey(staffId), storage)
  return cached && typeof cached === 'object' ? cached : null
}

/** 详情页返回时写入当前页码供列表页恢复（旧 EmployeeConfigDetail.vue:412） */
export function saveEmployeeSettingFilter(
  curPage: unknown,
  storage?: SettingStorageLike | null
): void {
  writeJson(EMPLOYEE_SETTING_FILTER_KEY, { curPage }, storage)
}

/**
 * 列表页取回页码并清除缓存（旧 EmployeeSetting.vue:343-347）：
 * 仅当缓存存在且 curPage 为真值时返回并清除；否则返回 '' 且不清除。
 */
export function takeEmployeeSettingFilterPage(
  storage?: SettingStorageLike | null
): string | number {
  const cache = readJson<{ curPage?: string | number }>(EMPLOYEE_SETTING_FILTER_KEY, storage)
  if (cache && cache.curPage) {
    const store = resolveStorage(storage)
    if (store) {
      try {
        store.removeItem(EMPLOYEE_SETTING_FILTER_KEY)
      } catch {
        // 忽略清除失败
      }
    }
    return cache.curPage
  }
  return ''
}
