/**
 * 检测业务管理模块接口（任务卡 T-0030，/busi/lab/* 与 /busi/lab/subjectReport/*）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/detectionServiceManagement/index.vue:225（getList）
 * - src/views/detectionServiceManagement/index.vue:273（finishProject）
 * - src/views/detectionServiceManagement/index.vue:283（detailDown，旧 window.open 直拼 token）
 * - src/views/detectionServiceManagement/detail.vue:318（getDetail）
 * - src/views/detectionServiceManagement/detail.vue:336（getReportDetailList）
 * - src/views/detectionServiceManagement/detail.vue:350（getSubjectList）
 * - src/views/detectionServiceManagement/detail.vue:364（getReportList）
 * - src/views/detectionServiceManagement/detail.vue:391（getAttach）
 * - src/views/detectionServiceManagement/detail.vue:403（finishSubject）
 *
 * 对照后端：
 * - busi/controller/LabccController.java:121-140（getList）
 * - busi/controller/LabccController.java:143-179（getSubjectList）
 * - busi/controller/LabccController.java:181-187（getDetail）
 * - busi/controller/LabccController.java:189-197（finishProject）
 * - busi/controller/LabccController.java:199-257（detailDown，响应头文件名「检测报告明细表.xlsx」）
 * - busi/controller/LabCcSubjectReportController.java:67-85（getReportList）
 * - busi/controller/LabCcSubjectReportController.java:109-126（getReportDetailList）
 * - busi/controller/LabCcSubjectReportController.java:128-132（getAttach）
 * - busi/controller/LabCcSubjectReportController.java:134-142（finishSubject）
 */

import { downloadAndSaveBlob, http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import type {
  BidDetectionFileItem,
  LabCcDetail,
  LabCcListItem,
  LabCcListParams,
  LabCcReportDetailParams,
  LabCcReportListParams,
  LabCcSubjectItem,
  LabCcSubjectParams,
  LabCcSubjectReportItem
} from './types'

/**
 * 检测项目分页查询
 * 路径：POST /busi/lab/getList
 * 对照旧 index.vue:225 与 LabccController.java:121-140（后端 Map<String,String>，
 * mapper 条件键与旧传参逐字一致，见 StmLabCcMapper.xml:46-73）
 *
 * @backend-debt(BD-472) POST 传 Map 裸 Integer.parseInt 且 StmLabCcMapper.selectList 完全缺失 ent_id 租户隔离
 * @security-debt(SEC-470) LabccController 端点 0 权限注解且查询无租户隔离
 */
export function getLabListApi(params: LabCcListParams): Promise<PageResult<LabCcListItem>> {
  return http.post<PageResult<LabCcListItem>>('/busi/lab/getList', params)
}

/**
 * 导出检测报告明细表
 * 路径：GET /busi/lab/detailDown
 * 对照旧 index.vue:279-286（旧为 window.open 在 URL 直拼 ?token=）
 * LI-109④：改为带鉴权头的 Blob 下载，URL 严禁出现明文 token；
 * 查询参数与旧 obj2String(param) 同键（含 pageNo/pageSize，原样保留）
 *
 * @backend-debt(BD-472) StmLabCcMapper.xml:101 漏写 #{} 致 ent_id = entId 恒真（LI-182③），硬编码 apply_date>="2023-03-01"，空结果 excelList.get(i).get(0) 越界崩溃
 * @security-debt(SEC-470) 检测明细导出无权限注解且因 ent_id = entId 恒真触发全平台跨租户数据泄漏
 */
export function exportLabDetailApi(params: LabCcListParams): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/busi/lab/detailDown', params, '检测报告明细表.xlsx')
}

/**
 * 结束检测项目
 * 路径：GET /busi/lab/finishProject
 * 对照旧 index.vue:269-277（旧 finishProject(data.item.wfInstId)，将 wfInstId 作
 * projectId 传参；接口契约零改动原样保留，候选旧问题已上报）
 *
 * @backend-debt(BD-473) 误用 GET 写库且参数名 projectId 实按 wfInstId 主键查改（LI-182④），返回无参空串
 * @security-debt(SEC-470) LabccController.finishProject 无权限注解且不校 entId 归属
 */
