/**
 * T-0032 在建项目核心纯函数单元测试
 * 覆盖：模式判定、查询构建、状态/省内外、地址拼接、表单校验、人员/价格校验、
 * 产值合计与开累比例、其他项目类别拆分回填、分页归一、查询缓存读写。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { swStorage } from '@/core/storage'
import type { ProjectOutputRow } from '@/api/project/coreTypes'
import {
  buildProjectListQuery,
  calcOutputPercent,
  composeProjectCate,
  createProjectFormModel,
  createProjectListFilter,
  formatDateValue,
  formatMonthValue,
  getContractBigCategoryName,
  getProjectStateName,
  getProvinceScopeLabel,
  isPositiveNumber,
  joinRegionName,
  normalizePageResult,
  readProjectPageCache,
  readProjectQueryCache,
  resolveProjectListMode,
  splitProjectCate,
  sumOutputField,
  validateProjectForm,
  validateProjectPersonRows,
  validateProjectPriceRows,
  writeProjectPageCache,
  writeProjectQueryCache
} from '@/modules/project-core/composables/useProjectCorePure'

beforeEach(() => {
  swStorage.clearOwnPrefix()
})

describe('项目列表模式判定', () => {
  it('query.type 优先', () => {
    expect(resolveProjectListMode('2', '/project/index')).toBe('2')
    expect(resolveProjectListMode('1', '/project/maintain')).toBe('1')
  })

  it('无 query 时按路径兜底（修复旧 Index.vue:446-448 缺陷）', () => {
    expect(resolveProjectListMode(undefined, '/project/maintain')).toBe('2')
    expect(resolveProjectListMode('', '/project/maintain/')).toBe('2')
    expect(resolveProjectListMode(undefined, '/project/index')).toBe('1')
    expect(resolveProjectListMode(undefined, '/project')).toBe('1')
  })
})

describe('列表查询构建与字典映射', () => {
  it('projectCates 拼接、中标年去年份、日期格式化、分页归一', () => {
    const filter = createProjectListFilter()
    filter.projectName = '测试项目'
    filter.bidDate = '2024年'
    filter.startTime = '2024/1/2'
    filter.endTime = '2024-02-03'
    filter.pageNo = 3
    const query = buildProjectListQuery(filter, ['A01', 'B02'])
    expect(query.projectName).toBe('测试项目')
    expect(query.projectCates).toBe('A01,B02')
    expect(query.bidDate).toBe('2024')
    expect(query.startTime).toBe('2024-01-02')
    expect(query.endTime).toBe('2024-02-03')
    expect(query.pageNo).toBe(3)
  })

  it('工程状态/省内外/地区/合同大类名称', () => {
    expect(getProjectStateName(1)).toBe('在建')
    expect(getProjectStateName('2')).toBe('完工')
    expect(getProjectStateName('3')).toBe('竣工')
    expect(getProjectStateName('')).toBe('')
    expect(getProvinceScopeLabel('1')).toBe('省内')
    expect(getProvinceScopeLabel('0')).toBe('省外')
    expect(joinRegionName('浙江省', '杭州市')).toBe('浙江省杭州市')
    expect(getContractBigCategoryName('3')).toBe('机械费')
  })

  it('日期/月份归一', () => {
    expect(formatDateValue('2024/1/2')).toBe('2024-01-02')
    expect(formatDateValue(new Date(2024, 0, 2))).toBe('2024-01-02')
    expect(formatMonthValue('2024-03-15')).toBe('2024-03')
    expect(formatDateValue('')).toBe('')
  })
})

describe('项目登记表单校验', () => {
  function validForm() {
    const form = createProjectFormModel()
    Object.assign(form, {
      projectName: '测试项目',
      province: '330000',
      city: '330100',
      bidDate: '2024-01-01',
      bidPrice: '1000',
      period: '365',
      qualityRequire: '1',
      projectCate: 'A01',
      manager: '张三',
      engineer: '李四',
      openDate: '2024-01-02',
      projectState: '1',
      developer: '建设单位',
      projectContents: '工程内容',
      contractor: '王五',
      contractorPhone: '13800138000',
      contractPrice: '900',
      contractPeriod: '365'
    })
    return form
  }

  it('完整表单通过', () => {
    expect(validateProjectForm(validForm())).toEqual({ valid: true, message: '' })
  })

  it('必填项按旧 Edit.vue 顺序返回首个错误', () => {
    const form = validForm()
    form.projectName = ''
    expect(validateProjectForm(form)).toMatchObject({
      valid: false,
      message: '项目名称不能为空',
      field: 'projectName'
    })
    form.projectName = '测试项目'
    form.bidPrice = ''
    expect(validateProjectForm(form).message).toBe('中标价格不能为空')
    form.bidPrice = '-1'
    expect(validateProjectForm(form).message).toBe('中标价格不可为负')
  })

  it('非负数校验空值放行、负数拒绝', () => {
    expect(isPositiveNumber('')).toBe(true)
    expect(isPositiveNumber('0')).toBe(true)
    expect(isPositiveNumber('-0.1')).toBe(false)
    expect(isPositiveNumber('abc')).toBe(false)
  })

  it('派驻人员与价格变更校验', () => {
    expect(validateProjectPersonRows([{ personName: '', relaPhone: '' }])).toEqual({
      valid: false,
      message: '请填写派驻人员！'
    })
    expect(validateProjectPersonRows([{ personName: '张三', relaPhone: '123' }])).toEqual({
      valid: false,
      message: '公司派驻管理人员的联系电话不正确！'
    })
    expect(validateProjectPersonRows([{ personName: '张三', relaPhone: '13800138000' }])).toEqual({
      valid: true,
      message: ''
    })
    expect(
      validateProjectPriceRows([{ changeTime: '', changeReason: '原因', changePrice: '1' }])
    ).toEqual({ valid: false, message: '变更时间、变更原因、变更费用请填写完整！' })
    expect(
      validateProjectPriceRows([
        { changeTime: '2024-01-01', changeReason: '原因', changePrice: '1' }
      ])
    ).toEqual({ valid: true, message: '' })
  })
})

describe('产值合计与开累比例', () => {
  it('产值/计量/支付累加保留两位（泛型 sumOutputField + ProjectOutputRow 键）', () => {
    const rows: ProjectOutputRow[] = [
      { outputMonth: '2024-01', output: '10.1', metering: '5', realRojectfunds: '1' },
      { outputMonth: '2024-02', output: '20', metering: '6.25', realRojectfunds: '2' }
    ]
    expect(sumOutputField(rows, 'output')).toBe('30.10')
    expect(sumOutputField(rows, 'metering')).toBe('11.25')
    expect(sumOutputField(rows, 'realRojectfunds')).toBe('3.00')
    expect(sumOutputField<ProjectOutputRow>([], 'output')).toBe('0.00')
  })

  it('空串与 null 不误算为 0（Jackson2Object null->"" 防御）', () => {
    const rows: Array<{ output: string | number | null }> = [
      { output: '' },
      { output: null },
      { output: '5.5' },
      { output: 2 }
    ]
    expect(sumOutputField(rows, 'output')).toBe('7.50')
  })

  it('开累比例按旧 /100 口径，bidPrice 为 0 防 NaN', () => {
    expect(calcOutputPercent(100, 100)).toBe('0.01%')
    expect(calcOutputPercent(1000000, 1000)).toBe('10.00%')
    expect(calcOutputPercent(0, 100)).toBe('0.00%')
    expect(calcOutputPercent(100, 0)).toBe('0.00%')
    expect(calcOutputPercent('', '')).toBe('0.00%')
  })
})

describe('项目登记默认表单', () => {
  it('9 个费用/保证金字段默认 0，其余字段默认空串', () => {
    const form = createProjectFormModel()
    for (const key of [
      'qualiManageRate',
      'qualiManageFee',
      'externalFee',
      'paidFee',
      'bidBond',
      'performanceDeposit',
      'wageDeposit',
      'rightsDeposit',
      'bankGuarantee'
    ] as const) {
      expect(form[key]).toBe('0')
    }
    expect(form.projectName).toBe('')
    expect(form.bidPrice).toBe('')
    expect(form.manageRate).toBe('')
    expect(form.partnerPrincipal).toBe('')
  })
})

describe('其他项目类别拆分与回填', () => {
  it('无 | 原样返回', () => {
    expect(splitProjectCate('A01')).toEqual({ base: 'A01', other: '', isOther: false })
  })
  it('有 | 拆出基础值与自定义值', () => {
    expect(splitProjectCate('A01|其他类别')).toEqual({
      base: 'A01',
      other: '其他类别',
      isOther: true
    })
    expect(composeProjectCate('A01', '其他类别')).toBe('A01|其他类别')
    expect(composeProjectCate('A01', '')).toBe('A01')
  })
})

describe('分页归一与查询缓存', () => {
  it('兼容 pageInfo 包装与裸 PageHelper 结构', () => {
    expect(
      normalizePageResult({ pageInfo: { list: [1], total: 11, pageNo: 2, pageSize: 10 } })
    ).toEqual({ list: [1], total: 11, pageNo: 2, pageSize: 10, pages: 2 })
    expect(normalizePageResult({ list: [], total: 0, pageNum: 3, pageSize: 5 })).toMatchObject({
      total: 0,
      pageNo: 3,
      pageSize: 5,
      pages: 0
    })
    expect(normalizePageResult(null)).toEqual({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
  })

  it('Jackson2Object null->""：total/pageNo/pageSize 空串显式回落，严禁空串被算成 0', () => {
    expect(
      normalizePageResult({ list: ['a'], total: '', pageNo: '', pageNum: 2, pageSize: '' })
    ).toEqual({ list: ['a'], total: 1, pageNo: 2, pageSize: 10, pages: 1 })
  })

  it('pageNo 正常数字不被空串回归误伤', () => {
    expect(normalizePageResult({ list: [1, 2], total: 2, pageNo: 3, pageSize: 20 })).toEqual({
      list: [1, 2],
      total: 2,
      pageNo: 3,
      pageSize: 20,
      pages: 1
    })
  })

  it('查询参数与列表数据缓存按 project${type} 键读写', () => {
    writeProjectQueryCache('2', { projectName: 'A', pageNo: 1 })
    writeProjectQueryCache('2', { pageNo: 2 })
    expect(readProjectQueryCache('2')).toEqual({ projectName: 'A', pageNo: 2 })
    writeProjectPageCache('2', { list: [], total: 0, pageNo: 2, pageSize: 10, pages: 0 })
    expect(readProjectPageCache('2')).toMatchObject({ pageNo: 2 })
    expect(readProjectPageCache('1')).toBeNull()
  })
})
