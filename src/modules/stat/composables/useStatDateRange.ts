/**
 * 统计报表「时间段四件套」composable 与纯函数（任务卡 T-0036）
 *
 * 承接 15 个报表页共用的时间段筛选行为（核对表 3.1「五页共用行为」、2.2.1、4.1、5.4.1、5.5.1）：
 * - dateMod：'' 请选择 / 365 按年份查询（数字字面量）/ 系统字典 dateMod 的 keyValue
 * - someYear：仅 dateMod==365 时显示；someYearList = 当前年起往前推 20 年（数字降序）
 * - startTime/endTime：仅 !dateMod 时显示；起止倒置互相回写清空并 warning
 * - 提交前 startTime/endTime 转 yyyy-MM-dd 字符串，空值语义为「字段不上送」
 *   （旧 util.formatTime 空值返回 undefined 被 JSON 丢键，utils/util.js:143-166）
 *
 * 【dateMod=365 默认年份（LI-123，Owner 2026-11-12 裁定，T-0044 落地）】
 * - 旧行为（探-05 / g1·G-02 / g4·G-04）：公章/项目章/证照返还 + 考勤外出 5 页 +
 *   投标资金 5 页：dateModChange 切 365 时 someYear 硬编码置 **2018**；建造师证照费用
 *   （constructorLicenceCost/index.vue:333）与履约出场费用
 *   （PerformanceOfContract/Index.vue:356）两页：置 **2022**。
 * - 现行为：缺省默认年统一为**当前年**（new Date().getFullYear()），各页不再显式传年，
 *   旧 2018/2022 硬编码及 CONSTRUCTOR_COST_DEFAULT_SOME_YEAR /
 *   PERFORMANCE_DEFAULT_SOME_YEAR 两常量已删除；someYear 上送字段名/契约不变
 *   （LI-123 裁定授权的可观察行为变更）。
 */

import { ref } from 'vue'
import { ElMessage } from 'element-plus'

/** 「按年份查询」的 dateMod 字面量（旧静态下拉为数字 365，字典值与比较用 == 宽松等价） */
export const DATE_MOD_BY_YEAR = 365

/** buildSomeYearList：当前年起往前推 20 年的数字降序数组（旧 someYearList 生成式逐字承接） */
export function buildSomeYearList(now: Date = new Date()): number[] {
  const currentYear = now.getFullYear()
  return Array.from({ length: 20 }, (_, index) => currentYear - index)
}

/**
 * formatStatDate：日期值 → 'yyyy-MM-dd' 字符串（旧 util.formatTime 等价）
 * - 入参 Date 或 'yyyy-MM-dd' 字符串 → 输出 'yyyy-MM-dd' 字符串
 * - 空值（''/null/undefined）→ undefined（对齐旧语义：POST JSON 序列化丢键、不上送）
 */
