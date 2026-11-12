/**
 * T-0038 G5 员工考核配置编辑器 composable 单测（detail + save 域）
 *
 * 对照旧文件（只读参照 76d3468 基准）：
 * - src/views/performance/v2/employees/EmployeeConfigEditor.vue :934-1026（loadDetail）
 *   / :1028-1034（reloadDetail）/ :1045-1076（verifyPeriodWritable）/ :659-688（只读
 *   闸门）/ :774-794（boundTemplateEntry）/ :1402-1456（doSave 幂等键语义）
 * 后端未启动（D19）：api 一律 vi.fn 注入，不依赖真实网络。
 */
import { describe, expect, it, vi } from 'vitest'

vi.mock('element-plus', () => ({
  ElMessage: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
  ElMessageBox: { confirm: vi.fn() }
}))

import { ElMessage } from 'element-plus'
import { useEmployeeConfigDetail } from '@/modules/performance-v2-settings/composables/useEmployeeConfigDetail'
import { useEmployeeConfigSave } from '@/modules/performance-v2-settings/composables/useEmployeeConfigSave'
import { EMPLOYEE_CONFIG_STAFF_UNUSABLE_MESSAGE } from '@/modules/performance-v2-settings/models/employee-config-display'
import type { EvaluatorRow } from '@/modules/performance-v2-settings/composables/useEmployeeConfigDetail'
import type { EmployeeConfigAggregate } from '@/api/performance-v2-settings'

const MONTHLY_PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }

/** 构造一条 v2 保留失败 Result（旧通用出口形状） */
function failedResult(reasonCode: string, message: string) {
  return { code: -1, message, data: { reasonCode, details: [] } }
}

function makeDetail(overrides: {
  fetchDetail?: ReturnType<typeof vi.fn>
  discover?: ReturnType<typeof vi.fn>
  canWrite?: () => boolean
  period?: { periodType: string | null; periodKey: string | null }
  beforeLoad?: () => void
  beforeReload?: () => void
  onEvaluatorsLoaded?: (rows: EvaluatorRow[]) => void
}) {
  // 默认 discover 返回可解析的 CONFIG 信封（当前周期 DRAFT 可写）
  const defaultDiscover = vi.fn().mockResolvedValue({
    code: 0,
    message: 'success',
    data: { items: [{ ...MONTHLY_PERIOD, periodStatus: 'DRAFT' }] }
  })
  return useEmployeeConfigDetail({
    fetchDetail: (overrides.fetchDetail ||
      vi.fn().mockResolvedValue({ enabled: true, cycleType: 'MONTHLY' })) as unknown as (
      staffId: string,
      params: { periodType: string; periodKey: string }
    ) => Promise<EmployeeConfigAggregate>,
    discover: (overrides.discover || defaultDiscover) as unknown as (
      params?: Record<string, unknown>
    ) => Promise<unknown>,
    staffId: () => 'staff-1',
    period: () => overrides.period || MONTHLY_PERIOD,
    canWrite: overrides.canWrite || (() => true),
    canManageTemplates: () => true,
    beforeLoad: overrides.beforeLoad,
    beforeReload: overrides.beforeReload,
    onEvaluatorsLoaded: overrides.onEvaluatorsLoaded
  })
}