export function finishLabProjectApi(projectId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/busi/lab/finishProject', { projectId })
}

/**
 * 检测项目详情
 * 路径：GET /busi/lab/getDetail
 * 对照旧 detail.vue:314-331 与 LabccController.java:181-187
 *
 * @backend-debt(BD-474) getDetail 按 wfInstId 直查无 ent_id 归属过滤
 * @security-debt(SEC-470) LabccController.getDetail 无权限注解与租户隔离
 */
export function getLabDetailApi(wfInstId: number | string): Promise<LabCcDetail> {
  return http.get<LabCcDetail>('/busi/lab/getDetail', { wfInstId })
}

/**
 * 检测科目分页查询
 * 路径：POST /busi/lab/getSubjectList
 * 对照旧 detail.vue:346-357 与 LabccController.java:143-179
 * 注：旧以 projectId = wfInstId 传参且不带分页参数（后端默认 1/10），原样保留
 *
 * @backend-debt(BD-474) POST 传 Map 裸 parseInt，且循环内 N+1 查报告算 reportState、SQL 无 ent_id 隔离
 * @security-debt(SEC-470) LabccController.getSubjectList 无权限注解与租户隔离
 */
export function getLabSubjectListApi(
  params: LabCcSubjectParams
): Promise<PageResult<LabCcSubjectItem>> {
  return http.post<PageResult<LabCcSubjectItem>>('/busi/lab/getSubjectList', params)
}

/**
 * 报告明细列表（项目维度）
 * 路径：POST /busi/lab/subjectReport/getReportDetailList
 * 对照旧 detail.vue:333-344 与 LabCcSubjectReportController.java:109-126
 *
 * @backend-debt(BD-474) POST 传 Map 裸 parseInt 且 StmLabCcSubjectReportMapper.selectDetailList 无 ent_id 隔离
 * @security-debt(SEC-470) LabCcSubjectReportController 全部端点 0 权限注解与租户隔离
 */
export function getReportDetailListApi(
  params: LabCcReportDetailParams
): Promise<PageResult<LabCcSubjectReportItem>> {
  return http.post<PageResult<LabCcSubjectReportItem>>(
    '/busi/lab/subjectReport/getReportDetailList',
    params
  )
}

/**
 * 报告用印记录列表（科目维度）
 * 路径：POST /busi/lab/subjectReport/getReportList
 * 对照旧 detail.vue:359-376 与 LabCcSubjectReportController.java:67-85
 *
 * @backend-debt(BD-474) POST 传 Map 裸 parseInt 且 selectList 缺失 ent_id 隔离
 * @security-debt(SEC-470) LabCcSubjectReportController.getReportList 无权限注解
 */
export function getReportListApi(
  params: LabCcReportListParams
): Promise<PageResult<LabCcSubjectReportItem>> {
  return http.post<PageResult<LabCcSubjectReportItem>>(
    '/busi/lab/subjectReport/getReportList',
    params
  )
}

/**
 * 报告附件列表
 * 路径：GET /busi/lab/subjectReport/getAttach
 * 对照旧 detail.vue:388-395 与 LabCcSubjectReportController.java:128-132
 *
 * @backend-debt(BD-474) getAttach 按 wfInstId 直查附件表无 ent_id 归属校验
 * @security-debt(SEC-470) LabCcSubjectReportController.getAttach 无权限注解
 */
export function getReportAttachApi(wfInstId: number | string): Promise<BidDetectionFileItem[]> {
  return http.get<BidDetectionFileItem[]>('/busi/lab/subjectReport/getAttach', { wfInstId })
}

/**
 * 结束检测科目
 * 路径：GET /busi/lab/subjectReport/finishSubject
 * 对照旧 detail.vue:396-407 与 LabCcSubjectReportController.java:134-142
 *
 * @backend-debt(BD-473) 误用 GET 写库更新检测科目完结态（LI-183②）且返回无参 Result.success() 空串
 * @security-debt(SEC-470) LabCcSubjectReportController.finishSubject 无权限注解且无 ent_id 校验
 */
export function finishSubjectApi(subjectId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/busi/lab/subjectReport/finishSubject', { subjectId })
}
