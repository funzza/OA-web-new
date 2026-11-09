/**
 * 进销存物资模块接口（任务卡 T-0027）
 * 覆盖路由：/drp、/drp/goodsTypeSettings、/drp/goodsEdit、/drp/goodMaintain、
 * /drp/goodsSearch、/drp/goodsbaseadd、/drp/storeRecord、/drp/outStore
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/drp/index.js:10-32（物资类别 4 个 GET 接口）
 * - src/views/drp/GoodsTypeSetting.vue:104,144,159,179,195
 * - src/views/drp/GoodsEdit.vue:179（POST /drp/goodsbase/save，数组体）
 * - src/views/drp/GoodsMaintain.vue:221,288,313,335,345（info/update/remove/导出/校正数据）
 * - src/views/drp/GoodsSearch.vue:191（info）
 * - src/views/drp/NewGoodsbaseAdd.vue:458,550,558,567,587,622（经办人/update/save/info/删除/入库）
 * - src/views/drp/GoodsOutStore.vue:199（POST /drp/outstore/save）
 * - src/views/drp/StoreRecord.vue:535-571,635,654,703,710,724,734,750,756,794,801
 * - src/views/drp/list/GoodsInfoGrid.vue:180（GET /drp/goodsbase/info）
 *
 * 对照后端：
 * - drp/controller/DefGoodsTypeController.java（@RequestMapping("/drp/goodstype")）
 * - drp/controller/DefGoodsbaseInfoController.java（@RequestMapping("/drp/goodsbase/")）
 * - drp/controller/DefInStoreController.java（@RequestMapping("/drp/instore/")）
 * - drp/controller/DefGoodsOutStoreController.java（@RequestMapping("/drp/outstore/")）
 *
 * LI-102 落实③：旧 GoodsMaintain.vue:334-336 与 StoreRecord.vue:539-541,549-551,566-567
 * 4 处 window.open 直拼明文 ?token= ，统一改用 downloadAndSaveBlob 走 token 请求头，
 * 后端导出路径与查询参数保持原样不变。
 */

import { http, downloadAndSaveBlob } from '@/core/http'
import type {
  GoodsTypeSaveParams,
  GoodsTypeTreeRoot,
  GoodsTypeUpdateParams,
  GoodsOperatorItem,
  GoodsbaseItem,
  GoodsbasePageParams,
  GoodsbaseSavePayload,
  GoodsbaseUpdatePayload,
  InStoreRecordItem,
  InStoreReturnPayload,
  InStoreSavePayload,
  OutStoreRecordItem,
  OutStoreReturnPayload,
  OutStoreSavePayload,
  PageInfoResult,
  ReturnInfoItem,
  StoreRecordPageParams
} from './types'

/* ------------------------------------------------------------------ */
/* 一、物资类别（/drp/goodstype/*）                                      */
/* ------------------------------------------------------------------ */

/**
 * 查询物资类别树
 * 路径：GET /drp/goodstype/typeTree
 * 对照旧 GoodsTypeSetting.vue:104 与 DefGoodsTypeController.java:102-117
 */
export function fetchGoodsTypeTreeApi(): Promise<GoodsTypeTreeRoot> {
  return http.get<GoodsTypeTreeRoot>('/drp/goodstype/typeTree')
}

/**
 * 新增物资类别
 * 路径：GET /drp/goodstype/save（旧即为 GET + @RequestParam，契约零改动）
 * 对照旧 GoodsTypeSetting.vue:162-173 与 DefGoodsTypeController.java:45-60
 */
export function saveGoodsTypeApi(params: GoodsTypeSaveParams): Promise<unknown> {
  return http.get('/drp/goodstype/save', params)
}

/**
 * 修改物资类别
 * 路径：GET /drp/goodstype/update
 * 对照旧 GoodsTypeSetting.vue:157-159 与 DefGoodsTypeController.java:79-95
 */
export function updateGoodsTypeApi(params: GoodsTypeUpdateParams): Promise<unknown> {
  return http.get('/drp/goodstype/update', params)
}

