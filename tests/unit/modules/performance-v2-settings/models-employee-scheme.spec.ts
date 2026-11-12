/**
 * T-0038 员工/方案域模型与共享件单测
 *
 * 对照旧文件（只读参照 76d3468 基准）：
 * - src/views/performance/v2/employees/employeeConfigModel.js（校验/载荷/展示）
 * - src/views/performance/v2/employees/templateSchemeOptions.js（选项状态机哨兵）
 * - src/views/performance/v2/schemes/PersonalSchemes.vue :431-538（生命周期提交与错误分流）
 * - src/views/performance/v2/employees/EmployeeConfigEditor.vue :1133-1169/:827-857（分页选项加载）
 *
 * 后端未启动（D19）：api 一律 vi.fn 注入，不依赖真实网络。
 */
import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import {
  buildBatchPayload,
  buildConfigPayload,
  validateDepartmentImpact,
  validateEmployeeConfig,
  validateEvaluators
} from '@/modules/performance-v2-settings/models/employee-config-validation'
import {
  bindingCellText,
  cycleTypeLabel,
  employeeConfigFailureText,
  EMPLOYEE_CONFIG_STAFF_UNUSABLE_MESSAGE,
  evaluatorNamesText,
  formatMissingRequirements,
  parseReadiness,
  resolveBoundTemplateEntry,
  resolveBoundTemplateIdentity,
  resolveBoundTemplateRootIdentity,
  resolveEvaluatorDisplayName,
  resolveOrgDisplayName,
  resolveStaffDisplayName
} from '@/modules/performance-v2-settings/models/employee-config-display'
import {
  createOptionState,
  hasSelectableOptionValue,
  isUnavailableOptionValue,
  LOAD_MORE_SCHEMES_VALUE,
  mapOptionPage,
  mapOptionRow,
  mergeOptionPage,
  normalizeEnabledVersionId,
  optionsExhausted,
  selectableOptionCount,
  unavailableOptionValue
} from '@/modules/performance-v2-settings/models/template-scheme-options'
import type { ValidOptionPage } from '@/modules/performance-v2-settings/models/template-scheme-options'
import {
  DEPARTMENT_SCHEME_COLUMN_WIDTHS,
  PERSONAL_SCHEME_COLUMN_ORDER,
  SCHEME_EDITOR_DIALOG_WIDTH,
  SCHEME_EDITOR_SHARED_COLUMN_WIDTHS
} from '@/modules/performance-v2-settings/models/scheme-editor-layout'
import {
  buildTransferItems,
  canSubmitTransfer,
  isSameTargetSelection,
  isTransportUnknown,
  mapMemberRows,
  summarizeTransferResults,
  targetOptionsForTransfer,
  transferFailureText
} from '@/modules/performance-v2-settings/models/scheme-membership-model'
import { useSchemeLifecycle } from '@/modules/performance-v2-settings/composables/useSchemeLifecycle'
import type { SchemeLifecycleApi } from '@/modules/performance-v2-settings/composables/useSchemeLifecycle'
import { useOptionList } from '@/modules/performance-v2-settings/composables/useOptionList'

/** 构造保留失败 Result（performance-shared resultReasons 契约形状） */
function failedResult(reasonCode: string, message = '操作失败'): unknown {
  return { code: -1, message, data: { reasonCode, details: [] } }
}

/** 选项列表响应封套（形状与 OptionPageEnvelope 兼容） */
function envelope(
  items: unknown[],
  extra: { page?: number; pageSize?: number; total?: number; hasNext?: boolean } = {}
): {
  data: { items: unknown[]; page: number; pageSize: number; total: number; hasNext: boolean }
} {
  return {
    data: {
      items,
      page: extra.page ?? 1,
      pageSize: extra.pageSize ?? 100,
      total: extra.total ?? items.length,
      hasNext: extra.hasNext ?? false
    }
  }
}

describe('T-0038 validateEvaluators（旧 employeeConfigModel.js:54-108）', () => {
  it('空列表：PERF_EVALUATOR_REQUIRED 且短路返回', () => {
    const result = validateEvaluators([], 1)
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual([
      { code: 'PERF_EVALUATOR_REQUIRED', message: '至少需要一名考核人' }
    ])
    expect(validateEvaluators(null, 1).errors).toHaveLength(1)
  })

  it('重复考核人：PERF_DUPLICATE_EVALUATOR（staffId 字符串口径）', () => {
    const result = validateEvaluators(
      [
        { staffId: 1, weight: 60 },
        { staffId: '1', weight: 40 }
      ],
      2
    )
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual([{ code: 'PERF_DUPLICATE_EVALUATOR', message: '考核人不能重复' }])
  })

  it('自评：PERF_SELF_EVALUATOR（数字/字符串混合口径）', () => {
    const result = validateEvaluators(
      [
        { staffId: '9', weight: 100 },
        { staffId: 3, weight: 0 }
      ],
      '3'
    )
    expect(result.errors).toContainEqual({
      code: 'PERF_SELF_EVALUATOR',
      message: '员工不能是自己的考核人'
    })
  })

  it('权重非正整数：PERF_WEIGHT_SUM_INVALID（权重必须为正整数）', () => {
    const result = validateEvaluators([{ staffId: 1, weight: 0 }], 2)
    expect(result.errors).toContainEqual({
      code: 'PERF_WEIGHT_SUM_INVALID',
      message: '权重必须为正整数'
    })
    expect(validateEvaluators([{ staffId: 1, weight: 1.5 }], 2).errors).toHaveLength(2)
    expect(validateEvaluators([{ staffId: 1, weight: null }], 2).errors).toHaveLength(2)
    expect(validateEvaluators([{ staffId: 1, weight: -5 }], 2).errors).toHaveLength(2)
  })

  it('合计不为 100：PERF_WEIGHT_SUM_INVALID（含当前合计文案）', () => {
    const result = validateEvaluators(
      [
        { staffId: 1, weight: 60 },
        { staffId: 2, weight: 30 }
      ],
      3
    )
    expect(result.errors).toEqual([
      { code: 'PERF_WEIGHT_SUM_INVALID', message: '考核人权重合计必须为100，当前合计90' }
    ])
  })

  it('合法：单人与多人加权通过', () => {
    expect(validateEvaluators([{ staffId: 1, weight: 100 }], 2).valid).toBe(true)
    expect(
      validateEvaluators(
        [
          { staffId: 1, weight: 60 },
          { staffId: 2, weight: 40 }
        ],
        3
      ).valid
    ).toBe(true)
  })
})

