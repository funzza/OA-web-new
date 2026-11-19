/**
 * 投标资金组（g3 五页）纯函数与常量单元测试（任务卡 T-0036）
 * 覆盖（对照旧源码，`文件:行` 相对旧仓 D:/hf-project/oa/frontend/src/）：
 * - 维度切换定义与回落（旧 getBarDate/getPieData switch default 分支）
 * - 中标金额预设 BID_MONEY_LIST 与 resolveBidMoneyRange（旧 bidResult/Index.vue:304-311,366-374）
 * - paramData 默认值（旧各页 paramData 逐键一致；bidResult minPrice/maxPrice 初始不存在）
 * - 请求参数构造 buildXxxParam + 明细/走势两种日期形态（g3·bid-4：yyyy-MM-dd vs ISO）
 * - 图表数据装配（经 statChartAssembly：走势 labels 兜底差异、占比 labels 恒「未知」）
 */

import { describe, it, expect } from 'vitest'
import {
  BID_MONEY_DEFAULT,
  BID_MONEY_LIST,
  BID_RESULT_STAT_PARAM_DEFAULTS,
  BID_RESULT_TREND_SWITCHES,
  BID_STAT_PARAM_DEFAULTS,
  BID_STAT_TYPE_SWITCHES,
  BID_TREND_SWITCHES,
  BID_PAY_STAT_PARAM_DEFAULTS,
  DEPOSIT_BACK_PIE_SWITCHES,
  DEPOSIT_BACK_TREND_SWITCHES,
  DEPOSIT_PAY_PIE_SWITCHES,
  DEPOSIT_PAY_TREND_SWITCHES,
  DEPOSIT_STAT_PARAM_DEFAULTS,
  buildBidPayStatParam,
  buildBidResultStatParam,
  buildBidStatParam,
  buildDepositStatParam,
  normalizeBidStatPageNo,
  resolveBidMoneyRange,
  resolveStatSwitchDef,
  withStatDetailDates,
  withStatTrendDates
} from '@/modules/stat/composables/bidStatReportPure'
import { buildStatPieInput, buildTrendBarInput } from '@/modules/stat/composables/statChartAssembly'
import { TREND_UNKNOWN_LABEL } from '@/modules/stat/composables/bidStatReportPure'

const RANGE = {
  dateMod: '',
  someYear: '',
  startTime: new Date(2025, 10, 1),
  endTime: new Date(2025, 10, 20)
}

describe('g3 维度切换定义（旧 switch 语句）', () => {
  it('投标走势两维：1 项目总数量/yAxisNum、2 项目总造价/yAxisCost，序列名进图例', () => {
    expect(BID_TREND_SWITCHES).toEqual([
      { type: 1, label: '项目总数量(个)', field: 'yAxisNum', name: '项目总数量' },
      { type: 2, label: '项目总造价(万元)', field: 'yAxisCost', name: '项目总造价' }
    ])
  })

  it('投标占比四维随 param.statType 提交（旧 bid/Index.vue:423-438）', () => {
    expect(BID_STAT_TYPE_SWITCHES.map((item) => [item.type, item.field, item.label])).toEqual([
      [1, 'projectCateName', '项目类别'],
      [2, 'tenderMethodName', '招标方式'],
      [3, 'provinceName', '省份'],
      [4, 'cityName', '市']
    ])
  })

  it('中标走势两维、保证金支付四维、返还两维字段与旧 switch 一致', () => {
    expect(BID_RESULT_TREND_SWITCHES.map((i) => [i.type, i.field])).toEqual([
      [1, 'yAxisNum'],
      [2, 'yAxisBidPrice']
    ])
    expect(DEPOSIT_PAY_TREND_SWITCHES.map((i) => [i.type, i.field])).toEqual([
      [1, 'yAxisTimes'],
      [2, 'yAxisDeposit'],
      [3, 'yAxisTransferAmount'],
      [4, 'yAxisBidAmount']
    ])
    expect(DEPOSIT_BACK_TREND_SWITCHES.map((i) => [i.type, i.field])).toEqual([
      [1, 'yAxisTimes'],
      [2, 'yAxisBackAmount']
    ])
    expect(DEPOSIT_PAY_PIE_SWITCHES.map((i) => [i.type, i.field])).toEqual([
      [1, 'times'],
      [2, 'deposit'],
      [3, 'transferAmount'],
      [4, 'bidAmount']
    ])
    expect(DEPOSIT_BACK_PIE_SWITCHES.map((i) => [i.type, i.field])).toEqual([
      [1, 'times'],
      [2, 'backAmount']
    ])
  })

  it('resolveStatSwitchDef 命中返回对应项；未命中回落第一项（旧 switch default）', () => {
    expect(resolveStatSwitchDef(BID_TREND_SWITCHES, 2).field).toBe('yAxisCost')
    expect(resolveStatSwitchDef(BID_TREND_SWITCHES, 99).field).toBe('yAxisNum')
    expect(resolveStatSwitchDef(DEPOSIT_PAY_PIE_SWITCHES, 4).field).toBe('bidAmount')
    expect(resolveStatSwitchDef(DEPOSIT_BACK_TREND_SWITCHES, 0).field).toBe('yAxisTimes')
  })
})

