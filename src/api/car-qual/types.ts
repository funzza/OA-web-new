/**
 * 车辆管理与企业资质管理模块接口契约类型（任务卡 T-0025 / T-0066）
 * 线级契约类型统一定义于本文件，src/modules/car-qual/types.ts 仅做 re-export 与常量收敛
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/router/car/index.js（8 条路由）、src/router/qualInfo/index.js（2 条路由）
 * - src/views/car/use_condition/UseCondition.vue、carUseDetail.vue
 * - src/views/car/car_type/CarType.vue、basic_message/BasicMessage.vue
 * - src/views/car/message_maintenance/MsgMaintenance.vue
 * - src/views/car/fuelbills_bxdj/FuelbillsRegist.vue、fuelbills_bxcx/FuelbillsSearch.vue
 * - src/views/qualInfo/Index.vue、src/store/modules/qualInfo/index.js
 * - src/store/modules/flow/form/admin_office/index.js（用车申请保存/提交/详情/可用车列表）
 * 对照后端（字段与可空性逐条核对）：
 * - car/controller/CarManageController.java（/car/manage/*）
 * - car/controller/CarOilController.java（/car/oil/*，导出路径拼写为 expore，原样保留）
 * - car/controller/CarTypeController.java（/car/type/*）
 * - busi/controller/CarUseController.java 与 StmCarUseService（/busi/caruse/*）
 * - sys/controller/AptitudeInfoController.java（/sys/aptitude/*）
 * - car/dto/BaseCarMsg.java、car/dto/CarUseData.java、car/dto/CarMaintainDto.java、
 *   car/dto/CarOilExpense.java、car/domain/DefCarType.java、car/domain/StmCarMaintain.java、
 *   busi/dto/StmCarUseExtend.java、busi/domain/StmCarUse.java、wf/dto/WfBaseMsg.java、
 *   sys/domain/DefAptitudeInfo.java、sys/dto/DefAptitudeInfoDto.java
 * 注意：后端 Jackson2Object 全局把 JSON null 序列化为空字符串 ''，
 * 故数值/主键类字段统一标注 number | string，业务侧必须显式 `!== '' && != null` 判空。
 */

import type { DictValueItem } from '@/api/sys/dict'
import type { StaffItem } from '@/api/staff'

/* ------------------------------------------------------------------ */
/* 一、车辆使用情况汇总（/car/caruse）                                   */
/* ------------------------------------------------------------------ */

