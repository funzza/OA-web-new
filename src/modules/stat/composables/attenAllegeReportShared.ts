/**
 * 考勤外出组 5 页共享纯函数与轻量 composable（任务卡 T-0036 · g2 组）
 *
 * 服务页面：/stat/attenallege、/stat/holiday、/stat/overtime、/stat/out、/stat/trip
 * （对照 docs/checklists/stat.md 第三节；文件名取本组首页基名 AttenAllege）。
 *
 * 承接内容（全部对照旧行为，`文件:行` 相对旧仓 D:/hf-project/oa/frontend/src/）：
 * - 单元格日期格式化：旧 time-filter.js:46-75 dateFormat 的 yyyy-MM-dd 与
 *   yyyy-MM-dd hh:mm 两种形态（含 `-`→`/`、去 T/Z 的兼容解析；空值返回 undefined → 显示空）
 * - 起止时间倒置互斥 watch 的对称版纯函数（旧 attenAllege/Index.vue:228-242 等
 *   五页同构；attenAllege 回写 null 与其余四页回写 '' 的差异见候选 g2·③，新仓统一 ''）
 * - 五页查询/导出参数构造：查询侧日期转 yyyy-MM-dd 且空值丢键（旧 util.formatTime，
 *   utils/util.js:143-166）；导出侧全键保留、日期空值回填 ''（对齐旧 onOutput 遍历
 *   this.param 的键集与键序，日期形态按核对表 g2·⑰ 建议对齐查询语义为 yyyy-MM-dd）
 * - 图表 option 装配：走势柱图（单/双序列）与部门占比饼图 → T-0035 预设
 *   buildBarOption/buildPieOption（色盘由 OaChart 按令牌注入，LI-118④）
 * - dateMod 系统字典加载（旧各页 created 内 getSmDictValByKeyCode('dateMod')）
 */

