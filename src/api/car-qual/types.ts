/**
 * 车辆管理与企业资质管理模块接口契约类型（任务卡 T-0025）
 * 线级契约类型统一定义于本文件，src/modules/car-qual/types.ts 仅做 re-export 与常量收敛
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/router/car/index.js（8 条路由）、src/router/qualInfo/index.js（2 条路由）
 * - src/views/car/use_condition/UseCondition.vue、carUseDetail.vue
 * - src/views/car/car_type/CarType.vue、basic_message/BasicMessage.vue
 * - src/views/car/message_maintenance/MsgMaintenance.vue
 * - src/views/car/fuelbills_bxdj/FuelbillsRegist.vue、fuelbills_bxcx/FuelbillsSearch.vue
 * - src/views/qualInfo/Index.vue、src/store/modules/qualInfo/index.js
 * - src/store/modules/flow/form/admin_office/index.js（用车申请保存/提交/详情/可用车列表）
 * 对照后端：CarManageController.java、CarTypeController.java、CarOilController.java、
 * CarUseController 与 StmCarUseService（/busi/caruse/*）、AptitudeInfoController.java
 */

import type { DictValueItem } from '@/api/sys/dict'
import type { StaffItem } from '@/api/staff'

/* ------------------------------------------------------------------ */
/* 一、车辆使用情况汇总（/car/caruse）                                   */
/* ------------------------------------------------------------------ */

/** 车辆使用情况汇总行契约（GET /car/manage/page/carUse 的 data.list） */
export interface CarUseListItem {
  instId?: number | string
  carNo?: string
  applyMan?: string
  applyTime?: string
  useTypeName?: string
  useReason?: string
  beginTime?: string
  endTime?: string
  miles?: number | string
  /** 前端自增序号（旧 UseCondition.vue:229-231 对每行 index+1） */
  serialNum?: number
  [key: string]: unknown
}

/** 车辆使用情况汇总查询参数（对齐旧 UseCondition.vue:222-226 的 params） */
export interface CarUsePageParams {
  applyName?: string
  useType?: number | string
  carNo?: string
  /** 用车申请开始时间，格式 yyyy-MM-dd（旧经 util.formatTime 归一） */
  begin?: string
  /** 用车申请结束时间，格式 yyyy-MM-dd */
  end?: string
  pageNum: number
  pageSize: number
}

/** 车牌号下拉项（GET /car/manage/list/carNo 的 data 为字符串数组，后端 List<String>） */
export type CarNoOption = string

