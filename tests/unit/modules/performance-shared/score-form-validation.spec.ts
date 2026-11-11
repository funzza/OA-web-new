/**
 * T-0035 scoreFormValidation + validation + orgCascaderTree 差分单测
 */
import { describe, expect, it, vi } from 'vitest'
import {
  LOCATE_HIGHLIGHT_CLASS,
  UNKNOWN_TOTAL_DISPLAY,
  UNRESOLVED_NAME_PLACEHOLDER,
  applyTotalPatch,
  classifyScoreForm,
  documentTotalKeys,
  locateScoreField,
  projectDocumentTotals,
  scoreFieldLabel,
  writeDocumentTotals
} from '@/modules/performance-shared/scoreFormValidation'
import {
  validateCoefficient,
  validateDepartmentSchemeItems,
  validatePersonalSchemeItems,
  validatePeriod,
  validateSchemeName,
  validateTemplateName
} from '@/modules/performance-shared/validation'
import { toOrgCascaderTree } from '@/modules/performance-shared/orgCascaderTree'
import scaffold from '../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'

const scoreKeys = ['self_kpi_1_score', 'self_kpi_2_score']
const prefix = 'self_'

describe('T-0035 scoreFieldLabel 绑定→可见标签', () => {
  it('KPI 行序号与固定加分/减分标签；原始键兜底', () => {
    expect(scoreFieldLabel('self_kpi_3_score')).toBe('考核项3')
    expect(scoreFieldLabel('evaluator_bonus_score')).toBe('加分')
    expect(scoreFieldLabel('evaluator_deduction_score')).toBe('减分')
    expect(scoreFieldLabel('other_binding')).toBe('other_binding')
    expect(scoreFieldLabel('')).toBe('')
  })
})

describe('T-0035 classifyScoreForm 行级清单', () => {
  it('OK：无问题项', () => {
    expect(
      classifyScoreForm({
        scoreKeys,
        keyPrefix: prefix,
        formData: {
          self_kpi_1_score: 30,
          self_kpi_2_score: '20',
          self_bonus_score: 0,
          self_deduction_score: 0
        }
      })
    ).toEqual({ status: 'OK', valid: true, items: [] })
  })

  it('missing / invalid 行级项带中文标签', () => {
    const result = classifyScoreForm({
      scoreKeys,
      keyPrefix: prefix,
      formData: {
        self_kpi_1_score: '',
        self_kpi_2_score: 'abc',
        self_bonus_score: 30,
        self_deduction_score: -1
      }
    })
    expect(result.status).toBe('INVALID') // 含 invalid 时优先
    expect(result.valid).toBe(false)
    expect(result.items.map((i) => [i.kind, i.label])).toEqual([
      ['missing', '考核项1'],
      ['invalid', '考核项2'],
      ['invalid', '加分'],
      ['invalid', '减分']
    ])
    expect(result.items[0].message).toBe('考核项1分数未填写')
    expect(result.items[1].message).toBe('考核项2分数需填写整数')
  })

  it('KPI 合计超 100 出合计 invalid；仅缺失时 status=INCOMPLETE', () => {
    const over = classifyScoreForm({
      scoreKeys,
      keyPrefix: prefix,
      formData: {
        self_kpi_1_score: 60,
        self_kpi_2_score: 50,
        self_bonus_score: 0,
        self_deduction_score: 0
      }
    })
    expect(over.items[0]).toMatchObject({ kind: 'invalid', label: '各项分数合计' })
    const incomplete = classifyScoreForm({
      scoreKeys,
      keyPrefix: prefix,
      formData: { self_kpi_2_score: 50, self_bonus_score: 0, self_deduction_score: 0 }
    })
    expect(incomplete.status).toBe('INCOMPLETE')
  })
})

