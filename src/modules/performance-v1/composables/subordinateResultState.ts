/**
 * 下属绩效管理页（Result）状态工厂（T-0037 subordinate 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/subordinatePerformanceMangement/Result.vue data()/computed：
 * - 初始值逐一对应（:213-324）：selectedYear/selectedMonth 为 ''（怪异行为：初始加载
 *   即查当月数据而下拉显示「请选择」）、canExport false、annualListCheckAll true、
 *   monthlyDrawMode 0、showDifference false
 * - monthlyDrawsXAxis/monthlyDrawSeries 旧初始为字符串 ""（渲染空图），新以空数组等价
 * - computed：filteredMonthItemList（:365-367 过滤 '/' 行副本）、isGradeMode（:352-359
 *   整批 some 一刀切）、currentMonthFields（:358-360 按批次切换列）
 */
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import {
  GRADE_MONTH_FIELDS,
  SCORE_MONTH_FIELDS,
  isGradeModeBatch,
  type AnnualLineSeries,
  type MonthlyBarDatum,
  type MonthlyItem,
  type ResultTableField
} from './subordinateResultPure'

/** Result 页状态集合（状态与动作分离：动作见 useSubordinateResult / useSubordinateResultFetch） */
export interface ResultState {
  /** 实际查询年份（旧 :215 year，created 时取当前年） */
  year: Ref<number | string>
  /** 实际查询月份（旧 :216 month，created 时取当前月；未选月份下拉时为 0 的怪异行为保留） */
  month: Ref<number | string>
  /** 视图模式：0 明细列表 / 1 统计图表（旧 :218） */
  viewMode: Ref<number>
  /** 年份下拉选中值（旧 :297 selectedYear，初始 ''） */
  selectedYear: Ref<number | string>
  /** 月份下拉选中值（旧 :298 selectedMonth，初始 ''） */
  selectedMonth: Ref<string>
  /** 统计条（旧 :286-290，初始 ''；月度数据为 string 提示时不清空=保留上月陈旧值） */
  avgScore: Ref<string>
  maxScore: Ref<string>
  medianScore: Ref<string>
  minScore: Ref<string>
  staffNumber: Ref<string>
  /** 月度原始数据（含 '/' 行，旧 :291 monthItemList） */
  monthItemList: Ref<MonthlyItem[]>
  /** 月度明细列表（filteredMonthItemList 副本，旧 :292 monthlyList） */
  monthlyList: Ref<MonthlyItem[]>
  /** 年度分数制行（旧 :293 annualList） */
  annualList: Ref<Record<string, unknown>[]>
  /** 年度等级制行（旧 :294 annualGradeList） */
  annualGradeList: Ref<Record<string, unknown>[]>
  /** 总分 ± 差值开关（旧 :295，仅高于/低于平均时 true） */
  showDifference: Ref<boolean>
  /** 年度/月度数据模式（旧 :302 isAnnualDateMode） */
  isAnnualDateMode: Ref<boolean>
  /** 月度图表绘制模式 0-4（旧 :307 monthlyDrawMode） */
  monthlyDrawMode: Ref<number>
  /** 月度柱状图 x 轴快照（旧 :309 monthlyDrawsXAxis，仅 drawMonthly 动作时更新） */
  monthlyDrawsXAxis: Ref<unknown[]>
  /** 月度柱状图数据快照（旧 :310 monthlyDrawSeries，仅 drawMonthly 动作时更新） */
  monthlyDrawSeries: Ref<MonthlyBarDatum[]>
  /** 年度全量折线序列（旧 :311 annualDrawSeries） */
  annualDrawSeries: Ref<AnnualLineSeries[]>
  /** 年度勾选后折线序列（旧 :312 showAnnualDrawSeries） */
  showAnnualDrawSeries: Ref<AnnualLineSeries[]>
  /** 年度全选框（旧 :314 annualListCheckAll） */
  annualListCheckAll: Ref<boolean>
  /** 「显示分数」开关（旧 :315；@change 二次取反 bug 保留，勾选后即被取复位） */
  annualDrawShowScore: Ref<boolean>
  /** 「显示员工信息」开关（旧 :316，同上） */
  annualDrawShowName: Ref<boolean>
  /** 导出可用（旧 :318 canExport，初始 false） */
  canExport: Ref<boolean>
  /** 过滤 '/' 行后的月度数据副本（旧 :365-367，不修改原始数据） */
  filteredMonthItemList: ComputedRef<MonthlyItem[]>
  /** 批次等级制一刀切（旧 :352-359，基于月度原始数据） */
  isGradeMode: ComputedRef<boolean>
  /** 月度列按批次切换（旧 :358-360） */
  currentMonthFields: ComputedRef<ResultTableField[]>
}

export function createResultState(): ResultState {
  const year = ref<number | string>('')
  const month = ref<number | string>('')
  const viewMode = ref(0)
  const selectedYear = ref<number | string>('')
  const selectedMonth = ref('')
  const avgScore = ref('')
  const maxScore = ref('')
  const medianScore = ref('')
  const minScore = ref('')
  const staffNumber = ref('')
  const monthItemList = ref<MonthlyItem[]>([])
  const monthlyList = ref<MonthlyItem[]>([])
  const annualList = ref<Record<string, unknown>[]>([])
  const annualGradeList = ref<Record<string, unknown>[]>([])
  const showDifference = ref(false)
  const isAnnualDateMode = ref(false)
  const monthlyDrawMode = ref(0)
  const monthlyDrawsXAxis = ref<unknown[]>([])
  const monthlyDrawSeries = ref<MonthlyBarDatum[]>([])
  const annualDrawSeries = ref<AnnualLineSeries[]>([])
  const showAnnualDrawSeries = ref<AnnualLineSeries[]>([])
  const annualListCheckAll = ref(true)
  const annualDrawShowScore = ref(false)
  const annualDrawShowName = ref(false)
  const canExport = ref(false)

  /** 旧 :362-367：过滤 allScoreTotal === '/' 的记录（后端 '/' 行排在末尾，行为与旧一致） */
  const filteredMonthItemList = computed(() =>
    monthItemList.value.filter((item) => item.allScoreTotal !== '/')
  )

  /** 旧 :352-359：'/' 行员工缺 evaluationType 不影响判定（isGradeEvaluationType 对缺字段返回 false） */
  const isGradeMode = computed(() => isGradeModeBatch(monthItemList.value))

  /** 旧 :358-360：等级制→GRADE_MONTH_FIELDS，否则 SCORE_MONTH_FIELDS */
  const currentMonthFields = computed(() =>
    isGradeMode.value ? GRADE_MONTH_FIELDS : SCORE_MONTH_FIELDS
  )

  return {
    year,
    month,
    viewMode,
    selectedYear,
    selectedMonth,
    avgScore,
    maxScore,
    medianScore,
    minScore,
    staffNumber,
    monthItemList,
    monthlyList,
    annualList,
    annualGradeList,
    showDifference,
    isAnnualDateMode,
    monthlyDrawMode,
    monthlyDrawsXAxis,
    monthlyDrawSeries,
    annualDrawSeries,
    showAnnualDrawSeries,
    annualListCheckAll,
    annualDrawShowScore,
    annualDrawShowName,
    canExport,
    filteredMonthItemList,
    isGradeMode,
    currentMonthFields
  }
}
