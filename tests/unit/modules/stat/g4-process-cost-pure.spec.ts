/**
 * 流程费用组纯函数单元测试（任务卡 T-0036 · g4 组）
 * 覆盖（对照旧源码行为，`文件:行` 相对旧仓 D:/hf-project/oa/frontend/src/views/stat/）：
 * - 组内共享件 processRollbackReportShared：行唯一键、页码归一（履约页 NaN 缺陷回归，
 *   PerformanceOfContract/Index.vue:292-295）、日期控件 v-model 归一
 * - 流程回退/超时孪生页 useProcessRollbackStat：默认参数（processRollback/Index.vue:226-238）、
 *   创建日期常量（:311-319）、起止倒置（:330-348）、导出参数键集（:412-442）、
 *   行跳转地址（:472-496）、是否归档/流程名称列文案（:149-166）
 * - 建造师证照费用 useConstructorLicenceCost：请求体键序与固定值
 *   （constructorLicenceCost/index.vue:189-205）、百分比（:394-398）、日期列（:369-370）、
 *   计费周期/是否列严格数字比较（:132-157）、汇总位（:110-123）
 * - 履约出场费用 usePerformanceOfContract：请求体键序与 cause 动态键
 *   （PerformanceOfContract/Index.vue:35,147-157）
 */

import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  createProcCostRowKey,
  normalizeProcCostPageNo,
  toProcCostDatePickerModel
} from '@/modules/stat/composables/processRollbackReportShared'
import {
  PROC_CREATE_TIME_CUSTOM,
  PROC_CREATE_TIME_OPTIONS,
  PROC_STAT_EXPORT_PERMISSION,
  PROC_STAT_FROM_FLAG,
  buildProcRowDetailPath,
  buildProcStatExportParams,
  checkProcDateRange,
  createProcStatDefaultParam,
  procIsHText,
  procWfNameText
} from '@/modules/stat/composables/useProcessRollbackStat'
import {
  CONSTRUCTOR_COST_ENT_ID,
  CONSTRUCTOR_COST_PAGE_SIZE,
  CONSTRUCTOR_COST_WF_CODE,
  COST_PAY_MODE_OPTIONS,
  COST_YES_NO_OPTIONS,
  buildConstructorCostParam,
  buildCostSummaryItems,
  costPayModeText,
  costStandardText,
  costStandardTone,
  costYesNoText,
  createConstructorCostFilter,
  formatCostDate,
  toCostPercent
} from '@/modules/stat/composables/useConstructorLicenceCost'
import {
  PERFORMANCE_CAUSE_OPTIONS,
  PERFORMANCE_PAGE_SIZE,
  buildPerformanceOfContractParam,
  createPerformanceFilter
} from '@/modules/stat/composables/usePerformanceOfContract'

/** 空时间段四件套（旧 paramData 默认：dateMod/someYear/startTime/endTime 均为 ''） */
const EMPTY_RANGE = { dateMod: '', someYear: '', startTime: '', endTime: '' }

