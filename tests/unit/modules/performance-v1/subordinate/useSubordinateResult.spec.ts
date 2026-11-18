/**
 * T-0037 subordinate 组 —— Result 页 composable 单元测试
 * 覆盖：月度取数 string 业务提示分支（toast+canExport=false+统计不清空）、对象分支装配、
 * 年度取数装配（等级行/分数行/序列）、changeDate 未选月份 month=0 怪异行为、
 * 过滤五态（明细态/图表态）、drawAnnual 空且全选重取数、图例勾选与开关取反。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - Result.vue:480-516、:566-614、:617-748、:775-856
 * 依赖说明：无真实后端（D19），vi.mock mock src/api/performance-v1 模块；ElMessage spy。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ElMessage } from 'element-plus'
import { flushPromises } from '@vue/test-utils'
import {
  downloadEmployeeAnnualPerformance,
  downloadEmployeeMonthlyPerformance,
  getEmployeeMonthlyPerformanceByExaminer,
  getEmployeeYearPerformanceByExaminer,
  type MonthlyPerformanceResult
} from '@/api/performance-v1'

vi.mock('@/api/performance-v1', () => ({
  getEmployeeMonthlyPerformanceByExaminer: vi.fn().mockResolvedValue(''),
  getEmployeeYearPerformanceByExaminer: vi.fn().mockResolvedValue([]),
  downloadEmployeeMonthlyPerformance: vi.fn().mockResolvedValue(undefined),
  downloadEmployeeAnnualPerformance: vi.fn().mockResolvedValue(undefined)
}))

import { getGradeMonthCellText } from '@/modules/performance-v1/composables/subordinateResultPure'
import { useSubordinateResult } from '@/modules/performance-v1/composables/useSubordinateResult'

const monthlyMock = vi.mocked(getEmployeeMonthlyPerformanceByExaminer)
const annualMock = vi.mocked(getEmployeeYearPerformanceByExaminer)
const exportMonthlyMock = vi.mocked(downloadEmployeeMonthlyPerformance)
const exportAnnualMock = vi.mocked(downloadEmployeeAnnualPerformance)

/** 月度对象分支 fixture（旧 :633-640 字段） */
function monthlySummary() {
  return {
    avgScore: 85,
    maxScore: 95,
    medianScore: 88,
    minScore: 60,
    staffNumber: 3,
    employeePerformances: [
      { staffName: '张三', orgName: '工程部', stationName: '监理', allScoreTotal: 95 },
      { staffName: '李四', orgName: '工程部', stationName: '监理', allScoreTotal: 60 },
      { staffName: '王五', orgName: '工程部', stationName: '监理', allScoreTotal: '/' }
    ]
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  monthlyMock.mockResolvedValue(monthlySummary() as MonthlyPerformanceResult)
  annualMock.mockResolvedValue([])
  const fakeBlobResult = { blob: new Blob(), filename: 'export.xls' }
  exportMonthlyMock.mockResolvedValue(fakeBlobResult)
  exportAnnualMock.mockResolvedValue(fakeBlobResult)
})

describe('getMonthlyData：月度取数（旧 :617-644）', () => {
  it('对象分支：统计字段回填、monthItemList 装配、monthlyList 为滤 "/" 副本、canExport=true', async () => {
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    expect(monthlyMock).toHaveBeenCalledWith({ year: view.year.value, month: view.month.value })
    expect(view.monthItemList.value).toHaveLength(3)
    expect(view.monthlyList.value.map((i) => i.staffName)).toEqual(['张三', '李四'])
    expect(view.canExport.value).toBe(true)
    expect(view.avgScore.value).toBe('85')
    expect(view.maxScore.value).toBe('95')
    expect(view.minScore.value).toBe('60')
    expect(view.staffNumber.value).toBe('3')
  })

  it('initPage：created 默认当月年月查询（下拉 selectedYear/selectedMonth 仍为空串，怪异行为保留）', async () => {
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    expect(view.selectedYear.value).toBe('')
    expect(view.selectedMonth.value).toBe('')
    const now = new Date()
    expect(view.year.value).toBe(now.getFullYear())
    expect(view.month.value).toBe(now.getMonth() + 1)
  })

  it('string 分支：toast(type warning)、canExport=false、统计值不清空（保留上月陈旧值，旧 :628-631）', async () => {
    const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.warning>
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => fakeMsgHandle)
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    expect(view.avgScore.value).toBe('85')

    monthlyMock.mockResolvedValueOnce('本月绩效尚未开始')
    await view.changeDate()
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('本月绩效尚未开始')
    expect(view.canExport.value).toBe(false)
    expect(view.monthItemList.value).toEqual([])
    expect(view.monthlyList.value).toEqual([])
    // 统计条保留上次值（遗留行为）
    expect(view.avgScore.value).toBe('85')
    warningSpy.mockRestore()
  })

  it('导出：月度 {year, month}、年度 {year}（LI-119 Blob 鉴权下载，参数与旧 :455-478 一致）', async () => {
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    await view.exportMonthlyData()
    await view.exportAnnualData()
    expect(exportMonthlyMock).toHaveBeenCalledWith({
      year: view.year.value,
      month: view.month.value
    })
    expect(exportAnnualMock).toHaveBeenCalledWith({ year: view.year.value })
  })
})

