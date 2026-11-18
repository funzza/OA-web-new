/**
 * 车辆管理与企业资质管理模块纯函数 —— 车辆域（任务卡 T-0025 / T-0066 §3.2）
 * 全部为无副作用纯函数，供视图与组件复用，便于单测
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/car/use_condition/UseCondition.vue（查询/导出/分页/跳转）
 * - src/views/car/use_condition/carUseDetail.vue（详情回填与保存组装）
 * - src/views/car/car_type/CarType.vue（增删参数）
 * - src/views/car/basic_message/BasicMessage.vue（表单校验与提交载荷）
 * - src/views/car/message_maintenance/MsgMaintenance.vue（维护费用校验/记录分页）
 * - src/common/js/utils/util.js:117-175（format/formatTime/formatTimeStamp）
 * - src/common/js/utils/validator.js:49,54,84-100,357-412（is_positive/max_length/规则顺序）
 * 说明：油费报销与企业资质纯函数因 D18 单文件 400 行门禁拆分至 fuelQualPure.ts，
 * 公共日期助手与序号助手保留本文件（两个视图域共用）
 * T-0066：收敛全部伪类型/强转，日期助手入参收敛为具体值类型（不再使用 unknown）
 */

import type {
  CarInfoSubmitItem,
  CarUseDetailData,
  CarUseDetailForm,
  CarUseExportParams,
  CarUsePageParams,
  CarUseSavePayload
} from '@/api/car-qual/types'
import type {
  CarInfoExportParams,
  CarInfoFormModel,
  CarInfoPageParams,
  CarMaintainPageParams,
  CarTypeRemoveParams,
  CarTypeSaveParams,
  CarRemoveParams,
  CarStateParams,
  CarMaintainSubmitParams
} from '../types'
import { CAR_STATE_DISABLED, CAR_STATE_ENABLED, MAINTAIN_TYPE_LABELS } from '../types'

/** 表单校验结果 */
export interface FieldCheckResult {
  valid: boolean
  message: string
}

/**
 * 日期值的通用输入形态
 * 兼容后端 Jackson2Object 全局把 null 序列化为 '' 的空串，以及 Date / 毫秒串 / 秒级串
 */
type DateLikeValue = string | number | Date | null | undefined

/** 用车详情表单字段键集（对齐旧 carUseDetail.vue:123-225 的 form 键，顺序即旧遍历序） */
const CAR_USE_DETAIL_FIELDS: readonly (keyof CarUseDetailForm)[] = [
  'wfInstId',
  'wfId',
  'wfTitle',
  'importance',
  'applyMan',
  'applyManName',
  'applyDate',
  'useType',
  'useTypeName',
  'carId',
  'carNo',
  'destination',
  'beginTime',
  'expectBackTime',
  'endTime',
  'beginMiles',
  'endMiles',
  'miles',
  'useReason'
]

/** 用车详情需格式化为 yyyy-MM-dd 的日期字段（对齐旧 carUseDetail.vue:304-319） */
const CAR_USE_DETAIL_DATE_FIELDS: readonly (
  'applyDate' | 'beginTime' | 'expectBackTime' | 'endTime'
)[] = ['applyDate', 'beginTime', 'expectBackTime', 'endTime']

/* ------------------------------------------------------------------ */
/* 一、日期助手（复刻旧 util.js:117-175）                                 */
/* ------------------------------------------------------------------ */

/** 补零 */
function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/**
 * 把后端/本地日期值安全格式化为展示字符串
 * 兼容：'' / null / undefined → ''；Date；13 位毫秒串或数字；10 位秒级；
 * 'yyyy-MM-dd HH:mm:ss' 与 'yyyy-MM-dd' 字符串（旧 util.format 的 replace 语义）
 */
export function formatDateSafe(value: DateLikeValue, pattern = 'YYYY-MM-DD'): string {
  if (value === null || value === undefined || value === '') return ''
  let date: Date | null = null
  if (value instanceof Date) {
    date = value
  } else if (typeof value === 'number') {
    date = new Date(value > 1e11 ? value : value * 1000)
  } else {
    const text = String(value).trim()
    if (/^\d{13}$/.test(text)) {
      date = new Date(Number(text))
    } else if (/^\d{10}$/.test(text)) {
      date = new Date(Number(text) * 1000)
    } else if (text) {
      date = new Date(text.replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
    }
  }
  if (!date || Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = pad2(date.getMonth() + 1)
  const day = pad2(date.getDate())
  if (pattern === 'YYYY-MM-DD') return `${year}-${month}-${day}`
  return `${year}-${month}-${day} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(
    date.getSeconds()
  )}`
}

/** 把日期值转换为 el-date-picker（value-format="YYYY-MM-DD"）可识别的输入值 */
export function toDateInputValue(value: DateLikeValue): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim()
  }
  return formatDateSafe(value, 'YYYY-MM-DD')
}