describe('g3 中标金额预设（旧 bidResult/Index.vue:304-311,366-374）', () => {
  it('BID_MONEY_LIST 六项逐字一致；默认 1 全部', () => {
    expect(BID_MONEY_LIST).toEqual([
      { keyValue: 1, valueName: '全部' },
      { keyValue: 2, valueName: '1亿以上', minPrice: 10000, maxPrice: '' },
      { keyValue: 3, valueName: '5000万-1亿', minPrice: 5000, maxPrice: 10000 },
      { keyValue: 4, valueName: '1000万-5000万', minPrice: 1000, maxPrice: 5000 },
      { keyValue: 5, valueName: '1000万以下', minPrice: '', maxPrice: 1000 },
      { keyValue: '', valueName: '自定义' }
    ])
    expect(BID_MONEY_DEFAULT).toBe(1)
  })

  it('resolveBidMoneyRange：e-1 作索引；「全部」min/max 为 undefined；「自定义」返回 null 不改动', () => {
    expect(resolveBidMoneyRange(1)).toEqual({ minPrice: undefined, maxPrice: undefined })
    expect(resolveBidMoneyRange(2)).toEqual({ minPrice: 10000, maxPrice: '' })
    expect(resolveBidMoneyRange(3)).toEqual({ minPrice: 5000, maxPrice: 10000 })
    expect(resolveBidMoneyRange(4)).toEqual({ minPrice: 1000, maxPrice: 5000 })
    expect(resolveBidMoneyRange(5)).toEqual({ minPrice: '', maxPrice: 1000 })
    expect(resolveBidMoneyRange('')).toBeNull()
  })
})

describe('g3 paramData 默认值（旧各页 paramData）', () => {
  it('投标项目统计：statType 1 随明细提交，省市/类别/方式默认空串', () => {
    expect(BID_STAT_PARAM_DEFAULTS).toEqual({
      statType: 1,
      pageNo: 1,
      pageSize: 10,
      projectCate: '',
      tenderMethod: '',
      province: '',
      city: ''
    })
  })

  it('中标项目统计：statType 固定 2；初始无 minPrice/maxPrice 键', () => {
    expect(BID_RESULT_STAT_PARAM_DEFAULTS.statType).toBe(2)
    expect('minPrice' in BID_RESULT_STAT_PARAM_DEFAULTS).toBe(false)
    expect('maxPrice' in BID_RESULT_STAT_PARAM_DEFAULTS).toBe(false)
    expect(BID_RESULT_STAT_PARAM_DEFAULTS).toMatchObject({
      isBided: '',
      isProvince: '',
      bidName: '',
      bidedOrg: '',
      bidOpenManName: '',
      pageNo: 1,
      pageSize: 10
    })
  })

  it('保证金支付/返还同构：statType 1 固定值；工程款支付无 statType（五页唯一）', () => {
    expect(DEPOSIT_STAT_PARAM_DEFAULTS).toEqual({
      projectCode: '',
      statType: 1,
      projectName: '',
      applyManName: '',
      pageNo: 1,
      pageSize: 10
    })
    expect('statType' in BID_PAY_STAT_PARAM_DEFAULTS).toBe(false)
    expect(BID_PAY_STAT_PARAM_DEFAULTS).toEqual({ applyManName: '', pageNo: 1, pageSize: 10 })
  })
})

