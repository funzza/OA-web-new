/**
 * 员工与人员接口
 * 对照旧前端：src/store/modules/crm/staff/index.js:15-26、src/views/crm/staff/StaffSelector.vue:61-69,182-185、src/components/user/SelectUser.vue:139-150
 * 后端对照：StaffHandler.java:72-88（page/validPage）、DefStaffBaseMapper.xml:58-156（staffInfo SQL 与 findStaff 过滤条件）
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/**
 * 兼职信息行（后端 DefStaffPartTime + StaffPartTimeDto 扩展字段）
 * 字段来源：busi/domain/DefStaffPartTime.java:11-60（seqId/staffId/orgId/superiorId/postId/stationId/company/project/deleteMark）
 *          staff/dto/StaffPartTimeDto.java:13-15（orgName/superior/stationName）
 * 注意：后端 Jackson2Object 全局把 null 序列化为 ""，主键与机构/岗位 ID 判空必须显式 `!== '' && != null`
 */
export interface StaffPartTimeInfo {
  /** 兼职行主键（def_staff_part_time.seq_id） */
  seqId?: number | string
  staffId?: number | string
  orgId?: number | string
  orgName?: string
  superiorId?: number | string
  superior?: string
  postId?: number | string
  stationId?: number | string
  stationName?: string
  company?: string
  project?: string
  deleteMark?: number | string
}

/**
 * 员工信息项数据契约（GET /staff/base/page、/staff/base/valid/page 的 data.list 元素）
 * 字段来源（逐一对照后端源码，严禁臆造）：
 * - staff/domain/DefStaffBase.java:15-264（def_staff_base 全列，含 @Transient idCard）
 * - staff/dto/StaffBaseExtend.java:18-29（staffInfo SQL 关联扩展列 orgName/superiorName/staffStateName/
 *   stationName/postName/titleName/subordinateNum/imagePath/avatarPath/userId/partTimeInfoList）
 * - DefStaffBaseMapper.xml:58-107（staffInfo SQL：sb.* + 上述扩展列）
 */
export interface StaffItem {
  staffId: number | string
  staffName: string
  /* ---- DefStaffBase（def_staff_base 表字段） ---- */
  namePinyin?: string
  initial?: string
  entId?: number | string
  orgId?: number | string
  sex?: number | string
  staffNo?: string
  superiorId?: number | string
  superior?: string
  staffState?: number | string
  stationId?: number | string
  postId?: number | string
  title?: string
  ranks?: string
  dutyDesc?: string
  officeLocation?: string
  speciality?: string
  hobby?: string
  mobile?: string
  officePhone?: string
  otherPhone?: string
  fax?: string
  email?: string
  offerAddr?: string
  imageId?: number | string
  state?: number | string
  createTime?: number | string
  createManId?: number | string
  modifyTime?: number | string
  modifyManId?: number | string
  deleteMark?: number
  openId?: string
  company?: string
  project?: string
  birthday?: number | string
  birthdayMonth?: string
  age?: number | string
  officeDate?: number | string
  emergency?: string
  emergencyPhone?: string
  province?: string
  county?: string
  address?: string
  jobLevel?: number | string
  /** 身份证号（DefStaffBase.java:255-256 @Transient；staffInfo SQL 取 def_staff_detail.id_card） */
  idCard?: string
  /* ---- StaffBaseExtend（staffInfo SQL 关联扩展列） ---- */
  orgName?: string
  superiorName?: string
  staffStateName?: string
  stationName?: string
  postName?: string
  titleName?: string
  subordinateNum?: number | string
  imagePath?: string
  avatarPath?: string
  /** 员工用户ID（StaffBaseExtend.java:27；staffInfo SQL 为 IFNULL(su.user_id, 0)） */
  userId?: number | string
  partTimeInfoList?: StaffPartTimeInfo[]
}

/**
 * 员工分页查询参数契约
 * 字段来源：DefStaffBaseMapper.xml:110-156（findStaff 的 entId/curEntId/orgId/state/deleteMark/staffName/
 * stationName/hasMobile/hasUser/valid 过滤条件）+ LI-055（isOnLine 为旧前端筛选项，后端 SQL 未消费，
 * 按接口契约零改动原则原样保留透传）
 */
export interface StaffQueryParams {
  pageNo?: number
  pageSize?: number
  entId?: number | string
  /** 按当前企业过滤（DefStaffBaseMapper.xml:118-119，findStaff 的 `AND sb.ent_id = #{curEntId}` 条件） */
  curEntId?: number | string
  orgId?: number | string
  staffName?: string
  stationName?: string
  loginName?: string
  hasUser?: boolean | string | number | null
  /** LI-055：上线筛选参数（旧 SelDealMan.vue 透传，后端 findStaff SQL 未过滤，原样保留） */
  isOnLine?: number | string | null
  /** 有手机号筛选（DefStaffBaseMapper.xml:142-144） */
  hasMobile?: number | string | boolean | null
  state?: number | string
  deleteMark?: number
  valid?: number
}

