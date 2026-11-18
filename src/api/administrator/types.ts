/**
 * 行政后勤与快递收发管理模块接口契约类型（任务卡 T-0065 拆自分 index.ts）
 * 全部 interface 按后端真实 Domain/DTO 字段与可空性定义，严禁宽松索引签名与假类型
 * 对照后端（只读核对，接口契约零改动）：
 * - domain/AdminVegetables.java:9-35（admin_vegetables 表）
 * - dto/ParcelReceiveVo.java:12-28 / dto/ParcelExpressVo.java:14-27（列表行 VO）
 * - dto/DefParcelInfoDto.java:15-31（录入/寄件请求体，@NotNull 四约束）
 * - domain/DefParcelInfo.java:8-79（def_parcel_info 表，payer/payType/remark）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/adminitstrator/{vegetableEdit,MyParcel,Receive,Express,MyReceive,MyExpress}.vue
 *
 * 空串陷阱（铁律④）：后端 Jackson2Object 全局把 JSON null 序列化为 ''，
 * 故所有可空字段一律显式 `val !== '' && val != null` 非空守卫，严禁裸写 Number(val)。
 */

import type { PageResult } from '@/types/api'

/* ------------------------------------------------------------------ */
/* 一、食堂菜系管理（/administrator/vegetables）                        */
/* ------------------------------------------------------------------ */

/**
 * 菜系行契约（POST /administrator/vegetables/info 的 pageInfo.list）
 * 字段对照后端 domain/AdminVegetables.java:9-35；
 * vegetablesDate 后端为 DATE 列，经 WebMvcConfigurer.java:102 序列化为 'yyyy-MM-dd HH:mm:ss' 字符串
 */
export interface AdminVegetablesItem {
  vegetablesId?: number | string
  entId?: number | string
  vegetablesName1?: string
  vegetablesName2?: string
  vegetablesName3?: string
  vegetablesDate?: string | number
  remark?: string
  deleteMark?: number | string
  createTime?: string
}

/**
 * 菜系分页查询参数（对齐旧 vegetableEdit.vue:96-102 的 paramData）
 * 注意：
 * - vageTableName 为旧前端原始拼写，按「接口契约零改动」原样保留；
 * - vegetablesName 为后端 AdminVegetablesController.java:58 实际读取的键名，
 *   LI-105 要求二者同时传递（旧前端仅传 vageTableName 致筛选不生效）；
 * - AdminVegetablesMapper.xml:24-26 的名称条件被注释，属已登记后端缺陷，前端双传兜底
 */
export interface AdminVegetablesPageParams {
  pageNo?: number
  pageSize?: number
  vageTableName?: string
  vegetablesName?: string
  startTime?: string
  endTime?: string
}

/** 菜系新增/修改请求体（对齐旧 vegetableEdit.vue:261-284 展平后的 dataInfo） */
export interface AdminVegetablesPayload {
  vegetablesId?: number | string | null
  vegetablesName1: string
  vegetablesName2: string
  vegetablesName3: string
  /** 旧版经 util.formatTimeStamp 转为毫秒时间戳，空值为 '' */
  vegetablesDate: number | string
  remark: string
}

/** 菜系分页响应结构（后端 AdminVegetablesServiceImpl.java:36-38 的 Result.data） */
export interface VegetablesPageResult {
  pageInfo: PageResult<AdminVegetablesItem>
}

/* ------------------------------------------------------------------ */
/* 二、快递收发通用契约                                                 */
/* ------------------------------------------------------------------ */

/**
 * 收件行契约（ParcelReceiveVo.java:14-28）
 * department/owner/outMan 为后端关联查询出的名称字符串（DefReceiveDeliveryMapper.xml:21-28）
 */
export interface ParcelReceiveItem {
  parcelId?: number | string
  entId?: number | string
  department?: string
  owner?: string
  expressNumber?: string
  /** 0 文件 / 1 物品 */
  type?: number | string
  inMan?: string
  inDate?: string
  /** 0 未取件 / 1 已取件 */
  state?: number | string
  outMan?: string
  outDate?: string
  userId?: number | string
  payer?: string
  /** 0 寄付 / 1 到付 */
  payType?: number | string
  remark?: string
}

/**
 * 寄件行契约（ParcelExpressVo.java:14-27）
 * department/sender/verifyMan 为后端关联查询出的名称字符串（DefExpressDeliveryMapper.xml:18-24）
 */
export interface ParcelExpressItem {
  parcelId?: number | string
  department?: string
  sender?: string
  expressNumber?: string
  /** 0 文件 / 1 物品 */
  type?: number | string
  sendTime?: string
  /** 0 未确认 / 1 已确认 */
  state?: number | string
  verifyMan?: string
  verifyDate?: string
  payer?: string
  /** 0 寄付 / 1 到付 */
  payType?: number | string
  remark?: string
}

