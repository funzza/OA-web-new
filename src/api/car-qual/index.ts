/**
 * 车辆管理与企业资质管理模块接口（任务卡 T-0025 / T-0066 / T-0078）
 * 覆盖路由：/car、/car/caruse、/car/carusedetail、/car/cartype、/car/bmenter、
 * /car/bmdefend、/car/fbregist、/car/fbsearch、/qualInfo、/qualInfo/index（共 10 条）
 * 接口契约逐条对齐旧前端（基准 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）与后端 Controller；
 * 导出/模板下载统一走带鉴权头的 Blob 下载（LI-100④，不在 URL 直拼 token）。
 * 本文件为车辆与企业资质独占接口层，未修改 src/api/index.ts 及其他模块 API 文件。
 */

import { http, downloadAndSaveBlob, uploadFiles } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import { getCustomDictValByKeyCodeApi as fetchCarUserTypeDict } from '@/api/sys/dict'
import type {
  CanUseCarItem,
  CanUseCarQueryParams,
  CarInfoExportParams,
  CarInfoListItem,
  CarInfoPageParams,
  CarInfoSubmitItem,
  CarMaintainPageParams,
  CarMaintainRecordItem,
  CarMaintainSubmitParams,
  CarNoOption,
  CarRemoveParams,
  CarStateParams,
  CarTypeListItem,
  CarTypeOption,
  CarTypePageParams,
  CarTypeRemoveParams,
  CarTypeSaveParams,
  CarUseDetailData,
  CarUseExportParams,
  CarUseListItem,
  CarUsePageParams,
  CarUseSavePayload,
  OilExpenseExportParams,
  OilExpenseListItem,
  OilExpensePageParams,
  OilExpenseSubmitItem,
  QualInfoItem,
  QualListByUpParams,
  QualRemoveParams,
  QualSavePayload,
  QualTreeData,
  QualTreeParams,
  StaffItem
} from './types'

/* ------------------------------------------------------------------ */
/* 一、车辆使用情况汇总与用车详情（/car/caruse、/car/carusedetail）        */
/* ------------------------------------------------------------------ */

/**
 * 分页查询车辆使用情况汇总
 * 路径：GET /car/manage/page/carUse
 * 对照旧 UseCondition.vue:227（params 由 filters + pageNum/pageSize 组成）
 * 后端 CarManageController.java:484-496（pageNum 为 null 时默认 0，前端恒传）
 * @backend-debt(BD-001) 用车汇总行可空公里数/日期字段经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-555) CarManageController.java:487 在 pageNum 缺省或 <=0 时错误重置为 0 而非 1
 */
export function pageCarUseApi(params: CarUsePageParams): Promise<PageResult<CarUseListItem>> {
  return http.get<PageResult<CarUseListItem>>('/car/manage/page/carUse', params)
}

/**
 * 获取车牌号下拉列表
 * 路径：GET /car/manage/list/carNo，参数 { assignOrg: true }
 * 对照旧 UseCondition.vue:256、后端 CarManageController.java:428-432
 * （后端返回 List<String> 车牌号字符串数组，DefCarInfoServiceImpl.java:67-68）
 * @backend-debt(BD-559) 车牌号下拉端点缺失细粒度权限注解，按 assignOrg 布尔控制组织范围
 */
export function listCarNoApi(params?: { assignOrg?: boolean }): Promise<CarNoOption[]> {
  return http.get<CarNoOption[]>('/car/manage/list/carNo', { assignOrg: true, ...params })
}

/**
 * 车辆使用情况汇总导出（LI-100④：旧 UseCondition.vue:214 window.open 直拼 token，
 * 改为带鉴权头的 Blob 下载；接口路径与参数名零改动）
 * 路径：GET /car/manage/carUse/export（CarManageController.java:509-541）
 * @backend-debt(BD-043) 控制器声明返回 Result，流写出后返回 null
 * @backend-debt(BD-044) 使用 gb2312/iso8859-1 手工拼文件名并写磁盘临时 .xls 文件未清理
 * @backend-debt(BD-555) CarManageController.java:527-535 手工写入 ACAO:* 且 FileInputStream 未关闭
 */