/**
 * 日期值转毫秒时间戳（复刻旧 util.formatTimeStamp，util.js:172-175）
 * 空值 → ''；其余按 new Date(value).getTime()（与旧一致，'YYYY-MM-DD' 串按 UTC 午夜解析）；
 * 无法解析时返回 ''（旧实现返回 NaN，JSON 序列化为 null，等价空值语义）
 */
export function toTimestampMs(value: DateLikeValue): number | string {
  if (value === null || value === undefined || value === '') return ''
  const date = value instanceof Date ? value : new Date(String(value))
  const time = date.getTime()
  return Number.isNaN(time) ? '' : time
}

/**
 * 查询参数日期归一（复刻旧 util.formatTime(value,'yyyy-MM-dd')）
 * 'YYYY-MM-DD' 串原样透传；其余安全格式化为 yyyy-MM-dd；空值 → ''
 */
export function normalizeDateParam(value: DateLikeValue): string {
  if (value === null || value === undefined || value === '') return ''
  if (value instanceof Date) return formatDateSafe(value, 'YYYY-MM-DD')
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  return formatDateSafe(text, 'YYYY-MM-DD')
}

/**
 * 起止日期顺序校验（复刻旧 UseCondition.vue:174-193 与 FuelbillsSearch.vue:142-161 的 watch）
 * 任一为空不校验；开始晚于结束时按变更字段返回对应旧文案
 */
export function checkDateRangeOrder(
  changed: 'begin' | 'end',
  begin: DateLikeValue,
  end: DateLikeValue
): FieldCheckResult {
  const beginText = begin === null || begin === undefined ? '' : String(begin)
  const endText = end === null || end === undefined ? '' : String(end)
  if (!beginText || !endText) return { valid: true, message: '' }
  const from = new Date(beginText.replace(/-/g, '/'))
  const to = new Date(endText.replace(/-/g, '/'))
  if (from.getTime() > to.getTime()) {
    return {
      valid: false,
      message: changed === 'begin' ? '开始时间不能晚于结束时间' : '结束时间不能早于开始时间'
    }
  }
  return { valid: true, message: '' }
}

/** 是否空值（对齐旧 validator.js:474-476 的 isEmpty，0 与非空串均非空） */
export function isEmptyText(value: string | number | null | undefined): boolean {
  return value === null || value === undefined || String(value).trim() === ''
}

/* ------------------------------------------------------------------ */
/* 二、车辆使用情况汇总与用车详情                                         */
/* ------------------------------------------------------------------ */

/** 汇总查询参数组装（对齐旧 UseCondition.vue:222-226） */
export function buildCarUseQuery(
  search: {
    applyName?: string
    useType?: number | string
    carNo?: string
    begin?: string
    end?: string
  },
  page: { pageNum: number; pageSize: number }
): CarUsePageParams {
  return {
    applyName: search.applyName ?? '',
    useType: search.useType ?? '',
    carNo: search.carNo ?? '',
    begin: normalizeDateParam(search.begin),
    end: normalizeDateParam(search.end),
    pageNum: page.pageNum,
    pageSize: page.pageSize
  }
}

/** 汇总导出参数组装（对齐旧 UseCondition.vue:214 URL 参数名与顺序） */
export function buildCarUseExportParams(search: {
  applyName?: string
  useType?: number | string
  carNo?: string
  begin?: string
  end?: string
}): CarUseExportParams {
  return {
    applyName: search.applyName ?? '',
    useType: search.useType ?? '',
    carNo: search.carNo ?? '',
    begin: normalizeDateParam(search.begin),
    end: normalizeDateParam(search.end)
  }
}

/** 行「修改」跳转目标（对齐旧 UseCondition.vue:238-241，查询参数名 wfInstId） */
export function buildCarUseDetailPath(instId: number | string): string {
  return `/car/carusedetail?wfInstId=${instId}`
}

/**
 * 用车详情回填（复刻旧 carUseDetail.vue:288-319）
 * 依次以 wfBaseMsg、carUse 覆盖表单同名字段，日期字段统一格式化为 yyyy-MM-dd 文本
 * （仅对响应中实际存在的日期字段归一，空详情返回空表单）
 * 实现要点：按 CAR_USE_DETAIL_FIELDS 白名单从两个来源取键，避免动态键写入导致的伪类型
 */
export function pickCarUseDetailForm(
  detail: CarUseDetailData | null | undefined
): CarUseDetailForm {
  const form: CarUseDetailForm = {}
  const sources = [detail?.wfBaseMsg ?? {}, detail?.carUse ?? {}]
  for (const source of sources) {
    for (const field of CAR_USE_DETAIL_FIELDS) {
      const value = source[field]
      if (value !== undefined) {
        form[field] = value
      }
    }
  }
  for (const field of CAR_USE_DETAIL_DATE_FIELDS) {
    const value = form[field]
    if (value !== undefined) {
      form[field] = formatDateSafe(value, 'YYYY-MM-DD')
    }
  }
  return form
}