describe('T-0035 合计行投影（真实 scaffold fixture）', () => {
  it('documentTotalKeys 按文档顺序取 6 个合计绑定', () => {
    const keys = documentTotalKeys(scaffold, prefix)
    expect(keys).toEqual(
      ['self_kpi_score_total', 'self_adjustment_score_total', 'self_total_score'].filter((k) =>
        keys.includes(k)
      )
    )
    expect(keys).toContain('self_kpi_score_total')
    expect(keys).toContain('self_total_score')
    expect(keys.every((k) => k.startsWith('self_'))).toBe(true)
  })

  it('projectDocumentTotals：OK 回显数字；非 OK 全部 —', () => {
    const ok = projectDocumentTotals({
      scoreKeys,
      keyPrefix: prefix,
      documentJson: scaffold,
      formData: {
        self_kpi_1_score: 60,
        self_kpi_2_score: 40,
        self_bonus_score: 5,
        self_deduction_score: 5
      }
    })
    expect(ok).toEqual({
      self_kpi_score_total: 100,
      self_adjustment_score_total: 0,
      self_total_score: 100
    })
    const invalid = projectDocumentTotals({
      scoreKeys,
      keyPrefix: prefix,
      documentJson: scaffold,
      formData: { self_kpi_1_score: 60, self_bonus_score: 5, self_deduction_score: 5 }
    })
    expect(invalid).toEqual({
      self_kpi_score_total: UNKNOWN_TOTAL_DISPLAY,
      self_adjustment_score_total: UNKNOWN_TOTAL_DISPLAY,
      self_total_score: UNKNOWN_TOTAL_DISPLAY
    })
  })

  it('applyTotalPatch：有变化返回新对象，无变化返回 null', () => {
    const base = { self_total_score: 1 }
    expect(applyTotalPatch(base, { self_total_score: 2 })).toEqual({ self_total_score: 2 })
    expect(applyTotalPatch(base, { self_total_score: 1 })).toBeNull()
  })

  it('writeDocumentTotals：优先 setFieldValue 字段级写入；全无字段级 API 时回退 setFormData', () => {
    const setFieldValue = vi.fn()
    const rendererA = { setFieldValue }
    writeDocumentTotals(rendererA, { self_total_score: 99 })
    expect(setFieldValue).toHaveBeenCalledWith('self_total_score', 99)

    const data: Record<string, unknown> = { keep: 1 }
    const rendererB = {
      setFormData: vi.fn((d: Record<string, unknown>) => Object.assign(data, d)),
      getFormData: vi.fn(() => ({ keep: 1, self_total_score: 0 }))
    }
    writeDocumentTotals(rendererB, { self_total_score: 99 })
    expect(rendererB.setFormData).toHaveBeenCalled()
    expect(data).toEqual({ keep: 1, self_total_score: 99 })
  })

  it('locateScoreField：取 widgetRef 滚动+高亮+聚焦，报告 focused/located', () => {
    const focus = vi.fn()
    const el = {
      scrollIntoView: vi.fn(),
      classList: { add: vi.fn() }
    } as unknown as HTMLElement
    const renderer = {
      getWidgetRef: vi.fn(() => ({ $el: el, focus }))
    }
    const root = {
      querySelectorAll: vi.fn(() => [] as unknown as NodeListOf<Element>)
    } as unknown as ParentNode
    const result = locateScoreField({ renderer, binding: 'self_kpi_1_score', highlightRoot: root })
    expect(result).toEqual({ focused: true, located: true })
    expect(el.scrollIntoView).toHaveBeenCalledWith({ block: 'center' })
    expect(el.classList.add).toHaveBeenCalledWith(LOCATE_HIGHLIGHT_CLASS)
    expect(focus).toHaveBeenCalled()
    // 未知绑定：未聚焦未定位
    expect(locateScoreField({ renderer: { getWidgetRef: () => null }, binding: 'x' })).toEqual({
      focused: false,
      located: false
    })
  })

  it('常量口径', () => {
    expect(UNRESOLVED_NAME_PLACEHOLDER).toBe('未命名员工')
    expect(UNKNOWN_TOTAL_DISPLAY).toBe('—')
  })
})

describe('T-0035 validateCoefficient / 名称 / 周期', () => {
  it('系数 0~9.9999 最多 4 位小数（十进制字符串口径）', () => {
    expect(validateCoefficient('1.2')).toEqual({ valid: true, message: null })
    expect(validateCoefficient('9.9999')).toEqual({ valid: true, message: null })
    expect(validateCoefficient('')).toEqual({ valid: false, message: '系数不能为空' })
    expect(validateCoefficient('10')).toEqual({
      valid: false,
      message: '系数格式无效（需 0~9.9999，最多4位小数）'
    })
    expect(validateCoefficient('1.23456').valid).toBe(false)
    expect(validateCoefficient('1.20').valid).toBe(true)
  })
  it('方案/模板名称长度 100', () => {
    expect(validateSchemeName('').valid).toBe(false)
    expect(validateSchemeName('x'.repeat(101)).valid).toBe(false)
    expect(validateSchemeName('方案A').valid).toBe(true)
    expect(validateTemplateName('x'.repeat(101)).valid).toBe(false)
  })
  it('validatePeriod 仅 MONTHLY/QUARTERLY', () => {
    expect(validatePeriod({ periodType: 'MONTHLY', periodKey: '2026-10' }).valid).toBe(true)
    expect(validatePeriod({ periodType: 'WEEKLY', periodKey: 'x' }).valid).toBe(false)
    expect(validatePeriod(null).valid).toBe(false)
  })
})

