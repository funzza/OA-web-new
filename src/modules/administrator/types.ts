/**
 * 行政后勤与快递收发管理模块类型与常量（任务卡 T-0026，T-0065 加固）
 * 线级契约类型统一定义于 src/api/administrator/types.ts，此处仅做 re-export 与
 * 查询参数/选项/表单默认值常量收敛（与 src/modules/financial/types.ts 同构）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

export type {
  AdminVegetablesItem,
  AdminVegetablesPageParams,
  AdminVegetablesPayload,
  MyParcelItem,
  PaginatedRow,
  ParcelReceiveItem,
  ParcelExpressItem,
  ParcelPageParams,
  ParcelEnteringPayload,
  ParcelAdminSignPayload,
  ParcelVerifyPayload,
  ParcelClientSignPayload,
  ParcelClientPostPayload
} from '@/api/administrator'

/* ------------------------------------------------------------------ */
/* 一、食堂菜系（/administrator/vegeTables）                            */
/* ------------------------------------------------------------------ */

/**
 * 菜系查询初始参数（对齐旧 vegetableEdit.vue:96-102 的 paramData，pageSize 固定 10）
 * LI-105：vageTableName 为旧前端原始拼写（契约零改动保留），vegetablesName 为后端
 * AdminVegetablesController.java:58 实际读取键名，二者同时传递兜底菜名筛选
 */
export const DEFAULT_VEGETABLES_QUERY = {
  pageNo: 1,
  pageSize: 10,
  vageTableName: '',
  vegetablesName: '',
  startTime: '',
  endTime: ''
}

/** 菜系弹窗表单初始模型（对齐旧 vegetableEdit.vue:104-129 的 formData） */
export const VEGETABLE_FORM_DEFAULTS = {
  vegetablesId: null as number | string | null,
  vegetablesName1: '',
  vegetablesName2: '',
  vegetablesName3: '',
  vegetablesDate: '',
  remark: ''
}

/** 菜系弹窗表单模型 */
export interface VegetableFormModel {
  vegetablesId: number | string | null
  vegetablesName1: string
  vegetablesName2: string
  vegetablesName3: string
  /** el-date-picker value-format="YYYY-MM-DD" 的字符串值 */
  vegetablesDate: string
  remark: string
}

/* ------------------------------------------------------------------ */
/* 二、我的快递（/administrator/myParcel）                              */
/* ------------------------------------------------------------------ */

/** 我的快递查询初始参数（对齐旧 MyParcel.vue:126-137 的 paramData） */
export const DEFAULT_MY_PARCEL_QUERY: MyParcelQueryState = {
  pageNo: 1,
  pageSize: 10,
  expressNumber: '',
  type: '',
  inOrOut: '',
  inDateStart: '',
  inDateEnd: '',
  outDateStart: '',
  outDateEnd: ''
}

/**
 * 我的快递查询状态
 * type / inOrOut 选项值为数字（旧 :196-205 的 {text, value} 中 value 为 0/1），
 * 故类型取 string | number 以承接 el-select 回填
 */
export interface MyParcelQueryState {
  pageNo: number
  pageSize: number
  expressNumber: string
  type: string | number
  inOrOut: string | number
  inDateStart: string
  inDateEnd: string
  outDateStart: string
  outDateEnd: string
}

/** 我的快递页签（对齐旧 MyParcel.vue:72-73 按钮组；flag 值同步旧 :244-251） */
export const MY_PARCEL_TABS = [
  { key: 0, label: '待收包裹' },
  { key: 1, label: '历史记录' }
]

/** 包裹类型筛选项（对齐旧 MyParcel.vue:196-200 / Receive.vue:412-416 / Express.vue:372-376） */
export const PARCEL_TYPE_OPTIONS = [
  { value: '', label: '请选择包裹类型' },
  { value: 0, label: '文件' },
  { value: 1, label: '物品' }
]

