/**
 * VForm 文档适配层错误码与错误类型（T-0035）
 *
 * 忠实移植旧 `vformDocumentAdapter.js:21-23,207-223`：独立成文件供
 * documentSchemas.ts 与 documentAdapter.ts 共用，避免循环依赖。
 * 语义零改动：错误 name 固定为 'VFormDocumentError'，判定按 name
 * （与旧实现一致，兼容跨 realm 的 instanceof 失效场景）。
 */

/** 文档顶层结构不是可渲染表单（旧 :21） */
export const VFORM_DOCUMENT_INVALID = 'VFORM_DOCUMENT_INVALID'
/** widget/rows/cols/options 结构无效（旧 :22） */
export const VFORM_WIDGET_MALFORMED = 'VFORM_WIDGET_MALFORMED'
/** 字段类型不在 schema 集合（旧 :23） */
export const VFORM_WIDGET_TYPE_UNSUPPORTED = 'VFORM_WIDGET_TYPE_UNSUPPORTED'

/** 适配层校验错误（旧 :207-218） */
export class VFormDocumentError extends Error {
  readonly code: string
  readonly userMessage: string

  constructor(code: string, userMessage: string) {
    super(userMessage)
    this.name = 'VFormDocumentError'
    this.code = code
    this.userMessage = userMessage
  }
}

/** 创建适配层校验错误（旧 :212-218，name 固定 'VFormDocumentError'） */
export function createVFormDocumentError(code: string, userMessage: string): VFormDocumentError {
  return new VFormDocumentError(code, userMessage)
}

/** True 当该错误是适配层校验错误（旧 :220-223，按 name 判断） */
export function isVFormDocumentError(error: unknown): error is VFormDocumentError {
  return Boolean(
    error && typeof error === 'object' && (error as Error).name === 'VFormDocumentError'
  )
}
