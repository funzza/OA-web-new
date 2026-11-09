/**
 * 材料库管理模块接口（任务卡 T-0027）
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
 */
export function pageMaterialDictionaryApi(
  params: MaterialCatalogPageParams
): Promise<PageInfoResult<MaterialCatalogItem>> {
  return http.post<PageInfoResult<MaterialCatalogItem>>('/materialDictionary/pageList', params)
}

/**
 * 新增/修改标准材料
 * 路径：POST /materialDictionary/editSave（materialCode 为空走新增，非空走修改）
 * 对照旧 MaterialCatalog.vue:488 与 MaterialDictionaryController.java:57-65
 */
export function saveMaterialDictionaryApi(payload: MaterialCatalogItem): Promise<unknown> {
  return http.post('/materialDictionary/editSave', payload)
}

/**
 * 删除标准材料
 * 路径：POST /materialDictionary/remove，请求体为裸 materialCode
 * 对照 MaterialDictionaryController.java:103-107
 */
export function removeMaterialDictionaryApi(materialCode: number | string): Promise<unknown> {
  return http.post('/materialDictionary/remove', materialCode)
}

/**
 * 待批改材料分页查询
 * 路径：POST /materialDictionary/pageUnCheckedMaterials
 * 对照旧 MaterialCatalog.vue:558 与 MaterialDictionaryController.java:110-120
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
 */
export function saveCheckedMaterialsApi(list: MaterialCatalogItem[]): Promise<unknown> {
  return http.post('/materialDictionary/saveCheckedMaterials', list)
}

/* ------------------------------------------------------------------ */
/* 二、材料类别（/material/category）                                    */
/* ------------------------------------------------------------------ */

/**
 * 查询材料类别树
 * 路径：POST /materialCategory/cateTree
 * 对照旧 MaterialCategory.vue:221 与 MaterialCategoryController.java:117-129
 */
export function fetchMaterialCategoryTreeApi(): Promise<MaterialCategoryTreeRoot> {
  return http.post<MaterialCategoryTreeRoot>('/materialCategory/cateTree')
}

/**
 * 新增材料类别
 * 路径：POST /materialCategory/addCate
 * 对照旧 MaterialCategory.vue:206 与 MaterialCategoryController.java:29-55
 */
export function addMaterialCategoryApi(params: MaterialCategorySaveParams): Promise<unknown> {
  return http.post('/materialCategory/addCate', params)
}

/**
 * 修改材料类别
 * 路径：POST /materialCategory/updateCate
 * 对照旧 MaterialCategory.vue:184 与 MaterialCategoryController.java:57-75
 */
export function updateMaterialCategoryApi(params: MaterialCategoryUpdateParams): Promise<unknown> {
  return http.post('/materialCategory/updateCate', params)
}

/**
 * 删除材料类别
 * 路径：POST /materialCategory/deleteCategory，请求体为裸 categoryId
 * 对照旧 MaterialCategory.vue:266 与 MaterialCategoryController.java:77-80
 */
export function deleteMaterialCategoryApi(categoryId: number | string): Promise<unknown> {
  return http.post('/materialCategory/deleteCategory', categoryId)
}

/* ------------------------------------------------------------------ */
/* 三、供应商目录（/material/suppliers）                                 */
/* ------------------------------------------------------------------ */

/**
 * 供应商分页查询
 * 路径：POST /materialSuppliers/pageList
 * 对照旧 MaterialSuppliers.vue:203 与 MaterialSuppliersController.java:85-95
 */
export function pageMaterialSuppliersApi(
  params: MaterialSupplierPageParams
): Promise<PageInfoResult<MaterialSupplierItem>> {
  return http.post<PageInfoResult<MaterialSupplierItem>>('/materialSuppliers/pageList', params)
}

/**
 * 新增/修改供应商
 * 路径：POST /materialSuppliers/editSave（id 为空走新增，非空走修改）
 * 对照旧 MaterialSuppliers.vue:268 与 MaterialSuppliersController.java:31-40
 */
export function saveMaterialSupplierApi(payload: MaterialSupplierItem): Promise<unknown> {
  return http.post('/materialSuppliers/editSave', payload)
}

/**
 * 删除供应商
 * 路径：POST /materialSuppliers/remove，请求体为裸 id
 * 对照旧 MaterialSuppliers.vue:278 与 MaterialSuppliersController.java:73-82
 */
export function removeMaterialSupplierApi(id: number | string): Promise<unknown> {
  return http.post('/materialSuppliers/remove', id)
}

/* ------------------------------------------------------------------ */
/* 四、材料分解表（/material/decompose）                                 */
/* ------------------------------------------------------------------ */

/**
 * 查询材料分解表
 * 路径：POST /materialDecompose/getDecompose，请求体为裸 parentMaterialId
 * 对照旧 MaterialDecompose.vue:145 与 MaterialDecomposeController.java:91-96
 */
export function fetchMaterialDecomposeApi(
  parentMaterialId: number | string
): Promise<MaterialDecomposeResult> {
  return http.post<MaterialDecomposeResult>('/materialDecompose/getDecompose', parentMaterialId)
}

/**
 * 保存材料分解表
 * 路径：POST /materialDecompose/editSave
 * 对照旧 MaterialDecompose.vue:196 与 MaterialDecomposeController.java:57-71
 */
export function saveMaterialDecomposeApi(payload: MaterialDecomposeSavePayload): Promise<unknown> {
  return http.post('/materialDecompose/editSave', payload)
}
