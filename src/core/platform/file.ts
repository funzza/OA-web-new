/**
 * 平台文件适配器：异步另存为与受保护文件预览/下载统一收口（T-0082）
 * 依据：docs/checklists/phase0-platform-decoupling-spec.md §2.4.1 + 任务卡 §2 强制修订
 * 后端依据（SEC-006 凭据防泄露）：
 * - OnlinePreviewController.java:159-232 `/onlinePreview` 仅消费 fileId/c(=staffId)/b(=entId)/clientType，
 *   不读取任何 legacy query credential（旧前端 util.js:535 曾冗余拼接，本层禁止回归）
 * - ShiroConfig.java:68 `/onlinePreview = anon`、:86 `/dlfile/** = anon`、:92 `/authorizedFileDownload/** = anon`
 * - FileController.java:363-364 authorizedFileDownload(Long fileId, String filePath, Integer down, Long reqId, ...)
 * - FileServlet.java:23 `/dlfile/*` 免鉴权直链输出
 */

import { downloadBlob } from '@/core/http/transfer'
import { getPlatformAdapters } from './index'
import { resolveApiBaseUrl, resolveWebAppBaseUrl } from './runtime'
import { openExternalUrl } from './navigation'

export type ProtectedFileAccessMode = 'preview' | 'download' | 'authorized-download'

export interface ProtectedFilePreviewParams {
  fileId: number | string | null | undefined
  fileName?: string
  mode?: ProtectedFileAccessMode
  reqId?: number | string
  /** 旧版直链凭据占位入参：仅保留可选兼容供 T-0087 删参落锁，preview 分支完全忽略该值 */
  token?: string | null
  staffId?: number | string | null
  entId?: number | string | null
  /** 文件名元数据兜底查询失败时是否上抛（默认静默降级为空文件名） */
  failOnMetadataError?: boolean
}

export type FileMetadataResolver = (fileId: number | string) => Promise<string>

export interface FileTransferAdapter {
  saveBlob(blob: Blob, filename: string): Promise<void>
  openProtectedFilePreview(params: ProtectedFilePreviewParams): Promise<void>
}

let fileNameResolver: FileMetadataResolver | null = null

/** 宿主在 mount 前注册文件名元数据查询接口（src/main.ts 注入 getFileNameApi） */
export function registerFileNameResolver(resolver: FileMetadataResolver): void {
  fileNameResolver = resolver
}

/** staffId/entId 非空守卫：后端 Jackson2Object 将 null 序列化为空串，空串与 null 一律不参与拼接 */
function toQuerySegment(value: number | string | null | undefined): string {
  if (value === '' || value === null || value === undefined) return ''
  return encodeURIComponent(String(value))
}

export function createWebFileTransferAdapter(): FileTransferAdapter {
  return {
    /** Web 另存为：ObjectURL + <a download> + 微任务延迟释放（全仓 ObjectURL/anchor 逻辑唯一持有处之一） */
    async saveBlob(blob: Blob, filename: string): Promise<void> {
      if (typeof window === 'undefined' || typeof document === 'undefined') return
      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return
      const objectUrl = URL.createObjectURL(blob)
      try {
        const anchor = document.createElement('a')
        anchor.href = objectUrl
        anchor.download = filename || 'download'
        anchor.rel = 'noopener'
        anchor.style.display = 'none'
        document.body.appendChild(anchor)
        anchor.click()
        document.body.removeChild(anchor)
        // 微任务让一步，确保浏览器完成下载调度后再释放 ObjectURL
        await Promise.resolve()
      } finally {
        if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(objectUrl)
      }
    },

    async openProtectedFilePreview(params: ProtectedFilePreviewParams): Promise<void> {
      const rawId = params.fileId
      if (rawId === '' || rawId === null || rawId === undefined) return
      const mode = params.mode ?? 'download'
      const apiBase = resolveApiBaseUrl()

      // 已授权下载：走鉴权接口（Header token 由请求拦截器注入），Blob 交给另存为通道
      if (mode === 'authorized-download') {
        if (params.reqId === '' || params.reqId === null || params.reqId === undefined) return
        const res = await downloadBlob(
          '/authorizedFileDownload',
          { fileId: rawId, down: 1, reqId: params.reqId },
          params.fileName || 'download'
        )
        await saveBlob(res.blob, res.filename)
        return
      }

      if (mode === 'preview') {
        const fId = encodeURIComponent(String(rawId))
        const c = toQuerySegment(params.staffId)
        const b = toQuerySegment(params.entId)
        // 免鉴权预览端点仅消费 fileId/c/b/clientType（OnlinePreviewController.java:159-232），
        // 严禁携带 legacy query credential（SEC-006）
        await openExternalUrl(`${apiBase}/onlinePreview?fileId=${fId}&c=${c}&b=${b}&clientType=web`)
        return
      }

      // 免登下载：经 hash 预览页由 /dlfile 免鉴权直链取流
      let resolvedName = params.fileName ?? ''
      if (!resolvedName && fileNameResolver) {
        try {
          const fetched = await fileNameResolver(rawId)
          if (fetched) resolvedName = fetched
        } catch (err: unknown) {
          if (params.failOnMetadataError) throw err
          resolvedName = ''
        }
      }
      const hashUrl = `${resolveWebAppBaseUrl()}#/notLoginOnlineFilePreview/Index?fileId=${encodeURIComponent(
        String(rawId)
      )}&fileName=${encodeURIComponent(resolvedName)}`
      await openExternalUrl(hashUrl)
    }
  }
}

/** 异步另存为统一出口（dispatch 至当前适配器） */
export function saveBlob(blob: Blob, filename: string): Promise<void> {
  return getPlatformAdapters().file.saveBlob(blob, filename)
}

/** 受保护文件预览/下载统一出口（dispatch 至当前适配器） */
export function openProtectedFilePreview(params: ProtectedFilePreviewParams): Promise<void> {
  return getPlatformAdapters().file.openProtectedFilePreview(params)
}
