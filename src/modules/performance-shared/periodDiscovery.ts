/**
 * GET /periods/discover 响应处理（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/v2/shared/periodDiscovery.js`（只读参照
 * 76d3468 基准，402 行，行为零改动；类型拆见 periodDiscoveryTypes.ts，
 * 以满足 400 行门禁）。
 *
 * 终版契约是单个不分页的企业范围负载：
 *   { code: 0, message: 'success', data: { items: [...], serverDefault: {...}|null } }
 *
 * 服务端响应是权威。本模块刻意只接受 data.items，绝不从时钟、路由或旧
 * 别名推导周期；不携带能力/身份投影，无分页协议。
 *
 * 办理周期权威（P0-FE-V2-PERIOD-DISCOVERY-AUTHORITY）：entryClass HANDLING
 * 下后端以 data.serverDefault 报告唯一当期办理周期。该身份是构造当期填报/
 * 评分/提交/驳回/发布请求的唯一来源：权威缺失、畸形或不可用时适配器钉死
 * 为不可用态（fail closed），绝不回退到可配置项、路由周期或本地推算月份。
 * HISTORY/CONFIG/COMPAT 保持各自显式的历史读取与配置选择规则。
 */
import { isNonblankString, isPeriodIdentity, trimToEmpty } from '@/core/utils/valueGuards'
import { PERIOD_ENTRY_CLASS } from './periodDiscoveryEntryClass'
import type {
  DiscoveredPeriod,
  HandlingPeriodResolution,
  PeriodDiscoveryData,
  PeriodIdentity
} from './periodDiscoveryTypes'

export { isPeriodIdentity } from '@/core/utils/valueGuards'

/**
 * 周期发现与周期读取请求上限。停滞请求绝不能让页面 spinner 无限旋转：
 * 共享加载器以该上限竞速请求并落入页面常规可重试错误态。20s 远低于传输
 * 60s 超时，同时对企业慢速网络安全。
 */
export const PERIOD_REQUEST_TIMEOUT_MS = 20000

/**
 * fail-closed 的 HANDLING 发现（后端权威办理周期缺失/畸形/不可用）的稳定
 * 原因码。收到该码的调用方不得选择任何回退周期，不得对其他周期构造
 * 当期操作请求。
 */
export const PERIOD_AUTHORITY_UNAVAILABLE = 'PERIOD_AUTHORITY_UNAVAILABLE'

/**
 * 权威不可用态的非破坏性用户文案：当期办理周期无法确定且未尝试写入。
 * 可重试；页面提供常规重试路径。
 */
export const HANDLING_PERIOD_UNAVAILABLE_MESSAGE = '当前考核办理周期不可用，请稍后重试'

/**
 * HANDLING 页面同页可切换的两种办理周期类型（E2E-FIX-FE-V2-QUARTER-HANDLING）。
 * 初始无过滤发现仍按原样钉死 serverDefault；仅用户显式切换才以该类型为
 * periodType 过滤重新发现。
 */
export const HANDLING_PERIOD_TYPES = {
  MONTHLY: 'MONTHLY',
  QUARTERLY: 'QUARTERLY'
} as const

/** 仅当周期类型被同页办理切换支持时为真。 */
export function isHandlingPeriodType(value: unknown): boolean {
  return value === HANDLING_PERIOD_TYPES.MONTHLY || value === HANDLING_PERIOD_TYPES.QUARTERLY
}

/** 服务端当前无法提供某办理类型权威周期时的诚实解释。 */
export function handlingTypeUnavailableMessage(periodType: unknown): string {
  if (periodType === HANDLING_PERIOD_TYPES.QUARTERLY) {
    return '当前没有可办理的季度考核周期'
  }
  if (periodType === HANDLING_PERIOD_TYPES.MONTHLY) {
    return '当前没有可办理的月度考核周期'
  }
  return HANDLING_PERIOD_UNAVAILABLE_MESSAGE
}

/**
 * 以有界定时器竞速一个 promise。底层 promise 先落定时清掉定时器（不迟滞
 * reject）；超界时返回 promise 以中文可重试 Error reject，页面得以结束
 * loading 并给出正确下一步。
 */
export function withBoundedTimeout<T>(
  promise: Promise<T>,
  timeoutMs?: number,
  message?: string
): Promise<T> {
  const ms = timeoutMs && timeoutMs > 0 ? timeoutMs : PERIOD_REQUEST_TIMEOUT_MS
  let timer: ReturnType<typeof setTimeout> | null = null
  return new Promise<T>((resolve, reject) => {
    let settled = false
    function clear() {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
    }
    function onSettle() {
      if (!settled) {
        settled = true
        clear()
      }
    }
    timer = setTimeout(() => {
      if (!settled) {
        settled = true
        timer = null
        reject(new Error(message || '请求超时，请稍后重试'))
      }
    }, ms)
    promise.then(
      (value) => {
        onSettle()
        resolve(value)
      },
      (reason: unknown) => {
        onSettle()
        reject(reason)
      }
    )
  })
}