/**
 * 删除物资类别
 * 路径：GET /drp/goodstype/remove
 * 对照旧 GoodsTypeSetting.vue:139-149 与 DefGoodsTypeController.java:62-78
 */
export function removeGoodsTypeApi(typeId: number | string): Promise<unknown> {
  return http.get('/drp/goodstype/remove', { typeId })
}

/* ------------------------------------------------------------------ */
/* 二、物资基础信息与盘点（/drp/goodsbase/*）                            */
/* ------------------------------------------------------------------ */

/**
 * 物资基本信息分页查询
 * 路径：GET /drp/goodsbase/info
 * 对照旧 GoodsMaintain.vue:221、GoodsSearch.vue:191、NewGoodsbaseAdd.vue:567、
 * GoodsInfoGrid.vue:180 与 DefGoodsbaseInfoController.java:97-138
 * 注意：旧 paramData 的 cateName（treeSel 时赋值）虽然后端未使用，按接口契约零改动原样保留
 */
export function pageGoodsbaseInfoApi(
  params: GoodsbasePageParams
): Promise<PageInfoResult<GoodsbaseItem>> {
  return http.get<PageInfoResult<GoodsbaseItem>>('/drp/goodsbase/info', params)
}

/**
 * 新增物资基本信息
 * 路径：POST /drp/goodsbase/save
 * 对照旧 NewGoodsbaseAdd.vue:558（单对象 dataInfo）与旧 GoodsEdit.vue:170-179（数组体）
 * 与后端 DefGoodsbaseInfoController.java:41-58（@RequestBody GoodsbaseDto 单对象）。
 * 注意：旧 GoodsEdit.vue 传数组体与后端单对象 DTO 冲突，属旧系统疑似缺陷，
 * 按「接口契约零改动 + 不擅自改变业务规则」原样保留两种调用形态，
 * 已作为候选旧问题在任务汇报中上报（见 docs/checklists/drp-material.md 第十四节）。
 */
export function saveGoodsbaseApi(
  payload: GoodsbaseSavePayload | GoodsbaseSavePayload[]
): Promise<unknown> {
  return http.post('/drp/goodsbase/save', payload)
}

/**
 * 修改物资基本信息
 * 路径：POST /drp/goodsbase/update
 * 对照旧 NewGoodsbaseAdd.vue:550 与 DefGoodsbaseInfoController.java:61-79
 */
export function updateGoodsbaseApi(payload: GoodsbaseSavePayload): Promise<unknown> {
  return http.post('/drp/goodsbase/update', payload)
}

/**
 * 批量删除物资基本信息
 * 路径：POST /drp/goodsbase/remove，请求体为 Long 数组
 * 对照旧 GoodsSearch.vue:313 与 DefGoodsbaseInfoController.java:81-96
 */
export function removeGoodsbaseApi(goodsIds: (number | string)[]): Promise<unknown> {
  return http.post('/drp/goodsbase/remove', goodsIds)
}

/**
 * 删除单条物资基本信息
 * 路径：GET /drp/goodsbase/deleteGoodsbaseInfo
 * 对照旧 NewGoodsbaseAdd.vue:587 与 DefGoodsbaseInfoController.java:163-175
 */
export function deleteGoodsbaseInfoApi(goodsId: number | string): Promise<unknown> {
  return http.get('/drp/goodsbase/deleteGoodsbaseInfo', { goodsId })
}

/**
 * 校正数据（重算余量）
 * 路径：GET /drp/goodsbase/correctionData
 * 对照旧 GoodsMaintain.vue:345 与 DefGoodsbaseInfoController.java:217-221
 */
export function correctGoodsbaseDataApi(): Promise<unknown> {
  return http.get('/drp/goodsbase/correctionData')
}

/**
 * 盘点更新（仅传 4 个字段）
 * 路径：POST /drp/goodsbase/update
 * 对照旧 GoodsMaintain.vue:283-288
 */
