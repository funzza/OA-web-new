/**
 * 工作台首页数据接口函数
 * 来源后端：dashboardController.java, ScheduleController.java, StaffBaseController.java
 * 来源旧前端：src/views/index/Index.vue, src/views/personal/show/ScheduleEdit.vue
 * 字段契约证据：
 * - 信息条目 IndexInfo.java（StmInfoMapper.xml:98-126 listIndex 为 si.* + hasAttachs）
 * - 信息分组 StmInfoServiceImpl.java:441-468（map 仅放 bigCate / bigCateName / infos）
 * - 日程 ScheduleDto.java 继承 StmScheduleInfo.java（StmScheduleInfoMapper.xml:22-32 baseSql）
 * - 通讯录 StaffBrief.java（listContact）与 StaffBaseExtend.java（listSubStaff / listSameOrgStaff）
 * - 文件 BidDatumVo.java（StmBidDatumMapper.xml:84-90 queryDatumflag）
 */

import { http } from '@/core/http'

/**
 * 首页信息条目（后端 IndexInfo.java:11-17）
 * importance / hasAttachs 契约依据：后端为包装类 Integer（IndexInfo.java:16-17），
 * 且 Jackson2Object 全局把 JSON null 序列化为 ""，线上可能返回 ""，消费侧必须做空串守卫
 */
export interface InfoItem {
  infoId?: number | string
  wfInstId?: number | string
  infoTitle?: string
  bigCate?: number | string
  issueDate?: string
  importance?: number | string
  hasAttachs?: number | string
}

/** 首页信息分类分组（后端 StmInfoServiceImpl.java:441-468 组装的 Map） */
export interface InfoCategoryGroup {
  bigCate?: number | string
  bigCateName?: string
  infos: InfoItem[]
}

/**
 * 工作日程条目（后端 ScheduleDto.java = StmScheduleInfo.java + 5 个名称派生字段）
 * 注意：后端 Jackson2Object 全局把 null 序列化为 ""，数值字段消费前必须做空串非空守卫
 */
export interface ScheduleItem {
  schId?: number | string
  entId?: number | string
  schType?: number | string
  schTitle?: string
  schRecord?: string
  schToUser?: number | string
  schToUserName?: string
  /** 重要程度契约依据：后端 StmScheduleInfo.java:48 为包装类 Integer，null 序列化为 ""，线上可能返回 ""，消费侧必须做空串守卫 */
  importance?: number | string
  importanceName?: string
  remType?: number | string
  remTypeName?: string
  startTime?: number | string
  endTime?: number | string
  createTime?: number | string
  createUser?: number | string
  createUserName?: string
  schTypeName?: string
}

/**
 * 新增/更新日程载荷（后端 StmScheduleInfo.java，POST JSON 反序列化）
 * startTime / endTime 为 13 位毫秒时间戳（旧前端 util.formatTimeStamp 语义）
 * schType / importance 标注 number | string：旧前端下拉与回填均按原值透传，
 * 且后端 Jackson2Object 全局把 null 序列化为 ""，故不做数值强转
 */
export interface SchedulePayload {
  schId?: number | string
  schTitle: string
  schRecord: string
  startTime: number
  endTime: number
  schType: number | string
  schToUser?: number | string
  schToUserName?: string
  importance?: number | string
}

/** 通讯录联系人条目（后端 StaffBrief.java:10-17 / StaffBaseExtend.java 公共字段） */
export interface ContactItem {
  staffId?: number | string
  staffName?: string
  staffNo?: string
  orgName?: string
  mobile?: string
  officePhone?: string
  email?: string
}

/**
 * 首页文件资料条目（后端 BidDatumVo.java:21-48）
 * bidFlag 契约依据：后端为包装类 Integer（BidDatumVo.java:36），且 StmBidDatumMapper.xml:84-90
 * queryDatumflag 为 `select *` 无 bid_flag 列，运行时恒为 null 序列化出的 ""，消费侧必须做空串守卫
 */
export interface FileDocItem {
  datumId?: number | string
  datumName?: string
  attachId?: number | string
  bidFlag?: number | string
  modifyTime?: string
  bidName?: string
}

/**
 * 批量按信息大类查询首页展示信息
 * 路径：POST /busi/index/listInfoByBigCates
 */
export function listInfoByBigCatesApi(
  bigCates: Array<string | number>
): Promise<InfoCategoryGroup[]> {
  return http.post<InfoCategoryGroup[]>('/busi/index/listInfoByBigCates', bigCates)
}

/**
 * 查询指定某一天的日程列表（someDay 格式 yyyy-MM-dd）
 * 路径：GET /busi/index/listSchedule
 */
export function listScheduleApi(params: { someDay: string }): Promise<ScheduleItem[]> {
  return http.get<ScheduleItem[]>('/busi/index/listSchedule', params)
}

/**
 * 保存工作日程（新增），后端返回新日程 schId
 * 路径：POST /busi/index/saveSchedule
 */
export function saveScheduleApi(payload: SchedulePayload): Promise<number | null> {
  return http.post<number | null>('/busi/index/saveSchedule', payload)
}

/**
 * 修改工作日程，后端 Result.success() 无数据体
 * 路径：POST /busi/index/updateSchedule
 */
export function updateScheduleApi(payload: SchedulePayload): Promise<null> {
  return http.post<null>('/busi/index/updateSchedule', payload)
}

/**
 * 删除工作日程，后端 Result.success() 无数据体
 * 路径：GET /busi/index/removeSchedule
 */
export function removeScheduleApi(params: { schId: number | string }): Promise<null> {
  return http.get<null>('/busi/index/removeSchedule', params)
}

/**
 * 查询最近联系人
 * 路径：GET /busi/index/listContact
 */
export function listContactApi(params?: { staffName?: string | null }): Promise<ContactItem[]> {
  return http.get<ContactItem[]>('/busi/index/listContact', params)
}

/**
 * 查询我的下属员工
 * 路径：GET /staff/base/listSubStaff
 */
export function listSubStaffApi(params?: { staffName?: string | null }): Promise<ContactItem[]> {
  return http.get<ContactItem[]>('/staff/base/listSubStaff', params)
}

/**
 * 查询同部门员工
 * 路径：GET /staff/base/listSameOrgStaff
 */
export function listSameOrgStaffApi(params?: {
  staffName?: string | null
}): Promise<ContactItem[]> {
  return http.get<ContactItem[]>('/staff/base/listSameOrgStaff', params)
}

/**
 * 查询首页资料文件列表
 * 路径：GET /busi/index/filedownList
 * bidId 为标量入参（旧前端 Index.vue:278-296 传 this.param.bidId=0，http.js:66 `data && ...`
 * 对 0 短路故不发查询串）；后端 StmBidDatumMapper.xml:84-90 固定查 bid_id=0 共享根目录，
 * 入参不参与 SQL，此处按旧形态原样透传保持契约零擅改
 */
export function filedownListApi(bidId: number | string = 0): Promise<FileDocItem[]> {
  return http.get<FileDocItem[]>('/busi/index/filedownList', bidId)
}
