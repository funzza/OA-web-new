/**
 * T-0038 部门/发布组域纯逻辑模型差分单测。
 *
 * 旧文件对照：
 * - departmentConfigModel.js（departments/departmentConfigModel.js）
 * - mutualRelationModel.js（departments/mutualRelationModel.js）
 * - publicationGroupModel.js（publicationGroups/publicationGroupModel.js）
 * - completenessGroups.js（preflight/completenessGroups.js，路由部分拆至
 *   completeness-repair.ts）
 *
 * 全部为纯函数直调，无网络依赖（D19：后端未启动时单测一律 mock/fixture）。
 */
import { describe, expect, it } from 'vitest'
import type { OaId } from '@/api/performance-v2-settings'
import { cloneEvaluators } from '@/modules/performance-v2-settings/models/department-shared'
import {
  DELIVERED_DEPARTMENT_VIEWS,
  evaluatorIds,
  flattenOrganizationTree,
  getDirectoryEligibility,
  getExpectedVersion,
  mapDepartmentSchemeOptions,
  markHierarchyConflicts,
  mergeDepartmentDirectory,
  parseDepartmentConfigResult,
  schemeNameForVersion,
  type DirectoryDetail,
  type DirectoryRow
} from '@/modules/performance-v2-settings/models/department-config-tree'
import {
  buildEvaluatorsBody,
  buildParticipationBody,
  createLogicalCommand,
  departmentSchemeSelectableValues,
  mapDepartmentValidationError,
  validateEvaluatorDraft,
  validateParticipationDraft
} from '@/modules/performance-v2-settings/models/department-config-validate'
import {
  buildMutualRelationBody,
  buildRelationMatrix,
  computeCompletenessSummary,
  createRelationCommand,
  extractRelationsFromMatrix,
  mapRelationValidationError,
  nextRelationVersionAfterSave,
  parseMutualRelationEnvelope,
  validateRelationMatrix,
  type ParsedMutualRelationEnvelope
} from '@/modules/performance-v2-settings/models/mutual-relation-model'
import {
  buildCreatePayload,
  buildUpdatePayload,
  candidateRowsForDisplay,
  displayPersonName,
  expandDuplicateMemberships,
  filterCandidateRowsByKeyword,
  findInvalidConfiguredPublishers,
  formatGroupIdentities,
  formatGroupMemberNames,
  formatPeriodLabel,
  isCandidateSelected,
  mergeCandidatePage,
  parseCandidatePage,
  parseGroupStatus,
  parseListChecks,
  toggleCandidateSelection,
  validateGroupForm
} from '@/modules/performance-v2-settings/models/publication-group-core'
import {
  buildRecoveryExecutePayload,
  buildRecoveryGroups,
  buildRecoveryPreviewPayload,
  parseRecoveryPreviewData,
  recoveryPreviewMatchesDraft,
  recoveryPreviewRequestOf,
  validateRecoveryDraft
} from '@/modules/performance-v2-settings/models/publication-group-recovery'
import {
  businessLabelForPath,
  blockedObjectText,
  blockedSubjectTotal,
  checkedAtLabel,
  fieldPathOf,
  groupIssues,
  groupKeyForPath,
  issueExplanation,
  issueTotal,
  knownFieldPaths,
  runStatusView,
  stableCodeOf,
  subjectTally,
  subjectTypeLabel,
  summaryView,
  UNRESOLVED_ITEM_LABEL,
  UNRESOLVED_ISSUE_LABEL,
  unresolvedSubjectNote,
  type PreflightIssue
} from '@/modules/performance-v2-settings/models/completeness-groups'
import {
  FIELD_REPAIR_ROUTES,
  groupKeyForRepair,
  repairRouteForPath
} from '@/modules/performance-v2-settings/models/completeness-repair'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }

/** 构造一行合并后的部门目录行（含全部 DirectoryRow 字段） */
function directoryRow(partial: Partial<DirectoryRow>): DirectoryRow {
  return {
    orgId: 2,
    orgCode: '',
    orgName: '子公司B',
    fullName: '子公司B',
    orgType: null,
    upOrgId: 1,
    depth: 1,
    treeState: 1,
    directoryDetail: null,
    directoryKnown: true,
    active: true,
    temporary: false,
    selectable: true,
    directoryReason: '',
    persisted: true,
    configRoot: { id: 12, version: 4 },
    expectedVersion: 4,
    enabled: false,
    schemeId: 1001,
    evaluators: [{ staffId: 7, name: '乙', orgName: '', stationName: '', sortNo: 1 }],
    hierarchyComplete: false,
    relationComplete: false,
    conflictOrgIds: [],
    conflictOrgNames: [],
    ...partial
  }
}

describe('T-0038 flattenOrganizationTree（旧 departmentConfigModel.js:37-71）', () => {
  it('先序展平：depth/upOrgId/orgName 兜底与单对象包装', () => {
    const tree = {
      orgId: 1,
      shortName: '总公司',
      fullName: '宏发路桥总公司',
      subOrgs: [{ orgId: 2, fullName: '第一分公司', children: [{ orgId: 3, shortName: '项目部' }] }]
    }
    const rows = flattenOrganizationTree(tree)
    expect(rows.map((r) => [r.orgId, r.depth, r.upOrgId])).toEqual([
      [1, 0, null],
      [2, 1, 1],
      [3, 2, 2]
    ])
    // orgName = shortName || fullName；fullName = fullName || shortName
    expect(rows[0].orgName).toBe('总公司')
    expect(rows[0].fullName).toBe('宏发路桥总公司')
    expect(rows[1].orgName).toBe('第一分公司')
    // 无名组织兜底 '组织 <orgId>'
    expect(flattenOrganizationTree([{ orgId: 9 }])[0].orgName).toBe('组织 9')
  })

  it('重复 orgId 防环跳过、null orgId 剔除', () => {
    const rows = flattenOrganizationTree([
      { orgId: 1, subOrgs: [{ orgId: 1 }] },
      { orgId: null },
      { orgId: 2 }
    ])
    expect(rows.map((r) => r.orgId)).toEqual([1, 2])
  })
})

