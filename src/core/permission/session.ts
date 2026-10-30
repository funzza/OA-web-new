/**
 * 会话失效判定
 * 仅当后端明确返回未登录（业务码 CODE_UNAUTHORIZED）或 HTTP 401 时视为会话失效，
 * 网络超时、5xx 等其他错误不应清理本地会话。
 */

import { CODE_UNAUTHORIZED } from '../http/types'

const HTTP_UNAUTHORIZED = 401

export function isSessionInvalidError(err: unknown): boolean {
  if (!err || typeof err !== 'object' || !('code' in err)) return false
  const code = (err as { code: unknown }).code
  return code === CODE_UNAUTHORIZED || code === HTTP_UNAUTHORIZED
}