export function exportCarUseApi(
  params?: CarUseExportParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/car/manage/carUse/export', params, '车辆使用情况.xls')
}

/**
 * 获取用车申请详情
 * 路径：GET /busi/caruse/info，参数 { wfInstId }
 * 对照旧 store/modules/flow/form/admin_office/index.js:25-27 与 carUseDetail.vue:279-281
 * 后端 CarUseController.java:81-84
 * @backend-debt(BD-001) 用车详情可空日期与里程列经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-555) 单查仅按 wfInstId 取数，缺失当前租户 entId 与流程参与人边界校验
 */
export function getCarUseInfoApi(params: { wfInstId: number | string }): Promise<CarUseDetailData> {
  return http.get<CarUseDetailData>('/busi/caruse/info', params)
}

/**
 * 获取可用车辆列表
 * 路径：GET /busi/caruse/listCanUseCar
 * 对照旧 store/modules/flow/form/admin_office/index.js:30-32 与 carUseDetail.vue:275；
 * 后端 CarUseController.java:90-96 返回 List<BaseCarMsg>（carId/carNo 等）
 * 入参收敛为真实字段的精确 interface，同时保持可选参数语义兼容（不传参即不带查询串）
 * @backend-debt(BD-001) 可用车辆字段可空日期经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-555) 后端忽略旧前端传入的 deleteMark 参数，仅在服务端按 entId 查询
 */
export function listCanUseCarApi(params?: CanUseCarQueryParams): Promise<CanUseCarItem[]> {
  return http.get<CanUseCarItem[]>('/busi/caruse/listCanUseCar', params ?? {})
}

/**
 * 保存用车申请
 * 路径：POST /busi/caruse/save
 * 对照旧 store/modules/flow/form/admin_office/index.js:16-18 与 carUseDetail.vue:406
 * 后端 CarUseController.java:53-57
 * @backend-debt(BD-004) 成功返回 64 位雪花主键 wfInstId
 * @backend-debt(BD-007) 写接口成功返回主键与无参空串并存，统一以 OaEmptyResult 收口
 * @backend-debt(BD-555) CarUseController.java:54 注释掉 @RequiresPermissions 权限注解
 */
export function saveCarUseApi(payload: CarUseSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/caruse/save', payload)
}

/**
 * 提交用车申请
 * 路径：POST /busi/caruse/submit
 * 对照旧 store/modules/flow/form/admin_office/index.js:20-22 与 carUseDetail.vue:394
 * 后端 CarUseController.java:65-73
 * @backend-debt(BD-004) 成功返回 64 位雪花主键 wfInstId
 * @backend-debt(BD-007) 写接口成功返回主键与无参空串并存，统一以 OaEmptyResult 收口
 * @backend-debt(BD-555) CarUseController.java:66 注释掉 @RequiresPermissions 权限注解
 */
export function submitCarUseApi(payload: CarUseSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/caruse/submit', payload)
}

/**
 * 获取用车类型字典（carUserType，custom 自定义字典）
 * 路径：GET /custom/dict/getDictValByKeyCode
 * 对照旧 carUseDetail.vue:273（getDictValByKeyCode('carUserType') -> /custom/dict/getDictValByKeyCode，F-002 修复）
 */
export { fetchCarUserTypeDict as getCarUserTypeDictApi }

/* ------------------------------------------------------------------ */
/* 二、车辆类型配置（/car/cartype）                                      */
/* ------------------------------------------------------------------ */

/**
 * 分页查询车辆类型
 * 路径：GET /car/type/page/carType
 * 对照旧 CarType.vue:139、后端 CarTypeController.java:90-102
 * @backend-debt(BD-001) 车型实体审计列与状态列可空时序列化为 ""
 * @backend-debt(BD-556) 分页端点缺失权限注解且无独立更新接口（/car/type/update 为 TODO 空桩）
 */
export function pageCarTypeApi(params: CarTypePageParams): Promise<PageResult<CarTypeListItem>> {
  return http.get<PageResult<CarTypeListItem>>('/car/type/page/carType', params)
}

