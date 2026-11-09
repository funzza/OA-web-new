/**
 * 车辆管理与企业资质管理模块接口（任务卡 T-0025）
 * 覆盖路由：/car、/car/caruse、/car/carusedetail、/car/cartype、/car/bmenter、
 * /car/bmdefend、/car/fbregist、/car/fbsearch、/qualInfo、/qualInfo/index（共 10 条）
 * 接口契约逐条对齐旧前端（基准 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）与后端 Controller；
 * 导出/模板下载统一走带鉴权头的 Blob 下载（LI-100④，不在 URL 直拼 token）。
 * 本文件为 T-0025 独占接口层，未修改 src/api/index.ts 及其他模块 API 文件。
 */

import { http, downloadAndSaveBlob, uploadFiles } from '@/core/http'
import type { PageResult } from '@/types/api'
import { getSmDictValByKeyCodeApi as fetchCarUserTypeDict } from '@/api/sys/dict'
import type {
  CanUseCarItem,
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
  CarUseListItem,
  CarUsePageParams,
  CarUseSavePayload,
  OilExpenseListItem,
  OilExpensePageParams,
  OilExpenseSubmitItem,
  QualInfoItem,
  QualListByUpParams,
  QualRemoveParams,
  QualSavePayload,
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
 */
export function pageCarUseApi(params: CarUsePageParams): Promise<PageResult<CarUseListItem>> {
  return http.get<PageResult<CarUseListItem>>('/car/manage/page/carUse', params)
}

/**
 * 获取车牌号下拉列表
 * 路径：GET /car/manage/list/carNo，参数 { assignOrg: true }
 * 对照旧 UseCondition.vue:256、后端 CarManageController.java:428-432
 * （后端返回 List<String> 车牌号字符串数组，DefCarInfoServiceImpl.java:67-68）
 */
export function listCarNoApi(params?: { assignOrg?: boolean }): Promise<CarNoOption[]> {
  return http.get<CarNoOption[]>('/car/manage/list/carNo', { assignOrg: true, ...params })
}

/**
 * 车辆使用情况汇总导出（LI-100④：旧 UseCondition.vue:214 window.open 直拼 token，
 * 改为带鉴权头的 Blob 下载；接口路径与参数名零改动）
 */
export function exportCarUseApi(
  params?: Record<string, string | number | undefined>
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/car/manage/carUse/export', params, '车辆使用情况.xls')
}

/**
 * 获取用车申请详情
 * 路径：GET /busi/caruse/info，参数 { wfInstId }
 * 对照旧 store/modules/flow/form/admin_office/index.js:25-27 与 carUseDetail.vue:279-281
 */
export function getCarUseInfoApi(params: { wfInstId: number | string }): Promise<CarUseDetailData> {
  return http.get<CarUseDetailData>('/busi/caruse/info', params)
}

/**
 * 获取可用车辆列表
 * 路径：GET /busi/caruse/listCanUseCar
 * 对照旧 store/modules/flow/form/admin_office/index.js:30-32 与 carUseDetail.vue:275；
 * 后端 CarUseController.java:90-94 返回 List<BaseCarMsg>（carId/carNo）
 */
export function listCanUseCarApi(params?: Record<string, unknown>): Promise<CanUseCarItem[]> {
  return http.get<CanUseCarItem[]>('/busi/caruse/listCanUseCar', params ?? {})
}

/**
 * 保存用车申请
 * 路径：POST /busi/caruse/save
 * 对照旧 store/modules/flow/form/admin_office/index.js:16-18 与 carUseDetail.vue:406
 */
export function saveCarUseApi(payload: CarUseSavePayload): Promise<unknown> {
  return http.post<unknown>('/busi/caruse/save', payload)
}

/**
 * 提交用车申请
 * 路径：POST /busi/caruse/submit
 * 对照旧 store/modules/flow/form/admin_office/index.js:20-22 与 carUseDetail.vue:394
 */
export function submitCarUseApi(payload: CarUseSavePayload): Promise<unknown> {
  return http.post<unknown>('/busi/caruse/submit', payload)
}

/**
 * 获取用车类型字典（carUserType）
 * 路径：GET /sm/dict/getDictValByKeyCode
 * 对照旧 carUseDetail.vue:273（getDictValByKeyCode('carUserType')）
 */
export { fetchCarUserTypeDict as getCarUserTypeDictApi }

/* ------------------------------------------------------------------ */
/* 二、车辆类型配置（/car/cartype）                                      */
/* ------------------------------------------------------------------ */

/**
 * 分页查询车辆类型
 * 路径：GET /car/type/page/carType
 * 对照旧 CarType.vue:139、后端 CarTypeController.java:90-102
 */
export function pageCarTypeApi(params: CarTypePageParams): Promise<PageResult<CarTypeListItem>> {
  return http.get<PageResult<CarTypeListItem>>('/car/type/page/carType', params)
}

/**
 * 新增车辆类型
 * 路径：GET /car/type/save/carType，参数 carTypeNames（复数，后端 List<String>）
 * 对照旧 CarType.vue:194-197、后端 CarTypeController.java:45-47
 */
export function saveCarTypeApi(params: CarTypeSaveParams): Promise<unknown> {
  return http.get<unknown>('/car/type/save/carType', params)
}

/**
 * 批量删除车辆类型
 * 路径：GET /car/type/batchRemove/carType，参数 carTypeIds
 * 对照旧 CarType.vue:179-182、后端 CarTypeController.java:111-113
 */
export function batchRemoveCarTypeApi(params: CarTypeRemoveParams): Promise<unknown> {
  return http.get<unknown>('/car/type/batchRemove/carType', params)
}

/* ------------------------------------------------------------------ */
/* 三、车辆基础信息录入（/car/bmenter）                                   */
/* ------------------------------------------------------------------ */

/**
 * 分页查询车辆基础信息
 * 路径：GET /car/manage/carinfo/page
 * 对照旧 BasicMessage.vue:254-262（四项筛选恒传空串）、后端 CarManageController.java:189-190
 */
export function pageCarInfoApi(params: CarInfoPageParams): Promise<PageResult<CarInfoListItem>> {
  return http.get<PageResult<CarInfoListItem>>('/car/manage/carinfo/page', params)
}

/**
 * 获取车辆类型下拉（录入弹窗「型号」列数据源）
 * 路径：GET /car/manage/list/cartype
 * 对照旧 BasicMessage.vue:275、后端 CarManageController.java:326-329
 */
export function listCarTypeDropdownApi(): Promise<CarTypeOption[]> {
  return http.get<CarTypeOption[]>('/car/manage/list/cartype')
}

/**
 * 新增车辆基础信息
 * 路径：POST /car/manage/info/input，请求体为**单元素数组**（后端 @RequestBody List<BaseCarMsg>）
 * 对照旧 BasicMessage.vue:382-383、后端 CarManageController.java:77-79
 */
export function inputCarInfoApi(list: [CarInfoSubmitItem]): Promise<unknown> {
  return http.post<unknown>('/car/manage/info/input', list)
}

/**
 * 修改车辆基础信息
 * 路径：POST /car/manage/info/update，请求体为对象（后端 @RequestBody BaseCarMsg）
 * 对照旧 BasicMessage.vue:374-376、后端 CarManageController.java:383-385
 */
export function updateCarInfoApi(payload: CarInfoSubmitItem): Promise<unknown> {
  return http.post<unknown>('/car/manage/info/update', payload)
}

/**
 * 批量删除车辆
 * 路径：GET /car/manage/remove/batch，参数 carIds
 * 对照旧 BasicMessage.vue:346-348、后端 CarManageController.java:359-361
 */
export function batchRemoveCarApi(params: CarRemoveParams): Promise<unknown> {
  return http.get<unknown>('/car/manage/remove/batch', params)
}

/**
 * 启用车辆
 * 路径：GET /car/manage/enableCar，参数 carId
 * 对照旧 BasicMessage.vue:397-400、后端 CarManageController.java:559-561
 */
export function enableCarApi(params: CarStateParams): Promise<unknown> {
  return http.get<unknown>('/car/manage/enableCar', params)
}

/**
 * 停用车辆
 * 路径：GET /car/manage/disableCar，参数 carId
 * 对照旧 BasicMessage.vue:409-412、后端 CarManageController.java:574-576
 */
export function disableCarApi(params: CarStateParams): Promise<unknown> {
  return http.get<unknown>('/car/manage/disableCar', params)
}

/**
 * 下载车辆基础信息导入模板（LI-100④：旧 BasicMessage.vue:250 window.open 直拼 token）
 * 路径：GET /car/manage/file/download，后端返回 attachment 二进制流
 */
export function downloadCarTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/car/manage/file/download', undefined, '车辆基础信息.xls')
}