/** 可用车辆下拉项（GET /busi/caruse/listCanUseCar 的 data，后端 List<BaseCarMsg>） */
export interface CanUseCarItem {
  carId?: number | string
  carNo?: string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 二、用车申请详情（/car/carusedetail，旧 ignoreAuthPage 白名单）        */
/* ------------------------------------------------------------------ */

/** 用车申请详情数据（GET /busi/caruse/info 的 data：wfBaseMsg + carUse） */
export interface CarUseDetailData {
  wfBaseMsg?: Record<string, unknown>
  carUse?: Record<string, unknown>
  [key: string]: unknown
}

/** 用车申请详情表单模型（对齐旧 carUseDetail.vue:123-225 的 form 键集） */
export interface CarUseDetailForm {
  wfInstId?: string
  wfId?: string
  wfTitle?: string
  importance?: string
  applyMan?: string
  applyManName?: string
  applyDate?: string
  useType?: string
  useTypeName?: string
  carId?: string
  carNo?: string
  destination?: string
  beginTime?: string
  expectBackTime?: string
  endTime?: string
  beginMiles?: string
  endMiles?: string
  miles?: string
  useReason?: string
}

/** 用车申请保存/提交载荷（对齐旧 carUseDetail.vue:377-388 的 { carUse, wfBaseMsg }） */
export interface CarUseSavePayload {
  carUse: Record<string, unknown>
  wfBaseMsg: {
    wfInstId?: string
    wfId?: string
    wfTitle?: string
    importance?: string
  }
}

/* ------------------------------------------------------------------ */
/* 三、车辆类型配置（/car/cartype）                                      */
/* ------------------------------------------------------------------ */

/** 车辆类型行契约（GET /car/type/page/carType 的 data.list，后端 DefCarType） */
export interface CarTypeListItem {
  carTypeId?: number | string
  typeName?: string
  createTime?: string
  /** 前端自增序号（旧 CarType.vue:141-143） */
  serialNum?: number
  [key: string]: unknown
}

/** 车辆类型分页参数（旧 CarType.vue:135-138） */
export interface CarTypePageParams {
  pageNum: number
  pageSize: number
}

/**
 * 车辆类型保存参数（GET /car/type/save/carType）
 * 注意：旧 CarType.vue:195 传参名为复数 carTypeNames（后端 CarTypeController.java:47
 * 为 @RequestParam List<String> carTypeName），按接口契约零改动原样保留
 */
export interface CarTypeSaveParams {
  carTypeNames: string
}

/** 车辆类型批量删除参数（旧 CarType.vue:180-182，后端 List<Long> carTypeIds） */
export interface CarTypeRemoveParams {
  carTypeIds: number | string
}

/* ------------------------------------------------------------------ */
/* 四、车辆基础信息录入与维护（/car/bmenter、/car/bmdefend）              */
/* ------------------------------------------------------------------ */

/** 车辆基础信息行契约（GET /car/manage/carinfo/page 的 data.list，后端 BaseCarMsg） */
export interface CarInfoListItem {
  carId?: number | string
  carNo?: string
  vin?: string
  engineNum?: string
  carTypeId?: number | string
  carTypeName?: string
  certNo?: string
  /** 年检时间（后端 Date，JSON 为时间串或毫秒串） */
  annualTime?: string
  /** 维修保养时间 */
  maintenanceTime?: string
  /** 保险到期时间 */
  insuranceTime?: string
  state?: number | string
  /** 前端自增序号（旧 BasicMessage.vue:264-266） */
  serialNum?: number
  [key: string]: unknown
}

/** 车辆基础信息分页参数（对齐旧 BasicMessage.vue:254-261，四筛选恒传空串） */
export interface CarInfoPageParams {
  carNo: string
  vin: string
  engineNum: string
  certNo: string
  pageNum: number
  pageSize: number
}

/** 车辆类型下拉项（GET /car/manage/list/cartype 的 data） */
export interface CarTypeOption {
  carTypeId?: number | string
  typeName?: string
  [key: string]: unknown
}

/**
 * 车辆基础信息提交项（POST /car/manage/info/input 请求体数组元素 / info/update 请求体）
 * 三个日期字段旧版经 util.formatTimeStamp 转毫秒时间戳（BasicMessage.vue:371-373），
 * 空值对应空串（旧 formatTimeStamp('') 返回 ''）
 */
export interface CarInfoSubmitItem {
  carId?: number | string
  carNo: string
  vin: string
  engineNum?: string
  certNo?: string
  carTypeId: number | string
  annualTime: number | string
  maintenanceTime: number | string
  insuranceTime: number | string
}

/** 车辆批量删除参数（旧 BasicMessage.vue:347，后端 List<Long> carIds） */
export interface CarRemoveParams {
  carIds: number | string
}

/** 车辆启停参数（旧 BasicMessage.vue:398,410，后端 @RequestParam Long carId） */
export interface CarStateParams {
  carId: number | string
}

/** 车辆维护记录行契约（POST /car/manage/pageCarMaintain 的 data.list） */
export interface CarMaintainRecordItem {
  carId?: number | string
  /** 维护类型 1 维修 2 保养 3 年检 */
  maintainType?: number | string
  maintainDate?: string
  maintainFee?: number | string
  /** 前端自增序号（旧 MsgMaintenance.vue:234-236） */
  serialNum?: number
  [key: string]: unknown
}

/** 车辆维护记录分页参数（旧 MsgMaintenance.vue:228-231，注意为 pageNo 而非 pageNum） */
export interface CarMaintainPageParams {
  carId: number | string
  pageSize: number
  pageNo: number
}

/** 车辆维护提交参数（GET /car/manage/car/maintain，旧 MsgMaintenance.vue:284-287） */
export interface CarMaintainSubmitParams {
  carId: number | string
  maintainType: number
  maintainFee: number
}

/* ------------------------------------------------------------------ */
/* 五、车辆油费报销登记与查询（/car/fbregist、/car/fbsearch）             */
/* ------------------------------------------------------------------ */

/** 油费报销行契约（GET /car/oil/page/expense 的 data.list，后端 CarOilExpense） */
export interface OilExpenseListItem {
  carNo?: string
  regDate?: string
  amount?: number | string
  balance?: number | string
  staffName?: string
  /** 前端自增序号（旧 FuelbillsRegist.vue:225-227） */
  serialNum?: number
  [key: string]: unknown
}

/** 油费报销分页参数（登记页旧 FuelbillsRegist.vue:215-222 恒传空串筛选） */
export interface OilExpensePageParams {
  carNo: string
  staffName: string
  beginTime: string
  endTime: string
  pageNum: number
  pageSize: number
}

/**
 * 油费报销登记提交项（POST /car/oil/expense/reg 请求体数组元素）
 * 旧 FuelbillsRegist.vue:272 将 regDate 经 util.formatTime 归一为 yyyy-MM-dd 字符串
 */
export interface OilExpenseSubmitItem {
  carNo: string
  staffId: number | string
  balance: number | string
  amount: number | string
  regDate: string
}

/* ------------------------------------------------------------------ */
/* 六、企业资质信息管理（/qualInfo/index，旧 ignoreAuthPage 白名单）       */
/* ------------------------------------------------------------------ */

/** 资质信息行契约（/sys/aptitude/listByUp 与 tree 子节点，后端 DefAptitudeInfo） */
export interface QualInfoItem {
  aptitudeId?: number | string
  aptitudeName?: string
  /** 资质类型 1 资质大类 2 专业类型 3 资质等级 */
  aptitudeType?: number | string
  upAptitudeId?: number | string
  sort?: number | string
  entId?: number | string
  deleteMark?: number | string
  [key: string]: unknown
}

/** 资质树节点（el-tree 展示模型：title/children/expanded 由前端归一） */
export interface QualTreeNode extends QualInfoItem {
  title: string
  children: QualTreeNode[]
  expanded: boolean
}

/** 资质树查询参数（旧 qualInfo/Index.vue:180 getInfoList） */
export interface QualTreeParams {
  upAptitudeId: number | string
}

/** 资质按上级查询参数（旧 qualInfo/Index.vue:323 treeSel） */
export interface QualListByUpParams {
  upAptitudeId: number | string
}

/** 资质删除参数（旧 qualInfo/Index.vue:236-238） */
export interface QualRemoveParams {
  aptitudeId: number | string
}

/**
 * 资质保存/修改载荷（POST /sys/aptitude/save|update，旧 qualInfo/Index.vue:266-282）
 * 新增时按添加方式补 upAptitudeId（顶级 0 / 子级取选中节点 aptitudeId）
 */
export interface QualSavePayload {
  aptitudeId?: number | string
  aptitudeName: string
  aptitudeType: number | string
  sort: number | string
  upAptitudeId?: number | string
}

/** 报销人下拉复用员工分页契约（GET /staff/base/page，旧 FuelbillsRegist.vue:248） */
export type { DictValueItem, StaffItem }
