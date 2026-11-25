import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, Teleport } from 'vue'
import { mount } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import { useDepartmentReplace } from '@/modules/performance-v2-hr/composables/useDepartmentReplace'
import type { DeptStaffSuggestItem } from '@/modules/performance-v2-hr/composables/useDepartmentReplace'
import { parsePreviewEnvelope } from '@/modules/performance-v2-hr/composables/departmentReplaceModel'
import type { DepartmentReplaceTarget } from '@/modules/performance-v2-hr/composables/departmentReplaceModel'
import DepartmentReplaceDrawer from '@/modules/performance-v2-hr/components/DepartmentReplaceDrawer.vue'
import {
  buildDepartmentReplacePreviewView,
  missingDepartmentImpactSummary
} from '@/modules/performance-v2-hr/composables/departmentReplacePreview'
import {
  executeDepartmentReplace,
  generateDepartmentReplaceIdempotencyKey,
  getAllDepartmentAssignmentTargets
} from '@/api/performance-v2-hr/department-replace'
import { listStaffCandidates } from '@/api/performance-v2-hr/directory'

type TargetsEnvelope = Awaited<ReturnType<typeof getAllDepartmentAssignmentTargets>>

vi.mock('element-plus', async () => {
  const actual = await vi.importActual<typeof import('element-plus')>('element-plus')
  return {
    ...actual,
    ElMessage: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }
  }
})

vi.mock('@/api/performance-v2-hr/department-replace', () => ({
  discoverDepartmentReplacePeriods: vi.fn(),
  getAllDepartmentAssignmentTargets: vi.fn(),
  previewDepartmentReplace: vi.fn(),
  executeDepartmentReplace: vi.fn(),
  generateDepartmentReplaceIdempotencyKey: vi.fn()
}))

vi.mock('@/api/performance-v2-hr/directory', () => ({
  listStaffCandidates: vi.fn()
}))

const getAllMock = vi.mocked(getAllDepartmentAssignmentTargets)
const executeMock = vi.mocked(executeDepartmentReplace)
const keyMock = vi.mocked(generateDepartmentReplaceIdempotencyKey)
const staffMock = vi.mocked(listStaffCandidates)
const messageMock = vi.mocked(ElMessage)

const ROW: DepartmentReplaceTarget = {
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
}

/** 可执行预览（deptPeriodVersion/assignmentVersion/batchVersion=6/3/2 互不相同锁映射） */
const EXECUTABLE_PREVIEW = parsePreviewEnvelope({
  data: {
    executable: true,
    sourceVersions: { deptPeriodVersion: 6, assignmentVersion: 3, batchVersion: 2 },
    previewAuthority: { ref: 'auth-ref-1' },
    affectedCount: 2,
    affectedOpenItems: [{ evaluatedOrgId: 21, evaluatedOrgName: '综合管理部' }]
  }
})

function envelopeOf(items: DepartmentReplaceTarget[]) {
  return {
    code: 0,
    message: 'success',
    data: { items, total: items.length, page: 1, pageSize: items.length, hasNext: false }
  }
}

function errorOfReason(reasonCode: string): unknown {
  return { code: -1, message: '业务失败：' + reasonCode, data: { reasonCode, details: [] } }
}

function createContext() {
  return useDepartmentReplace({
    canReplace: true,
    hasValidPeriod: () => true,
    selectedPeriod: () => ({ periodType: 'MONTHLY', periodKey: '2026-10' })
  })
}

/** 走到"可执行预览就绪"状态：候选已载、抽屉已开、新考评人已选、原因已填 */
async function arrangeExecutablePreview(ctx: ReturnType<typeof createContext>) {
  await ctx.loadCandidates()
  ctx.openCandidate(ROW)
  ctx.handleToSelect({ staffId: 9, staffName: '李四' } as DeptStaffSuggestItem)
  await nextTick()
  ctx.formReason.value = '岗位调动'
  ctx.preview.value = EXECUTABLE_PREVIEW
  expect(ctx.canExecuteButton.value).toBe(true)
  ctx.openExecuteModalAction()
  ctx.executeModal.confirmed = true
}

