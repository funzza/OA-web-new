/**
 * 花名册管理接口（人事档案域：/crm/rosterManage）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/crm/staff/RosterManage.vue（导入/导出/87 列花名册）
 * 后端对照：RosterController.java（/roster）
 * 落实 LI-018：不引入任何客户端 xlsx 解析库，导入上传后端解析（FormData 字段名 file），导出走后端地址。
 */

import { http, uploadFiles, downloadAndSaveBlob } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'

/**
 * 花名册分页行（后端 roster 表全字段，87 列展示）
 * 字段来源：Roster.java（roster 表全列）与 RosterMapper.xml:4-97 BaseResultMap；
 * 分页/导出走后端 queryRoster（RosterMapper.xml:312-317 `select * from roster where ent_id = #{entId}`），
 * 故 deleteMark/entId 等基础列同样随行返回，一并声明避免伪造或漏字段。
 */
export interface RosterItem {
  id: number | string
  company?: string
  project?: string
  department?: string
  name?: string
  post?: string
  state?: number | string
  inTime?: number | string
  workYear?: number | string
  departureTime?: number | string
  departureReason?: string
  gender?: number | string
  birthday?: number | string
  monthBirth?: number | string
  age?: number | string
  nation?: string
  politicalStatus?: number | string
  maritalStatus?: number | string
  phone?: string
  idCard?: string
  idTerm?: string
  province?: string
  county?: string
  currentAddress?: string
  domicileAddress?: string
  contractNo?: string
  contractPeriod?: string
  contractStartDate?: number | string
  contractEndDate?: number | string
  emailAccounts?: string
  emergencyContact?: string
  contactRelationship?: string
  contactPhone?: string
  educationBackground1?: string
  educationStartDate1?: number | string
  educationEndDate1?: number | string
  educationMode1?: string
  graduateSchool1?: string
  major1?: string
  educationBackground2?: string
  educationStartDate2?: number | string
  educationEndDate2?: number | string
  educationMode2?: string
  graduateSchool2?: string
  major2?: string
  title?: string
  credentials?: string
  otherCredentials?: string
  startWorkDate?: number | string
  professionWorkYear?: number | string
  professionManageYear?: number | string
  historyHiredate1?: number | string
  historyResignationTime1?: number | string
  historyCompany1?: string
  historyPost1?: string
  historyHiredate2?: number | string
  historyResignationTime2?: number | string
  historyCompany2?: string
  historyPost2?: string
  historyHiredate3?: number | string
  historyResignationTime3?: number | string
  historyCompany3?: string
  historyPost3?: string
  projectJoinDate1?: number | string
  projectEndDate1?: number | string
  projectScale1?: string
  projectPost1?: string
  projectJoinDate2?: number | string
  projectEndDate2?: number | string
  projectScale2?: string
  projectPost2?: string
  projectJoinDate3?: number | string
  projectEndDate3?: number | string
  projectScale3?: string
  projectPost3?: string
  contractNo1?: string
  contractPeriod1?: string
  contractStartDate1?: number | string
  contractEndDate1?: number | string
  contractNo2?: string
  contractPeriod2?: string
  contractStartDate2?: number | string
  contractEndDate2?: number | string
  contractNo3?: string
  contractPeriod3?: string
  contractStartDate3?: number | string
  contractEndDate3?: number | string
  /** 删除标志（Roster.java:725-726 delete_mark；RosterMapper.xml:95 BaseResultMap 显式映射） */
  deleteMark?: number | string
  /** 所属企业ID（Roster.java:728-729 ent_id；RosterMapper.xml:96 BaseResultMap 显式映射） */
  entId?: number | string
}

/** 花名册分页参数（旧 RosterManage.vue:173-176 仅 pageNo/pageSize） */
export interface RosterQueryParams {
  pageNo?: number
  pageSize?: number
}

/**
 * 分页查询花名册：POST /roster/pageRoster（RosterController.java:102-113）
 * @backend-debt(BD-001) 87 列花名册可空数值/日期列经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-006) 纯只读分页误用 POST 动词
 * @backend-debt(BD-014) 第 105 行先调用 query.setEntId 后才在 107 行判空（死代码判空）
 * @backend-debt(BD-506) 87 列宽表全量透传敏感 PII 字段且缺乏字段级裁剪
 * @security-debt(SEC-500) 零权限注解，任意登录员工可翻阅全企业身份证号与住址花名册
 */
export function pageRosterApi(params?: RosterQueryParams): Promise<PageResult<RosterItem>> {
  return http.post<PageResult<RosterItem>>('/roster/pageRoster', params)
}

/**
 * 导入花名册 Excel
 * 路径：POST /roster/excel/upload，multipart/form-data，表单字段名固定为 file（后端 RosterController.java:54-67）
 * 后端解析成功后会执行 updateStaffInfoToSys() 反写系统员工表，返回 Result.success().setMessage("导入成功")
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 导入成功无结构化导入统计回执，仅返回空串与 message
 * @backend-debt(BD-506) StaffRosterDataListener 硬编码 entId=1L、用 == "" 判空并无租户物理硬删同身份证行后全局反写员工表
 * @security-debt(SEC-500) 零权限注解，任意普通员工上传 Excel 即可覆写系统人事与账号档案
 */
export async function uploadRosterExcelApi(
  file: File,
  onProgress?: (percent: number) => void
): Promise<OaEmptyResult> {
  return uploadFiles<OaEmptyResult>('/roster/excel/upload', file, undefined, onProgress)
}

/**
 * 导出花名册
 * 路径：GET /roster/download（后端 RosterController.java:79-94 EasyExcel 全量导出）
 * 走仓库统一下载工具（token 经请求头注入，避免 URL 暴露 token）
 * @backend-debt(BD-044) 响应头 Content-Type 为 xlsx 但文件名后缀拼错为 .xls 导致本地 Excel 告警
 * @backend-debt(BD-506) 全量导出 87 列敏感花名册缺乏字段脱敏与导出审计
 * @security-debt(SEC-500) 零权限注解，任意登录员工可一键导出全员身份证与住址花名册
 */
export function downloadRosterApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/roster/download', undefined, '员工花名册.xlsx')
}