function invalidDiscoveryResponse(message: string): Error {
  const error = new Error(message)
  error.name = 'PeriodDiscoveryResponseError'
  return error
}

export function findDiscoveredPeriod(items: unknown, candidate: unknown): DiscoveredPeriod | null {
  if (!Array.isArray(items) || !isPeriodIdentity(candidate)) return null
  return (
    (items as DiscoveredPeriod[]).find(
      (item) => item.periodType === candidate.periodType && item.periodKey === candidate.periodKey
    ) || null
  )
}

/**
 * 被钉死的后端权威办理周期身份，或 null。当期操作读写只消费该身份；
 * 缺失时不得回退到 selectedPeriod、路由或本地月份。
 */
export function pinnedHandlingPeriod(periodDiscovery: unknown): PeriodIdentity | null {
  const pin = periodDiscovery && (periodDiscovery as { handlingPeriod?: unknown }).handlingPeriod
  if (!isPeriodIdentity(pin)) return null
  return { periodType: pin.periodType, periodKey: pin.periodKey }
}

const PERIOD_TYPE_LABELS: Readonly<Record<string, string>> = {
  MONTHLY: '月度',
  QUARTERLY: '季度',
  ANNUAL: '年度'
}

/** `formatPeriodSuffixLabel` 格式化选项 */
export interface FormatPeriodSuffixOptions {
  /** 是否使用全角括号 `（月度）`（默认半角 ` (月度)`） */
  fullWidthParens?: boolean
  /** 周期为空或缺失 `periodKey` 时的兜底文案（默认 `''`） */
  fallback?: string
}

/**
 * 后端权威办理周期的人类可读标签。MONTHLY periodKey YYYY-MM → "YYYY年M月考核"
 * （2026-08 → 2026年8月考核）；QUARTERLY YYYY-Qn → "YYYY年第n季度考核"
 * （2026-Q3 → 2026年第3季度考核）。绝不从本地时钟推导。
 */
export function formatHandlingPeriodLabel(period: unknown): string {
  let match: RegExpExecArray | null
  if (!isPeriodIdentity(period)) return ''
  match = /^(\d{4})-(\d{2})$/.exec(period.periodKey)
  if (period.periodType === 'MONTHLY' && match) {
    return match[1] + '年' + String(Number(match[2])) + '月考核'
  }
  match = /^(\d{4})-Q([1-4])$/.exec(period.periodKey)
  if (period.periodType === 'QUARTERLY' && match) {
    return match[1] + '年第' + String(Number(match[2])) + '季度考核'
  }
  const label = (period as DiscoveredPeriod).label
  if (typeof label === 'string' && label) return label
  return period.periodKey
}

/**
 * 后缀括号式周期展示标签（收敛 11 处模块局部实现，根治空周期 `"undefined"` 错显）：
 * - 优先使用非空非空白服务端 `label`（防御 Jackson `null -> ""`）；
 * - 缺失 `periodKey` 返回 `options?.fallback ?? ''`；
 * - 已知类型（`MONTHLY`/`QUARTERLY`/`ANNUAL`）拼半角 `2026-08 (月度)` 或全角 `2026-08（月度）`；
 * - 未知 `periodType` 原样回退 `periodKey`。
 */
export function formatPeriodSuffixLabel(
  period: unknown,
  options?: FormatPeriodSuffixOptions
): string {
  const fallback = options?.fallback ?? ''
  if (period === null || typeof period !== 'object' || Array.isArray(period)) {
    return fallback
  }
  const label: unknown = Reflect.get(period, 'label')
  if (isNonblankString(label)) {
    return label
  }
  const key = trimToEmpty(Reflect.get(period, 'periodKey'))
  if (!key) {
    return fallback
  }
  const rawType = trimToEmpty(Reflect.get(period, 'periodType'))
  const typeLabel = PERIOD_TYPE_LABELS[rawType]
  if (!typeLabel) {
    return key
  }
  return options?.fullWidthParens ? `${key}（${typeLabel}）` : `${key} (${typeLabel})`
}

/**
 * 前缀空格式周期展示标签（收敛设置域 4 处实现，如 `"月度 2026-08"` / `"季度 2026-Q3"` / `"年度 2026"`）：
 * 周期身份残缺（含 Jackson `""`）时返回 `fallback`（默认 `''`），绝不输出 `"undefined"`。
 */
export function formatPeriodPrefixLabel(period: unknown, fallback = ''): string {
  if (!isPeriodIdentity(period)) {
    return fallback
  }
  const rawType = period.periodType.trim()
  const key = period.periodKey.trim()
  const typeLabel = PERIOD_TYPE_LABELS[rawType] ?? rawType
  return `${typeLabel} ${key}`
}

