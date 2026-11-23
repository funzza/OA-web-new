/**
 * 项目资料管理（我的资料 / 上传资料）与流程委托接口
 * 覆盖路由：/myProfile、/myProfile/list、/myProfile/detail、/filedown、/filedown/index、
 *          /processEntrust、/processEntrust/index
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/myProfile/Index.vue:112-118,224-234,322-348,356-377（我的资料列表查询与参数组装）
 * - src/views/myProfile/Detail.vue:100-104,194-198,293-307,308-328（详情列表查询与上传）
 * - src/views/filedown/Index.vue:117-123,364-386（资料详细查询，多 createman 筛选项）
 * - src/views/processEntrust/Index.vue:151-156,399-409,456-476,597-627（流程委托查询与新增）
 * - src/views/processEntrust/UserGrid.vue:51-58,145-166（受托人选人分页，pageSize 固定 5）
 * - src/store/modules/profile/index.js:13-47（七个资料操作 action 的路径与请求体）
 * - src/components/Business/ProjectModal/ProjectModal.vue:159-191（登记人与项目分页）
 * - src/components/Business/DatumModal/DatumModal.vue:149-173（目标文件夹查询）
 * 对照后端：
 * - BidDatumController.java:35,48-50,68-70,89-91,122-123,153-155,181-183,199-200
 * - StmBidDatumServiceImpl.java:43-175、StmBidDatumMapper.java:18-45、StmBidDatumMapper.xml:21-92
 * - BidDatumQueryDto.java:16-63、BidDatumVo.java:16-48、BidDatumMcDto / BidDatumRenameDto / BidDatumUploadDto
 * - WfEntrustController.java:38,51-73,81-82,100-104,115-124
 * - DefWfEntrustServiceImpl.java:37-122、DefWfEntrustMapper.xml:20-74
 * - BuildProjectController.java:277-281（GET /project/build/listRegistrant）、BidController.java:120-124（POST /busi/bid/page）
 * - StaffHandler.java:72-78（GET /staff/base/page）
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import { pageStaffApi, type StaffItem } from '@/api/staff'

/**
 * 资料行契约（POST /bid/datum/pageDatum 列表行，字段见 BidDatumVo.java:16-48 与 StmBidDatumMapper.xml:37-44）
 * @backend-debt(BD-001) Jackson2Object 全局 null -> "" 导致空主键/枚举列返回空串
 * @backend-debt(BD-004) 64 位 Long 主键 datumId/attachId 裸返 JSON number，前端统一兼容 number | string
 * @backend-debt(BD-182) BidDatumVo 与 StmBidDatumMapper.xml 无 createman 列，且 bidFlag/datumName/bidName 依赖单层关联子查询计算
 */
export interface DatumItem {
  /** 资料ID */
  datumId?: number | string
  /** 资料名称（文件夹时为所属项目名，见 mapper datumName 计算列） */
  datumName?: string
  /** 附件ID（普通文件才有值） */
  attachId?: number | string
  /**
   * 项目标识：1 文件夹（项目）/ 0 普通文件
   * 依据 StmBidDatumMapper.xml:39 `case when d.attach_id > 0 then 0 else 1 end bidFlag`
   */
  bidFlag?: number | string
  /** 修改时间（后端 ObjectMapper 固定序列化为 'yyyy-MM-dd HH:mm:ss' 字符串） */
  modifyTime?: string
  /** 所属项目（顶层资料固定为「全部项目」，见 mapper bidName 计算列） */
  bidName?: string
  /**
   * 上传者：旧前端 filedown/Index.vue:176 将该列声明在 fields 中（后端 BidDatumVo 与
   * StmBidDatumMapper.xml:37-44 查询列均无此字段，运行时恒缺省为空串），按旧契约保留可选字段
   */
  createman?: string
}

/** 资料分页查询参数（对齐旧三个页面 paramData 与 pageDatumList 组装结果，冗余参数原样保留） */
export interface DatumPageParams {
  pageNo?: number
  pageSize?: number
  datumName?: string
  /** 上级资料ID，顶层填 0；datumName 非空时旧实现删除该字段以支持全局搜索 */
  upperDatumId?: number | string
  deleteMark?: number
  /** 目标文件夹查询时固定传 1（mapper 仅识别 bidFlag == 1） */
  bidFlag?: number
  dateFrom?: string
  dateTo?: string
  /** 仅 /filedown/index 发送（LI-089：默认与重置均须带 ''；后端 DTO 无该字段，按旧契约透传） */
  createman?: string
}