describe('T-0038 markHierarchyConflicts/mergeDepartmentDirectory（旧 :125-221）', () => {
  function conflictRow(orgId: number, upOrgId: number | null, enabled: boolean) {
    return {
      orgId,
      orgCode: '',
      orgName: '部门' + orgId,
      fullName: '部门' + orgId,
      orgType: null,
      upOrgId,
      depth: 0,
      treeState: 1,
      enabled,
      conflictOrgIds: [] as unknown[],
      conflictOrgNames: [] as unknown[]
    }
  }

  it('启用的上下级两端互相标记冲突；override 停用一端即消除', () => {
    const rows = [conflictRow(1, null, true), conflictRow(2, 1, true), conflictRow(3, null, false)]
    const marked = markHierarchyConflicts(rows)
    expect(marked[0].conflictOrgIds).toEqual([2])
    expect(marked[0].conflictOrgNames).toEqual(['部门2'])
    expect(marked[1].conflictOrgIds).toEqual([1])
    expect(marked[2].conflictOrgIds).toEqual([])
    expect(markHierarchyConflicts(rows, { orgId: 2, enabled: false })[0].conflictOrgIds).toEqual([])
  })

  it('深度超过 50 的祖先链不再标记（旧 :194 depth < 50）', () => {
    // 52 层链全启用：底部与顶（相距 51 > 50）不标记，与第 2 层（相距 50）标记
    const chain = []
    for (let i = 1; i <= 52; i++) chain.push(conflictRow(i, i === 1 ? null : i - 1, true))
    const bottom = markHierarchyConflicts(chain)[51]
    expect(bottom.conflictOrgIds).not.toContain(1)
    expect(bottom.conflictOrgIds).toContain(2)
  })

  it('mergeDepartmentDirectory 合并配置、考评人克隆重编号、冲突标记与重复组织抛错', () => {
    const tree = { orgId: 1, shortName: 'A', subOrgs: [{ orgId: 2, shortName: 'B', upOrgId: 1 }] }
    const configItems = [
      {
        orgId: 1,
        configRoot: { id: 11, version: 3 },
        enabled: true,
        schemeId: 555,
        evaluators: [
          { staffId: 7, staffName: '乙', sortNo: 2 },
          { staffId: 6, name: '甲', sortNo: 1 }
        ],
        hierarchyComplete: true,
        relationComplete: false
      },
      { orgId: 2, configRoot: { id: 12, version: 0 }, enabled: false }
    ]
    const details = { '1': { orgId: 1, state: 1, deleteMark: 0, type: 0, isVirtual: 0 } }
    const rows = mergeDepartmentDirectory(tree, details, configItems)
    expect(rows[0].persisted).toBe(true)
    expect(rows[0].expectedVersion).toBe(3)
    expect(rows[0].selectable).toBe(true)
    // 考评人克隆：staffName 兜底进 name，排序后重编号 1..n
    expect(rows[0].evaluators.map((e) => [e.staffId, e.name, e.sortNo])).toEqual([
      [6, '甲', 1],
      [7, '乙', 2]
    ])
    expect(rows[0].hierarchyComplete).toBe(true)
    expect(rows[0].relationComplete).toBe(false)
    expect(rows[1].persisted).toBe(true)
    expect(rows[1].enabled).toBe(false)
    // orgId=2 未提供目录详情 → 不可配置
    expect(rows[1].directoryKnown).toBe(false)
    expect(rows[1].directoryReason).toBe('组织详情不可用，已禁止配置')
    // 父 1 启用 + 子 2 停用 → 无冲突
    expect(rows[0].conflictOrgIds).toEqual([])

    expect(() =>
      mergeDepartmentDirectory(tree, details, [
        { orgId: 1, configRoot: { id: 11, version: 1 } },
        { orgId: 1, configRoot: { id: 11, version: 1 } }
      ])
    ).toThrow('部门配置响应包含重复组织')
  })

  it('getExpectedVersion/evaluatorIds/DELIVERED_DEPARTMENT_VIEWS', () => {
    // cast：函数只消费 persisted/configRoot 两字段，最小行断言
    expect(
      getExpectedVersion({ persisted: true, configRoot: { id: 1, version: 5 } } as DirectoryRow)
    ).toBe(5)
    expect(getExpectedVersion({ persisted: false, configRoot: null } as DirectoryRow)).toBe(0)
    expect(getExpectedVersion(null)).toBe(0)
    expect(evaluatorIds([{ staffId: 3 }, 8])).toEqual([3, 8])
    expect(evaluatorIds(null)).toEqual([])
    expect(DELIVERED_DEPARTMENT_VIEWS).toEqual(['participation', 'evaluators'])
  })
})

describe('T-0038 parseDepartmentConfigResult/mapDepartmentSchemeOptions（旧 :100-122、:255-283）', () => {
  it('无回显正常；回显必须与所选周期一致；缺权威 configRoot 抛错', () => {
    const ok = { data: [{ orgId: 1, configRoot: { id: 11, version: 2 } }] }
    expect(parseDepartmentConfigResult(ok, PERIOD)).toEqual(ok.data)
    // 旧实现读 data.period 回显（旧 :102）；数组 data 上附加 period 属性
    // 是回显不一致分支可独立触发的形状（旧 :106-109，fail closed）
    const echoData: unknown[] = [{ orgId: 1, configRoot: { id: 11, version: 2 } }]
    ;(echoData as { period?: unknown }).period = { periodType: 'MONTHLY', periodKey: '2026-09' }
    expect(() => parseDepartmentConfigResult({ data: echoData }, PERIOD)).toThrow(
      '部门配置响应与所选考核周期不一致'
    )
    expect(() => parseDepartmentConfigResult({ data: { period: PERIOD } }, PERIOD)).toThrow(
      '部门配置响应与所选考核周期不一致'
    )
    expect(() => parseDepartmentConfigResult({ data: [{ orgId: 1 }] }, PERIOD)).toThrow(
      '部门配置响应缺少权威 configRoot'
    )
  })

  it('方案映射：版本 id 可选、null 哨兵禁选、字段缺失整列表异常', () => {
    const mapped = mapDepartmentSchemeOptions([
      { schemeId: 10, name: '部门甲方案', version: 2, enabledVersionId: 1001 },
      { schemeId: 11, name: '', version: 1, enabledVersionId: null }
    ])
    expect(mapped.ok).toBe(true)
    if (mapped.ok) {
      expect(mapped.options[0]).toEqual({
        key: 10,
        name: '部门甲方案',
        version: 2,
        label: '部门甲方案',
        value: 1001,
        selectable: true
      })
      expect(mapped.options[1]).toEqual({
        key: 11,
        name: '（名称未返回）',
        version: 1,
        label: '（名称未返回）（本期尚未启用）',
        value: '__UNAVAILABLE_11__',
        selectable: false
      })
    }
    expect(mapDepartmentSchemeOptions([{ schemeId: 1 }])).toEqual({ ok: false, options: [] })
    expect(departmentSchemeSelectableValues([{ schemeId: 10, enabledVersionId: 1001 }])).toEqual([
      1001
    ])
    expect(departmentSchemeSelectableValues([{ schemeId: 1 }])).toEqual([])
  })

  it('schemeNameForVersion 按 enabledVersionId 匹配而非根 id', () => {
    const schemes = [
      { schemeId: 10, name: '甲', enabledVersionId: 1001 },
      { schemeId: 10, name: '甲旧版', enabledVersionId: 1000 }
    ]
    expect(schemeNameForVersion(schemes, 1001)).toBe('甲')
    expect(schemeNameForVersion(schemes, 10)).toBeNull()
    expect(schemeNameForVersion(schemes, 9999)).toBeNull()
  })
})

