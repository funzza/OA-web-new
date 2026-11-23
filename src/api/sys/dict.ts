/**
 * 数据字典接口函数
 * 来源后端：SysDictController.java:55, CustomDictController.java:51
 * 来源旧前端：src/store/modules/system/dict/index.js:110-115, 191-198
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'

/**
 * 数据字典值项
 * 字段来源：后端 domain/SmDictValue.java（valueId/keyId/keyValue/valueName/valueDesc/
 * dataType/dataValue/sort/state/createTime/createManId/modifyTime/modifyManId/deleteMark）
 * 与 domain/DefDictValue.java（自定义字典多 entId）；无 keyCode 字段（编码归属 SmDictKey）
 * 后端 Jackson2Object 全局把 null 序列化为 ""，故全部字段声明为可选
 * 采用 type 别名而非 interface：使卡外带索引签名的字典选项数组可合法承接本类型
 * （TS 隐式索引签名仅对象类型别名享有），字段契约不变
 */
export type DictValueItem = {
  valueId?: number | string
  keyId?: number | string
  entId?: number | string
  keyValue?: string | number
  valueName?: string
  valueDesc?: string
  dataType?: number | string
  dataValue?: string
  sort?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 获取系统数据字典值（用于首页信息大类 infoBigCate 等）
 * 路径：GET /sm/dict/getDictValByKeyCode（SysDictController.java:55-58）
 * @backend-debt(BD-001) 字典项可空属性经 Jackson2Object 序列化为 ""，回填与数值比较须判空串
 * @backend-debt(BD-105) 系统字典与自定义字典拆为两套平行克隆控制器，前缀与租户作用域规则分裂
 */
export function getSmDictValByKeyCodeApi(keyCode: string): Promise<DictValueItem[]> {
  return http.get<DictValueItem[]>('/sm/dict/getDictValByKeyCode', { keyCode })
}

/**
 * 别名：按字典键编码获取自定义数据字典值（G-004 根因修复）
 * 对照旧前端：src/store/modules/system/dict/index.js（getDictValByKeyCode -> /custom/dict/getDictValByKeyCode）、
 * HolidayApply.vue:579 (getDictValByKeyCode('holidayType'))、UseCachetApply.vue (sealDesc)
 * @backend-debt(BD-105) 旧前端命名 getDictValByKeyCode 实际指向 /custom/dict，需在防腐层显式收口别名
 */
export function getDictValuesApi(keyCode: string): Promise<DictValueItem[]> {
  return getCustomDictValByKeyCodeApi(keyCode)
}

/**
 * 获取自定义数据字典值（用于日程类型 schType 等，注意前缀为 /custom/dict 而非 /sm/dict）
 * 路径：GET /custom/dict/getDictValByKeyCode（CustomDictController.java:51-55）
 * @backend-debt(BD-001) 字典扩展属性为空时返回 ""，下拉组件取值须防御空串
 * @backend-debt(BD-105) 与 /sm/dict/getDictValByKeyCode 重复建设，按会话 entId 隔离自定义字典值
 * @security-debt(SEC-102) CustomDictController 查询端点无细粒度权限码，依赖会话隔离缓存
 */
export function getCustomDictValByKeyCodeApi(keyCode: string): Promise<DictValueItem[]> {
  return http.get<DictValueItem[]>('/custom/dict/getDictValByKeyCode', { keyCode })
}

/* ------------------------------------------------------------------ */
/* 以下为 T-0014 系统字典 / 自定义字典管理页（/system/smdict、/system/userdict）契约 */
/* 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：      */
/* src/store/modules/system/dict/index.js 与 src/views/system/dict/ 下各网格 */
/* ------------------------------------------------------------------ */

/**
 * 字典 KEY（分类）项契约（分页行）
 * 字段来源：后端 domain/SmDictKey.java 与 domain/DefDictKey.java（字段一致）
 */
export interface DictKeyItem {
  keyId: number | string
  keyName?: string
  keyCode?: string
  keyType?: number | string
  sort?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 字典值项契约（分页行）
 * 字段来源：后端 domain/SmDictValue.java 与 domain/DefDictValue.java（自定义多 entId）
 */
export interface DictValItem {
  valueId: number | string
  keyId?: number | string
  entId?: number | string
  keyValue?: string | number
  valueName?: string
  valueDesc?: string
  dataType?: number | string
  dataValue?: string
  sort?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/**
 * 字典 KEY 分页查询参数（对齐旧 paramData：pageNo/pageSize/keyName/state）
 * 后端 SysDictController.java:78-111 pageDictKey / CustomDictController.java:75-106
 */
export interface DictKeyPageQueryParams {
  pageNo?: number
  pageSize?: number
  keyName?: string
  state?: string | number
  deleteMark?: number
}

/**
 * 字典值分页查询参数（对齐旧 paramData：pageNo/pageSize/keyId/valueName/state）
 * 后端 SysDictController.java:228-265 pageDictVal / CustomDictController pageDictVal
 */
export interface DictValPageQueryParams {
  pageNo?: number
  pageSize?: number
  keyId?: number | string
  valueName?: string
  state?: string | number
  deleteMark?: number
}

/** 字典 KEY 新增/修改请求体（任务卡 §4.1(1)(3)，@RequestBody SmDictKey/DefDictKey） */
export interface SaveDictKeyPayload {
  keyId?: number | string
  keyName: string
  keyCode: string
  keyType?: number | string
  sort: number
  state: number
}

/** 字典值新增/修改请求体（@RequestBody SmDictValue/DefDictValue） */
export interface SaveDictValPayload {
  valueId?: number | string
  keyId?: number | string
  keyValue: string | number
  valueName: string
  valueDesc?: string
  sort: number
  state: number
}

/**
 * 分页查询系统字典 KEY：GET /sm/dict/pageDictKey（SysDictController.java:78-111）
 * @backend-debt(BD-005) 接收 Map<String, String> 裸调 Integer.parseInt 解析分页，空串参数易抛 500
 * @backend-debt(BD-105) 缺省 deleteMark 分支误塞 DeleteMark.NOTDETETE 枚举实例而非整型值
 * @security-debt(SEC-103) 系统字典管理分页接口缺失 @RequiresPermissions 权限注解
 */
export function pageSmDictKeyApi(
  params?: DictKeyPageQueryParams
): Promise<PageResult<DictKeyItem>> {
  return http.get<PageResult<DictKeyItem>>('/sm/dict/pageDictKey', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 新增系统字典 KEY：POST /sm/dict/addDictKey（SysDictController.java:131-155）
 * @backend-debt(BD-004) 返回新生成的 64 位雪花主键 seqId（JSON number）
 * @backend-debt(BD-007) 新增返回数值主键而修改/删除返回空串，写接口统一收口为 OaEmptyResult
 * @backend-debt(BD-105) 入参直绑持久化实体 SmDictKey，且系统字典与自定义字典重复维护两套增改接口
 */
export function addSmDictKeyApi(data: SaveDictKeyPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/dict/addDictKey', data)
}

/**
 * 修改系统字典 KEY：POST /sm/dict/updateDictKey（SysDictController.java:164-182）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-105) 入参直绑 SmDictKey 实体且未做 keyCode 唯一性重验
 */
export function updateSmDictKeyApi(data: SaveDictKeyPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/dict/updateDictKey', data)
}

/**
 * 删除系统字典 KEY：GET /sm/dict/deleteDictKey（SysDictController.java:191-201）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 软删除字典分类写操作误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-105) 删除系统字典分类时未检查下属字典值是否仍在使用
 */
export function deleteSmDictKeyApi(keyId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/dict/deleteDictKey', { keyId })
}

/**
 * 分页查询系统字典值：GET /sm/dict/pageDictVal（SysDictController.java:228-265）
 * @backend-debt(BD-005) 接收 Map<String, String> 裸调 Integer.parseInt 与 Long.valueOf
 * @backend-debt(BD-105) 缺省 deleteMark 分支误塞枚举对象而非整型码值
 * @security-debt(SEC-103) 系统字典值后台管理分页查询缺失 @RequiresPermissions 权限注解
 */
export function pageSmDictValApi(
  params?: DictValPageQueryParams
): Promise<PageResult<DictValItem>> {
  return http.get<PageResult<DictValItem>>('/sm/dict/pageDictVal', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 新增系统字典值：POST /sm/dict/addDictVal（SysDictController.java:285-311）
 * @backend-debt(BD-004) 返回新生成的 64 位雪花主键 seqId（JSON number）
 * @backend-debt(BD-007) 新增返主键、修改返空串，统一收口为 OaEmptyResult
 * @backend-debt(BD-105) 入参直绑持久化实体 SmDictValue，与自定义字典值接口克隆重复
 */
export function addSmDictValApi(data: SaveDictValPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/dict/addDictVal', data)
}

/**
 * 修改系统字典值：POST /sm/dict/updateDictVal（SysDictController.java:320-344）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-105) 入参直绑持久化实体 SmDictValue 覆盖更新
 */
export function updateSmDictValApi(data: SaveDictValPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/dict/updateDictVal', data)
}

/**
 * 删除系统字典值：GET /sm/dict/deleteDictVal（SysDictController.java:353-363）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 软删除系统字典值写操作误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-105) 与自定义字典删除端点重复且缺少 REST DELETE 语义
 */
export function deleteSmDictValApi(valueId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/dict/deleteDictVal', { valueId })
}

/**
 * 分页查询自定义字典 KEY：GET /custom/dict/pageDictKey（CustomDictController.java:75-106）
 * @backend-debt(BD-005) 接收 Map<String, String> 手工 parseInt 解析页码
 * @backend-debt(BD-105) 与 SysDictController.pageDictKey 代码逐行克隆且缺省枚举类型错位
 * @security-debt(SEC-102) 自定义字典分类分页查询缺失 @RequiresPermissions 权限注解
 */
export function pageUserDictKeyApi(
  params?: DictKeyPageQueryParams
): Promise<PageResult<DictKeyItem>> {
  return http.get<PageResult<DictKeyItem>>('/custom/dict/pageDictKey', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 新增自定义字典 KEY：POST /custom/dict/addDictKey（CustomDictController.java:126-148）
 * @backend-debt(BD-004) 返回新生成的 64 位雪花主键 seqId（JSON number）
 * @backend-debt(BD-007) 写接口多态响应统一收口为 OaEmptyResult
 * @backend-debt(BD-105) 入参直绑持久化实体 DefDictKey，与系统字典分类新增接口重复
 */
export function addUserDictKeyApi(data: SaveDictKeyPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/custom/dict/addDictKey', data)
}

/**
 * 修改自定义字典 KEY：POST /custom/dict/updateDictKey（CustomDictController.java:157-172）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-105) 入参直绑持久化实体 DefDictKey 且未重验编码唯一性
 */
export function updateUserDictKeyApi(data: SaveDictKeyPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/custom/dict/updateDictKey', data)
}

/**
 * 删除自定义字典 KEY：GET /custom/dict/deleteDictKey（CustomDictController.java:180-198）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 软删除自定义字典分类误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-105) 引用校验未过滤已软删的字典值记录，易阻断合法清理
 */
export function deleteUserDictKeyApi(keyId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/custom/dict/deleteDictKey', { keyId })
}

/**
 * 分页查询自定义字典值：GET /custom/dict/pageDictVal（CustomDictController.java:250-288）
 * @backend-debt(BD-005) 接收 Map<String, String> 手工 parseInt 解析页码
 * @backend-debt(BD-105) 后端第 277 行注释掉了 entId 过滤条件，导致管理分页跨租户混排自定义字典值
 * @security-debt(SEC-102) 缺失 @RequiresPermissions 且管理分页漏加租户 entId 作用域隔离
 */
export function pageUserDictValApi(
  params?: DictValPageQueryParams
): Promise<PageResult<DictValItem>> {
  return http.get<PageResult<DictValItem>>('/custom/dict/pageDictVal', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 新增自定义字典值：POST /custom/dict/addDictVal（CustomDictController.java:308-341）
 * @backend-debt(BD-004) 返回新生成的 64 位雪花主键 seqId（JSON number）
 * @backend-debt(BD-007) 写接口多态响应统一收口为 OaEmptyResult
 * @backend-debt(BD-105) 入参直绑 DefDictValue 实体，若客户端外传非零 entId 会覆盖服务端会话租户
 */
export function addUserDictValApi(data: SaveDictValPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/custom/dict/addDictVal', data)
}

/**
 * 修改自定义字典值：POST /custom/dict/updateDictVal（CustomDictController.java:350-377）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-105) 入参直绑 DefDictValue 实体且仅在 entId==null 时回填会话租户
 */
export function updateUserDictValApi(data: SaveDictValPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/custom/dict/updateDictVal', data)
}

/**
 * 删除自定义字典值：GET /custom/dict/deleteDictVal（CustomDictController.java:386-396）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 软删除自定义字典值误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-105) 单条删除直接 findById 未像批量删除那样校验当前租户 entId
 * @security-debt(SEC-102) 单条字典值操作缺少目标记录所属 entId 与当前登录租户一致性核验
 */
export function deleteUserDictValApi(valueId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/custom/dict/deleteDictVal', { valueId })
}

/**
 * 批量删除自定义字典值：POST /custom/dict/deleteDictValBatch
 * 请求体为 valueId JSON 数组（对齐旧 user/value/DictValGrid.vue:294 与 store/actions.js:26-30，
 * 后端 CustomDictController.java:405-415 为 @RequestBody List<Long> valueIds）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 批量删除采用 POST + 裸主键数组而非标准 REST 批量删除契约
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-105) 单删用 GET 无租户校验、批删用 POST 含租户校验，同模块删改协议前后不一
 */
export function deleteUserDictValBatchApi(
  valueIds: Array<number | string>
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/custom/dict/deleteDictValBatch', valueIds)
}
