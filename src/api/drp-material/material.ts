/**
 * 材料库管理模块接口（任务卡 T-0027 / T-0078）
 * 覆盖路由：/material、/material/catalog、/material/category、/material/suppliers、
 * /material/decompose
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/material/MaterialCatalog.vue:488,545,558,686（editSave/pageList/
 *   pageUnCheckedMaterials/saveCheckedMaterials）
 * - src/views/material/MaterialCategory.vue:184,206,221,266（updateCate/addCate/cateTree/deleteCategory）
 * - src/views/material/MaterialSuppliers.vue:203,268,278（pageList/editSave/remove）
 * - src/views/material/MaterialDecompose.vue:145,196（getDecompose/editSave）
 *
 * 对照后端：
 * - material/controller/MaterialDictionaryController.java（@RequestMapping("materialDictionary")）
 * - material/controller/MaterialCategoryController.java（@RequestMapping("materialCategory")）
 * - material/controller/MaterialSuppliersController.java（@RequestMapping("materialSuppliers")）
 * - material/controller/MaterialDecomposeController.java（@RequestMapping("/materialDecompose")）
 *
 * 裸主键请求体说明（接口契约零改动，原样保留）：
 * - materialDictionary/remove、materialCategory/deleteCategory、materialSuppliers/remove
 *   的 @RequestBody 为裸 Long；
 * - materialDecompose/getDecompose 的 @RequestBody 为裸 Long parentMaterialId。
 */

import { http } from '@/core/http'
import type { OaEmptyResult } from '@/types/api'
import type {
  MaterialCatalogItem,
  MaterialCatalogPageParams,
  MaterialCategorySaveParams,
  MaterialCategoryTreeRoot,
  MaterialCategoryUpdateParams,
  MaterialDecomposeResult,
  MaterialDecomposeSavePayload,
  MaterialSupplierItem,
  MaterialSupplierPageParams,
  PageInfoResult,
  UncheckedMaterialPageParams
} from './types'

/* ------------------------------------------------------------------ */
/* 一、材料字典（/material/catalog）                                     */
/* ------------------------------------------------------------------ */

/**
 * 标准材料目录分页查询
 * 路径：POST /materialDictionary/pageList
 * 对照旧 MaterialCatalog.vue:545 与 MaterialDictionaryController.java:43-54
 * @backend-debt(BD-001) 价格与时间列可空时经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-005) Map<String, String> 裸调 Integer.valueOf 解析页码
 * @backend-debt(BD-006) 纯只读分页查询误用 POST + Map
 * @backend-debt(BD-570) 材料字典查询缺失 entId 租户隔离与权限注解
 * @security-debt(SEC-566) 材料字典分页 0 权限注解
 */
export function pageMaterialDictionaryApi(
  params: MaterialCatalogPageParams
): Promise<PageInfoResult<MaterialCatalogItem>> {
  return http.post<PageInfoResult<MaterialCatalogItem>>('/materialDictionary/pageList', params)
}

/**
 * 新增/修改标准材料
 * 路径：POST /materialDictionary/editSave（materialCode 为空走新增，非空走修改）
 * 对照旧 MaterialCatalog.vue:488 与 MaterialDictionaryController.java:57-100
 * @backend-debt(BD-001) 空响应经统一封装承接
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-014) MaterialDictionaryController.java:68-69,86-87 doSave/doUpdate 业务代码整段注释直接 return null 空桩
 * @backend-debt(BD-570) 直绑实体 MaterialCatalogStandardized 且当前为空实现
 * @security-debt(SEC-566) 材料字典保存 0 权限注解且直绑数据库实体
 */
export function saveMaterialDictionaryApi(payload: MaterialCatalogItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/materialDictionary/editSave', payload)
}

/**
 * 删除标准材料
 * 路径：POST /materialDictionary/remove，请求体为裸 materialCode
 * 对照 MaterialDictionaryController.java:103-107
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 请求体为裸 @RequestBody Long materialCode
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-570) 直接物理 deleteById 缺失引用校验与 entId 隔离
 * @security-debt(SEC-566) 材料字典删除 0 权限注解可物理抹除任意标准材料编码
 */
