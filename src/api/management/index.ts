/**
 * 租客信息管理与园区经营台账模块接口（任务卡 T-0031，T-0078 强类型收口与债务锚点标注）
 * 覆盖旧前端 29 个 /management_*.php 端点（控制仓库清单 inventory/A5/unmatched.md:14 记 29 个）
 * 加任务卡 §6.2.1 新增的 management_import.php，共 30 个，全部 POST。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/management/Index.vue:1622-2245（租户/电费/水费/车位/租金/停车费统计/停车卡）
 * - src/views/managementinfo/index.vue:400-435（项目新增/查询/删除）
 *
 * LI-110① 落实：旧代码在视图内硬编码 26 处独立内网 PHP 主机地址，
 * 新仓全部收敛本文件，经 @/core/http 的 http 实例调用，基地址由平台运行时
 * getSubServiceBaseUrl('management') 动态解析（未配置时回退环境变量
 * VITE_MANAGEMENT_API_BASE_URL 拼接，见 resolveManagementUrl），代码零硬编码 IP/域名。
 */

import { http, uploadFiles } from '@/core/http'
import { getPlatformAdapters } from '@/core/platform'
import type {
  ManagementCarportItem,
  ManagementElectricityFeeItem,
  ManagementImportResult,
  ManagementLegacyFormPayload,
  ManagementLegacyListResponse,
  ManagementLegacyMutationResult,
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
  ManagementImportResult,
  ManagementLegacyAckPayload,
  ManagementLegacyFormField,
  ManagementLegacyFormPayload,
  ManagementLegacyListResponse,
  ManagementLegacyListResult,
  ManagementLegacyMutationResult,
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
 * 读取租客模块遗留服务基地址（T-0082 收口：优先经平台运行时适配器动态解析，
 * 支持原生壳/动态换服场景下的子服务寻址；适配器未提供或返回空时回退读取
 * 环境变量 VITE_MANAGEMENT_API_BASE_URL，行为与既有版本完全兼容）
 * 未配置时回退空串：端点回落为同源相对路径 /management_*.php，
 * 经 Vite /oa 代理访问本机后端（LI-110：默认空串走同源代理）。
 */
export function resolveManagementBaseUrl(): string {
  const fromAdapter = getPlatformAdapters().runtime.getSubServiceBaseUrl?.('management')
  if (typeof fromAdapter === 'string' && fromAdapter.trim() !== '') {
    return fromAdapter.replace(/\/+$/, '')
  }
  const raw: unknown = import.meta.env.VITE_MANAGEMENT_API_BASE_URL
  const fallback = typeof raw === 'string' ? raw : ''
  return fallback.replace(/\/+$/, '')
}

/** 拼接完整端点地址：${baseUrl}/${endpoint} */
export function resolveManagementUrl(endpoint: string): string {
  return `${resolveManagementBaseUrl()}/${endpoint}`
}

/* ------------------------------------------------------------------ */
/* 一、租客项目（/managementinfo/index）                                */
/* ------------------------------------------------------------------ */

/**
 * 分页查询租客项目（POST /management_select.php，请求体 { projectName, pageNo, pageSize }）
 * 对照旧 managementinfo/index.vue:415
 *
 * @backend-debt(BD-594) 脱离 Java 后端直连独立 PHP，无标准 Result 信封且在 { data, total, pages } 与裸数组间漂移
 * @backend-debt(BD-051) 园区经营模块游离于主后端外直连异构 PHP 脚本群（LI-110）
 * @backend-debt(BD-003) 非标准响应信封，依赖前端 normalizeLegacyList 兼容 .data 与数组直返
 * @security-debt(SEC-590) 外部 PHP 代理路径缺统一 OA 令牌鉴权与 ent_id 租户边界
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
 * 新增/修改租客项目（POST /management_up.php，新增时 projectId 为空，修改时传 projectId）
 * 对照旧 managementinfo/index.vue:400
 *
 * @backend-debt(BD-594) 独立 PHP 单端点混载新增/修改且无标准化返回契约
 * @backend-debt(BD-051) 独立 PHP 脚本群待收编至 /api/v2/property-management（LI-110）
 * @security-debt(SEC-590) 外部 PHP 写操作缺统一认证鉴权与租户校验
 */
export function saveManagementProjectApi(
  payload: ManagementProjectPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_up.php'),
    payload
  )
}