/**
 * 用车申请保存载荷 carUse 段（对齐旧 carUseDetail.vue:357-374 initformInfo）
 * 旧实现为「全量 form 值 + delete applyManName/applyDate」，此处按旧实际下发字段显式列出，
 * 展示专用字段 applyManName/applyDate 与审计字段一律不下发
 */
function buildCarUseEntity(form: CarUseDetailForm): CarUseSavePayload['carUse'] {
  return {
    wfInstId: form.wfInstId,
    wfId: form.wfId,
    wfTitle: form.wfTitle,
    importance: form.importance,
    carId: form.carId,
    carNo: form.carNo,
    useType: form.useType,
    useTypeName: form.useTypeName,
    destination: form.destination,
    beginTime: form.beginTime,
    expectBackTime: form.expectBackTime,
    endTime: form.endTime,
    beginMiles: form.beginMiles,
    endMiles: form.endMiles,
    miles: form.miles,
    applyMan: form.applyMan,
    useReason: form.useReason
  }
}

/** 用车申请保存载荷组装（对齐旧 carUseDetail.vue:377-388 的 { carUse, wfBaseMsg }） */
export function buildCarUseSavePayload(form: CarUseDetailForm): CarUseSavePayload {
  return {
    carUse: buildCarUseEntity(form),
    wfBaseMsg: {
      wfInstId: form.wfInstId,
      wfId: form.wfId,
      wfTitle: form.wfTitle,
      importance: form.importance
    }
  }
}

/* ------------------------------------------------------------------ */
/* 三、车辆类型配置                                                      */
/* ------------------------------------------------------------------ */

/** 车辆类型名称校验（对齐旧 CarType.vue:190-193 的空值拦截与文案） */
export function validateCarTypeName(name: string | null | undefined): FieldCheckResult {
  const text = name === null || name === undefined ? '' : String(name)
  if (!text || !text.length) {
    return { valid: false, message: '车辆类型名称不能为空！' }
  }
  return { valid: true, message: '' }
}

/** 车辆类型保存参数（参数名 carTypeNames 为后端契约，旧 CarType.vue:194-196） */
export function buildCarTypeSaveParams(name: string): CarTypeSaveParams {
  return { carTypeNames: name }
}

/** 车辆类型删除参数（旧 CarType.vue:179-182） */
export function buildCarTypeRemoveParams(carTypeId: number | string): CarTypeRemoveParams {
  return { carTypeIds: carTypeId }
}

/* ------------------------------------------------------------------ */
/* 四、车辆基础信息录入                                                  */
/* ------------------------------------------------------------------ */

/** 车辆基础信息表单校验（规则顺序对齐旧 BasicMessage.vue:107-158：车牌号→车架号→车辆类型） */
export function validateCarInfoForm(form: CarInfoFormModel): FieldCheckResult {
  if (!form.carNo || !String(form.carNo).trim()) {
    return { valid: false, message: '车牌号不能为空' }
  }
  if (!form.vin || !String(form.vin).trim()) {
    return { valid: false, message: '车架号不能为空' }
  }
  if (form.carTypeId === '' || form.carTypeId === null || form.carTypeId === undefined) {
    return { valid: false, message: '车辆类型不能为空' }
  }
  return { valid: true, message: '' }
}

/** 是否编辑态（对齐旧 BasicMessage.vue:374 的 dict.carId && dict.carId > 0） */
export function isCarInfoEdit(form: CarInfoFormModel): boolean {
  return Boolean(form.carId) && Number(form.carId) > 0
}

/** 车辆基础信息提交载荷（三个日期转毫秒时间戳，对齐旧 BasicMessage.vue:366-373） */
export function buildCarInfoSubmitPayload(form: CarInfoFormModel): CarInfoSubmitItem {
  return {
    carId: form.carId,
    carNo: form.carNo,
    vin: form.vin,
    engineNum: form.engineNum,
    certNo: form.certNo,
    carTypeId: form.carTypeId,
    annualTime: toTimestampMs(form.annualTime),
    maintenanceTime: toTimestampMs(form.maintenanceTime),
    insuranceTime: toTimestampMs(form.insuranceTime)
  }
}

/** 录入页列表参数（四项筛选恒传空串，对齐旧 BasicMessage.vue:254-261） */
export function buildCarInfoListParams(page: {
  pageNum: number
  pageSize: number
}): CarInfoPageParams {
  return {
    carNo: '',
    vin: '',
    engineNum: '',
    certNo: '',
    pageNum: page.pageNum,
    pageSize: page.pageSize
  }
}