describe('组内共享件 processRollbackReportShared', () => {
  it('createProcCostRowKey：同一行对象键稳定，不同行对象（即使内容相同）键互不相同', () => {
    const rowKey = createProcCostRowKey()
    const rowA = { wfInstId: 1 }
    const rowB = { wfInstId: 1 }
    const keyA = rowKey(rowA)
    expect(rowKey(rowA)).toBe(keyA)
    expect(rowKey(rowB)).not.toBe(keyA)
    // 序号为正整数且递增
    expect(keyA).toBe(1)
    expect(rowKey(rowB)).toBe(2)
  })

  it('createProcCostRowKey：各解析器实例相互独立', () => {
    const first = createProcCostRowKey()
    const second = createProcCostRowKey()
    const row = { idCard: 'x' }
    expect(first(row)).toBe(1)
    expect(second(row)).toBe(1)
  })

  it('normalizeProcCostPageNo：合法页码原样（小数向下取整）', () => {
    expect(normalizeProcCostPageNo(3)).toBe(3)
    expect(normalizeProcCostPageNo('4')).toBe(4)
    expect(normalizeProcCostPageNo(2.9)).toBe(2)
  })

  it('normalizeProcCostPageNo：履约页 NaN 缺陷回归——非法值一律回退第 1 页（g4·G-02）', () => {
    // 旧 Number(this.toPage)，toPage 未声明 → Number(undefined) = NaN
    expect(normalizeProcCostPageNo(Number(undefined))).toBe(1)
    expect(normalizeProcCostPageNo(undefined)).toBe(1)
    expect(normalizeProcCostPageNo(null)).toBe(1)
    expect(normalizeProcCostPageNo('')).toBe(1)
    expect(normalizeProcCostPageNo('abc')).toBe(1)
    expect(normalizeProcCostPageNo(0)).toBe(1)
    expect(normalizeProcCostPageNo(-2)).toBe(1)
    expect(normalizeProcCostPageNo(Infinity)).toBe(1)
    // 自定义回退页
    expect(normalizeProcCostPageNo(NaN, 5)).toBe(5)
  })

  it('toProcCostDatePickerModel：清空（null）归一为空串，字符串与 Date 原样写入', () => {
    const target = ref<string | Date>('2026-01-01')
    const model = toProcCostDatePickerModel(target)
    expect(model.value).toBe('2026-01-01')

    model.value = asDirtyBackendPayload<string>(null)
    expect(target.value).toBe('')

    model.value = '2026-11-11'
    expect(target.value).toBe('2026-11-11')

    const date = new Date(2026, 10, 12)
    model.value = date
    expect(target.value).toBe(date)

    model.value = asDirtyBackendPayload<string>(20261111)
    expect(target.value).toBe('')
  })
})

