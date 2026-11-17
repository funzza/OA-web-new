/**
 * 流程引擎配置（一）纯函数单元测试
 * 覆盖：
 * - isEmptySelectValue（LI-079②：拦截 'null' 字符串占位值）
 * - validateSortValue（复刻旧 required|is_positive|max_length(10) 三段提示）
 * - 四组表单校验（流程类型/模板、流程信息、流程信息模板）
 * - 四个主键编辑态判定（LI-079①：凭 wfCateId 而非 cateModId 判定修改）
 * - buildCateModIds / buildWfModIds（LI-079③：空选拦截与去重拼接）
 * - extractBatchIds（复刻旧 checkBatchOption 空选与启停状态拦截）
 */

import { describe, it, expect } from 'vitest'
import {
  buildCateModIds,
  buildWfModIds,
  extractBatchIds,
  isCateEditMode,
  isCateModEditMode,
  isEmptySelectValue,
  isFlowInfoEditMode,
  isFlowInfoModEditMode,
  normalizeOptionalNumber,
  normalizeOptionalSelectId,
  normalizeSortDefault,
  validateCateForm,
  validateCateModForm,
  validateFlowInfoForm,
  validateFlowInfoModForm,
  validateSortValue
} from '@/modules/flow/fm-config/composables/fmConfigPure'
import {
  createFlowCateForm,
  createFlowCateModForm,
  createFlowInfoForm,
  createFlowInfoModForm
} from '@/modules/flow/fm-config/types'

describe('isEmptySelectValue（LI-079②）', () => {
  it('null / undefined / 空串 / 字面量字符串 null 均判定为未选择', () => {
    expect(isEmptySelectValue(null)).toBe(true)
    expect(isEmptySelectValue(undefined)).toBe(true)
    expect(isEmptySelectValue('')).toBe(true)
    expect(isEmptySelectValue('   ')).toBe(true)
    expect(isEmptySelectValue('null')).toBe(true)
    expect(isEmptySelectValue('NULL')).toBe(false)
  })

  it('有效选中值判定为已选择', () => {
    expect(isEmptySelectValue(0)).toBe(false)
    expect(isEmptySelectValue(1)).toBe(false)
    expect(isEmptySelectValue('1')).toBe(false)
    expect(isEmptySelectValue('abc')).toBe(false)
  })
})

describe('validateSortValue', () => {
  it('空值提示“无效的数字”', () => {
    expect(validateSortValue('').message).toBe('无效的数字')
    expect(validateSortValue(null).message).toBe('无效的数字')
    expect(validateSortValue(undefined).message).toBe('无效的数字')
  })

  it('非数字提示“大于等于0的数字”（复刻旧 is_positive 失败提示）', () => {
    expect(validateSortValue('abc').message).toBe('大于等于0的数字')
  })

  it('负数提示“大于等于0的数字”', () => {
    expect(validateSortValue('-1').message).toBe('大于等于0的数字')
  })

  it('0 与正数通过', () => {
    expect(validateSortValue(0).valid).toBe(true)
    expect(validateSortValue('0').valid).toBe(true)
    expect(validateSortValue(10).valid).toBe(true)
    expect(validateSortValue('1.5').valid).toBe(true)
  })

  it('超过 10 位提示“排序值超出范围”', () => {
    expect(validateSortValue('12345678901').message).toBe('排序值超出范围')
  })
})

describe('validateCateForm / validateCateModForm', () => {
  it('cateName 为空提示“流程类型名称不能为空”', () => {
    const form = createFlowCateForm()
    expect(validateCateForm(form).message).toBe('流程类型名称不能为空')
    const modForm = createFlowCateModForm()
    expect(validateCateModForm(modForm).message).toBe('流程类型名称不能为空')
  })

  it('cateName 非空但排序非法时透传排序提示', () => {
    const form = { ...createFlowCateForm(), cateName: '行政办公', sort: '-5' }
    expect(validateCateForm(form).message).toBe('大于等于0的数字')
    const modForm = { ...createFlowCateModForm(), cateName: '行政办公', sort: '' }
    expect(validateCateModForm(modForm).message).toBe('无效的数字')
  })

  it('合法表单校验通过', () => {
    const form = { ...createFlowCateForm(), cateName: '行政办公', sort: 10 }
    expect(validateCateForm(form).valid).toBe(true)
    const modForm = { ...createFlowCateModForm(), cateName: '行政办公', sort: 0 }
    expect(validateCateModForm(modForm).valid).toBe(true)
  })
})

