/**
 * 绩效 V2 预览授权令牌 `previewAuthority.ref` 统一提取守卫
 *
 * 后端对照：`PerformanceV2PreviewAuthorityRef.java:9-45`（不透明 128-bit Base64URL 令牌，
 * 前端按非空非空白不透明字符串透传，绝不做客户端格式伪造或日志明文输出）。
 * 前端收敛来源（6 处同构）：
 * - `mutualWithdrawModel.ts:225`、`officialResultModel.ts:293`
 * - `departmentReplaceEnvelope.ts:243`、`employeeReplacePreviewView.ts:46`
 * - `publicationReceipts.ts:138`、`scoreWithdrawModel.ts:240`
 */
import { isNonblankString } from '@/core/utils/valueGuards'
import { codedError } from './protocolHelpers'

const DEFAULT_INVALID_CODE = 'PERF_PREVIEW_STALE'
const DEFAULT_INVALID_MESSAGE = '缺少可用的预览授权'

/** 强制提取模式的可选错误定制项 */
export interface ExtractPreviewAuthorityRefOptions {
  /** 无效时自定义抛出的错误工厂 */
  onInvalid?: () => Error
  /** 默认 `codedError` 错误提示（默认 `'缺少可用的预览授权'`） */
  message?: string
  /** 默认 `codedError` 稳定原因码（默认 `'PERF_PREVIEW_STALE'`） */
  code?: string
}

/** 内部无抛错提取：兼容 `string`、`{ ref }`、`{ previewAuthority: string | { ref } }` */
function readAuthorityRef(authority: unknown): string | null {
  if (isNonblankString(authority)) {
    return authority.trim()
  }
  if (authority === null || typeof authority !== 'object' || Array.isArray(authority)) {
    return null
  }
  const refValue: unknown = Reflect.get(authority, 'ref')
  return isNonblankString(refValue) ? refValue.trim() : null
}

function readPreviewAuthorityRef(source: unknown): string | null {
  if (isNonblankString(source)) {
    return source.trim()
  }
  if (source === null || typeof source !== 'object' || Array.isArray(source)) {
    return null
  }
  if ('previewAuthority' in source) {
    return readAuthorityRef(Reflect.get(source, 'previewAuthority'))
  }
  return readAuthorityRef(source)
}

/**
 * 提取预览授权 `ref`（去除首尾空白，拦截 `null`/`undefined`/Jackson `""`/纯空白串）：
 * - 接受完整预览对象 `{ previewAuthority }`，也直接接受 `previewAuthority` 对象 `{ ref }` 或裸字符串；
 * - 未传 `options` 时返回 `string | null`（不抛错，适配 6 处既有 `canExecuteNow` 判定与调用方自判）；
 * - 传入 `options` 时在无效分支调用 `options.onInvalid()` 或抛出默认 `codedError` 并收窄返回 `string`。
 */
export function extractPreviewAuthorityRef(previewAuthority: unknown): string | null
export function extractPreviewAuthorityRef(
  previewAuthority: unknown,
  options: ExtractPreviewAuthorityRefOptions
): string
export function extractPreviewAuthorityRef(
  previewAuthority: unknown,
  options?: ExtractPreviewAuthorityRefOptions
): string | null {
  const ref = readPreviewAuthorityRef(previewAuthority)
  if (ref !== null) {
    return ref
  }
  if (options !== undefined) {
    if (typeof options.onInvalid === 'function') {
      throw options.onInvalid()
    }
    throw codedError(
      options.code ?? DEFAULT_INVALID_CODE,
      options.message ?? DEFAULT_INVALID_MESSAGE
    )
  }
  return null
}

/**
 * 强校验提取预览授权 `ref`：无效时必抛 `onInvalid()` 或默认 `PERF_PREVIEW_STALE` 错误。
 */
export function requirePreviewAuthorityRef(
  previewAuthority: unknown,
  options?: ExtractPreviewAuthorityRefOptions
): string {
  return extractPreviewAuthorityRef(previewAuthority, options ?? {})
}