describe('流程回退/超时孪生页纯函数 useProcessRollbackStat', () => {
  it('createProcStatDefaultParam：与旧 paramData 逐键一致（含冗余 importance、isH:null）', () => {
    const param = createProcStatDefaultParam()
    expect(param).toEqual({
      importance: '',
      beginDate: '',
      endDate: '',
      wfCateId: '',
      wfId: '',
      createTimeType: '',
      isH: null,
      wfTitle: '',
      pageNo: 1,
      pageSize: 10
    })
    // 键序与旧声明序一致
    expect(Object.keys(param)).toEqual([
      'importance',
      'beginDate',
      'endDate',
      'wfCateId',
      'wfId',
      'createTimeType',
      'isH',
      'wfTitle',
      'pageNo',
      'pageSize'
    ])
    // 每次返回全新副本（重置不串改）
    expect(createProcStatDefaultParam()).not.toBe(param)
  })

  it('创建日期下拉常量：7 项，value 为 ""/1-6 数字字面量', () => {
    expect(PROC_CREATE_TIME_OPTIONS.map((item) => item.value)).toEqual(['', 1, 2, 3, 4, 5, 6])
    expect(PROC_CREATE_TIME_OPTIONS.map((item) => item.text)).toEqual([
      '全部',
      '今天',
      '本周',
      '本月',
      '本季度',
      '本年',
      '指定日期范围'
    ])
    expect(PROC_CREATE_TIME_CUSTOM).toBe(6)
  })

  it('孪生页差异常量：fromFlag 回退 5 / 超时 6，权限码两页一致', () => {
    expect(PROC_STAT_FROM_FLAG).toEqual({ rollback: '5', timeout: '6' })
    expect(PROC_STAT_EXPORT_PERMISSION).toBe('process:inst:exportProc')
  })

  it('checkProcDateRange：改开始侧且开始晚于结束 → 清开始并提示', () => {
    expect(checkProcDateRange('beginDate', '2026-11-12', '2026-11-11')).toEqual({
      violated: true,
      clearField: 'beginDate',
      message: '开始时间不能晚于结束时间'
    })
  })

  it('checkProcDateRange：改结束侧且结束早于开始 → 清结束并提示', () => {
    expect(checkProcDateRange('endDate', '2026-11-12', '2026-11-11')).toEqual({
      violated: true,
      clearField: 'endDate',
      message: '结束时间不能早于开始时间'
    })
  })

  it('checkProcDateRange：同日、顺序正确、任一侧为空均不视为倒置', () => {
    expect(checkProcDateRange('beginDate', '2026-11-11', '2026-11-11').violated).toBe(false)
    expect(checkProcDateRange('endDate', '2026-11-10', '2026-11-11').violated).toBe(false)
    expect(checkProcDateRange('beginDate', '2026-11-11', '').violated).toBe(false)
    expect(checkProcDateRange('endDate', '', '2026-11-11').violated).toBe(false)
    // 清空结束侧（'' / null）不误告警（旧空串参与比较的误告警不复刻）
    expect(checkProcDateRange('endDate', '2026-11-11', '').violated).toBe(false)
    expect(checkProcDateRange('endDate', '2026-11-11', null).violated).toBe(false)
    expect(checkProcDateRange('beginDate', undefined, '2026-11-11').violated).toBe(false)
  })

  it('buildProcStatExportParams：键集与旧拼接顺序一致，不含 importance/pageNo/pageSize', () => {
    const exportParams = buildProcStatExportParams({
      ...createProcStatDefaultParam(),
      beginDate: '2026-11-01',
      endDate: '2026-11-11',
      wfCateId: 3,
      wfId: 15,
      createTimeType: 6,
      isH: 1,
      wfTitle: '请假',
      pageNo: 4
    })
    expect(Object.keys(exportParams)).toEqual([
      'beginDate',
      'endDate',
      'wfCateId',
      'wfId',
      'createTimeType',
      'isH',
      'wfTitle'
    ])
    expect(exportParams).toEqual({
      beginDate: '2026-11-01',
      endDate: '2026-11-11',
      wfCateId: 3,
      wfId: 15,
      createTimeType: 6,
      isH: 1,
      wfTitle: '请假'
    })
  })

  it('buildProcStatExportParams：默认态 isH 为 null（下载时键不出现）、空串键保留', () => {
    expect(buildProcStatExportParams(createProcStatDefaultParam())).toEqual({
      beginDate: '',
      endDate: '',
      wfCateId: '',
      wfId: '',
      createTimeType: '',
      isH: null,
      wfTitle: ''
    })
  })

  it('buildProcRowDetailPath：baseUrl 不含 ? 用 ? 拼接六键 query', () => {
    expect(
      buildProcRowDetailPath({
        baseUrl: '/flow/holiday',
        wfInstId: 101,
        procInstId: 202,
        tacheCode: 'audit',
        taskId: 303,
        isH: 1,
        userId: 404
      })
    ).toBe('/flow/holiday?wfInstId=101&procInstId=202&tacheCode=audit&taskId=303&isH=1&userId=404')
  })

  it('buildProcRowDetailPath：baseUrl 已含 ? 改用 & 拼接；假值（含 isH=0）拼空串', () => {
    expect(
      buildProcRowDetailPath({ baseUrl: '/flow/common?wfCode=seal', wfInstId: 7, isH: 0 })
    ).toBe('/flow/common?wfCode=seal&wfInstId=7&procInstId=&tacheCode=&taskId=&isH=&userId=')
  })

  it('buildProcRowDetailPath：baseUrl 缺失返回空串（不跳转）', () => {
    expect(buildProcRowDetailPath({ wfInstId: 1 })).toBe('')
    expect(buildProcRowDetailPath({ baseUrl: '   ' })).toBe('')
  })

  it('procIsHText：宽松等于 1 为已归档，其余未归档', () => {
    expect(procIsHText(1)).toBe('已归档')
    expect(procIsHText('1')).toBe('已归档')
    expect(procIsHText(0)).toBe('未归档')
    expect(procIsHText(null)).toBe('未归档')
    expect(procIsHText(undefined)).toBe('未归档')
  })

  it('procWfNameText：保真渲染 wfTitle（g4·G-01），缺失时回退 wfName', () => {
    expect(procWfNameText({ wfTitle: '张三请假申请', wfName: '请假流程' })).toBe('张三请假申请')
    expect(procWfNameText({ wfName: '请假流程' })).toBe('请假流程')
    expect(procWfNameText({})).toBe('')
  })
})