export function removeMaterialDictionaryApi(materialCode: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/materialDictionary/remove', materialCode)
}

/**
 * 待批改材料分页查询
 * 路径：POST /materialDictionary/pageUnCheckedMaterials
 * 对照旧 MaterialCatalog.vue:558 与 MaterialDictionaryController.java:110-120
 * @backend-debt(BD-001) Boolean 包装列 checked/notMaterial 在 NULL 时序列化为空串 ""
 * @backend-debt(BD-005) Map<String, String> 裸调 Integer.valueOf 解析页码
 * @backend-debt(BD-006) 纯只读分页查询误用 POST + Map
 * @backend-debt(BD-570) 待批改材料分页缺失 entId 租户隔离
 * @security-debt(SEC-566) 待批改材料查询 0 权限注解
 */
export function pageUncheckedMaterialsApi(
  params?: UncheckedMaterialPageParams
): Promise<PageInfoResult<MaterialCatalogItem>> {
  return http.post<PageInfoResult<MaterialCatalogItem>>(
    '/materialDictionary/pageUnCheckedMaterials',
    params
  )
}

/**
 * 批量提交待批改材料（审核入库）
 * 路径：POST /materialDictionary/saveCheckedMaterials，请求体为待批改行数组
 * 对照旧 MaterialCatalog.vue:686 与 MaterialDictionaryController.java:122-159
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-570) MaterialDictionaryController.java:130 对 Boolean getChecked() 自动拆箱（空串反序列化为 null 即 NPE）且无 @Transactional
 * @security-debt(SEC-566) 批量审核入库 0 权限注解且无租户隔离
 */
export function saveCheckedMaterialsApi(list: MaterialCatalogItem[]): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/materialDictionary/saveCheckedMaterials', list)
}

/* ------------------------------------------------------------------ */
/* 二、材料类别（/material/category）                                    */
/* ------------------------------------------------------------------ */

/**
 * 查询材料类别树
 * 路径：POST /materialCategory/cateTree
 * 对照旧 MaterialCategory.vue:221 与 MaterialCategoryController.java:117-156
 * @backend-debt(BD-006) 纯只读分类树查询误用 POST
 * @backend-debt(BD-571) findSubCate 递归 N+1 查库
 * @security-debt(SEC-566) 材料类别树查询 0 权限注解
 */
export function fetchMaterialCategoryTreeApi(): Promise<MaterialCategoryTreeRoot> {
  return http.post<MaterialCategoryTreeRoot>('/materialCategory/cateTree')
}

/**
 * 新增材料类别
 * 路径：POST /materialCategory/addCate
 * 对照旧 MaterialCategory.vue:206 与 MaterialCategoryController.java:29-55
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 入参使用 Map<String, String> 裸调 Long.valueOf
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-571) 同名校验与上级存在性校验跨租户无 entId 隔离
 * @security-debt(SEC-566) 材料类别新增 0 权限注解
 */
export function addMaterialCategoryApi(params: MaterialCategorySaveParams): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/materialCategory/addCate', params)
}

/**
 * 修改材料类别
 * 路径：POST /materialCategory/updateCate
 * 对照旧 MaterialCategory.vue:184 与 MaterialCategoryController.java:57-75
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 入参使用 Map<String, String> 裸调 Long.valueOf
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-571) 按 categoryId 更新漏验 entId 且同名校验未排除自身记录
 * @security-debt(SEC-566) 材料类别修改 0 权限注解
 */
export function updateMaterialCategoryApi(
  params: MaterialCategoryUpdateParams
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/materialCategory/updateCate', params)
}

/**
 * 删除材料类别
 * 路径：POST /materialCategory/deleteCategory，请求体为裸 categoryId
 * 对照旧 MaterialCategory.vue:266 与 MaterialCategoryController.java:77-113
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 请求体为裸 @RequestBody Long categoryId
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-571) findById 无判空与 entId 校验、无事务，且删顶级末叶时 findById(0L) 必发 NPE
 * @security-debt(SEC-566) 材料类别删除 0 权限注解
 */