export function formatStatDate(value: string | Date | null | undefined): string | undefined {
  if (value === '' || value === null || value === undefined) return undefined
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return undefined
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * dateMod 切换联动补丁（旧 dateModChange 三分支，核对表 2.2.1 / 3.1）
 * - 切到 365（宽松等价，兼容数字/字符串形态）：清空起止 + someYear 置页内默认年
 * - 切到其他非空字典值：清空起止 + someYear
 * - 切回 ''（请选择）：仅清空 someYear（起止保留，旧行为不对称，原样承接，g2·③）
 * 返回值仅为需要变化的字段（未提及字段不动）。
 */
export interface DateModChangePatch {
  startTime?: string
  endTime?: string
  someYear?: string | number
}

export function resolveDateModChange(
  nextDateMod: string | number,
  defaultSomeYear: number
): DateModChangePatch {
  // 旧比较为 `==`（数字 365 与字典字符串 '365' 均命中），以 Number() 宽松等价承接
  if (Number(nextDateMod) === DATE_MOD_BY_YEAR) {
    return { startTime: '', endTime: '', someYear: defaultSomeYear }
  }
  if (nextDateMod === '' || nextDateMod === null || nextDateMod === undefined) {
    return { someYear: '' }
  }
  return { startTime: '', endTime: '', someYear: '' }
}

/** 起止倒置校验结果：violated 为真时 clearField 指示旧逻辑要清空的一侧（= 触发侧） */
export interface StatDateRangeCheck {
  violated: boolean
  clearField?: 'startTime' | 'endTime'
  message?: string
}

/** 值非空判定（''/null/undefined 均视为空，el-date-picker 清空回 null 或 ''） */
function hasDateValue(value: string | Date | null | undefined): boolean {
  return value !== '' && value !== null && value !== undefined
}

/**
 * checkStatDateRange：起止倒置互斥 watch 的纯函数形态（区分触发侧的对称版）
 * 旧 g3 五页为双侧 watch（亲证 bid/Index.vue:296-311，bidResult/depositPay/
 * depositBack/bidPay 同构）：
 * - 触发侧为开始：结束为空跳过；开始晚于结束 → 清空开始，提示「开始时间不能晚于结束时间」
 * - 触发侧为结束：开始为空跳过；结束早于开始 → 清空结束，提示「结束时间不能早于开始时间」
 * 空值任一侧不校验；同日不视为倒置。yyyy-MM-dd 字符串与 Date 均可比较。
 */
export function checkStatDateRange(
  trigger: 'startTime' | 'endTime',
  startTime: string | Date | null | undefined,
  endTime: string | Date | null | undefined
): StatDateRangeCheck {
  const start = formatStatDate(startTime)
  const end = formatStatDate(endTime)
  if (trigger === 'startTime') {
    // 旧 watch startTime：先判结束为空跳过（bid/Index.vue:296-297）
    if (!hasDateValue(endTime) || !start || !end) return { violated: false }
    if (start > end) {
      return { violated: true, clearField: 'startTime', message: '开始时间不能晚于结束时间' }
    }
    return { violated: false }
  }
  // 旧 watch endTime：先判开始为空跳过（bid/Index.vue:304-305）
  if (!hasDateValue(startTime) || !start || !end) return { violated: false }
  if (end < start) {
    return { violated: true, clearField: 'endTime', message: '结束时间不能早于开始时间' }
  }
  return { violated: false }
}

/** useStatDateRange 配置项 */
export interface UseStatDateRangeOptions {
  /**
   * dateMod 切到 365 时 someYear 的默认年份：缺省为当前年
   * （LI-123 统一，替代旧硬编码 2018/2022）；显式传入时按传入值生效
   */
  defaultSomeYear?: number
  /** 倒置提示回调（缺省 ElMessage.warning；单测可注入 spy） */
  onWarn?: (message: string) => void
}

/**
 * 时间段四件套状态容器（15 个报表页共用）
 * 用法：const range = useStatDateRange()（缺省默认年即当前年，LI-123）
 *   range.dateMod / range.someYear / range.startTime / range.endTime 直接 v-model；
 *   dateMod 下拉 @change="range.dateModChange"；起止控件 @change 分别调
 *   range.checkInverted('startTime') / range.checkInverted('endTime')（触发侧）；
 *   提交前展开 range.toDateRangeParam() 到查询参数（空值键不上送）。
 */
export function useStatDateRange(options: UseStatDateRangeOptions = {}) {
  // LI-123（T-0044，Owner 2026-11-12 裁定）：缺省默认年统一为当前年，替代旧硬编码 2018
  const defaultSomeYear = options.defaultSomeYear ?? new Date().getFullYear()
  const onWarn = options.onWarn ?? ((message: string) => ElMessage.warning(message))

  /** 时间段类型：'' / 365 / 字典 keyValue */
  const dateMod = ref<string | number>('')
  /** 统计年份（365 模式下有意义） */
  const someYear = ref<string | number>('')
  /** 申请/审批/发起时间起（Date 或 'yyyy-MM-dd'，由控件 value-format 决定） */
  const startTime = ref<string | Date>('')
  /** 时间止 */
  const endTime = ref<string | Date>('')

  /** 当前年起往前 20 年（数字降序），供统计年份下拉 */
  const someYearList = buildSomeYearList()

  /** dateMod 下拉 change 联动（旧 dateModChange） */
  function dateModChange() {
    const patch = resolveDateModChange(dateMod.value, defaultSomeYear)
    if (patch.startTime !== undefined) startTime.value = patch.startTime
    if (patch.endTime !== undefined) endTime.value = patch.endTime
    if (patch.someYear !== undefined) someYear.value = patch.someYear
  }

  /**
   * 起止倒置互斥校验（旧双侧 watch 行为：清空触发侧并 warning）
   * 两个日期控件 @change 分别传 'startTime' / 'endTime'（触发侧）；返回是否发生倒置
   */
  function checkInverted(trigger: 'startTime' | 'endTime'): boolean {
    const result = checkStatDateRange(trigger, startTime.value, endTime.value)
    if (result.violated && result.clearField && result.message) {
      if (result.clearField === 'startTime') startTime.value = ''
      else endTime.value = ''
      onWarn(result.message)
      return true
    }
    return false
  }

  /**
   * 提交参数形态：startTime/endTime 转 'yyyy-MM-dd' 字符串；空值为 undefined
   * （JSON 序列化丢键，等价旧「不传」语义；dateMod/someYear 空串原样上送，契约零改动）
   */
  function toDateRangeParam(): {
    dateMod: string | number
    someYear: string | number
    startTime?: string
    endTime?: string
  } {
    return {
      dateMod: dateMod.value,
      someYear: someYear.value,
      startTime: formatStatDate(startTime.value),
      endTime: formatStatDate(endTime.value)
    }
  }

  /** 重置四件套回 paramData 默认（旧 reloadData 深拷贝 paramData 的四件套子集） */
  function reset() {
    dateMod.value = ''
    someYear.value = ''
    startTime.value = ''
    endTime.value = ''
  }

  return {
    dateMod,
    someYear,
    startTime,
    endTime,
    someYearList,
    dateModChange,
    checkInverted,
    toDateRangeParam,
    reset
  }
}
