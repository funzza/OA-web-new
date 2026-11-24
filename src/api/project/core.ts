/**
 * 在建项目核心管理接口（任务卡 T-0032）
 * 覆盖路由：/project/index、/project/maintain、/project/edit、/project/detail、
 *          /project/detailIndex、/project/detailProjectEdit
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/project/index.js:16-58
 * - src/store/modules/flow/index.js:88-90（listProjectProc → /project/build/listBidProc）
 * - src/views/project/Index.vue:513-580、Edit.vue:1452-1637、Detail.vue:2466-2907
 * - src/views/project/show/MaterialsList.vue:210-223
 * - src/views/project/manageSubItem/CostAndWorkTable.vue:344-508
 * - src/views/project/manageSubItem/BillOfMaterials.vue:237-252
 * - src/views/project/manageSubItem/Contract.vue:319-342
 *
 * LI-111④：本文件是所有项目导出的唯一收口点，统一使用 downloadAndSaveBlob（token 走请求头）；
 * 上传统一使用 uploadFiles（multipart 字段 file）；视图不出现 window.open(...token=) 或手写 XHR/Blob。
 * 注意：src/api/project/build.ts 为 T-0011 既有文件；T-0067 返工任务卡 §3.1 已授权本卡修改该文件
 * （仅做「加宽 / 新增可选字段」的向后兼容类型修正，严禁改既有导出函数名与必选属性集）。
 */

import { http, downloadAndSaveBlob, uploadFiles } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import type { BuildProjectQueryParams } from './build'
import type {
  ProjectAccountQuery,
  ProjectAccountRow,
  ProjectAllDataQuery,
  ProjectAllDataRow,
  ProjectBaseModel,
  ProjectBillMaterialQuery,
  ProjectBillMaterialRow,
  ProjectBillMaterialSortBy,
  ProjectBillMaterialSortOrder,
  ProjectContractPageResult,
  ProjectContractQuery,
  ProjectCostExcelUploadResult,
  ProjectCostWorkQuery,
  ProjectCostWorkRow,
  ProjectDepositQuery,
  ProjectDepositRow,
  ProjectDetailData,
  ProjectFormInfo,
  ProjectFrozenData,
  ProjectGoodsPurQuery,
  ProjectGoodsPurRow,
  ProjectInvoiceQuery,
  ProjectInvoiceRow,
  ProjectMaterialWindowQuery,
  ProjectMaterialWindowRow,
  ProjectOutputStat,
  ProjectProcItem,
  ProjectRecItem,
  ProjectSavePayload,
  ProjectSubItemContractQuery,
  ProjectSubItemContractRow
} from './coreTypes'

/**
 * 工程量材料清单排序字段与方向严格白名单集合
 * @security-debt(SEC-400) 防御 ProjectWorkItemsMapper.xml:99-105,136-142 的 ${sortOrder} SQL 注入与非白名单 sortBy 悬空 ORDER BY 500（LI-187②）
 */
const ALLOWED_BILL_MATERIAL_SORT_BY: ReadonlySet<string> = new Set<ProjectBillMaterialSortBy>([
  'quantityMaterial',
  'preTaxUnitPriceMaterial',
  'totalAmountMaterial'
])
const ALLOWED_BILL_MATERIAL_SORT_ORDER: ReadonlySet<string> = new Set<ProjectBillMaterialSortOrder>(
  ['ASC', 'DESC']
)

/** 运行时判断排序字段是否属于工程量材料清单白名单三列 */
export function isAllowedBillMaterialSortBy(value: unknown): value is ProjectBillMaterialSortBy {
  return typeof value === 'string' && ALLOWED_BILL_MATERIAL_SORT_BY.has(value)
}

/**
 * 工程量材料清单排序参数运行时白名单守卫
 * @security-debt(SEC-400) 在发包前对 sortBy 与 sortOrder 执行严格枚举白名单校验，任何非白名单值直接拒绝，杜绝 SQL 注入载荷出站
 */