/** 配置期的日历短语（不称其为考核）。非法月份与未知形状返回 ''。 */
function calendarPeriodPhrase(period: unknown): string {
  let match: RegExpExecArray | null
  let month: number
  if (!isPeriodIdentity(period)) return ''
  match = /^(\d{4})-(\d{2})$/.exec(period.periodKey)
  if (period.periodType === 'MONTHLY' && match) {
    month = Number(match[2])
    if (month < 1 || month > 12) return ''
    return match[1] + '年' + String(month) + '月'
  }
  match = /^(\d{4})-Q([1-4])$/.exec(period.periodKey)
  if (period.periodType === 'QUARTERLY' && match) {
    return match[1] + '年第' + String(Number(match[2])) + '季度'
  }
  return ''
}

/**
 * 配置期所服务的考核期（仅展示）。月度配置月 M 服务办理月 M-1，含跨年
 * （2027-01 → 2026-12）；季度服务同一季度。结果绝不取自本地时钟。
 */
export function assessmentPeriodForConfig(period: unknown): PeriodIdentity | null {
  let year: number
  let month: number
  if (!calendarPeriodPhrase(period) || !isPeriodIdentity(period)) return null
  if (period.periodType === 'QUARTERLY') {
    return { periodType: 'QUARTERLY', periodKey: period.periodKey }
  }
  const match = /^(\d{4})-(\d{2})$/.exec(period.periodKey)
  year = Number(match![1])
  month = Number(match![2]) - 1
  if (month === 0) {
    month = 12
    year -= 1
  }
  return {
    periodType: 'MONTHLY',
    periodKey: String(year) + '-' + (month < 10 ? '0' : '') + String(month)
  }
}

/** "2026年10月配置用于2026年9月考核"；无法识别时返回空。 */
export function formatConfigServiceHint(period: unknown): string {
  const served = assessmentPeriodForConfig(period)
  const configPhrase = calendarPeriodPhrase(period)
  const servedLabel = formatHandlingPeriodLabel(served)
  if (!configPhrase || !servedLabel) return ''
  return configPhrase + '配置用于' + servedLabel
}

/**
 * 从发现结果解析当期办理周期。后端权威办理周期（HANDLING 下 serverDefault）
 * 是唯一来源；结果为稳定 fail-closed 记录：
 *   { period: <item>|null, unavailable: boolean, reason: <code>|null }
 */
export function resolveHandlingPeriod(
  items: unknown,
  serverDefault: unknown
): HandlingPeriodResolution {
  if (!Array.isArray(items) || !isPeriodIdentity(serverDefault)) {
    return { period: null, unavailable: true, reason: PERIOD_AUTHORITY_UNAVAILABLE }
  }
  const found = findDiscoveredPeriod(items, serverDefault)
  if (!found) {
    return { period: null, unavailable: true, reason: PERIOD_AUTHORITY_UNAVAILABLE }
  }
  return { period: found, unavailable: false, reason: null }
}

/**
 * 周期发现载荷的两形态（T-0043 横切统一）：api 层 `http.request` 成功时已
 * 剥壳返回 `Result.data` 本体（src/core/http/instance.ts:229），各 api 模块
 * 因此有的返裸载荷（items 在顶层）、有的返完整信封（`.data` 携带 items），
 * 旧链路解析器只认完整信封。此处按形状同时接受两形态，其余严格校验语义
 * 逐条不变：
 * - 顶层 `items` 为数组 → 剥壳载荷原样采用；
 * - 否则 `.data` 为对象 → 完整信封（含 v2-eval 的 `{code,data}` 最小信封）；
 * - 其余原样返回，落入下方既有 fail-closed 抛错路径。
 */
function discoveryPayloadOf(result: unknown): unknown {
  if (result && typeof result === 'object') {
    const record = result as { items?: unknown; data?: unknown }
    if (Array.isArray(record.items)) return record
    if (record.data && typeof record.data === 'object') return record.data
  }
  return result
}

/**
 * 解析并校验完整发现 Result 负载（items + serverDefault）。HANDLING 下
 * 畸形或不可读的 serverDefault 降级为 null（fail closed 到权威不可用态，
 * 而非硬解析错误）；其余 entryClass 保持严格线格式校验。
 */