describe('T-0038 G5 useEmployeeConfigDetail（旧 EmployeeConfigEditor.vue loadDetail/verifyPeriodWritable/只读闸门）', () => {
  it('loadDetail 成功：按权威聚合回填表单（enabled!==false 即 true、nameSnapshot 姓名、mode 缺省 REGULAR）', async () => {
    const fetchDetail = vi.fn().mockResolvedValue({
      enabled: true,
      cycleType: 'MONTHLY',
      templateId: 11,
      personalSchemeId: 22,
      publisherGroupId: 33,
      evaluators: [{ staffId: 'e1', nameSnapshot: ' 张考核 ', weight: 100 }],
      departmentImpact: { enabled: true, orgId: 'org-9' },
      staffName: '张三',
      version: 7,
      readiness: 'READY',
      orgId: 'org-root',
      orgName: '总经办'
    })
    const loaded: unknown[] = []
    const detail = makeDetail({ fetchDetail, onEvaluatorsLoaded: (rows) => loaded.push(rows) })

    await detail.loadDetail()

    expect(fetchDetail).toHaveBeenCalledWith('staff-1', {
      periodType: 'MONTHLY',
      periodKey: '2026-08'
    })
    expect(detail.staffName.value).toBe('张三')
    expect(detail.form.value).toMatchObject({
      enabled: true,
      cycleType: 'MONTHLY',
      templateId: 11,
      personalSchemeId: 22,
      publisherGroupId: 33,
      departmentImpact: { enabled: true, orgId: 'org-9', mode: 'REGULAR' }
    })
    expect(detail.form.value.evaluators).toEqual([
      { staffId: 'e1', staffName: '张考核', weight: 100 }
    ])
    expect(loaded).toHaveLength(1)
    expect(detail.loading.value).toBe(false)
    // employeeOrg 严格读取（仅 T-0041 模板编辑上下文消费的投影字段）
    expect(detail.employeeOrg.value).toEqual({ orgId: 'org-root', orgName: '总经办' })
    expect(detail.employeeOrgLoaded.value).toBe(true)
  })

  it('loadDetail 跨类型不预填：仅对齐 cycleType，其余表单输入原样保留（旧 :972-979）', async () => {
    const fetchDetail = vi.fn().mockResolvedValue({
      enabled: true,
      cycleType: 'QUARTERLY',
      templateId: 99,
      evaluators: [{ staffId: 'e2', nameSnapshot: '季度员', weight: 100 }],
      version: 3
    })
    const onLoaded = vi.fn()
    const detail = makeDetail({ fetchDetail, onEvaluatorsLoaded: onLoaded })

    // 预置一个目标期表单输入（模拟编辑中途重读）
    detail.form.value.templateId = 77
    await detail.loadDetail()

    expect(detail.periodTypeMismatch.value).toBe(true)
    expect(detail.form.value.cycleType).toBe('MONTHLY')
    // 他型内容绝不预填：模板保持用户输入、考核人不回灌
    expect(detail.form.value.templateId).toBe(77)
    expect(detail.form.value.evaluators).toEqual([])
    expect(onLoaded).not.toHaveBeenCalled()
    expect(detail.isReadOnly.value).toBe(true)
  })

  it('loadDetail 失败分流：PERF_STAFF_NOT_FOUND 替换引导文案；权限错误置 permissionDenied', async () => {
    const staffUnusable = makeDetail({
      fetchDetail: vi.fn().mockRejectedValue(failedResult('PERF_STAFF_NOT_FOUND', '后端消息'))
    })
    await staffUnusable.loadDetail()
    expect(staffUnusable.loadError.value).toBe(EMPLOYEE_CONFIG_STAFF_UNUSABLE_MESSAGE)

    const denied = makeDetail({
      fetchDetail: vi.fn().mockRejectedValue(failedResult('PERF_FORBIDDEN', '无权限'))
    })
    await denied.loadDetail()
    expect(denied.permissionDenied.value).toBe(true)
    expect(denied.loadError.value).toBeNull()
  })

  it('只读闸门：无写权限/未核验即只读，readOnlyReason 文案链（旧 :659-688）', async () => {
    const noWrite = makeDetail({ canWrite: () => false })
    expect(noWrite.isReadOnly.value).toBe(true)
    expect(noWrite.readOnlyReason.value).toBe('当前为只读模式，您没有员工配置写入权限')

    const checking = makeDetail({})
    checking.periodState.value = { checking: true, verified: false, writable: false, reason: null }
    expect(checking.readOnlyReason.value).toBe('正在校验周期状态…')
    checking.periodState.value = { checking: false, verified: false, writable: false, reason: null }
    expect(checking.readOnlyReason.value).toBe('周期状态校验失败，请稍后重试')
    checking.periodState.value = {
      checking: false,
      verified: true,
      writable: false,
      reason: '周期状态校验失败，请稍后重试'
    }
    expect(checking.readOnlyReason.value).toBe('周期状态校验失败，请稍后重试')
  })

  it('verifyPeriodWritable：命中可写项放行；未命中 fail-closed（旧 :1045-1076）', async () => {
    const discover = vi.fn().mockResolvedValue({
      code: 0,
      message: 'success',
      data: { items: [{ ...MONTHLY_PERIOD, periodStatus: 'PREFLIGHTED' }] }
    })
    const detail = makeDetail({ discover })
    const state = await detail.verifyPeriodWritable()
    // CONFIG 入口显式声明（旧 :1052）
    expect(discover).toHaveBeenCalledWith({ entryClass: 'CONFIG' })
    expect(state.verified).toBe(true)
    expect(state.writable).toBe(true)
    expect(detail.periodWritable.value).toBe(true)
    expect(detail.isReadOnly.value).toBe(false)

    const notListed = makeDetail({
      discover: vi.fn().mockResolvedValue({
        code: 0,
        message: 'success',
        data: { items: [{ periodType: 'MONTHLY', periodKey: '2026-09', periodStatus: 'DRAFT' }] }
      })
    })
    const state2 = await notListed.verifyPeriodWritable()
    expect(state2.writable).toBe(false)
    expect(state2.reason).toBe('当前周期不在可读取的考核周期中，配置为只读')
    expect(notListed.isReadOnly.value).toBe(true)
  })

  it('verifyPeriodWritable：发现失败时 reason 取自保留 Result 的 message（旧 :1067-1075）', async () => {
    const detail = makeDetail({
      discover: vi.fn().mockRejectedValue(failedResult('PERF_FORBIDDEN', '周期发现被拒绝'))
    })
    const state = await detail.verifyPeriodWritable()
    expect(state.verified).toBe(true)
    expect(state.writable).toBe(false)
    expect(state.reason).toBe('周期发现被拒绝')
    expect(detail.readOnlyReason.value).toBe('周期发现被拒绝')
  })

  it('FROZEN 就绪态只读；reloadDetail 走 beforeLoad 与 beforeReload 两个复位钩子', async () => {
    const detail = makeDetail({
      fetchDetail: vi
        .fn()
        .mockResolvedValue({ enabled: true, cycleType: 'MONTHLY', readiness: 'FROZEN', version: 1 })
    })
    await detail.loadDetail()
    await detail.verifyPeriodWritable()
    expect(detail.isReadOnly.value).toBe(true)
    // 周期核验通过后（默认发现项 DRAFT 可写），只读原因才落到 FROZEN 分支
    expect(detail.readOnlyReason.value).toBe('该周期已冻结，只能查看，不能修改')

    const beforeLoad = vi.fn()
    const beforeReload = vi.fn()
    const detail2 = makeDetail({
      fetchDetail: vi.fn().mockResolvedValue({ enabled: true, cycleType: 'MONTHLY', version: 2 }),
      beforeLoad,
      beforeReload
    })
    await detail2.reloadDetail()
    expect(beforeReload).toHaveBeenCalledTimes(1)
    expect(beforeLoad).toHaveBeenCalledTimes(1)
  })

  it('reset：整体复位并以路由周期重新播种 form.cycleType（旧 :873-875）', async () => {
    const detail = makeDetail({
      fetchDetail: vi.fn().mockResolvedValue({ enabled: true, cycleType: 'MONTHLY', version: 1 })
    })
    await detail.loadDetail()
    detail.reset()
    expect(detail.config.value).toBeNull()
    expect(detail.staffName.value).toBe('')
    expect(detail.periodState.value.verified).toBe(false)
    expect(detail.form.value.cycleType).toBe('MONTHLY')
    expect(detail.form.value.evaluators).toEqual([])
  })

  it('boundTemplateEntry：跨类型拦截；正常路径按模型三闸门解析（旧 :774-794）', async () => {
    const mismatched = makeDetail({
      fetchDetail: vi.fn().mockResolvedValue({
        enabled: true,
        cycleType: 'QUARTERLY',
        templateId: 5,
        templateRootId: 6,
        templateName: '季度模板',
        version: 1
      })
    })
    await mismatched.loadDetail()
    const entry = mismatched.boundTemplateEntry.value
    expect(entry.canNavigate).toBe(false)
    expect(entry.message).toBe('检测到跨周期类型配置（季度），已阻止作为当前月度配置绑定')

    const normal = makeDetail({
      fetchDetail: vi.fn().mockResolvedValue({
        enabled: true,
        cycleType: 'MONTHLY',
        templateId: 5,
        templateRootId: 6,
        templateName: '月度模板',
        version: 1
      })
    })
    await normal.loadDetail()
    // 首次核验前 periodWritable=false → 周期门槛不放行（模型 PERIOD_NOT_WRITABLE 态）
    expect(normal.boundTemplateEntry.value.state).toBe('PERIOD_NOT_WRITABLE')
    await normal.verifyPeriodWritable()
    expect(normal.boundTemplateEntry.value.canNavigate).toBe(true)
    expect(normal.boundTemplateEntry.value.templateRootId).toBe(6)
  })
})