describe('g3 请求参数构造', () => {
  it('buildBidStatParam：筛选 + 分页 + 四件套合并，日期保持原样形态', () => {
    const param = buildBidStatParam(
      { ...BID_STAT_PARAM_DEFAULTS, projectCate: '房建', pageNo: 3 },
      RANGE
    )
    expect(param).toMatchObject({
      statType: 1,
      pageNo: 3,
      pageSize: 10,
      projectCate: '房建',
      tenderMethod: '',
      province: '',
      city: '',
      dateMod: '',
      someYear: ''
    })
    expect(param.startTime).toBe(RANGE.startTime)
    expect(param.endTime).toBe(RANGE.endTime)
  })

  it('buildBidResultStatParam / buildDepositStatParam / buildBidPayStatParam：键集与旧 paramData 一致', () => {
    expect(
      Object.keys(buildBidResultStatParam({ ...BID_RESULT_STAT_PARAM_DEFAULTS }, RANGE)).sort()
    ).toEqual(
      [
        'bidName',
        'bidOpenManName',
        'bidedOrg',
        'dateMod',
        'endTime',
        'isBided',
        'isProvince',
        'pageNo',
        'pageSize',
        'projectCode',
        'someYear',
        'startTime',
        'statType'
      ].sort()
    )
    const depositParam = buildDepositStatParam({ ...DEPOSIT_STAT_PARAM_DEFAULTS }, RANGE)
    expect(depositParam.statType).toBe(1)
    expect(Object.keys(depositParam).sort()).toEqual(
      [
        'applyManName',
        'dateMod',
        'endTime',
        'pageNo',
        'pageSize',
        'projectCode',
        'projectName',
        'someYear',
        'startTime',
        'statType'
      ].sort()
    )
    const bidPayParam = buildBidPayStatParam({ ...BID_PAY_STAT_PARAM_DEFAULTS }, RANGE)
    expect(Object.keys(bidPayParam).sort()).toEqual(
      ['applyManName', 'dateMod', 'endTime', 'pageNo', 'pageSize', 'someYear', 'startTime'].sort()
    )
  })

  it('withStatDetailDates：Date → yyyy-MM-dd；空串 → undefined（JSON 丢键不上送）', () => {
    const raw = {
      ...buildBidPayStatParam({ ...BID_PAY_STAT_PARAM_DEFAULTS }, RANGE),
      applyManName: '张三'
    }
    const detail = withStatDetailDates(raw)
    expect(detail.startTime).toBe('2025-11-01')
    expect(detail.endTime).toBe('2025-11-20')
    expect(detail.applyManName).toBe('张三')

    const emptyRaw = buildBidPayStatParam(
      { ...BID_PAY_STAT_PARAM_DEFAULTS },
      {
        dateMod: '',
        someYear: '',
        startTime: '',
        endTime: ''
      }
    )
    const emptyDetail = withStatDetailDates(emptyRaw)
    expect(emptyDetail.startTime).toBeUndefined()
    expect(emptyDetail.endTime).toBeUndefined()
    // 旧语义：undefined 经 JSON.stringify 后键被丢弃
    expect(JSON.stringify(emptyDetail)).not.toContain('startTime')
  })

  it('withStatTrendDates：Date → ISO 字符串（与 axios JSON 序列化 Date 等价）；空串保持', () => {
    const raw = buildBidStatParam({ ...BID_STAT_PARAM_DEFAULTS }, RANGE)
    const trend = withStatTrendDates(raw)
    expect(trend.startTime).toBe(RANGE.startTime.toISOString())
    expect(trend.endTime).toBe(RANGE.endTime.toISOString())

    const emptyTrend = withStatTrendDates(
      buildBidStatParam(
        { ...BID_STAT_PARAM_DEFAULTS },
        {
          dateMod: '',
          someYear: '',
          startTime: '',
          endTime: ''
        }
      )
    )
    expect(emptyTrend.startTime).toBe('')
    expect(emptyTrend.endTime).toBe('')
  })
})