/**
 * 删除租客项目（POST /management_delete.php，请求体 { projectId }）
 * 对照旧 managementinfo/index.vue:435
 *
 * @backend-debt(BD-594) 独立 PHP 删除脚本无关联台账引用检查与标准删除响应
 * @backend-debt(BD-051) 独立 PHP 脚本群待收编至 /api/v2/property-management（LI-110）
 * @security-debt(SEC-590) 外部 PHP 删除接口缺统一权限码与租户隔离
 */
export function deleteManagementProjectApi(
  projectId: string | number
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(resolveManagementUrl('management_delete.php'), {
    projectId
  })
}

/* ------------------------------------------------------------------ */
/* 二、租户信息与退租登记（management_select1/update/import）            */
/* ------------------------------------------------------------------ */

/**
 * 查询租户信息（含合同历史记录行，POST /management_select1.php，请求体为裸 projectId）
 * 对照旧 Index.vue:1622
 *
 * @backend-debt(BD-594) 只读查询误用 POST 传裸标量 projectId 且响应信封与主站异构
 * @backend-debt(BD-051) 独立 PHP 脚本群待收编至 /api/v2/property-management（LI-110）
 * @backend-debt(BD-006) 只读查询使用 POST 裸标量请求体
 * @security-debt(SEC-590) 外部 PHP 接口缺统一 OA 鉴权与租户隔离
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
 * 保存/更新租户信息（含退租字段，整行回传，POST /management_update.php）
 * 对照旧 Index.vue:1636
 *
 * @backend-debt(BD-594) 租户主表与退租信息共用全量整行回传端点，漏传字段易覆写旧值
 * @backend-debt(BD-051) 独立 PHP 脚本群待收编至 /api/v2/property-management（LI-110）
 * @security-debt(SEC-590) 外部 PHP 写接口缺统一鉴权与租户边界
 */
export function updateManagementTenantApi(
  payload: ManagementTenantInfo
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_update.php'),
    payload
  )
}

/**
 * 批量导入租户信息（multipart，字段名 file，POST /management_import.php）
 * 任务卡 §6.2.1 新增端点（旧前端无导入调用）
 *
 * @backend-debt(BD-594) 遗留 PHP 导入端点缺乏标准校验明细回执与异步任务状态机
 * @backend-debt(BD-051) 独立 PHP 扩展端点待统一收编至 /api/v2/property-management（LI-110）
 * @security-debt(SEC-590) 外部 PHP 上传端点缺统一权限拦截与文件魔数检测
 */
export async function importManagementTenantApi(file: File): Promise<ManagementImportResult> {
  return uploadFiles<ManagementImportResult>(resolveManagementUrl('management_import.php'), file)
}

/* ------------------------------------------------------------------ */
/* 三、电费登记（type=1，management_consumption_*）                     */
/* ------------------------------------------------------------------ */