describe('T-0038 参与/考评人草稿校验与 body（旧 departmentConfigModel.js:311-381）', () => {
  const schemes = [{ schemeId: 10, name: '部门甲方案', enabledVersionId: 1001 }]

  it('启用草稿：方案白名单 fail closed、考评人非空不重复', () => {
    // 父级未启用 → 无上下级冲突干扰，逐条断言单一错误
    const child = directoryRow({})
    const rows = [
      directoryRow({ orgId: 1, upOrgId: null, enabled: false, orgName: '总公司' }),
      child
    ]
    // 根 id 10 不在白名单（白名单只有版本 id 1001）
    expect(
      validateParticipationDraft(
        child,
        { enabled: true, schemeId: 10, evaluators: [7] },
        rows,
        [1001]
      )
    ).toEqual({ valid: false, errors: ['所选方案当前不可用，请重新选择'] })
    expect(
      validateParticipationDraft(
        child,
        { enabled: true, schemeId: 1001, evaluators: [] },
        rows,
        [1001]
      )
    ).toEqual({ valid: false, errors: ['至少选择一名考评人'] })
    expect(
      validateParticipationDraft(
        child,
        { enabled: true, schemeId: 1001, evaluators: [7, '7'] },
        rows,
        [1001]
      )
    ).toEqual({ valid: false, errors: ['考评人不能重复'] })
    // 白名单内的干净行：合法
    expect(
      validateParticipationDraft(
        directoryRow({ orgId: 5, upOrgId: null }),
        { enabled: true, schemeId: 1001, evaluators: [7] },
        rows,
        [1001]
      ).valid
    ).toBe(true)
    expect(validateParticipationDraft(null, null, [], [])).toEqual({
      valid: false,
      errors: ['请选择要配置的组织']
    })
  })

  it('启用草稿：上下级参与冲突文案与组织不可配置', () => {
    const parent = directoryRow({ orgId: 1, upOrgId: null, enabled: true, orgName: '总公司' })
    const child = directoryRow({})
    const result = validateParticipationDraft(
      child,
      { enabled: true, schemeId: 1001, evaluators: [7] },
      [parent, child],
      [1001]
    )
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('与 总公司 存在上下级参与冲突')
    const notSelectable = directoryRow({
      selectable: false,
      directoryReason: '临时或虚拟组织不能参与'
    })
    expect(
      validateParticipationDraft(
        notSelectable,
        { enabled: true, schemeId: 1001, evaluators: [7] },
        [],
        schemes.map((s) => s.enabledVersionId as number)
      )
    ).toEqual({ valid: false, errors: ['临时或虚拟组织不能参与'] })
  })

  it('考评人草稿：仅参与部门可配置', () => {
    expect(validateEvaluatorDraft(directoryRow({ enabled: false }), [7])).toEqual({
      valid: false,
      errors: ['仅参与考核的部门可以配置未来考评人']
    })
    expect(validateEvaluatorDraft(directoryRow({ enabled: true }), [7])).toEqual({
      valid: true,
      errors: []
    })
    expect(validateEvaluatorDraft(directoryRow({ enabled: true }), [])).toEqual({
      valid: false,
      errors: ['至少选择一名考评人']
    })
  })

  it('buildParticipationBody：停用沿用行上持久值；空串 schemeId 归 null', () => {
    const r = directoryRow({})
    expect(
      buildParticipationBody(PERIOD, r, { enabled: true, schemeId: 1001, evaluators: [7, 8] })
    ).toEqual({
      period: PERIOD,
      enabled: true,
      schemeId: 1001,
      evaluators: [7, 8],
      expectedVersion: 4
    })
    expect(buildParticipationBody(PERIOD, r, { enabled: false })).toEqual({
      period: PERIOD,
      enabled: false,
      schemeId: 1001,
      evaluators: [7],
      expectedVersion: 4
    })
    expect(
      buildParticipationBody(PERIOD, r, { enabled: true, schemeId: '', evaluators: [7] }).schemeId
    ).toBeNull()
  })

  it('buildEvaluatorsBody 与 createLogicalCommand（深拷贝 + 幂等键）', () => {
    const r = directoryRow({})
    expect(buildEvaluatorsBody(PERIOD, r, [7, 8])).toEqual({
      period: PERIOD,
      evaluatorIds: [7, 8],
      expectedVersion: 4
    })
    const body = { period: PERIOD, enabled: true }
    const command = createLogicalCommand('participation', 2, body, 'idem-1')
    expect(command).toEqual({ kind: 'participation', orgId: 2, body, idempotencyKey: 'idem-1' })
    body.enabled = false
    expect(command.body.enabled).toBe(true)
  })

  it('mapDepartmentValidationError：字段分类与明细定位、全量回退', () => {
    const draftEvaluators = [{ staffId: 7 }, { staffId: 8 }]
    expect(
      mapDepartmentValidationError({ data: { reasonCode: 'PERF_TEMP_ORG_FORBIDDEN' } }, [])
    ).toEqual({ organization: true, scheme: false, evaluators: false, evaluatorIds: [] })
    expect(
      mapDepartmentValidationError({ data: { reasonCode: 'PERF_SCHEME_NOT_FOUND' } }, [])
    ).toEqual({
      organization: false,
      scheme: true,
      evaluators: false,
      evaluatorIds: []
    })
    expect(
      mapDepartmentValidationError(
        {
          data: {
            reasonCode: 'PERF_DUPLICATE_EVALUATOR',
            details: [{ field: 'evaluatorIds[1]' }]
          }
        },
        draftEvaluators
      )
    ).toEqual({ organization: false, scheme: false, evaluators: true, evaluatorIds: [8] })
    expect(
      mapDepartmentValidationError(
        { data: { reasonCode: 'PERF_EVALUATOR_REQUIRED' } },
        draftEvaluators
      )
    ).toEqual({ organization: false, scheme: false, evaluators: true, evaluatorIds: [7, 8] })
    expect(mapDepartmentValidationError({ data: { reasonCode: 'PERF_UNKNOWN_CODE' } }, [])).toEqual(
      {
        organization: false,
        scheme: false,
        evaluators: false,
        evaluatorIds: []
      }
    )
  })
})