describe('T-0038 validateDepartmentImpact（旧 employeeConfigModel.js:122-148）', () => {
  it('未配置/停用：整体豁免', () => {
    expect(validateDepartmentImpact(null, 'QUARTERLY', { periodType: 'MONTHLY' }).valid).toBe(true)
    expect(
      validateDepartmentImpact({ enabled: false, orgId: null, mode: null }, 'QUARTERLY', {
        periodType: 'MONTHLY'
      }).valid
    ).toBe(true)
  })

  it('启用但缺 orgId：PERF_CONFIG_CONFLICT', () => {
    const result = validateDepartmentImpact(
      { enabled: true, orgId: null, mode: 'REGULAR' },
      'MONTHLY',
      null
    )
    expect(result.errors).toEqual([
      { code: 'PERF_CONFIG_CONFLICT', message: '启用部门影响时必须选择关联部门' }
    ])
  })

  it('mode 非法：PERF_CONFIG_CONFLICT（缺省 mode 视为有效）', () => {
    const bad = validateDepartmentImpact(
      { enabled: true, orgId: 5, mode: 'OTHER' },
      'MONTHLY',
      null
    )
    expect(bad.errors).toEqual([{ code: 'PERF_CONFIG_CONFLICT', message: '部门影响模式无效' }])
    expect(
      validateDepartmentImpact({ enabled: true, orgId: 5, mode: null }, 'MONTHLY', null).valid
    ).toBe(true)
    expect(
      validateDepartmentImpact({ enabled: true, orgId: 5, mode: 'IMMEDIATE' }, 'MONTHLY', null)
        .valid
    ).toBe(true)
  })

  it('跨类型：季度员工不得关联月度部门（PERF_PERIOD_CONFLICT）', () => {
    const result = validateDepartmentImpact(
      { enabled: true, orgId: 5, mode: 'REGULAR' },
      'QUARTERLY',
      { periodType: 'MONTHLY' }
    )
    expect(result.errors).toEqual([
      { code: 'PERF_PERIOD_CONFLICT', message: '季度员工不得关联月度部门绩效' }
    ])
    // 同类型、或部门详情缺失时不冲突
    expect(
      validateDepartmentImpact({ enabled: true, orgId: 5, mode: 'REGULAR' }, 'QUARTERLY', {
        periodType: 'QUARTERLY'
      }).valid
    ).toBe(true)
    expect(
      validateDepartmentImpact({ enabled: true, orgId: 5, mode: 'REGULAR' }, 'QUARTERLY', null)
        .valid
    ).toBe(true)
  })

  it('缺 orgId 与跨类型可同时累积', () => {
    const result = validateDepartmentImpact(
      { enabled: true, orgId: null, mode: 'REGULAR' },
      'QUARTERLY',
      { periodType: 'MONTHLY' }
    )
    expect(result.errors).toHaveLength(2)
  })
})

describe('T-0038 validateEmployeeConfig（旧 employeeConfigModel.js:156-182）', () => {
  it('停用豁免：enabled === false 直接通过（不校验考核人）', () => {
    const result = validateEmployeeConfig({ enabled: false, evaluators: [], staffId: 1 })
    expect(result).toEqual({ valid: true, errors: [] })
  })

  it('启用时聚合考核人与部门影响错误', () => {
    const result = validateEmployeeConfig({
      enabled: true,
      staffId: 1,
      evaluators: [{ staffId: 1, weight: 10 }],
      departmentImpact: { enabled: true, orgId: null, mode: 'BAD' },
      cycleType: 'QUARTERLY',
      _orgDetail: { periodType: 'MONTHLY' }
    })
    expect(result.valid).toBe(false)
    // weight 10 为正整数（不触发"必须为正整数"），仅触发合计≠100
    expect(result.errors.map((e) => e.code)).toEqual([
      'PERF_SELF_EVALUATOR',
      'PERF_WEIGHT_SUM_INVALID',
      'PERF_CONFIG_CONFLICT',
      'PERF_CONFIG_CONFLICT',
      'PERF_PERIOD_CONFLICT'
    ])
  })

  it('启用且全部合法时通过', () => {
    const result = validateEmployeeConfig({
      enabled: true,
      staffId: 1,
      evaluators: [{ staffId: 2, weight: 100 }],
      departmentImpact: { enabled: false, orgId: null, mode: null },
      cycleType: 'MONTHLY'
    })
    expect(result.valid).toBe(true)
  })
})

describe('T-0038 buildConfigPayload（旧 employeeConfigModel.js:237-263）', () => {
  const period = { periodType: 'MONTHLY', periodKey: '2026-10' }

  it('启用载荷：保留表单值且 departmentImpact 规整（缺 orgId/mode 补 null）', () => {
    const payload = buildConfigPayload(
      {
        enabled: true,
        templateId: 33,
        personalSchemeId: 44,
        evaluators: [{ staffId: 2, weight: 100 }],
        departmentImpact: { enabled: true, orgId: 7, mode: null },
        publisherGroupId: 55
      },
      period,
      9
    )
    expect(payload).toEqual({
      period,
      enabled: true,
      cycleType: 'MONTHLY',
      templateId: 33,
      personalSchemeId: 44,
      evaluators: [{ staffId: 2, weight: 100 }],
      departmentImpact: { enabled: true, orgId: 7, mode: null },
      publisherGroupId: 55,
      expectedVersion: 9
    })
  })

  it('停用载荷：清空 evaluators/templateId/personalSchemeId/publisherGroupId，departmentImpact 固定形状', () => {
    const payload = buildConfigPayload(
      {
        enabled: false,
        cycleType: 'QUARTERLY',
        templateId: 33,
        personalSchemeId: 44,
        evaluators: [{ staffId: 2, weight: 100 }],
        departmentImpact: { enabled: true, orgId: 7, mode: 'REGULAR' },
        publisherGroupId: 55
      },
      period,
      9
    )
    expect(payload.enabled).toBe(false)
    expect(payload.templateId).toBeNull()
    expect(payload.personalSchemeId).toBeNull()
    expect(payload.evaluators).toEqual([])
    expect(payload.publisherGroupId).toBeNull()
    expect(payload.departmentImpact).toEqual({ enabled: false, orgId: null, mode: null })
    // 停用保存时周期类型以所选周期为准，不回落表单的 QUARTERLY
    expect(payload.cycleType).toBe('MONTHLY')
  })

  it('启用时表单遗留的关闸值不进线（departmentImpact.enabled=false 固定形状）', () => {
    const payload = buildConfigPayload(
      {
        enabled: true,
        departmentImpact: { enabled: false, orgId: 7, mode: 'REGULAR' }
      },
      period,
      1
    )
    expect(payload.departmentImpact).toEqual({ enabled: false, orgId: null, mode: null })
    expect(payload.cycleType).toBe('MONTHLY')
    expect(payload.evaluators).toEqual([])
  })
})

