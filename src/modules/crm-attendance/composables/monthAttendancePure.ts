/**
 * 月度考勤参数构造与分页归一纯函数（T-0108 / P0-6 三方根治）
 *
 * 三方源码依据：
 * - 旧前端 attendanceManage/index.vue:127-130, 233-238：初始请求仅传 { pageNo, pageSize, month }，
 *   不含 staffName / orgName 键；
 * - 后端 AttendanceHandle.java:352-365, 623-636：
 *   getStaffIds 判断 `else if (userName != null || orgName != null)`（历史笔误读 userName 而非
 *   staffName），传入空串 orgName="" 会触发 fuzzyQueryIdByStaffName 全表查出全部在职员工 ID，
 *   在 Redis 未归集时返回空 list 却把 total 强行置为 staffIds.size()（如 123），且有数据时不分页
 *   一次性返回全部匹配行；
 * - 后端 DefStaffBaseMapper.xml:552-570：动态 SQL 实际按 `staffName != ''` / `orgName != ''` 过滤。
 */
import type { MonthAttendanceParams } from '@/api/crm/attendance'
import type { PageResult } from '@/types/api'
import { clampPageNo, toSafeNumber } from './crmAttendancePure'

export interface MonthAttendanceParamsInput {
  pageNo: number
  pageSize: number
  month: string
  staffName: string
  orgName: string
}

export interface NormalizedMonthAttendancePage<T> {
  list: T[]
  total: number
  pages: number
  pageNo: number
  pageSize: number
}

/** 是否命中姓名或部门模糊筛选条件 */
export function hasMonthAttendanceFuzzyFilter(staffName: string, orgName: string): boolean {
  return staffName.trim() !== '' || orgName.trim() !== ''
}

/**
 * 组装月度考勤查询参数：
 * - 姓名与部门均为空时，省略 staffName 与 orgName 键，恢复走后端原生 Redis ZSet 分页；
 * - 任一条件非空时携带两键（仅填姓名时保留 orgName: '' 以命中后端 AttendanceHandle.java:632 分支）。
 */
export function buildMonthAttendanceParams(
  input: MonthAttendanceParamsInput
): MonthAttendanceParams {
  const trimmedStaffName = input.staffName.trim()
  const trimmedOrgName = input.orgName.trim()
  const params: MonthAttendanceParams = {
    pageNo: clampPageNo(input.pageNo),
    pageSize: input.pageSize,
    month: input.month
  }
  if (trimmedStaffName !== '' || trimmedOrgName !== '') {
    params.staffName = trimmedStaffName
    params.orgName = trimmedOrgName
  }
  return params
}

/**
 * 归一月度考勤分页响应：
 * 1. 防御后端 Jackson2Object 空串 pageSize；
 * 2. 模糊筛选分支下后端未分页且按 staffIds.size() 虚报 total，前端按实际命中条数重算 total/pages
 *    并对超 pageSize 的全量列表执行安全分页切片；
 * 3. 空列表兜底：模糊筛选或第 1 页返回空列表时强制 total = 0、pages = 0，根治“暂无数据却共 N 条”。
 */
export function normalizeMonthAttendancePage<T>(
  page: Partial<PageResult<T>> | null | undefined,
  options: {
    pageNo: number
    pageSize: number
    isFuzzyFilter: boolean
  }
): NormalizedMonthAttendancePage<T> {
  const fallbackSize = options.pageSize > 0 ? Math.floor(options.pageSize) : 10
  const parsedSize = toSafeNumber(page?.pageSize, fallbackSize)
  const resolvedPageSize = parsedSize > 0 ? Math.floor(parsedSize) : fallbackSize
  const rawList = Array.isArray(page?.list) ? page.list : []
  const rawTotal = Math.max(0, toSafeNumber(page?.total))
  const rawPages = Math.max(0, toSafeNumber(page?.pages))
  const currentPageNo = clampPageNo(options.pageNo)

  if (rawList.length === 0) {
    if (options.isFuzzyFilter || currentPageNo <= 1) {
      return {
        list: [],
        total: 0,
        pages: 0,
        pageNo: currentPageNo,
        pageSize: resolvedPageSize
      }
    }
    return {
      list: [],
      total: rawTotal,
      pages: rawPages,
      pageNo: currentPageNo,
      pageSize: resolvedPageSize
    }
  }

  if (options.isFuzzyFilter) {
    const total = rawList.length
    const pages = Math.max(1, Math.ceil(total / resolvedPageSize))
    const safePageNo = clampPageNo(currentPageNo, pages)
    const start = (safePageNo - 1) * resolvedPageSize
    const list =
      rawList.length > resolvedPageSize ? rawList.slice(start, start + resolvedPageSize) : rawList
    return {
      list,
      total,
      pages,
      pageNo: safePageNo,
      pageSize: resolvedPageSize
    }
  }

  if (rawList.length > resolvedPageSize) {
    const total = Math.max(rawList.length, rawTotal)
    const pages = Math.max(1, Math.ceil(total / resolvedPageSize))
    const safePageNo = clampPageNo(currentPageNo, pages)
    const start = (safePageNo - 1) * resolvedPageSize
    return {
      list: rawList.slice(start, start + resolvedPageSize),
      total,
      pages,
      pageNo: safePageNo,
      pageSize: resolvedPageSize
    }
  }

  return {
    list: rawList,
    total: rawTotal,
    pages: rawPages,
    pageNo: clampPageNo(currentPageNo, rawPages),
    pageSize: resolvedPageSize
  }
}
