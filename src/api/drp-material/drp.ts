/**
 * 进销存物资模块接口（任务卡 T-0027 / T-0078）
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
import type { OaEmptyResult } from '@/types/api'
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
 * 对照旧 GoodsTypeSetting.vue:104 与 DefGoodsTypeController.java:102-143
 * @backend-debt(BD-001) 树节点可空字段经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-565) findSubGoodsType 递归 N+1 查库且 DefGoodsTypeController.java:131 含死条件 size() < 0
 * @security-debt(SEC-565) 进销存物资类别接口缺失权限注解
 */
export function fetchGoodsTypeTreeApi(): Promise<GoodsTypeTreeRoot> {
  return http.get<GoodsTypeTreeRoot>('/drp/goodstype/typeTree')
}

/**
 * 新增物资类别
 * 路径：GET /drp/goodstype/save（旧即为 GET + @RequestParam，契约零改动）
 * 对照旧 GoodsTypeSetting.vue:162-173 与 DefGoodsTypeController.java:45-60
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 新增写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-565) 上级类别 findById 缺 entId 校验
 * @security-debt(SEC-565) 物资类别新增 0 权限注解
 */
export function saveGoodsTypeApi(params: GoodsTypeSaveParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/drp/goodstype/save', params)
}

/**
 * 修改物资类别
 * 路径：GET /drp/goodstype/update
 * 对照旧 GoodsTypeSetting.vue:157-159 与 DefGoodsTypeController.java:79-95
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 修改写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-565) 按 typeId 单查更新未核验 entId 租户归属
 * @security-debt(SEC-565) 物资类别修改 0 权限注解
 */
export function updateGoodsTypeApi(params: GoodsTypeUpdateParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/drp/goodstype/update', params)
}

/**
 * 删除物资类别
 * 路径：GET /drp/goodstype/remove
 * 对照旧 GoodsTypeSetting.vue:139-149 与 DefGoodsTypeController.java:62-78
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 删除写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-565) 软删未校验 entId 亦未校验类别下是否仍存在在用物资
 * @security-debt(SEC-565) 物资类别删除 0 权限注解
 */
export function removeGoodsTypeApi(typeId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/drp/goodstype/remove', { typeId })
}

/* ------------------------------------------------------------------ */
/* 二、物资基础信息与盘点（/drp/goodsbase/*）                            */
/* ------------------------------------------------------------------ */

/**
 * 物资基本信息分页查询
 * 路径：GET /drp/goodsbase/info
 * 对照旧 GoodsMaintain.vue:221、GoodsSearch.vue:191、NewGoodsbaseAdd.vue:567、
 * GoodsInfoGrid.vue:180 与 DefGoodsbaseInfoController.java:97-156
 * 注意：旧 paramData 的 cateName（treeSel 时赋值）虽然后端未使用，按接口契约零改动原样保留
 * @backend-debt(BD-001) 物资单价/余量/时间列可空时经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-005) 入参 Map 裸调 Integer.parseInt 解析页码
 * @backend-debt(BD-012) DefGoodsbaseInfoController.java:130-132 将无库存筛选 inStock="0" 隐式翻写为 "2"
 * @backend-debt(BD-567) 允许入参 entId 覆盖当前会话租户且 getSubGoods 递归 N+1 查子类
 * @security-debt(SEC-565) 物资台账分页 0 权限注解且存在 entId 覆盖面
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
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-566) 后端声明单对象 @RequestBody GoodsbaseDto 与旧 GoodsEdit.vue 数组载荷冲突
 * @security-debt(SEC-565) 物资新增接口注释权限注解（原注释还误贴 licence:info:input）
 */
export function saveGoodsbaseApi(
  payload: GoodsbaseSavePayload | GoodsbaseSavePayload[]
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/drp/goodsbase/save', payload)
}