/** 上传资料请求体（BidDatumUploadDto） */
export interface DatumUploadPayload {
  datumId: number | string
  fileIds: Array<number | string>
}

/** 重命名资料请求体（BidDatumRenameDto） */
export interface DatumRenamePayload {
  datumId: number | string
  toName: string
}

/** 复制到 / 移动到请求体（BidDatumMcDto） */
export interface DatumMovePayload {
  fromDatumIds: Array<number | string>
  toDatumId: number | string
}

/** 添加项目资料文件夹请求体：bidId 数组（BidDatumController.java:50） */
export type DatumAddBidPayload = Array<number | string>

/** 删除资料请求体：datumId 数组（BidDatumController.java:70） */
export type DatumDelPayload = Array<number | string>

/** 登记人下拉项（GET /project/build/listRegistrant，键名见 StmProjectBaseMapper.xml:190-208 的 registrant / registrantName） */
export interface DatumRegistrantItem {
  registrant: number | string
  registrantName: string
}

/**
 * 投标项目分页查询参数（POST /busi/bid/page，BidController.java:120-124 收 Map<String, String>）
 * 仅发送旧 ProjectModal.vue:169-176 实际发送的四个字段；后端 StmBidMapper.xml:61-127
 * 另支持 registrantName / projectCode / projectName / startTime / endTime 等筛选项，本页面不使用
 */
export interface DatumProjectPageParams {
  registrant?: string | number
  keyword?: string
  pageNo?: number
  pageSize?: number
}

/** 投标项目行契约（BidDto，字段见 StmBidMapper.xml:35-58 baseSql：sb.* + registrantName 等） */
export interface DatumProjectItem {
  bidId?: number | string
  projectCode?: string
  projectName?: string
  registrantName?: string
  /** 前端选中态（旧 ProjectModal.vue:182-184 逐行置 false） */
  checked?: boolean
}

/** 流程委托行契约（GET /wf/entrust/page 列表行，字段见 WfEntrustMsg.java:16-24 与 DefWfEntrustMapper.xml:20-28） */
export interface EntrustItem {
  entrustId?: number | string
  entrustUserId?: number | string
  entrustUserName?: string
  trusteeUserId?: number | string
  trusteeUserName?: string
  wfId?: number | string
  wfName?: string
  /** 后端序列化为 'yyyy-MM-dd HH:mm:ss' 字符串，前端按 yyyy-MM-dd 展示 */
  beginDate?: string
  endDate?: string
}

/**
 * 流程委托分页查询参数
 * 分页查询（旧 processEntrust/Index.vue:151-156,456-463，查询日期格式 'YYYY-MM-DD'）：
 * beginDate / endDate / trusteeUserName / wfId；
 * 可委托流程列表（LI-098 按旧契约透传，旧 Index.vue:399-405 固定附带）：
 * wfName / state / deleteMark / pageNo / pageSize
 */
export interface EntrustPageParams {
  beginDate?: string
  endDate?: string
  trusteeUserName?: string
  wfId?: string | number
  wfName?: string
  state?: number
  deleteMark?: number
  pageNo?: number
  pageSize?: number
}

/** 可委托流程行契约（GET /wf/entrust/listWf，后端返回 DefWfInfo 列表，本页面仅用 wfId / wfName） */
export interface EntrustWfItem {
  wfId?: number | string
  wfName?: string
}

/** 新增流程委托请求体（WfEntrustData.java:15-19 + 旧前端额外发送的 trusteeUserName） */
export interface EntrustAddPayload {
  /** 毫秒时间戳（旧契约，util.js:172-175 formatTimeStamp） */
  beginDate: number | ''
  endDate: number | ''
  trusteeUserName: string
  trusteeUserId: number | string
  wfIds: Array<number | string>
}

/** 删除流程委托请求体：entrustId 数组（WfEntrustController.java:116） */
export type EntrustDelPayload = Array<number | string>

