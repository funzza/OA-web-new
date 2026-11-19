/**
 * 租客信息管理与园区经营台账模块接口（任务卡 T-0031）
 * 覆盖旧前端 29 个 /management_*.php 端点（控制仓库清单 inventory/A5/unmatched.md:14 记 29 个）
 * 加任务卡 §6.2.1 新增的 management_import.php，共 30 个，全部 POST。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/management/Index.vue:1622-2245（租户/电费/水费/车位/租金/停车费统计/停车卡）
 * - src/views/managementinfo/index.vue:400-435（项目新增/查询/删除）
 *
 * LI-110① 落实：旧代码在视图内硬编码 26 处 https://192.168.3.247:443/management_*.php，
 * 新仓全部收敛本文件，经 @/core/http 的 http 实例调用，基地址由环境变量
 * VITE_MANAGEMENT_API_BASE_URL 拼接（resolveManagementUrl），代码零硬编码 IP/域名。
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）。
 */

import { http, uploadFiles } from '@/core/http'
import type {
  ManagementCarportItem,
  ManagementElectricityFeeItem,
  ManagementLegacyFormPayload,
  ManagementLegacyListResponse,
  ManagementParkingCardItem,
  ManagementParkingFeeStatItem,
  ManagementProjectItem,
  ManagementProjectPayload,
  ManagementProjectQuery,
  ManagementRentRegisterItem,
  ManagementTenantInfo,
  ManagementWaterFeeItem
} from './types'

/** 接口契约类型对外再导出（页面与 composable 统一从 @/api/management 引入） */
export type {
  ManagementCarportItem,
  ManagementElectricityFeeItem,
  ManagementLegacyFormField,
  ManagementLegacyFormPayload,
  ManagementLegacyListResponse,
  ManagementLegacyListResult,
  ManagementNumericValue,
  ManagementParkingCardItem,
  ManagementParkingFeeStatItem,
  ManagementProjectItem,
  ManagementProjectPayload,
  ManagementProjectQuery,
  ManagementRentRegisterItem,
  ManagementSurrenderFields,
  ManagementTenantInfo,
  ManagementWaterFeeItem
} from './types'

/* ------------------------------------------------------------------ */
/* 零、基地址解析（LI-110①：环境变量化，严禁硬编码外部地址）              */
/* ------------------------------------------------------------------ */

/**
 * 读取租客模块遗留服务基地址（环境变量 VITE_MANAGEMENT_API_BASE_URL）
 * 未配置时回退空串：端点回落为同源相对路径 /management_*.php，
 * 经 Vite /oa 代理访问本机后端（LI-110：默认空串走同源代理）。
 */
export function resolveManagementBaseUrl(): string {
  const raw = (import.meta.env.VITE_MANAGEMENT_API_BASE_URL as string | undefined) ?? ''
  return raw.replace(/\/+$/, '')
}

/** 拼接完整端点地址：${baseUrl}/${endpoint} */
export function resolveManagementUrl(endpoint: string): string {
  return `${resolveManagementBaseUrl()}/${endpoint}`
}

/* ------------------------------------------------------------------ */
/* 一、租客项目（/managementinfo/index）                                */
/* ------------------------------------------------------------------ */

/**
 * 分页查询租客项目
 * 路径：POST /management_select.php，请求体 { projectName, pageNo, pageSize }
 * 对照旧 managementinfo/index.vue:415（旧 POST 字符串 '1'，按任务卡 §6.1 重建契约）；
 * 响应兼容 data 数组或数组直返（旧读取 res.data/res.total/res.pages）
 */
export function selectManagementProjectApi(
  params: ManagementProjectQuery
): Promise<ManagementLegacyListResponse<ManagementProjectItem>> {
  return http.post<ManagementLegacyListResponse<ManagementProjectItem>>(
    resolveManagementUrl('management_select.php'),
    params
  )
}

/**
 * 新增/修改租客项目（新增时 projectId 为空，修改时传 projectId）
 * 路径：POST /management_up.php
 * 对照旧 managementinfo/index.vue:400（旧 POST 整个 this.params，按任务卡 §6.1 重建契约）
 */
export function saveManagementProjectApi(payload: ManagementProjectPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_up.php'), payload)
}

/**
 * 删除租客项目
 * 路径：POST /management_delete.php，请求体 { projectId }
 * 对照旧 managementinfo/index.vue:435（旧传裸 serialNumber，按任务卡 §6.1 重建契约）
 */
export function deleteManagementProjectApi(projectId: string | number): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_delete.php'), { projectId })
}