/**
 * 修改物资基本信息
 * 路径：POST /drp/goodsbase/update
 * 对照旧 NewGoodsbaseAdd.vue:550 与 DefGoodsbaseInfoController.java:61-79
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-566) 按 goodsId 更新未校验原记录归属当前会话 entId
 * @security-debt(SEC-565) 物资修改 0 权限注解
 */
export function updateGoodsbaseApi(payload: GoodsbaseSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/drp/goodsbase/update', payload)
}

/**
 * 批量删除物资基本信息
 * 路径：POST /drp/goodsbase/remove，请求体为 Long 数组
 * 对照旧 GoodsSearch.vue:313 与 DefGoodsbaseInfoController.java:81-96
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-566) 循环 findById 软删缺 entId 校验与事务，且 :84 错用证照错误文案
 * @security-debt(SEC-565) 物资批量删除 0 权限注解
 */
export function removeGoodsbaseApi(goodsIds: (number | string)[]): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/drp/goodsbase/remove', goodsIds)
}

/**
 * 删除单条物资基本信息
 * 路径：GET /drp/goodsbase/deleteGoodsbaseInfo
 * 对照旧 NewGoodsbaseAdd.vue:587 与 DefGoodsbaseInfoController.java:162-175
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 删除写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-014) DefGoodsbaseInfoController.java:166-168 goodsId 判空 Result.error 漏写 return
 * @backend-debt(BD-566) 单条删除与批量删除双轨分裂且缺失 entId 校验
 * @security-debt(SEC-565) 单条物资删除 0 权限注解
 */
export function deleteGoodsbaseInfoApi(goodsId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/drp/goodsbase/deleteGoodsbaseInfo', { goodsId })
}

/**
 * 校正数据（重算余量）
 * 路径：GET /drp/goodsbase/correctionData
 * 对照旧 GoodsMaintain.vue:345 与 DefGoodsbaseInfoController.java:217-221
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 全局运维库存重算写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-566) 0 权限注解暴露全库库存批量改写运维接口
 * @security-debt(SEC-565) 任意登录用户可直接 GET 触发全库库存校正
 */
export function correctGoodsbaseDataApi(): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/drp/goodsbase/correctionData')
}

/**
 * 盘点更新（仅传 4 个字段）
 * 路径：POST /drp/goodsbase/update
 * 对照旧 GoodsMaintain.vue:283-288 与 DefGoodsbaseInfoController.java:61-79
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-566) 盘点局部更新复用全字段 update 端点且缺 entId 校验
 * @security-debt(SEC-565) 物资盘点更新 0 权限注解
 */
export function updateGoodsbaseCheckApi(payload: GoodsbaseUpdatePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/drp/goodsbase/update', payload)
}

/**
 * 物资总台账导出（LI-102③）
 * 路径：GET /drp/goodsbase/outOutputGoods，参数与旧 window.open 查询串逐字一致
 * 对照旧 GoodsMaintain.vue:329-337 与 DefGoodsbaseInfoController.java:187-213
 * @backend-debt(BD-043) 写出二进制流后仍返回 Result 对象
 * @backend-debt(BD-044) 依赖旧 ExcelExportHelper 双轨导出编码
 * @backend-debt(BD-567) 导出仅消费 goodsName/allowance/typeId，静默忽略其余筛选条件
 * @security-debt(SEC-565) 物资总台账导出 0 权限注解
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
 * @backend-debt(BD-568) 入库经办人列表 0 权限注解
 * @security-debt(SEC-565) 入库控制器全量端点缺失权限注解
 */
export function fetchInStoreOperatorApi(): Promise<GoodsOperatorItem[]> {
  return http.get<GoodsOperatorItem[]>('/drp/instore/getOperatorList')
}

/**
 * 物资入库保存（storeType 0 入库 / 1 入库退货）
 * 路径：POST /drp/instore/save
 * 对照旧 NewGoodsbaseAdd.vue:622 与 DefInStoreController.java:47-71
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-568) 缺失事务与并发库存锁，高并发入库存在余量竞态覆写
 * @security-debt(SEC-565) 物资入库保存 0 权限注解
 */