function sanitizeBillMaterialQuery(params: ProjectBillMaterialQuery): ProjectBillMaterialQuery {
  const { sortBy, sortOrder, ...rest } = params
  const sanitized: ProjectBillMaterialQuery = { ...rest }

  if (sortOrder !== undefined) {
    if (typeof sortOrder !== 'string' || !ALLOWED_BILL_MATERIAL_SORT_ORDER.has(sortOrder)) {
      throw new Error(`非法排序方向 sortOrder: ${String(sortOrder)}`)
    }
    sanitized.sortOrder = sortOrder
  }

  if (sortBy === undefined || sortBy === null || (sortBy as string) === '') {
    if (sortBy !== undefined) {
      sanitized.sortBy = null
    }
  } else if (isAllowedBillMaterialSortBy(sortBy)) {
    sanitized.sortBy = sortBy
    if (sanitized.sortOrder === undefined) {
      sanitized.sortOrder = 'ASC'
    }
  } else {
    throw new Error(`非法排序字段 sortBy: ${String(sortBy)}`)
  }

  return sanitized
}

/* ------------------------------------------------------------------ */
/* 一、项目查询/维护（/project/build/*）                                */
/* ------------------------------------------------------------------ */

/** 分页查询在建项目（直接复用 T-0011 既有函数；build.ts 仅按 T-0067 授权做类型加宽） */
export { listBuildRegistrantApi, pageBuildProjectApi } from './build'

/**
 * 根据项目 ID 获取项目详情（含子表）：GET /project/build/get
 * @backend-debt(BD-401) 参数为空或非正时返回无参 Result.success() 空串而非错误码
 */
export function getProjectApi(projectId: number | string): Promise<ProjectDetailData> {
  return http.get<ProjectDetailData>('/project/build/get', { projectId })
}

/**
 * 新增项目：POST /project/build/save
 * @backend-debt(BD-401) 64 位雪花主键直接以 JSON number 返回且接口无租户覆盖隔离
 */
export function saveProjectApi(payload: ProjectSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/build/save', payload)
}

/**
 * 修改项目：POST /project/build/update
 * @backend-debt(BD-401) 修改成功返回无参 Result.success() 空串且子表采用整批重插反模式
 */
export function updateProjectApi(payload: ProjectSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/build/update', payload)
}

/**
 * 删除单条项目：GET /project/build/remove（旧 store 即 GET）
 * @backend-debt(BD-401) 误用幂等 GET 执行软删写库且 findById 漏验 entId 归属
 */
export function removeProjectApi(projectId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/project/build/remove', { projectId })
}

/**
 * 批量删除项目：POST /project/build/removeBatch（裸 ID 数组）
 * @backend-debt(BD-401) 接收裸 ID 数组且返回无参 Result.success() 空串
 */
export function removeBatchProjectApi(projectIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/build/removeBatch', projectIds)
}

/**
 * 导出项目清单：GET /project/build/outPutProject（Blob 鉴权下载，filter 与 /page 一致）
 * @backend-debt(BD-401) 响应流写出后末尾仍返回 Result.success() 且允许客户端传 entId 覆盖租户
 */
export function exportProjectApi(
  params: BuildProjectQueryParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/build/outPutProject', params, '项目清单.xls')
}

/** 产值/计量/累计支付汇总查询（getOutputStat：projectId + 登记起止日期） */
export interface ProjectOutputStatQuery {
  projectId?: number | string
  startTime?: string
  endTime?: string
}

/**
 * 产值/计量/累计支付汇总：GET /project/build/getOutputStat
 * @backend-debt(BD-402) 无权限与租户校验，直返弱 Map 且含历史拼写键 realrojectfunds
 */
export function getProjectOutputStatApi(
  params: ProjectOutputStatQuery
): Promise<ProjectOutputStat> {
  return http.get<ProjectOutputStat>('/project/build/getOutputStat', params)
}

/**
 * 法务冻结数据：GET /project/build/getFrozenData
 * @backend-debt(BD-402) 缺权限注解与 entId 租户校验
 */
export function getProjectFrozenDataApi(projectId: number | string): Promise<ProjectFrozenData> {
  return http.get<ProjectFrozenData>('/project/build/getFrozenData', { projectId })
}