/**
 * 电费列表：POST /management_consumption_select.php，裸 projectId（旧 Index.vue:2171）
 *
 * @backend-debt(BD-595) 子台账查询误用 POST 裸标量 projectId 且响应无标准 Result 信封
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function selectElectricityFeeApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementElectricityFeeItem>> {
  return http.post<ManagementLegacyListResponse<ManagementElectricityFeeItem>>(
    resolveManagementUrl('management_consumption_select.php'),
    projectId
  )
}

/**
 * 电费新增：POST /management_consumption_insert.php（旧 Index.vue:1948）
 * 线格式为嵌套 { 字段: { value, state: true } }（含 code 同构），原样保留
 *
 * @backend-debt(BD-595) 强耦合旧表单控件嵌套 { value, state } 线格式，无服务端强类型校验
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function insertElectricityFeeApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_consumption_insert.php'),
    payload
  )
}

/**
 * 电费修改：POST /management_consumption_update.php（旧 Index.vue:1933）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式全量覆写
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function updateElectricityFeeApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_consumption_update.php'),
    payload
  )
}

/**
 * 电费删除：POST /management_consumption_delete.php，裸 serialNumber（旧 Index.vue:1986）
 *
 * @backend-debt(BD-595) 删除接口接收裸标量 serialNumber 且无结构化返回
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function deleteElectricityFeeApi(
  id: string | number
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_consumption_delete.php'),
    id
  )
}

/* ------------------------------------------------------------------ */
/* 四、水费登记（type=7，management_water_*）                           */
/* ------------------------------------------------------------------ */

/**
 * 水费列表：POST /management_water_select.php，裸 projectId（旧 Index.vue:2186）
 *
 * @backend-debt(BD-595) 子台账查询误用 POST 裸标量 projectId 且响应异构
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function selectWaterFeeApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementWaterFeeItem>> {
  return http.post<ManagementLegacyListResponse<ManagementWaterFeeItem>>(
    resolveManagementUrl('management_water_select.php'),
    projectId
  )
}

/**
 * 水费新增：POST /management_water_insert.php（旧 Index.vue:1822）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式且备注键误沿用 PowerConsumption
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function insertWaterFeeApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_water_insert.php'),
    payload
  )
}

/**
 * 水费修改：POST /management_water_update.php（旧 Index.vue:1812）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式全量覆写
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function updateWaterFeeApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_water_update.php'),
    payload
  )
}

/**
 * 水费删除：POST /management_water_delete.php，裸 serialNumber（旧 Index.vue:1973）
 *
 * @backend-debt(BD-595) 删除接口接收裸标量 serialNumber 且无结构化返回
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function deleteWaterFeeApi(id: string | number): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_water_delete.php'),
    id
  )
}

/* ------------------------------------------------------------------ */
/* 五、车位登记（type=2，management_car_*）                             */
/* ------------------------------------------------------------------ */

/**
 * 车位列表：POST /management_car_select.php，裸 projectId（旧 Index.vue:2154）
 *
 * @backend-debt(BD-595) 子台账查询误用 POST 裸标量 projectId 且响应异构
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function selectCarportApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementCarportItem>> {
  return http.post<ManagementLegacyListResponse<ManagementCarportItem>>(
    resolveManagementUrl('management_car_select.php'),
    projectId
  )
}

/**
 * 车位新增：POST /management_car_insert.php（旧 Index.vue:1697）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function insertCarportApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_car_insert.php'),
    payload
  )
}

/**
 * 车位修改：POST /management_car_update.php（旧 Index.vue:1682）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式全量覆写
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function updateCarportApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_car_update.php'),
    payload
  )
}

/**
 * 车位删除：POST /management_car_delete.php，裸 serialNumber（旧 Index.vue:2245）
 *
 * @backend-debt(BD-595) 删除接口接收裸标量 serialNumber 且无结构化返回
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function deleteCarportApi(id: string | number): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_car_delete.php'),
    id
  )
}

/* ------------------------------------------------------------------ */
/* 六、租金登记（type=3，management_zjdj_*）                            */
/* ------------------------------------------------------------------ */

