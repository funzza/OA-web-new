/**
 * 考勤与假期管理模块接口（任务卡 T-0023）
 * 覆盖路由：/crm/vacation、/crm/vacationedit、/crm/attenRecord、/crm/expatriateVacationEdit、
 * /crm/usedVacationEdit、/crm/AttendanceMange、/vacation/*、/attendance/index
 * 线级契约类型统一定义于同目录 attendanceTypes.ts（规避 D18 单文件 400 行门禁），
 * 本文件经 export type 再导出，消费方仍从 '@/api/crm/attendance' 引入。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/crm/staff/Vacation.vue:639-743（假期查询 5 Tab 列表/启停年假/导出）
 * - src/views/crm/staff/VacationEdit.vue:379-521（加班评优假录入增删查导）
 * - src/views/crm/staff/ExpatriateVacationEdit.vue:333-419（外派调休假录入增删查）
 * - src/views/crm/staff/usedVacationEdit.vue:355-406（已休假期录入增删查）
 * - src/views/crm/staff/AttenRecord.vue:227-273（未打卡记录分页与导出）
 * - src/views/crm/attendanceManage/index.vue:262-286（月度考勤汇总/明细/导出）
 * - src/views/vacation/MyVacation.vue:424-506、MyAttendance.vue:175-190、LeaveRecord.vue:294-308
 *
 * 后端对照：staff/controller/HolController.java、sys/controller/ManuallyUsedVacationController.java、
 * rpt/controller/AttenRecordController.java、attendance/controller/AttendanceHandle.java、
 * busi/controller/HolidayController.java、busi/controller/ResumptionFromLeaveController.java
 *
 * 注意：旧页面经 window.open 拼接明文 token 的导出统一改用 downloadAndSaveBlob 走 token 请求头
 * （LI-015/D17），请求参数与旧页面逐字一致。
 */

import { http, downloadAndSaveBlob } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import {
  getCustomDictValByKeyCodeApi,
  getSmDictValByKeyCodeApi,
  type DictValueItem
} from '@/api/sys/dict'
import type {
  AttenRecordItem,
  AttenRecordPageParams,
  AttendanceDetailItem,
  AttendanceSummaryItem,
  HolidayCountInfo,
  HolidayRecordItem,
  HolidayRecordPageParams,
  LeaveRecordPageParams,
  ManuallyUsedVacationItem,
  ManuallyUsedVacationPageParams,
  MonthAttendanceParams,
  MyVacationRecordParams,
  ResumptionFromLeaveItem,
  SaveHolidayRecordPayload,
  SaveManuallyUsedVacationPayload,
  VacationBalanceTabKey,
  VacationCollectItem,
  VacationCollectPageParams,
  VacationFlowRecordItem,
  VacationResidueParams
} from './attendanceTypes'

export type {
  AttenRecordItem,
  AttenRecordPageParams,
  AttendanceDetailItem,
  AttendanceSummaryItem,
  CheckinDayDataVo,
  HolidayCountInfo,
  HolidayRecordItem,
  HolidayRecordPageParams,
  LeaveRecordPageParams,
  ManuallyUsedVacationItem,
  ManuallyUsedVacationPageParams,
  MonthAttendanceParams,
  MyVacationRecordParams,
  ResumptionFromLeaveItem,
  SaveHolidayRecordPayload,
  SaveManuallyUsedVacationPayload,
  VacationBalanceTabKey,
  VacationCollectItem,
  VacationCollectPageParams,
  VacationFlowRecordItem,
  VacationResidueParams
} from './attendanceTypes'

/* ------------------------------------------------------------------ 假期查询（/crm/vacation） */

const VACATION_BALANCE_PATH: Record<VacationBalanceTabKey, string> = {
  annual: '/staff/hol/annualVacation',
  expatriate: '/staff/hol/expatriateVacation',
  work: '/staff/hol/workVacation',
  award: '/staff/hol/awardVacation',
  monthly: '/staff/hol/monthlyVacation'
}