describe('建造师证照费用统计纯函数 useConstructorLicenceCost', () => {
  it('固定常量与默认筛选项', () => {
    expect(CONSTRUCTOR_COST_ENT_ID).toBe('1')
    expect(CONSTRUCTOR_COST_WF_CODE).toBe('constructorLicenceCost')
    expect(CONSTRUCTOR_COST_PAGE_SIZE).toBe(10)
    // LI-123（T-0044）：默认年统一为当前年，旧 CONSTRUCTOR_COST_DEFAULT_SOME_YEAR=2022 常量已删除，
    // 锁定见 useStatDateRange.spec.ts「缺省默认年跟随系统时钟当前年」
    expect(createConstructorCostFilter()).toEqual({
      cateName: '',
      ownerName: '',
      orgName: '',
      payMode: '',
      isCompany: '',
      addItems: '',
      payOut: ''
    })
  })

  it('下拉常量：计费周期 0月/1年/2三年/3五年；是否类 0是/1否（语义反转原样，g4·G-08）', () => {
    expect(COST_PAY_MODE_OPTIONS).toEqual([
      { text: '请选择', value: '' },
      { text: '月', value: '0' },
      { text: '年', value: '1' },
      { text: '三年', value: '2' },
      { text: '五年', value: '3' }
    ])
    expect(COST_YES_NO_OPTIONS).toEqual([
      { text: '请选择', value: '' },
      { text: '是', value: '0' },
      { text: '否', value: '1' }
    ])
  })

  it('buildConstructorCostParam：默认态与旧 paramData 逐键一致（entId/wfCode 固定值、起止空串）', () => {
    const param = buildConstructorCostParam(createConstructorCostFilter(), EMPTY_RANGE, {
      pageNo: 1,
      pageSize: 10
    })
    expect(param).toEqual({
      pageNo: 1,
      pageSize: 10,
      entId: '1',
      cateName: '',
      ownerName: '',
      orgName: '',
      payMode: '',
      isCompany: '',
      addItems: '',
      payOut: '',
      dateMod: '',
      startTime: '',
      endTime: '',
      someYear: '',
      wfCode: 'constructorLicenceCost'
    })
    // 键序与旧声明序一致（导出为同一对象，URLSearchParams 序列化顺序随之对齐）
    expect(Object.keys(param)).toEqual([
      'pageNo',
      'pageSize',
      'entId',
      'cateName',
      'ownerName',
      'orgName',
      'payMode',
      'isCompany',
      'addItems',
      'payOut',
      'dateMod',
      'startTime',
      'endTime',
      'someYear',
      'wfCode'
    ])
  })

  it('buildConstructorCostParam：筛选值透传，起止日期提交 yyyy-MM-dd 字符串（LI-118①）', () => {
    const param = buildConstructorCostParam(
      {
        cateName: '一级建造师',
        ownerName: '张三',
        orgName: '工程部',
        payMode: '1',
        isCompany: '0',
        addItems: '1',
        payOut: '0'
      },
      { dateMod: '', someYear: '', startTime: '2026-01-05', endTime: new Date(2026, 10, 11) },
      { pageNo: 3, pageSize: 10 }
    )
    expect(param.cateName).toBe('一级建造师')
    expect(param.payMode).toBe('1')
    expect(param.isCompany).toBe('0')
    expect(param.startTime).toBe('2026-01-05')
    expect(param.endTime).toBe('2026-11-11')
    expect(param.pageNo).toBe(3)
  })

  it('buildConstructorCostParam：按年份模式透传 dateMod=365 与 someYear', () => {
    const param = buildConstructorCostParam(
      createConstructorCostFilter(),
      { dateMod: 365, someYear: 2022, startTime: '', endTime: '' },
      { pageNo: 1, pageSize: 10 }
    )
    expect(param.dateMod).toBe(365)
    expect(param.someYear).toBe(2022)
    expect(param.startTime).toBe('')
    expect(param.endTime).toBe('')
  })

  it('toCostPercent：旧 toPercent 逐字等价（×100 保留 1 位小数加 %）', () => {
    expect(toCostPercent(0.856)).toBe('85.6%')
    expect(toCostPercent(1)).toBe('100.0%')
    expect(toCostPercent(0)).toBe('0.0%')
    expect(toCostPercent('0.5')).toBe('50.0%')
    // 旧行为：null*100 = 0；undefined*100 = NaN
    expect(toCostPercent(null)).toBe('0.0%')
    expect(toCostPercent(undefined)).toBe('NaN%')
  })

  it('formatCostDate：字符串日期按旧 util.format 兼容解析输出 yyyy-MM-dd', () => {
    expect(formatCostDate('2024-01-02 10:20:30')).toBe('2024-01-02')
    expect(formatCostDate('2024-03-05T00:00:00')).toBe('2024-03-05')
    expect(formatCostDate('2024-12-31')).toBe('2024-12-31')
  })

  it('formatCostDate：空值/非法值显示空串；数字时间戳容错解析（g4·G-10）', () => {
    expect(formatCostDate('')).toBe('')
    expect(formatCostDate(null)).toBe('')
    expect(formatCostDate(undefined)).toBe('')
    expect(formatCostDate('not-a-date')).toBe('')
    expect(formatCostDate(new Date(2024, 0, 2).getTime())).toBe('2024-01-02')
  })

  it('costPayModeText：严格等于数字 0/1/2/3，字符串与其他值不显示（g4·G-09）', () => {
    expect(costPayModeText(0)).toBe('月')
    expect(costPayModeText(1)).toBe('年')
    expect(costPayModeText(2)).toBe('三年')
    expect(costPayModeText(3)).toBe('五年')
    expect(costPayModeText('0')).toBe('')
    expect(costPayModeText(4)).toBe('')
    expect(costPayModeText(null)).toBe('')
  })

  it('costYesNoText：严格等于数字 0 是 / 1 否', () => {
    expect(costYesNoText(0)).toBe('是')
    expect(costYesNoText(1)).toBe('否')
    expect(costYesNoText('0')).toBe('')
    expect(costYesNoText(undefined)).toBe('')
  })

  it('costStandardTone / costStandardText：标志 0 红、1 灰，其余不渲染', () => {
    expect(costStandardTone(0)).toBe('danger')
    expect(costStandardTone(1)).toBe('muted')
    expect(costStandardTone(2)).toBe('')
    expect(costStandardText(0, 0.8)).toBe('80.0%')
    expect(costStandardText(1, 0.25)).toBe('25.0%')
    expect(costStandardText(null, 0.25)).toBe('')
  })

  it('buildCostSummaryItems：4 个统计位文案与取值，未返回前为空串，空数据 Jackson 空串兜底 0', () => {
    expect(buildCostSummaryItems(null)).toEqual([
      { label: '人数', value: '' },
      { label: '证照数量', value: '' },
      { label: '证照种类', value: '' },
      { label: '累计审批费用', value: '' }
    ])
    expect(buildCostSummaryItems({ numPeople: 0, numLicence: 0, numCate: 0, numCost: '' })).toEqual(
      [
        { label: '人数', value: 0 },
        { label: '证照数量', value: 0 },
        { label: '证照种类', value: 0 },
        { label: '累计审批费用', value: 0 }
      ]
    )
    expect(
      buildCostSummaryItems({ numPeople: 12, numLicence: 30, numCate: 5, numCost: '8800.50' })
    ).toEqual([
      { label: '人数', value: 12 },
      { label: '证照数量', value: 30 },
      { label: '证照种类', value: 5 },
      { label: '累计审批费用', value: '8800.50' }
    ])
  })
})