beforeEach(() => {
  vi.clearAllMocks()
  getAllMock.mockResolvedValue(envelopeOf([]))
  keyMock.mockReturnValue('idem-key-1')
})

afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

describe('部门考评人替换页面编排 (department-replace-page.spec.ts)', () => {
  describe('幂等键保留重试（unknownCommand 冻结）', () => {
    it('传输失败冻结 body+key，重试原样复用同一命令与键', async () => {
      const ctx = createContext()
      getAllMock.mockResolvedValue(envelopeOf([ROW]))
      await arrangeExecutablePreview(ctx)

      executeMock.mockRejectedValueOnce(new Error('Network Error'))
      await ctx.confirmExecuteAction()

      expect(executeMock).toHaveBeenCalledTimes(1)
      const frozen = ctx.unknownCommand.value
      expect(frozen).not.toBeNull()
      expect(frozen!.action).toBe('execute')
      expect(frozen!.method).toBe('POST')
      expect(frozen!.path).toBe('/departments/11/evaluators/replace')
      expect(frozen!.orgId).toBe(11)
      expect(frozen!.fromEvaluatorId).toBe(7)
      expect(frozen!.toEvaluatorId).toBe(9)
      expect(frozen!.key).toBe('idem-key-1')
      // 乐观锁映射：expectedVersion=6(deptPeriodVersion)、expectedAssignmentVersion=3
      expect(frozen!.body.expectedVersion).toBe(6)
      expect(frozen!.body.expectedAssignmentVersion).toBe(3)
      expect(frozen!.body.previewAuthority).toEqual({ ref: 'auth-ref-1' })

      // 冻结期拒绝切换周期
      expect(ctx.beforePeriodChange()).toBe(false)

      // 重试：原样 body+key 再次提交并成功解冻
      executeMock.mockResolvedValueOnce({
        code: 0,
        message: 'success',
        data: { committed: true, affectedCount: 1 }
      })
      await ctx.retryUnknownCommand()
      expect(executeMock).toHaveBeenCalledTimes(2)
      expect(executeMock.mock.calls[1][0]).toBe(11)
      expect(executeMock.mock.calls[1][1]).toEqual(frozen!.body)
      expect(executeMock.mock.calls[1][2]).toBe('idem-key-1')
      expect(ctx.unknownCommand.value).toBeNull()
      expect(messageMock.success).toHaveBeenCalledWith('部门考评人已替换，新待办已生成')
    })

    it('冻结期切换周期被否决，解冻后放行并重置上下文', async () => {
      const ctx = createContext()
      ctx.unknownCommand.value = {
        action: 'execute',
        method: 'POST',
        path: '/departments/11/evaluators/replace',
        orgId: 11,
        fromEvaluatorId: 7,
        toEvaluatorId: 9,
        body: {
          period: { periodType: 'MONTHLY', periodKey: '2026-10' },
          fromEvaluatorId: 7,
          toEvaluatorId: 9,
          reason: '岗位调动',
          expectedVersion: 6,
          expectedAssignmentVersion: 3,
          previewAuthority: { ref: 'auth-ref-1' }
        },
        key: 'k'
      }
      expect(ctx.beforePeriodChange()).toBe(false)
      ctx.unknownCommand.value = null
      ctx.drawerVisible.value = true
      expect(ctx.beforePeriodChange()).toBe(true)
      expect(ctx.drawerVisible.value).toBe(false)
    })
  })

  describe('stale 冻结（含 PERF_FINAL_STAGE_REQUIRED）', () => {
    it('执行遇 PERF_FINAL_STAGE_REQUIRED：不冻结未知命令，转 reviewRequired 并刷新候选', async () => {
      const ctx = createContext()
      getAllMock.mockResolvedValue(envelopeOf([ROW]))
      await arrangeExecutablePreview(ctx)

      executeMock.mockRejectedValueOnce(errorOfReason('PERF_FINAL_STAGE_REQUIRED'))
      await ctx.confirmExecuteAction()

      expect(ctx.unknownCommand.value).toBeNull()
      expect(ctx.reviewRequired.value).toBe(true)
      expect(ctx.executeModal.visible).toBe(false)
      // 刷新候选（stale 后 loadCandidates 复跑）
      expect(getAllMock).toHaveBeenCalledTimes(2)
      expect(messageMock.warning).toHaveBeenCalled()
      // 冻结期输入禁用
      expect(ctx.inputFrozen.value).toBe(true)
      ctx.acknowledgeReview()
      expect(ctx.reviewRequired.value).toBe(false)
      expect(messageMock.info).toHaveBeenCalledWith('核对完成，请重新预览后再执行替换')
    })

    it('stale 冲突后候选重拉失败：仅弹一次 warning 与冻结错误态，绝不重复误弹 ElMessage.error', async () => {
      const ctx = createContext()
      getAllMock.mockResolvedValueOnce(envelopeOf([ROW]))
      await arrangeExecutablePreview(ctx)

      executeMock.mockRejectedValueOnce(errorOfReason('PERF_STALE_VERSION'))
      getAllMock.mockRejectedValueOnce(new Error('刷新候选网络超时'))
      await ctx.confirmExecuteAction()

      expect(ctx.unknownCommand.value).toBeNull()
      expect(ctx.reviewRequired.value).toBe(true)
      expect(ctx.reviewRefreshFailed.value).toBe(true)
      expect(ctx.candidatesError.value).toContain('刷新候选网络超时')
      expect(messageMock.warning).toHaveBeenCalledTimes(1)
      expect(messageMock.error).not.toHaveBeenCalled()
    })
  })

  describe('候选列表加载竞态与错误文案', () => {
    it('过期响应（seq 已推进）不回写候选，最新响应生效', async () => {
      const ctx = createContext()
      const deferred: Array<(value: TargetsEnvelope) => void> = []
      getAllMock.mockImplementation(
        () => new Promise<TargetsEnvelope>((resolve) => deferred.push(resolve))
      )
      const first = ctx.loadCandidates()
      const second = ctx.loadCandidates()
      deferred[0](envelopeOf([ROW]))
      await first
      expect(ctx.candidates.value).toEqual([])
      deferred[1](envelopeOf([ROW, { ...ROW, evaluatingOrgId: 12, evaluatorId: 8 }]))
      await second
      expect(ctx.candidates.value).toHaveLength(2)
    })

    it('权限拒绝映射固定文案并记录 reasonCode', async () => {
      const ctx = createContext()
      getAllMock.mockRejectedValueOnce(errorOfReason('PERF_FORBIDDEN'))
      await ctx.loadCandidates().catch(() => null)
      expect(ctx.candidatesError.value).toBe('无权限访问当前周期部门替换候选')
      expect(ctx.candidatesErrorCode.value).toBe('PERF_FORBIDDEN')
    })

    it('普通失败保留后端 message', async () => {
      const ctx = createContext()
      getAllMock.mockRejectedValueOnce(errorOfReason('PERF_INTERNAL_ERROR'))
      await ctx.loadCandidates().catch(() => null)
      expect(ctx.candidatesError.value).toContain('PERF_INTERNAL_ERROR')
    })
  })

  describe('新考评人联想（目录检索）', () => {
    it('空关键字不发请求，命中映射字段并过滤无效行，失败静默空列表', async () => {
      const ctx = createContext()
      const empty = vi.fn()
      ctx.fetchToSuggestions('', empty)
      expect(empty).toHaveBeenCalledWith([])
      expect(staffMock).not.toHaveBeenCalled()

      staffMock.mockResolvedValueOnce({
        list: [
          { staffId: 9, staffName: '李四' },
          { id: 10, name: '王五' },
          { staffId: 0, staffName: '无效' }
        ],
        total: 3,
        pageSize: 20,
        pages: 1
      })
      const cb = vi.fn()
      ctx.fetchToSuggestions('四', cb)
      await Promise.resolve()
      await Promise.resolve()
      expect(staffMock).toHaveBeenCalledWith({ staffName: '四', pageSize: 20 })
      expect(cb).toHaveBeenCalledWith([
        { staffId: 9, staffName: '李四' },
        { staffId: 10, staffName: '王五' }
      ])

      staffMock.mockRejectedValueOnce(new Error('boom'))
      const failCb = vi.fn()
      ctx.fetchToSuggestions('四', failCb)
      await Promise.resolve()
      await Promise.resolve()
      expect(failCb).toHaveBeenCalledWith([])
    })
  })

  describe('预览执行前置与弹窗守卫', () => {
    it('未选新考评人不可预览；选人后改原因弃预览授权', async () => {
      const ctx = createContext()
      getAllMock.mockResolvedValue(envelopeOf([ROW]))
      await ctx.loadCandidates()
      ctx.openCandidate(ROW)
      expect(ctx.canPreviewButton.value).toBe(false)
      ctx.handleToSelect({ staffId: 9, staffName: '李四' } as DeptStaffSuggestItem)
      await nextTick()
      ctx.formReason.value = '岗位调动'
      expect(ctx.canPreviewButton.value).toBe(true)
      ctx.preview.value = EXECUTABLE_PREVIEW
      expect(ctx.canExecuteButton.value).toBe(true)
      ctx.onReasonInputChanged()
      expect(ctx.preview.value).toBeNull()
      expect(ctx.canExecuteButton.value).toBe(false)
    })

    it('openExecuteModalAction 未达可执行态不开弹窗', () => {
      const ctx = createContext()
      ctx.openExecuteModalAction()
      expect(ctx.executeModal.visible).toBe(false)
    })

    it('DepartmentReplaceDrawer 开启 append-to-body 挂载到 document.body', async () => {
      const ElDrawerTeleportStub = defineComponent({
        name: 'ElDrawer',
        props: {
          modelValue: { type: Boolean, default: false },
          title: { type: String, default: '' },
          appendToBody: { type: Boolean, default: false }
        },
        setup(props, { slots }) {
          return () =>
            props.modelValue
              ? h(Teleport, { to: 'body', disabled: !props.appendToBody }, [
                  h(
                    'div',
                    {
                      class: 'el-overlay',
                      'data-append-to-body': String(props.appendToBody)
                    },
                    [
                      h('div', { class: 'drawer-title' }, props.title),
                      slots.default ? slots.default() : null
                    ]
                  )
                ])
              : null
        }
      })
      const wrapper = mount(DepartmentReplaceDrawer, {
        props: {
          visible: true,
          title: '部门替换详情',
          candidate: ROW,
          preview: null,
          previewView: buildDepartmentReplacePreviewView(null, {}),
          toQuery: '',
          toEvaluatorId: null,
          toEvaluatorName: '',
          formReason: '',
          inputFrozen: false,
          frozen: false,
          previewing: false,
          executing: false,
          canPreview: false,
          canExecute: false,
          missingImpactSummary: missingDepartmentImpactSummary(),
          fetchSuggestions: () => undefined
        },
        global: {
          plugins: [ElementPlus],
          stubs: { ElDrawer: ElDrawerTeleportStub }
        }
      })
      await nextTick()
      const overlay = document.body.querySelector('.el-overlay')
      expect(overlay?.getAttribute('data-append-to-body')).toBe('true')
      expect(document.body.textContent || '').toContain('工程管理部')
      wrapper.unmount()
    })
  })
})