/* ------------------------------------------------------------------ */
/* 二、租户信息与退租登记（management_select1/update/import）            */
/* ------------------------------------------------------------------ */

/**
 * 查询租户信息（含合同历史记录行）
 * 路径：POST /management_select1.php，请求体为裸 projectId
 * 对照旧 Index.vue:1622（旧取 res.data[0] 回填表单；新仓同时保留数组行作历史表）
 */
export function selectManagementTenantApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementTenantInfo>> {
  return http.post<ManagementLegacyListResponse<ManagementTenantInfo>>(
    resolveManagementUrl('management_select1.php'),
    projectId
  )
}

/**
 * 保存/更新租户信息（含退租字段，整行回传）
 * 路径：POST /management_update.php
 * 对照旧 Index.vue:1636（旧 POST 整个 this.param，载荷键名原样保留）
 */
export function updateManagementTenantApi(payload: ManagementTenantInfo): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_update.php'), payload)
}

/**
 * 批量导入租户信息（multipart，字段名 file）
 * 路径：POST /management_import.php
 * 任务卡 §6.2.1 新增端点（旧前端无导入调用，全仓无 management_import.php 先例）
 */
export async function importManagementTenantApi(file: File): Promise<unknown> {
  return uploadFiles<unknown>(resolveManagementUrl('management_import.php'), file)
}

/* ------------------------------------------------------------------ */
/* 三、电费登记（type=1，management_consumption_*）                     */
/* ------------------------------------------------------------------ */

/** 电费列表：POST /management_consumption_select.php，裸 projectId（旧 Index.vue:2171） */
export function selectElectricityFeeApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementElectricityFeeItem>> {
  return http.post<ManagementLegacyListResponse<ManagementElectricityFeeItem>>(
    resolveManagementUrl('management_consumption_select.php'),
    projectId
  )
}

/**
 * 电费新增：POST /management_consumption_insert.php
 * 旧 Index.vue:1948（serialNumber 为空走新增）：直接 POST 整个 this.form1，
 * 线格式为嵌套 { 字段: { value, state: true } }（含 code 同构），原样保留
 */
export function insertElectricityFeeApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_consumption_insert.php'), payload)
}

/**
 * 电费修改：POST /management_consumption_update.php
 * 旧 Index.vue:1933（serialNumber 非空走修改）：直接 POST 整个 this.form1，
 * 线格式为嵌套 { 字段: { value, state: true } }（含 code 同构），原样保留
 */
export function updateElectricityFeeApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_consumption_update.php'), payload)
}

/** 电费删除：POST /management_consumption_delete.php，裸 serialNumber（旧 Index.vue:1986） */
export function deleteElectricityFeeApi(id: string | number): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_consumption_delete.php'), id)
}

/* ------------------------------------------------------------------ */
/* 四、水费登记（type=7，management_water_*）                           */
/* ------------------------------------------------------------------ */

/** 水费列表：POST /management_water_select.php，裸 projectId（旧 Index.vue:2186） */
export function selectWaterFeeApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementWaterFeeItem>> {
  return http.post<ManagementLegacyListResponse<ManagementWaterFeeItem>>(
    resolveManagementUrl('management_water_select.php'),
    projectId
  )
}

/**
 * 水费新增：POST /management_water_insert.php
 * 旧 Index.vue:1822（serialNumber 为空走新增）：直接 POST 整个 this.form5，嵌套线格式原样保留
 */
export function insertWaterFeeApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_water_insert.php'), payload)
}

/**
 * 水费修改：POST /management_water_update.php
 * 旧 Index.vue:1812（serialNumber 非空走修改）：直接 POST 整个 this.form5，嵌套线格式原样保留
 */
export function updateWaterFeeApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_water_update.php'), payload)
}

/** 水费删除：POST /management_water_delete.php，裸 serialNumber（旧 Index.vue:1973） */
export function deleteWaterFeeApi(id: string | number): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_water_delete.php'), id)
}

/* ------------------------------------------------------------------ */
/* 五、车位登记（type=2，management_car_*）                             */
/* ------------------------------------------------------------------ */

/** 车位列表：POST /management_car_select.php，裸 projectId（旧 Index.vue:2154） */
export function selectCarportApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementCarportItem>> {
  return http.post<ManagementLegacyListResponse<ManagementCarportItem>>(
    resolveManagementUrl('management_car_select.php'),
    projectId
  )
}

/**
 * 车位新增：POST /management_car_insert.php
 * 旧 Index.vue:1697（serialNumber 为空走新增）：直接 POST 整个 this.form，嵌套线格式原样保留
 */
