import { describe, expect, it, vi } from 'vitest'
import { BusinessError } from '@/core/http'
import { usePreviewExecuteCommand } from '@/modules/performance-shared'

interface DemoPreviewReq {
  targetId: number
  reason: string
}

interface DemoPreviewModel {
  executable: boolean
  ref: string
  version: number
}

interface DemoExecReq {
  targetId: number
  reason: string
  ref: string
  expectedVersion: number
}

interface DemoExecRes {
  committed: boolean
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function businessReasonError(
  reasonCode: string,
  code = -1,
  message = '业务校验失败'
): BusinessError {
  return new BusinessError(code, message, {
    code,
    message,
    data: { reasonCode, details: [] }
  })
}

function transportUnknownError(): BusinessError {
  return new BusinessError(-1, '网络连接超时', new Error('timeout'))
}

describe('performance-shared usePreviewExecuteCommand 双阶段命令状态机', () => {
  it('requestPreview 防并发竞态：旧请求晚归被丢弃，invalidatePreview 作废在途预览', async () => {
    const first = deferred<DemoPreviewModel>()
    const second = deferred<DemoPreviewModel>()
    const runPreview = vi
      .fn<(req: DemoPreviewReq) => Promise<DemoPreviewModel>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)

    const cmd = usePreviewExecuteCommand<
      DemoPreviewReq,
      DemoPreviewModel,
      DemoExecReq,
      DemoExecRes
    >({
      runPreview,
      runExecute: vi.fn(),
      isStaleError: (code) => code === 'PERF_STALE_VERSION'
    })

    const p1 = cmd.requestPreview({ targetId: 1, reason: 'r1' })
    const p2 = cmd.requestPreview({ targetId: 2, reason: 'r2' })
    expect(cmd.previewing.value).toBe(true)

    second.resolve({ executable: true, ref: 'ref-2', version: 2 })
    await expect(p2).resolves.toEqual({ executable: true, ref: 'ref-2', version: 2 })
    expect(cmd.previewing.value).toBe(false)
    expect(cmd.preview.value?.ref).toBe('ref-2')

    // 旧请求后到达：必须被丢弃且不得覆盖新预览
    first.resolve({ executable: true, ref: 'ref-1', version: 1 })
    await expect(p1).resolves.toBeNull()
    expect(cmd.preview.value?.ref).toBe('ref-2')
    expect(cmd.previewRequest.value?.targetId).toBe(2)

    // invalidatePreview 清空全部状态并作废后续在途预览
    const third = deferred<DemoPreviewModel>()
    runPreview.mockReturnValueOnce(third.promise)
    const p3 = cmd.requestPreview({ targetId: 3, reason: 'r3' })
    cmd.invalidatePreview()
    expect(cmd.preview.value).toBeNull()
    expect(cmd.previewRequest.value).toBeNull()
    expect(cmd.previewing.value).toBe(false)
    third.resolve({ executable: true, ref: 'ref-3', version: 3 })
    await expect(p3).resolves.toBeNull()
    expect(cmd.preview.value).toBeNull()
  })

  it('executeWithAuthority 无预览时返回 null；成功执行生成幂等键并清理预览与冻结态', async () => {
    const createKey = vi.fn(() => 'idem-key-1')
    const runExecute = vi.fn<(req: DemoExecReq, key: string) => Promise<DemoExecRes>>(async () => ({
      committed: true
    }))

    const cmd = usePreviewExecuteCommand<
      DemoPreviewReq,
      DemoPreviewModel,
      DemoExecReq,
      DemoExecRes
    >({
      runPreview: async () => ({ executable: true, ref: 'ref-ok', version: 7 }),
      runExecute,
      isStaleError: () => false,
      createKey
    })

    // 无预览直接返回 null
    const skipped = await cmd.executeWithAuthority(() => ({
      targetId: 1,
      reason: 'r',
      ref: 'none',
      expectedVersion: 1
    }))
    expect(skipped).toBeNull()
    expect(runExecute).not.toHaveBeenCalled()

    await cmd.requestPreview({ targetId: 10, reason: '调整' })
    const res = await cmd.executeWithAuthority((p) => ({
      targetId: 10,
      reason: '调整',
      ref: p.ref,
      expectedVersion: p.version
    }))

    expect(res).toEqual({ committed: true })
    expect(createKey).toHaveBeenCalledTimes(1)
    expect(runExecute).toHaveBeenCalledWith(
      { targetId: 10, reason: '调整', ref: 'ref-ok', expectedVersion: 7 },
      'idem-key-1'
    )
    expect(cmd.preview.value).toBeNull()
    expect(cmd.previewRequest.value).toBeNull()
    expect(cmd.unknownCommand.value).toBeNull()
    expect(cmd.reviewRequired.value).toBe(false)
    expect(cmd.executing.value).toBe(false)
  })

  it('传输未知错误冻结 unknownCommand，retryUnknown 严格复用原 idempotencyKey 与 request 重放', async () => {
    const createKey = vi.fn(() => 'frozen-key-001')
    const runExecute = vi
      .fn<(req: DemoExecReq, key: string) => Promise<DemoExecRes>>()
      .mockRejectedValueOnce(transportUnknownError())
      .mockRejectedValueOnce(new Error('second timeout'))
      .mockResolvedValueOnce({ committed: true })

    const cmd = usePreviewExecuteCommand<
      DemoPreviewReq,
      DemoPreviewModel,
      DemoExecReq,
      DemoExecRes
    >({
      runPreview: async () => ({ executable: true, ref: 'ref-u', version: 3 }),
      runExecute,
      isStaleError: () => false,
      createKey
    })

    await cmd.requestPreview({ targetId: 9, reason: '替换' })
    const execReq: DemoExecReq = {
      targetId: 9,
      reason: '替换',
      ref: 'ref-u',
      expectedVersion: 3
    }

    const firstAttempt = await cmd.executeWithAuthority(() => execReq)
    expect(firstAttempt).toBeNull()
    expect(cmd.reviewRequired.value).toBe(true)
    expect(cmd.unknownCommand.value).toEqual({
      idempotencyKey: 'frozen-key-001',
      request: execReq
    })

    // 第一次重放仍遇未知错误：保持同一 key
    await expect(cmd.retryUnknown()).resolves.toBeNull()
    expect(createKey).toHaveBeenCalledTimes(1)
    expect(cmd.unknownCommand.value?.idempotencyKey).toBe('frozen-key-001')

    // 第二次重放成功：同 key 同请求体，成功后全量清理
    await expect(cmd.retryUnknown()).resolves.toEqual({ committed: true })
    expect(createKey).toHaveBeenCalledTimes(1)
    expect(runExecute).toHaveBeenNthCalledWith(1, execReq, 'frozen-key-001')
    expect(runExecute).toHaveBeenNthCalledWith(2, execReq, 'frozen-key-001')
    expect(runExecute).toHaveBeenNthCalledWith(3, execReq, 'frozen-key-001')
    expect(cmd.unknownCommand.value).toBeNull()
    expect(cmd.reviewRequired.value).toBe(false)
    expect(cmd.preview.value).toBeNull()
  })

  it('统一经 preservedResultOf 解包 BusinessError：区分陈旧错误与 LI-155 顶层 code=500 已知业务失败', async () => {
    let executingInsideStaleCallback = true
    const onStaleError = vi.fn(() => {
      executingInsideStaleCallback = cmd.executing.value
    })
    const staleErr = businessReasonError('PERF_PREVIEW_EXPIRED', -1, '预览已过期')
    const biz500Err = businessReasonError('PERF_TARGET_CONFLICT', 500, '目标已冲突')

    const runExecute = vi
      .fn<(req: DemoExecReq, key: string) => Promise<DemoExecRes>>()
      .mockRejectedValueOnce(staleErr)
      .mockRejectedValueOnce(biz500Err)

    const isStaleError = vi.fn(
      (reasonCode: string | null) =>
        reasonCode === 'PERF_PREVIEW_EXPIRED' || reasonCode === 'PERF_STALE_VERSION'
    )

    const cmd = usePreviewExecuteCommand<
      DemoPreviewReq,
      DemoPreviewModel,
      DemoExecReq,
      DemoExecRes
    >({
      runPreview: async () => ({ executable: true, ref: 'ref-s', version: 4 }),
      runExecute,
      isStaleError,
      onStaleError,
      createKey: () => 'k-stale'
    })

    // 1) 陈旧错误：清空 preview/unknownCommand，置 reviewRequired，先归位 executing 再调 onStaleError
    await cmd.requestPreview({ targetId: 1, reason: 'r' })
    const staleRes = await cmd.executeWithAuthority((p) => ({
      targetId: 1,
      reason: 'r',
      ref: p.ref,
      expectedVersion: p.version
    }))
    expect(staleRes).toBeNull()
    expect(isStaleError).toHaveBeenCalledWith('PERF_PREVIEW_EXPIRED', staleErr)
    expect(onStaleError).toHaveBeenCalledWith(staleErr)
    expect(executingInsideStaleCallback).toBe(false)
    expect(cmd.preview.value).toBeNull()
    expect(cmd.unknownCommand.value).toBeNull()
    expect(cmd.reviewRequired.value).toBe(true)

    // acknowledgeReview 解除重核对态
    cmd.acknowledgeReview()
    expect(cmd.reviewRequired.value).toBe(false)

    // 2) HTTP 200 + code=500 携带 Result 本体：严禁误判为未知结果，清 unknownCommand 并重抛
    await cmd.requestPreview({ targetId: 2, reason: 'r2' })
    await expect(
      cmd.executeWithAuthority((p) => ({
        targetId: 2,
        reason: 'r2',
        ref: p.ref,
        expectedVersion: p.version
      }))
    ).rejects.toBe(biz500Err)
    expect(cmd.unknownCommand.value).toBeNull()
    expect(cmd.executing.value).toBe(false)
  })

  it('requestPreview 命中陈旧 BusinessError 触发 onStaleError；非陈旧错误清空预览并上抛', async () => {
    const staleErr = businessReasonError('PERF_STALE_VERSION', -1, '版本已变更')
    const otherErr = businessReasonError('PERF_FORBIDDEN', -1, '无权限')
    const onStaleError = vi.fn()

    const cmd = usePreviewExecuteCommand<
      DemoPreviewReq,
      DemoPreviewModel,
      DemoExecReq,
      DemoExecRes
    >({
      runPreview: vi
        .fn<(req: DemoPreviewReq) => Promise<DemoPreviewModel>>()
        .mockRejectedValueOnce(staleErr)
        .mockRejectedValueOnce(otherErr),
      runExecute: vi.fn(),
      isStaleError: (code) => code === 'PERF_STALE_VERSION',
      onStaleError
    })

    await expect(cmd.requestPreview({ targetId: 1, reason: 'a' })).resolves.toBeNull()
    expect(onStaleError).toHaveBeenCalledWith(staleErr)
    expect(cmd.preview.value).toBeNull()
    expect(cmd.reviewRequired.value).toBe(true)

    await expect(cmd.requestPreview({ targetId: 1, reason: 'b' })).rejects.toBe(otherErr)
    expect(cmd.preview.value).toBeNull()
    expect(cmd.previewing.value).toBe(false)
  })

  it('未知结果冻结与执行在途期间均拦截新预览与新执行，acknowledgeReview 同步作废残留预览凭证', async () => {
    const runPreview = vi
      .fn<(req: DemoPreviewReq) => Promise<DemoPreviewModel>>()
      .mockResolvedValue({ executable: true, ref: 'ref-guard', version: 11 })
    const inFlightExec = deferred<DemoExecRes>()
    const runExecute = vi
      .fn<(req: DemoExecReq, key: string) => Promise<DemoExecRes>>()
      .mockRejectedValueOnce(transportUnknownError())
      .mockReturnValueOnce(inFlightExec.promise)
    const createKey = vi.fn(() => 'idem-guard-key')

    const cmd = usePreviewExecuteCommand<
      DemoPreviewReq,
      DemoPreviewModel,
      DemoExecReq,
      DemoExecRes
    >({
      runPreview,
      runExecute,
      isStaleError: () => false,
      createKey
    })

    await cmd.requestPreview({ targetId: 7, reason: '校验拦截' })
    const buildExecReq = vi.fn((p: DemoPreviewModel): DemoExecReq => ({
      targetId: 7,
      reason: '校验拦截',
      ref: p.ref,
      expectedVersion: p.version
    }))

    // 首次执行遇未知错误：冻结 unknownCommand 且 preview 仍非空
    await expect(cmd.executeWithAuthority(buildExecReq)).resolves.toBeNull()
    expect(cmd.unknownCommand.value).not.toBeNull()
    expect(cmd.preview.value).not.toBeNull()
    expect(createKey).toHaveBeenCalledTimes(1)
    expect(runExecute).toHaveBeenCalledTimes(1)

    // 1) 未知结果冻结期间：executeWithAuthority 与 requestPreview 必须均返回 null 且不签新键/不发请求
    await expect(cmd.executeWithAuthority(buildExecReq)).resolves.toBeNull()
    await expect(cmd.requestPreview({ targetId: 8, reason: '新预览' })).resolves.toBeNull()
    expect(buildExecReq).toHaveBeenCalledTimes(1)
    expect(createKey).toHaveBeenCalledTimes(1)
    expect(runExecute).toHaveBeenCalledTimes(1)
    expect(runPreview).toHaveBeenCalledTimes(1)

    // 2) acknowledgeReview：同步清空 unknownCommand / reviewRequired / preview / previewRequest
    cmd.acknowledgeReview()
    expect(cmd.unknownCommand.value).toBeNull()
    expect(cmd.reviewRequired.value).toBe(false)
    expect(cmd.preview.value).toBeNull()
    expect(cmd.previewRequest.value).toBeNull()
    expect(cmd.previewing.value).toBe(false)

    // 解除核对后不得直接复用旧预览执行
    await expect(cmd.executeWithAuthority(buildExecReq)).resolves.toBeNull()
    expect(createKey).toHaveBeenCalledTimes(1)
    expect(runExecute).toHaveBeenCalledTimes(1)

    // 3) executing=true 在途期间：requestPreview 必须拦截返回 null 且不调用 runPreview
    await cmd.requestPreview({ targetId: 9, reason: '重预览' })
    expect(runPreview).toHaveBeenCalledTimes(2)
    const execPromise = cmd.executeWithAuthority(buildExecReq)
    expect(cmd.executing.value).toBe(true)
    await expect(cmd.requestPreview({ targetId: 10, reason: '在途拦截' })).resolves.toBeNull()
    expect(runPreview).toHaveBeenCalledTimes(2)

    inFlightExec.resolve({ committed: true })
    await expect(execPromise).resolves.toEqual({ committed: true })
    expect(cmd.executing.value).toBe(false)
  })
})