/**
 * 分页查询员工信息
 * 路径：GET /staff/base/page（StaffHandler.java:72-78）
 * @backend-debt(BD-001) 员工扩展宽表可空数值/日期列经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-005) 入参采用弱类型 Map<String, String> 手工解析分页参数，空串易致转换异常
 * @backend-debt(BD-150) 公共选人列表直接复用 38+ 列人事全量连表 SQL，且静默忽略前端传入的 isOnLine 参数
 * @security-debt(SEC-150) 接口无权限注解且无 pageSize 上限，连带返回手机号与身份证等过度冗余字段
 */
export function pageStaffApi(params?: StaffQueryParams): Promise<PageResult<StaffItem>> {
  return http.get<PageResult<StaffItem>>('/staff/base/page', params)
}

/**
 * 分页查询有效员工信息（用于人员选择弹窗等）
 * 路径：GET /staff/base/valid/page（StaffHandler.java:84-87）
 * @backend-debt(BD-001) 员工扩展列 null 值序列化为 ""，消费端判空须显式防御空串
 * @backend-debt(BD-005) 接收弱契约查询 Map 手工分页，且底层 Mapper 存在 LEFT JOIN 右表 ent_id 过滤退化
 * @backend-debt(BD-150) 选人弹窗接口未裁剪最小名片 DTO，全量下发 DefStaffBase 与扩展字段
 * @security-debt(SEC-150) 无单页条数封顶与字段级脱敏，可被大 pageSize 批量枚举企业通讯录与敏感属性
 */
export function pageValidStaffApi(params?: StaffQueryParams): Promise<PageResult<StaffItem>> {
  return http.get<PageResult<StaffItem>>('/staff/base/valid/page', params)
}

/**
 * 员工详情查询契约（GET /staff/base/infoDetail 响应）
 * 字段来源（逐一对照后端源码，严禁臆造）：
 * - staff/domain/DefStaffDetail.java:11-121（def_staff_detail 全列：staffId/inTime/startWorkDate/
 *   idCard/maritalStatus/politicalStatus/nextDate/workYear/professionWorkYear/professionManageYear/
 *   departureTime/departureReason/idTerm/expatriateHoliday/workYearHoliday/haveAnnualVacation）
 * - staff/dto/StaffDetailExtend.java:18-25（字典名字段 maritalStatusName/politicalStatusName/
 *   educationName/degreeName/healthName + partTimeList）
 * - StaffHandler.java:255-266（infoDetail 返回 StaffDetailExtend，并按需挂接 partTimeList）
 * 注意：本接口仅返回 def_staff_detail 列 + 字典名 + partTimeList，不含 def_staff_base 基表列
 * （如 staffName/orgId/sex/mobile 等），因此不继承 StaffItem，避免伪造不存在的基表字段；
 * 除 staffId 外均可空（后端 Jackson2Object 全局把 null 序列化为 ""，判空需 `!== '' && != null`）。
 */
export interface StaffDetailInfo {
  staffId: number | string
  inTime?: number | string
  startWorkDate?: string
  idCard?: string
  maritalStatus?: number | string
  politicalStatus?: number | string
  nextDate?: number | string
  workYear?: number | string
  professionWorkYear?: string
  professionManageYear?: string
  departureTime?: number | string
  departureReason?: string
  idTerm?: string
  expatriateHoliday?: number | string
  workYearHoliday?: number | string
  haveAnnualVacation?: number | string
  maritalStatusName?: string
  politicalStatusName?: string
  educationName?: string
  degreeName?: string
  healthName?: string
  partTimeList?: StaffPartTimeInfo[]
}

/**
 * 获取员工详细信息
 * 路径：GET /staff/base/infoDetail
 * 对照旧前端：HolidayApply.vue:675
 * 后端对照：StaffHandler.java:255-266
 * @backend-debt(BD-001) 工龄与假期余额等数值包装类为 null 时序列化为 ""，计算前须非空串守卫
 * @backend-debt(BD-151) 详情拆分为 /info 与 /infoDetail 两套异构端点，扩展表无记录且有兼职时后端触发 NPE
 * @security-debt(SEC-151) 接口缺失权限注解与 entId 租户边界核验，且将假期核算字段与明文 idCard 混装返回
 */
export function getStaffInfoDetailApi(params: {
  staffId: number | string
}): Promise<StaffDetailInfo> {
  return http.get<StaffDetailInfo>('/staff/base/infoDetail', params)
}