export function deleteMaterialCategoryApi(categoryId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/materialCategory/deleteCategory', categoryId)
}

/* ------------------------------------------------------------------ */
/* 三、供应商目录（/material/suppliers）                                 */
/* ------------------------------------------------------------------ */

/**
 * 供应商分页查询
 * 路径：POST /materialSuppliers/pageList
 * 对照旧 MaterialSuppliers.vue:203 与 MaterialSuppliersController.java:85-95
 * @backend-debt(BD-001) 供应商可空字段经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-005) Map<String, String> 裸调 Integer.valueOf 解析页码
 * @backend-debt(BD-006) 纯只读供应商分页误用 POST + Map
 * @backend-debt(BD-572) 供应商表与查询缺失 entId 租户隔离
 * @security-debt(SEC-566) 供应商目录分页 0 权限注解
 */
export function pageMaterialSuppliersApi(
  params: MaterialSupplierPageParams
): Promise<PageInfoResult<MaterialSupplierItem>> {
  return http.post<PageInfoResult<MaterialSupplierItem>>('/materialSuppliers/pageList', params)
}

/**
 * 新增/修改供应商
 * 路径：POST /materialSuppliers/editSave（id 为空走新增，非空走修改）
 * 对照旧 MaterialSuppliers.vue:268 与 MaterialSuppliersController.java:31-70
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-572) 直绑实体 MaterialSuppliers 且全库按 companyName 判重无 entId 隔离
 * @security-debt(SEC-566) 供应商增改 0 权限注解且直绑数据库实体
 */
export function saveMaterialSupplierApi(payload: MaterialSupplierItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/materialSuppliers/editSave', payload)
}

/**
 * 删除供应商
 * 路径：POST /materialSuppliers/remove，请求体为裸 id
 * 对照旧 MaterialSuppliers.vue:278 与 MaterialSuppliersController.java:73-82
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 请求体为裸 @RequestBody Long supplierId
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-572) findById 无判空直接 setDeleteMark 易抛 NPE 且缺失 entId 校验
 * @security-debt(SEC-566) 供应商删除 0 权限注解
 */
export function removeMaterialSupplierApi(id: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/materialSuppliers/remove', id)
}

/* ------------------------------------------------------------------ */
/* 四、材料分解表（/material/decompose）                                 */
/* ------------------------------------------------------------------ */

/**
 * 查询材料分解表
 * 路径：POST /materialDecompose/getDecompose，请求体为裸 parentMaterialId
 * 对照旧 MaterialDecompose.vue:145 与 MaterialDecomposeController.java:91-96
 * @backend-debt(BD-001) 无分解配置时返回 null 经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-006) 纯只读详情查询误用 POST 且收裸 @RequestBody Long
 * @backend-debt(BD-573) 分解表查询缺失 entId 隔离与权限注解
 * @security-debt(SEC-566) 材料分解表查询 0 权限注解
 */
export function fetchMaterialDecomposeApi(
  parentMaterialId: number | string
): Promise<MaterialDecomposeResult> {
  return http.post<MaterialDecomposeResult>('/materialDecompose/getDecompose', parentMaterialId)
}

/**
 * 保存材料分解表
 * 路径：POST /materialDecompose/editSave
 * 对照旧 MaterialDecompose.vue:196 与 MaterialDecomposeController.java:57-71、
 * MaterialDecompositionServiceImpl.java:72-79,109-125
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-008) saveOrUpdateDecompose 无 @Transactional 即先 deleteByParentId 全删子项再重插
 * @backend-debt(BD-573) 循环依赖检测每次全表 selectAll() 且缺失 entId 租户隔离
 * @security-debt(SEC-566) 材料分解表保存 0 权限注解
 */
export function saveMaterialDecomposeApi(
  payload: MaterialDecomposeSavePayload
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/materialDecompose/editSave', payload)
}