describe('validateFlowInfoForm（LI-079②）', () => {
  it('wfName 为空提示“流程名称不能为空”', () => {
    const form = createFlowInfoForm()
    expect(validateFlowInfoForm(form).message).toBe('流程名称不能为空')
  })

  it('wfCateId 为 null / 空串 / 字符串 null 均提示“流程类型不能为空”', () => {
    const base = { ...createFlowInfoForm(), wfName: '请假申请' }
    expect(validateFlowInfoForm({ ...base, wfCateId: null }).message).toBe('流程类型不能为空')
    expect(validateFlowInfoForm({ ...base, wfCateId: '' }).message).toBe('流程类型不能为空')
    expect(validateFlowInfoForm({ ...base, wfCateId: 'null' }).message).toBe('流程类型不能为空')
  })

  it('wfCateId 合法且排序合法时通过', () => {
    const form = { ...createFlowInfoForm(), wfName: '请假申请', wfCateId: 3, sort: 10 }
    expect(validateFlowInfoForm(form).valid).toBe(true)
  })
})

describe('validateFlowInfoModForm（LI-079②）', () => {
  it('cateModId 为字符串 null 时提示“业务流程类型不能为空”', () => {
    const form = {
      ...createFlowInfoModForm(),
      wfName: '通用报销',
      wfCode: 'WF001',
      cateModId: 'null',
      baseUrl: '/flow/reimburse'
    }
    expect(validateFlowInfoModForm(form).message).toBe('业务流程类型不能为空')
  })

  it('wfCode 为空提示“业务流程编码不能为空，且全局唯一”', () => {
    const form = { ...createFlowInfoModForm(), wfName: '通用报销', cateModId: 2, baseUrl: '/x' }
    expect(validateFlowInfoModForm(form).message).toBe('业务流程编码不能为空，且全局唯一')
  })

  it('baseUrl 为空提示“web入口URL不能为空”', () => {
    const form = { ...createFlowInfoModForm(), wfName: '通用报销', wfCode: 'WF001', cateModId: 2 }
    expect(validateFlowInfoModForm(form).message).toBe('web入口URL不能为空')
  })

  it('全部必填合法时通过', () => {
    const form = {
      ...createFlowInfoModForm(),
      wfName: '通用报销',
      wfCode: 'WF001',
      cateModId: 2,
      baseUrl: '/flow/reimburse',
      sort: 5
    }
    expect(validateFlowInfoModForm(form).valid).toBe(true)
  })
})

describe('主键编辑态判定（LI-079①）', () => {
  it('流程类型凭 wfCateId 判定，而非 cateModId', () => {
    // 旧实现用 cateModId 判断：从模板库添加回来的分类不带 cateModId 会被误判为新增
    const rowFromLib = { ...createFlowCateForm(), wfCateId: 5, cateModId: '' }
    expect(isCateEditMode(rowFromLib)).toBe(true)
    expect(isCateEditMode({ ...createFlowCateForm(), wfCateId: '' })).toBe(false)
    expect(isCateEditMode({ ...createFlowCateForm(), wfCateId: 0 })).toBe(false)
  })

  it('流程类型模板 / 流程信息 / 流程信息模板各自主键判定', () => {
    expect(isCateModEditMode({ ...createFlowCateModForm(), cateModId: 7 })).toBe(true)
    expect(isCateModEditMode(createFlowCateModForm())).toBe(false)
    expect(isFlowInfoEditMode({ ...createFlowInfoForm(), wfId: 9 })).toBe(true)
    expect(isFlowInfoEditMode(createFlowInfoForm())).toBe(false)
    expect(isFlowInfoModEditMode({ ...createFlowInfoModForm(), wfModId: 11 })).toBe(true)
    expect(isFlowInfoModEditMode(createFlowInfoModForm())).toBe(false)
  })
})