describe('T-0038 buildBatchPayload（旧 employeeConfigModel.js:272-287）', () => {
  it('operations 只带 staffId+patch，版本单独归入映射', () => {
    const payload = buildBatchPayload({ periodType: 'QUARTERLY', periodKey: '2026-Q4' }, [
      { staffId: 1, patch: { enabled: true }, expectedVersion: 3 },
      { staffId: 2, patch: { enabled: false }, expectedVersion: 8 }
    ])
    expect(payload).toEqual({
      period: { periodType: 'QUARTERLY', periodKey: '2026-Q4' },
      operations: [
        { staffId: 1, patch: { enabled: true } },
        { staffId: 2, patch: { enabled: false } }
      ],
      expectedVersionByStaffId: { 1: 3, 2: 8 }
    })
  })
})

describe('T-0038 就绪与展示投影（旧 employeeConfigModel.js:294-461）', () => {
  it('parseReadiness：READY/FROZEN/DISABLED 与默认待完善', () => {
    expect(parseReadiness('READY')).toEqual({ label: '配置就绪', type: 'success' })
    expect(parseReadiness('FROZEN')).toEqual({ label: '已冻结', type: 'info' })
    expect(parseReadiness('DISABLED')).toEqual({ label: '已停用', type: 'info' })
    expect(parseReadiness('INCOMPLETE')).toEqual({ label: '待完善配置', type: 'warning' })
    expect(parseReadiness(undefined)).toEqual({ label: '待完善配置', type: 'warning' })
    expect(parseReadiness('WHATEVER')).toEqual({ label: '待完善配置', type: 'warning' })
  })

  it('formatMissingRequirements：已知码中文映射去重，未知码归"其他配置项"', () => {
    expect(formatMissingRequirements(['TEMPLATE', 'EVALUATORS', 'TEMPLATE', 'PUBLISH_GROUP'])).toBe(
      '考核表模板、考核人、发布组'
    )
    expect(formatMissingRequirements(['TEMPLATE', 'UNKNOWN_X'])).toBe('考核表模板、其他配置项')
    expect(formatMissingRequirements([{ code: 'PERSONAL_SCHEME' }, {}])).toBe(
      '个人考核方案、其他配置项'
    )
    expect(formatMissingRequirements([])).toBe('')
    expect(formatMissingRequirements(undefined)).toBe('')
  })

  it('姓名解析：live 名优先、快照兜底、绝不从 id 捏造', () => {
    expect(resolveStaffDisplayName({ staffName: '张三', staffNameSnapshot: '快照' })).toBe('张三')
    expect(resolveStaffDisplayName({ staffName: '', staffNameSnapshot: '快照' })).toBe('快照')
    // 仅携带 staffId 的行（cast：真实行形状超集，验证绝不从 id 捏造姓名）
    expect(
      resolveStaffDisplayName({ staffId: 9 } as unknown as { staffName?: string | null })
    ).toBe('')
    expect(resolveStaffDisplayName(null)).toBe('')
    expect(resolveEvaluatorDisplayName({ nameSnapshot: ' 李四 ', staffName: '遗留' })).toBe('李四')
    expect(resolveEvaluatorDisplayName({ staffName: '遗留' })).toBe('遗留')
    expect(resolveEvaluatorDisplayName({ nameSnapshot: '   ' })).toBe('')
    expect(resolveEvaluatorDisplayName(null)).toBe('')
    expect(resolveOrgDisplayName({ orgName: '综合部' })).toBe('综合部')
    // departmentImpact.orgNameSnapshot 绝不进部门列
    expect(resolveOrgDisplayName({ orgName: null })).toBe('')
  })

  it('cycleTypeLabel：仅 MONTHLY/QUARTERLY 有事实，未配置返回空串', () => {
    expect(cycleTypeLabel({ cycleType: 'MONTHLY' })).toBe('月度')
    expect(cycleTypeLabel({ period: { periodType: 'QUARTERLY' } })).toBe('季度')
    expect(cycleTypeLabel({ cycleType: null, period: null })).toBe('')
    expect(cycleTypeLabel(null)).toBe('')
  })

  it('bindingCellText：未绑定/已命名/不可用三态', () => {
    expect(
      bindingCellText({ templateId: 1, templateName: '模板A' }, 'templateId', 'templateName')
    ).toBe('模板A')
    expect(
      bindingCellText({ templateId: 1, templateName: '  ' }, 'templateId', 'templateName')
    ).toBe('不可用')
    expect(
      bindingCellText({ templateId: null, templateName: null }, 'templateId', 'templateName')
    ).toBe('')
    expect(bindingCellText({ templateName: '有名字' }, 'templateId', 'templateName')).toBe('')
    expect(bindingCellText(null, 'templateId', 'templateName')).toBe('')
  })

  it('evaluatorNamesText：快照姓名顿号连接，缺失槽位为"姓名缺失"', () => {
    expect(
      evaluatorNamesText({
        evaluators: [{ nameSnapshot: 'A' }, { staffName: 'B' }, { nameSnapshot: ' ' }]
      })
    ).toBe('A、B、姓名缺失')
    expect(evaluatorNamesText({ evaluators: [] })).toBe('')
    expect(evaluatorNamesText({ evaluators: undefined })).toBe('')
    expect(evaluatorNamesText(null)).toBe('')
  })

  it('employeeConfigFailureText：PERF_STAFF_NOT_FOUND 固定文案，其余回落 messageOf', () => {
    expect(employeeConfigFailureText(failedResult('PERF_STAFF_NOT_FOUND', '原始文案'))).toBe(
      EMPLOYEE_CONFIG_STAFF_UNUSABLE_MESSAGE
    )
    expect(employeeConfigFailureText(failedResult('PERF_FORBIDDEN', '没有权限'))).toBe('没有权限')
    expect(employeeConfigFailureText(new Error('boom'), '兜底')).toBe('boom')
    expect(employeeConfigFailureText('网络错误')).toBe('网络错误')
  })
})