describe('T-0038 互评信封解析与矩阵（旧 mutualRelationModel.js）', () => {
  const envelope = (data: unknown) => ({ data })

  it('parseMutualRelationEnvelope：version 根、关系命名映射、周期回显一致', () => {
    const parsed = parseMutualRelationEnvelope(
      envelope({
        version: 3,
        participantOrgIds: [1, 2],
        items: [{ evaluatingOrgId: 1, evaluatedOrgId: 2 }],
        completeness: {
          complete: false,
          missingIncomingOrgIds: [2],
          missingOutgoingOrgIds: [],
          invalidRelations: [{ evaluatingOrgId: 1, evaluatedOrgId: 1, reasonCode: 'X' }],
          invalidEvaluatorOrgIds: [9]
        }
      }),
      PERIOD
    )
    expect(parsed.relationRoot).toEqual({ version: 3 })
    expect(parsed.version).toBe(3)
    expect(parsed.participants).toEqual([
      { orgId: 1, orgName: '' },
      { orgId: 2, orgName: '' }
    ])
    expect(parsed.relations).toEqual([{ sourceOrgId: 1, targetOrgId: 2 }])
    expect(parsed.completeness).toEqual({
      complete: false,
      missingIncoming: [2],
      missingOutgoing: [],
      invalidRelations: [{ evaluatingOrgId: 1, evaluatedOrgId: 1, reasonCode: 'X' }],
      invalidEvaluators: [9]
    })
    const firstCreate = parseMutualRelationEnvelope(envelope({ version: 0 }), PERIOD)
    expect(firstCreate.relationRoot).toBeNull()
    expect(
      parseMutualRelationEnvelope(
        envelope({ version: 1, period: { periodType: 'MONTHLY', periodKey: '2026-08' } }),
        PERIOD
      ).version
    ).toBe(1)
    expect(() =>
      parseMutualRelationEnvelope(
        envelope({ version: 1, period: { periodType: 'MONTHLY', periodKey: '2026-09' } }),
        PERIOD
      )
    ).toThrow('互评关系响应与所选考核周期不一致')
    expect(() => parseMutualRelationEnvelope(envelope({}), PERIOD)).toThrow(
      '互评关系响应与所选考核周期不一致'
    )
  })

  it('buildRelationMatrix/extractRelationsFromMatrix：对角线恒 false、非参与方忽略', () => {
    const participants = [
      { orgId: 1, orgName: 'A' },
      { orgId: 2, orgName: 'B' }
    ]
    const projection = buildRelationMatrix(participants, [
      { sourceOrgId: 1, targetOrgId: 2 },
      { sourceOrgId: 1, targetOrgId: 1 },
      { sourceOrgId: 1, targetOrgId: 99 }
    ])
    expect(projection.matrix).toEqual([
      [false, true],
      [false, false]
    ])
    expect(projection.relationSet).toEqual({ '1->2': true })
    expect(extractRelationsFromMatrix(participants, projection.matrix)).toEqual([
      { sourceOrgId: 1, targetOrgId: 2 }
    ])
  })

  it('validateRelationMatrix：自评错误、入向/出向缺失警告、空参与拦截', () => {
    expect(validateRelationMatrix([], [])).toEqual({
      valid: false,
      errors: ['没有参与部门，无法配置互评关系'],
      warnings: [],
      missingIncoming: [],
      missingOutgoing: []
    })
    const participants = [
      { orgId: 1, orgName: 'A' },
      { orgId: 2, orgName: 'B' }
    ]
    expect(
      validateRelationMatrix(participants, [
        [true, false],
        [false, false]
      ]).errors
    ).toEqual(['部门不能评价自身：A'])
    const result = validateRelationMatrix(participants, [
      [false, true],
      [false, false]
    ])
    expect(result.valid).toBe(true)
    // 1→2 单向：A 无入向、B 无出向
    expect(result.warnings).toEqual([
      '以下部门没有被任何部门评价（缺少入向关系）：A',
      '以下部门没有评价任何其他部门（缺少出向关系）：B'
    ])
    expect(result.missingIncoming).toEqual(['A'])
    expect(result.missingOutgoing).toEqual(['B'])
  })

  it('buildMutualRelationBody：wire 命名与版本兜底 0', () => {
    const participants = [{ orgId: 1 }, { orgId: 2 }]
    const matrix = [
      [false, true],
      [false, false]
    ]
    expect(buildMutualRelationBody(PERIOD, participants, matrix, 3)).toEqual({
      period: PERIOD,
      relations: [{ evaluatingOrgId: 1, evaluatedOrgId: 2 }],
      expectedVersion: 3
    })
    expect(buildMutualRelationBody(PERIOD, participants, matrix, Number.NaN).expectedVersion).toBe(
      0
    )
  })

  it('createRelationCommand/computeCompletenessSummary/mapRelationValidationError', () => {
    const body = buildMutualRelationBody(PERIOD, [{ orgId: 1 }], [[false]], 0)
    const command = createRelationCommand(body, 'idem-r1')
    expect(command.kind).toBe('mutual-relations')
    expect(command.idempotencyKey).toBe('idem-r1')
    expect(command.body).toEqual(body)
    expect(
      computeCompletenessSummary(
        {
          complete: true,
          missingIncoming: [1],
          missingOutgoing: [],
          invalidRelations: [{}],
          invalidEvaluators: []
        },
        [{ orgId: 1 }, { orgId: 2 }]
      )
    ).toEqual({
      complete: true,
      totalParticipants: 2,
      missingIncomingCount: 1,
      missingOutgoingCount: 0,
      invalidRelationCount: 1,
      invalidEvaluatorCount: 0,
      missingIncoming: [1],
      missingOutgoing: [],
      invalidRelations: [{}],
      invalidEvaluators: []
    })
    expect(
      mapRelationValidationError({ data: { reasonCode: 'PERF_RELATION_SELF_FORBIDDEN' } }).matrix
    ).toBe(true)
    expect(mapRelationValidationError({ data: { reasonCode: 'PERF_STALE_VERSION' } }).version).toBe(
      true
    )
    expect(
      mapRelationValidationError({ data: { reasonCode: 'PERF_PARTICIPANT_INACTIVE' } }).participants
    ).toBe(true)
    expect(mapRelationValidationError({ data: { reasonCode: 'PERF_OTHER' } })).toEqual({
      matrix: false,
      participants: false,
      version: false,
      general: true
    })
  })

  it('nextRelationVersionAfterSave：relationRoot.version 优先否则 +1（旧 Departments.vue:716-718）', () => {
    expect(
      nextRelationVersionAfterSave(
        { relationRoot: { version: 6 } } as ParsedMutualRelationEnvelope,
        5
      )
    ).toBe(6)
    expect(nextRelationVersionAfterSave(null, 5)).toBe(6)
    expect(
      nextRelationVersionAfterSave(
        { relationRoot: null, version: 0 } as ParsedMutualRelationEnvelope,
        0
      )
    ).toBe(1)
  })
})