/** 假期余额 Tab 导出文件名兜底（后端 Content-disposition 优先，LI-004 双编码解析） */
const VACATION_BALANCE_EXPORT_NAME: Record<VacationBalanceTabKey, string> = {
  annual: '员工年假统计表.xls',
  expatriate: '员工外派调休统计表.xls',
  work: '员工加班调休统计表.xls',
  award: '员工评优奖励假统计表.xls',
  monthly: '员工月休假统计表.xls'
}

/**
 * 假期余额分页查询（旧 Vacation.vue:666-716 五个 Tab 各自调用；HolController.java:317-518）
 * @backend-debt(BD-001) 可空天数与状态列经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-005) 弱类型 Map 手工 Integer.parseInt 解析分页参数
 * @backend-debt(BD-525) 5 类假期余额拆为 5 条高度克隆端点，且 monthlyVacation 未注入 entId 跨租户混查
 * @security-debt(SEC-525) HolController 全部 30 端点零权限注解，任意员工可分页枚举全司假期余额
 */
export function pageVacationBalanceApi(
  tab: VacationBalanceTabKey,
  params?: VacationCollectPageParams
): Promise<PageResult<VacationCollectItem>> {
  return http.get<PageResult<VacationCollectItem>>(VACATION_BALANCE_PATH[tab], {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 启用年假（旧 Vacation.vue:743；后端 HolController.java:871-885）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态修改写操作误用 GET 动词
 * @backend-debt(BD-014) 查无 staffDetail 时直接 return null 绕过 Result 信封
 * @backend-debt(BD-525) 未校目标 staffId 归属当前 entId
 * @security-debt(SEC-525) 零权限注解，任意员工可为他人或自己开启工龄年假
 */
export function enableAnnualVacationApi(staffId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/hol/enableAnnualVacation', { staffId })
}

/**
 * 停用年假（旧 Vacation.vue:729；后端 HolController.java:855-869）
 * 后端映射拼写为 disableAnnualVaction（漏字母 n），与旧前端保持一致，严禁"纠正"
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态修改写操作误用 GET 动词
 * @backend-debt(BD-012) 端点路径历史错拼 disableAnnualVaction（漏字母 n）
 * @backend-debt(BD-014) 查无 staffDetail 时直接 return null 绕过 Result 信封
 * @backend-debt(BD-525) 未校目标 staffId 归属当前 entId
 * @security-debt(SEC-525) 零权限注解，任意登录员工可停用任意同事年假资格
 */
export function disableAnnualVacationApi(staffId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/hol/disableAnnualVaction', { staffId })
}

/**
 * 假期余额按 Tab 导出（旧 Vacation.vue:639-651；HolController.java:340-540）
 * @backend-debt(BD-044) 响应 Content-Type 为 xlsx 但文件名后缀拼为 .xls 且 replace("\\|", "%20") 无效转义
 * @backend-debt(BD-525) 5 套导出端点逐段克隆，且 monthlyVacationDown 未带 entId 过滤
 * @security-debt(SEC-525) 零权限注解，任意员工可一键导出全员假期余额报表
 */
export function downloadVacationBalanceApi(
  tab: VacationBalanceTabKey,
  params?: VacationCollectPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob(
    `${VACATION_BALANCE_PATH[tab]}Down`,
    params,
    VACATION_BALANCE_EXPORT_NAME[tab]
  )
}

/* ------------------------------------------------------------------ 假期录入（加班评优假 / 外派调休假） */

/**
 * 加班评优假录入分页（旧 VacationEdit.vue:491；后端 HolController.java:257-261）
 * @backend-debt(BD-001) 可空天数与日期列序列化为空串 ""
 * @backend-debt(BD-005) 弱类型 Map 手工解析分页参数
 * @backend-debt(BD-526) 与外派调休假列表双轨分裂，且存在旧前端死筛选参数
 * @security-debt(SEC-525) 零权限注解，任意员工可翻阅全司加班与评优奖励假发放明细
 */
export function pageOvertimeVacationRecordApi(
  params?: HolidayRecordPageParams
): Promise<PageResult<HolidayRecordItem>> {
  return http.get<PageResult<HolidayRecordItem>>('/staff/hol/listRecordWorkAward', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 外派调休假录入分页（旧 ExpatriateVacationEdit.vue:409；后端 HolController.java:299-303）
 * @backend-debt(BD-001) 可空天数与日期列序列化为空串 ""
 * @backend-debt(BD-005) 弱类型 Map 手工解析分页参数
 * @backend-debt(BD-526) 按假期类别硬拆分独立列表端点
 * @security-debt(SEC-525) 零权限注解，任意员工可查询全司外派调休假额度明细
 */
export function pageExpatriateVacationRecordApi(
  params?: HolidayRecordPageParams
): Promise<PageResult<HolidayRecordItem>> {
  return http.get<PageResult<HolidayRecordItem>>('/staff/hol/listRecordExpatriate', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 保存/修改假期录入记录（后端 HolController.java:174-202）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-526) 直绑 StmHolidayRecord 实体且外派调休判重调用 findAll() 全表扫描内存循环，未校验 entId
 * @security-debt(SEC-525) 零权限注解 + 实体直绑，任意登录员工可凭空给自己或他人充值带薪假期额度
 */
export function saveHolidayRecordApi(payload: SaveHolidayRecordPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/hol/saveRecord', payload)
}

/**
 * 删除假期录入记录（旧 VacationEdit.vue:379、ExpatriateVacationEdit.vue:333；HolController.java:305-313）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-526) 逻辑删除接收整行 StmHolidayRecord 实体直更且未校验 entId 归属
 * @security-debt(SEC-525) 零权限注解，任意员工可删除任意同事假期录入台账
 */
export function removeHolidayRecordApi(row: HolidayRecordItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/hol/removeRecord', row)
}

/**
 * 加班评优假录入导出（旧 VacationEdit.vue:518-520；后端 HolController.java:264-296）
 * @backend-debt(BD-044) 响应 Content-Type 为 xlsx 但文件名后缀拼为 .xls
 * @backend-debt(BD-526) 仅加班评优假提供导出，缺少统一假期台账导出契约
 * @security-debt(SEC-525) 零权限注解，任意员工可导出全司假期录入详情表
 */
export function downloadOvertimeVacationRecordApi(
  params?: HolidayRecordPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/staff/hol/workAwardRecordDown', params, '假期录入详情表.xls')
}

/* ------------------------------------------------------------------ 已休假期录入（/crm/usedVacationEdit） */

/**
 * 已休假期分页（旧 usedVacationEdit.vue:372；后端 ManuallyUsedVacationController.java:83-102）
 * @backend-debt(BD-001) 可空天数与类型码序列化为空串 ""
 * @backend-debt(BD-005) 弱类型 Map 裸 Integer.parseInt 解析分页，传空串即 500
 * @backend-debt(BD-006) 纯只读分页查询误用 POST 动词
 * @backend-debt(BD-527) 与假期录入控制器分属不同包与路径前缀
 * @security-debt(SEC-525) 零权限注解，任意员工可查看全司手工核销假期记录
 */
export function pageManuallyUsedVacationApi(
  params?: ManuallyUsedVacationPageParams
): Promise<PageResult<ManuallyUsedVacationItem>> {
  return http.post<PageResult<ManuallyUsedVacationItem>>('/mUsedVacation/getInfo', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 保存/修改已休假期（后端 ManuallyUsedVacationController.java:34-63，按 staffId+holidayType 查重）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-527) 直绑实体且新增查重、落库与更新均未写入/校验 entId
 * @security-debt(SEC-525) 零权限注解 + 实体直绑，任意员工可篡改已休假核销天数间接放大余额
 */
export function saveManuallyUsedVacationApi(
  payload: SaveManuallyUsedVacationPayload
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/mUsedVacation/save', payload)
}

/**
 * 删除已休假期（旧 usedVacationEdit.vue:402；后端 ManuallyUsedVacationController.java:71-81）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-527) 接收整行 ManuallyUsedVacation 实体直更软删，未核验 entId 归属
 * @security-debt(SEC-525) 零权限注解，任意员工可抹除已休假期扣减记录
 */
export function removeManuallyUsedVacationApi(
  row: ManuallyUsedVacationItem
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/mUsedVacation/remove', row)
}

/* ------------------------------------------------------------------ 未打卡记录（/crm/attenRecord） */

/**
 * 未打卡记录分页（旧 AttenRecord.vue:227；AttenRecordController.java:26-43）
 * 响应体为 { pageInfo: PageInfo } 嵌套（后端 StmAttenRecordServiceImpl.java:36-38），与其它分页不同
 * @backend-debt(BD-001) 日期与类型列可空值序列化为空串 ""
 * @backend-debt(BD-005) 响应将 PageInfo 二次嵌套在 { pageInfo } 中，且缺省 pageSize 误写为 1
 * @backend-debt(BD-006) 纯只读分页查询误用 POST 动词
 * @backend-debt(BD-528) 后端方法错命名 getVegetablesDetail 且采用非标 pageInfo 嵌套信封
 * @security-debt(SEC-526) 零权限注解，任意登录员工可分页查阅全公司未打卡异常记录
 */
export function pageAttenRecordApi(
  params?: AttenRecordPageParams
): Promise<{ pageInfo: PageResult<AttenRecordItem> }> {
  return http.post<{ pageInfo: PageResult<AttenRecordItem> }>('/staff/atten/info', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 未打卡记录导出（旧 AttenRecord.vue:266-273；AttenRecordController.java:44-64）
 * 参数含 pageNo/pageSize 旧冗余项，原样保留
 * @backend-debt(BD-043) 写完二进制流后仍 return Result.success() 触发服务端 HttpMessageNotWritableException
 * @backend-debt(BD-044) 使用旧式 POI HSSFWorkbook 导出 .xls 与 GB2312 头编码（单表 65536 行上限）
 * @backend-debt(BD-528) 导出端点缺失条数上限与权限保护
 * @security-debt(SEC-526) 零权限注解，任意员工可导出全公司未打卡记录
 */
export function downloadAttenRecordApi(
  params?: AttenRecordPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/staff/atten/export', params, '未打卡记录.xls')
}

/* ------------------------------------------------------------------ 月度考勤（/crm/AttendanceMange、/vacation/MyAttendance） */

/**
 * 月度考勤汇总分页（后端 AttendanceHandle.java:76-87，响应为 MyPageHelp）
 * @backend-debt(BD-001) BigDecimal/Long 包装类空值序列化为空串 ""
 * @backend-debt(BD-005) 返回自定义异构分页 MyPageHelp（pageNo 而非 pageNum）
 * @backend-debt(BD-006) 纯只读分页查询误用 POST 动词
 * @backend-debt(BD-012) 补卡字段 replenishCardCount 与旧前端 allegeCount 失配（LI-099）
 * @backend-debt(BD-529) missingCount 注释未赋值，管理端与个人端复用同端点靠前端透传 staffId 区分
 * @security-debt(SEC-526) 零权限注解，任意普通员工不传或篡改 staffId 即可拉取全公司月度考勤汇总
 */
export function pageMonthAttendanceSummaryApi(
  params?: MonthAttendanceParams
): Promise<PageResult<AttendanceSummaryItem>> {
  return http.post<PageResult<AttendanceSummaryItem>>('/attendance/handle/getSummaryInfo', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 月度考勤明细分页（后端 AttendanceHandle.java:58-67，响应为 MyPageHelp）
 * @backend-debt(BD-001) 可空日历字段序列化为空串 ""
 * @backend-debt(BD-005) 返回异构分页结构 MyPageHelp
 * @backend-debt(BD-006) 纯只读明细分页误用 POST 动词
 * @backend-debt(BD-529) 管理端与个人端复用同一全量明细端点，缺少服务端本人/部门数据范围硬拦截
 * @security-debt(SEC-526) 零权限注解，任意员工可查阅全公司每日打卡明细
 */
export function pageMonthAttendanceDetailApi(
  params?: MonthAttendanceParams
): Promise<PageResult<AttendanceDetailItem>> {
  return http.post<PageResult<AttendanceDetailItem>>('/attendance/handle/getDetailInfo', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 导出考勤报表（旧 attendanceManage/index.vue:282-285；AttendanceHandle.java:89-120）
 * 后端仅消费 month，参数与旧页一致
 * @backend-debt(BD-529) 导出硬编码 pageSize=100000 全量内存拉取且历史存在表头列对齐隐患（LI-099）
 * @security-debt(SEC-526) 零权限注解，任意员工可一键导出全公司月度考勤统计报表
 */
export function downloadMonthAttendanceApi(
  month: string
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/attendance/handle/exportAttendance', { month }, '考勤统计报表.xls')
}

/* ------------------------------------------------------------------ 个人假期与休假记录（/vacation/*） */

/**
 * 年假余额（旧 MyVacation.vue:440；后端 HolController.java:688-709）
 * @backend-debt(BD-001) BigDecimal 为 null 时可能序列化为空串 ""，消费端须经 toSafeNumber 守卫
 * @backend-debt(BD-530) 5 类个人假期余额拆为 5 条零散 GET 端点，前端需并发 5 次拼装面板
 * @security-debt(SEC-525) HolController 全控制器缺失权限注解
 */
export function getAnnualVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getAnnualVacationResidue', params)
}

/**
 * 评优奖励假余额（旧 MyVacation.vue:444；后端 HolController.java:713-753）
 * @backend-debt(BD-001) 数值可空序列化为空串 ""，须经 toSafeNumber 守卫
 * @backend-debt(BD-530) 5 类余额拆分零散端点且入参 wfInstId 后端方法体未声明接收
 * @security-debt(SEC-525) HolController 缺失权限注解
 */
export function getAwardVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getAwardVacationResidue', params)
}

/**
 * 加班调休假余额（旧 MyVacation.vue:448；后端 HolController.java:805-813）
 * @backend-debt(BD-001) 数值可空序列化为空串 ""，须经 toSafeNumber 守卫
 * @backend-debt(BD-530) 5 类余额拆分零散端点，且 wfInstId 参数未被实际计算内核消费
 * @security-debt(SEC-525) HolController 缺失权限注解
 */
export function getWorkVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getWorkVacationResidue', params)
}

/**
 * 外派调休假余额（旧 MyVacation.vue:452；后端 HolController.java:757-800）
 * @backend-debt(BD-001) 数值可空序列化为空串 ""，须经 toSafeNumber 守卫
 * @backend-debt(BD-530) 5 类余额拆分零散端点，且循环内逐条查销假单产生 N+1 查询
 * @security-debt(SEC-525) HolController 缺失权限注解
 */
export function getExpatriateVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getExpatriateVacationResidue', params)
}

/**
 * 月休假余额（旧 MyVacation.vue:456；后端 HolController.java:817-852）
 * @backend-debt(BD-001) 数值可空序列化为空串 ""，须经 toSafeNumber 守卫
 * @backend-debt(BD-530) 5 类余额拆分零散端点，且循环内逐条查销假单产生 N+1 查询
 * @security-debt(SEC-525) HolController 缺失权限注解
 */
export function getMonthlyVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getMonthlyVacationResidue', params)
}

/**
 * 个人假期统计（旧 MyVacation.vue:424 无参、LeaveRecord.vue:294 传参；后端 HolidayController.java:99-102）
 * 后端 count() 不声明任何查询参数：MyVacation 无参调用，LeaveRecord 按旧页行为整包透传
 * paramData（后端忽略），参数形态按 LeaveRecordPageParams 精确枚举
 * @backend-debt(BD-001) 统计天数字段可空序列化为空串 ""
 * @backend-debt(BD-530) 后端 count() 无形参，静默忽略 LeaveRecord 传入的关键词/时间段/假期类型筛选条件
 */
export function getHolidayCountApi(params?: LeaveRecordPageParams): Promise<HolidayCountInfo> {
  return http.get<HolidayCountInfo>('/busi/holiday/count', params)
}

/**
 * 我的休假记录分页（旧 MyVacation.vue:476、LeaveRecord.vue:308；后端 HolidayController.java:104-107）
 * @backend-debt(BD-001) 天数与主键可空字段序列化为空串 ""
 * @backend-debt(BD-005) 弱类型 Map 手工解析分页参数
 * @backend-debt(BD-012) SQL 选出 create_time AS applyTime 但 VacationFlowRecord 缺该属性导致列被静默丢弃
 * @backend-debt(BD-530) pageRecord 仅消费 pageNo/pageSize，静默忽略 keyWord/holType/dateMod/someYear/entId 筛选条件
 */
export function pageHolidayRecordApi(
  params?: LeaveRecordPageParams
): Promise<PageResult<VacationFlowRecordItem>> {
  return http.get<PageResult<VacationFlowRecordItem>>('/busi/holiday/record', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 我的假期（假期录入记录）分页（旧 MyVacation.vue:463；后端 HolController.java:665-683）
 * @backend-debt(BD-001) 天数与日期可空值序列化为空串 ""
 * @backend-debt(BD-005) 弱类型 Map 裸 Integer.parseInt 解析分页参数
 * @backend-debt(BD-530) 个人假期录入记录与其他休假/销假端点分散于多个控制器
 * @security-debt(SEC-525) HolController 缺失权限注解
 */
export function pageMyVacationRecordApi(
  params?: MyVacationRecordParams
): Promise<PageResult<HolidayRecordItem>> {
  return http.get<PageResult<HolidayRecordItem>>('/staff/hol/listRecord', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 销假记录分页（旧 MyVacation.vue:489；后端 ResumptionFromLeaveController.java:98-101）
 * @backend-debt(BD-001) 天数、类型码与日期字段均为字符串/可空空串 ""
 * @backend-debt(BD-005) 弱类型 Map 手工解析分页参数
 * @backend-debt(BD-530) 销假记录仅返数字类型码需前端二次查 holidayType 字典反译，与休假记录返回中文名不一致
 */
export function pageResumptionFromLeaveApi(
  params?: MyVacationRecordParams
): Promise<PageResult<ResumptionFromLeaveItem>> {
  return http.get<PageResult<ResumptionFromLeaveItem>>('/busi/resumptionFromLeave/record', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/* ------------------------------------------------------------------ 字典（复用 src/api/sys/dict.ts） */

/**
 * 假期类型字典（旧 MyVacation.vue:531，keyCode=holidayType，/custom/dict 前缀）
 * 销假记录 typeName 由该字典 keyValue→valueName 映射（旧 :499）
 * @backend-debt(BD-530) 考勤假勤字典在 /custom/dict 与 /sm/dict 双轨分裂
 */
export function getVacationTypeDictApi(): Promise<DictValueItem[]> {
  return getCustomDictValByKeyCodeApi('holidayType')
}

/**
 * 休假时间段字典（旧 LeaveRecord.vue:252、MyVacation.vue:352，keyCode=dateMod，/sm/dict 前缀）
 * @backend-debt(BD-530) 考勤假勤字典在 /custom/dict 与 /sm/dict 双轨分裂，且 LeaveRecord 筛选后端未生效
 */
export function getDateModDictApi(): Promise<DictValueItem[]> {
  return getSmDictValByKeyCodeApi('dateMod')
}