describe('履约出场费用统计纯函数 usePerformanceOfContract', () => {
  it('固定常量与默认筛选项（cause 未选为 undefined）', () => {
    expect(PERFORMANCE_PAGE_SIZE).toBe(10)
    // LI-123（T-0044）：默认年统一为当前年，旧 PERFORMANCE_DEFAULT_SOME_YEAR=2022 常量已删除，
    // 锁定见 useStatDateRange.spec.ts「缺省默认年跟随系统时钟当前年」
    const filter = createPerformanceFilter()
    expect(filter).toEqual({ applyManName: '', orgName: '', projectName: '', cause: undefined })
    expect(filter.cause).toBeUndefined()
  })

  it('事由下拉常量：请选择/约谈法定代表人/配合项目部履约检查/项目开销户及办理分公司', () => {
    expect(PERFORMANCE_CAUSE_OPTIONS).toEqual([
      { text: '请选择', value: '' },
      { text: '约谈法定代表人', value: '0' },
      { text: '配合项目部履约检查', value: '1' },
      { text: '项目开销户及办理分公司', value: '2' }
    ])
  })

  it('buildPerformanceOfContractParam：默认态与旧 paramData 逐键一致，无 cause/entId/wfCode 键', () => {
    const param = buildPerformanceOfContractParam(createPerformanceFilter(), EMPTY_RANGE, {
      pageNo: 1,
      pageSize: 10
    })
    expect(param).toEqual({
      pageNo: 1,
      pageSize: 10,
      applyManName: '',
      orgName: '',
      projectName: '',
      dateMod: '',
      startTime: '',
      endTime: '',
      someYear: ''
    })
    expect(Object.keys(param)).toEqual([
      'pageNo',
      'pageSize',
      'applyManName',
      'orgName',
      'projectName',
      'dateMod',
      'startTime',
      'endTime',
      'someYear'
    ])
    expect('cause' in param).toBe(false)
    expect('entId' in param).toBe(false)
    expect('wfCode' in param).toBe(false)
  })

  it('buildPerformanceOfContractParam：选过事由后 cause 追加在末尾（g4·G-11）', () => {
    const param = buildPerformanceOfContractParam(
      { applyManName: '李四', orgName: '', projectName: '某项目', cause: '1' },
      EMPTY_RANGE,
      { pageNo: 2, pageSize: 10 }
    )
    expect(param.cause).toBe('1')
    expect(Object.keys(param).at(-1)).toBe('cause')
    expect(param.applyManName).toBe('李四')
    expect(param.projectName).toBe('某项目')
    expect(param.pageNo).toBe(2)
  })

  it('buildPerformanceOfContractParam：选回「请选择」后 cause 以空串随请求提交', () => {
    const param = buildPerformanceOfContractParam(
      { applyManName: '', orgName: '', projectName: '', cause: '' },
      EMPTY_RANGE,
      { pageNo: 1, pageSize: 10 }
    )
    expect('cause' in param).toBe(true)
    expect(param.cause).toBe('')
  })

  it('buildPerformanceOfContractParam：起止日期提交 yyyy-MM-dd，按年份模式透传 someYear', () => {
    const ranged = buildPerformanceOfContractParam(
      createPerformanceFilter(),
      { dateMod: '', someYear: '', startTime: new Date(2026, 0, 9), endTime: '2026-02-01' },
      { pageNo: 1, pageSize: 10 }
    )
    expect(ranged.startTime).toBe('2026-01-09')
    expect(ranged.endTime).toBe('2026-02-01')

    const byYear = buildPerformanceOfContractParam(
      createPerformanceFilter(),
      { dateMod: 365, someYear: 2022, startTime: '', endTime: '' },
      { pageNo: 1, pageSize: 10 }
    )
    expect(byYear.dateMod).toBe(365)
    expect(byYear.someYear).toBe(2022)
  })
})