describe('T-0038 绑定模板标识与入口（旧 employeeConfigModel.js:472-599）', () => {
  it('resolveBoundTemplateIdentity：正整数可用，缺失 ABSENT，非法 UNUSABLE，数字串原样保留', () => {
    expect(resolveBoundTemplateIdentity(5)).toEqual({ usable: true, state: 'BOUND', templateId: 5 })
    expect(resolveBoundTemplateIdentity('12')).toEqual({
      usable: true,
      state: 'BOUND',
      templateId: '12'
    })
    expect(resolveBoundTemplateIdentity(null)).toEqual({
      usable: false,
      state: 'ABSENT',
      templateId: null
    })
    expect(resolveBoundTemplateIdentity('')).toEqual({
      usable: false,
      state: 'ABSENT',
      templateId: null
    })
    expect(resolveBoundTemplateIdentity('abc')).toEqual({
      usable: false,
      state: 'UNUSABLE',
      templateId: null
    })
    expect(resolveBoundTemplateIdentity(0)).toEqual({
      usable: false,
      state: 'UNUSABLE',
      templateId: null
    })
    expect(resolveBoundTemplateIdentity(1.5)).toEqual({
      usable: false,
      state: 'UNUSABLE',
      templateId: null
    })
    expect(resolveBoundTemplateIdentity({})).toEqual({
      usable: false,
      state: 'UNUSABLE',
      templateId: null
    })
  })

  it('resolveBoundTemplateRootIdentity：同规则且字段名为 templateRootId，缺根不用版本 ID 顶替', () => {
    expect(resolveBoundTemplateRootIdentity(7)).toEqual({
      usable: true,
      state: 'BOUND',
      templateRootId: 7
    })
    expect(resolveBoundTemplateRootIdentity(null)).toEqual({
      usable: false,
      state: 'ABSENT',
      templateRootId: null
    })
  })

  it('resolveBoundTemplateEntry：未绑定（ABSENT）提示先选考核表', () => {
    const entry = resolveBoundTemplateEntry({ templateId: null, templateRootId: null }, true, true)
    expect(entry.state).toBe('ABSENT')
    expect(entry.canNavigate).toBe(false)
    expect(entry.message).toBe('请先选择考核表')
    expect(entry.diagnosticMessage).toBe('')
  })

  it('resolveBoundTemplateEntry：版本非法（UNUSABLE）带诊断文案', () => {
    const entry = resolveBoundTemplateEntry({ templateId: 'x1', templateRootId: 2 }, true, true)
    expect(entry.state).toBe('UNUSABLE')
    expect(entry.templateId).toBeNull()
    expect(entry.message).toBe('已绑定考核表暂时无法打开，请刷新重试或联系管理员处理')
    expect(entry.diagnosticMessage).toBe('当前绑定模板标识不可用')
  })

  it('resolveBoundTemplateEntry：根缺失 ROOT_UNAVAILABLE，保留版本 ID 与名称但不导航', () => {
    const entry = resolveBoundTemplateEntry(
      { templateId: 5, templateRootId: null, templateName: ' 模板A ' },
      true,
      true
    )
    expect(entry.state).toBe('ROOT_UNAVAILABLE')
    expect(entry.templateId).toBe(5)
    expect(entry.templateRootId).toBeNull()
    expect(entry.templateName).toBe('模板A')
    expect(entry.canNavigate).toBe(false)
  })

  it('resolveBoundTemplateEntry：权限与周期双门槛（canNavigate 仅 READY 为真）', () => {
    const unauthorized = resolveBoundTemplateEntry(
      { templateId: 5, templateRootId: 2 },
      false,
      true
    )
    expect(unauthorized.state).toBe('UNAUTHORIZED')
    expect(unauthorized.message).toBe('无模板编辑权限，无法打开该模板')
    const frozen = resolveBoundTemplateEntry({ templateId: 5, templateRootId: 2 }, true, false)
    expect(frozen.state).toBe('PERIOD_NOT_WRITABLE')
    expect(frozen.message).toBe('当前周期状态不允许编辑模板')
    const ready = resolveBoundTemplateEntry(
      { templateId: 5, templateRootId: 2, templateName: '模板A' },
      true,
      true
    )
    expect(ready).toEqual({
      state: 'READY',
      templateId: 5,
      templateRootId: 2,
      templateName: '模板A',
      canNavigate: true,
      message: '',
      diagnosticMessage: ''
    })
  })
})