export function updateGoodsbaseCheckApi(payload: GoodsbaseUpdatePayload): Promise<unknown> {
  return http.post('/drp/goodsbase/update', payload)
}

/**
 * 物资总台账导出（LI-102③）
 * 路径：GET /drp/goodsbase/outOutputGoods，参数与旧 window.open 查询串逐字一致
 * 对照旧 GoodsMaintain.vue:329-337 与 DefGoodsbaseInfoController.java:187-213
 */
export function downloadGoodsLedgerApi(
  params: GoodsbasePageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/drp/goodsbase/outOutputGoods', params, '物资出库总台账.xls')
}

/* ------------------------------------------------------------------ */
/* 三、物资入库（/drp/instore/*）                                       */
/* ------------------------------------------------------------------ */

/**
 * 经办人列表
 * 路径：GET /drp/instore/getOperatorList
 * 对照旧 NewGoodsbaseAdd.vue:458 与 DefInStoreController.java:246-249
 */
export function fetchInStoreOperatorApi(): Promise<GoodsOperatorItem[]> {
  return http.get<GoodsOperatorItem[]>('/drp/instore/getOperatorList')
}

/**
 * 物资入库保存（storeType 0 入库 / 1 入库退货）
 * 路径：POST /drp/instore/save
 * 对照旧 NewGoodsbaseAdd.vue:622 与 DefInStoreController.java:47-71
 */
export function saveInStoreApi(payload: InStoreSavePayload): Promise<unknown> {
  return http.post('/drp/instore/save', payload)
}

/**
 * 入库记录分页查询
 * 路径：GET /drp/instore/info
 * 对照旧 StoreRecord.vue:710 与 DefInStoreController.java:78-111
 */
export function pageInStoreRecordApi(
  params: StoreRecordPageParams
): Promise<PageInfoResult<InStoreRecordItem>> {
  return http.get<PageInfoResult<InStoreRecordItem>>('/drp/instore/info', params)
}

/**
 * 删除入库记录
 * 路径：GET /drp/instore/deleteinstore
 * 对照旧 StoreRecord.vue:724 与 DefInStoreController.java:137-154
 */
export function deleteInStoreApi(inStoreId: number | string): Promise<unknown> {
  return http.get('/drp/instore/deleteinstore', { inStoreId })
}

/**
 * 入库退货（生成负向退货记录）
 * 路径：POST /drp/instore/update
 * 对照旧 StoreRecord.vue:654 与 DefInStoreController.java:187-216
 */
export function updateInStoreReturnApi(payload: InStoreReturnPayload): Promise<unknown> {
  return http.post('/drp/instore/update', payload)
}

/**
 * 删除入库退货操作
 * 路径：GET /drp/instore/deleteReturnOperation
 * 对照旧 StoreRecord.vue:756 与 DefInStoreController.java:219-233
 */
export function deleteInStoreReturnApi(inStoreId: number | string): Promise<unknown> {
  return http.get('/drp/instore/deleteReturnOperation', { inStoreId })
}

/**
 * 查询入库退货详情
 * 路径：POST /drp/instore/getReturnInfo，请求体为入库记录 id 数组
 * 对照旧 StoreRecord.vue:801 与 DefInStoreController.java:171-182
 */
export function fetchInStoreReturnInfoApi(
  inStoreIds: (number | string)[]
): Promise<ReturnInfoItem[]> {
  return http.post<ReturnInfoItem[]>('/drp/instore/getReturnInfo', inStoreIds)
}

/**
 * 入库记录导出（LI-102③）
 * 路径：GET /drp/instore/inOutputStore，参数与旧 window.open 查询串逐字一致
 * 对照旧 StoreRecord.vue:535-542 与 DefInStoreController.java:155-167
 */
export function downloadInStoreRecordApi(
  params: StoreRecordPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/drp/instore/inOutputStore', params, '物资入库记录.xls')
}

/* ------------------------------------------------------------------ */
/* 四、物资出库（/drp/outstore/*）                                      */
/* ------------------------------------------------------------------ */