/** 受托人选人分页参数（旧 UserGrid.vue:51-58 的 paramData，pageSize 固定 5） */
export interface EntrustStaffParams {
  staffName?: string
  state?: number
  hasUser?: number
  deleteMark?: number
  pageNo?: number
  pageSize?: number
}

/**
 * 分页查询资料
 * 路径：POST /bid/datum/pageDatum
 * 对照旧 store/modules/profile/index.js:13-17 与后端 BidDatumController.java:199-214
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON 请求体
 * @backend-debt(BD-181) StmBidDatumMapper.xml:63-65 queryDatum 搜索条件 `and d.datum_name like ... or d.bid_id in (...)` 漏加括号，OR 优先级击穿 ent_id 与 delete_mark 过滤
 * @backend-debt(BD-182) BidDatumQueryDto 与 BidDatumVo 均缺失 createman 字段（LI-089），且列表展示列依赖逐行标量子查询
 * @security-debt(SEC-181) /bid/datum/pageDatum 缺失 @RequiresPermissions 注解，叠加 OR 括号漏写存在跨租户资料检索越界风险
 */
export function pageDatumApi(params?: DatumPageParams): Promise<PageResult<DatumItem>> {
  return http.post<PageResult<DatumItem>>('/bid/datum/pageDatum', params)
}

/**
 * 添加项目资料文件夹（支持批量）
 * 路径：POST /bid/datum/addBid，请求体为裸 bidId 数组，成功返回无参 Result.success()
 * 对照旧 store/modules/profile/index.js:18-22 与后端 BidDatumController.java:48-65
 * @backend-debt(BD-001) 无参 Result.success() 的 null data 被序列化为空字符串 ""
 * @backend-debt(BD-006) 请求体直接绑定裸数组 List<Long> 而非标准语义化 DTO
 * @backend-debt(BD-007) 写操作成功返回空载荷 Result.success()，未返回新建目录主键集合
 * @backend-debt(BD-182) StmBidDatumServiceImpl.addBid 逐条同步查询插入且未校验目标 bidId 是否属于当前租户 ent_id
 */
export function addBidDatumApi(bidIds: DatumAddBidPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/bid/datum/addBid', bidIds)
}

/**
 * 上传资料文件
 * 路径：POST /bid/datum/uploadDatum，成功返回无参 Result.success()
 * 对照旧 store/modules/profile/index.js:23-27 与后端 BidDatumController.java:181-196
 * @backend-debt(BD-001) 无参 Result.success() 的 null data 被序列化为空字符串 ""
 * @backend-debt(BD-007) 写操作成功返回空载荷 Result.success()
 * @backend-debt(BD-182) StmBidDatumServiceImpl.java:135-140 注释掉父节点 bidId 继承逻辑并将 bidId 硬编码为 0L，深层子目录文件归属项目信息丢失
 */
export function uploadDatumApi(payload: DatumUploadPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/bid/datum/uploadDatum', payload)
}

/**
 * 重命名资料
 * 路径：POST /bid/datum/reNameDatum，成功返回无参 Result.success()
 * 对照旧 store/modules/profile/index.js:28-32 与后端 BidDatumController.java:153-178
 * @backend-debt(BD-001) 无参 Result.success() 的 null data 被序列化为空字符串 ""
 * @backend-debt(BD-007) 更新成功返回空载荷 Result.success()
 * @backend-debt(BD-012) 路径使用非标准驼峰拼写 `/bid/datum/reNameDatum`
 * @backend-debt(BD-181) StmBidDatumMapper.java:39-40 误用 @Select 注解执行 UPDATE 语句且漏写 ent_id 与 modify_time
 * @security-debt(SEC-181) reNameDatum 底层 SQL 未校验 datum_id 所属 ent_id，存在跨租户篡改资料名称风险
 */
export function renameDatumApi(payload: DatumRenamePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/bid/datum/reNameDatum', payload)
}

