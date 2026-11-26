/**
 * Phase 3（T-0088 返工）E2E 写库清理严格闭环共享助手
 * 约束：清理失败必抛错（不静默吞错）、主异常与清理失败聚合上报、零凭据/零宿主机绝对路径输出。
 * 另承载自主 spec 抽出的只读实网链路助手（绩效 V2 验真），以控制各 spec 单文件有效行 <= 400。
 */

import {
  expect,
  type APIRequestContext,
  type APIResponse,
  type Browser,
  type Page
} from '@playwright/test'
import { createIsolatedRoleContext, hasMultiRoleCredentials } from '../helpers/multiRoleAuth'
import { attachPageProbe } from '../helpers/pageProbe'
import {
  cleanOpts,
  openV2Page,
  see,
  seeListOrEmpty,
  v2Spec,
  V2_DATA_LIMITED_ENDPOINTS
} from '../helpers/perfV2'

/** API 清理结果：ok 仅在 HTTP 2xx 且业务 code === 0 时为 true */
export interface ApiCleanupResult {
  ok: boolean
  detail: string
}

/** 上传文件登记（POST /oa/upload 响应 data[0]，filePath 为后端相对存储路径） */
export interface UploadedFileRef {
  fileId: string
  filePath: string
}

export interface FlowInfoCleanupResult {
  cancelOk: boolean
  removeInfoOk: boolean
  infoId: string
  errors: string[]
}

interface CodeEnvelope {
  code?: unknown
  data?: unknown
}
interface UploadItemShape {
  fileId?: unknown
  filePath?: unknown
}
interface InfoDetailShape {
  info?: unknown
}
interface InfoIdShape {
  infoId?: unknown
}

const isObj = (v: unknown): v is object => typeof v === 'object' && v !== null && !Array.isArray(v)
const toStr = (v: unknown): string =>
  typeof v === 'number' && Number.isFinite(v) ? String(v) : typeof v === 'string' ? v.trim() : ''
const errMsg = (err: unknown): string => (err instanceof Error ? err.message : String(err))

/** 解析 HTTP 响应为清理结果（HTTP 状态 + 业务 code 明细） */
export async function toCleanupResult(res: APIResponse): Promise<ApiCleanupResult> {
  const body = (await res.json().catch(() => null)) as CodeEnvelope | null
  const code = body && body.code !== undefined ? String(body.code) : 'N/A'
  return { ok: res.ok() && body?.code === 0, detail: `HTTP ${res.status()} code=${code}` }
}

/** 带 token 的清理类请求（网络异常转为 ok=false 的明细，由调用方断言/聚合） */
export async function callCleanupApi(
  request: APIRequestContext,
  token: string,
  method: 'GET' | 'POST',
  url: string,
  data?: object
): Promise<ApiCleanupResult> {
  if (!token) return { ok: false, detail: '缺少 token，无法调用清理接口' }
  try {
    const headers = { token, 'Content-Type': 'application/json;charset=UTF-8' }
    const res =
      method === 'GET'
        ? await request.get(url, { headers: { token } })
        : await request.post(url, { headers, data })
    return await toCleanupResult(res)
  } catch (err: unknown) {
    return { ok: false, detail: `请求异常 ${errMsg(err)}` }
  }
}

/** 清理结果非 ok 时抛出显式错误 */
export function assertApiCleanupOk(label: string, res: ApiCleanupResult): void {
  if (!res.ok) throw new Error(`${label} 清理失败：${res.detail}`)
}

/** 兜底通过 API 撤销清理未完结流程（返回结构化明细，严禁静默 false） */
export async function cancelFlowViaApiFallback(
  request: APIRequestContext,
  token: string,
  wfInstId: string
): Promise<ApiCleanupResult> {
  if (!wfInstId) return { ok: false, detail: '缺少 wfInstId' }
  return callCleanupApi(request, token, 'POST', '/oa/process/inst/cancelProcess', {
    wfInstId,
    note: '[E2E-AUTO] 自动化测试收尾清理'
  })
}

/** 主异常追踪器：配合 try/catch/finally 使清理失败与主异常聚合上报 */
export class CleanupGuard {
  private hasPrimary = false
  private primary: unknown = undefined

  /** 是否已登记主异常（try 块已抛错） */
  get hasPrimaryError(): boolean {
    return this.hasPrimary
  }

  /** 在 catch 中登记主异常并原样返回，便于 `throw guard.mark(err)` */
  mark(err: unknown): unknown {
    this.hasPrimary = true
    this.primary = err
    return err
  }