describe('T-0038 选项状态机哨兵（旧 templateSchemeOptions.js）', () => {
  it('normalizeEnabledVersionId：OK/UNAVAILABLE(null)/INVALID(undefined/非法) 三态', () => {
    expect(normalizeEnabledVersionId(101)).toEqual({ kind: 'OK', id: 101 })
    expect(normalizeEnabledVersionId(null)).toEqual({ kind: 'UNAVAILABLE', id: null })
    expect(normalizeEnabledVersionId(undefined)).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId('101')).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId(0)).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId(-1)).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId(1.5)).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId(Number.MAX_SAFE_INTEGER)).toEqual({
      kind: 'OK',
      id: Number.MAX_SAFE_INTEGER
    })
  })

  it('unavailableOptionValue/isUnavailableOptionValue：唯一非数字哨兵', () => {
    expect(unavailableOptionValue(12)).toBe('__UNAVAILABLE_12__')
    expect(unavailableOptionValue('row-0')).toBe('__UNAVAILABLE_row-0__')
    expect(isUnavailableOptionValue('__UNAVAILABLE_12__')).toBe(true)
    expect(isUnavailableOptionValue(LOAD_MORE_SCHEMES_VALUE)).toBe(false)
    expect(isUnavailableOptionValue(101)).toBe(false)
    expect(isUnavailableOptionValue(null)).toBe(false)
    // 哨兵值按冻结契约必为 INVALID，永进不了保存 patch
    expect(normalizeEnabledVersionId(unavailableOptionValue(12)).kind).toBe('INVALID')
  })

  it('mapOptionRow：可选行值为 enabledVersionId，不可用行挂哨兵并追加禁用文案', () => {
    expect(mapOptionRow({ id: 11, name: '模板A', enabledVersionId: 101 }, 0)).toEqual({
      key: 11,
      label: '模板A',
      value: 101,
      selectable: true
    })
    const unavailable = mapOptionRow({ id: 12, name: '模板B', enabledVersionId: null }, 1)
    expect(unavailable).toEqual({
      key: 12,
      label: '模板B（本期尚未启用）',
      value: '__UNAVAILABLE_12__',
      selectable: false
    })
    expect(mapOptionRow({ id: null, name: '', enabledVersionId: 5 }, 2)).toEqual({
      key: 'row-2',
      label: '（名称未返回）',
      value: 5,
      selectable: true
    })
  })

  it('mapOptionPage：封套缺失或一行非法即整页 DATA_INVALID', () => {
    expect(mapOptionPage(null)).toEqual({ ok: false, reason: 'DATA_INVALID', items: [] })
    expect(mapOptionPage({ data: null })).toEqual({ ok: false, reason: 'DATA_INVALID', items: [] })
    expect(mapOptionPage({ data: { items: 'nope' } })).toEqual({
      ok: false,
      reason: 'DATA_INVALID',
      items: []
    })
    expect(
      mapOptionPage({
        data: {
          items: [
            { id: 1, name: 'A', enabledVersionId: 101 },
            { id: 2, name: 'B', enabledVersionId: null }
          ]
        }
      }).ok
    ).toBe(true)
    const invalid = mapOptionPage({
      data: {
        items: [
          { id: 1, name: 'A', enabledVersionId: 101 },
          { id: 2, name: 'B', enabledVersionId: '101' }
        ]
      }
    })
    expect(invalid).toEqual({ ok: false, reason: 'DATA_INVALID', items: [] })
  })

  it('mapOptionPage：数值字段宽松兜底（page/pageSize 非数值为 null，total 非数值为 0，hasNext 严格 === true）', () => {
    const page = mapOptionPage({
      data: { items: [{ id: 1, name: 'A', enabledVersionId: 9 }] }
    }) as {
      ok: true
      page: number | null
      pageSize: number | null
      total: number
      hasNext: boolean
    }
    expect(page.page).toBeNull()
    expect(page.pageSize).toBeNull()
    expect(page.total).toBe(0)
    expect(page.hasNext).toBe(false)
  })

  it('mergeOptionPage：重置取第 1 页、续传期望 state.page+1，乱序永不重排', () => {
    const first = mapOptionPage(
      envelope([{ id: 1, name: 'A', enabledVersionId: 101 }], {
        page: 1,
        pageSize: 100,
        total: 3,
        hasNext: true
      })
    ) as ValidOptionPage
    const state1 = mergeOptionPage(createOptionState(), first, true)
    expect(state1).toMatchObject({
      page: 1,
      pageSize: 100,
      total: 3,
      hasNext: true,
      loadedOnce: true,
      loading: false
    })
    expect(state1.items).toHaveLength(1)

    const second = mapOptionPage(
      envelope([{ id: 2, name: 'B', enabledVersionId: 202 }], {
        page: 2,
        pageSize: 100,
        total: 3,
        hasNext: false
      })
    ) as ValidOptionPage
    const state2 = mergeOptionPage(state1, second, false)
    expect(state2.page).toBe(2)
    expect(state2.items.map((i) => i.value)).toEqual([101, 202])
    expect(state2.hasNext).toBe(false)
    // 续传页未带 pageSize 时保留上一页值
    const third = mapOptionPage({ data: { items: [], hasNext: false } }) as ValidOptionPage
    expect(mergeOptionPage(state2, third, false).pageSize).toBe(100)
  })

  it('optionsExhausted/selectableOptionCount/hasSelectableOptionValue', () => {
    const state = mergeOptionPage(
      createOptionState(),
      mapOptionPage(
        envelope(
          [
            { id: 1, name: 'A', enabledVersionId: 101 },
            { id: 2, name: 'B', enabledVersionId: null }
          ],
          { hasNext: true }
        )
      ) as ValidOptionPage,
      true
    )
    // hasNext 为真：未加载完，绝不宣称无可用选项
    expect(optionsExhausted(state)).toBe(false)
    expect(selectableOptionCount(state)).toBe(1)
    expect(hasSelectableOptionValue(state, 101)).toBe(true)
    expect(hasSelectableOptionValue(state, 999)).toBe(false)
    expect(hasSelectableOptionValue(state, '__UNAVAILABLE_2__')).toBe(false)
    const done = mergeOptionPage(
      state,
      mapOptionPage(
        envelope([{ id: 3, name: 'C', enabledVersionId: 303 }], { hasNext: false })
      ) as ValidOptionPage,
      false
    )
    expect(optionsExhausted(done)).toBe(true)
    const broken = { ...done, loadError: true }
    expect(optionsExhausted(broken)).toBe(false)
  })
})

describe('T-0038 scheme-editor-layout 布局常量（旧 schemeEditorLayout.js）', () => {
  it('共享列宽与弹窗宽度为冻结值', () => {
    expect(SCHEME_EDITOR_DIALOG_WIDTH).toBe('1120px')
    expect(SCHEME_EDITOR_SHARED_COLUMN_WIDTHS).toEqual({
      coefficient: 130,
      description: 200,
      sort: 130,
      delete: 56
    })
    expect(DEPARTMENT_SCHEME_COLUMN_WIDTHS.coefficient).toBe(
      SCHEME_EDITOR_SHARED_COLUMN_WIDTHS.coefficient
    )
    expect(PERSONAL_SCHEME_COLUMN_ORDER).toEqual([
      'grade',
      'minInclusive',
      'maxInclusive',
      'coefficient',
      'description',
      'sort',
      'delete'
    ])
  })
})