describe('g3 图表数据装配（statChartAssembly 纯函数组合）', () => {
  it('投标/保证金支付走势：labels 直接取 xAxis，空值不兜底（旧 bid:409、depositPay:366）', () => {
    // Record 形态对齐接口响应（索引签名透传），使 switch 定义宽 string 字段可直接作序列 field
    const items: Array<Record<string, unknown>> = [
      { xAxis: '2025-09', yAxisNum: 2, yAxisCost: 100 },
      { xAxis: '', yAxisNum: 0, yAxisCost: null }
    ]
    const def = resolveStatSwitchDef(BID_TREND_SWITCHES, 2)
    const bar = buildTrendBarInput(items, [{ name: def.name ?? '', field: def.field }])
    expect(bar.labels).toEqual(['2025-09', ''])
    expect(bar.series[0]).toEqual({ name: '项目总造价', data: [100, null] })
  })

  it('中标/保证金返还走势：空 xAxis 兜底「未知」（旧 bidResult:454、depositBack:356）', () => {
    const items = [{ xAxis: '2025-09' }, { xAxis: '' }]
    const backDef = resolveStatSwitchDef(DEPOSIT_BACK_TREND_SWITCHES, 2)
    const bar = buildTrendBarInput(
      items as Array<Record<string, unknown>>,
      [{ name: backDef.name ?? '', field: backDef.field as string }],
      { unknownLabel: TREND_UNKNOWN_LABEL }
    )
    expect(bar.labels).toEqual(['2025-09', '未知'])
    expect(bar.series[0].name).toBe('返还金额')
  })

  it('投标占比：labels 按 statType 取维度字段并兜底「未知」，data 取 num（旧 bid:441-442）', () => {
    const items: Array<Record<string, unknown>> = [
      { projectCateName: '房建', tenderMethodName: '公开招标', num: 3 },
      { projectCateName: '', tenderMethodName: '', num: 1 }
    ]
    const cateDef = resolveStatSwitchDef(BID_STAT_TYPE_SWITCHES, 1)
    const pie = buildStatPieInput(items, cateDef.field, 'num')
    expect(pie.labels).toEqual(['房建', '未知'])
    expect(pie.data).toEqual([3, 1])

    const methodDef = resolveStatSwitchDef(BID_STAT_TYPE_SWITCHES, 2)
    expect(buildStatPieInput(items, methodDef.field, 'num').labels).toEqual(['公开招标', '未知'])
  })

  it('开标人员占比：labels 取 bidOpenManName 兜底「未知」，data 取 num（旧 bidResult:424-425）', () => {
    const items: Array<Record<string, unknown>> = [
      { bidOpenManName: '李四', num: 5 },
      { bidOpenManName: '', num: 2 }
    ]
    const pie = buildStatPieInput(items, 'bidOpenManName', 'num')
    expect(pie.labels).toEqual(['李四', '未知'])
    expect(pie.data).toEqual([5, 2])
  })

  it('保证金支付占比：labels 恒 depositTypeName 兜底，data 按 pieType 切换数值字段（旧 depositPay:398-402）', () => {
    const items: Array<Record<string, unknown>> = [
      { depositTypeName: '投标保证金', times: 4, deposit: 300, transferAmount: 50, bidAmount: 900 },
      { depositTypeName: '', times: 1, deposit: 80, transferAmount: 0, bidAmount: 200 }
    ]
    const pie1 = buildStatPieInput(
      items,
      'depositTypeName',
      resolveStatSwitchDef(DEPOSIT_PAY_PIE_SWITCHES, 1).field
    )
    expect(pie1.labels).toEqual(['投标保证金', '未知'])
    expect(pie1.data).toEqual([4, 1])

    const pie2 = buildStatPieInput(
      items,
      'depositTypeName',
      resolveStatSwitchDef(DEPOSIT_PAY_PIE_SWITCHES, 2).field
    )
    expect(pie2.data).toEqual([300, 80])

    const backPie = buildStatPieInput(
      [{ depositTypeName: '履约保证金', times: 2, backAmount: 120 }] as Array<
        Record<string, unknown>
      >,
      'depositTypeName',
      resolveStatSwitchDef(DEPOSIT_BACK_PIE_SWITCHES, 2).field
    )
    expect(backPie.data).toEqual([120])
  })
})

describe('normalizeBidStatPageNo 页码归一（g3 四页 pageNum 回写空串/有限性守卫）', () => {
  it('合法页码：数字/数字字符串原样，小数向下取整', () => {
    expect(normalizeBidStatPageNo(2)).toBe(2)
    expect(normalizeBidStatPageNo('2')).toBe(2)
    expect(normalizeBidStatPageNo(3.9)).toBe(3)
  })

  it('非法值回落默认 fallback=1：空串/null/undefined/0/负数/Infinity/NaN/非数字串', () => {
    // 后端 Jackson2Object 全局 null→"" 是重点靶心
    expect(normalizeBidStatPageNo('')).toBe(1)
    expect(normalizeBidStatPageNo(null)).toBe(1)
    expect(normalizeBidStatPageNo(undefined)).toBe(1)
    expect(normalizeBidStatPageNo(0)).toBe(1)
    expect(normalizeBidStatPageNo(-2)).toBe(1)
    // Infinity/NaN 必须回落 fallback，不得被 Number 后误判通过
    expect(normalizeBidStatPageNo(Infinity)).toBe(1)
    expect(normalizeBidStatPageNo(NaN)).toBe(1)
    expect(normalizeBidStatPageNo('abc')).toBe(1)
  })

  it('非法值回落自定义 fallback（原 state.pageNo）：Infinity/NaN/空串均不误改当前页码', () => {
    const fallback = 5
    expect(normalizeBidStatPageNo('', fallback)).toBe(fallback)
    expect(normalizeBidStatPageNo(null, fallback)).toBe(fallback)
    expect(normalizeBidStatPageNo(0, fallback)).toBe(fallback)
    expect(normalizeBidStatPageNo(Infinity, fallback)).toBe(fallback)
    expect(normalizeBidStatPageNo(NaN, fallback)).toBe(fallback)
    // 合法值仍按传入值更新，不受 fallback 影响
    expect(normalizeBidStatPageNo('7', fallback)).toBe(7)
    expect(normalizeBidStatPageNo(7, fallback)).toBe(7)
  })
})
