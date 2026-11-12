/**
 * 统计报表与绩效入口模块接口统一导出（任务卡 T-0036）
 * 依据 D18 机器门禁：业务页面仅允许从 src/api/ 引入接口函数与 TS 类型。
 *
 * 按域拆分（契约对照 docs/checklists/stat.md 第六节 64 条）：
 * - seal-licence.ts：印章证照域（#1-#11）
 * - attendance.ts：考勤外出域（#12-#28）
 * - bid-finance.ts：投标资金域（#29-#50）
 * - process-cost.ts：流程费用域（#51-#61）
 *
 * 公共契约复用既有实现、不重复定义（62-#64 及跨域公共项）：
 * - 系统字典 getSmDictValByKeyCodeApi（/sm/dict/getDictValByKeyCode，#62）
 * - 用户字典 getCustomDictValByKeyCodeApi（/custom/dict/getDictValByKeyCode，#63）
 * - 省市两级 listProvinceApi / listSubAreaApi（/sys/area/*，#42-#43）
 * - 证照类别树 getLicenceCateTreeApi（/licence/cate/cateTree，#64）
 * - 流程分类/流程名称 listFlowCateApi / listFlowInfoApi（/wf/cate/list、/wf/list，#53-#54）
 * - 投标明细分页 pageBidApi（POST /busi/bid/page，#29）
 * - 关联流程 listBidProcApi（GET /busi/bid/listBidProc，#44）
 */

export * from './types'
export * from './seal-licence'
export * from './attendance'
export * from './bid-finance'
export * from './process-cost'

// ---- 以下为跨模块复用转发（同一契约单一实现，避免两处定义） ----
export {
  /** #62：时间段 dateMod 等系统字典（15 个报表页共用） */
  getSmDictValByKeyCodeApi,
  /** #63：sealDesc/projectCate/tenderMethod 用户字典 */
  getCustomDictValByKeyCodeApi,
  /** 系统字典值项类型（keyValue/valueName） */
  type DictValueItem
} from '@/api/sys/dict'
export {
  /** #42：省级下拉（/stat/bid 页） */
  listProvinceApi,
  /** #43：市级下拉（/stat/bid 页，query upAreaId） */
  listSubAreaApi,
  /** 地域行契约（areaId/areaName） */
  type AreaItem
} from '@/api/system/entConfig'
export {
  /** #64：证照类别树（/stat/licenceback 页，取根 subCates 递归转换） */
  getLicenceCateTreeApi,
  /** 证照类别树/节点类型 */
  type LicenceCateTree,
  type LicenceCateNode
} from '@/api/licence'
export {
  /** #53：流程分类下拉（/stat/rollback、/stat/timeout 页） */
  listFlowCateApi,
  /** #54：流程名称下拉（query {state:1,deleteMark:0,wfCateId} 联动） */
  listFlowInfoApi,
  /** 流程分类项类型（wfCateId/cateName） */
  type FlowCateItem,
  /** 流程信息项类型（wfId/wfName） */
  type FlowInfoItem
} from '@/api/flow/fmConfig'
export {
  /** #29：投标项目明细分页（/stat/bid 页明细走 bid 业务端点，非 /rpt） */
  pageBidApi,
  /** 投标分页行类型（BidPageItem，/stat/bid 明细表） */
  type BidPageItem
} from '@/api/bid-detection'
export {
  /** #44：关联流程弹窗（RelaProcDialog 数据源，bidId>0 才发起） */
  listBidProcApi,
  /** 关联流程行类型（RelaProcDialog 契约） */
  type RelaProcItem
} from '@/api/flow/inst'