/**
 * 新增车辆类型
 * 路径：GET /car/type/save/carType，参数 carTypeNames（复数，后端 List<String>）
 * 对照旧 CarType.vue:194-197、后端 CarTypeController.java:45-84
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 新增写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-556) 参数名复数 carTypeNames 绑定 List<String>，且同控制器 /update 为空实现
 */
export function saveCarTypeApi(params: CarTypeSaveParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/car/type/save/carType', params)
}

/**
 * 批量删除车辆类型
 * 路径：GET /car/type/batchRemove/carType，参数 carTypeIds
 * 对照旧 CarType.vue:179-182、后端 CarTypeController.java:111-127
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 批量删除写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-556) 批量软删循环 findById/update 缺失 entId 校验与车辆档案引用阻断
 */
export function batchRemoveCarTypeApi(params: CarTypeRemoveParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/car/type/batchRemove/carType', params)
}

/* ------------------------------------------------------------------ */
/* 三、车辆基础信息录入（/car/bmenter）                                   */
/* ------------------------------------------------------------------ */

/**
 * 分页查询车辆基础信息
 * 路径：GET /car/manage/carinfo/page
 * 对照旧 BasicMessage.vue:254-262（四项筛选恒传空串）、后端 CarManageController.java:189-245
 * @backend-debt(BD-001) 车辆到期日期与状态列可空时经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-557) CarManageController.java:231 逐行 N+1 查车型且缺失即 NPE
 * @security-debt(SEC-555) 车辆基础信息分页缺失权限注解
 */
export function pageCarInfoApi(params: CarInfoPageParams): Promise<PageResult<CarInfoListItem>> {
  return http.get<PageResult<CarInfoListItem>>('/car/manage/carinfo/page', params)
}

/**
 * 获取车辆类型下拉（录入弹窗「型号」列数据源）
 * 路径：GET /car/manage/list/cartype
 * 对照旧 BasicMessage.vue:275、后端 CarManageController.java:326-329
 * @backend-debt(BD-556) 车型下拉与 CarTypeController 分散在不同控制器，无独立 DTO 裁剪
 */
export function listCarTypeDropdownApi(): Promise<CarTypeOption[]> {
  return http.get<CarTypeOption[]>('/car/manage/list/cartype')
}

/**
 * 新增车辆基础信息
 * 路径：POST /car/manage/info/input，请求体为**单元素数组**（后端 @RequestBody List<BaseCarMsg>）
 * 对照旧 BasicMessage.vue:382-383、后端 CarManageController.java:77-102、DefCarInfoServiceImpl.java:116-160
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-557) 单条新增被迫包装数组体，且后端 saveList 仅按 carTypeName 查车型易发 NPE
 */
export function inputCarInfoApi(list: [CarInfoSubmitItem]): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/car/manage/info/input', list)
}

/**
 * 修改车辆基础信息
 * 路径：POST /car/manage/info/update，请求体为对象（后端 @RequestBody BaseCarMsg）
 * 对照旧 BasicMessage.vue:374-376、后端 CarManageController.java:383-401
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-557) 按 carId 单查更新缺失 entId 租户归属校验且不更新 vin
 */
export function updateCarInfoApi(payload: CarInfoSubmitItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/car/manage/info/update', payload)
}

/**
 * 批量删除车辆
 * 路径：GET /car/manage/remove/batch，参数 carIds
 * 对照旧 BasicMessage.vue:346-348、后端 CarManageController.java:359-374
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 批量删除写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-557) 循环 findById 软删缺失 entId 边界校验与事务保护
 */
export function batchRemoveCarApi(params: CarRemoveParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/car/manage/remove/batch', params)
}

/**
 * 启用车辆
 * 路径：GET /car/manage/enableCar，参数 carId
 * 对照旧 BasicMessage.vue:397-400、后端 CarManageController.java:558-571
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 启停写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-014) CarManageController.java:562-564 carId 判空 Result.error 漏写 return
 * @backend-debt(BD-558) 注释权限注解、缺 entId 校验且判空校验失效
 * @security-debt(SEC-555) 启用车辆 0 权限注解且跨租户无 ent_id 校验
 */
export function enableCarApi(params: CarStateParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/car/manage/enableCar', params)
}