export function insertCarportApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_car_insert.php'), payload)
}

/**
 * 车位修改：POST /management_car_update.php
 * 旧 Index.vue:1682（serialNumber 非空走修改）：直接 POST 整个 this.form，嵌套线格式原样保留
 */
export function updateCarportApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_car_update.php'), payload)
}

/** 车位删除：POST /management_car_delete.php，裸 serialNumber（旧 Index.vue:2245） */
export function deleteCarportApi(id: string | number): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_car_delete.php'), id)
}

/* ------------------------------------------------------------------ */
/* 六、租金登记（type=3，management_zjdj_*）                            */
/* ------------------------------------------------------------------ */

/** 租金列表：POST /management_zjdj_select.php，裸 projectId（旧 Index.vue:2230） */
export function selectRentRegisterApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementRentRegisterItem>> {
  return http.post<ManagementLegacyListResponse<ManagementRentRegisterItem>>(
    resolveManagementUrl('management_zjdj_select.php'),
    projectId
  )
}

/**
 * 租金新增：POST /management_zjdj_insert.php
 * 旧 Index.vue:1782（serialNumber 为空走新增）：直接 POST 整个 this.form4，嵌套线格式原样保留
 */
export function insertRentRegisterApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_zjdj_insert.php'), payload)
}

/**
 * 租金修改：POST /management_zjdj_update.php
 * 旧 Index.vue:1771（serialNumber 非空走修改）：直接 POST 整个 this.form4，嵌套线格式原样保留
 */
export function updateRentRegisterApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_zjdj_update.php'), payload)
}

/** 租金删除：POST /management_zjdj_delete.php，裸 serialNumber（旧 Index.vue:1839） */
export function deleteRentRegisterApi(id: string | number): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_zjdj_delete.php'), id)
}

/* ------------------------------------------------------------------ */
/* 七、停车费统计（type=4，management_parkingfees_*）                   */
/* ------------------------------------------------------------------ */

/** 停车费统计列表：POST /management_parkingfees_select.php，裸 projectId（旧 Index.vue:2215） */
export function selectParkingFeeStatApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementParkingFeeStatItem>> {
  return http.post<ManagementLegacyListResponse<ManagementParkingFeeStatItem>>(
    resolveManagementUrl('management_parkingfees_select.php'),
    projectId
  )
}

/**
 * 停车费统计新增：POST /management_parkingfees_insert.php
 * 旧 Index.vue:1878（serialNumber 为空走新增）：直接 POST 整个 this.form2，嵌套线格式原样保留
 */
export function insertParkingFeeStatApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_parkingfees_insert.php'), payload)
}

/**
 * 停车费统计修改：POST /management_parkingfees_update.php
 * 旧 Index.vue:1863（serialNumber 非空走修改）：直接 POST 整个 this.form2，嵌套线格式原样保留
 */
export function updateParkingFeeStatApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_parkingfees_update.php'), payload)
}

/** 停车费统计删除：POST /management_parkingfees_delete.php，裸 serialNumber（旧 Index.vue:1896） */
export function deleteParkingFeeStatApi(id: string | number): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_parkingfees_delete.php'), id)
}

/* ------------------------------------------------------------------ */
/* 八、停车卡费用（type=5，management_parking_*）                       */
/* ------------------------------------------------------------------ */

/** 停车卡列表：POST /management_parking_select.php，裸 projectId（旧 Index.vue:2201） */
export function selectParkingCardApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementParkingCardItem>> {
  return http.post<ManagementLegacyListResponse<ManagementParkingCardItem>>(
    resolveManagementUrl('management_parking_select.php'),
    projectId
  )
}

/**
 * 停车卡新增：POST /management_parking_insert.php
 * 旧 Index.vue:1741（serialNumber 为空走新增）：直接 POST 整个 this.form3，嵌套线格式原样保留
 */
export function insertParkingCardApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_parking_insert.php'), payload)
}

/**
 * 停车卡修改：POST /management_parking_update.php
 * 旧 Index.vue:1726（serialNumber 非空走修改）：直接 POST 整个 this.form3，嵌套线格式原样保留
 */
export function updateParkingCardApi(payload: ManagementLegacyFormPayload): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_parking_update.php'), payload)
}

/** 停车卡删除：POST /management_parking_delete.php，裸 serialNumber（旧 Index.vue:1908） */
export function deleteParkingCardApi(id: string | number): Promise<unknown> {
  return http.post<unknown>(resolveManagementUrl('management_parking_delete.php'), id)
}