describe('T-0038 发布组表单与载荷（旧 publicationGroupModel.js:27-126）', () => {
  it('parseGroupStatus 四态', () => {
    expect(parseGroupStatus('ENABLED')).toEqual({ label: '启用', type: 'success' })
    expect(parseGroupStatus('FROZEN')).toEqual({ label: '已冻结', type: 'info' })
    expect(parseGroupStatus('DISABLED')).toEqual({ label: '停用', type: 'info' })
    expect(parseGroupStatus(null, true)).toEqual({ label: '启用', type: 'success' })
    expect(parseGroupStatus(null, false)).toEqual({ label: '停用', type: 'info' })
  })

  it('validateGroupForm：名称/发布人/成员规则；发布人重复复用权限错误码（候选问题原样保留）', () => {
    expect(validateGroupForm({ name: '', publisherIds: [], staffIds: [] }).errors).toEqual([
      { code: 'PERF_GROUP_NAME_REQUIRED', message: '请填写发布组名称' },
      { code: 'PERF_PUBLISHER_REQUIRED', message: '至少选择一名发布人' },
      { code: 'PERF_GROUP_MEMBER_REQUIRED', message: '发布组至少需要一名员工成员' }
    ])
    expect(validateGroupForm({ name: 'a'.repeat(101), publisherIds: [1], staffIds: [1] })).toEqual({
      valid: false,
      errors: [{ code: 'PERF_GROUP_NAME_TOO_LONG', message: '发布组名称不能超过100个字符' }]
    })
    // 旧 :65 语义：发布人重复返回 PERF_PUBLISHER_PERMISSION_INVALID（疑似旧问题，登记不改）
    expect(validateGroupForm({ name: '组', publisherIds: [1, '1'], staffIds: [2] }).errors).toEqual(
      [{ code: 'PERF_PUBLISHER_PERMISSION_INVALID', message: '发布人不能重复' }]
    )
    expect(validateGroupForm({ name: '组', publisherIds: [1], staffIds: [2, '2'] }).errors).toEqual(
      [{ code: 'PERF_STAFF_GROUP_DUPLICATE', message: '同一员工不能重复加入发布组' }]
    )
    expect(validateGroupForm({ name: ' 组 ', publisherIds: [1], staffIds: [2] })).toEqual({
      valid: true,
      errors: []
    })
  })

  it('buildCreatePayload 无 expectedVersion；buildUpdatePayload 携带列表行 version', () => {
    const payload = buildCreatePayload(
      { name: ' A组 ', enabled: true, publisherIds: [1], staffIds: [2] },
      PERIOD
    )
    expect(payload).toEqual({
      effectiveFromPeriod: PERIOD,
      name: 'A组',
      publisherIds: [1],
      staffIds: [2],
      enabled: true
    })
    expect('expectedVersion' in payload).toBe(false)
    expect(
      buildUpdatePayload(
        { name: 'A组', enabled: false, publisherIds: [1], staffIds: [2] },
        PERIOD,
        7
      )
    ).toEqual({
      effectiveFromPeriod: PERIOD,
      name: 'A组',
      publisherIds: [1],
      staffIds: [2],
      enabled: false,
      expectedVersion: 7
    })
  })
})

describe('T-0038 候选分页/选择/过滤与展示（旧 publicationGroupModel.js:135-351）', () => {
  const rows = [
    { staffId: 1, name: '张三', publicationPermissionValid: true },
    { staffId: 2, name: '李四', publicationPermissionValid: false }
  ]

  it('parseCandidatePage：缺 data 兜底、page/pageSize 兜底、hasNext 严格', () => {
    expect(parseCandidatePage(null)).toEqual({
      items: [],
      page: 1,
      pageSize: 20,
      total: 0,
      hasNext: false
    })
    expect(
      parseCandidatePage({
        data: { items: rows, page: 0, pageSize: 0, total: undefined, hasNext: 1 }
      })
    ).toEqual({ items: rows, page: 1, pageSize: 20, total: 0, hasNext: false })
    expect(
      parseCandidatePage({ data: { items: rows, page: 3, pageSize: 50, total: 9, hasNext: true } })
    ).toEqual({ items: rows, page: 3, pageSize: 50, total: 9, hasNext: true })
  })

  it('toggle/isSelected/merge/rowsForDisplay 不改旧 map', () => {
    const selection = toggleCandidateSelection({}, rows[0])
    expect(isCandidateSelected(selection, 1)).toBe(true)
    expect(isCandidateSelected(selection, '1')).toBe(true)
    const toggled = toggleCandidateSelection(selection, rows[0])
    expect(isCandidateSelected(toggled, 1)).toBe(false)
    expect(isCandidateSelected(selection, 1)).toBe(true)
    const merged = mergeCandidatePage(
      [rows[0]],
      [
        { staffId: 1, name: '张三', publicationPermissionValid: true },
        { staffId: 3, name: '王五', publicationPermissionValid: true }
      ]
    )
    expect(merged.map((r) => r.staffId)).toEqual([1, 3])
    const display = candidateRowsForDisplay([rows[0]], { '2': rows[1] })
    expect(display.map((r) => r.staffId)).toEqual([1, 2])
  })

  it('filterCandidateRowsByKeyword：名称/工号不区分大小写子串匹配', () => {
    const staff = [
      { staffId: 101, name: 'Zhang San' },
      { staffId: 202, name: '李四' }
    ]
    expect(filterCandidateRowsByKeyword(staff, ' zhang ').map((r) => r.staffId)).toEqual([101])
    expect(filterCandidateRowsByKeyword(staff, '202').map((r) => r.staffId)).toEqual([202])
    expect(filterCandidateRowsByKeyword(staff, '')).toEqual(staff)
    expect(filterCandidateRowsByKeyword(null, 'x')).toEqual([])
  })

  it('findInvalidConfiguredPublishers/display/format 函数', () => {
    expect(findInvalidConfiguredPublishers(rows)).toEqual([rows[1]])
    expect(findInvalidConfiguredPublishers(null)).toEqual([])
    expect(displayPersonName({ name: ' 张三 ' })).toBe('张三')
    expect(displayPersonName({ name: '' })).toBe('未知')
    expect(displayPersonName({})).toBe('未知')
    expect(formatGroupMemberNames([{ staffId: 1, name: '张三' }, { staffId: 2 }])).toBe(
      '张三、未知'
    )
    expect(formatGroupMemberNames([])).toBe('-')
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe('月度 2026-08')
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '季度 2026-Q3'
    )
    expect(formatPeriodLabel({ periodType: 'WEEKLY', periodKey: 'W40' })).toBe('WEEKLY W40')
    expect(formatPeriodLabel({ periodType: 'MONTHLY' })).toBe('-')
    expect(
      formatGroupIdentities([
        { groupId: 1, name: 'A组' },
        { groupId: 2, name: 'B组' }
      ])
    ).toBe('A组、B组')
    expect(formatGroupIdentities([{ groupId: 1, name: '' }])).toBe('-')
    expect(formatGroupIdentities([])).toBe('-')
  })

  it('parseListChecks/expandDuplicateMemberships', () => {
    expect(parseListChecks(null)).toEqual({
      unassignedStaffCount: 0,
      duplicateMemberStaffIds: [],
      unassignedStaff: [],
      duplicateMemberships: []
    })
    const checks = parseListChecks({
      unassignedStaffCount: 2,
      duplicateMemberStaffIds: [5],
      unassignedStaff: [{ staffId: 6, name: '赵六' }],
      duplicateMemberships: [
        {
          staffId: 5,
          name: '钱五',
          groups: [
            { groupId: 1, name: 'A组' },
            { groupId: 2, name: 'B组' }
          ]
        }
      ]
    })
    expect(checks.unassignedStaffCount).toBe(2)
    const expanded = expandDuplicateMemberships(checks.duplicateMemberships, (groupId) =>
      groupId === 1 ? { groupId: 1, version: 3 } : null
    )
    expect(expanded).toEqual([
      {
        staffId: 5,
        name: '钱五',
        group: { groupId: 1, name: 'A组' },
        row: { groupId: 1, version: 3 }
      },
      { staffId: 5, name: '钱五', group: { groupId: 2, name: 'B组' }, row: null }
    ])
    expect(expandDuplicateMemberships(null)).toEqual([])
  })
})