/**
 * 停用车辆
 * 路径：GET /car/manage/disableCar，参数 carId
 * 对照旧 BasicMessage.vue:409-412、后端 CarManageController.java:573-586
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 启停写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-014) CarManageController.java:577-579 carId 判空 Result.error 漏写 return
 * @backend-debt(BD-558) 注释权限注解（原注释还是错贴的 staff:contract 码）且缺 entId 校验
 * @security-debt(SEC-555) 停用车辆 0 权限注解且跨租户无 ent_id 校验
 */
export function disableCarApi(params: CarStateParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/car/manage/disableCar', params)
}

/**
 * 下载车辆基础信息导入模板（LI-100④：旧 BasicMessage.vue:250 window.open 直拼 token）
 * 路径：GET /car/manage/file/download，后端返回 attachment 二进制流（CarManageController.java:110-132）
 * @backend-debt(BD-044) 使用 gb2312/iso8859-1 手工编码文件名与旧 .xls 模板
 * @backend-debt(BD-557) CarManageController.java:118-121 手工写入 Access-Control-Allow-Origin: *
 * @security-debt(SEC-555) 模板下载手工写通配 CORS 响应头破坏跨域基线
 */
export function downloadCarTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/car/manage/file/download', undefined, '车辆基础信息.xls')
}

/**
 * Excel 导入车辆基础信息
 * 路径：POST /car/manage/carinfo/import（multipart，字段名 file）
 * 对照旧 BasicMessage.vue:302（util.uploadFile）、后端 CarManageController.java:142-178
 * @backend-debt(BD-001) 导入成功返无参 Result.success()（data: ""）
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-557) CarManageController.java:169 属性名数组含前导空格 " insuranceTime" 且磁盘临时文件未清理
 */
export function importCarInfoApi(file: File): Promise<OaEmptyResult> {
  return uploadFiles<OaEmptyResult>('/car/manage/carinfo/import', file)
}

/* ------------------------------------------------------------------ */
/* 四、车辆基础信息维护（/car/bmdefend）                                  */
/* ------------------------------------------------------------------ */

/**
 * 分页查询车辆维护记录
 * 路径：POST /car/manage/pageCarMaintain，请求体 { carId, pageSize, pageNo }
 * 注意分页参数名为 pageNo（后端 CarManageController.java:548-556 读 filter.pageNo）
 * 对照旧 MsgMaintenance.vue:228-232
 * @backend-debt(BD-005) 同控制器分页键名在 pageNo 与 pageNum 间分裂，且缺省 pageSize=1
 * @backend-debt(BD-006) 纯只读维护记录分页误用 POST + Map<String, String>
 * @backend-debt(BD-559) StmCarMaintainMapper.xml:23-32 右表 ci.ent_id 写进 WHERE 致 LEFT JOIN 退化
 * @security-debt(SEC-555) 维护记录分页缺失权限注解且存在 LEFT JOIN 退化隐患
 */
export function pageCarMaintainApi(
  params: CarMaintainPageParams
): Promise<PageResult<CarMaintainRecordItem>> {
  return http.post<PageResult<CarMaintainRecordItem>>('/car/manage/pageCarMaintain', params)
}

/**
 * 车辆维护（维修/保养/年检）
 * 路径：GET /car/manage/car/maintain，参数 { carId, maintainType, maintainFee }
 * 对照旧 MsgMaintenance.vue:284-288、后端 CarManageController.java:411-420
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 新增维护记录写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-559) findById(carId) 未验 entId，且后端用 new BigDecimal(Double) 构造金额
 */
export function maintainCarApi(params: CarMaintainSubmitParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/car/manage/car/maintain', params)
}

/**
 * 获取车架号下拉
 * 路径：GET /car/manage/list/carVin（后端 List<String>）
 * 对照旧 MsgMaintenance.vue:361、后端 CarManageController.java:438-441
 * @backend-debt(BD-559) 0 权限注解裸返全量车架号列表
 * @security-debt(SEC-555) 车架号敏感标识列表缺失权限注解
 */
export function listCarVinApi(): Promise<string[]> {
  return http.get<string[]>('/car/manage/list/carVin')
}

