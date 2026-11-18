/**
 * T-0038 G6 配置完整性检查 composable 单测
 *
 * 对照旧文件（只读参照 76d3468 基准）：
 * - src/views/performance/v2/preflight/Preflight.vue（804 行，行号引用见各用例）
 * - 结果面板展示委托 models/completeness-groups（地基已另有模型级覆盖）
 *
 * 后端未启动（D19）：api/confirm/navigate/幂等键一律 vi.fn 注入，不依赖真实网络。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { configurePermissionAccessor } from '@/core/permission'
import {
  usePreflight,
  formatPeriodLabel
} from '@/modules/performance-v2-settings/composables/usePreflight'
import type {
  PreflightApi,
  PreflightConfirm,
  PreflightNavigate
} from '@/modules/performance-v2-settings/composables/usePreflight'
import type { CycleDetailData, PreflightResultData } from '@/api/performance-v2-settings'

/** 微任务冲刷（withBoundedTimeout 内部含 setTimeout，flush 一拍即可） */
function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

/** 手动控制 resolve/reject 的延迟 promise */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** 构造保留失败 Result（resultReasons 契约形状；code 为数值 → 已知业务错误） */
function failedResult(reasonCode: string, message = '后端错误说明'): unknown {
  return { code: -1, message, data: { reasonCode, details: [] } }
}

/** 注入权限集合（usePermission 的全局 accessor） */
function grantPermissions(codes: string[]): void {
  configurePermissionAccessor({ getPermissions: () => codes, getMenuList: () => [] })
}

/** 两个发现项：2026-08 不可写、2026-09 可写（CONFIG 初始周期取可写项） */
const DISCOVER_ITEMS = [
  { periodType: 'MONTHLY', periodKey: '2026-08', configWritable: false },
  { periodType: 'MONTHLY', periodKey: '2026-09', configWritable: true }
]

interface BuildOverrides {
  items?: Array<{ periodType: string; periodKey: string; configWritable?: boolean }>
  api?: PreflightApi
  confirm?: Mock<PreflightConfirm>
  navigate?: Mock<PreflightNavigate>
  keys?: string[]
}

/** 构建被测 composable：注入 discover/api/confirm/navigate/幂等键序列 */
async function build(overrides: BuildOverrides = {}) {
  // overrides.api 侧若为普通 PreflightApi 断言面（测试内用 vi.fn 传入），经
  // as 收敛到带 mock 元数据的联合类型，不改变任何运行时行为
  const api = (overrides.api ??
    ({
      getCycleDetail: vi.fn().mockResolvedValue({
        periodType: 'MONTHLY',
        periodKey: '2026-09',
        version: 7,
        status: 'READY'
      }),
      runPreflight: vi.fn()
    } as PreflightApi & { getCycleDetail: Mock; runPreflight: Mock })) as PreflightApi & {
    getCycleDetail: Mock
    runPreflight: Mock
  }
  const confirm = overrides.confirm ?? vi.fn<PreflightConfirm>().mockResolvedValue('confirm')
  const navigate = overrides.navigate ?? vi.fn<PreflightNavigate>()
  let keyIndex = 0
  const keys = overrides.keys ?? ['key-1', 'key-2', 'key-3', 'key-4']
  const pf = usePreflight({
    discovery: {
      discover: vi.fn().mockResolvedValue({
        data: { items: overrides.items ?? DISCOVER_ITEMS, serverDefault: null }
      }),
      // CONFIG 入口（periodDiscoveryEntryClass：settings/preflight）
      route: { path: '/performance/settings/preflight', query: {} }
    },
    api,
    confirm,
    navigate,
    generateIdempotencyKey: vi.fn(() => keys[Math.min(keyIndex++, keys.length - 1)])
  })
  await pf.loadDiscoveredPeriods().catch(function () {})
  await flush()
  return { pf, api, confirm, navigate }
}

beforeEach(function () {
  grantPermissions(['perf:progress:read', 'perf:preflight:run'])
})