describe('changeDate：年月解析与重查（旧 :520-545）', () => {
  it('选年份未选月份：month=0 发给后端、year 更新（旧怪异行为保留）', async () => {
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    view.selectedYear.value = 2027
    view.selectedMonth.value = ''
    await view.changeDate()
    await flushPromises()
    expect(monthlyMock).toHaveBeenLastCalledWith({ year: 2027, month: 0 })
    expect(view.year.value).toBe(2027)
    expect(view.month.value).toBe(0)
  })

  it("选回「请选择年份」（''）：保持上次年份", async () => {
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    view.selectedYear.value = 2027
    await view.changeDate()
    view.selectedYear.value = ''
    await view.changeDate()
    expect(view.year.value).toBe(2027)
  })
})

describe('getAnnualData：年度取数装配（旧 :668-748）', () => {
  it('等级行走 buildGradeAnnualItem、分数行月份映射+序列、完成后序列直取引用', async () => {
    annualMock.mockResolvedValue([
      {
        staffId: 1,
        staffName: '张三',
        orgName: '工程部',
        stationName: '监理',
        evaluationType: 1,
        disableAssessment: 0,
        monthlyGradeNames: ['', 'A', 'B'],
        monthlyGradeCoefficients: ['', '1.2', '1']
      },
      {
        staffId: 2,
        staffName: '李四',
        orgName: '工程部',
        stationName: '监理',
        evaluationType: 0,
        disableAssessment: 0,
        annualAverageScore: 87.5,
        monthlyScores: [0, 90, 85]
      }
    ])
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    view.isAnnualDateMode.value = true
    view.viewMode.value = 0
    await view.changeDate()
    await flushPromises()

    expect(annualMock).toHaveBeenCalledWith({ year: view.year.value })
    // 等级行：占位去头、等级+系数拼接
    expect(view.annualGradeList.value).toHaveLength(1)
    expect(view.annualGradeList.value[0]).toMatchObject({ January: 'A(1.2)', February: 'B(1)' })
    // 分数行：slice(1) 映射
    expect(view.annualList.value).toHaveLength(1)
    expect(view.annualList.value[0]).toMatchObject({
      January: 90,
      February: 85,
      checked: true,
      annualAverageScore: 87.5
    })
    // 序列装配与直取引用（旧 :717-746）
    expect(view.annualDrawSeries.value).toHaveLength(1)
    expect(view.showAnnualDrawSeries.value).toBe(view.annualDrawSeries.value)
    expect(view.annualDrawSeries.value[0].name).toBe('工程部_监理-李四')
    expect(view.canExport.value).toBe(true)
  })

  it('string 分支：toast 提示且 canExport=false', async () => {
    const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.warning>
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => fakeMsgHandle)
    annualMock.mockResolvedValueOnce('暂无年度数据')
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    view.isAnnualDateMode.value = true
    await view.changeDate()
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('暂无年度数据')
    expect(view.canExport.value).toBe(false)
    expect(view.annualList.value).toEqual([])
    warningSpy.mockRestore()
  })
})

describe('过滤五态（旧 :566-614）', () => {
  async function setupFilledView() {
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    return view
  }

  it('明细态：monthlyList 按五态过滤，showDifference 仅高于/低于为 true', async () => {
    const view = await setupFilledView()
    view.showMaxScore()
    expect(view.monthlyList.value.map((i) => i.staffName)).toEqual(['张三'])
    expect(view.showDifference.value).toBe(false)

    view.showMinScore()
    expect(view.monthlyList.value.map((i) => i.staffName)).toEqual(['李四'])

    view.showAboveAverage()
    expect(view.monthlyList.value.map((i) => i.staffName)).toEqual(['张三'])
    expect(view.showDifference.value).toBe(true)

    view.showBelowAverage()
    expect(view.monthlyList.value.map((i) => i.staffName)).toEqual(['李四'])
    expect(view.showDifference.value).toBe(true)

    view.showAll()
    expect(view.monthlyList.value.map((i) => i.staffName)).toEqual(['张三', '李四'])
    expect(view.showDifference.value).toBe(false)
  })

  it('图表态：设置 monthlyDrawMode 0-4 并重绘柱数据（jsdom 无令牌时柱色为 undefined 回退 echarts 默认）', async () => {
    const view = await setupFilledView()
    view.viewMode.value = 1
    view.showMaxScore()
    expect(view.monthlyDrawMode.value).toBe(1)
    expect(view.monthlyDrawsXAxis.value).toEqual(['张三', '李四'])
    expect(view.monthlyDrawSeries.value).toHaveLength(2)
    expect(view.monthlyDrawSeries.value[0].itemStyle.color).toBeUndefined()
    view.showAll()
    expect(view.monthlyDrawMode.value).toBe(0)
  })
})

