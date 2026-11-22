/**
 * 反馈诊断信息脱敏、路径清洗与 UTF-16 安全截断纯函数（T-0074）
 * 严格防护敏感键名（含复合键名 password/pwd/token/secret/openId/sessionKey/x-auth-token 等）、
 * Authorization 多认证方案（Bearer/Token/Basic/Digest/JWT/ApiKey 等）与 32+ 位十六进制凭证串泄露。
 */

export const REDACTED_TEXT = '[已脱敏]'

/** 1. Authorization: <scheme?> <credential> / authorization=<scheme?> <credential> 形式 */
const AUTH_HEADER_REGEX =
  /\b(authorization)[ \t]*([:=])[ \t]*(?!\[已脱敏\]|"\[已脱敏\]"|'\[已脱敏\]')(?:(?:bearer|token|basic|digest|jwt|apikey|oauth|mac|hawk)[ \t]+)?(?:"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'|[^\s,;'"&}\]]+)/gi

/** 2. 独立 Bearer 凭据形式：Bearer xxx */
const STANDALONE_BEARER_REGEX = /\b(bearer)[ \t]+(?!\[已脱敏\])[^\s,;'"&}\]]+/gi

/** 3. JSON / Header / 对象字面量键值形式（定界线性匹配，零 ReDoS；经 isSensitiveKeyName 判定） */
const COLON_KEY_VALUE_REGEX =
  /(?:"([A-Za-z0-9_.-]{1,64})"|'([A-Za-z0-9_.-]{1,64})'|\b([A-Za-z][A-Za-z0-9_-]{0,63}))([ \t]*:[ \t]*)(?!\[已脱敏\]|"\[已脱敏\]"|'\[已脱敏\]')("[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'|[^,\s}\]{[&;]+)/g

/** 4. Query / key=value 形式（定界线性匹配，零 ReDoS；经 isSensitiveKeyName 判定） */
const EQUALS_KEY_VALUE_REGEX =
  /\b([A-Za-z][A-Za-z0-9_-]{0,63})([ \t]*=[ \t]*)(?!\[已脱敏\]|"\[已脱敏\]"|'\[已脱敏\]')(?:"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'|[^&\s,;'"}\]#]+)/g

/** 5. JWT 三段式令牌 */
const JWT_REGEX = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g

/** 6. 任意 32 位及以上十六进制串（如 MD5 / Token / 密钥哈希；不影响 18~19 位雪花 ID） */
const LONG_HEX_REGEX = /(?<![0-9a-fA-F])[0-9a-fA-F]{32,}(?![0-9a-fA-F])/g

/**
 * 判断键名是否为敏感凭据键（支持复合驼峰、下划线与连字符命名，如 userPassword / x-auth-token）
 */
export function isSensitiveKeyName(rawKey: string): boolean {
  const normalized = rawKey.toLowerCase().replace(/[-_.]/g, '')
  if (!normalized) {
    return false
  }
  return (
    normalized.includes('password') ||
    normalized.includes('passwd') ||
    normalized === 'pwd' ||
    normalized.endsWith('pwd') ||
    normalized.startsWith('pwd') ||
    normalized.includes('token') ||
    normalized.includes('secret') ||
    normalized.includes('openid') ||
    normalized.includes('sessionkey') ||
    normalized.includes('apikey') ||
    normalized.includes('privatekey') ||
    normalized === 'authorization' ||
    normalized === 'cookie' ||
    normalized === 'setcookie'
  )
}

/**
 * 按 JS 字符串长度安全截断，防止截断 UTF-16 代理对导致末尾孤立高代理码元
 */
export function truncateUtf16Safe(text: string, maxLength: number): string {
  if (maxLength <= 0 || !text) {
    return ''
  }
  if (text.length <= maxLength) {
    return text
  }
  const sliced = text.slice(0, maxLength)
  const lastCodeUnit = sliced.charCodeAt(sliced.length - 1)
  if (lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
    return sliced.slice(0, -1)
  }
  return sliced
}

/**
 * 将未知错误或值转为可读文本
 */
export function stringifyUnknownError(input: unknown): string {
  if (typeof input === 'string') {
    return input
  }
  if (input instanceof Error) {
    return input.message || input.name || '未知错误'
  }
  if (typeof input === 'number' || typeof input === 'boolean') {
    return String(input)
  }
  if (input && typeof input === 'object' && 'message' in input) {
    const maybeMessage = (input as { message?: unknown }).message
    if (typeof maybeMessage === 'string' && maybeMessage.trim()) {
      return maybeMessage
    }
  }
  return ''
}

/**
 * 对文本执行敏感字段与 32+ 位十六进制串统一脱敏（幂等、UTF-16 截断安全）
 */
export function sanitizeDiagnosticText(input: unknown, maxLength?: number): string {
  const raw = stringifyUnknownError(input).trim()
  if (!raw) {
    return ''
  }

  let sanitized = raw
    .replace(AUTH_HEADER_REGEX, (_match, key: string, sep: string) => {
      return `${key}${sep === ':' ? ': ' : '='}${REDACTED_TEXT}`
    })
    .replace(STANDALONE_BEARER_REGEX, (_match, prefix: string) => {
      return `${prefix} ${REDACTED_TEXT}`
    })
    .replace(
      COLON_KEY_VALUE_REGEX,
      (
        fullMatch: string,
        dqKey: string | undefined,
        sqKey: string | undefined,
        bareKey: string | undefined,
        sep: string
      ) => {
        const keyName = dqKey || sqKey || bareKey || ''
        if (!isSensitiveKeyName(keyName)) {
          return fullMatch
        }
        if (dqKey) {
          return `"${dqKey}"${sep}"${REDACTED_TEXT}"`
        }
        if (sqKey) {
          return `'${sqKey}'${sep}'${REDACTED_TEXT}'`
        }
        return `${bareKey}${sep}${REDACTED_TEXT}`
      }
    )
    .replace(EQUALS_KEY_VALUE_REGEX, (fullMatch: string, keyName: string, sep: string) => {
      if (!isSensitiveKeyName(keyName)) {
        return fullMatch
      }
      return `${keyName}${sep}${REDACTED_TEXT}`
    })
    .replace(JWT_REGEX, REDACTED_TEXT)
    .replace(LONG_HEX_REGEX, REDACTED_TEXT)

  if (typeof maxLength === 'number' && maxLength > 0 && sanitized.length > maxLength) {
    sanitized = truncateUtf16Safe(sanitized, maxLength)
  }

  return sanitized
}

/**
 * 剥离 URL 中的 query 与 hash，仅保留脱敏后的 pathname
 */
export function stripUrlQuery(rawUrl?: string): string {
  if (typeof rawUrl !== 'string') {
    return ''
  }
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return ''
  }

  let pathname = trimmed
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      pathname = new URL(trimmed).pathname
    } catch {
      const noProtocol = trimmed.replace(/^https?:\/\/[^/?#]*/i, '')
      pathname = noProtocol || '/'
    }
  }

  const queryIndex = pathname.indexOf('?')
  if (queryIndex !== -1) {
    pathname = pathname.slice(0, queryIndex)
  }

  const hashIndex = pathname.indexOf('#')
  if (hashIndex !== -1) {
    pathname = pathname.slice(0, hashIndex)
  }

  return sanitizeDiagnosticText(pathname)
}