describe('T-0038 G6 usePreflight（旧 Preflight.vue 对照）', function () {
  describe('权限（旧 :384-386）', function () {
    it('canRead/canRun 按旧页权限码 perf:progress:read / perf:preflight:run 判定', async function () {
      const { pf } = await build()
      expect(pf.canRead.value).toBe(true)
      expect(pf.canRun.value).toBe(true)
    })

    it('权限缺失时 fail closed（canRead=false、canRun=false）', async function () {
      grantPermissions(['sys:other:code'])
      const { pf } = await build()
      expect(pf.canRead.value).toBe(false)
      expect(pf.canRun.value).toBe(false)
    })
  })

  describe('周期发现与选择器（旧 :298-306、:394-399、:405-412）', function () {
    it('CONFIG 初始周期优先 configWritable 项（2026-09），选择器值拼接 type|key', async function () {
      const { pf } = await build()
      expect(pf.selectedPeriod.periodType).toBe('MONTHLY')
      expect(pf.selectedPeriod.periodKey).toBe('2026-09')
      expect(pf.selectedPeriodValue.value).toBe('MONTHLY|2026-09')
    })

    it('formatPeriodLabel：月度/季度/未知类型原样（旧 :394-399）', function () {
      expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(
        '月度 2026-08'
      )
      expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
        '季度 2026-Q3'
      )
      expect(formatPeriodLabel({ periodType: 'WEEKLY', periodKey: '2026-W3' })).toBe(
        'WEEKLY 2026-W3'
      )
      expect(formatPeriodLabel(null)).toBe('')
    })

    it('handlePeriodChange 切换周期并重读详情：getCycleDetail(periodKey,{periodType})（旧 :427-447）', async function () {
      const { pf, api } = await build()
      api.getCycleDetail.mockClear()
      pf.handlePeriodChange('MONTHLY|2026-08')
      await flush()
      expect(api.getCycleDetail).toHaveBeenCalledWith('2026-08', { periodType: 'MONTHLY' })
      expect(pf.selectedPeriod.periodKey).toBe('2026-08')
    })

    it('unknownResultPending 时拒绝切换周期（旧 :405-408；:419-422 守卫同源）', async function () {
      const { pf, api } = await build()
      api.runPreflight.mockRejectedValueOnce(new Error('Network Error'))
      pf.confirmAndRunPreflight()
      await flush()
      expect(pf.unknownResultPending.value).toBe(true)
      pf.handlePeriodChange('MONTHLY|2026-08')
      await flush()
      expect(pf.selectedPeriod.periodKey).toBe('2026-09')
    })
  })

  describe('周期详情（旧 :427-475）', function () {
    it('成功：cycleVersion=data.version 是唯一 expectedVersion 来源（旧 :453-454）', async function () {
      const { pf, api } = await build()
      api.getCycleDetail.mockResolvedValueOnce({
        periodType: 'MONTHLY',
        periodKey: '2026-09',
        version: 12,
        snapshotVersion: 99,
        status: 'READY'
      })
      pf.loadCycleDetail()
      await flush()
      expect(pf.cycleVersion.value).toBe(12)
      expect(pf.cycleLoaded.value).toBe(true)
      expect(pf.cycleDetail.value?.status).toBe('READY')
    })

    it('PERF_PREFLIGHT_GLOBAL_BLOCKED → 固定文案（旧 :465-467）', async function () {
      const { pf, api } = await build()
      api.getCycleDetail.mockRejectedValueOnce(
        failedResult('PERF_PREFLIGHT_GLOBAL_BLOCKED', 'raw backend message')
      )
      pf.loadCycleDetail()
      await flush()
      expect(pf.cycleError.value).toBe(
        '未保存总体配置前，配置完整性检查不可用。请先保存总体配置后重试'
      )
      expect(pf.cycleErrorCode.value).toBe('PERF_PREFLIGHT_GLOBAL_BLOCKED')
    })

    it('周期选择器族 → 冻结引导文案，不透传后端原文（旧 :468-470、:613-621）', async function () {
      const { pf, api } = await build()
      api.getCycleDetail.mockRejectedValueOnce(
        failedResult('PERF_PERIOD_NOT_FOUND', 'the requested cycle does not exist')
      )
      pf.loadCycleDetail()
      await flush()
      expect(pf.cycleError.value).toBe('该考核周期尚未建立或已不可用，请切换周期或联系管理员')
      expect(pf.cycleErrorType.value).toBe('error')
    })

    it('PERF_PERIOD_FROZEN → cycleErrorType warning（旧 :328-331）', async function () {
      const { pf, api } = await build()
      api.getCycleDetail.mockRejectedValueOnce(failedResult('PERF_PERIOD_FROZEN', '冻结'))
      pf.loadCycleDetail()
      await flush()
      expect(pf.cycleErrorType.value).toBe('warning')
    })

    it('其余错误 messageOf 兜底（旧 :471-473）', async function () {
      const { pf, api } = await build()
      api.getCycleDetail.mockRejectedValueOnce(failedResult('PERF_SOMETHING_ELSE', '原始后端说明'))
      pf.loadCycleDetail()
      await flush()
      expect(pf.cycleError.value).toBe('原始后端说明')
    })

    it('seq 守卫：过期响应被丢弃，不覆盖新周期详情（旧 :450/:458）', async function () {
      const slow = deferred<CycleDetailData>()
      const fast = deferred<CycleDetailData>()
      const { pf, api } = await build()
      api.getCycleDetail.mockImplementation(function (periodKey: string) {
        return periodKey === '2026-09' ? slow.promise : fast.promise
      })
      // 初始详情请求（2026-09，seq1）已在 build 内发出且由默认 mock 消费；
      // 重新以慢 promise 顶上：切到 2026-08（seq2），再让 2026-09 的响应后到。
      pf.loadCycleDetail() // 2026-09（seq+1 慢）
      pf.handlePeriodChange('MONTHLY|2026-08') // 2026-08（更快发出 → seq 更新）
      fast.resolve({ periodType: 'MONTHLY', periodKey: '2026-08', version: 3, status: 'READY' })
      await flush()
      slow.resolve({ periodType: 'MONTHLY', periodKey: '2026-09', version: 7, status: 'READY' })
      await flush()
      expect(pf.cycleDetail.value?.periodKey).toBe('2026-08')
      expect(pf.cycleVersion.value).toBe(3)
    })

    it('周期状态映射（旧 :307-327）', async function () {
      const { pf, api } = await build()
      api.getCycleDetail.mockResolvedValueOnce({ version: 1, status: 'INCOMPLETE' })
      pf.loadCycleDetail()
      await flush()
      expect(pf.cycleStatusTagType.value).toBe('warning')
      expect(pf.cycleStatusLabel.value).toBe('待完善配置')
      expect(pf.isCycleFrozen.value).toBe(false)

      api.getCycleDetail.mockResolvedValueOnce({ version: 2, status: 'FROZEN' })
      pf.loadCycleDetail()
      await flush()
      expect(pf.cycleStatusTagType.value).toBe('info')
      expect(pf.cycleStatusLabel.value).toBe('已冻结')
      expect(pf.isCycleFrozen.value).toBe(true)

      api.getCycleDetail.mockResolvedValueOnce({ version: 3, status: 'SOMETHING_NEW' })
      pf.loadCycleDetail()
      await flush()
      expect(pf.cycleStatusLabel.value).toBe('未知状态')
    })
  })

  describe('执行检查（旧 :482-551）', function () {
    it('确认后 runPreflight(periodKey, cycleVersion, key)：body 由 api 层仅含 expectedVersion', async function () {
      const { pf, api, confirm } = await build()
      api.runPreflight.mockResolvedValueOnce({ status: 'ELIGIBLE' })
      pf.confirmAndRunPreflight()
      await flush()
      expect(confirm).toHaveBeenCalledWith(
        '确认对该周期执行一次完整的配置完整性检查？系统将基于当前配置检查全部员工与部门。',
        '配置完整性检查',
        { confirmButtonText: '确认执行', cancelButtonText: '取消', type: 'info' }
      )
      expect(api.runPreflight).toHaveBeenCalledWith('2026-09', 7, 'key-1')
      expect(pf.preflightLoading.value).toBe(false)
    })

    it('用户取消不执行（旧 :492-494）', async function () {
      const cancelConfirm = vi.fn().mockRejectedValue(new Error('cancel'))
      const { pf, api } = await build({ confirm: cancelConfirm })
      pf.confirmAndRunPreflight()
      await flush()
      expect(api.runPreflight).not.toHaveBeenCalled()
    })

    it('成功：结果落位且命令清空（旧 :519-525）', async function () {
      const { pf, api } = await build()
      api.runPreflight.mockResolvedValueOnce({
        status: 'ELIGIBLE',
        checkedAt: '2026-09-01T10:30:00+08:00',
        issues: [],
        subjects: []
      })
      pf.confirmAndRunPreflight()
      await flush()
      expect(pf.hasCurrentResult.value).toBe(true)
      expect(pf.preflightResultPeriod.value).toEqual({
        periodType: 'MONTHLY',
        periodKey: '2026-09'
      })
      expect(pf.unknownResultPending.value).toBe(false)
    })

    it('响应守卫：切周期后旧响应被丢弃，绝不残留上一周期证据（旧 :543-551）', async function () {
      const runDeferred = deferred<PreflightResultData & { status?: string; issues?: unknown[] }>()
      const { pf, api } = await build()
      api.runPreflight.mockImplementationOnce(function () {
        return runDeferred.promise as Promise<never>
      })
      pf.confirmAndRunPreflight()
      await flush()
      pf.handlePeriodChange('MONTHLY|2026-08')
      runDeferred.resolve({ status: 'ELIGIBLE', issues: [] })
      await flush()
      expect(pf.hasCurrentResult.value).toBe(false)
      expect(pf.preflightResult.value).toBeNull()
    })

    it('resetPreflightState 作废在途请求（旧 :595-606）', async function () {
      const runDeferred = deferred<PreflightResultData & { status?: string; issues?: unknown[] }>()
      const { pf, api } = await build()
      api.runPreflight.mockImplementationOnce(function () {
        return runDeferred.promise as Promise<never>
      })
      pf.confirmAndRunPreflight()
      await flush()
      expect(pf.preflightLoading.value).toBe(true)
      pf.resetPreflightState()
      runDeferred.resolve({ status: 'ELIGIBLE', issues: [] })
      await flush()
      expect(pf.preflightLoading.value).toBe(false)
      expect(pf.hasCurrentResult.value).toBe(false)
    })
  })

  describe('未知结果与同键重放（旧 :553-589）', function () {
    it('传输失败（非 Result）→ unknownResultPending 且保留命令（旧 :529-533）', async function () {
      const { pf, api } = await build()
      api.runPreflight.mockRejectedValueOnce(new Error('Network Error'))
      pf.confirmAndRunPreflight()
      await flush()
      expect(pf.unknownResultPending.value).toBe(true)
      expect(pf.hasCurrentResult.value).toBe(false)
    })

    it('重放使用完全相同的 periodKey/expectedVersion/idempotencyKey（旧 :552-568）', async function () {
      const { pf, api } = await build()
      api.runPreflight
        .mockRejectedValueOnce(new Error('Network Error'))
        .mockResolvedValueOnce({ status: 'ELIGIBLE', issues: [] })
      pf.confirmAndRunPreflight()
      await flush()
      pf.replayUnknownResult()
      await flush()
      const first = api.runPreflight.mock.calls[0]
      const second = api.runPreflight.mock.calls[1]
      expect(second).toEqual(first)
      expect(first[2]).toBe('key-1')
      expect(pf.hasCurrentResult.value).toBe(true)
      expect(pf.unknownResultPending.value).toBe(false)
    })

    it('重放遇已知业务错误 → 命令清空、错误展示（旧 :575-588）', async function () {
      const { pf, api } = await build()
      api.runPreflight
        .mockRejectedValueOnce(new Error('Network Error'))
        .mockRejectedValueOnce(failedResult('PERF_SCHEME_REQUIRED', '未绑定可用的系数方案'))
      pf.confirmAndRunPreflight()
      await flush()
      pf.replayUnknownResult()
      await flush()
      expect(pf.unknownResultPending.value).toBe(false)
      expect(pf.preflightError.value).toBe('未绑定可用的系数方案')
      expect(pf.preflightErrorType.value).toBe('error')
    })

    it('重放再次未知 → 保持 unknownResultPending（旧 :578-580）', async function () {
      const { pf, api } = await build()
      api.runPreflight.mockRejectedValue(new Error('Network Error'))
      pf.confirmAndRunPreflight()
      await flush()
      pf.replayUnknownResult()
      await flush()
      expect(pf.unknownResultPending.value).toBe(true)
      expect(api.runPreflight).toHaveBeenCalledTimes(2)
    })

    it('新一轮检查生成新幂等键，不复用旧键（旧 idempotencyKey 契约）', async function () {
      const { pf, api } = await build()
      api.runPreflight
        .mockRejectedValueOnce(new Error('Network Error'))
        .mockResolvedValueOnce({ status: 'ELIGIBLE', issues: [] })
      pf.confirmAndRunPreflight()
      await flush()
      pf.replayUnknownResult()
      await flush()
      pf.resetPreflightState()
      api.runPreflight.mockResolvedValueOnce({ status: 'ELIGIBLE', issues: [] })
      pf.confirmAndRunPreflight()
      await flush()
      const keys = api.runPreflight.mock.calls.map(function (call) {
        return call[2]
      })
      expect(keys[0]).toBe(keys[1]) // 重放同键
      expect(keys[2]).toBe('key-2') // 新命令新键
    })
  })

  describe('已知错误分流与版本刷新（旧 :534-540、:591-594）', function () {
    it('周期选择器族 → 冻结引导文案；其余 reason → messageOf（旧 :537-540）', async function () {
      const { pf, api } = await build()
      api.runPreflight.mockRejectedValueOnce(
        failedResult('PERF_PERIOD_SELECTOR_INVALID', 'selector invalid')
      )
      pf.confirmAndRunPreflight()
      await flush()
      expect(pf.preflightError.value).toBe('该考核周期尚未建立或已不可用，请切换周期或联系管理员')
      expect(pf.preflightErrorCode.value).toBe('PERF_PERIOD_SELECTOR_INVALID')
    })

    it('PERF_STALE_VERSION → warning；handleStaleVersion 重置并重读周期（旧 :591-594）', async function () {
      const { pf, api } = await build()
      api.runPreflight.mockRejectedValueOnce(failedResult('PERF_STALE_VERSION', '版本已过期'))
      pf.confirmAndRunPreflight()
      await flush()
      expect(pf.preflightErrorType.value).toBe('warning')
      expect(pf.hasCurrentResult.value).toBe(false)
      api.getCycleDetail.mockClear()
      api.getCycleDetail.mockResolvedValue({ version: 8, status: 'READY' })
      pf.handleStaleVersion()
      await flush()
      expect(api.getCycleDetail).toHaveBeenCalledTimes(1)
      expect(pf.cycleVersion.value).toBe(8)
      expect(pf.preflightError.value).toBeNull()
      expect(pf.preflightLoading.value).toBe(false)
    })
  })

  describe('结果面板委托 models/completeness-groups（旧 :337-377）', function () {
    const FULL_RESULT = {
      status: 'ELIGIBLE_WITH_BLOCKED_SUBJECTS',
      checkedAt: '2026-09-01T10:30:00+08:00',
      summary: {
        eligibleEmployees: 10,
        blockedEmployees: 2,
        eligibleDepartments: 5,
        blockedDepartments: 1,
        globalErrors: 1
      },
      subjects: [
        { subjectType: 'EMPLOYEE', subjectId: 'e1', status: 'BLOCKED' },
        { subjectType: 'DEPARTMENT', subjectId: 'd1', status: 'BLOCKED' }
      ],
      issues: [
        { code: 'PERF_TEMPLATE_REQUIRED', fields: ['employee.templateId'] },
        { code: 'PERF_TEMPLATE_REQUIRED', fields: ['employee.templateId'] },
        { code: 'PERF_SCHEME_REQUIRED', fields: ['department.schemeId'] },
        { code: 'PERF_UNKNOWN_CODE_X', fields: ['dependencies.something'] }
      ]
    }

    it('状态/时间/汇总/分组全链路落位（models 单一事实）', async function () {
      const { pf, api } = await build()
      api.runPreflight.mockResolvedValueOnce(FULL_RESULT)
      pf.confirmAndRunPreflight()
      await flush()
      expect(pf.resultStatus.value).toEqual({
        label: '存在阻塞项，修复后需重新检查',
        tag: 'danger',
        alert: 'error'
      })
      // checkedAt 语义：截前 16 位 T→空格，绝不依赖浏览器时区（旧 :436-441）
      expect(pf.resultCheckedAt.value).toBe('2026-09-01 10:30')
      expect(pf.resultPeriodLabel.value).toBe('月度 2026-09')
      expect(pf.resultSummary.value?.employees).toEqual({ eligible: 10, blocked: 2 })
      expect(pf.resultSummary.value?.departments).toEqual({ eligible: 5, blocked: 1 })
      expect(pf.resultSummary.value?.globalErrors).toBe(1)
      expect(
        pf.resultGroups.value.map(function (group) {
          return group.key
        })
      ).toEqual(['employee', 'department', 'dependency'])
      expect(pf.resultIssueTotal.value).toBe(4)
      const employeeGroup = pf.resultGroups.value[0]
      expect(employeeGroup.issues[0].occurrences).toBe(2)
      expect(employeeGroup.issues[0].label).toBe('员工考核表')
      expect(employeeGroup.issues[0].explanation).toBe('未绑定可用的考核表模板')
      expect(pf.resultBlockedSubjects.value).toBe(3)
      expect(pf.resultBlockedObjects.value).toBe('员工 1 个、部门 1 个')
      expect(pf.resultIdentityNote.value).toBe(
        '这里没有对象名称，不会用对象编号代替；请进入对应配置页查找待修复对象。'
      )
    })

    it('无结果时各面板计算属性空置（旧 :350-377 的 null 分支）', async function () {
      const { pf } = await build()
      expect(pf.hasCurrentResult.value).toBe(false)
      expect(pf.resultGroups.value).toEqual([])
      expect(pf.resultIssueTotal.value).toBe(0)
      expect(pf.resultBlockedSubjects.value).toBe(0)
      expect(pf.resultBlockedObjects.value).toBe('')
      expect(pf.resultSummary.value).toBeNull()
      expect(pf.resultCheckedAt.value).toBe('')
    })

    it('navigateToRepair：repairRoute 原样 push + query{periodType,periodKey}（旧 :623-633）', async function () {
      const { pf, api, navigate } = await build()
      api.runPreflight.mockResolvedValueOnce(FULL_RESULT)
      pf.confirmAndRunPreflight()
      await flush()
      const employeeGroup = pf.resultGroups.value[0]
      pf.navigateToRepair(employeeGroup.issues[0])
      expect(navigate).toHaveBeenCalledWith({
        path: '/performance/settings/templates',
        query: { periodType: 'MONTHLY', periodKey: '2026-09' }
      })
      // dependency 组无修复路由：不跳转
      const dependencyGroup = pf.resultGroups.value[2]
      expect(dependencyGroup.repairRoute).toBeNull()
      pf.navigateToRepair(dependencyGroup)
      pf.navigateToRepair(null)
      expect(navigate).toHaveBeenCalledTimes(1)
    })
  })
})
