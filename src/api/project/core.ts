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
import type { PageResult } from '@/types/api'
import type { BuildProjectQueryParams } from './build'
import type {
  ProjectAccountQuery,
  ProjectAccountRow,
  ProjectAllDataQuery,
  ProjectAllDataRow,
  ProjectBaseModel,
  ProjectBillMaterialQuery,
  ProjectBillMaterialRow,
  ProjectContractPageResult,
  ProjectContractQuery,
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

/* ------------------------------------------------------------------ */
/* 一、项目查询/维护（/project/build/*）                                */
/* ------------------------------------------------------------------ */

/** 分页查询在建项目（直接复用 T-0011 既有函数；build.ts 仅按 T-0067 授权做类型加宽） */
export { listBuildRegistrantApi, pageBuildProjectApi } from './build'

/** 根据项目 ID 获取项目详情（含子表）：GET /project/build/get */
export function getProjectApi(projectId: number | string): Promise<ProjectDetailData> {
  return http.get<ProjectDetailData>('/project/build/get', { projectId })
}

/** 新增项目：POST /project/build/save */
export function saveProjectApi(payload: ProjectSavePayload): Promise<number | string> {
  return http.post<number | string>('/project/build/save', payload)
}

/** 修改项目：POST /project/build/update */
export function updateProjectApi(payload: ProjectSavePayload): Promise<unknown> {
  return http.post('/project/build/update', payload)
}

/** 删除单条项目：GET /project/build/remove（旧 store 即 GET） */
export function removeProjectApi(projectId: number | string): Promise<unknown> {
  return http.get('/project/build/remove', { projectId })
}

/** 批量删除项目：POST /project/build/removeBatch（裸 ID 数组） */
export function removeBatchProjectApi(projectIds: Array<number | string>): Promise<unknown> {
  return http.post('/project/build/removeBatch', projectIds)
}

/** 导出项目清单：GET /project/build/outPutProject（Blob 鉴权下载，filter 与 /page 一致） */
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

/** 产值/计量/累计支付汇总：GET /project/build/getOutputStat */
export function getProjectOutputStatApi(
  params: ProjectOutputStatQuery
): Promise<ProjectOutputStat> {
  return http.get<ProjectOutputStat>('/project/build/getOutputStat', params)
}

/** 法务冻结数据：GET /project/build/getFrozenData */
export function getProjectFrozenDataApi(projectId: number | string): Promise<ProjectFrozenData> {
  return http.get<ProjectFrozenData>('/project/build/getFrozenData', { projectId })
}

/** 项目总台账：POST /project/build/getProjectAllData */
export function getProjectAllDataApi(
  params: ProjectAllDataQuery
): Promise<PageResult<ProjectAllDataRow>> {
  return http.post<PageResult<ProjectAllDataRow>>('/project/build/getProjectAllData', params)
}

/** 各类资金/成本弹窗明细：POST /project/build/getWindowData */
export function getProjectWindowDataApi(params: {
  projectId: number | string
  contractBigCategory: number | string
}): Promise<{ account?: number | string }> {
  return http.post<{ account?: number | string }>('/project/build/getWindowData', params)
}

/**
 * 主材应耗实耗对比弹窗：POST /project/build/getMaterialWindow
 * LI-111③：UI 输入 typeName，后端实际过滤 metericalType，此处完成映射。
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

/** 项目修改记录列表：GET /project/build/listProjectRec */
export function listProjectRecApi(projectId: number | string): Promise<ProjectRecItem[]> {
  return http.get<ProjectRecItem[]>('/project/build/listProjectRec', { projectId })
}

/**
 * 项目修改记录快照：POST /project/build/getProjectRec（query 参数 seqId）
 * 后端 controller/BuildProjectController.java:267-269 实返 BaseProjectDto
 * （dto/BaseProjectDto.java:11 extends StmProjectBase，:12-17 追加 rowNum 等 5 个名称字段），
 * 而非 ProjectFormInfoDto，故返回类型收敛为 ProjectBaseModel。
 */
export function getProjectRecApi(seqId: number | string): Promise<ProjectBaseModel> {
  return http.request<ProjectBaseModel>({
    method: 'POST',
    url: '/project/build/getProjectRec',
    params: { seqId }
  })
}

/** 项目关联流程：GET /project/build/listBidProc */
export function listProjectProcApi(projectId: number | string): Promise<ProjectProcItem[]> {
  return http.get<ProjectProcItem[]>('/project/build/listBidProc', { projectId })
}

/* ------------------------------------------------------------------ */
/* 二、财务/台账（finance、contract、invoice、goosPur）                  */
/* ------------------------------------------------------------------ */

/** 项目保证金分页：POST /project/finance/pageDeposit */
export function pageProjectDepositApi(
  params: ProjectDepositQuery
): Promise<PageResult<ProjectDepositRow>> {
  return http.post<PageResult<ProjectDepositRow>>('/project/finance/pageDeposit', params)
}

/** 导出项目保证金：GET /project/finance/outPutDeposit */
export function exportProjectDepositApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/project/finance/outPutDeposit', undefined, '项目保证金.xls')
}

