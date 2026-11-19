/**
 * 投标项目管理查询条件与列表数据缓存（任务卡 T-0030）
 * 对照旧前端 src/common/js/business/projectUtil.js:1-38（updateProjectPageQueryCache /
 * getProjectPageQueryCache / updateProjectPageDataCache / getProjectPageDataCache），
 * 存储逻辑键与旧一致（projectSearchParams_manage / projectPageData_manage），
 * 键名前缀由新仓 src/core/storage 的 _SW_<ENV>_ 兼容层自动附加（D8）。
 *
 * 用途：从 /bid/detail 或 /bid/edit 返回 /bid/manage 时恢复上次筛选条件、页码与列表数据
 * （旧 Manage.vue:162-170,240-263）。
 */

import { swStorage } from '@/core/storage'
import type { BidPageItem } from '@/api/bid-detection'
import type { BidManageQuery } from '../types'
import { DEFAULT_BID_MANAGE_QUERY } from '../types'

/** 查询参数缓存逻辑键（旧 projectUtil.js:7） */
const QUERY_CACHE_KEY = 'projectSearchParams_manage'

/** 列表数据缓存逻辑键（旧 projectUtil.js:27） */
const PAGE_DATA_CACHE_KEY = 'projectPageData_manage'

/** 读取查询条件缓存（旧 getProjectPageQueryCache('manage')） */
export function readBidQueryCache(): Partial<BidManageQuery> {
  const cached = swStorage.get<Partial<BidManageQuery>>(QUERY_CACHE_KEY)
  return cached && typeof cached === 'object' ? cached : {}
}

/**
 * 更新查询条件缓存（旧 updateProjectPageQueryCache：逐键合并写入）
 * 对照旧 Manage.vue:244-247（每次查询前逐键更新）
 */
export function updateBidQueryCache(query: BidManageQuery): void {
  const cached = readBidQueryCache()
  // next 精确定义为 Partial<BidManageQuery>（查询条件全集类型），清除字符串键弱类型映射；
  // 展开合并等价于旧逐键写入：缓存旧键在前、本次查询键覆盖（旧 :244-247 语义）
  const next: Partial<BidManageQuery> = { ...cached, ...query }
  swStorage.set(QUERY_CACHE_KEY, next)
}

/** 读取列表数据缓存（旧 getProjectPageDataCache('manage')，无缓存返回空列表） */
export function readBidPageDataCache(): BidPageItem[] {
  const cached = swStorage.get<{ list?: BidPageItem[] }>(PAGE_DATA_CACHE_KEY)
  return Array.isArray(cached?.list) ? cached.list : []
}

/** 更新列表数据缓存（旧 updateProjectPageDataCache） */
export function updateBidPageDataCache(list: BidPageItem[]): void {
  swStorage.set(PAGE_DATA_CACHE_KEY, { list })
}

/**
 * 合并缓存查询条件与默认值（旧 Manage.vue:170 Object.assign({}, paramData, paramCache)）
 */
export function mergeBidQueryWithCache(): BidManageQuery {
  return { ...DEFAULT_BID_MANAGE_QUERY, ...readBidQueryCache() }
}