  /** 在 finally 中执行清理；清理失败必抛错，若已有主异常则聚合两者明细 */
  async run(label: string, cleanup: () => Promise<void>): Promise<void> {
    try {
      await cleanup()
    } catch (err: unknown) {
      const detail = `[清理失败] ${label}：${errMsg(err)}`
      throw new Error(this.hasPrimary ? `${errMsg(this.primary)}\n${detail}` : detail)
    }
  }
  /** finally 严格兜底：撤销在途流程（失败必抛错/聚合） */
  async cancelFlow(
    label: string,
    request: APIRequestContext,
    token: string,
    wfInstId: string
  ): Promise<void> {
    await this.run(label, async () => {
      assertApiCleanupOk('cancelProcess', await cancelFlowViaApiFallback(request, token, wfInstId))
    })
  }

  /** finally 严格兜底：先撤流程再 removeInfo（任一失败必抛错/聚合） */
  async flowAndInfo(
    label: string,
    request: APIRequestContext,
    token: string,
    wfInstId: string,
    infoId: string
  ): Promise<void> {
    await this.run(label, async () => {
      const cl = await cleanupFlowAndInfo(request, token, wfInstId, infoId)
      if (cl.errors.length > 0) throw new Error(cl.errors.join('; '))
    })
  }
}

/** 从 POST /oa/upload 响应 data 读取 data[0] 的 fileId 与相对 filePath（绝对路径形态仅保留文件名） */
export function readUploadedFile(data: unknown): UploadedFileRef {
  const first: unknown = Array.isArray(data) ? data[0] : null
  const item = isObj(first) ? (first as UploadItemShape) : null
  return { fileId: toStr(item?.fileId), filePath: toRelaPath(toStr(item?.filePath)) }
}

/** 规整为相对存储路径（形似宿主机绝对路径时仅保留文件名，严禁输出绝对路径） */
export function toRelaPath(raw: string): string {
  const norm = raw.replace(/\\/g, '/')
  return /^([a-zA-Z]:|\/)/.test(norm) ? (norm.split('/').pop() ?? '') : norm
}

/** 输出结构化上传文件登记标记（交 T-0091 统一清理 sm_file 行与物理文件） */
export function logUploadedFile(spec: string, fileName: string, ref: UploadedFileRef): void {
  console.log(
    `[E2E-UPLOADED-FILE] spec=${spec} fileId=${ref.fileId} fileName=${fileName} relaPath=${ref.filePath}`
  )
}

/** 从 GET /busi/info/info 响应原文读取 data.info.infoId */
export function readInfoIdFromDetail(raw: string): string {
  try {
    const env = JSON.parse(raw) as CodeEnvelope | null
    const data = env && isObj(env.data) ? (env.data as InfoDetailShape) : null
    const info = data && isObj(data.info) ? (data.info as InfoIdShape) : null
    return toStr(info?.infoId)
  } catch {
    return ''
  }
}

/** 先撤销流程再 removeInfo 删除信息记录；全程不抛错，失败明细写入 errors 由调用方断言/聚合 */
export async function cleanupFlowAndInfo(
  request: APIRequestContext,
  token: string,
  wfInstId: string,
  knownInfoId: string
): Promise<FlowInfoCleanupResult> {
  const errors: string[] = []
  let infoId = knownInfoId
  if (!infoId && wfInstId && token) {
    try {
      const res = await request.get('/oa/busi/info/info', {
        headers: { token },
        params: { wfInstId }
      })
      infoId = readInfoIdFromDetail(await res.text())
    } catch (err: unknown) {
      errors.push(`定位 infoId 异常 ${errMsg(err)}`)
    }
  }
  const cancel = await cancelFlowViaApiFallback(request, token, wfInstId)
  if (!cancel.ok) errors.push(`cancelProcess ${cancel.detail}`)
  let removeInfoOk = false
  if (infoId) {
    const rm = await callCleanupApi(request, token, 'POST', '/oa/busi/info/removeInfo', [infoId])
    removeInfoOk = rm.ok
    if (!rm.ok) errors.push(`removeInfo ${rm.detail}`)
  } else {
    errors.push('无法定位 infoId，信息记录可能残留')
  }
  return { cancelOk: cancel.ok, removeInfoOk, infoId, errors }
}

export interface DlidFallbackResult {
  ok: boolean
  uploadedFileId: string
  uploadedFileName: string
  uploadedFilePath: string
}