/** 项目资金台账分页：POST /project/finance/pageAccount */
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

/** 财务发票台账分页：POST /project/invoice/getInvoice */
export function pageProjectInvoiceApi(
  params: ProjectInvoiceQuery
): Promise<PageResult<ProjectInvoiceRow>> {
  return http.post<PageResult<ProjectInvoiceRow>>('/project/invoice/getInvoice', params)
}

/** 物资结算单台账分页：POST /project/goosPur/pageGoodsPur */
export function pageProjectGoodsPurApi(
  params: ProjectGoodsPurQuery
): Promise<PageResult<ProjectGoodsPurRow>> {
  return http.post<PageResult<ProjectGoodsPurRow>>('/project/goosPur/pageGoodsPur', params)
}

/* ------------------------------------------------------------------ */
/* 三、项目基本信息（/project/detail/*）                                */
/* ------------------------------------------------------------------ */

/** 项目基本信息：GET /project/detail/get/formInfo */
export function getProjectFormInfoApi(projectId: number | string): Promise<ProjectFormInfo> {
  return http.get<ProjectFormInfo>('/project/detail/get/formInfo', { projectId })
}

/** 更新项目基本信息：POST /project/detail/update/formInfo */
export function updateProjectFormInfoApi(payload: ProjectFormInfo): Promise<unknown> {
  return http.post('/project/detail/update/formInfo', payload)
}

/* ------------------------------------------------------------------ */
/* 四、成本工作表与材料清单（/billOfCostExcel/*）                        */
/* ------------------------------------------------------------------ */

/** 上传成本/工作量 Excel：POST /billOfCostExcel/excel/upload（multipart） */
export function uploadProjectCostExcelApi(
  file: File,
  projectId: number | string,
  onProgress?: (percent: number) => void
): Promise<{ importedCount?: number; totalRowCount?: number; skippedRowCount?: number }> {
  return uploadFiles('/billOfCostExcel/excel/upload', file, { projectId }, onProgress)
}

/** 成本/工作量清单分页：POST /billOfCostExcel/pageList */
export function pageProjectCostWorkApi(
  params: ProjectCostWorkQuery
): Promise<PageResult<ProjectCostWorkRow>> {
  return http.post<PageResult<ProjectCostWorkRow>>('/billOfCostExcel/pageList', params)
}

/** 新增/更新成本行：POST /billOfCostExcel/addRow */
export function saveProjectCostRowApi(row: ProjectCostWorkRow): Promise<unknown> {
  return http.post('/billOfCostExcel/addRow', row)
}

/** 删除成本行（裸 rowId 请求体）：POST /billOfCostExcel/deleteRow */
export function deleteProjectCostRowApi(rowId: number | string): Promise<unknown> {
  return http.post('/billOfCostExcel/deleteRow', rowId)
}

/** 材料清单（明细）分页：POST /billOfCostExcel/billOfMaterialPageList */
export function pageProjectBillMaterialApi(
  params: ProjectBillMaterialQuery
): Promise<PageResult<ProjectBillMaterialRow>> {
  return http.post<PageResult<ProjectBillMaterialRow>>(
    '/billOfCostExcel/billOfMaterialPageList',
    params
  )
}

/** 材料清单（归总）分页：POST /billOfCostExcel/billOfMaterialGroup */
export function pageProjectBillMaterialGroupApi(
  params: ProjectBillMaterialQuery
): Promise<PageResult<ProjectBillMaterialRow>> {
  return http.post<PageResult<ProjectBillMaterialRow>>(
    '/billOfCostExcel/billOfMaterialGroup',
    params
  )
}

/* ------------------------------------------------------------------ */
/* 五、子页签合同列表（/busi/pccrecord）                                 */
/* ------------------------------------------------------------------ */

/** 子页签合同列表：POST /busi/pccrecord/getContractList */
export function pageProjectSubItemContractApi(
  params: ProjectSubItemContractQuery
): Promise<PageResult<ProjectSubItemContractRow>> {
  return http.post<PageResult<ProjectSubItemContractRow>>('/busi/pccrecord/getContractList', params)
}