/**
 * 我的快递行契约（LI-105 新旧双字段兼容兜底）
 * 页面真实渲染字段继承自 ParcelReceiveItem，已按后端
 * administrative/dto/ParcelReceiveVo.java:12-29 逐字段核实（expressNumber / inDate 等）。
 * 以下 6 个可选别名字段的唯一出处是 LI-105 台账条目（docs/legacy-issues.md:145）登记的
 * 「新旧双字段兼容」目标字段名：trackNumber / courierCompany / arrivalTime（台账称后端
 * ExpressTransceiverVo 返回）与 deliveryNo / expressSimpleName / receiveDate（台账称旧前端读取）。
 * 已实测当前后端快照（Java + resources 全量 grep）与旧前端 src/ 对这 6 个字段均零命中，
 * 台账所引 modules/express/entity/ExpressTransceiverVo.java 在该快照中亦不存在，
 * 故它们仅作防御性别名回退，并非任何真实接口的返回字段；
 * 渲染取值链见 administratorPure 的 pickMyParcel* 系列（第三级回退不改变已核实的展示口径）。
 */
export interface MyParcelItem extends ParcelReceiveItem {
  /** 防御性别名回退（LI-105 台账字段名）：快递单号 */
  trackNumber?: string
  /** 防御性别名回退（LI-105 台账字段名）：快递公司 */
  courierCompany?: string
  /** 防御性别名回退（LI-105 台账字段名）：到达时间 */
  arrivalTime?: string
  /** 防御性别名回退（LI-105 台账字段名）：快递单号 */
  deliveryNo?: string
  /** 防御性别名回退（LI-105 台账字段名）：快递公司简称 */
  expressSimpleName?: string
  /** 防御性别名回退（LI-105 台账字段名）：收件日期 */
  receiveDate?: string
}

/**
 * 可分页行契约（序号列赋值函数 assignSerialNumbers 的泛型约束）
 * 快递收发各行带 parcelId（DefParcelInfo.seqId）、菜系行带 vegetablesId（AdminVegetables.vegetablesId），
 * 二者均为可选以兼容各 VO 的可空性
 */
export interface PaginatedRow {
  parcelId?: number | string
  vegetablesId?: number | string
}

/**
 * 快递分页查询参数（对齐旧 Receive.vue:254-266 / Express.vue:227-239 / MyReceive.vue:176-187 /
 * MyExpress.vue:154-167 / MyParcel.vue:126-137 的 paramData）
 * ownerName / departmentName 为旧 paramData 中未被模板绑定的冗余键，按「接口契约零改动」原样保留
 */
export interface ParcelPageParams {
  pageNo?: number
  pageSize?: number
  expressNumber?: string
  /** 姓名/寄件人筛选（后端 owner） */
  owner?: string
  ownerName?: string
  /** 部门筛选（后端 department） */
  department?: string
  departmentName?: string
  /** 0 文件 / 1 物品 */
  type?: string | number
  /** 收件 0 未取件/1 已取件；寄件 0 未确认/1 已确认 */
  state?: string | number
  /** 备注关键词（仅个人寄件页使用） */
  remark?: string
  /** 我的快递页签标记：0 待收包裹 / 1 历史记录 */
  flag?: string | number
  /** 包裹关系：0 我的包裹 / 1 我代签收的 */
  inOrOut?: string | number
  inDateStart?: string
  inDateEnd?: string
  outDateStart?: string
  outDateEnd?: string
}

/**
 * 行政收件录入 / 行政寄件录入请求体
 * 对照旧 Receive.vue:268-309 与 Express.vue:241-282 的 parcelDate；
 * owner/department 传选人弹窗返回的 userId/orgId（后端 DefParcelInfoDto.java:19-22 为 Long）；
 * ownerName/departmentName 为旧前端随行传递的展示名字段（DTO 无此属性，Jackson 忽略），原样保留
 */
export interface ParcelEnteringPayload {
  seqId?: number | string
  expressNumber: string
  owner: number | string
  ownerName?: string
  department: number | string
  departmentName?: string
  type: number | string
  payer?: string
  payType?: number | string
  remark?: string
}

/** 行政代签收请求体（对齐旧 Receive.vue:641-646，后端 admin/sign 读 Map<String,String>） */
export interface ParcelAdminSignPayload {
  seqId: number | string
  userId: number | string
  payer?: string
  payType?: number | string
  remark?: string
}

/** 行政寄件核实请求体（对齐旧 Express.vue:600-604，后端 admin/verify 读 DefParcelInfoDto） */
export interface ParcelVerifyPayload {
  seqId: number | string
  payer?: string
}

/** 个人签收请求体（对齐旧 MyReceive.vue:366-371，后端 client/sign 读 DefParcelInfoDto） */
export interface ParcelClientSignPayload {
  seqId: number | string
  payer?: string
  payType?: number | string
  remark?: string
}

/** 个人寄件发起请求体（对齐旧 MyExpress.vue:169-198 的 parcelDate，后端 client/post 读 DefParcelInfoDto） */
export interface ParcelClientPostPayload {
  seqId?: number | string
  expressNumber: string
  owner: number | string
  ownerName?: string
  department: number | string
  departmentName?: string
  type: number | string
}