/**
 * Excel 导入车辆基础信息
 * 路径：POST /car/manage/carinfo/import（multipart，字段名 file）
 * 对照旧 BasicMessage.vue:302（util.uploadFile）、后端 CarManageController.java:142-144
 */
export function importCarInfoApi(file: File): Promise<unknown> {
  return uploadFiles<unknown>('/car/manage/carinfo/import', file)
}

/* ------------------------------------------------------------------ */
/* 四、车辆基础信息维护（/car/bmdefend）                                  */
/* ------------------------------------------------------------------ */

/**
 * 分页查询车辆维护记录
 * 路径：POST /car/manage/pageCarMaintain，请求体 { carId, pageSize, pageNo }
 * 注意分页参数名为 pageNo（后端 CarManageController.java:550-551 读 filter.pageNo）
 * 对照旧 MsgMaintenance.vue:228-232
 */
export function pageCarMaintainApi(
  params: CarMaintainPageParams
): Promise<PageResult<CarMaintainRecordItem>> {
  return http.post<PageResult<CarMaintainRecordItem>>('/car/manage/pageCarMaintain', params)
}

/**
 * 车辆维护（维修/保养/年检）
 * 路径：GET /car/manage/car/maintain，参数 { carId, maintainType, maintainFee }
 * 对照旧 MsgMaintenance.vue:284-288、后端 CarManageController.java:411-413
 */