describe('T-0038 scheme-membership-model 转移纯逻辑（旧 schemeMembershipModel.js）', () => {
  it('mapMemberRows：诚实姓名态与状态标签；null 视为空集合', () => {
    const rows = mapMemberRows([
      {
        staffId: 1,
        staffName: '张三',
        orgName: '综合部',
        status: 'READY',
        version: 3,
        personalSchemeId: 9
      },
      { staffId: 2, staffName: null, orgName: '', status: null, version: 4 },
      null
    ])
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      staffId: 1,
      staffName: '张三',
      nameUnresolved: false,
      orgDisplay: '综合部',
      statusRaw: 'READY',
      statusText: '就绪',
      version: 3
    })
    expect(rows[1]).toMatchObject({
      staffName: '',
      nameUnresolved: true,
      orgDisplay: '-',
      statusRaw: '',
      statusText: '-'
    })
    expect(mapMemberRows(null)).toEqual([])
    expect(mapMemberRows(undefined)).toEqual([])
  })

  it('buildTransferItems：仅数字 staffId+version 可进命令，其余上抛不丢弃', () => {
    const rows = mapMemberRows([
      { staffId: 1, version: 3 },
      { staffId: 'x', version: 4 },
      { staffId: 5, version: null }
    ])
    const built = buildTransferItems(rows)
    expect(built.items).toEqual([{ staffId: 1, expectedVersion: 3 }])
    expect(built.ineligible).toHaveLength(2)
    expect(buildTransferItems(null)).toEqual({ items: [], ineligible: [] })
  })

  it('isSameTargetSelection/canSubmitTransfer：空选择/无目标/缺版本/同目标逐项拦截', () => {
    const rows = [
      { staffId: 1, version: 3, personalSchemeId: 9 },
      { staffId: 2, version: 4, personalSchemeId: 10 }
    ]
    expect(isSameTargetSelection(rows, 10)).toBe(true)
    expect(isSameTargetSelection(rows, 99)).toBe(false)
    expect(isSameTargetSelection(rows, null)).toBe(false)
    expect(canSubmitTransfer({ selection: [], targetSchemeId: 9 })).toEqual({
      ok: false,
      reason: 'EMPTY_SELECTION'
    })
    expect(canSubmitTransfer({ selection: rows, targetSchemeId: null })).toEqual({
      ok: false,
      reason: 'NO_TARGET'
    })
    expect(
      canSubmitTransfer({ selection: [{ staffId: 'x', version: 3 }], targetSchemeId: 9 })
    ).toEqual({
      ok: false,
      reason: 'MISSING_VERSION'
    })
    expect(canSubmitTransfer({ selection: rows, targetSchemeId: 10 })).toEqual({
      ok: false,
      reason: 'SAME_TARGET'
    })
    expect(canSubmitTransfer({ selection: rows, targetSchemeId: 77 })).toEqual({ ok: true })
  })

  it('targetOptionsForTransfer：源方案/同目标禁用并显式标记，不可用行保持禁用', () => {
    const optionState = {
      items: [
        { key: 1, label: '方案A', value: 101, selectable: true },
        { key: 2, label: '方案B', value: '__UNAVAILABLE_2__', selectable: false }
      ]
    }
    const selection = [{ staffId: 1, version: 3, personalSchemeId: 101 }]
    const options = targetOptionsForTransfer(optionState, 1, selection)
    expect(options).toEqual([
      { label: '方案A（当前方案）', value: 101, disabled: true },
      { label: '方案B', value: '__UNAVAILABLE_2__', disabled: true }
    ])
    // 所选员工当前绑定为 101：值为 101 的可选项即同目标提交，禁用并标记
    const options2 = targetOptionsForTransfer(
      { items: [{ key: 3, label: '方案C', value: 101, selectable: true }] },
      null,
      selection
    )
    expect(options2).toEqual([{ label: '方案C（所选员工当前方案）', value: 101, disabled: true }])
  })

  it('transferFailureText：稳定码中文引导，未映射码回落，原始文本只进开发者日志', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(transferFailureText({ errorCode: 'PERF_PERIOD_FROZEN', errorMessage: 'raw' })).toBe(
      '考核周期已冻结，不能转移该员工'
    )
    expect(transferFailureText({ errorCode: 'PERF_WHATEVER', errorMessage: 'raw text' })).toBe(
      '转移失败，请刷新成员列表后重试'
    )
    expect(warnSpy).toHaveBeenCalledWith(
      '[perf-v2] transfer failure:',
      'PERF_WHATEVER',
      'message:',
      'raw text'
    )
    warnSpy.mockRestore()
  })

  it('summarizeTransferResults：逐人结果一一关联，缺答/多答报告不完整', () => {
    const rows = mapMemberRows([
      { staffId: 1, staffName: '张三', version: 3 },
      { staffId: 2, staffName: '', version: 4 },
      { staffId: 3, staffName: '王五', version: 5 }
    ])
    const summary = summarizeTransferResults(rows, [
      { staffId: 1, success: true, transferred: true },
      { staffId: 2, success: true, transferred: false },
      { staffId: 3, success: false, errorCode: 'PERF_PERIOD_FROZEN', errorMessage: 'raw' },
      { staffId: 99, success: true }
    ])
    expect(summary.complete).toBe(false)
    expect(summary.movedCount).toBe(1)
    expect(summary.alreadyCount).toBe(1)
    expect(summary.failedCount).toBe(1)
    expect(summary.missingCount).toBe(0)
    expect(summary.extraCount).toBe(1)
    expect(summary.rows[0]).toMatchObject({
      outcome: 'MOVED',
      outcomeText: '已转移到目标方案',
      nameDisplay: '张三'
    })
    expect(summary.rows[1]).toMatchObject({
      outcome: 'ALREADY_ON_TARGET',
      nameDisplay: '未解析姓名'
    })
    expect(summary.rows[2]).toMatchObject({
      outcome: 'FAILED',
      failureText: '考核周期已冻结，不能转移该员工'
    })
    // 请求含后端未答的员工 → MISSING 行
    const partial = summarizeTransferResults(rows, [])
    expect(partial.complete).toBe(false)
    expect(partial.missingCount).toBe(3)
    expect(partial.rows[0].outcome).toBe('MISSING')
    expect(isTransportUnknown('network down')).toBe(true)
    expect(isTransportUnknown({ code: -1, message: 'x', data: {} })).toBe(false)
  })
})