/** 包裹与您的关系筛选项（对齐旧 MyParcel.vue:201-205） */
export const MY_PARCEL_IN_OR_OUT_OPTIONS = [
  { value: '', label: '请选择包裹与您的关系' },
  { value: 0, label: '我的包裹' },
  { value: 1, label: '我代签收的' }
]

/* ------------------------------------------------------------------ */
/* 三、行政收件 / 行政寄件查询（/administrator/Receive、/administrator/Express） */
/* ------------------------------------------------------------------ */

/**
 * 收件/寄件分页查询初始参数（对齐旧 Receive.vue:254-266 与 Express.vue:227-239 的 paramData）
 * ownerName / departmentName 为旧 paramData 中模板未绑定的冗余键，按接口契约零改动原样保留；
 * owner / department 为模板实际绑定键（后端 Mapper 读取二者），一并纳入以便重置
 */
export const DEFAULT_PARCEL_PAGE_QUERY: ParcelPageQueryState = {
  pageNo: 1,
  pageSize: 10,
  expressNumber: '',
  ownerName: '',
  departmentName: '',
  owner: '',
  department: '',
  type: '',
  state: '',
  inDateStart: '',
  inDateEnd: '',
  outDateStart: '',
  outDateEnd: ''
}

/** 行政收件 / 行政寄件查询状态（type / state 选项值为数字，类型取 string | number） */
export interface ParcelPageQueryState {
  pageNo: number
  pageSize: number
  expressNumber: string
  ownerName: string
  departmentName: string
  owner: string
  department: string
  type: string | number
  state: string | number
  inDateStart: string
  inDateEnd: string
  outDateStart: string
  outDateEnd: string
}

/** 付费模式选项（对齐旧 Receive.vue:417-421 / Express.vue:377-381 / MyReceive.vue:260-264） */
export const PAY_TYPE_OPTIONS = [
  { value: '', label: '寄付/到付' },
  { value: 0, label: '寄付' },
  { value: 1, label: '到付' }
]

/** 收件包裹状态筛选项（对齐旧 Receive.vue:422-426） */
export const RECEIVE_STATE_OPTIONS = [
  { value: '', label: '请选择包裹状态' },
  { value: 0, label: '未取件' },
  { value: 1, label: '已取件' }
]

/** 寄件包裹状态筛选项（对齐旧 Express.vue:382-386） */
export const EXPRESS_STATE_OPTIONS = [
  { value: '', label: '请选择包裹状态' },
  { value: 0, label: '未确认' },
  { value: 1, label: '已确认' }
]

/**
 * 行政收件录入 / 行政寄件录入表单初始模型
 * 对齐旧 Receive.vue:268-309 与 Express.vue:241-282 的 parcelDate
 */
export const PARCEL_ENTRY_FORM_DEFAULTS = {
  seqId: null as number | string | null,
  expressNumber: '',
  owner: '' as number | string,
  ownerName: '',
  department: '' as number | string,
  departmentName: '',
  type: '' as number | string,
  payer: '',
  payType: '' as number | string,
  remark: ''
}

/** 行政收件录入 / 行政寄件录入表单模型 */
export interface ParcelEntryFormModel {
  seqId: number | string | null
  expressNumber: string
  owner: number | string
  ownerName: string
  department: number | string
  departmentName: string
  type: number | string
  payer: string
  payType: number | string
  remark: string
}

/** 行政代取件表单初始模型（对齐旧 Receive.vue:311-344 的 takeOutData） */
export const PARCEL_TAKE_OUT_FORM_DEFAULTS = {
  seqId: null as number | string | null,
  expressNumber: '',
  owner: '',
  outMan: '' as number | string,
  outManName: '',
  payer: '',
  payType: '' as number | string,
  remark: ''
}

/** 行政代取件表单模型 */
export interface ParcelTakeOutFormModel {
  seqId: number | string | null
  expressNumber: string
  owner: string
  outMan: number | string
  outManName: string
  payer: string
  payType: number | string
  remark: string
}