/**
 * 获取发动机号码下拉
 * 路径：GET /car/manage/list/carEngineNum（后端 List<String>）
 * 对照旧 MsgMaintenance.vue:367、后端 CarManageController.java:447-450
 * @backend-debt(BD-559) 0 权限注解裸返全量发动机号列表
 * @security-debt(SEC-555) 发动机号敏感标识列表缺失权限注解
 */
export function listCarEngineNumApi(): Promise<string[]> {
  return http.get<string[]>('/car/manage/list/carEngineNum')
}

/**
 * 获取登记证书号下拉
 * 路径：GET /car/manage/list/carCertNo（后端 List<String>）
 * 对照旧 MsgMaintenance.vue:373、后端 CarManageController.java:456-459
 * @backend-debt(BD-559) 0 权限注解裸返全量登记证书号列表
 * @security-debt(SEC-555) 登记证书号敏感标识列表缺失权限注解
 */
export function listCarCertNoApi(): Promise<string[]> {
  return http.get<string[]>('/car/manage/list/carCertNo')
}

/**
 * 车辆基础信息导出（LI-100④：旧 MsgMaintenance.vue:251 window.open 直拼 token）
 * 路径：GET /car/manage/carinfo/export，参数 carNo/vin/engineNum/certNo（CarManageController.java:257-319）
 * @backend-debt(BD-044) 写临时 .xls 磁盘文件未清理且 FileInputStream 未关闭
 * @backend-debt(BD-557) 导出额外加 orgId/state 过滤与分页失步，且漏拷贝三项到期时间列致导出的三列恒空
 * @security-debt(SEC-555) 手工写入 Access-Control-Allow-Origin: * 通配响应头
 */
export function exportCarInfoApi(
  params?: CarInfoExportParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/car/manage/carinfo/export', params, '车辆基础信息.xls')
}

/* ------------------------------------------------------------------ */
/* 五、车辆油费报销登记与查询（/car/fbregist、/car/fbsearch）             */
/* ------------------------------------------------------------------ */

/**
 * 分页查询油费报销记录
 * 路径：GET /car/oil/page/expense
 * 对照旧 FuelbillsRegist.vue:215-223、FuelbillsSearch.vue:191-196、
 * 后端 CarOilController.java:106-118
 * @backend-debt(BD-001) 油费金额/余额可空字段经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-560) 油费查询端点缺失权限注解且无独立筛选 DTO
 */
export function pageOilExpenseApi(
  params: OilExpensePageParams
): Promise<PageResult<OilExpenseListItem>> {
  return http.get<PageResult<OilExpenseListItem>>('/car/oil/page/expense', params)
}

/**
 * 油费报销登记
 * 路径：POST /car/oil/expense/reg，请求体为**单元素数组**（后端 @RequestBody List<CarOilExpense>）
 * 对照旧 FuelbillsRegist.vue:273-274、后端 CarOilController.java:62-96
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-560) 按 carNo 查车漏传 entId 隔离且用 new BigDecimal(double) 导致金额精度失真
 */
export function regOilExpenseApi(list: [OilExpenseSubmitItem]): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/car/oil/expense/reg', list)
}

/**
 * 油费报销记录导出（LI-100④：旧 FuelbillsSearch.vue:187 window.open 直拼 token）
 * 路径：GET /car/oil/expore/expense（后端拼写即为 expore，原样保留；CarOilController.java:129-163），
 * 参数 carNo/staffName/beginTime/endTime
 * @backend-debt(BD-012) URL 路径历史拼写错误 /car/oil/expore/expense（应为 export）
 * @backend-debt(BD-044) 写临时 .xls 磁盘文件未清理且 FileInputStream 未关闭
 * @backend-debt(BD-560) CarOilController.java:149-152 手工写入 Access-Control-Allow-Origin: *
 */
export function exportOilExpenseApi(
  params?: OilExpenseExportParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/car/oil/expore/expense', params, '油费报销记录.xls')
}