/**
 * 租金列表：POST /management_zjdj_select.php，裸 projectId（旧 Index.vue:2230）
 *
 * @backend-debt(BD-595) 拼音缩写路径 zjdj、POST 裸标量 projectId 查询且响应异构
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function selectRentRegisterApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementRentRegisterItem>> {
  return http.post<ManagementLegacyListResponse<ManagementRentRegisterItem>>(
    resolveManagementUrl('management_zjdj_select.php'),
    projectId
  )
}

/**
 * 租金新增：POST /management_zjdj_insert.php（旧 Index.vue:1782）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式与拼音缩写路径 zjdj
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function insertRentRegisterApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_zjdj_insert.php'),
    payload
  )
}

/**
 * 租金修改：POST /management_zjdj_update.php（旧 Index.vue:1771）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式全量覆写
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function updateRentRegisterApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_zjdj_update.php'),
    payload
  )
}

/**
 * 租金删除：POST /management_zjdj_delete.php，裸 serialNumber（旧 Index.vue:1839）
 *
 * @backend-debt(BD-595) 删除接口接收裸标量 serialNumber 且无结构化返回
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function deleteRentRegisterApi(
  id: string | number
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_zjdj_delete.php'),
    id
  )
}

/* ------------------------------------------------------------------ */
/* 七、停车费统计（type=4，management_parkingfees_*）                   */
/* ------------------------------------------------------------------ */

/**
 * 停车费统计列表：POST /management_parkingfees_select.php，裸 projectId（旧 Index.vue:2215）
 *
 * @backend-debt(BD-595) 子台账查询误用 POST 裸标量 projectId 且响应异构
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function selectParkingFeeStatApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementParkingFeeStatItem>> {
  return http.post<ManagementLegacyListResponse<ManagementParkingFeeStatItem>>(
    resolveManagementUrl('management_parkingfees_select.php'),
    projectId
  )
}

/**
 * 停车费统计新增：POST /management_parkingfees_insert.php（旧 Index.vue:1878）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function insertParkingFeeStatApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_parkingfees_insert.php'),
    payload
  )
}

/**
 * 停车费统计修改：POST /management_parkingfees_update.php（旧 Index.vue:1863）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式全量覆写
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function updateParkingFeeStatApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_parkingfees_update.php'),
    payload
  )
}

/**
 * 停车费统计删除：POST /management_parkingfees_delete.php，裸 serialNumber（旧 Index.vue:1896）
 *
 * @backend-debt(BD-595) 删除接口接收裸标量 serialNumber 且无结构化返回
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function deleteParkingFeeStatApi(
  id: string | number
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_parkingfees_delete.php'),
    id
  )
}

/* ------------------------------------------------------------------ */
/* 八、停车卡费用（type=5，management_parking_*）                       */
/* ------------------------------------------------------------------ */

/**
 * 停车卡列表：POST /management_parking_select.php，裸 projectId（旧 Index.vue:2201）
 *
 * @backend-debt(BD-595) 子台账查询误用 POST 裸标量 projectId 且响应异构
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function selectParkingCardApi(
  projectId: string | number
): Promise<ManagementLegacyListResponse<ManagementParkingCardItem>> {
  return http.post<ManagementLegacyListResponse<ManagementParkingCardItem>>(
    resolveManagementUrl('management_parking_select.php'),
    projectId
  )
}

/**
 * 停车卡新增：POST /management_parking_insert.php（旧 Index.vue:1741）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function insertParkingCardApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_parking_insert.php'),
    payload
  )
}

/**
 * 停车卡修改：POST /management_parking_update.php（旧 Index.vue:1726）
 *
 * @backend-debt(BD-595) 强耦合嵌套 { value, state } 线格式全量覆写
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function updateParkingCardApi(
  payload: ManagementLegacyFormPayload
): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_parking_update.php'),
    payload
  )
}

/**
 * 停车卡删除：POST /management_parking_delete.php，裸 serialNumber（旧 Index.vue:1908）
 *
 * @backend-debt(BD-595) 删除接口接收裸标量 serialNumber 且无结构化返回
 * @backend-debt(BD-051) 独立 PHP 脚本待收编（LI-110）
 * @security-debt(SEC-590) 缺统一 OA 鉴权与租户隔离
 */
export function deleteParkingCardApi(id: string | number): Promise<ManagementLegacyMutationResult> {
  return http.post<ManagementLegacyMutationResult>(
    resolveManagementUrl('management_parking_delete.php'),
    id
  )
}
