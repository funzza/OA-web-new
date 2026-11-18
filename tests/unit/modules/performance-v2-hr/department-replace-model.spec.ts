import { describe, expect, it } from 'vitest'
import {
  buildExecuteBody,
  buildPreviewBody,
  buildPreviewRequestContext,
  canExecuteNow,
  canPreviewNow,
  extractPreviewAuthorityRef,
  findDepartmentTarget,
  isReplaceStaleError,
  parseDepartmentTargetsEnvelope,
  parsePreviewEnvelope,
  previewRequestMatchesPage
} from '@/modules/performance-v2-hr/composables/departmentReplaceModel'
import {
  buildDepartmentReplacePreviewView,
  deriveEvaluatedDepartmentCount,
  deriveScoringRelationCount,
  formatDepartmentReplaceImpactSummary,
  missingDepartmentImpactSummary
} from '@/modules/performance-v2-hr/composables/departmentReplacePreview'
import type { DepartmentReplaceTarget } from '@/modules/performance-v2-hr/composables/departmentReplaceModel'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-10' }

/** B 类候选行冻结面（含应被丢弃的多余服务端字段） */
const RAW_TARGET = {
  evaluatingOrgId: 11,
  evaluatingOrgName: '工程管理部',
  evaluatorId: 7,
  evaluatorName: '张三',
  assignmentVersion: 3,
  batchId: 901,
  batchState: 'DRAFT',
  batchVersion: 2,
  deptPeriod: { id: 55, version: 6 },
  stageState: 'MUTUAL_OPEN',
  memberCount: 4,
  frozenTargetSet: [1, 2],
  affectedSetHash: 'hash-should-drop'
}

/** 可执行预览信封（三版本值刻意互不相同以锁住映射） */
const EXECUTABLE_PREVIEW_ENVELOPE = {
  code: 0,
  data: {
    executable: true,
    reasonCode: null,
    frozenTargetSet: { evaluatedOrgIds: [21, 22] },
    affectedCount: 4,
    affectedSetHash: 'set-hash',
    affectedOpenItems: [
      { evaluatedOrgId: 21, evaluatedOrgName: '综合管理部' },
      { evaluatedOrgId: 22, evaluatedOrgName: '安全监察部' }
    ],
    sourceVersions: { deptPeriodVersion: 6, assignmentVersion: 3, batchVersion: 2 },
    deptCompletionStateBefore: 'PARTIAL',
    previewAuthority: {
      ref: 'auth-ref-1',
      actorUserId: 1001,
      expiresAt: '2026-11-01T00:00:00Z'
    },
    safePostStateSummary: { text: '投影' }
  }
}

function errorOfReason(reasonCode: string, message = '业务失败'): unknown {
  return { code: -1, message, data: { reasonCode, details: [] } }
}