/**
 * 移动资料
 * 路径：POST /bid/datum/moveTo，成功返回无参 Result.success()
 * 对照旧 store/modules/profile/index.js:33-37 与后端 BidDatumController.java:89-110
 * @backend-debt(BD-001) 无参 Result.success() 的 null data 被序列化为空字符串 ""
 * @backend-debt(BD-007) 更新成功返回空载荷 Result.success()
 * @backend-debt(BD-180) StmBidDatumMapper.xml:21-27 moveTo 未校验 ent_id 归属且缺失父子目录环路检测（可将父目录移入自身子目录形成死循环）
 * @security-debt(SEC-181) moveTo 按主键批量改写 upper_datum_id 而未核验源/目标目录租户边界
 */
export function moveDatumApi(payload: DatumMovePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/bid/datum/moveTo', payload)
}

/**
 * 复制资料
 * 路径：POST /bid/datum/copyTo，成功返回无参 Result.success()
 * 对照旧 store/modules/profile/index.js:44-48 与后端 BidDatumController.java:121-142
 * @backend-debt(BD-001) 无参 Result.success() 的 null data 被序列化为空字符串 ""
 * @backend-debt(BD-007) 复制成功返回空载荷 Result.success()
 * @backend-debt(BD-180) StmBidDatumServiceImpl.java:95-116 仅用单层 for (Long fromDatumId : fromDatumIds) 浅拷贝顶层单行（BeanUtils.copyProperties 并直接共用原物理 attachId 插入，传入目录 ID 时子文件全部漏拷），且未核验源/目标目录 ent_id
 */
export function copyDatumApi(payload: DatumMovePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/bid/datum/copyTo', payload)
}

/**
 * 删除资料（支持批量）
 * 路径：POST /bid/datum/delDatum，请求体为 datumId 数组，成功返回无参 Result.success()
 * 对照旧 store/modules/profile/index.js:38-42 与后端 BidDatumController.java:68-86
 * @backend-debt(BD-001) 无参 Result.success() 的 null data 被序列化为空字符串 ""
 * @backend-debt(BD-006) 删除动作误用 POST 绑定裸主键数组 List<Long>
 * @backend-debt(BD-007) 删除成功返回空载荷 Result.success()
 * @backend-debt(BD-180) StmBidDatumServiceImpl.java:63-71 递归将子孙 ID 收集进 datumIds 后，第 70 行却误传原始 ids 调 mapper.delDatum，导致子目录与子文件全部沦为孤儿未软删，且 SQL 漏写 ent_id
 * @security-debt(SEC-181) delDatum 按主键直删未校验 ent_id 租户边界
 */
export function delDatumApi(ids: DatumDelPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/bid/datum/delDatum', ids)
}

/**
 * 获取项目登记人列表
 * 路径：GET /project/build/listRegistrant
 * 对照旧 ProjectModal.vue:159-164 与后端 BuildProjectController.java:277-281（跨模块关联项目立项控制器）
 * @backend-debt(BD-001) Jackson2Object 全局 null -> "" 序列化污染
 * @backend-debt(BD-004) registrant 雪花主键裸返 JSON number
 */
export function listDatumRegistrantApi(): Promise<DatumRegistrantItem[]> {
  return http.get<DatumRegistrantItem[]>('/project/build/listRegistrant')
}

/**
 * 分页查询投标登记项目
 * 路径：POST /busi/bid/page
 * 对照旧 ProjectModal.vue:174-191 与后端 BidController.java:120-124（跨模块关联投标管理控制器）
 * @backend-debt(BD-005) 后端以 @RequestBody Map<String, String> 接收分页参数并直接 Integer.parseInt，空串即触发 500
 * @backend-debt(BD-006) 纯只读分页查询误用 POST Map 弱契约
 */
export function pageDatumProjectApi(
  params?: DatumProjectPageParams
): Promise<PageResult<DatumProjectItem>> {
  return http.post<PageResult<DatumProjectItem>>('/busi/bid/page', params)
}

/**
 * 分页查询流程委托
 * 路径：GET /wf/entrust/page
 * 对照旧 processEntrust/Index.vue:464 与后端 WfEntrustController.java:81-97
 * @backend-debt(BD-005) DefWfEntrustServiceImpl.java:100-106 对 pageNo/pageSize 直接 Integer.parseInt，空串将抛 NumberFormatException
 * @backend-debt(BD-011) 查询入参要求 'yyyy-MM-dd' 字符串，而同模块新增入参要求毫秒时间戳，日期协议前后分裂（LI-090）
 * @backend-debt(BD-184) DefWfEntrustServiceImpl.java:111-113 仅当 params.entId 为空才注入当前会话 entId，客户端显式传参可覆盖租户过滤
 * @security-debt(SEC-180) GET /wf/entrust/page 缺失 @RequiresPermissions 注解且允许外部 entId 参数覆盖租户边界
 */