describe('T-0038 G5 useEmployeeConfigSave（旧 EmployeeConfigEditor.vue doSave :1402-1456 幂等键语义）', () => {
  function makeSave(saveApi: ReturnType<typeof vi.fn>, staffId = 'staff-1') {
    return useEmployeeConfigSave({
      saveApi: saveApi as unknown as (
        staffId: string,
        body: unknown,
        idempotencyKey: string
      ) => Promise<EmployeeConfigAggregate>,
      staffId: () => staffId,
      onSuccess: vi.fn()
    })
  }

  it('成功：一命令一钥、成功清键、以权威返回回调 + 成功提示（旧 :1426-1435）', async () => {
    const saveApi = vi.fn().mockResolvedValue({ version: 8 })
    const save = makeSave(saveApi)
    expect(ElMessage.success).not.toHaveBeenCalled()

    await save.doSave({ period: MONTHLY_PERIOD })
    expect(saveApi).toHaveBeenCalledTimes(1)
    expect(save.saving.value).toBe(false)
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功')

    // 成功后键已清空：下一条命令取新键
    const firstKey = saveApi.mock.calls[0][2] as string
    await save.doSave({ period: MONTHLY_PERIOD })
    expect(saveApi.mock.calls[1][2] as string).not.toBe(firstKey)
    expect(save.unknownResult.value).toBe(false)
  })

  it('版本过期：置 staleVersion、键保留（同命令重试复用同键，旧 :1439-1442）', async () => {
    const saveApi = vi
      .fn()
      .mockRejectedValueOnce(failedResult('PERF_STALE_VERSION', '数据已被他人更新'))
      .mockResolvedValue({ version: 9 })
    const save = makeSave(saveApi)

    await save.doSave({ period: MONTHLY_PERIOD })
    expect(save.staleVersion.value).toBe(true)
    expect(save.saveError.value).toBeNull()
    const keyAfterStale = saveApi.mock.calls[0][2] as string

    await save.doSave({ period: MONTHLY_PERIOD })
    expect(saveApi).toHaveBeenCalledTimes(2)
    // 键未清空：同逻辑命令重试复用同键
    expect(saveApi.mock.calls[1][2] as string).toBe(keyAfterStale)
    // 成功路径不清 recovery 标志（旧实现同：仅 reloadDetail/loadDetail 起始复位）
    expect(save.staleVersion.value).toBe(true)
    save.clearRecoveryFlags()
    expect(save.staleVersion.value).toBe(false)
  })

  it('结果未知：置 unknownResult、键保留（传输失败非 Result 对象，旧 :1443-1446）', async () => {
    const saveApi = vi.fn().mockRejectedValueOnce('network error')
    const save = makeSave(saveApi)

    await save.doSave({ period: MONTHLY_PERIOD })
    expect(save.unknownResult.value).toBe(true)
    expect(save.saveError.value).toBeNull()
  })

  it('冻结与其他失败：文案经 employeeConfigFailureText、键清空允许新键重试（旧 :1447-1454）', async () => {
    const frozen = vi.fn().mockRejectedValue(failedResult('PERF_PERIOD_FROZEN', '周期已冻结'))
    const save1 = makeSave(frozen)
    await save1.doSave({ period: MONTHLY_PERIOD })
    expect(save1.saveError.value).toBe('周期已冻结')
    expect(save1.unknownResult.value).toBe(false)

    const invalid = vi.fn().mockRejectedValue(failedResult('PERF_CONTENT_INVALID', '内容校验失败'))
    const save2 = makeSave(invalid)
    await save2.doSave({ period: MONTHLY_PERIOD })
    expect(save2.saveError.value).toBe('内容校验失败')
    const firstKey = invalid.mock.calls[0][2] as string
    await save2.doSave({ period: MONTHLY_PERIOD })
    // 失败路径键已清空：重试取新键
    expect(invalid.mock.calls[1][2] as string).not.toBe(firstKey)
  })

  it('resetTransient/clearRecoveryFlags/reset 分别对应 reloadDetail、loadDetail 起始与重初始化语义', async () => {
    const saveApi = vi.fn().mockRejectedValue('network error')
    const save = makeSave(saveApi)
    await save.doSave({ period: MONTHLY_PERIOD })
    expect(save.unknownResult.value).toBe(true)

    save.clearRecoveryFlags()
    expect(save.unknownResult.value).toBe(false)

    save.saving.value = true
    save.reset()
    expect(save.saving.value).toBe(false)
    expect(save.saveError.value).toBeNull()
  })
})
