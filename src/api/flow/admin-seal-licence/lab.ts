/**
 * 实验室合同用章与检测报告接口（任务卡 T-0049）
 * 覆盖：实验室项目合同用章申报审批、检测业务报告出具审批
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - admin_office/ProjectCachetApply.vue:518,582,680（/busi/lab 三件套）
 * - admin_office/ProjectCachetSubjectReport.vue:537,558,670,756
 *   （/busi/lab/getDetailList、/busi/lab/subjectReport 三件套）
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）
 *
 * @backend-debt(BD-283)
 * @security-debt(SEC-281)
 */

import { http } from '@/core/http'
import type {
  LabCcDetail,
  LabCcSavePayload,
  LabDetailProjectItem,
  LabSubjectReportDetail,
  LabSubjectReportSavePayload
} from './types'

/**
 * 获取实验室项目合同用章申报审批详情
 * 路径：GET /busi/lab/info，参数 { wfInstId }
 * 对照旧前端 ProjectCachetApply.vue:518
 */
export function getLabInfoApi(wfInstId: number | string): Promise<LabCcDetail> {
  return http.get<LabCcDetail>('/busi/lab/info', { wfInstId })
}

/**
 * 保存实验室项目合同用章申报审批
 * 路径：POST /busi/lab/save，响应 data 为 wfInstId（LabccController.java:53-57）
 * 对照旧前端 ProjectCachetApply.vue:680
 */
export function saveLabApi(payload: LabCcSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/lab/save', payload)
}

/**
 * 提交实验室项目合同用章申报审批
 * 路径：POST /busi/lab/submit，响应 data 为 wfInstId（LabccController.java:65-73）
 * 对照旧前端 ProjectCachetApply.vue:582
 */
export function submitLabApi(payload: LabCcSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/lab/submit', payload)
}

/**
 * 获取检测项目明细列表（项目 + 科目树）
 * 路径：GET /busi/lab/getDetailList，无参数
 * 对照旧前端 ProjectCachetSubjectReport.vue:537
 */
export function getLabDetailListApi(): Promise<LabDetailProjectItem[]> {
  return http.get<LabDetailProjectItem[]>('/busi/lab/getDetailList')
}

/**
 * 获取检测业务报告出具审批详情
 * 路径：GET /busi/lab/subjectReport/info，参数 { wfInstId }
 * 对照旧前端 ProjectCachetSubjectReport.vue:558
 */
export function getSubjectReportInfoApi(
  wfInstId: number | string
): Promise<LabSubjectReportDetail> {
  return http.get<LabSubjectReportDetail>('/busi/lab/subjectReport/info', { wfInstId })
}

/**
 * 保存检测业务报告出具审批
 * 路径：POST /busi/lab/subjectReport/save，响应 data 为 wfInstId（LabCcSubjectReportController.java:35-38）
 * 对照旧前端 ProjectCachetSubjectReport.vue:756
 */
export function saveSubjectReportApi(
  payload: LabSubjectReportSavePayload
): Promise<number | string> {
  return http.post<number | string>('/busi/lab/subjectReport/save', payload)
}

/**
 * 提交检测业务报告出具审批
 * 路径：POST /busi/lab/subjectReport/submit，响应 data 为 wfInstId（LabCcSubjectReportController.java:40-55）
 * 对照旧前端 ProjectCachetSubjectReport.vue:670
 */
export function submitSubjectReportApi(
  payload: LabSubjectReportSavePayload
): Promise<number | string> {
  return http.post<number | string>('/busi/lab/subjectReport/submit', payload)
}