describe('drawAnnual / 图例（旧 :490-516、:750-773、:851-856）', () => {
  async function setupAnnualView() {
    annualMock.mockResolvedValue([
      {
        staffId: 2,
        staffName: '李四',
        orgName: '工程部',
        stationName: '监理',
        evaluationType: 0,
        disableAssessment: 0,
        monthlyScores: [0, 90, 85]
      }
    ])
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    view.isAnnualDateMode.value = true
    view.viewMode.value = 0
    await view.changeDate()
    await flushPromises()
    return view
  }

  it('drawAnnual：勾选序列为空且全选时重取年度数据', async () => {
    const view = await setupAnnualView()
    const callsBefore = annualMock.mock.calls.length
    // 模拟序列被清空（如切月度再切回）
    view.showAnnualDrawSeries.value = []
    await view.drawAnnual()
    expect(annualMock.mock.calls.length).toBe(callsBefore + 1)
    expect(view.showAnnualDrawSeries.value).toHaveLength(1)
  })

  it('toggleAllEmployeePerformance：取消全选清空勾选与序列，再全选恢复', async () => {
    const view = await setupAnnualView()
    view.toggleAllEmployeePerformance()
    expect(view.annualListCheckAll.value).toBe(false)
    expect(view.annualList.value[0].checked).toBe(false)
    expect(view.showAnnualDrawSeries.value).toEqual([])

    view.toggleAllEmployeePerformance()
    expect(view.annualListCheckAll.value).toBe(true)
    expect(view.annualList.value[0].checked).toBe(true)
    expect(view.showAnnualDrawSeries.value).toHaveLength(1)
  })

  it('toggleEmployeePerformance：逐个取消置全选框 false；勾选回序列（旧 :509-516）', async () => {
    const view = await setupAnnualView()
    view.toggleEmployeePerformance(view.annualList.value[0])
    expect(view.annualList.value[0].checked).toBe(false)
    expect(view.annualListCheckAll.value).toBe(false)
    expect(view.showAnnualDrawSeries.value).toEqual([])

    view.toggleEmployeePerformance(view.annualList.value[0])
    expect(view.annualList.value[0].checked).toBe(true)
    // 全选框不自动恢复 true（旧行为保留）
    expect(view.annualListCheckAll.value).toBe(false)
    expect(view.showAnnualDrawSeries.value).toHaveLength(1)
  })

  it('checkAnnualDrawShowScore/Name：composable 内取反开关（视图层 @change 造成的二次取反遗留行为另见核对表）', async () => {
    const view = await setupAnnualView()
    expect(view.annualDrawShowScore.value).toBe(false)
    view.checkAnnualDrawShowScore()
    expect(view.annualDrawShowScore.value).toBe(true)
    view.checkAnnualDrawShowScore()
    expect(view.annualDrawShowScore.value).toBe(false)
    view.checkAnnualDrawShowName()
    expect(view.annualDrawShowName.value).toBe(true)
  })

  it('setShowAnnualDrawSeries：label/endLabel show 受开关控制', async () => {
    const view = await setupAnnualView()
    view.checkAnnualDrawShowScore()
    view.checkAnnualDrawShowName()
    await view.drawAnnual()
    expect(view.showAnnualDrawSeries.value[0].label).toMatchObject({ show: true })
    expect(view.showAnnualDrawSeries.value[0].endLabel).toMatchObject({ show: true })
  })
})

describe('changeViewMode / changeDateMode（旧 :547-564、:652-666）', () => {
  it('changeViewMode：切换后 viewMode 更新（月度模式 nextTick 重绘柱数据）', async () => {
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    view.changeViewMode(1)
    await flushPromises()
    expect(view.viewMode.value).toBe(1)
    // 切换触发 nextTick drawMonthly → 柱数据按全量快照装配
    expect(view.monthlyDrawSeries.value).toHaveLength(2)
  })

  it('changeDateMode：月度→年度（明细态触发年度取数）、年度→月度', async () => {
    const view = useSubordinateResult()
    view.initPage()
    await flushPromises()
    view.changeDateMode()
    await flushPromises()
    expect(view.isAnnualDateMode.value).toBe(true)
    expect(annualMock).toHaveBeenCalledTimes(1)
    view.changeDateMode()
    expect(view.isAnnualDateMode.value).toBe(false)
  })
})

describe('getGradeMonthCellText：Jackson2Object 空串防御（null -> ""）', () => {
  it('gradeValue 为空串时正确回退 allScoreTotal；双空串显示 "-"', () => {
    expect(getGradeMonthCellText({ gradeValue: '', allScoreTotal: 2 }, 'gradeName')).toBe('B')
    expect(getGradeMonthCellText({ gradeValue: '', allScoreTotal: '3' }, 'gradeName')).toBe('C')
    expect(getGradeMonthCellText({ gradeValue: '', allScoreTotal: '' }, 'gradeName')).toBe('-')
    expect(getGradeMonthCellText({ gradeValue: null, allScoreTotal: 1 }, 'gradeName')).toBe('A')
    expect(
      getGradeMonthCellText(
        { displayResult: '', gradeName: '', gradeValue: '', allScoreTotal: 4 },
        'gradeName'
      )
    ).toBe('D')
    expect(getGradeMonthCellText({ gradeValue: 2, allScoreTotal: 1 }, 'gradeName')).toBe('B')
  })
})