describe('T-0038 恢复草案与预览快照（旧 publicationGroupModel.js:379-618）', () => {
  const group = (name: string, publisherIds: Array<OaId>, staffIds: Array<OaId>) => ({
    name,
    publisherIds,
    staffIds
  })

  it('buildRecoveryGroupRow/Groups：trim 与透传、非数组为空', () => {
    expect(buildRecoveryGroups([group(' A组 ', [1], [2, 3])])).toEqual([
      { name: 'A组', publisherIds: [1], staffIds: [2, 3] }
    ])
    expect(buildRecoveryGroups(null)).toEqual([])
    expect(buildRecoveryPreviewPayload(PERIOD, [group('A组', [1], [2])])).toEqual({
      commandDraft: {
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        groups: [{ name: 'A组', publisherIds: [1], staffIds: [2] }]
      }
    })
    const execute = buildRecoveryExecutePayload(PERIOD, [group('A组', [1], [2])], 'auth-ref-1')
    expect(execute).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-08' },
      groups: [{ name: 'A组', publisherIds: [1], staffIds: [2] }],
      previewAuthority: 'auth-ref-1'
    })
    expect(buildRecoveryExecutePayload(PERIOD, [], undefined).previewAuthority).toBe('')
  })

  it('validateRecoveryDraft：周期必选、至少一组、组内规则加前缀、跨组员工不可重复', () => {
    expect(validateRecoveryDraft(null, [group('A', [1], [2])]).errors).toEqual([
      { code: 'PERF_PERIOD_REQUIRED', message: '请先选择恢复目标考核期' }
    ])
    expect(validateRecoveryDraft(PERIOD, null).errors).toEqual([
      { code: 'PERF_GROUP_MEMBER_REQUIRED', message: '恢复草案至少需要一个发布组' }
    ])
    const draft = [group('', [], []), group('B组', [1], [3])]
    const result = validateRecoveryDraft(PERIOD, draft)
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual([
      { code: 'PERF_GROUP_NAME_REQUIRED', message: '发布组 1：请填写发布组名称' },
      { code: 'PERF_PUBLISHER_REQUIRED', message: '发布组 1：至少选择一名发布人' },
      { code: 'PERF_GROUP_MEMBER_REQUIRED', message: '发布组 1：发布组至少需要一名员工成员' }
    ])
    // 员工 2 同时出现在三组：恰好一条跨组诊断（staffId 去重）
    const cross = validateRecoveryDraft(PERIOD, [
      group('A组', [1], [2, 4]),
      group('B组', [1], [2]),
      group('C组', [1], [2])
    ])
    expect(cross.errors.filter((e) => e.code === 'PERF_STAFF_GROUP_DUPLICATE')).toEqual([
      {
        code: 'PERF_STAFF_GROUP_DUPLICATE',
        staffId: '2',
        message: '同一员工不能同时属于恢复草案中的多个发布组'
      }
    ])
    expect(validateRecoveryDraft(PERIOD, [group('A组', [1], [2])])).toEqual({
      valid: true,
      errors: []
    })
  })

  it('parseRecoveryPreviewData：authority/targetCycle/计数兜底', () => {
    const data = parseRecoveryPreviewData({
      executable: true,
      targetCycle: { cycleId: 9, periodType: 'MONTHLY', periodKey: '2026-08', state: 'CREATED' },
      currentGroups: [{ groupId: 1 }],
      proposedGroups: [{ name: 'A组' }],
      affectedEmployeeCount: 4,
      affectedConfigCount: 'x',
      affectedResultCount: 0,
      affectedMemberCount: 5,
      blockers: [{ code: 'X' }],
      previewAuthority: {
        ref: 'ref-1',
        expiresAt: '2026-11-12T00:00:00+08:00',
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        requestHash: '内部诊断不进展示模型'
      }
    })
    expect(data).toEqual({
      executable: true,
      targetCycle: { cycleId: 9, periodType: 'MONTHLY', periodKey: '2026-08', state: 'CREATED' },
      currentGroups: [{ groupId: 1 }],
      proposedGroups: [{ name: 'A组' }],
      affectedEmployeeCount: 4,
      affectedConfigCount: 0,
      affectedResultCount: 0,
      affectedMemberCount: 5,
      blockers: [{ code: 'X' }],
      previewAuthority: {
        ref: 'ref-1',
        expiresAt: '2026-11-12T00:00:00+08:00',
        period: { periodType: 'MONTHLY', periodKey: '2026-08' }
      }
    })
    expect(parseRecoveryPreviewData({ executable: true })).toEqual({
      executable: true,
      targetCycle: null,
      currentGroups: [],
      proposedGroups: [],
      affectedEmployeeCount: 0,
      affectedConfigCount: 0,
      affectedResultCount: 0,
      affectedMemberCount: 0,
      blockers: [],
      previewAuthority: null
    })
    expect(parseRecoveryPreviewData(null)).toBeNull()
  })

  it('recoveryPreviewMatchesDraft：保持旧 JSON 快照比较语义（候选问题登记）', () => {
    const groups = [group('A组', [1], [2, 3])]
    const snapshot = recoveryPreviewRequestOf(PERIOD, groups)
    expect(snapshot).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      groups: [{ name: 'A组', publisherIds: [1], staffIds: [2, 3] }]
    })
    expect(recoveryPreviewMatchesDraft(snapshot, PERIOD, groups)).toBe(true)
    expect(
      recoveryPreviewMatchesDraft(snapshot, { periodType: 'MONTHLY', periodKey: '2026-09' }, groups)
    ).toBe(false)
    // 组名 trim 后相同 → 快照仍匹配
    expect(recoveryPreviewMatchesDraft(snapshot, PERIOD, [group('A组 ', [1], [2, 3])])).toBe(true)
    expect(recoveryPreviewMatchesDraft(snapshot, PERIOD, [group('B组', [1], [2, 3])])).toBe(false)
    expect(recoveryPreviewMatchesDraft(snapshot, PERIOD, [group('A组', [1], [2])])).toBe(false)
    expect(recoveryPreviewMatchesDraft(null, PERIOD, groups)).toBe(false)
  })
})