export function saveInStoreApi(payload: InStoreSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/drp/instore/save', payload)
}

/**
 * 入库记录分页查询
 * 路径：GET /drp/instore/info
 * 对照旧 StoreRecord.vue:710 与 DefInStoreController.java:78-111
 * @backend-debt(BD-001) 数值与日期字段可空时经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-005) Map 裸解析 pageNo/pageSize，且分页后内存 removeAll 退货行致页长坍缩
 * @backend-debt(BD-568) 允许入参 entId 覆盖租户且逐行 N+1 查退货明细
 * @security-debt(SEC-565) 入库记录分页 0 权限注解且存在 entId 覆盖面
 */
export function pageInStoreRecordApi(
  params: StoreRecordPageParams
): Promise<PageInfoResult<InStoreRecordItem>> {
  return http.get<PageInfoResult<InStoreRecordItem>>('/drp/instore/info', params)
}

/**
 * 删除入库记录
 * 路径：GET /drp/instore/deleteinstore
 * 对照旧 StoreRecord.vue:724 与 DefInStoreController.java:136-154
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 删除写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-014) DefInStoreController.java:139-141 inStoreId 判空 Result.error 漏写 return
 * @backend-debt(BD-568) 删除并回算库存无 @Transactional 且缺失 entId 校验
 * @security-debt(SEC-565) 删除入库记录 0 权限注解
 */
export function deleteInStoreApi(inStoreId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/drp/instore/deleteinstore', { inStoreId })
}

/**
 * 入库退货（生成负向退货记录）
 * 路径：POST /drp/instore/update
 * 对照旧 StoreRecord.vue:654 与 DefInStoreController.java:186-216
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-568) 直绑持久化实体 DefInStore 且对 originalOrder 无判空与 entId 校验即写入负向记录
 * @security-debt(SEC-565) 入库退货 0 权限注解且直绑数据库实体
 */
export function updateInStoreReturnApi(payload: InStoreReturnPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/drp/instore/update', payload)
}

/**
 * 删除入库退货操作
 * 路径：GET /drp/instore/deleteReturnOperation
 * 对照旧 StoreRecord.vue:756 与 DefInStoreController.java:219-233
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 删除退货写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-568) 无事务、无判空与无 entId 校验即反算余量
 * @security-debt(SEC-565) 删除入库退货 0 权限注解
 */
export function deleteInStoreReturnApi(inStoreId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/drp/instore/deleteReturnOperation', { inStoreId })
}

/**
 * 查询入库退货详情
 * 路径：POST /drp/instore/getReturnInfo，请求体为入库记录 id 数组
 * 对照旧 StoreRecord.vue:801 与 DefInStoreController.java:171-182
 * @backend-debt(BD-006) 纯只读退货明细查询误用 POST 裸数组
 * @backend-debt(BD-568) 循环逐条 N+1 查退货详情且缺 entId 校验
 * @security-debt(SEC-565) 入库退货详情查询 0 权限注解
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
 * @backend-debt(BD-043) 写出二进制流后仍返回 Result 对象
 * @backend-debt(BD-044) 依赖旧 ExcelExportHelper 双轨导出编码
 * @backend-debt(BD-568) 导出仅读取 goodsName，静默忽略时间段/入库人/类型筛选参数
 * @security-debt(SEC-565) 入库记录导出 0 权限注解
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
 * 对照旧 GoodsOutStore.vue:184-199 与 DefGoodsOutStoreController.java:84-113
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-569) DefGoodsOutStoreController.java:98,102 硬编码 setNote("/") 与 setReceiver("/") 静默丢弃前端领用人与备注，且无事务锁
 * @security-debt(SEC-565) 物资出库保存 0 权限注解
 */
export function saveOutStoreApi(payload: OutStoreSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/drp/outstore/save', payload)
}

