/**
 * 文件上传与 Blob 下载导出封装
 * 依据：docs/decisions.md (D6.6, D17) 及 docs/legacy-issues.md (LI-004)
 * 特性：FormData 字段名固定为 file；识别 JSON 错误 Blob；解析 RFC 5987 与 POI GBK 文件名
 */

import type { ApiResult, OaFormExtraData } from '@/types/api'
import { httpClient } from './instance'
import { BusinessError } from './types'
// T-0082：另存为实现整体收口至 platform/file（与 platform/file 存在双向函数级互导，
// 双侧均为函数声明提升形式，严禁改为 const 箭头导出，否则 ESM 环求值期 TDZ）
import { saveBlob } from '@/core/platform/file'

/**
 * 解析 Content-Disposition 响应头中的文件名（纯函数）
 * 完整兼容 RFC 5987 / 6266 (filename*=UTF-8'') 与 老 POI (ISO-8859-1 -> GBK) 编码
 */
export function parseContentDispositionFilename(
  disposition: string | null | undefined,
  fallback: string = 'download'
): string {
  if (!disposition) return fallback

  // 1. 优先解析 RFC 5987 / RFC 6266 标准语法 filename*=UTF-8''encoded_name
  const utf8Match = disposition.match(/filename\*=(?:UTF-8|utf-8)''([^;]+)/i)
  if (utf8Match && utf8Match[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim())
    } catch {
      // 容错回退
    }
  }

  // 2. 解析 filename="..." 或 filename=...
  const plainMatch = disposition.match(/filename=(?:"([^"]+)"|([^;\s]+))/i)
  const rawFilename = plainMatch ? (plainMatch[1] || plainMatch[2] || '').trim() : ''
  if (!rawFilename) return fallback

  // 若字符串已显式包含 URI 编码字符
  if (rawFilename.includes('%')) {
    try {
      return decodeURIComponent(rawFilename)
    } catch {
      // 容错回退
    }
  }

  // 3. 兼容后端老 POI 经 iso8859-1 传输的 gb2312/gbk 字节（LI-004）
  try {
    const bytes = new Uint8Array(rawFilename.split('').map((c) => c.charCodeAt(0) & 0xff))
    // 若原始字节为有效 UTF-8 则优先解码
    const utf8Decoder = new TextDecoder('utf-8', { fatal: true })
    return utf8Decoder.decode(bytes)
  } catch {
    // UTF-8 校验失败时，使用 GBK 解码
    try {
      const gbkDecoder = new TextDecoder('gbk')
      return gbkDecoder.decode(
        new Uint8Array(rawFilename.split('').map((c) => c.charCodeAt(0) & 0xff))
      )
    } catch {
      return rawFilename
    }
  }
}

/**
 * 触发浏览器本地文件另存为（T-0082 升级）
 * 历史同步签名升级为 Promise<void>：ObjectURL/anchor 逻辑已迁移至 platform/file.saveBlob
 * （仅 platform/file.ts 与本文件保留 check-hardening 白名单资格），本函数仅保留函数名与调用兼容。
 * 兼容说明：历史调用方未 await 不受影响（fire-and-forget），downloadAndSaveBlob 内部已改为 await。
 */
export async function saveBlobAsFile(blob: Blob, filename: string): Promise<void> {
  await saveBlob(blob, filename)
}

/**
 * 文件上传（multipart/form-data，字段名固定为 file）
 * 对应后端 FileController.handleFileUpload 的 MultipartHttpServletRequest.getFiles("file")
 */
export async function uploadFiles<T = unknown>(
  url: string,
  files: File | File[],
  extraData?: OaFormExtraData,
  onProgress?: (percent: number) => void
): Promise<T> {
  const formData = new FormData()
  const fileArray = Array.isArray(files) ? files : [files]
  fileArray.forEach((file) => {
    formData.append('file', file)
  })

  if (extraData) {
    Object.entries(extraData).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value))
      }
    })
  }

  const response = await httpClient.request({
    method: 'POST',
    url,
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total)
        onProgress(percent)
      }
    }
  })

  const apiResult = response.data as ApiResult<T>
  if (apiResult && typeof apiResult === 'object' && 'code' in apiResult) {
    return apiResult.data as T
  }
  return response.data as T
}

async function readBlobAsText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text()
  }
  return new Promise<string>((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      resolve('')
      return
    }
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

/**
 * Blob 下载配置项
 */
export interface DownloadBlobOptions {
  method?: 'GET' | 'POST'
  data?: unknown
}

/**
 * Blob 下载与 Excel 导出
 * 自动识别 application/json 错误响应并转换为 BusinessError 抛出
 * 支持 GET 与 POST JSON 请求体导出（兼容旧 util.js:488 postDownload）
 */
export async function downloadBlob(
  url: string,
  params?: unknown,
  fallbackFilename?: string,
  options?: DownloadBlobOptions
): Promise<{ blob: Blob; filename: string }> {
  const method = options?.method ?? 'GET'
  const response = await httpClient.request({
    method,
    url,
    params,
    data: options?.data,
    responseType: 'blob',
    showLoading: false,
    skipInterceptor: true
  })

  const blob = response.data as Blob

  // 识别 application/json 错误响应
  const contentType = (response.headers['content-type'] as string) || ''
  if (contentType.includes('application/json')) {
    const text = await readBlobAsText(blob)
    try {
      const errorJson = JSON.parse(text)
      const code = errorJson.code ?? -1
      const msg = errorJson.message || errorJson.msg || '下载文件失败'
      throw new BusinessError(code, msg, errorJson)
    } catch (e) {
      if (e instanceof BusinessError) throw e
      throw new BusinessError(-1, text || '下载文件失败', text)
    }
  }

  const disposition = (response.headers['content-disposition'] as string) || ''
  const filename = parseContentDispositionFilename(disposition, fallbackFilename)

  return { blob, filename }
}

/**
 * 下载 Blob 文件并自动触发浏览器另存为
 */
export async function downloadAndSaveBlob(
  url: string,
  params?: unknown,
  fallbackFilename?: string,
  options?: DownloadBlobOptions
): Promise<{ blob: Blob; filename: string }> {
  const result = await downloadBlob(url, params, fallbackFilename, options)
  // T-0082：另存为升级为异步，await 打通全仓 55 处导出函数的完成时序
  await saveBlobAsFile(result.blob, result.filename)
  return result
}