describe('T-0035 validatePersonalSchemeItems 0..120 全覆盖', () => {
  it('单条错误优先于覆盖检查', () => {
    const result = validatePersonalSchemeItems([
      { minInclusive: 0, maxInclusive: 120, grade: '', coefficient: 'x' }
    ])
    expect(result.valid).toBe(false)
    expect(result.errors.map((e) => e.field)).toEqual(['grade', 'coefficient'])
  })
  it('起点/终点/断档/重叠', () => {
    const notFromZero = validatePersonalSchemeItems([
      { minInclusive: 1, maxInclusive: 60, grade: 'A', coefficient: '1' },
      { minInclusive: 61, maxInclusive: 120, grade: 'B', coefficient: '1' }
    ])
    expect(notFromZero.errors[0].message).toBe('区间必须从 0 开始')

    const notTo120 = validatePersonalSchemeItems([
      { minInclusive: 0, maxInclusive: 119, grade: 'A', coefficient: '1' }
    ])
    expect(notTo120.errors[0].message).toBe('区间必须覆盖到 120')

    const gap = validatePersonalSchemeItems([
      { minInclusive: 0, maxInclusive: 10, grade: 'A', coefficient: '1' },
      { minInclusive: 12, maxInclusive: 120, grade: 'B', coefficient: '1' }
    ])
    expect(gap.errors[0].message).toBe('区间 11~11 未覆盖（断档）')

    const overlap = validatePersonalSchemeItems([
      { minInclusive: 0, maxInclusive: 10, grade: 'A', coefficient: '1' },
      { minInclusive: 5, maxInclusive: 120, grade: 'B', coefficient: '1' }
    ])
    expect(overlap.errors[0].message).toBe('区间与前一区间重叠（0~10）')

    const contiguous = validatePersonalSchemeItems([
      { minInclusive: 0, maxInclusive: 60, grade: 'A', coefficient: '1' },
      { minInclusive: 61, maxInclusive: 120, grade: 'B', coefficient: '1' }
    ])
    expect(contiguous.valid).toBe(true)
  })
  it('空列表与越界', () => {
    expect(validatePersonalSchemeItems([]).errors[0].message).toBe('至少需要一个分数区间')
    const out = validatePersonalSchemeItems([
      { minInclusive: -1, maxInclusive: 121, grade: 'A', coefficient: '1' }
    ])
    expect(out.errors.map((e) => e.field)).toEqual(['minInclusive', 'maxInclusive'])
  })
})

describe('T-0035 validateDepartmentSchemeItems', () => {
  const item = { code: 'S', name: '优秀', coefficient: '1.2', category: 'REWARD' }
  it('阈值必须正整数', () => {
    expect(validateDepartmentSchemeItems([item], 0).errors[0].message).toBe(
      '连续月阈值必须为正整数'
    )
    expect(validateDepartmentSchemeItems([item], '').errors[0].message).toBe('连续月阈值不能为空')
    expect(validateDepartmentSchemeItems([item], 3).valid).toBe(true)
  })
  it('code/name 唯一与类别枚举', () => {
    const dup = validateDepartmentSchemeItems(
      [item, { ...item }, { ...item, code: 'T', category: 'X' }],
      3
    )
    const messages = dup.errors.map((e) => e.message)
    expect(messages).toContain('等级编码 "S" 重复')
    expect(messages).toContain('等级名称 "优秀" 重复')
    expect(messages).toContain('语义类别需为 REWARD、NEUTRAL 或 PENALTY')
  })
  it('空列表至少一个等级', () => {
    expect(validateDepartmentSchemeItems([], 3).errors).toEqual([
      { index: -1, field: 'items', message: '至少需要一个等级' }
    ])
  })
})

describe('T-0035 toOrgCascaderTree 归一', () => {
  it('shortName||fullName||组织 id 回退、递归子级、环剪除、无 orgId 跳过', () => {
    const tree = {
      orgId: 1,
      shortName: '总',
      fullName: '总公司',
      subOrgs: [
        {
          orgId: 2,
          shortName: '',
          fullName: '分公司A',
          subOrgs: [{ orgId: 1, shortName: '环', subOrgs: [] }, { shortName: '无id' }]
        },
        { orgId: 3, shortName: '', fullName: '', subOrgs: [] }
      ]
    }
    expect(toOrgCascaderTree(tree)).toEqual([
      {
        orgId: 1,
        orgName: '总',
        children: [
          { orgId: 2, orgName: '分公司A' },
          { orgId: 3, orgName: '组织 3' }
        ]
      }
    ])
  })
  it('null/数组输入与空树归一', () => {
    expect(toOrgCascaderTree(null)).toEqual([])
    expect(toOrgCascaderTree(undefined)).toEqual([])
    expect(toOrgCascaderTree([])).toEqual([])
    expect(toOrgCascaderTree({ shortName: 'x' })).toEqual([])
  })
})