export function pageEntrustApi(params?: EntrustPageParams): Promise<PageResult<EntrustItem>> {
  return http.get<PageResult<EntrustItem>>('/wf/entrust/page', params)
}

/**
 * 获取可委托的业务流程列表
 * 路径：GET /wf/entrust/listWf
 * 对照旧 processEntrust/Index.vue:399-408 与后端 WfEntrustController.java:51-73
 * @backend-debt(BD-001) 空列表分支返回无参 Result.success()，经 null -> "" 序列化后返回空串 ""
 * @backend-debt(BD-007) 有数据时返回 DefWfInfo[]、无数据时返回空串 ""，由本防腐层统一归一为 []
 * @backend-debt(BD-183) WfEntrustController.listWf 跨 Controller 直接调用 wfController.listCateWf(0) 并忽略前端传入的全部筛选与分页参数（LI-098）
 */
export async function listEntrustWfApi(params?: EntrustPageParams): Promise<EntrustWfItem[]> {
  const res = await http.get<EntrustWfItem[] | OaEmptyResult>('/wf/entrust/listWf', params)
  return Array.isArray(res) ? res : []
}

/**
 * 新增流程委托
 * 路径：POST /wf/entrust/add，成功返回无参 Result.success()
 * 对照旧 processEntrust/Index.vue:621 与后端 WfEntrustController.java:100-112
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-007) 创建成功返回空载荷 Result.success()，未返回新建 entrustId 列表
 * @backend-debt(BD-011) beginDate/endDate 要求传毫秒时间戳，与 page 接口的 'yyyy-MM-dd' 字符串分裂
 * @backend-debt(BD-184) DefWfEntrustMapper.xml:68-74 checkIsEntrusted 仅拦截完全包含区间（begin_date <= beginDate AND end_date >= endDate），漏检部分重叠与反向包含的重复委托日期区间
 */
export function addEntrustApi(payload: EntrustAddPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/entrust/add', payload)
}

/**
 * 删除流程委托
 * 路径：POST /wf/entrust/delete，请求体为 entrustId 数组，成功返回无参 Result.success()
 * 对照旧 processEntrust/Index.vue:590 与后端 WfEntrustController.java:114-124
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 删除动作误用 POST 接收裸主键数组 List<Long>
 * @backend-debt(BD-007) 删除成功返回空载荷 Result.success()
 * @backend-debt(BD-184) DefWfEntrustServiceImpl.deleteEntrust 直接按主键批量删除，无租户与委托人状态校验
 * @security-debt(SEC-180) /wf/entrust/delete 未核验被删记录的 entrustUserId 与 entId，非管理员亦可越权解除他人流程委托
 */
export function delEntrustApi(ids: EntrustDelPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/entrust/delete', ids)
}

/**
 * 受托人选人分页薄封装
 * 路径：GET /staff/base/page（委托 src/api/staff 的 pageStaffApi，避免重复定义同一路径）
 * 固定附带 state: 1、hasUser: 1、deleteMark: 0，pageSize 缺失兜底 5
 * 对照旧 processEntrust/UserGrid.vue:51-58,145-150 与后端 StaffHandler.java:72-78（关联公共选人接口）
 * @backend-debt(BD-001) Jackson2Object 全局 null -> "" 序列化污染
 * @backend-debt(BD-005) 委托复用 /staff/base/page 分页契约（旧 UserGrid.vue 曾误绑 pageNum 导致翻页失效 LI-090）
 */
export function pageEntrustTrusteeApi(params?: EntrustStaffParams): Promise<PageResult<StaffItem>> {
  return pageStaffApi({
    staffName: params?.staffName ?? '',
    state: params?.state ?? 1,
    hasUser: params?.hasUser ?? 1,
    deleteMark: params?.deleteMark ?? 0,
    pageNo: params?.pageNo ?? 1,
    pageSize: params?.pageSize ?? 5
  })
}