describe('T-0038 完整性分组/汇总/文案与修复路由（旧 completenessGroups.js）', () => {
  const issues: PreflightIssue[] = [
    { code: 'PERF_SCHEME_REQUIRED', fields: ['employee.personalSchemeId'] },
    { code: 'PERF_SCHEME_REQUIRED', fields: ['employee.personalSchemeId'] },
    { code: 'PERF_EVALUATOR_REQUIRED', fields: ['department.evaluators'] },
    { code: 'PERF_UNKNOWN_CODE', fields: ['something.unknown'] },
    { code: 'PERF_INVALID_CONFIRM_DAYS', fields: ['settings.confirmWorkdays'] }
  ]

  it('fieldPathOf/stableCodeOf/groupKeyForPath/businessLabelForPath/issueExplanation', () => {
    expect(fieldPathOf({ fields: [42, 'employee.templateId', 'x'] })).toBe('employee.templateId')
    expect(fieldPathOf({ fields: [] })).toBe('')
    expect(fieldPathOf(null)).toBe('')
    expect(stableCodeOf({ code: 'X' })).toBe('X')
    expect(stableCodeOf({})).toBe('')
    expect(groupKeyForPath('settings.x')).toBe('overall')
    expect(groupKeyForPath('workCalendar')).toBe('overall')
    expect(groupKeyForPath('ownerDecisions.a')).toBe('overall')
    expect(groupKeyForPath('employee.x')).toBe('employee')
    expect(groupKeyForPath('department.x')).toBe('department')
    expect(groupKeyForPath('dependencies.x')).toBe('dependency')
    expect(groupKeyForPath('')).toBe('other')
    expect(groupKeyForPath('nope.x')).toBe('other')
    expect(businessLabelForPath('employee.templateId')).toBe('员工考核表')
    expect(businessLabelForPath('nope.x')).toBe('')
    expect(issueExplanation('PERF_SCHEME_REQUIRED')).toBe('未绑定可用的系数方案')
    expect(issueExplanation('PERF_NOT_REGISTERED')).toBe('')
    expect(UNRESOLVED_ITEM_LABEL).toBe('未识别的检查项')
    expect(UNRESOLVED_ISSUE_LABEL).toBe('未识别的检查结论')
  })

  it('groupIssues：分组/聚合/稳定排序，计数和恒等于服务端 issue 数', () => {
    const groups = groupIssues(issues)
    expect(groups.map((g) => g.key)).toEqual(['overall', 'employee', 'department', 'other'])
    const employee = groups.find((g) => g.key === 'employee')
    expect(employee?.issueCount).toBe(2)
    expect(employee?.issues[0]).toEqual({
      fieldPath: 'employee.personalSchemeId',
      fields: ['employee.personalSchemeId'],
      code: 'PERF_SCHEME_REQUIRED',
      label: '个人系数方案',
      explanation: '未绑定可用的系数方案',
      repairRoute: '/performance/settings/personal-schemes',
      occurrences: 2
    })
    const other = groups.find((g) => g.key === 'other')
    expect(other?.issues[0].label).toBe('')
    expect(other?.issues[0].explanation).toBe('')
    expect(other?.issues[0].repairRoute).toBeNull()
    const overall = groups.find((g) => g.key === 'overall')
    expect(overall?.issues[0].repairRoute).toBe('/performance/settings/general')
    const department = groups.find((g) => g.key === 'department')
    expect(department?.issues[0].repairRoute).toBe('/performance/settings/departments')
    expect(issueTotal(groups)).toBe(issues.length)
    // 乱序输入产生同一稳定视图
    const projected = (list: ReturnType<typeof groupIssues>) =>
      JSON.stringify(
        list.map((g) => [g.key, g.issues.map((i) => [i.fieldPath, i.code, i.occurrences])])
      )
    expect(projected(groupIssues([...issues].reverse()))).toBe(projected(groups))
    expect(groupIssues(null)).toEqual([])
  })

  it('repairRouteForPath：字段级优先、组级回退、无路由为 null；两文件组判定一致', () => {
    expect(repairRouteForPath('employee.templateId')).toBe('/performance/settings/templates')
    expect(repairRouteForPath('department.scheme.items')).toBe(
      '/performance/settings/department-schemes'
    )
    expect(FIELD_REPAIR_ROUTES['employee.publishGroupId']).toBe(
      '/performance/settings/publication-groups'
    )
    expect(repairRouteForPath('employee.identity')).toBe('/performance/settings/employees')
    expect(repairRouteForPath('settings.displayScale')).toBe('/performance/settings/general')
    expect(repairRouteForPath('dependencies.x')).toBeNull()
    expect(repairRouteForPath('nope.x')).toBeNull()
    // knownFieldPaths 的每个冻结路径：两文件的组 key 判定一致
    knownFieldPaths().forEach((path) => {
      expect(groupKeyForRepair(path)).toBe(groupKeyForPath(path))
    })
  })

  it('runStatusView/subjectTypeLabel/subjectTally/summaryView/blocked 汇总', () => {
    expect(runStatusView('ELIGIBLE')).toEqual({
      label: '检查通过',
      tag: 'success',
      alert: 'success'
    })
    expect(runStatusView('ELIGIBLE_WITH_BLOCKED_SUBJECTS').alert).toBe('error')
    expect(runStatusView('GLOBAL_BLOCKED').label).toBe('存在全局阻塞项，修复后需重新检查')
    expect(runStatusView('MYSTERY')).toEqual({
      label: '结果状态未识别',
      tag: 'warning',
      alert: 'warning'
    })
    expect(subjectTypeLabel('EMPLOYEE')).toBe('员工')
    expect(subjectTypeLabel('DEPARTMENT')).toBe('部门')
    expect(subjectTypeLabel('ROBOT')).toBe('未识别的检查对象')
    const subjects = [
      { subjectType: 'EMPLOYEE', status: 'ELIGIBLE' },
      { subjectType: 'EMPLOYEE', status: 'BLOCKED' },
      { subjectType: 'DEPARTMENT', status: 'BLOCKED' },
      { subjectType: 'ALIEN', status: 'BLOCKED' }
    ]
    expect(subjectTally(subjects)).toEqual({
      employees: { total: 2, blocked: 1 },
      departments: { total: 1, blocked: 1 },
      unresolved: 1
    })
    const withSummary = summaryView({
      subjects,
      summary: {
        eligibleEmployees: 1,
        blockedEmployees: 1,
        eligibleDepartments: 0,
        blockedDepartments: 1,
        globalErrors: 2
      }
    })
    expect(withSummary).toEqual({
      employees: { eligible: 1, blocked: 1 },
      departments: { eligible: 0, blocked: 1 },
      globalErrors: 2,
      countedFromServer: true,
      unresolvedSubjects: 1
    })
    // 无 summary：以对象事实回退
    const fallback = summaryView({ subjects })
    expect(fallback.employees).toEqual({ eligible: 1, blocked: 1 })
    expect(fallback.departments).toEqual({ eligible: 0, blocked: 1 })
    expect(fallback.countedFromServer).toBe(false)
    expect(fallback.globalErrors).toBe(0)
    expect(blockedSubjectTotal({ subjects })).toBe(2)
    // 未识别类型的阻塞对象同样计入文案（旧 :404-424 以 label 计数）
    expect(blockedObjectText(subjects)).toBe('员工 1 个、部门 1 个、未识别的检查对象 1 个')
    expect(blockedObjectText([])).toBe('')
    expect(unresolvedSubjectNote()).toContain('不会用对象编号代替')
  })

  it('checkedAtLabel：截断到分钟且不依赖浏览器时区', () => {
    expect(checkedAtLabel('2026-11-01T09:30:00+08:00')).toBe('2026-11-01 09:30')
    // 不足 16 字符（缺分钟两位）不接受
    expect(checkedAtLabel('2026-11-01T09:3')).toBe('')
    expect(checkedAtLabel(undefined)).toBe('')
  })
})

