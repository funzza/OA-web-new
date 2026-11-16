/**
 * T-0043 useSchemeLifecycle 直接消费路径单测（横切修复锁定）。
 *
 * 场景：`DepartmentSchemesView.vue:320-324` 把 api 函数**直注**
 * useSchemeLifecycle（不经任何模块内适配器），失败时 catch 到的是新 http 层
 * 的 `BusinessError`（原始 Result 挂 `.raw`，src/core/http/types.ts:35-45）。
 * T-0043 前共享谓词读 `.data` → 各 reason 分支恒不命中、全部退化为末尾通用
 * error（弹窗不关、不刷新）；修复后经共享层双形态谓词逐分支正确触发。
 *
 * 本 spec 以真实 BusinessError 形态驱动，锁定 stale / frozen / inUse /
 * 幂等不符 / missingResource / 未知传输 / 其余已知失败七类分流与
 * onRefreshNeeded 联动（旧 handleLifecycleError :515-538 分支顺序）。
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { BusinessError } from '@/core/http'
import { useSchemeLifecycle } from '@/modules/performance-v2-settings/composables/useSchemeLifecycle'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }

/** 后端保留失败 Result（顶层数值 code + data.reasonCode） */
function failedResult(reasonCode: string, code = -1): Record<string, unknown> {
  return { code, message: '后端说不行', data: { reasonCode, details: [] } }
}

/** 新 http 通道对 HTTP 200 业务失败的 rejection：BusinessError 挂原始 Result */
function businessRejection(reasonCode: string, code = -1): BusinessError {
  return new BusinessError(code, '后端说不行', failedResult(reasonCode, code))
}

/** 新 http 通道对传输失败的 rejection：.raw 不是 Result 形状 */
function transportRejection(): BusinessError {
  return new BusinessError(-1, '网络请求异常！', new Error('Network Error'))
}

/** 组装被测 composable：api 写命令以入参 rejection 失败（直注路径，无适配器） */
function harness(failWrite: unknown) {
  const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
  const writes: string[] = []
  const onActionSuccess = vi.fn()
  const onRefreshNeeded = vi.fn()
  const api = {
    enable: vi.fn(async () => {
      writes.push('enable')
      throw failWrite
    }),
    disable: vi.fn(async () => {
      writes.push('disable')
      throw failWrite
    }),
    delete: vi.fn(async () => {
      writes.push('delete')
      throw failWrite
    })
  }
  const lifecycle = useSchemeLifecycle({
    api,
    getPeriodParams: () => PERIOD,
    message,
    generateIdempotencyKey: () => 'idem-fixed',
    onActionSuccess,
    onRefreshNeeded
  })
  return { lifecycle, message, writes, onActionSuccess, onRefreshNeeded }
}

/** 打开发起并确认一次启用命令，返回分流后的状态面 */
async function runEnable(failWrite: unknown) {
  const h = harness(failWrite)
  await h.lifecycle.open('enable', { schemeId: 7, name: '方案A', rootVersion: 5 })
  await flushPromises()
  await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
  await flushPromises()
  return h
}

describe('T-0043 useSchemeLifecycle：BusinessError 直喂下的 reason 分流（修复前全退化）', () => {
  it('stale → warning + 关弹窗 + onRefreshNeeded 联动', async () => {
    const h = await runEnable(businessRejection('PERF_STALE_VERSION'))
    expect(h.writes).toHaveLength(1)
    expect(h.message.warning).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).toHaveBeenCalledTimes(1)
  })

  it('frozen → error + 关弹窗，不触发刷新', async () => {
    const h = await runEnable(businessRejection('PERF_PERIOD_FROZEN'))
    expect(h.message.error).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).not.toHaveBeenCalled()
  })

  it('inUse → error + 关弹窗 + onRefreshNeeded 联动', async () => {
    const h = await runEnable(businessRejection('PERF_SCHEME_IN_USE'))
    expect(h.message.error).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).toHaveBeenCalledTimes(1)
  })

  it('PERF_IDEMPOTENCY_PAYLOAD_MISMATCH → warning + 关弹窗 + onRefreshNeeded 联动', async () => {
    const h = await runEnable(businessRejection('PERF_IDEMPOTENCY_PAYLOAD_MISMATCH'))
    expect(h.message.warning).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).toHaveBeenCalledTimes(1)
  })

  it('missingResource → error + 关弹窗 + onRefreshNeeded 联动', async () => {
    const h = await runEnable(businessRejection('PERF_SCHEME_NOT_FOUND'))
    expect(h.message.error).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).toHaveBeenCalledTimes(1)
  })

  it('HTTP 200 + 顶层 code 500 的业务失败 → 按业务失败分流（LI-155 #19 同口径）', async () => {
    const h = await runEnable(businessRejection('PERF_STALE_VERSION', 500))
    expect(h.message.warning).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).toHaveBeenCalledTimes(1)
  })

  it('传输失败（.raw 非 Result 本体）→ 通用 error，弹窗保持打开以便同键重试', async () => {
    const h = await runEnable(transportRejection())
    expect(h.message.error).toHaveBeenCalledWith('网络请求异常！')
    expect(h.lifecycle.visible.value).toBe(true)
    expect(h.onRefreshNeeded).not.toHaveBeenCalled()
  })

  it('其余已知业务失败 → 通用 error，弹窗保持打开', async () => {
    const h = await runEnable(businessRejection('PERF_SOMETHING_ELSE'))
    expect(h.message.error).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(true)
    expect(h.onRefreshNeeded).not.toHaveBeenCalled()
  })
})