/** B3 跨源 /dlid/ 探测：候选 fileId 全失败时回退上传 [E2E-AUTO] PNG 并结构化返回上传登记（后端无受控附件删除接口，交 T-0091 清场） */
export async function probeDlidWithFallbackUpload(
  appPage: Page,
  api: string,
  tokenKey: string,
  fileIds: string[],
  pngBase64: string
): Promise<DlidFallbackResult> {
  const fileName = '[E2E-AUTO]p3-app-compat.png'
  const raw = await appPage.evaluate(
    async ([base, key, ids, b64, name]) => {
      const token =
        (JSON.parse(localStorage.getItem(key) ?? '{}') as { value?: string }).value ?? ''
      const tryFid = async (fid: string) => {
        const m = await fetch(`${base}/dlid/${encodeURIComponent(fid)}/1`, { headers: { token } })
        const ct = m.headers.get('content-type') ?? ''
        const b = await m.blob()
        if (m.status !== 200 || ct.includes('json') || !b.size) return false
        const u = URL.createObjectURL(b)
        URL.revokeObjectURL(u)
        return u.startsWith('blob:')
      }
      for (const fid of ids) if (await tryFid(fid)) return { ok: true, id: '', path: '' }
      const fd = new FormData()
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      fd.append('file', new Blob([bytes], { type: 'image/png' }), name)
      const up = await fetch(`${base}/upload`, { method: 'POST', headers: { token }, body: fd })
      const res = (await up.json()) as {
        data?: Array<{ fileId?: number | string; filePath?: string }>
      }
      const id = String(res.data?.[0]?.fileId ?? '')
      const path = String(res.data?.[0]?.filePath ?? '')
      return { ok: Boolean(id) && (await tryFid(id)), id, path }
    },
    [api, tokenKey, fileIds, pngBase64, fileName] as const
  )
  return {
    ok: raw.ok,
    uploadedFileId: raw.id,
    uploadedFileName: raw.id ? fileName : '',
    uploadedFilePath: toRelaPath(raw.path)
  }
}

/** 绩效 V2 配置/考评/汇总核心链路实网验真（含审批辅号跨角色考评路由；纯只读，从主 spec 抽出控制单文件行数） */
export async function runPerfV2LiveChainClosure(
  page: Page,
  browser: Browser,
  request: APIRequestContext
): Promise<void> {
  const probe = attachPageProbe(page)
  const mainRoutes = [
    '/performance/settings/templates',
    '/performance/settings/preflight',
    '/performance/evaluator/score',
    '/performance/my/report',
    '/performance/summaries',
    '/performance/results'
  ]
  const toleratedAll = mainRoutes.flatMap((p) => V2_DATA_LIMITED_ENDPOINTS[p] ?? [])

  for (const path of mainRoutes) {
    const spec = v2Spec(path)
    const listPending = spec.listApi ? probe.waitForApi('GET', spec.listApi) : null
    const state = await openV2Page(page, probe, spec)
    if (!state.mounted) continue
    if (state.hasPeriod && listPending) {
      const listRes = await listPending
      expect(listRes.status(), `${path} 主列表 HTTP 状态`).toBe(200)
      const body = (await listRes.json()) as { code?: number }
      if (body.code === 0) {
        await seeListOrEmpty(page, spec.container, `${path} 列表或空态`)
      }
    }
    if (path === '/performance/settings/templates' && state.hasPeriod) {
      const presetPending = probe.waitForApi('GET', '/performance/appraisal/v2/template-presets')
      await page
        .locator('.page-mode-switch .el-radio-button')
        .filter({ hasText: '标准母版' })
        .click()
      await probe.expectApiOk(await presetPending, '切换标准母版只读加载')
      await see(page.locator('.templates-page'), '标准母版视图')
    }
  }
  await probe.expectClean(
    toleratedAll.length > 0
      ? { allowCodes: [0, 2], allowedNonZeroEndpoints: toleratedAll }
      : cleanOpts(false)
  )

  if (hasMultiRoleCredentials()) {
    const ctxB = await createIsolatedRoleContext(browser, request, 'approver')
    const probeB = attachPageProbe(ctxB.page)
    try {
      const evalRoutes = ['/performance/evaluator/score', '/performance/my/report']
      const toleratedB = evalRoutes.flatMap((p) => V2_DATA_LIMITED_ENDPOINTS[p] ?? [])
      for (const path of evalRoutes) {
        await openV2Page(ctxB.page, probeB, v2Spec(path))
      }
      await probeB.expectClean({ allowCodes: [0, 2], allowedNonZeroEndpoints: toleratedB })
    } finally {
      await ctxB.context.close()
    }
  }
}