/**
 * 物资出库保存
 * 路径：POST /drp/outstore/save，请求体 { receiver, receiverDept, lists }
 * 对照旧 GoodsOutStore.vue:184-199 与 DefGoodsOutStoreController.java:85-113
 */
export function saveOutStoreApi(payload: OutStoreSavePayload): Promise<unknown> {
  return http.post('/drp/outstore/save', payload)
}

/**
 * 出库记录分页查询
 * 路径：GET /drp/outstore/info
 * 对照旧 StoreRecord.vue:703 与 DefGoodsOutStoreController.java:43-82
 */
export function pageOutStoreRecordApi(
  params: StoreRecordPageParams
): Promise<PageInfoResult<OutStoreRecordItem>> {
  return http.get<PageInfoResult<OutStoreRecordItem>>('/drp/outstore/info', params)
}

/**
 * 删除出库记录
 * 路径：GET /drp/outstore/deleteoutstore
 * 对照旧 StoreRecord.vue:734 与 DefGoodsOutStoreController.java:121-138
 */
export function deleteOutStoreApi(outStoreId: number | string): Promise<unknown> {
  return http.get('/drp/outstore/deleteoutstore', { outStoreId })
}

/**
 * 出库退货（生成负向退货记录）
 * 路径：POST /drp/outstore/update
 * 对照旧 StoreRecord.vue:635 与 DefGoodsOutStoreController.java:141-174
 */
export function updateOutStoreReturnApi(payload: OutStoreReturnPayload): Promise<unknown> {
  return http.post('/drp/outstore/update', payload)
}

/**
 * 删除出库退货操作
 * 路径：GET /drp/outstore/deleteReturnOperation
 * 对照旧 StoreRecord.vue:750 与 DefGoodsOutStoreController.java:176-190
 */
export function deleteOutStoreReturnApi(outStoreId: number | string): Promise<unknown> {
  return http.get('/drp/outstore/deleteReturnOperation', { outStoreId })
}

/**
 * 查询出库退货详情
 * 路径：POST /drp/outstore/getReturnInfo，请求体为出库记录 id 数组
 * 对照旧 StoreRecord.vue:794 与 DefGoodsOutStoreController.java:248-259
 */
export function fetchOutStoreReturnInfoApi(
  outStoreIds: (number | string)[]
): Promise<ReturnInfoItem[]> {
  return http.post<ReturnInfoItem[]>('/drp/outstore/getReturnInfo', outStoreIds)
}

/**
 * 出库记录导出（LI-102③）
 * 路径：GET /drp/outstore/outOutputStore，参数与旧 window.open 查询串逐字一致
 * 对照旧 StoreRecord.vue:543-552 与 DefGoodsOutStoreController.java:206-222
 */
export function downloadOutStoreRecordApi(
  params: StoreRecordPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/drp/outstore/outOutputStore', params, '物资出库记录.xls')
}

/**
 * 出库费用归属情况导出（LI-102③）
 * 路径：GET /drp/outstore/outputStoreByDepartment，仅传 startTime/endTime
 * 对照旧 StoreRecord.vue:554-571 与 DefGoodsOutStoreController.java:225-246
 */
export function downloadOutStoreByDepartmentApi(params: {
  startTime?: string
  endTime?: string
}): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob(
    '/drp/outstore/outputStoreByDepartment',
    params,
    '物资出库费用归属表.xls'
  )
}

/* ------------------------------------------------------------------ */
/* 五、物资选择器（/drp/goodsbase/info 复用）                            */
/* ------------------------------------------------------------------ */

/**
 * 物资选择器分页查询（出库选物资 / 分解表选子材料）
 * 路径：GET /drp/goodsbase/info
 * 对照旧 GoodsInfoGrid.vue:180 与 DefGoodsbaseInfoController.java:97-138
 */
export function pageGoodsSelectorApi(
  params: GoodsbasePageParams
): Promise<PageInfoResult<GoodsbaseItem>> {
  return http.get<PageInfoResult<GoodsbaseItem>>('/drp/goodsbase/info', params)
}