describe('Jackson null -> "" 空串穿透防御（部门树/冲突/考评人排序/方案名）', () => {
  it('flattenOrganizationTree：子节点 upOrgId 为 "" 时回退父 orgId 并触发层级冲突标记', () => {
    const tree = {
      orgId: 1,
      shortName: '总部',
      upOrgId: '',
      subOrgs: [{ orgId: 2, shortName: '子部门', upOrgId: '' }]
    }
    const flat = flattenOrganizationTree(tree)
    expect(flat.map((r) => [r.orgId, r.upOrgId])).toEqual([
      [1, null],
      [2, 1]
    ])
    const marked = markHierarchyConflicts([
      { ...flat[0], enabled: true },
      { ...flat[1], enabled: true }
    ])
    expect(marked[0]).toMatchObject({ conflictOrgIds: [2] })
    expect(marked[1]).toMatchObject({ conflictOrgIds: [1] })
  })

  it('markHierarchyConflicts：孤立节点 upOrgId 为 "" 时安全停止上溯（不因 Number("")===0 崩溃或误报）', () => {
    const marked = markHierarchyConflicts([
      { orgId: 0, upOrgId: null, orgName: '根0', enabled: true },
      { orgId: 10, upOrgId: '', orgName: '孤立部门', enabled: true }
    ])
    expect(marked[0]).toMatchObject({ conflictOrgIds: [] })
    expect(marked[1]).toMatchObject({ conflictOrgIds: [] })
  })

  it('cloneEvaluators：sortNo 为 "" / 空白 / 非数字时回退 index+1 并保持原始顺序', () => {
    const cloned = cloneEvaluators([
      { staffId: 101, name: '张三', sortNo: 1 },
      { staffId: 102, name: '李四', sortNo: '' },
      { staffId: 103, name: '王五', sortNo: '   ' },
      { staffId: 104, name: '赵六', sortNo: 'abc' },
      { staffId: 105, name: '孙七', sortNo: null }
    ])
    expect(cloned.map((e) => [e.staffId, e.sortNo])).toEqual([
      [101, 1],
      [102, 2],
      [103, 3],
      [104, 4],
      [105, 5]
    ])
  })

  it('schemeNameForVersion：versionId 为 "" 或 null 时直接返回 null', () => {
    const schemes = [{ schemeId: 10, name: '甲', enabledVersionId: 1001 }]
    expect(schemeNameForVersion(schemes, '')).toBeNull()
    expect(schemeNameForVersion(schemes, null)).toBeNull()
  })

  it('getDirectoryEligibility：deleteMark 为 "" 不误判正常，orgId 与 expectedOrgId 同为空串返回不可用', () => {
    const deletedEmpty: DirectoryDetail = JSON.parse('{"orgId":1,"state":1,"deleteMark":""}')
    expect(getDirectoryEligibility(deletedEmpty, 1)).toEqual({
      known: true,
      active: false,
      temporary: false,
      selectable: false,
      reason: '组织已停用或删除'
    })
    const emptyOrgDetail: DirectoryDetail = JSON.parse('{"orgId":"","state":1,"deleteMark":0}')
    expect(getDirectoryEligibility(emptyOrgDetail, '')).toEqual({
      known: false,
      active: false,
      temporary: false,
      selectable: false,
      reason: '组织详情不可用，已禁止配置'
    })
  })

  it('parseDepartmentConfigResult：orgId 或 configRoot.id 为 "" 时抛缺少权威 configRoot', () => {
    expect(() =>
      parseDepartmentConfigResult(
        { data: [{ orgId: '', configRoot: { id: 'c1', version: 1 } }] },
        PERIOD
      )
    ).toThrow('部门配置响应缺少权威 configRoot')
    expect(() =>
      parseDepartmentConfigResult(
        { data: [{ orgId: 1, configRoot: { id: '', version: 1 } }] },
        PERIOD
      )
    ).toThrow('部门配置响应缺少权威 configRoot')
  })
})