describe('T-0038 useSchemeLifecycle 错误分流（旧 PersonalSchemes.vue:479-538）', () => {
  const period = { periodType: 'MONTHLY', periodKey: '2026-10' }
  const record = { schemeId: 7, name: '方案A', rootVersion: 3 }

  /** vi.fn 化的 api 面（保留 mock 元数据供 toHaveBeenCalled/.mock.calls 断言） */
  type MockedLifecycleApi = {
    [K in keyof SchemeLifecycleApi]: ReturnType<typeof vi.fn>
  }

  function buildLifecycle(
    overrides: {
      api?: Partial<MockedLifecycleApi>
      message?: {
        success: ReturnType<typeof vi.fn>
        warning: ReturnType<typeof vi.fn>
        error: ReturnType<typeof vi.fn>
      }
      onRefreshNeeded?: () => void
      dialogRef?: { value: { endSubmit: ReturnType<typeof vi.fn> } | null }
    } = {}
  ) {
    const apiMocks: MockedLifecycleApi = {
      enable: vi.fn().mockResolvedValue({}),
      disable: vi.fn().mockResolvedValue({}),
      delete: vi.fn().mockResolvedValue({}),
      ...overrides.api
    }
    const api = apiMocks as unknown as SchemeLifecycleApi
    const message = overrides.message || { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
    const dialogRef =
      overrides.dialogRef !== undefined ? overrides.dialogRef : { value: { endSubmit: vi.fn() } }
    return {
      api: apiMocks,
      message,
      dialogRef,
      lifecycle: useSchemeLifecycle({
        api,
        getPeriodParams: () => period,
        message,
        dialogRef: dialogRef as never,
        generateIdempotencyKey: () => 'key-fixed',
        onRefreshNeeded: overrides.onRefreshNeeded
      })
    }
  }

  it('enable：确认体携带 confirm=true 与生效周期，成功后关弹窗并提示', async () => {
    const { api, message, lifecycle } = buildLifecycle()
    lifecycle.open('enable', record)
    expect(lifecycle.visible.value).toBe(true)
    await lifecycle.handleConfirm({ reason: '', confirmed: true })
    expect(api.enable).toHaveBeenCalledWith(
      7,
      { effectiveFromPeriod: period, expectedVersion: 3, confirm: true },
      'key-fixed'
    )
    expect(lifecycle.visible.value).toBe(false)
    expect(message.success).toHaveBeenCalledWith('操作成功')
  })

  it('disable/delete：reason trim 进请求体', async () => {
    const { api, lifecycle } = buildLifecycle()
    lifecycle.open('disable', record)
    await lifecycle.handleConfirm({ reason: '  停用原因  ', confirmed: false })
    expect(api.disable).toHaveBeenCalledWith(
      7,
      { effectiveFromPeriod: period, expectedVersion: 3, reason: '停用原因' },
      'key-fixed'
    )
    lifecycle.open('delete', record)
    await lifecycle.handleConfirm({ reason: '删除原因', confirmed: false })
    expect(api.delete).toHaveBeenCalledWith(
      7,
      { effectiveFromPeriod: period, expectedVersion: 3, reason: '删除原因' },
      'key-fixed'
    )
  })

  it('前端拦截：停用缺原因 / 启用未勾选不发出请求', async () => {
    const { api, message, lifecycle } = buildLifecycle()
    lifecycle.open('disable', record)
    await lifecycle.handleConfirm({ reason: '   ', confirmed: false })
    expect(message.warning).toHaveBeenCalledWith('请输入操作原因')
    expect(api.disable).not.toHaveBeenCalled()
    lifecycle.open('enable', record)
    await lifecycle.handleConfirm({ reason: '', confirmed: false })
    expect(message.warning).toHaveBeenCalledWith('请勾选确认')
    expect(api.enable).not.toHaveBeenCalled()
  })

  it('失败重试沿用同一幂等键（弹窗保持打开）', async () => {
    const { api, message, lifecycle } = buildLifecycle({
      api: {
        disable: vi
          .fn()
          .mockRejectedValueOnce(failedResult('PERF_OTHER', '暂不支持'))
          .mockResolvedValueOnce({})
      }
    })
    lifecycle.open('disable', record)
    await lifecycle.handleConfirm({ reason: '原因', confirmed: false })
    expect(api.disable).toHaveBeenCalledTimes(1)
    expect(message.error).toHaveBeenCalledWith('暂不支持')
    // 普通业务错误保持弹窗打开以便同键重试
    expect(lifecycle.visible.value).toBe(true)
    await lifecycle.handleConfirm({ reason: '原因', confirmed: false })
    expect(api.disable).toHaveBeenCalledTimes(2)
    const [firstKey] = [api.disable.mock.calls[0][2]]
    expect(api.disable.mock.calls[1][2]).toBe(firstKey)
    expect(lifecycle.visible.value).toBe(false)
    expect(message.success).toHaveBeenCalledWith('操作成功')
  })

  it('isStaleVersionError：警告 + 关弹窗 + 重载', async () => {
    const { message, onRefresh, lifecycle } = (() => {
      const onRefresh = vi.fn()
      return {
        ...buildLifecycle({
          api: { enable: vi.fn().mockRejectedValue(failedResult('PERF_STALE_VERSION', '已过期')) },
          onRefreshNeeded: onRefresh
        }),
        onRefresh
      }
    })()
    lifecycle.open('enable', record)
    await lifecycle.handleConfirm({ reason: '', confirmed: true })
    expect(message.warning).toHaveBeenCalledWith('已过期')
    expect(lifecycle.visible.value).toBe(false)
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('isFrozenError：仅错误提示 + 关弹窗，不重载', async () => {
    const onRefresh = vi.fn()
    const { message, lifecycle } = buildLifecycle({
      api: { disable: vi.fn().mockRejectedValue(failedResult('PERF_PERIOD_FROZEN', '周期已冻结')) },
      onRefreshNeeded: onRefresh
    })
    lifecycle.open('disable', record)
    await lifecycle.handleConfirm({ reason: '原因', confirmed: false })
    expect(message.error).toHaveBeenCalledWith('周期已冻结')
    expect(lifecycle.visible.value).toBe(false)
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('isInUseError / IDEMPOTENCY_PAYLOAD_MISMATCH：关弹窗 + 重载', async () => {
    const onRefresh = vi.fn()
    const { message, lifecycle } = buildLifecycle({
      api: {
        disable: vi
          .fn()
          .mockRejectedValueOnce(failedResult('PERF_SCHEME_IN_USE', '方案使用中'))
          .mockRejectedValueOnce(failedResult('PERF_IDEMPOTENCY_PAYLOAD_MISMATCH', '幂等冲突'))
      },
      onRefreshNeeded: onRefresh
    })
    lifecycle.open('disable', record)
    await lifecycle.handleConfirm({ reason: '原因', confirmed: false })
    expect(message.error).toHaveBeenCalledWith('方案使用中')
    expect(lifecycle.visible.value).toBe(false)
    expect(onRefresh).toHaveBeenCalledTimes(1)
    lifecycle.open('disable', record)
    await lifecycle.handleConfirm({ reason: '原因', confirmed: false })
    expect(message.warning).toHaveBeenCalledWith('幂等冲突')
    expect(lifecycle.visible.value).toBe(false)
    expect(onRefresh).toHaveBeenCalledTimes(2)
  })

  it('其余错误仅提示；isMissingResourceResult 额外关弹窗 + 重载', async () => {
    const onRefresh = vi.fn()
    const { message, lifecycle } = buildLifecycle({
      api: {
        disable: vi
          .fn()
          .mockRejectedValueOnce(failedResult('PERF_DATA_SCOPE_DENIED', '没有权限'))
          .mockRejectedValueOnce(new Error('网络中断'))
          .mockRejectedValueOnce(failedResult('PERF_SCHEME_NOT_FOUND', '方案不存在'))
      },
      onRefreshNeeded: onRefresh
    })
    lifecycle.open('disable', record)
    await lifecycle.handleConfirm({ reason: '原因', confirmed: false })
    expect(message.error).toHaveBeenCalledWith('没有权限')
    expect(lifecycle.visible.value).toBe(true)
    expect(onRefresh).not.toHaveBeenCalled()
    // 未知传输失败（非保留 Result）：提示后保持弹窗同键重试
    await lifecycle.handleConfirm({ reason: '原因', confirmed: false })
    expect(message.error).toHaveBeenCalledWith('网络中断')
    expect(lifecycle.visible.value).toBe(true)
    // 资源缺失：关弹窗 + 重载
    await lifecycle.handleConfirm({ reason: '原因', confirmed: false })
    expect(message.error).toHaveBeenCalledWith('方案不存在')
    expect(lifecycle.visible.value).toBe(false)
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('提交终态经 dialogRef.endSubmit 复位按钮 loading', async () => {
    const endSubmit = vi.fn()
    const { lifecycle } = buildLifecycle({ dialogRef: { value: { endSubmit } } })
    lifecycle.open('enable', record)
    await lifecycle.handleConfirm({ reason: '', confirmed: true })
    expect(endSubmit).toHaveBeenCalled()
    expect(lifecycle.submitting.value).toBe(false)
  })
})

describe('T-0038 useOptionList 分页合并（旧 EmployeeConfigEditor.vue:1133-1169）', () => {
  const period = { periodType: 'MONTHLY', periodKey: '2026-10' }

  function buildList(fetchPage: ReturnType<typeof vi.fn>, savedId: () => unknown = () => null) {
    return useOptionList({
      fetchPage: fetchPage as (params: unknown) => Promise<unknown>,
      period: () => period,
      savedId,
      noticeKey: '__bound_template_notice__',
      noticeLabelPrefix: '当前绑定版本 ID '
    })
  }

  it('reset 加载第 1 页，续传合并下一页（请求参数契约不变）', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(
        envelope([{ id: 1, name: 'A', enabledVersionId: 101 }], {
          page: 1,
          pageSize: 100,
          total: 2,
          hasNext: true
        })
      )
      .mockResolvedValueOnce(
        envelope([{ id: 2, name: 'B', enabledVersionId: 202 }], {
          page: 2,
          pageSize: 100,
          total: 2,
          hasNext: false
        })
      )
    const list = buildList(fetchPage)
    await list.load(true)
    expect(fetchPage).toHaveBeenLastCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-10',
      page: 1,
      pageSize: 100
    })
    expect(list.state.value.items.map((i) => i.value)).toEqual([101])
    expect(list.state.value.hasNext).toBe(true)
    await list.load(false)
    expect(fetchPage).toHaveBeenLastCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-10',
      page: 2,
      pageSize: 100
    })
    expect(list.state.value.items.map((i) => i.value)).toEqual([101, 202])
    expect(list.state.value.page).toBe(2)
    expect(list.exhausted.value).toBe(true)
  })

  it('loading 期间拒绝并发加载', async () => {
    let resolveFirst: (value: unknown) => void = () => {}
    const fetchPage = vi
      .fn()
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockResolvedValueOnce(envelope([], { hasNext: false }))
    const list = buildList(fetchPage)
    const first = list.load(true)
    await list.load(true)
    expect(fetchPage).toHaveBeenCalledTimes(1)
    resolveFirst(envelope([{ id: 1, name: 'A', enabledVersionId: 101 }]))
    await first
    expect(list.state.value.items).toHaveLength(1)
  })

  it('DATA_INVALID 只置可重试 dataInvalid，绝不并入部分页', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce(
      envelope(
        [
          { id: 1, name: 'A', enabledVersionId: 101 },
          { id: 2, name: 'B', enabledVersionId: 'oops' }
        ],
        { hasNext: true }
      )
    )
    const list = buildList(fetchPage)
    await list.load(true)
    expect(list.state.value.dataInvalid).toBe(true)
    expect(list.state.value.items).toEqual([])
    expect(list.state.value.loadedOnce).toBe(false)
  })

  it('读取失败置可重试 loadError', async () => {
    const fetchPage = vi.fn().mockRejectedValueOnce(new Error('网络错误'))
    const list = buildList(fetchPage)
    await list.load(true)
    expect(list.state.value.loadError).toBe(true)
    expect(list.state.value.loading).toBe(false)
  })

  it('请求 token 防串扰：状态整体替换后的过期响应被忽略', async () => {
    let resolveStale: (value: unknown) => void = () => {}
    const staleEnvelope = envelope([{ id: 99, name: '过期', enabledVersionId: 999 }], {
      page: 1,
      hasNext: true
    })
    const fetchPage = vi
      .fn()
      .mockImplementationOnce(() => new Promise((resolve) => (resolveStale = resolve)))
      .mockResolvedValueOnce(
        envelope([{ id: 1, name: 'A', enabledVersionId: 101 }], { page: 1, hasNext: false })
      )
    const list = buildList(fetchPage)
    const staleRequest = list.load(true)
    // 模拟弹窗重开：调用方整体替换状态（旧组件级 token 不随之重置）
    list.state.value = createOptionState()
    await list.load(true)
    expect(list.state.value.items.map((i) => i.value)).toEqual([101])
    resolveStale(staleEnvelope)
    await staleRequest
    expect(list.state.value.items.map((i) => i.value)).toEqual([101])
    expect(list.state.value.hasNext).toBe(false)
  })

  it('已保存绑定不在可选项时保留为禁用提示行', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValue(
        envelope([{ id: 1, name: 'A', enabledVersionId: 101 }], { page: 1, hasNext: false })
      )
    // savedId 经响应式 ref 承接（页面实际传 () => form.templateId 同为响应式来源）
    const saved = ref<unknown>(999)
    const list = buildList(fetchPage, () => saved.value)
    await list.load(true)
    expect(list.optionsView.value[0]).toEqual({
      key: '__bound_template_notice__',
      label: '当前绑定版本 ID 999（本期不可选，需核对）',
      value: 999,
      selectable: false
    })
    // 已保存绑定仍可选时不出现提示行
    saved.value = 101
    expect(list.optionsView.value).toHaveLength(1)
    // 未加载过时不出现提示行
    const fresh = buildList(vi.fn().mockResolvedValue(envelope([], {})), () => 888)
    expect(fresh.optionsView.value).toEqual([])
    void fresh
  })
})