/** 车辆删除参数（旧 BasicMessage.vue:346-347） */
export function buildCarRemoveParams(carId: number | string): CarRemoveParams {
  return { carIds: carId }
}

/** 车辆启停参数（旧 BasicMessage.vue:397-398,409-410） */
export function buildCarStateParams(carId: number | string): CarStateParams {
  return { carId }
}

/**
 * 车辆状态值形态
 * 后端 BaseCarMsg.java:26 的 state 为可空 Integer，经全局 Jackson2Object
 * （config/Jackson2Object.java:20-26 把 null 序列化为 ''）后可能为 ''
 */
export type CarStateValue = number | string | null | undefined

/**
 * 是否已停用（state=0，显示「启用」按钮）
 * 显式防空串/null/undefined：Number('') === 0 会误判为停用，
 * 严禁裸写 Number(row.state) === CAR_STATE_DISABLED
 */
export function isCarStateDisabled(state: CarStateValue): boolean {
  if (state === '' || state == null) return false
  return Number(state) === CAR_STATE_DISABLED
}

/** 是否启用中（state=1，显示「停用」按钮；空值一律 false，两个按钮均不渲染） */
export function isCarStateEnabled(state: CarStateValue): boolean {
  if (state === '' || state == null) return false
  return Number(state) === CAR_STATE_ENABLED
}

/* ------------------------------------------------------------------ */
/* 五、车辆基础信息维护                                                  */
/* ------------------------------------------------------------------ */

/** 维护费用校验（对齐旧 MsgMaintenance.vue:273-283：空 → 不能为空；parseFloat < 0 → 不能小于0） */
export function validateMaintainFee(fee: string | number | null | undefined): FieldCheckResult {
  const text = fee === null || fee === undefined ? '' : String(fee)
  if (!text || !text.length) {
    return { valid: false, message: '维护费用不能为空！' }
  }
  if (parseFloat(text) < 0) {
    return { valid: false, message: '维护费用不能小于0！' }
  }
  return { valid: true, message: '' }
}

/** 车辆维护提交参数（费用 parseFloat，对齐旧 MsgMaintenance.vue:278,284-287） */
export function buildCarMaintainParams(
  carId: number | string,
  maintainType: number,
  fee: string | number
): CarMaintainSubmitParams {
  return { carId, maintainType, maintainFee: parseFloat(String(fee)) }
}

/** 维护记录分页参数（注意为 pageNo，对齐旧 MsgMaintenance.vue:228-231） */
export function buildCarMaintainRecordQuery(
  carId: number | string,
  page: { pageNo: number; pageSize: number }
): CarMaintainPageParams {
  return { carId, pageSize: page.pageSize, pageNo: page.pageNo }
}

/** 维护类型中文映射（对齐旧 MsgMaintenance.vue:89-93，后端字典 1 维修 2 保养 3 年检） */
export function formatMaintainType(type: number | string | null | undefined): string {
  const code = Number(type)
  return Number.isInteger(code) ? (MAINTAIN_TYPE_LABELS[code] ?? '') : ''
}

/** 维护页列表参数（筛选原样 + 分页，对齐旧 MsgMaintenance.vue:337-339） */
export function buildCarMaintainListParams(
  search: { carNo?: string; vin?: string; engineNum?: string; certNo?: string },
  page: { pageNum: number; pageSize: number }
): CarInfoPageParams {
  return {
    carNo: search.carNo ?? '',
    vin: search.vin ?? '',
    engineNum: search.engineNum ?? '',
    certNo: search.certNo ?? '',
    pageNum: page.pageNum,
    pageSize: page.pageSize
  }
}

/** 维护页导出参数（对齐旧 MsgMaintenance.vue:251 URL 参数名） */
export function buildCarInfoExportParams(search: {
  carNo?: string
  vin?: string
  engineNum?: string
  certNo?: string
}): CarInfoExportParams {
  return {
    carNo: search.carNo ?? '',
    vin: search.vin ?? '',
    engineNum: search.engineNum ?? '',
    certNo: search.certNo ?? ''
  }
}

/* ------------------------------------------------------------------ */
/* 六、列表公共                                                          */
/* ------------------------------------------------------------------ */

/**
 * 前端自增序号（复刻旧各页 items.forEach((item, index) => item.serialNum = index + 1)，返回新数组）
 * 返回类型保留 serialNum，便于调用侧直接赋值给带 serialNum 的列表 ref
 */
export function withSerialNumbers<T extends object>(
  list: T[] | null | undefined
): Array<T & { serialNum: number }> {
  if (!Array.isArray(list)) return []
  return list.map((item, index) => ({ ...item, serialNum: index + 1 }))
}