export function parsePeriodDiscovery(result: unknown, entryClass: unknown): PeriodDiscoveryData {
  const data = discoveryPayloadOf(result)
  const handlingAuthority = entryClass === PERIOD_ENTRY_CLASS.HANDLING
  if (!data || !Array.isArray((data as PeriodDiscoveryData).items)) {
    throw invalidDiscoveryResponse('周期发现响应无效，请稍后重试')
  }

  const rawItems = (data as PeriodDiscoveryData).items
  const items = rawItems.filter((item) => isPeriodIdentity(item)) as DiscoveredPeriod[]
  if (items.length !== rawItems.length) {
    throw invalidDiscoveryResponse('周期发现响应包含无效周期')
  }

  const serverDefault = (data as PeriodDiscoveryData).serverDefault
  if (serverDefault !== null && serverDefault !== undefined && !isPeriodIdentity(serverDefault)) {
    if (handlingAuthority) {
      return { items, serverDefault: null }
    }
    throw invalidDiscoveryResponse('默认考核周期标识无效')
  }
  if (serverDefault && !findDiscoveredPeriod(items, serverDefault)) {
    if (handlingAuthority) {
      return { items, serverDefault: null }
    }
    throw invalidDiscoveryResponse('默认考核周期不在当前可读周期中')
  }

  return {
    items,
    serverDefault: serverDefault || null
  }
}

/** 窗口已开启的项是当期办理周期；CONFIG 默认绝不经 next-unfrozen 路径回退。 */
function isNextUnfrozenCandidate(item: unknown): boolean {
  if (!item || typeof item !== 'object') return false
  const record = item as DiscoveredPeriod
  if (record.windowStarted === true) return false
  if (record.windowStarted === false) return true
  return record.periodStatus === 'DRAFT' || record.periodStatus === 'PREFLIGHTED'
}

/**
 * CONFIG 默认选择：优先可写周期，否则下一个未冻结窗口。serverDefault 仅在
 * 可写项之间破平（KD-44：季初月后端 CONFIG serverDefault 已是月度周期），
 * 前端绝不从本地时钟推导 periodKey。
 */
function chooseConfigInitialPeriod(
  items: DiscoveredPeriod[],
  serverDefault: unknown
): DiscoveredPeriod | null {
  const writable = items.filter(isPeriodConfigWritable)
  if (writable.length) {
    return findDiscoveredPeriod(writable, serverDefault) || writable[0]
  }
  return items.filter(isNextUnfrozenCandidate)[0] || null
}

/**
 * 先用服务端默认（HANDLING 与 HISTORY）；路由值仅是还原提示，且仅当其
 * 标识发现返回的项时才被接受。CONFIG 下不盲吃服务端默认（configWritable
 * 优先，其次下一未冻结窗口）；HANDLING 下权威独家决定，缺失即 fail closed。
 */
export function chooseInitialPeriod(
  items: unknown,
  serverDefault: unknown,
  routeQuery: unknown,
  entryClass: unknown
): DiscoveredPeriod | null {
  let configDefault: DiscoveredPeriod | null
  if (entryClass === PERIOD_ENTRY_CLASS.CONFIG) {
    configDefault = chooseConfigInitialPeriod(items as DiscoveredPeriod[], serverDefault)
    if (configDefault) return configDefault
  } else if (entryClass === PERIOD_ENTRY_CLASS.HANDLING) {
    return resolveHandlingPeriod(items, serverDefault).period
  } else if (serverDefault) {
    return findDiscoveredPeriod(items, serverDefault)
  }
  return findDiscoveredPeriod(items, routeQuery)
}

/**
 * 配置写资格的域事实，从 discover 项读取。后端为每个发现项标注布尔
 * `configWritable`：引导窗口内当期办理周期可写（true）；冻结指针写入后
 * 变只读（false），下一未冻结周期成为可写目标。事实存在时它是唯一权威；
 * 仅缺字段的旧后端回退 DRAFT/PREFLIGHTED 规则；缺失或未知状态 fail closed。
 */
export function isPeriodConfigWritable(item: unknown): boolean {
  if (!item || typeof item !== 'object') return false
  const record = item as DiscoveredPeriod
  if (record.configWritable !== undefined && record.configWritable !== null) {
    return record.configWritable === true
  }
  return record.periodStatus === 'DRAFT' || record.periodStatus === 'PREFLIGHTED'
}

/** 旧 default 汇总导出对象（旧 :385-402，保形并同步挂载新共享函数） */
export const periodDiscovery = {
  isPeriodIdentity,
  findDiscoveredPeriod,
  pinnedHandlingPeriod,
  formatHandlingPeriodLabel,
  formatPeriodSuffixLabel,
  formatPeriodPrefixLabel,
  assessmentPeriodForConfig,
  formatConfigServiceHint,
  resolveHandlingPeriod,
  parsePeriodDiscovery,
  chooseInitialPeriod,
  isPeriodConfigWritable,
  isHandlingPeriodType,
  handlingTypeUnavailableMessage,
  withBoundedTimeout,
  PERIOD_REQUEST_TIMEOUT_MS,
  PERIOD_AUTHORITY_UNAVAILABLE,
  HANDLING_PERIOD_UNAVAILABLE_MESSAGE,
  HANDLING_PERIOD_TYPES
}