/**
 * 项目总台账：POST /project/build/getProjectAllData
 * @backend-debt(BD-402) 误用 POST 接收弱 Map 且缺权限与租户校验
 */
export function getProjectAllDataApi(
  params: ProjectAllDataQuery
): Promise<PageResult<ProjectAllDataRow>> {
  return http.post<PageResult<ProjectAllDataRow>>('/project/build/getProjectAllData', params)
}

/**
 * 各类资金/成本弹窗明细：POST /project/build/getWindowData
 * @backend-debt(BD-402) 误用 POST 传弱 Map 直返散装 Map 且无租户隔离
 */
export function getProjectWindowDataApi(params: {
  projectId: number | string
  contractBigCategory: number | string
}): Promise<{ account?: number | string }> {
  return http.post<{ account?: number | string }>('/project/build/getWindowData', params)
}

/**
 * 主材应耗实耗对比弹窗：POST /project/build/getMaterialWindow
 * LI-111③：UI 输入 typeName，后端实际过滤 metericalType，此处完成映射。
 * @backend-debt(BD-402) 后端查询参数错拼为 metericalType 且无权限与租户校验
 */
export interface ProjectMaterialWindowRequest {
  projectId?: number | string
  pageNo?: number
  pageSize?: number
  metericalType?: number | string
}

export function getProjectMaterialWindowApi(
  params: ProjectMaterialWindowQuery
): Promise<{ pageInfo: PageResult<ProjectMaterialWindowRow> }> {
  const payload: ProjectMaterialWindowRequest = {
    projectId: params.projectId,
    pageNo: params.pageNo,
    pageSize: params.pageSize
  }
  if (params.typeName !== undefined && params.typeName !== null && params.typeName !== '') {
    payload.metericalType = params.typeName
  } else if (params.metericalType !== undefined && params.metericalType !== null) {
    payload.metericalType = params.metericalType
  }
  return http.post<{ pageInfo: PageResult<ProjectMaterialWindowRow> }>(
    '/project/build/getMaterialWindow',
    payload
  )
}

/**
 * 项目修改记录列表：GET /project/build/listProjectRec
 * @backend-debt(BD-402) 循环内逐行查 smUserService 形成 N+1 且缺权限与 entId 校验
 */
export function listProjectRecApi(projectId: number | string): Promise<ProjectRecItem[]> {
  return http.get<ProjectRecItem[]>('/project/build/listProjectRec', { projectId })
}

/**
 * 项目修改记录快照：POST /project/build/getProjectRec（query 参数 seqId）
 * 后端 controller/BuildProjectController.java:267-269 实返 BaseProjectDto
 * （dto/BaseProjectDto.java:11 extends StmProjectBase，:12-17 追加 rowNum 等 5 个名称字段），
 * 而非 ProjectFormInfoDto，故返回类型收敛为 ProjectBaseModel。
 * @backend-debt(BD-401) 只读快照误用 POST 且通过 URL query 传递 seqId，缺权限与 entId 校验
 */
export function getProjectRecApi(seqId: number | string): Promise<ProjectBaseModel> {
  return http.request<ProjectBaseModel>({
    method: 'POST',
    url: '/project/build/getProjectRec',
    params: { seqId }
  })
}

/**
 * 项目关联流程：GET /project/build/listBidProc
 * @backend-debt(BD-402) 路径沿用 listBidProc 命名错位且无权限与租户校验
 */
export function listProjectProcApi(projectId: number | string): Promise<ProjectProcItem[]> {
  return http.get<ProjectProcItem[]>('/project/build/listBidProc', { projectId })
}

/* ------------------------------------------------------------------ */
/* 二、财务/台账（finance、contract、invoice、goosPur）                  */
/* ------------------------------------------------------------------ */

/**
 * 项目保证金分页：POST /project/finance/pageDeposit
 * @backend-debt(BD-405) 详情页跨控制器直调财务分页且 POST 接收弱 Map
 */
export function pageProjectDepositApi(
  params: ProjectDepositQuery
): Promise<PageResult<ProjectDepositRow>> {
  return http.post<PageResult<ProjectDepositRow>>('/project/finance/pageDeposit', params)
}