/**
 * 出库记录分页查询
 * 路径：GET /drp/outstore/info
 * 对照旧 StoreRecord.vue:703 与 DefGoodsOutStoreController.java:43-82
 * @backend-debt(BD-001) 数值与日期字段可空时经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-005) Map 裸解析 pageNo/pageSize，且分页后内存 removeAll 退货行致页长坍缩
 * @backend-debt(BD-569) 允许入参 entId 覆盖租户且逐行 N+1 查退货明细
 * @security-debt(SEC-565) 出库记录分页 0 权限注解且存在 entId 覆盖面
 */
export function pageOutStoreRecordApi(
  params: StoreRecordPageParams
): Promise<PageInfoResult<OutStoreRecordItem>> {
  return http.get<PageInfoResult<OutStoreRecordItem>>('/drp/outstore/info', params)
}

/**
 * 删除出库记录
 * 路径：GET /drp/outstore/deleteoutstore
 * 对照旧 StoreRecord.vue:734 与 DefGoodsOutStoreController.java:120-138
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 删除写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-569) 删除并回算库存无 @Transactional 且缺失 entId 校验
 * @security-debt(SEC-565) 删除出库记录 0 权限注解
 */
export function deleteOutStoreApi(outStoreId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/drp/outstore/deleteoutstore', { outStoreId })
}

/**
 * 出库退货（生成负向退货记录）
 * 路径：POST /drp/outstore/update
 * 对照旧 StoreRecord.vue:635 与 DefGoodsOutStoreController.java:140-174
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-569) 直绑持久化实体 DefOutStore 且对 originalRecord 无判空与 entId 校验，还重复查询原单两次
 * @security-debt(SEC-565) 出库退货 0 权限注解且直绑数据库实体
 */
export function updateOutStoreReturnApi(payload: OutStoreReturnPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/drp/outstore/update', payload)
}

/**
 * 删除出库退货操作
 * 路径：GET /drp/outstore/deleteReturnOperation
 * 对照旧 StoreRecord.vue:750 与 DefGoodsOutStoreController.java:176-190
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 删除退货写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-569) 无事务、无判空与无 entId 校验即反算余量
 * @security-debt(SEC-565) 删除出库退货 0 权限注解
 */
export function deleteOutStoreReturnApi(outStoreId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/drp/outstore/deleteReturnOperation', { outStoreId })
}

/**
 * 查询出库退货详情
 * 路径：POST /drp/outstore/getReturnInfo，请求体为出库记录 id 数组
 * 对照旧 StoreRecord.vue:794 与 DefGoodsOutStoreController.java:248-259
 * @backend-debt(BD-006) 纯只读退货明细查询误用 POST 裸数组
 * @backend-debt(BD-569) 循环逐条 N+1 查退货详情且缺 entId 校验
 * @security-debt(SEC-565) 出库退货详情查询 0 权限注解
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
 * @backend-debt(BD-043) 写出二进制流后仍返回 Result 对象
 * @backend-debt(BD-044) 依赖旧 ExcelExportHelper 双轨导出编码
 * @backend-debt(BD-569) 导出静默忽略 userName/typeId/storeType 筛选条件
 * @security-debt(SEC-565) 出库记录导出 0 权限注解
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
 * @backend-debt(BD-044) EasyExcel 写出 .xlsx MIME 却在 Content-Disposition 拼接 .xls 后缀
 * @backend-debt(BD-569) 部门费用归属汇总导出缺失权限注解
 * @security-debt(SEC-565) 出库费用归属导出 0 权限注解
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
 * 对照旧 GoodsInfoGrid.vue:180 与 DefGoodsbaseInfoController.java:97-156
 * @backend-debt(BD-005) 复用 /drp/goodsbase/info，入参 Map 裸调 Integer.parseInt
 * @backend-debt(BD-567) 与台账主分页耦合同一端点且允许 entId 覆盖
 * @security-debt(SEC-565) 物资选择器分页 0 权限注解
 */
export function pageGoodsSelectorApi(
  params: GoodsbasePageParams
): Promise<PageInfoResult<GoodsbaseItem>> {
  return http.get<PageInfoResult<GoodsbaseItem>>('/drp/goodsbase/info', params)
}