describe('buildCateModIds / buildWfModIds（LI-079③）', () => {
  it('空选返回 ok=false 与拦截提示，且 ids 为空串', () => {
    const cateResult = buildCateModIds([])
    expect(cateResult.ok).toBe(false)
    expect(cateResult.ids).toBe('')
    expect(cateResult.message).toBe('请至少选择一条模板记录')
    const wfResult = buildWfModIds([])
    expect(wfResult.ok).toBe(false)
    expect(wfResult.ids).toBe('')
    expect(wfResult.message).toBe('请至少选择一条模板记录')
  })

  it('按主键去重后逗号拼接', () => {
    expect(buildCateModIds([{ cateModId: 1 }, { cateModId: 1 }, { cateModId: 2 }]).ids).toBe('1,2')
    expect(buildWfModIds([{ wfModId: 11 }, { wfModId: 12 }, { wfModId: 11 }]).ids).toBe('11,12')
  })

  it('跳过空主键项', () => {
    expect(buildCateModIds([{ cateModId: '' }, { cateModId: 3 }]).ids).toBe('3')
    expect(buildWfModIds([{ wfModId: undefined }, { wfModId: 4 }]).ids).toBe('4')
  })
})

describe('extractBatchIds（复刻 checkBatchOption）', () => {
  const rows = [
    { wfCateId: 1, state: 0 },
    { wfCateId: 2, state: 0 }
  ]

  it('空选提示“请选择需要操作的信息！”', () => {
    const result = extractBatchIds([], 'wfCateId', 1)
    expect(result.isOk).toBe(false)
    expect(result.error).toBe('请选择需要操作的信息！')
  })

  it('批量删除正常提取 ID 数组', () => {
    const result = extractBatchIds(rows, 'wfCateId', 1)
    expect(result.isOk).toBe(true)
    expect(result.ids).toEqual([1, 2])
  })

  it('批量启用时存在已启用项提示“不能启用已经启用的信息！”', () => {
    const result = extractBatchIds([{ wfCateId: 1, state: 1 }], 'wfCateId', 2)
    expect(result.isOk).toBe(false)
    expect(result.error).toBe('不能启用已经启用的信息！')
  })

  it('批量停用时存在已停用项提示“不能停用已经停用的信息！”', () => {
    const result = extractBatchIds([{ wfCateId: 1, state: 0 }], 'wfCateId', 3)
    expect(result.isOk).toBe(false)
    expect(result.error).toBe('不能停用已经停用的信息！')
  })

  it('批量启停状态全部匹配时通过', () => {
    expect(extractBatchIds(rows, 'wfCateId', 2).isOk).toBe(true)
    expect(extractBatchIds([{ wfCateId: 1, state: 1 }], 'wfCateId', 3).isOk).toBe(true)
  })
})

describe('空串与默认值归一化（Jackson2Object 空串防御）', () => {
  it('normalizeOptionalNumber 对空串/null/undefined 回退默认枚举值', () => {
    expect(normalizeOptionalNumber('', 1)).toBe(1)
    expect(normalizeOptionalNumber('  ', 2)).toBe(2)
    expect(normalizeOptionalNumber(null, 1)).toBe(1)
    expect(normalizeOptionalNumber(undefined, 1)).toBe(1)
    expect(normalizeOptionalNumber(0, 1)).toBe(0)
    expect(normalizeOptionalNumber('0', 1)).toBe(0)
    expect(normalizeOptionalNumber('1', 0)).toBe(1)
  })

  it('normalizeOptionalSelectId 对空串与字面量 null 归一化为 null', () => {
    expect(normalizeOptionalSelectId('')).toBeNull()
    expect(normalizeOptionalSelectId('null')).toBeNull()
    expect(normalizeOptionalSelectId(undefined)).toBeNull()
    expect(normalizeOptionalSelectId(10)).toBe(10)
  })

  it('normalizeSortDefault 对空串与空值回退默认排序 10', () => {
    expect(normalizeSortDefault('')).toBe(10)
    expect(normalizeSortDefault(null)).toBe(10)
    expect(normalizeSortDefault(undefined)).toBe(10)
    expect(normalizeSortDefault(0)).toBe(0)
    expect(normalizeSortDefault(25)).toBe(25)
  })
})