/** 导出项目保证金：GET /project/finance/outPutDeposit */
export function exportProjectDepositApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/finance/outPutDeposit', undefined, '项目保证金.xls')
}

/**
 * 项目资金台账分页：POST /project/finance/pageAccount
 * @backend-debt(BD-405) 详情页跨控制器直调资金台账分页且 POST 接收弱 Map
 */
export function pageProjectAccountApi(
  params: ProjectAccountQuery
): Promise<PageResult<ProjectAccountRow>> {
  return http.post<PageResult<ProjectAccountRow>>('/project/finance/pageAccount', params)
}

/** 导出项目资金台账：GET /project/finance/outPutAccount */
export function exportProjectAccountApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/finance/outPutAccount', undefined, '项目台帐.xls')
}

/**
 * 合同台账分页：POST /project/contract/pageContract
 * 后端 service/impl/StmProjectContractServiceImpl.java:218-224 实返
 * { pageInfo: PageInfo<ContractVo>, sunContractData: List<SumContractData> }（sunContractData 为后端原样拼写），
 * 消费方经 normalizePageResult(unknown) 自动解包 pageInfo，零涟漪。
 * @backend-debt(BD-405) 汇总键拼写为 sunContractData 且响应包装异构
 */
export function pageProjectContractApi(
  params: ProjectContractQuery
): Promise<ProjectContractPageResult> {
  return http.post<ProjectContractPageResult>('/project/contract/pageContract', params)
}

/** 导出合同台账：GET /project/conbook/exportConbook */
export function exportProjectContractApi(
  projectId: number | string
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/conbook/exportConbook', { projectId }, '合同台账.xls')
}

/**
 * 财务发票台账分页：POST /project/invoice/getInvoice
 * @backend-debt(BD-405) 仅返 PageInfo 缺失顶部汇总字段且 POST 接收弱 Map
 */
export function pageProjectInvoiceApi(
  params: ProjectInvoiceQuery
): Promise<PageResult<ProjectInvoiceRow>> {
  return http.post<PageResult<ProjectInvoiceRow>>('/project/invoice/getInvoice', params)
}

/**
 * 物资结算单台账分页：POST /project/goosPur/pageGoodsPur
 * @backend-debt(BD-405) 路径保留历史错拼 goosPur 且 POST 接收弱 Map
 */
export function pageProjectGoodsPurApi(
  params: ProjectGoodsPurQuery
): Promise<PageResult<ProjectGoodsPurRow>> {
  return http.post<PageResult<ProjectGoodsPurRow>>('/project/goosPur/pageGoodsPur', params)
}

/* ------------------------------------------------------------------ */
/* 三、项目基本信息（/project/detail/*）                                */
/* ------------------------------------------------------------------ */

/**
 * 项目基本信息：GET /project/detail/get/formInfo
 * @backend-debt(BD-403) ProjectDetailController.getProjectFormInfo 无判空链式调用区域/字典方法易 NPE，硬编码字典键 projectProperty
 * @security-debt(SEC-402) ProjectDetailController 全部 17 个端点 0 权限注解且无 entId 归属校验
 */
export function getProjectFormInfoApi(projectId: number | string): Promise<ProjectFormInfo> {
  return http.get<ProjectFormInfo>('/project/detail/get/formInfo', { projectId })
}

/**
 * 更新项目基本信息：POST /project/detail/update/formInfo
 * @backend-debt(BD-403) 返回无参 Result.success() 空串且按 projectId 跨租户更新
 * @security-debt(SEC-402) ProjectDetailController.updateProjectFormInfo 无权限注解与租户归属校验
 */
export function updateProjectFormInfoApi(payload: ProjectFormInfo): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/project/detail/update/formInfo', payload)
}

/* ------------------------------------------------------------------ */
/* 四、成本工作表与材料清单（/billOfCostExcel/*）                        */
/* ------------------------------------------------------------------ */

/**
 * 上传成本/工作量 Excel：POST /billOfCostExcel/excel/upload（multipart）
 * @backend-debt(BD-404) 无权限注解与租户隔离，全量读入字节数组解析 Excel
 * @security-debt(SEC-400) BillOfCostsExcelController 全控制器 0 权限注解与租户校验
 */
