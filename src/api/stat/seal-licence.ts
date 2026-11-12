/**
 * 印章证照域接口（任务卡 T-0036）：公章/项目章使用统计、证照返还统计、入退宿台账
 *
 * 对照旧前端（基准 commit 76d3468，只读路径 D:/hf-project/oa/frontend/src/）：
 * - store/modules/stat/index.js:17-35（pageSealUse / sealStatTimes / sealStatTrend）
 * - store/modules/stat/index.js:172-183（pageLicenceBack / licenceBackTrend 死映射不承接）
 * - views/stat/projectSealUse/Index.vue、sealUse/Index.vue、licenceBack/Index.vue、
 *   administrative/index.vue（页面直调 httpCall 的 4 条 /stay/rpt/* 接口一并收敛至此）
 *
 * 契约逐条对应 docs/checklists/stat.md 第六节 #1-#11；导出统一改带鉴权头的
 * Blob 下载（LI-118②），URL 严禁出现明文 token，参数键集与旧 window.open 拼接一致。
 */

import { downloadAndSaveBlob, http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type { StatDateRangeFields, StatPageFields, StatTrendBase } from './types'

/* ==================== 类型：公章/项目章使用统计 ==================== */

/**
 * 公章/项目章使用统计查询参数（旧①② paramData，核对表 2.2.2 / 契约 #1）
 * 两页仅 `wfCode` 不同：'projectSealUse' / 'sealUse'（g1·G-19：共用端点与权限码）
 */
export interface SealUseStatParams extends StatDateRangeFields, StatPageFields {
  /** 是否关联项目：'' 请选择 / '1' 是 / '0' 否（字符串） */
  isProject?: string
  /** 公章申请部门名称 */
  orgName?: string
  /** 统计维度：查询链路内部被改为 1（按部门）/2（按公章）后调 statTimes；导出恒 '' */
  statType?: string | number
  /** 公章名称（用户字典 sealDesc 的 keyValue） */
  sealDesc?: string
  /** 流程编码：'projectSealUse'（项目章页）/ 'sealUse'（公章页），全文件唯一实质差异 */
  wfCode?: string
}

/** 公章/项目章使用统计明细行（旧① fields，核对表 2.2.5） */
export interface SealUseStatItem {
  applyManName?: string
  orgName?: string
  sealName?: string
  practiceSeal?: string
  isProject?: number | string
  projectName?: string
  useDesc?: string
  applyDate?: string
  [key: string]: unknown
}

/** 用章走势响应行（契约 #2：`{xAxis, yAxis}`） */
export interface SealUseTrendItem extends StatTrendBase {
  yAxis?: number | string
}

/** 用章次数统计响应行（契约 #3：statType=1 取 orgName/times，=2 取 sealName/times） */
export interface SealUseTimesItem {
  orgName?: string
  sealName?: string
  times?: number | string
  [key: string]: unknown
}

/* ==================== 类型：证照返还统计 ==================== */

/**
 * 证照返还统计查询参数（旧③ paramData，核对表 2.4.2 / 契约 #4）
 * `cateId` 为动态键：未选类型时不存在；选中「全部」根节点时为 '0'（g1·G-09）
 */
export interface LicenceBackStatParams extends StatDateRangeFields, StatPageFields {
  ownerName?: string
  cateName?: string
  professionalName?: string
  /** 证照类型树选中节点 cateId（动态键，原样保留） */
  cateId?: string | number
}

/** 证照返还统计明细行（旧③ fields，核对表 2.4.5） */
export interface LicenceBackStatItem {
  applyManName?: string
  applyDate?: string
  ownerName?: string
  cateName?: string
  professionalName?: string
  useDesc?: string
  useTime?: string
  backTime?: string
  dayFee?: number | string
  useDay?: number | string
  totalFee?: number | string
  finishTime?: string
  [key: string]: unknown
}

/**
 * 证照返还统计分页响应（契约 #4：`res.data.pageInfo` 为分页对象；
 * `sum` 汇总对象旧展示被注释，不迁移，索引签名透传）
 */
export interface LicenceBackPageResult extends PageResult<LicenceBackStatItem> {
  pageInfo: PageResult<LicenceBackStatItem>
  [key: string]: unknown
}

/* ==================== 类型：入退宿统计（administrative） ==================== */

/** 入退宿统计查询参数（旧④ staffContractParam，核对表 2.5.1） */
export interface StayRptPageParams extends StatPageFields {
  stayPerson?: string
  /** 类型：'' 请选择 / '1' 入宿 / '0' 退宿（字符串，与表单内数字值不同） */
  inOutStay?: string
  /** 冗余死参数：无对应控件恒空串，契约要求原样保留（g1·G-15） */
  remark?: string
}

/** 入退宿统计明细行（旧④ fields；ordNum/inOutStayName 由前端生成） */
export interface StayRptItem {
  seqId?: number | string
  stayPerson?: string
  deptName?: string
  goodsName?: string
  phone?: string
  /** 1 入宿 / 0 退宿（数字值） */
  inOutStay?: number | string
  stayNumber?: string
  stayDate?: string | number
  remark?: string
  [key: string]: unknown
}

/** 入退宿新增/修改提交体（旧④ formData 展平，核对表 2.5.4；stayDate 为毫秒时间戳） */
export interface StayRptSavePayload {
  seqId?: number | string
  stayPerson?: string
  deptName?: string
  /** 性别：1 男 / 0 女（数字值） */
  sex?: number | string
  /** 入退宿：1 入宿 / 0 退宿（数字值） */
  inOutStay?: number | string
  /** 是否长期入住：1 是 / 0 否 */
  isContinue?: number | string
  stayNumber?: string
  /** 入退宿日期（毫秒时间戳；空值 ''，旧 util.formatTimeStamp） */
  stayDate?: number | string
  goodsName?: string
  phone?: string
  remark?: string
  /** 隐藏字段：随提交体一并上送（旧④ 144-152） */
  staffName?: string
  state?: number | string
  companyState?: number | string
  orgId?: number | string
  stFileId?: number | string
  [key: string]: unknown
}

/* ==================== 接口函数 ==================== */

/**
 * 公章/项目章使用统计明细分页
 * 路径：POST /rpt/sealUse/pageSealUse（契约 #1；两页共用，仅 param.wfCode 区分）
 * 对照旧 store:17-21、projectSealUse/Index.vue:321-323；响应 res.data 为分页对象
 */
export function pageSealUseApi(params: SealUseStatParams): Promise<PageResult<SealUseStatItem>> {
  return http.post<PageResult<SealUseStatItem>>('/rpt/sealUse/pageSealUse', params)
}

/**
 * 用章次数统计（一鱼两吃：statType=1 按部门取 orgName/times，=2 按公章取 sealName/times）
 * 路径：POST /rpt/sealUse/statTimes（契约 #3）
 * 对照旧 store:24-28、projectSealUse/Index.vue:334-348；响应 res.data.list 为占比数据
 */
export function sealStatTimesApi(params: SealUseStatParams): Promise<PageResult<SealUseTimesItem>> {
  return http.post<PageResult<SealUseTimesItem>>('/rpt/sealUse/statTimes', params)
}

/**
 * 用章申请走势
 * 路径：POST /rpt/sealUse/statTrend（契约 #2）
 * 对照旧 store:31-35；响应 res.data 数组 `{xAxis, yAxis}`
 */
export function sealStatTrendApi(params: SealUseStatParams): Promise<SealUseTrendItem[]> {
  return http.post<SealUseTrendItem[]>('/rpt/sealUse/statTrend', params)
}

/**
 * 用章统计导出（项目章页与公章页共用端点，靠 param.wfCode 区分，g1·G-19）
 * 路径：GET /rpt/sealUse/export（契约 #10）
 * 对照旧 projectSealUse/Index.vue:377-387、sealUse/Index.vue:383（旧 window.open 直拼
 * ?token=）；LI-118② 改 Blob 鉴权下载，参数集与旧逐键拼接一致（含 wfCode、空值键）
 */
export function exportSealUseApi(
  params: SealUseStatParams,
  filename = '公章使用统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/sealUse/export', params, filename)
}