/**
 * 报销人分页查询
 * 路径：GET /staff/base/page，参数 { pageNo: 1, pageSize: 100000, deleteMark: 0, state: 1 }
 * 对照旧 FuelbillsRegist.vue:248（一次拉全量供下拉选择）、后端 StaffHandler.java:72-88
 * @backend-debt(BD-005) 传 pageSize=100000 变相全量拉取人事宽表充当下拉选项
 * @backend-debt(BD-560) 报销人选择复用全量人事档案宽表接口，携带多余隐私字段
 */
export function pageReimburseStaffApi(): Promise<PageResult<StaffItem>> {
  return http.get<PageResult<StaffItem>>('/staff/base/page', {
    pageNo: 1,
    pageSize: 100000,
    deleteMark: 0,
    state: 1
  })
}

/* ------------------------------------------------------------------ */
/* 六、企业资质信息管理（/qualInfo/index）                                */
/* ------------------------------------------------------------------ */

/**
 * 按上级 ID 查询资质子列表
 * 路径：GET /sys/aptitude/listByUp，参数 { upAptitudeId }
 * 对照旧 store/modules/qualInfo/index.js:15-19、后端 AptitudeInfoController.java:114-126
 * @backend-debt(BD-001) 资质节点排序与类型字段可空时序列化为 ""
 * @backend-debt(BD-561) 企业资质只读列表缺失权限注解
 */
export function listQualInfoByUpApi(params: QualListByUpParams): Promise<QualInfoItem[]> {
  return http.get<QualInfoItem[]>('/sys/aptitude/listByUp', params)
}

/**
 * 获取资质信息树
 * 路径：GET /sys/aptitude/tree，响应 data.subAptitudes 为一级子节点
 * 对照旧 store/modules/qualInfo/index.js:20-24、后端 AptitudeInfoController.java:132-165
 * @backend-debt(BD-561) 后端 findSubAptitudes 递归 N+1 查库且静默忽略 upAptitudeId 入参
 */
export function getQualInfoTreeApi(params?: QualTreeParams): Promise<QualTreeData> {
  return http.get<QualTreeData>('/sys/aptitude/tree', params)
}

/**
 * 删除资质
 * 路径：GET /sys/aptitude/remove，参数 { aptitudeId }
 * 对照旧 store/modules/qualInfo/index.js:27-31、后端 AptitudeInfoController.java:84-106
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 删除写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-561) 子级存在性校验与 findById 软删均缺失 entId 租户隔离
 */
export function removeQualInfoApi(params: QualRemoveParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sys/aptitude/remove', params)
}

/**
 * 新增资质
 * 路径：POST /sys/aptitude/save
 * 对照旧 store/modules/qualInfo/index.js:34-36、后端 AptitudeInfoController.java:48-60
 * @backend-debt(BD-004) 成功返回 64 位雪花主键 aptitudeId
 * @backend-debt(BD-007) 写接口成功返回主键与无参空串混排，统一以 OaEmptyResult 收口
 * @backend-debt(BD-561) 直绑持久化实体 DefAptitudeInfo 接收请求体
 * @security-debt(SEC-555) AptitudeInfoController.save 直绑数据库实体存在 Mass Assignment 风险
 */
export function saveQualInfoApi(payload: QualSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sys/aptitude/save', payload)
}

/**
 * 修改资质
 * 路径：POST /sys/aptitude/update
 * 对照旧 store/modules/qualInfo/index.js:41-43、后端 AptitudeInfoController.java:69-75
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-561) 直绑持久化实体 DefAptitudeInfo 更新且缺失 entId 租户校验
 * @security-debt(SEC-555) AptitudeInfoController.update 直绑实体且可跨租户覆写资质
 */
export function updateQualInfoApi(payload: QualSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sys/aptitude/update', payload)
}

/**
 * 对外类型再导出（兼容锁）
 * src/api/flow/admin-general/car.ts 重导出 listCanUseCarApi 与 CanUseCarItem；
 * src/modules/flow/project-bid/ 导入 listQualInfoByUpApi 与 QualInfoItem。
 * 收紧类型时严禁更改既有导出路径、函数名及外部已消费属性名，
 * 故此处对 ./types 全量再导出，保持既有导出面 100% 不变。
 */
export * from './types'
