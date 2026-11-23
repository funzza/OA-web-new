/**
 * 工作台首页数据接口函数
 * 来源后端：dashboardController.java, StaffHandler.java, StmScheduleInfoServiceImpl.java
 * 来源旧前端：src/views/index/Index.vue, src/views/personal/show/ScheduleEdit.vue
 * 字段契约证据：
 * - 信息条目 IndexInfo.java（StmInfoMapper.xml:98-126 listIndex 为 si.* + hasAttachs）
 * - 信息分组 StmInfoServiceImpl.java:441-468（map 仅放 bigCate / bigCateName / infos）
 * - 日程 ScheduleDto.java 继承 StmScheduleInfo.java（StmScheduleInfoMapper.xml:22-32 baseSql）
 * - 通讯录 StaffBrief.java（listContact）与 StaffBaseExtend.java（listSubStaff / listSameOrgStaff）
 * - 文件 BidDatumVo.java（StmBidDatumMapper.xml:84-90 queryDatumflag）
 */

import { http } from '@/core/http'
import type { OaEmptyResult } from '@/types/api'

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
 * 路径：POST /busi/index/listInfoByBigCates（dashboardController.java:49-56）
 * @backend-debt(BD-001) 条目包装类字段 importance/hasAttachs 为空时序列化为 ""，消费侧须做空串守卫
 * @backend-debt(BD-006) 纯只读门户栏目聚合查询误用 POST 传大类编码 JSON 数组
 * @backend-debt(BD-172) StmInfoServiceImpl 按大类循环执行 N+1 查询且字典值缺失时直接触发空指针异常
 */
export function listInfoByBigCatesApi(
  bigCates: Array<string | number>
): Promise<InfoCategoryGroup[]> {
  return http.post<InfoCategoryGroup[]>('/busi/index/listInfoByBigCates', bigCates)
}

/**
 * 查询指定某一天的日程列表（someDay 格式 yyyy-MM-dd）
 * 路径：GET /busi/index/listSchedule（dashboardController.java:83-86）
 * @backend-debt(BD-001) 日程数值与枚举包装类属性在 null 时序列化为 ""，回填时须显式判空串
 * @backend-debt(BD-011) 查询按 yyyy-MM-dd 日期串过滤，而返回与写入时间戳混用毫秒长整型与格式化串
 * @backend-debt(BD-173) 个人日程管理接口耦合挂载于门户首页控制器 /busi/index/* 之下
 */
export function listScheduleApi(params: { someDay: string }): Promise<ScheduleItem[]> {
  return http.get<ScheduleItem[]>('/busi/index/listSchedule', params)
}

/**
 * 保存工作日程（新增），后端返回新日程 schId
 * 路径：POST /busi/index/saveSchedule（dashboardController.java:93-101）
 * @backend-debt(BD-004) 新增返回的 64 位雪花主键 schId 以 JSON number 裸返
 * @backend-debt(BD-011) 写入要求 startTime/endTime 传 13 位毫秒时间戳，与查询日期串协议分裂
 * @backend-debt(BD-173) 直接绑定持久化实体 StmScheduleInfo 入参，缺乏独立创建 DTO 与服务端字段校验
 */
export function saveScheduleApi(payload: SchedulePayload): Promise<number | string | '' | null> {
  return http.post<number | string | '' | null>('/busi/index/saveSchedule', payload)
}

/**
 * 修改工作日程，后端 Result.success() 无数据体
 * 路径：POST /busi/index/updateSchedule（dashboardController.java:108-112）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: "" 空串
 * @backend-debt(BD-007) 新增返回主键而修改返回无参空串，统一以 OaEmptyResult 承接
 * @backend-debt(BD-009) 后端直接调用 update 覆盖实体字段，前端须通过全字段载荷防列丢失
 * @backend-debt(BD-173) 日程更新未独立拆分个人日程资源路由且入参直绑数据库表实体
 * @security-debt(SEC-170) 后端 updateSchedule 无权限注解且未核验 createUser/entId 归属，存在跨用户篡改风险
 */
export function updateScheduleApi(payload: SchedulePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/index/updateSchedule', payload)
}

/**
 * 删除工作日程，后端 Result.success() 无数据体
 * 路径：GET /busi/index/removeSchedule（dashboardController.java:119-124）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: "" 空串
 * @backend-debt(BD-006) 物理删除个人日程写操作误用幂等 GET 方法
 * @backend-debt(BD-007) 删除成功返回无参空载荷，统一收敛为 OaEmptyResult
 * @backend-debt(BD-173) 删除端点仅凭单参数 schId 裸删记录，未遵循 REST DELETE 资源规范
 * @security-debt(SEC-170) 后端 removeSchedule 零归属校验直接 deleteById，任意登录用户可越权删除他人日程
 */
export function removeScheduleApi(params: { schId: number | string }): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/busi/index/removeSchedule', params)
}

/**
 * 查询最近联系人
 * 路径：GET /busi/index/listContact（dashboardController.java:63-76）
 * @backend-debt(BD-174) 与 StaffHandler /staff/base/listContact 重复暴露完全同构的最近联系人查询端点
 */
export function listContactApi(params?: { staffName?: string | null }): Promise<ContactItem[]> {
  return http.get<ContactItem[]>('/busi/index/listContact', params)
}

/**
 * 查询我的下属员工
 * 路径：GET /staff/base/listSubStaff（StaffHandler.java:446-455，关联 SEC-150）
 * @backend-debt(BD-174) 门户通讯录跨 /busi/index 与 /staff/base 双控制器拼装且无结果条数封顶
 */
export function listSubStaffApi(params?: { staffName?: string | null }): Promise<ContactItem[]> {
  return http.get<ContactItem[]>('/staff/base/listSubStaff', params)
}

/**
 * 查询同部门员工
 * 路径：GET /staff/base/listSameOrgStaff（StaffHandler.java:289-298，关联 SEC-150）
 * @backend-debt(BD-174) 门户同部门通讯录无分页上限，大部门下一次性全量连表返回员工联系方式
 */
export function listSameOrgStaffApi(params?: {
  staffName?: string | null
}): Promise<ContactItem[]> {
  return http.get<ContactItem[]>('/staff/base/listSameOrgStaff', params)
}

/**
 * 查询首页资料文件列表
 * 路径：GET /busi/index/filedownList（dashboardController.java:145-149）
 * bidId 为标量入参（旧前端 Index.vue:278-296 传 this.param.bidId=0，http.js:66 `data && ...`
 * 对 0 短路故不发查询串）；后端 StmBidDatumMapper.xml:84-90 固定查 bid_id=0 共享根目录，
 * 入参不参与 SQL，此处按旧形态原样透传保持契约零擅改
 * @backend-debt(BD-001) 查询 SQL 未投影 bid_flag 列导致 BidDatumVo.bidFlag 恒为空串 ""
 * @backend-debt(BD-174) 形参 bidId 被底层 SQL 硬编码 bid_id=0 静默忽略，且同控制器残留废弃 /fileList1
 * @security-debt(SEC-171) 相邻姊妹端点 /busi/index/fileList1 漏传 entId 存在跨租户资料枚举风险，前端严禁调用
 */
export function filedownListApi(bidId: number | string = 0): Promise<FileDocItem[]> {
  return http.get<FileDocItem[]>('/busi/index/filedownList', bidId)
}