/**
 * 证照返还统计分页
 * 路径：POST /rpt/licenceBack/pageLicenceBack（契约 #4）
 * 对照旧 store:172-176、licenceBack/Index.vue:381-384；注意响应取值路径特殊：
 * `res.data.pageInfo` 为分页对象（sum=res.data 的汇总展示旧被注释，不迁移）
 */
export function pageLicenceBackApi(params: LicenceBackStatParams): Promise<LicenceBackPageResult> {
  return http.post<LicenceBackPageResult>('/rpt/licenceBack/pageLicenceBack', params)
}

/**
 * 证照返还统计导出
 * 路径：GET /rpt/licenceBack/export（契约 #11）
 * 对照旧 licenceBack/Index.vue:452-460；参数含动态 cateId（含「全部」根节点 '0'）
 */
export function exportLicenceBackApi(
  params: LicenceBackStatParams,
  filename = '证照返还统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/licenceBack/export', params, filename)
}

/**
 * 入退宿统计分页（旧页直调 httpCall，本卡收敛进 src/api/，D18 零直调 axios）
 * 路径：POST /stay/rpt/pageStay（契约 #6）
 * 对照旧 administrative/index.vue:432-450；查询体含冗余 remark:'' 原样保留（g1·G-15）
 */
export function pageStayRptApi(params: StayRptPageParams): Promise<PageResult<StayRptItem>> {
  return http.post<PageResult<StayRptItem>>('/stay/rpt/pageStay', params)
}

/**
 * 入退宿新增（seqId 为空时走此分支）
 * 路径：POST /stay/rpt/save（契约 #7）
 * 对照旧 administrative/index.vue:384-399；stayDate 为毫秒时间戳（旧 util.formatTimeStamp）
 */
export function saveStayRptApi(data: StayRptSavePayload): Promise<unknown> {
  return http.post('/stay/rpt/save', data)
}

/**
 * 入退宿修改（seqId 非空时走此分支；旧「未点行直接编辑误走新增」行为由视图层保真，g1·G-12）
 * 路径：POST /stay/rpt/update（契约 #8）
 * 对照旧 administrative/index.vue:385-391
 */
export function updateStayRptApi(data: StayRptSavePayload): Promise<unknown> {
  return http.post('/stay/rpt/update', data)
}

/**
 * 入退宿删除
 * 路径：GET /stay/rpt/deleteStayRpt，query seqId（契约 #9）
 * 对照旧 administrative/index.vue:463-472
 */
export function deleteStayRptApi(seqId: number | string): Promise<unknown> {
  return http.get('/stay/rpt/deleteStayRpt', { seqId })
}

/*
 * 不承接（死映射，LI-118③ 口径）：
 * - licenceBackTrend → POST /rpt/licenceBack/statTrend（store:179-183）：
 *   旧 licenceBack/Index.vue:322 映射 action 但调用整段被注释（:412-420），从不发起请求。
 */