import { computed, onMounted, ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import { buildBarOption } from '@/components/charts/chartPresets'
import { buildStatPieInput, buildStatPieOption, buildTrendBarInput } from './statChartAssembly'
import { formatStatDate, useStatDateRange } from './useStatDateRange'
import {
  getSmDictValByKeyCodeApi,
  type AttenAllegeStatParams,
  type AttenAllegeTimesItem,
  type AttenAllegeTrendItem,
  type DictValueItem,
  type HolidayStatParams,
  type HolidayTrendItem,
  type OutStatParams,
  type OvertimeStatParams,
  type TripStatParams
} from '@/api/stat'

/** 图表 option 统一返回类型（预设函数返回形状；空数据返回 undefined 由视图走空态） */
export type ReportChartOption = ReturnType<typeof buildBarOption>

/** 旧 paramData 固定每页条数（五页一致 pageSize:10，页面不可切换） */
export const REPORT_PAGE_SIZE = 10

/**
 * 分页 pageNo 回写守卫（防后端 Jackson2Object 全局 `null -> ""` 序列化陷阱）：
 * 仅当值为非空、可转为有限数字且 ≥ 1 的正整数时才采用，否则保留原 pageNo。
 * 严禁裸 `val ?? pageNo`（`"" != null` 为真，空串会把 pageNo 写坏）或裸 `Number(val)`
 * （`Number("") === 0`）。返回归一后的页码（不可用时返回 fallback）。
 */
export function normalizeReportPageNo(
  value: number | string | null | undefined,
  fallback: number
): number {
  if (value === '' || value == null) return fallback
  const num = Number(value)
  if (!Number.isFinite(num) || num < 1) return fallback
  return num
}

/* ==================== 单元格日期格式化（旧 time-filter.js:46-75 dateFormat） ==================== */

/** 解析旧 dateFormat 的兼容形态：字符串先 `-`→`/`、去 T/Z 再 new Date（旧 :50-52） */
function parseLegacyDateValue(value: unknown): Date | null {
  if (value === '' || value === null || value === undefined) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value !== 'string') return null
  const normalized = value.replace(/-/g, '/').replace(/T|Z/g, ' ').trim()
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

/** 两位补零（旧 ("00" + o[k]).substr(...) 补零分支） */
function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/** 表格单元格日期：yyyy-MM-dd（旧 dateFormat(x, 'yyyy-MM-dd')，空值显示空） */
export function formatStatCellDate(value: unknown): string {
  const date = parseLegacyDateValue(value)
  if (!date) return ''
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/**
 * 表格单元格日期时间：yyyy-MM-dd hh:mm（旧 dateFormat(x, 'yyyy-MM-dd hh:mm')；
 * 旧 "h+" 映射 getHours() 24 时制数值、模板两位触发补零——非 12 时制）
 */
export function formatStatCellDateTime(value: unknown): string {
  const date = parseLegacyDateValue(value)
  if (!date) return ''
  return `${formatStatCellDate(value)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

/**
 * 起止时间拼接列（旧 startToEnd 插槽：`begin - end`，核对表 3.3/3.4/3.5）
 * @param withTime holiday 页为 false（yyyy-MM-dd）；overtime/out 页为 true（yyyy-MM-dd hh:mm）
 */
export function buildStartToEndText(begin: unknown, end: unknown, withTime: boolean): string {
  const formatter = withTime ? formatStatCellDateTime : formatStatCellDate
  return `${formatter(begin)} - ${formatter(end)}`
}

/* ==================== 起止倒置互斥（旧五页 watch 对称行为） ==================== */

/** 倒置校验结果（与骨架 checkStatDateRange 不同：区分触发侧，旧行为回写触发侧） */
export interface ReportDateInvertedCheck {
  violated: boolean
  clearField?: 'startTime' | 'endTime'
  message?: string
}

function hasDateValue(value: unknown): boolean {
  return value !== '' && value !== null && value !== undefined
}

/**
 * 对称版倒置校验（旧 attenAllege/Index.vue:229-242 等五页同构）：
 * - 触发侧为开始：结束为空跳过；开始晚于结束 → 清空开始，提示「开始时间不能晚于结束时间」
 * - 触发侧为结束：开始为空跳过；结束早于开始 → 清空结束，提示「结束时间不能早于开始时间」
 * 比较粒度为 yyyy-MM-dd（el-date-picker value-format 仅日期粒度，同日不视为倒置）
 */
export function checkReportDateInverted(
  trigger: 'startTime' | 'endTime',
  startTime: string | Date | null | undefined,
  endTime: string | Date | null | undefined
): ReportDateInvertedCheck {
  const start = formatStatDate(startTime)
  const end = formatStatDate(endTime)
  if (trigger === 'startTime') {
    if (!hasDateValue(endTime) || !start || !end) return { violated: false }
    if (start > end) {
      return { violated: true, clearField: 'startTime', message: '开始时间不能晚于结束时间' }
    }
    return { violated: false }
  }
  if (!hasDateValue(startTime) || !start || !end) return { violated: false }
  if (end < start) {
    return { violated: true, clearField: 'endTime', message: '结束时间不能早于开始时间' }
  }
  return { violated: false }
}

/** 把对称校验结果应用到四件套 ref（清空倒置侧并 warning；视图 @change 一行调用） */
export function applyReportDateInvertedCheck(
  trigger: 'startTime' | 'endTime',
  startTime: Ref<string | Date>,
  endTime: Ref<string | Date>,
  onWarn: (message: string) => void = (message) => ElMessage.warning(message)
): void {
  const result = checkReportDateInverted(trigger, startTime.value, endTime.value)
  if (!result.violated || !result.clearField || !result.message) return
  if (result.clearField === 'startTime') startTime.value = ''
  else endTime.value = ''
  onWarn(result.message)
}

/**
 * el-date-picker 的 v-model 包装：清空（null）归一为 ''（旧 param.startTime 空态即 ''），
 * 使骨架 useStatDateRange 的 Ref<string | Date> 不接触 null
 */
export function useReportDatePickers(range: ReturnType<typeof useStatDateRange>) {
  const startTimeModel = computed<string | Date>({
    get: () => range.startTime.value,
    set: (value: unknown) => {
      range.startTime.value = value instanceof Date || typeof value === 'string' ? value : ''
    }
  })
  const endTimeModel = computed<string | Date>({
    get: () => range.endTime.value,
    set: (value: unknown) => {
      range.endTime.value = value instanceof Date || typeof value === 'string' ? value : ''
    }
  })
  return { startTimeModel, endTimeModel }
}

/* ==================== 五页查询/导出参数构造（键序 = 旧 paramData 声明序） ==================== */

/** 四件套筛选输入（视图侧把页面差异字段与分页一并收集后传给构造函数） */
export interface ReportFilterBase {
  dateMod: string | number
  someYear: string | number
  startTime: string | Date | null
  endTime: string | Date | null
  pageNo: number
  pageSize: number
}

/** 查询侧日期形态：yyyy-MM-dd 字符串；空值 undefined（JSON 序列化丢键，旧语义） */
function queryRangeFields(input: ReportFilterBase) {
  return {
    dateMod: input.dateMod,
    someYear: input.someYear,
    startTime: formatStatDate(input.startTime),
    endTime: formatStatDate(input.endTime)
  }
}

/** 导出侧日期形态：yyyy-MM-dd 或 ''（键集与键序逐键对齐旧 onOutput 遍历的 this.param） */
function exportRangeFields(input: ReportFilterBase) {
  return {
    dateMod: input.dateMod,
    someYear: input.someYear,
    startTime: formatStatDate(input.startTime) ?? '',
    endTime: formatStatDate(input.endTime) ?? ''
  }
}

/**
 * 动态 orgName 键附加（旧 holiday/out/overtime 三页 paramData 未声明 orgName，
 * 模板 v-model 动态写入——非空才携带，等价"用户输入过才存在该键"；g2·⑤/⑪）
 */
function appendDynamicOrgName<T extends object>(param: T, orgName: string): T {
  // 受控写回：仅当非空才携带 orgName 动态键（等价旧模板动态 v-model "输入过才存在"语义）
  if (orgName !== '') Reflect.set(param, 'orgName', orgName)
  return param
}

/* ---- 考勤异常（旧 attenAllege/Index.vue:140-150；契约 #12-#14/#23） ---- */

/** 考勤异常筛选输入（paramData 声明 orgName/reason 两键，空串原样上送） */
export interface AttenAllegeFilterInput extends ReportFilterBase {
  applyManName: string
  orgName: string
  reason: string
}

export function buildAttenAllegeQueryParam(input: AttenAllegeFilterInput): AttenAllegeStatParams {
  return {
    applyManName: input.applyManName,
    ...queryRangeFields(input),
    orgName: input.orgName,
    reason: input.reason,
    pageNo: input.pageNo,
    pageSize: input.pageSize
  }
}

export function buildAttenAllegeExportParam(input: AttenAllegeFilterInput): AttenAllegeStatParams {
  return {
    applyManName: input.applyManName,
    ...exportRangeFields(input),
    orgName: input.orgName,
    reason: input.reason,
    pageNo: input.pageNo,
    pageSize: input.pageSize
  }
}

/* ---- 休假（旧 holiday/Index.vue:145-154；契约 #15-#17/#24） ---- */

/** 休假筛选输入（statType:1 固定提交；orgName 为动态键） */
export interface HolidayFilterInput extends ReportFilterBase {
  applyManName: string
  orgName: string
}

export function buildHolidayQueryParam(input: HolidayFilterInput): HolidayStatParams {
  return appendDynamicOrgName(
    {
      applyManName: input.applyManName,
      ...queryRangeFields(input),
      statType: 1,
      pageNo: input.pageNo,
      pageSize: input.pageSize
    },
    input.orgName
  )
}

export function buildHolidayExportParam(input: HolidayFilterInput): HolidayStatParams {
  return appendDynamicOrgName(
    {
      applyManName: input.applyManName,
      ...exportRangeFields(input),
      statType: 1,
      pageNo: input.pageNo,
      pageSize: input.pageSize
    },
    input.orgName
  )
}

/* ---- 加班（旧 workOvertime/Index.vue:134-143；契约 #18-#19/#25-#26） ---- */

/** 加班筛选输入（isHoliday：''/1/0 数字字面量选项，空串原样上送 g2·⑳；orgName 动态键） */
export interface OvertimeFilterInput extends ReportFilterBase {
  applyManName: string
  orgName: string
  isHoliday: string | number
}

export function buildOvertimeQueryParam(input: OvertimeFilterInput): OvertimeStatParams {
  return appendDynamicOrgName(
    {
      applyManName: input.applyManName,
      isHoliday: input.isHoliday,
      ...queryRangeFields(input),
      pageNo: input.pageNo,
      pageSize: input.pageSize
    },
    input.orgName
  )
}

export function buildOvertimeExportParam(input: OvertimeFilterInput): OvertimeStatParams {
  return appendDynamicOrgName(
    {
      applyManName: input.applyManName,
      isHoliday: input.isHoliday,
      ...exportRangeFields(input),
      pageNo: input.pageNo,
      pageSize: input.pageSize
    },
    input.orgName
  )
}

/* ---- 外出（旧 out/Index.vue:117-125；契约 #20-#21/#27） ---- */

/** 外出筛选输入（orgName 动态键） */
export interface OutFilterInput extends ReportFilterBase {
  applyManName: string
  orgName: string
}

export function buildOutQueryParam(input: OutFilterInput): OutStatParams {
  return appendDynamicOrgName(
    {
      applyManName: input.applyManName,
      ...queryRangeFields(input),
      pageNo: input.pageNo,
      pageSize: input.pageSize
    },
    input.orgName
  )
}

export function buildOutExportParam(input: OutFilterInput): OutStatParams {
  return appendDynamicOrgName(
    {
      applyManName: input.applyManName,
      ...exportRangeFields(input),
      pageNo: input.pageNo,
      pageSize: input.pageSize
    },
    input.orgName
  )
}

/* ---- 出差（旧 trip/Index.vue:114-122；契约 #22/#28；applyManName 在四件套之后） ---- */

/** 出差筛选输入（无部门筛选） */
export interface TripFilterInput extends ReportFilterBase {
  applyManName: string
}

export function buildTripQueryParam(input: TripFilterInput): TripStatParams {
  return {
    dateMod: input.dateMod,
    someYear: input.someYear,
    startTime: formatStatDate(input.startTime),
    endTime: formatStatDate(input.endTime),
    applyManName: input.applyManName,
    pageNo: input.pageNo,
    pageSize: input.pageSize
  }
}

export function buildTripExportParam(input: TripFilterInput): TripStatParams {
  return {
    dateMod: input.dateMod,
    someYear: input.someYear,
    startTime: formatStatDate(input.startTime) ?? '',
    endTime: formatStatDate(input.endTime) ?? '',
    applyManName: input.applyManName,
    pageNo: input.pageNo,
    pageSize: input.pageSize
  }
}

/* ==================== 图表 option 装配（数据 → T-0035 预设，LI-118④） ==================== */

/**
 * 考勤异常走势柱图（旧 attenAllege/Index.vue:113-118,304-309：
 * 单序列「异常次数(次)」，labels=item.xAxis；数据为空返回 undefined 走空态）
 * 空串 data 由 statChartAssembly 的 Array.isArray 守卫归一（T-0057/DEFECT-01）
 */
export function buildAttenAllegeTrendOption(
  items: AttenAllegeTrendItem[] | null | undefined
): ReportChartOption | undefined {
  const input = buildTrendBarInput(items, [{ field: 'yAxis', name: '异常次数(次)' }])
  return input.labels.length > 0 ? buildBarOption(input) : undefined
}

/** 考勤异常部门占比饼图（旧 :119-123,311-316：labels=orgName||'未知'，data=times） */
export function buildAttenAllegeOrgPieOption(
  items: AttenAllegeTimesItem[] | null | undefined
): ReportChartOption | undefined {
  const input = buildStatPieInput(items, 'orgName', 'times')
  return input.labels.length > 0 ? buildStatPieOption(input) : undefined
}

/**
 * 休假走势柱图（旧 holiday/Index.vue:108-113,315-323：
 * 双序列「休假次数(次)」yAxisTimes /「休假天数(天)」yAxisTotalDays）
 */
export function buildHolidayTrendOption(
  items: HolidayTrendItem[] | null | undefined
): ReportChartOption | undefined {
  const input = buildTrendBarInput(items, [
    { field: 'yAxisTimes', name: '休假次数(次)' },
    { field: 'yAxisTotalDays', name: '休假天数(天)' }
  ])
  return input.labels.length > 0 ? buildBarOption(input) : undefined
}

/* ==================== dateMod 系统字典（旧五页 created 内加载） ==================== */

/**
 * 时间段字典加载（旧各页 created：getSmDictValByKeyCode('dateMod') → dateTypeList）
 * 契约 #62：GET /sm/dict/getDictValByKeyCode?keyCode=dateMod；失败兜底空数组
 */
export function useAttendanceDateModDict() {
  const dateTypeList = ref<DictValueItem[]>([])
  onMounted(() => {
    getSmDictValByKeyCodeApi('dateMod')
      .then((res) => {
        // 空串 data 归一（DEFECT-01）：防止空串流入 v-for 逐字符渲染
        dateTypeList.value = Array.isArray(res) ? res : []
      })
      .catch(() => {
        dateTypeList.value = []
      })
  })
  return { dateTypeList }
}
