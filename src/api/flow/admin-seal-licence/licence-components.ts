/**
 * 证照公共子组件接口（任务卡 T-0049）
 * 覆盖 admin_office 下 5 个证照选择/列表子组件的数据契约：
 * - LicenceInfoGrid（证照信息库勾选，复用 @/api/licence 的 pageLicenceInfoApi）
 * - LicenceApplyGrid（证照申请单选，POST busi/licenceuse/listLicenceuseByUser）
 * - LicenceListGrid（待归还证照清单，GET busi/licenceuse/listLendLicences）
 * - LicenceTypeTree（证照类别树，复用 @/api/licence 的 getLicenceCateTreeApi）
 * - LicenceWfInfo（证照流程信息，GET busi/licenceuse/getWfBylicenceId）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - LicenceApplyGrid.vue:136、LicenceListGrid.vue:108、LicenceWfInfo.vue:105
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）
 *
 * @backend-debt(BD-282)
 * @security-debt(SEC-281)
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type { LicenceLendRow, LicenceUseApplyRow, LicenceWfInfoDetail } from './types'

/**
 * 按流程实例查询待归还证照清单
 * 路径：GET busi/licenceuse/listLendLicences，参数 { wfInstId }
 * 对照旧前端 LicenceListGrid.vue:108、LicenceBackApply.vue:518
 */
export function listLendLicencesApi(params: {
  wfInstId: number | string
}): Promise<LicenceLendRow[]> {
  return http.get<LicenceLendRow[]>('busi/licenceuse/listLendLicences', params)
}

/**
 * 分页查询当前用户的证照申请单
 * 路径：POST busi/licenceuse/listLicenceuseByUser，请求体 { pageNo, pageSize }
 * 对照旧前端 LicenceApplyGrid.vue:136
 */
export function listLicenceuseByUserApi(params: {
  pageNo?: number
  pageSize?: number
}): Promise<PageResult<LicenceUseApplyRow>> {
  return http.post<PageResult<LicenceUseApplyRow>>('busi/licenceuse/listLicenceuseByUser', params)
}

/**
 * 按证照 ID 查询证照使用流程信息
 * 路径：GET busi/licenceuse/getWfBylicenceId，参数 { licenceId }
 * 对照旧前端 LicenceWfInfo.vue:105
 */
export function getWfByLicenceIdApi(params: {
  licenceId: number | string
}): Promise<LicenceWfInfoDetail> {
  return http.get<LicenceWfInfoDetail>('busi/licenceuse/getWfBylicenceId', params)
}