/** 车辆使用情况汇总行契约（GET /car/manage/page/carUse 的 data.list，后端 CarUseData） */
export interface CarUseListItem {
  /** 流程实例 ID（后端 Long instId） */
  instId?: number | string
  carNo?: string
  applyMan?: string
  applyTime?: string
  /** 用车类型（后端 Integer useType：1 正常使用 2 维修 3 保养 4 年检） */
  useType?: number | string
  useTypeName?: string
  useReason?: string
  beginTime?: string
  endTime?: string
  /** 用车公里数（后端 Double miles） */
  miles?: number | string
  /** 前端自增序号（旧 UseCondition.vue:229-231 对每行 index+1） */
  serialNum?: number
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

/**
 * 车辆基础信息实体字段（后端 BaseCarMsg，其 getter 全集即 JSON 响应字段）
 * 同时承载：分页/导出响应、info/input 与 info/update 请求体、可用车辆列表响应
 * 导出以便外部模块（src/modules/flow/admin-general）在推导类型时可命名
 */
export interface BaseCarMsgFields {
  carId?: number | string
  carNo?: string
  vin?: string
  engineNum?: string
  carTypeId?: number | string
  carTypeName?: string
  certNo?: string
  /** 年检时间（后端 Date，序列化为时间串或毫秒串；Jackson null -> ''） */
  annualTime?: string
  /** 维修保养时间 */
  maintenanceTime?: string
  /** 保险到期时间 */
  insuranceTime?: string
  /** 状态 1 启用 0 停用（后端 Integer state） */
  state?: number | string
}

/** 车辆基础信息行契约（GET /car/manage/carinfo/page 的 data.list，后端 BaseCarMsg） */
export interface CarInfoListItem extends BaseCarMsgFields {
  /** 前端自增序号（旧 BasicMessage.vue:264-266） */
  serialNum?: number
}

/**
 * 可用车辆下拉项（GET /busi/caruse/listCanUseCar 的 data，后端 List<BaseCarMsg>）
 * 仅重命名导出以保持对外兼容：src/api/flow/admin-general/car.ts 重导出本类型
 */
export type CanUseCarItem = BaseCarMsgFields

/**
 * 可用车辆查询参数（后端 listCanUseCar 无显式入参）
 * 旧 carUseDetail.vue:275 传 { deleteMark: 0 }、UseCarApply.vue:439 不传参，按契约零改动保留
 */
export interface CanUseCarQueryParams {
  deleteMark?: number | string
}

/* ------------------------------------------------------------------ */
/* 二、用车申请详情（/car/carusedetail，旧 ignoreAuthPage 白名单）        */
/* ------------------------------------------------------------------ */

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

/**
 * 用车申请详情数据（GET /busi/caruse/info 的 data：WfCarUse = wfBaseMsg + carUse）
 * wfBaseMsg 为后端 WfBaseMsg、carUse 为 StmCarUseExtend，两者键集均为 CarUseDetailForm 的子集
 */
export interface CarUseDetailData {
  wfBaseMsg?: Partial<CarUseDetailForm>
  carUse?: Partial<CarUseDetailForm>
}

/** 用车申请保存载荷 carUse 段（对齐旧 carUseDetail.vue:357-373 initformInfo 的 formInfo） */
export interface CarUseEntity {
  wfInstId?: string
  wfId?: string
  wfTitle?: string
  importance?: string
  carId?: string
  carNo?: string
  useType?: string
  useTypeName?: string
  destination?: string
  /** 毫秒时间戳或空串 ''（旧 util.formatTimeStamp 语义） */
  beginTime?: number | string
  expectBackTime?: number | string
  endTime?: number | string
  beginMiles?: string
  endMiles?: string
  miles?: string
  applyMan?: string
  useReason?: string
}

/** 用车申请保存/提交载荷（对齐旧 carUseDetail.vue:377-388 的 { carUse, wfBaseMsg }） */
export interface CarUseSavePayload {
  carUse: CarUseEntity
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

/**
 * 车辆类型实体字段（后端 DefCarType，PageInfo/List 响应直接序列化全部字段）
 * 含创建人/修改人/删除标志等审计字段（页面不展示，但响应中真实存在）
 * 导出以便外部模块在推导类型时可命名
 */
export interface DefCarTypeFields {
  carTypeId?: number | string
  entId?: number | string
  orgId?: number | string
  typeName?: string
  /** 名称首字母（后端 PinyinUtils.getFirstSpell 生成） */
  initial?: string
  /** 启用标志 1 启用 0 不启用 */
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/** 车辆类型行契约（GET /car/type/page/carType 的 data.list，后端 DefCarType） */
export interface CarTypeListItem extends DefCarTypeFields {
  /** 前端自增序号（旧 CarType.vue:141-143） */
  serialNum?: number
}

/** 车辆类型分页参数（旧 CarType.vue:135-138） */
export interface CarTypePageParams {
  pageNum: number
  pageSize: number
}

/** 车辆类型下拉项（GET /car/manage/list/cartype 的 data，后端 List<DefCarType>） */
export type CarTypeOption = DefCarTypeFields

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

/** 车辆基础信息分页参数（对齐旧 BasicMessage.vue:254-261，四筛选恒传空串） */
export interface CarInfoPageParams {
  carNo: string
  vin: string
  engineNum: string
  certNo: string
  pageNum: number
  pageSize: number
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

/**
 * 车辆维护记录行契约（POST /car/manage/pageCarMaintain 的 data.list）
 * 后端 CarMaintainDto = StmCarMaintain 全部字段 + carNo/vin（Mapper StmCarMaintainMapper.xml:23-36）
 */
export interface CarMaintainRecordItem {
  /** 主键 ID（后端 Long seqId） */
  seqId?: number | string
  carId?: number | string
  /** 维护类型 1 维修 2 保养 3 年检 */
  maintainType?: number | string
  maintainDate?: string
  /** 维护费用（后端 BigDecimal maintain_fee，Jackson null -> ''） */
  maintainFee?: number | string
  /** 金额大写（后端 String upper_fee） */
  upperFee?: string
  remark?: string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
  carNo?: string
  vin?: string
  /** 前端自增序号（旧 MsgMaintenance.vue:234-236） */
  serialNum?: number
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
  /** 唯一标识（后端 Long seqId） */
  seqId?: number | string
  carNo?: string
  regDate?: string
  /** 报销金额（后端 Double amount） */
  amount?: number | string
  /** 余额（后端 Double balance） */
  balance?: number | string
  staffId?: number | string
  staffName?: string
  /** 前端自增序号（旧 FuelbillsRegist.vue:225-227） */
  serialNum?: number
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

/** 资质信息行契约（/sys/aptitude/listByUp 与 tree 子节点，后端 DefAptitudeInfoDto） */
export interface QualInfoItem {
  aptitudeId?: number | string
  entId?: number | string
  aptitudeName?: string
  /** 资质类型 1 资质大类 2 专业类型 3 资质等级（后端 Long） */
  aptitudeType?: number | string
  /** 上级资质 ID，顶级为 0（后端 Long，Jackson null -> ''） */
  upAptitudeId?: number | string
  sort?: number | string
  deleteMark?: number | string
  /** 子级资质（树接口递归子节点，后端 DefAptitudeInfoDto.subAptitudes） */
  subAptitudes?: QualInfoItem[]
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

/** 资质树根数据（GET /sys/aptitude/tree 的 data，后端虚拟根 DefAptitudeInfoDto） */
export interface QualTreeData {
  aptitudeId: number | string
  aptitudeName: string
  subAptitudes: QualInfoItem[]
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

/* ------------------------------------------------------------------ */
/* 七、导出参数（Blob 鉴权下载，参数名与旧 window.open URL 逐字一致）       */
/* ------------------------------------------------------------------ */

/** 车辆使用情况汇总导出参数（旧 UseCondition.vue:214 URL 参数名与顺序） */
export interface CarUseExportParams {
  applyName?: string
  useType?: number | string
  carNo?: string
  begin?: string
  end?: string
}

/** 车辆基础信息导出参数（旧 MsgMaintenance.vue:251 URL 参数名） */
export interface CarInfoExportParams {
  carNo?: string
  vin?: string
  engineNum?: string
  certNo?: string
}

/** 油费报销导出参数（旧 FuelbillsSearch.vue:187 URL 参数名；后端路径 expore 拼写原样保留） */
export interface OilExpenseExportParams {
  carNo?: string
  staffName?: string
  beginTime?: string
  endTime?: string
}

/** 报销人下拉复用员工分页契约（GET /staff/base/page，旧 FuelbillsRegist.vue:248） */
export type { DictValueItem, StaffItem }