export function uploadProjectCostExcelApi(
  file: File,
  projectId: number | string,
  onProgress?: (percent: number) => void
): Promise<ProjectCostExcelUploadResult> {
  return uploadFiles<ProjectCostExcelUploadResult>(
    '/billOfCostExcel/excel/upload',
    file,
    { projectId },
    onProgress
  )
}

/**
 * 成本/工作量清单分页：POST /billOfCostExcel/pageList
 * @backend-debt(BD-404) 误用 POST 传弱 Map 裸 Integer.valueOf 且无租户隔离
 * @security-debt(SEC-400) BillOfCostsExcelController.pageList 0 权限注解
 */
export function pageProjectCostWorkApi(
  params: ProjectCostWorkQuery
): Promise<PageResult<ProjectCostWorkRow>> {
  return http.post<PageResult<ProjectCostWorkRow>>('/billOfCostExcel/pageList', params)
}

/**
 * 新增/更新成本行：POST /billOfCostExcel/addRow
 * @backend-debt(BD-404) 单端点按 seqId 混用新增/更新且直绑持久化实体，返回无参空串
 * @security-debt(SEC-400) BillOfCostsExcelController.addRow 0 权限注解与租户隔离
 */
export function saveProjectCostRowApi(row: ProjectCostWorkRow): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/billOfCostExcel/addRow', row)
}

/**
 * 删除成本行（裸 rowId 请求体）：POST /billOfCostExcel/deleteRow
 * @backend-debt(BD-404) 接收裸 Long 请求体按 seqId 软删无 entId 校验，返回无参空串
 * @security-debt(SEC-400) BillOfCostsExcelController.deleteRow 0 权限注解
 */
export function deleteProjectCostRowApi(rowId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/billOfCostExcel/deleteRow', rowId)
}

/**
 * 材料清单（明细）分页：POST /billOfCostExcel/billOfMaterialPageList
 * @backend-debt(BD-400) ProjectWorkItemsMapper.selectBillOfMaterials 存在 3 处 ${sortOrder} 拼接与非白名单 sortBy 悬空 ORDER BY 500（LI-187②）
 * @security-debt(SEC-400) 经 sanitizeBillMaterialQuery 编译期与运行时严格白名单校验阻断 ORDER BY SQL 注入
 */
export function pageProjectBillMaterialApi(
  params: ProjectBillMaterialQuery
): Promise<PageResult<ProjectBillMaterialRow>> {
  const safeParams = sanitizeBillMaterialQuery(params)
  return http.post<PageResult<ProjectBillMaterialRow>>(
    '/billOfCostExcel/billOfMaterialPageList',
    safeParams
  )
}

/**
 * 材料清单（归总）分页：POST /billOfCostExcel/billOfMaterialGroup
 * @backend-debt(BD-400) 后端 Javadoc 已标 @deprecated（GROUP BY 不完整 + 3 处 ${sortOrder} SQL 注入）但端点未下线
 * @security-debt(SEC-400) 经 sanitizeBillMaterialQuery 编译期与运行时严格白名单校验阻断 ORDER BY SQL 注入
 */
export function pageProjectBillMaterialGroupApi(
  params: ProjectBillMaterialQuery
): Promise<PageResult<ProjectBillMaterialRow>> {
  const safeParams = sanitizeBillMaterialQuery(params)
  return http.post<PageResult<ProjectBillMaterialRow>>(
    '/billOfCostExcel/billOfMaterialGroup',
    safeParams
  )
}

/* ------------------------------------------------------------------ */
/* 五、子页签合同列表（/busi/pccrecord）                                 */
/* ------------------------------------------------------------------ */

/**
 * 子页签合同列表：POST /busi/pccrecord/getContractList
 * @backend-debt(BD-405) 误用 POST 传 Map 裸 Integer.valueOf 且无权限与租户隔离
 */
export function pageProjectSubItemContractApi(
  params: ProjectSubItemContractQuery
): Promise<PageResult<ProjectSubItemContractRow>> {
  return http.post<PageResult<ProjectSubItemContractRow>>('/busi/pccrecord/getContractList', params)
}