export function maintainCarApi(params: CarMaintainSubmitParams): Promise<unknown> {
  return http.get<unknown>('/car/manage/car/maintain', params)
}

/**
 * 获取车架号下拉
 * 路径：GET /car/manage/list/carVin（后端 List<String>）
 * 对照旧 MsgMaintenance.vue:361、后端 CarManageController.java:438-441
 */
export function listCarVinApi(): Promise<string[]> {
  return http.get<string[]>('/car/manage/list/carVin')
}

/**
 * 获取发动机号码下拉
 * 路径：GET /car/manage/list/carEngineNum（后端 List<String>）
 * 对照旧 MsgMaintenance.vue:367、后端 CarManageController.java:447-450
 */
export function listCarEngineNumApi(): Promise<string[]> {
  return http.get<string[]>('/car/manage/list/carEngineNum')
}

/**
 * 获取登记证书号下拉
 * 路径：GET /car/manage/list/carCertNo（后端 List<String>）
 * 对照旧 MsgMaintenance.vue:373、后端 CarManageController.java:456-459
 */
export function listCarCertNoApi(): Promise<string[]> {
  return http.get<string[]>('/car/manage/list/carCertNo')
}

/**
 * 车辆基础信息导出（LI-100④：旧 MsgMaintenance.vue:251 window.open 直拼 token）
 * 路径：GET /car/manage/carinfo/export，参数 carNo/vin/engineNum/certNo
 */