describe('部门考评人替换模型层 (department-replace-model.spec.ts)', () => {
  describe('parseDepartmentTargetsEnvelope 候选信封解析', () => {
    it('按冻结面逐字段解析并丢弃服务端多余字段', () => {
      const parsed = parseDepartmentTargetsEnvelope({
        code: 0,
        data: { items: [RAW_TARGET], total: 1, page: 1, pageSize: 50, hasNext: false }
      })
      expect(parsed.items).toHaveLength(1)
      expect(parsed.items[0]).toEqual({
        evaluatingOrgId: 11,
        evaluatingOrgName: '工程管理部',
        evaluatorId: 7,
        evaluatorName: '张三',
        assignmentVersion: 3,
        batchId: 901,
        batchState: 'DRAFT',
        batchVersion: 2,
        deptPeriod: { id: 55, version: 6 },
        stageState: 'MUTUAL_OPEN',
        memberCount: 4
      })
    })

    it('分页字段缺省即畸形，fail-closed 拒绝（LI-142 #8 统一口径）', () => {
      expect(() => parseDepartmentTargetsEnvelope({ data: { items: [RAW_TARGET] } })).toThrow(
        '分页'
      )
    })

    it('分页字段逐项严格校验：缺字段/非法值即拒绝，合法信封逐字段透传', () => {
      const full = { items: [RAW_TARGET], total: 1, page: 1, pageSize: 50, hasNext: false }
      // 缺省分页字段即畸形（与旧宽松兜底口径决裂，对齐 api 侧 assert）
      const without = (key: string) => ({
        data: Object.fromEntries(Object.entries(full).filter(([k]) => k !== key))
      })
      expect(() => parseDepartmentTargetsEnvelope(without('total'))).toThrow('分页总数')
      expect(() => parseDepartmentTargetsEnvelope({ data: { ...full, total: -1 } })).toThrow(
        '分页总数'
      )
      expect(() => parseDepartmentTargetsEnvelope({ data: { ...full, page: 0 } })).toThrow(
        '分页页码'
      )
      expect(() => parseDepartmentTargetsEnvelope({ data: { ...full, page: '1' } })).toThrow(
        '分页页码'
      )
      expect(() => parseDepartmentTargetsEnvelope(without('pageSize'))).toThrow('分页大小')
      expect(() => parseDepartmentTargetsEnvelope(without('hasNext'))).toThrow('分页标记')
      expect(() => parseDepartmentTargetsEnvelope({ data: { ...full, hasNext: 'false' } })).toThrow(
        '分页标记'
      )
      expect(() =>
        parseDepartmentTargetsEnvelope({ data: { ...full, items: [], hasNext: true } })
      ).toThrow('分页不再推进')
      // 合法信封（page=2/pageSize=50 原值透传，不被改写为缺省值）
      const parsed = parseDepartmentTargetsEnvelope({
        code: 0,
        data: { items: [RAW_TARGET], total: 7, page: 2, pageSize: 50, hasNext: true }
      })
      expect(parsed.total).toBe(7)
      expect(parsed.page).toBe(2)
      expect(parsed.pageSize).toBe(50)
      expect(parsed.hasNext).toBe(true)
      expect(parsed.items).toHaveLength(1)
    })

    it('空候选周期放行：total=0 且 pageSize=0 的合成信封仍解析为空态（不误拒）', () => {
      // getAll 跨页聚合对空候选周期合成 pageSize=allItems.length=0（旧前端
      // departmentReplaceApi.js:216-222 同行为）；pageSize 与 api 侧 assert
      // 同口径只要求非负整数，空态不得被误判为畸形分页。
      const parsed = parseDepartmentTargetsEnvelope({
        code: 0,
        data: { items: [], total: 0, page: 1, pageSize: 0, hasNext: false }
      })
      expect(parsed.items).toEqual([])
      expect(parsed.total).toBe(0)
      expect(parsed.pageSize).toBe(0)
      // pageSize 为负仍属畸形
      expect(() =>
        parseDepartmentTargetsEnvelope({
          data: { items: [], total: 0, page: 1, pageSize: -1, hasNext: false }
        })
      ).toThrow('分页大小')
    })

    it('缺少有效字段逐项 fail-closed 拒绝', () => {
      expect(() => parseDepartmentTargetsEnvelope({ data: null })).toThrow()
      expect(() => parseDepartmentTargetsEnvelope({ data: { items: 'x' } })).toThrow()
      expect(() =>
        parseDepartmentTargetsEnvelope({ data: { items: [{ ...RAW_TARGET, evaluatingOrgId: 0 }] } })
      ).toThrow('评价部门标识')
      expect(() =>
        parseDepartmentTargetsEnvelope({
          data: { items: [{ ...RAW_TARGET, batchVersion: -1 }] }
        })
      ).toThrow('批次版本')
      expect(() =>
        parseDepartmentTargetsEnvelope({ data: { items: [{ ...RAW_TARGET, deptPeriod: null }] } })
      ).toThrow('部门周期标识')
    })
  })

  describe('parsePreviewEnvelope 预览信封解析', () => {
    it('executable 强校验 sourceVersions 双版本与 previewAuthority.ref', () => {
      const parsed = parsePreviewEnvelope(EXECUTABLE_PREVIEW_ENVELOPE)
      expect(parsed.executable).toBe(true)
      expect(parsed.sourceVersions).toEqual({
        deptPeriodVersion: 6,
        assignmentVersion: 3,
        batchVersion: 2,
        currentItemVersions: null
      })
      expect(extractPreviewAuthorityRef(parsed)).toBe('auth-ref-1')
    })

    it('previewAuthority.actorUserId 原样透传（含数字与 Jackson2Object 空串兼容）', () => {
      const parsedNum = parsePreviewEnvelope(EXECUTABLE_PREVIEW_ENVELOPE)
      expect(parsedNum.previewAuthority).toEqual({
        ref: 'auth-ref-1',
        actorUserId: 1001,
        expiresAt: '2026-11-01T00:00:00Z'
      })
      if (parsedNum.previewAuthority && typeof parsedNum.previewAuthority === 'object') {
        expect(parsedNum.previewAuthority.actorUserId).toBe(1001)
      }

      const parsedEmpty = parsePreviewEnvelope({
        data: {
          ...EXECUTABLE_PREVIEW_ENVELOPE.data,
          previewAuthority: { ref: 'auth-ref-2', actorUserId: '' }
        }
      })
      expect(parsedEmpty.previewAuthority).toEqual({ ref: 'auth-ref-2', actorUserId: '' })
      if (parsedEmpty.previewAuthority && typeof parsedEmpty.previewAuthority === 'object') {
        expect(parsedEmpty.previewAuthority.actorUserId).toBe('')
      }
    })

    it('executable=true 时缺 sourceVersions/授权/版本任一即拒绝', () => {
      const data = EXECUTABLE_PREVIEW_ENVELOPE.data
      expect(() => parsePreviewEnvelope({ data: { ...data, sourceVersions: undefined } })).toThrow(
        'sourceVersions'
      )
      expect(() =>
        parsePreviewEnvelope({
          data: { ...data, sourceVersions: { deptPeriodVersion: 6 } }
        })
      ).toThrow('assignmentVersion')
      expect(() =>
        parsePreviewEnvelope({ data: { ...data, previewAuthority: { ref: ' ' } } })
      ).toThrow('预览授权')
      expect(() => parsePreviewEnvelope({ data: { ...data, executable: null } })).toThrow(
        'executable'
      )
    })

    it('不可执行预览允许缺 sourceVersions（reasonCode 透传）及 Jackson2Object 空串归一', () => {
      const parsed = parsePreviewEnvelope({
        data: {
          executable: false,
          reasonCode: 'PERF_STAGE_CLOSED',
          frozenTargetSet: '',
          affectedCount: '',
          deptCompletionStateBefore: '',
          sourceVersions: { deptPeriodVersion: 6, assignmentVersion: 3, batchVersion: '' }
        }
      })
      expect(parsed.executable).toBe(false)
      expect(parsed.reasonCode).toBe('PERF_STAGE_CLOSED')
      expect(parsed.frozenTargetSet).toBeNull()
      expect(parsed.affectedCount).toBeNull()
      expect(parsed.deptCompletionStateBefore).toBeNull()
      expect(parsed.sourceVersions?.batchVersion).toBeNull()
    })
  })

  describe('buildPreviewBody 预览体构造', () => {
    it('恰 {commandDraft:{period,fromEvaluatorId,toEvaluatorId,reason}} 且 reason 去空白', () => {
      const body = buildPreviewBody(PERIOD, 7, 9, '  岗位调动  ')
      expect(body).toEqual({
        commandDraft: {
          period: { periodType: 'MONTHLY', periodKey: '2026-10' },
          fromEvaluatorId: 7,
          toEvaluatorId: 9,
          reason: '岗位调动'
        }
      })
      expect(Object.keys(body.commandDraft)).toHaveLength(4)
    })

    it('同考评人/缺原因/缺周期逐项拒绝', () => {
      expect(() => buildPreviewBody(PERIOD, 7, 7, '原因')).toThrow('同一考评人')
      expect(() => buildPreviewBody(PERIOD, 7, 9, '  ')).toThrow('替换原因')
      expect(() => buildPreviewBody(null, 7, 9, '原因')).toThrow('显式考核周期')
      expect(() => buildPreviewBody(PERIOD, 0, 9, '原因')).toThrow('被替换考评人')
    })
  })

  describe('buildExecuteBody 乐观锁字段映射与「不得混用」约束', () => {
    it('expectedVersion=deptPeriodVersion 且 expectedAssignmentVersion=assignmentVersion', () => {
      const preview = parsePreviewEnvelope(EXECUTABLE_PREVIEW_ENVELOPE)
      const body = buildExecuteBody(PERIOD, 7, 9, '岗位调动', preview)
      // 三版本值互不相同（6/3/2）：值断言即锁死映射方向不串位
      expect(body.expectedVersion).toBe(6)
      expect(body.expectedAssignmentVersion).toBe(3)
      expect(body.expectedVersion).not.toBe(preview.sourceVersions!.assignmentVersion)
      expect(body.expectedAssignmentVersion).not.toBe(preview.sourceVersions!.deptPeriodVersion)
      expect(body.previewAuthority).toEqual({ ref: 'auth-ref-1' })
      expect(Object.keys(body).sort()).toEqual(
        [
          'period',
          'fromEvaluatorId',
          'toEvaluatorId',
          'reason',
          'expectedVersion',
          'expectedAssignmentVersion',
          'previewAuthority'
        ].sort()
      )
    })

    it('batchVersion 绝不进入执行体（不得当两者）', () => {
      const preview = parsePreviewEnvelope(EXECUTABLE_PREVIEW_ENVELOPE)
      const body = buildExecuteBody(PERIOD, 7, 9, '岗位调动', preview)
      expect('batchVersion' in body).toBe(false)
      expect(JSON.stringify(body)).not.toContain('batchVersion')
    })

    it('预览不可执行/缺授权/缺版本逐项拒绝', () => {
      const stalePreview = parsePreviewEnvelope({
        data: { executable: false, reasonCode: 'PERF_PREVIEW_EXPIRED' }
      })
      expect(() => buildExecuteBody(PERIOD, 7, 9, '原因', stalePreview)).toThrow(
        '预览不可执行，不能提交替换'
      )
      const noAuth = parsePreviewEnvelope({
        data: {
          executable: true,
          sourceVersions: { deptPeriodVersion: 6, assignmentVersion: 3 },
          previewAuthority: { ref: 'auth' }
        }
      })
      noAuth.previewAuthority = null
      expect(() => buildExecuteBody(PERIOD, 7, 9, '原因', noAuth)).toThrow('预览授权')
      const noVersion = parsePreviewEnvelope({
        data: {
          executable: true,
          sourceVersions: { deptPeriodVersion: 6, assignmentVersion: 3 },
          previewAuthority: { ref: 'auth' }
        }
      })
      noVersion.sourceVersions!.deptPeriodVersion = null
      expect(() => buildExecuteBody(PERIOD, 7, 9, '原因', noVersion)).toThrow('expectedVersion')
    })
  })

  describe('canPreviewNow / canExecuteNow', () => {
    const target = parseDepartmentTargetsEnvelope({
      data: { items: [RAW_TARGET], total: 1, page: 1, pageSize: 50, hasNext: false }
    }).items[0]

    it('预览需权限+周期+双考评人+原因齐备', () => {
      expect(canPreviewNow(target, true, PERIOD, false, 7, 9, '原因')).toBe(true)
      expect(canPreviewNow(target, false, PERIOD, false, 7, 9, '原因')).toBe(false)
      expect(canPreviewNow(target, true, PERIOD, true, 7, 9, '原因')).toBe(false)
      expect(canPreviewNow(target, true, PERIOD, false, 7, null, '原因')).toBe(false)
      expect(canPreviewNow(target, true, PERIOD, false, 7, 9, '')).toBe(false)
    })

    it('执行另需可执行预览 + 授权 + 双版本', () => {
      const preview = parsePreviewEnvelope(EXECUTABLE_PREVIEW_ENVELOPE)
      expect(canExecuteNow(target, true, PERIOD, false, 7, 9, '原因', preview)).toBe(true)
      expect(canExecuteNow(target, true, PERIOD, false, 7, 9, '原因', null)).toBe(false)
      expect(
        canExecuteNow(target, true, PERIOD, false, 7, 9, '原因', { ...preview, executable: false })
      ).toBe(false)
    })
  })

  describe('isReplaceStaleError 冲突判定（含本页特有的 PERF_FINAL_STAGE_REQUIRED）', () => {
    it('六个 reason 全部判定为 stale', () => {
      for (const reason of [
        'PERF_STALE_VERSION',
        'PERF_CONCURRENT_UPDATE',
        'PERF_PREVIEW_STALE',
        'PERF_PREVIEW_EXPIRED',
        'PERF_HARD_LOCKED',
        'PERF_FINAL_STAGE_REQUIRED'
      ]) {
        expect(isReplaceStaleError(errorOfReason(reason))).toBe(true)
      }
    })

    it('其余 reason 与非 Result 错误不判 stale', () => {
      expect(isReplaceStaleError(errorOfReason('PERF_STAGE_CLOSED'))).toBe(false)
      expect(isReplaceStaleError(errorOfReason('PERF_FORBIDDEN'))).toBe(false)
      expect(isReplaceStaleError(new Error('网络错误'))).toBe(false)
      expect(isReplaceStaleError(null)).toBe(false)
    })
  })

  describe('预览绑定与候选定位', () => {
    const items: DepartmentReplaceTarget[] = parseDepartmentTargetsEnvelope({
      data: { items: [RAW_TARGET], total: 1, page: 1, pageSize: 50, hasNext: false }
    }).items

    it('buildPreviewRequestContext + previewRequestMatchesPage 绑定周期+orgId+双考评人+原因', () => {
      const draft = buildPreviewBody(PERIOD, 7, 9, '岗位调动').commandDraft
      const ctx = buildPreviewRequestContext(PERIOD, items[0], 7, 9, draft)
      expect(ctx).toEqual({
        periodType: 'MONTHLY',
        periodKey: '2026-10',
        orgId: 11,
        fromEvaluatorId: 7,
        toEvaluatorId: 9,
        commandDraft: draft
      })
      expect(previewRequestMatchesPage(ctx, PERIOD, items[0], 7, 9, '岗位调动')).toBe(true)
      expect(
        previewRequestMatchesPage(
          ctx,
          { periodType: 'QUARTERLY', periodKey: '2026-Q4' },
          items[0],
          7,
          9,
          '岗位调动'
        )
      ).toBe(false)
      expect(previewRequestMatchesPage(ctx, PERIOD, items[0], 7, 10, '岗位调动')).toBe(false)
      expect(previewRequestMatchesPage(ctx, PERIOD, items[0], 7, 9, '改了原因')).toBe(false)
    })

    it('findDepartmentTarget 按 orgId+evaluatorId 精确定位', () => {
      expect(findDepartmentTarget(items, 11, 7)).toBe(items[0])
      expect(findDepartmentTarget(items, 11, 8)).toBeNull()
      expect(findDepartmentTarget(null, 11, 7)).toBeNull()
      expect(findDepartmentTarget(items, null, 7)).toBeNull()
    })
  })

  describe('预览视图投影（影响摘要与受影响部门）', () => {
    it('影响摘要只从预览事实推导', () => {
      const preview = parsePreviewEnvelope(EXECUTABLE_PREVIEW_ENVELOPE)
      expect(deriveEvaluatedDepartmentCount(preview)).toBe(2)
      expect(deriveScoringRelationCount(preview)).toBe(4)
      expect(formatDepartmentReplaceImpactSummary(preview)).toBe('将影响 2 个部门、4 条评分关系')
    })

    it('缺事实时摘要为 null 并走诚实兜底文案', () => {
      const preview = parsePreviewEnvelope({
        data: {
          executable: true,
          sourceVersions: { deptPeriodVersion: 1, assignmentVersion: 1 },
          previewAuthority: { ref: 'r' }
        }
      })
      expect(formatDepartmentReplaceImpactSummary(preview)).toBeNull()
      expect(missingDepartmentImpactSummary()).toContain('无法给出业务影响摘要')
    })

    it('主视图业务名缺失诚实为「未知」且标签逐行给出', () => {
      const preview = parsePreviewEnvelope(EXECUTABLE_PREVIEW_ENVELOPE)
      const view = buildDepartmentReplacePreviewView(preview, {
        sourceName: '工程管理部',
        fromName: '',
        toName: 123
      })
      expect(view.sourceName).toBe('工程管理部')
      expect(view.fromName).toBe('未知')
      expect(view.toName).toBe('未知')
      expect(view.impactSummary).toBe('将影响 2 个部门、4 条评分关系')
      expect(view.affectedLabels).toEqual(['综合管理部', '安全监察部'])
    })
  })
})