/**
 * 行政寄件核实弹窗状态模型（对齐旧 Express.vue:577-604：parcelId 与 payer 两个 ref）
 * 打开时按行回填，关闭/重开时经 createParcelVerifyState() 全量重置
 */
export interface ParcelVerifyStateModel {
  /** 待核实的快递主键（行 parcelId） */
  parcelId: number | string
  /** 费用归属（打开时回填行原值） */
  payer: string
}

/** 行政寄件核实弹窗状态初始值 */
export const PARCEL_VERIFY_STATE_DEFAULTS: ParcelVerifyStateModel = {
  parcelId: '',
  payer: ''
}

/* ------------------------------------------------------------------ */
/* 四、个人收件（/administrator/MyReceive）                             */
/* ------------------------------------------------------------------ */

/** 个人收件查询初始参数（对齐旧 MyReceive.vue:176-187 的 paramData） */
export const DEFAULT_MY_RECEIVE_QUERY: MyReceiveQueryState = {
  pageNo: 1,
  pageSize: 10,
  expressNumber: '',
  type: '',
  inDateStart: '',
  inDateEnd: '',
  outDateStart: '',
  outDateEnd: ''
}

/** 个人收件查询状态（type 选项值为数字，类型取 string | number） */
export interface MyReceiveQueryState {
  pageNo: number
  pageSize: number
  expressNumber: string
  type: string | number
  inDateStart: string
  inDateEnd: string
  outDateStart: string
  outDateEnd: string
}

/** 个人收件页签（对齐旧 MyReceive.vue:66-67 按钮组；flag 值同步旧 :318-325） */
export const MY_RECEIVE_TABS = [
  { key: 0, label: '待收包裹' },
  { key: 1, label: '历史收取' }
]

/** 个人收件确认取出表单初始模型（对齐旧 MyReceive.vue:266-271 的弹窗字段） */
export const MY_RECEIVE_SIGN_FORM_DEFAULTS = {
  seqId: null as number | string | null,
  expressNumber: '',
  payType: '' as number | string,
  payer: '',
  remark: ''
}

/** 个人收件确认取出表单模型 */
export interface MyReceiveSignFormModel {
  seqId: number | string | null
  expressNumber: string
  payType: number | string
  payer: string
  remark: string
}

/* ------------------------------------------------------------------ */
/* 五、个人寄件（/administrator/MYExpress）                             */
/* ------------------------------------------------------------------ */

/** 个人寄件查询初始参数（对齐旧 MyExpress.vue:154-167 的 paramData，含 remark 关键词） */
export const DEFAULT_MY_EXPRESS_QUERY: MyExpressQueryState = {
  pageNo: 1,
  pageSize: 10,
  expressNumber: '',
  type: '',
  remark: '',
  inDateStart: '',
  inDateEnd: '',
  outDateStart: '',
  outDateEnd: ''
}

/** 个人寄件查询状态（type 选项值为数字，类型取 string | number） */
export interface MyExpressQueryState {
  pageNo: number
  pageSize: number
  expressNumber: string
  type: string | number
  remark: string
  inDateStart: string
  inDateEnd: string
  outDateStart: string
  outDateEnd: string
}

/** 个人寄件页签（对齐旧 MyExpress.vue:73-74 按钮组；flag 值同步旧 :545-553） */
export const MY_EXPRESS_TABS = [
  { key: 0, label: '待确认包裹' },
  { key: 1, label: '历史寄出' }
]

/** 个人寄件发起表单初始模型（对齐旧 MyExpress.vue:169-198 的 parcelDate） */
export const MY_POST_FORM_DEFAULTS = {
  seqId: null as number | string | null,
  expressNumber: '',
  owner: '' as number | string,
  ownerName: '',
  department: '' as number | string,
  departmentName: '',
  type: '' as number | string
}

/** 个人寄件发起表单模型 */
export interface MyPostFormModel {
  seqId: number | string | null
  expressNumber: string
  owner: number | string
  ownerName: string
  department: number | string
  departmentName: string
  type: number | string
}