export function exportCarInfoApi(
  params?: Record<string, string | undefined>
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
 * 后端 CarOilController.java:106-107
 */
export function pageOilExpenseApi(
  params: OilExpensePageParams
): Promise<PageResult<OilExpenseListItem>> {
  return http.get<PageResult<OilExpenseListItem>>('/car/oil/page/expense', params)
}

/**
 * 油费报销登记
 * 路径：POST /car/oil/expense/reg，请求体为**单元素数组**（后端 @RequestBody List<CarOilExpense>）
 * 对照旧 FuelbillsRegist.vue:273-274、后端 CarOilController.java:62-64
 */
export function regOilExpenseApi(list: [OilExpenseSubmitItem]): Promise<unknown> {
  return http.post<unknown>('/car/oil/expense/reg', list)
}

/**
 * 油费报销记录导出（LI-100④：旧 FuelbillsSearch.vue:187 window.open 直拼 token）
 * 路径：GET /car/oil/expore/expense（后端拼写即为 expore，原样保留），
 * 参数 carNo/staffName/beginTime/endTime
 */
export function exportOilExpenseApi(
  params?: Record<string, string | undefined>
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/car/oil/expore/expense', params, '油费报销记录.xls')
}

/**
 * 报销人分页查询
 * 路径：GET /staff/base/page，参数 { pageNo: 1, pageSize: 100000, deleteMark: 0, state: 1 }
 * 对照旧 FuelbillsRegist.vue:248（一次拉全量供下拉选择）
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
 * 对照旧 store/modules/qualInfo/index.js:15-19、后端 AptitudeInfoController.java:114-115
 */
export function listQualInfoByUpApi(params: QualListByUpParams): Promise<QualInfoItem[]> {
  return http.get<QualInfoItem[]>('/sys/aptitude/listByUp', params)
}

/**
 * 获取资质信息树
 * 路径：GET /sys/aptitude/tree，响应 data.subAptitudes 为一级子节点
 * 对照旧 store/modules/qualInfo/index.js:20-24、后端 AptitudeInfoController.java:132-142
 */
export function getQualInfoTreeApi(
  params?: QualTreeParams
): Promise<{ aptitudeId: number; aptitudeName: string; subAptitudes: QualInfoItem[] }> {
  return http.get<{ aptitudeId: number; aptitudeName: string; subAptitudes: QualInfoItem[] }>(
    '/sys/aptitude/tree',
    params
  )
}

/**
 * 删除资质
 * 路径：GET /sys/aptitude/remove，参数 { aptitudeId }
 * 对照旧 store/modules/qualInfo/index.js:27-31、后端 AptitudeInfoController.java:84-86
 */
export function removeQualInfoApi(params: QualRemoveParams): Promise<unknown> {
  return http.get<unknown>('/sys/aptitude/remove', params)
}

/**
 * 新增资质
 * 路径：POST /sys/aptitude/save
 * 对照旧 store/modules/qualInfo/index.js:34-36、后端 AptitudeInfoController.java:48-50
 */
export function saveQualInfoApi(payload: QualSavePayload): Promise<unknown> {
  return http.post<unknown>('/sys/aptitude/save', payload)
}

/**
 * 修改资质
 * 路径：POST /sys/aptitude/update
 * 对照旧 store/modules/qualInfo/index.js:41-43、后端 AptitudeInfoController.java:69-71
 */
export function updateQualInfoApi(payload: QualSavePayload): Promise<unknown> {
  return http.post<unknown>('/sys/aptitude/update', payload)
}

export type {
  CanUseCarItem,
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
  CarUseListItem,
  CarUsePageParams,
  CarUseSavePayload,
  DictValueItem,
  OilExpenseListItem,
  OilExpensePageParams,
  OilExpenseSubmitItem,
  QualInfoItem,
  QualListByUpParams,
  QualRemoveParams,
  QualSavePayload,
  QualTreeNode,
  QualTreeParams,
  StaffItem
} from './types'
