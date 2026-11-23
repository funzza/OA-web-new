/**
 * 统一后端响应泛型接口
 * 对齐后端 com.hongfa.oa.app.common.core.Result（Result.java:8-71）
 */
export interface ApiResult<T = unknown> {
  code: number
  msg?: string
  message?: string
  data: T
}

/**
 * 通用分页列表查询响应结构
 * 严格对齐后端真实 PageHelper 分页结构契约：
 * 1. com.github.pagehelper.PageInfo<T>（全仓 258 处，见 SmUserServiceImpl.java:218-243 与 UserGrid.vue:39-94，字段为 list, total, pageNum, pageSize, pages 等）
 * 2. com.hongfa.oa.app.common.pageHelp.MyPageHelp<T>（全仓 9 处，字段为 list, total, pageNo, pageSize, pages）
 * 注：后端未引入 MyBatis-Plus，严禁使用 records / current 字段。
 */
export interface PageResult<T = unknown> {
  list: T[]
  total: number
  pageSize: number
  pages: number
  pageNum?: number
  pageNo?: number
}

/**
 * PageHelper 标准分页响应同构泛型别名
 * 对齐 com.github.pagehelper.PageInfo<T>
 */
export type PageInfo<T = unknown> = PageResult<T>

/**
 * 后端无参 Result.success() 及状态变更写接口的通用响应联合类型
 *
 * @backend-debt(BD-001) 后端 Jackson2Object.java:20-26（由 WebMvcConfigurer.java:99-104 注册）
 * 将所有 null 序列化为空字符串 ""，导致无参 Result.success()（Result.java:45-47）在网络层实际返回 data: ""。
 * @backend-debt(BD-007) 写接口成功返回存在多态漂移（无参空串 ""、null、布尔标志或主键数值/字符串）。
 *
 * 消费侧红线警示：
 * 1. 严禁对写接口空响应做真值分支判断（如 if (res)），因 "" 为假值；
 * 2. 严禁直接使用空值合并运算符（res ?? fallback），因 "" 不会触发 ?? 回退；
 * 3. 如需提取返回主键或数值，必须显式执行 res !== '' && res != null 非空守卫。
 */
export type OaEmptyResult = '' | null | undefined | boolean | number | string

/**
 * multipart/form-data 表单上传附加字段单值类型
 * 对齐 uploadFiles 对额外表单项的序列化能力（标量、数组或可 JSON 序列化对象）
 */
export type OaFormExtraValue =
  string | number | boolean | null | undefined | readonly unknown[] | object

/**
 * multipart/form-data 表单上传附加字段只读字典类型
 */
export type OaFormExtraData = Readonly<Record<string, OaFormExtraValue>>

/**
 * 业务失败响应结构化详情载荷（绩效 V2 等域通过 Result.data 下发稳定原因码与阻断明细）
 * 对齐 resultReasons.ts 与 internal.ts:44-59 localGuardError 结构
 */
export interface OaFailedResultData<TReason extends string = string, TDetail = unknown> {
  reasonCode?: TReason
  details?: TDetail[]
  currentVersion?: number
}

/**
 * 统一业务失败 Result 信封结构
 *
 * @backend-debt(BD-002) 后端 Result.java:57-71 与 BaseExceptionHandler 在 HTTP 200 下返回非 0 code 承载业务拒绝，
 * 且当 Result.error(...) 未传 data 时经 Jackson2Object.java:20-26 序列化为 data: ""。
 * 同时兼容 preserveResultError: true 保留的后端原始 Result 与前端 localGuardError 本地前置校验错误对象。
 */
export interface OaFailedResult<TReason extends string = string, TDetail = unknown> {
  code: number
  message?: string
  msg?: string
  data?: OaFailedResultData<TReason, TDetail> | '' | null
}

function isNonArrayObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidFailedResultData<TReason extends string = string, TDetail = unknown>(
  data: unknown
): data is OaFailedResultData<TReason, TDetail> | '' | null | undefined {
  if (data === undefined || data === null || data === '') {
    return true
  }
  if (!isNonArrayObject(data)) {
    return false
  }
  if (
    'reasonCode' in data &&
    data.reasonCode !== undefined &&
    typeof data.reasonCode !== 'string'
  ) {
    return false
  }
  if ('details' in data && data.details !== undefined && !Array.isArray(data.details)) {
    return false
  }
  if (
    'currentVersion' in data &&
    data.currentVersion !== undefined &&
    (typeof data.currentVersion !== 'number' || !Number.isFinite(data.currentVersion))
  ) {
    return false
  }
  return true
}

/**
 * 判定未知值是否为合法的业务失败 Result 信封（含裸失败 Result 与 localGuardError）
 *
 * @backend-debt(BD-002) 显式要求数值型非 0 code，并容忍 Jackson2Object 空串 data: ""；
 * 对仅包裹 .raw 而自身无 .data 的 BusinessError 外壳返回 false（须经 extractOaFailedResult 解包）。
 */
export function isOaFailedResult<TReason extends string = string, TDetail = unknown>(
  raw: unknown
): raw is OaFailedResult<TReason, TDetail> {
  if (!isNonArrayObject(raw)) {
    return false
  }
  if ('raw' in raw && !('data' in raw)) {
    return false
  }
  if (!('code' in raw) || typeof raw.code !== 'number' || !Number.isFinite(raw.code)) {
    return false
  }
  if (raw.code === 0) {
    return false
  }
  if ('message' in raw && raw.message !== undefined && typeof raw.message !== 'string') {
    return false
  }
  if ('msg' in raw && raw.msg !== undefined && typeof raw.msg !== 'string') {
    return false
  }
  if ('data' in raw && !isValidFailedResultData<TReason, TDetail>(raw.data)) {
    return false
  }
  return true
}

function normalizeDirtyFailedEnvelope(candidate: object): unknown {
  if (
    !('code' in candidate) ||
    typeof candidate.code !== 'number' ||
    !Number.isFinite(candidate.code)
  ) {
    return null
  }
  if (candidate.code === 0) {
    return null
  }

  const normalized: {
    code: number
    message?: string
    msg?: string
    data?: { reasonCode?: string; details?: unknown[]; currentVersion?: number } | '' | null
  } = {
    code: candidate.code
  }

  if ('message' in candidate && typeof candidate.message === 'string') {
    normalized.message = candidate.message
  }
  if ('msg' in candidate && typeof candidate.msg === 'string') {
    normalized.msg = candidate.msg
  }

  if ('data' in candidate) {
    const rawData = candidate.data
    if (rawData === '' || rawData === null) {
      normalized.data = rawData
    } else if (isNonArrayObject(rawData)) {
      const cleanData: { reasonCode?: string; details?: unknown[]; currentVersion?: number } = {}
      if (
        'reasonCode' in rawData &&
        typeof rawData.reasonCode === 'string' &&
        rawData.reasonCode !== ''
      ) {
        cleanData.reasonCode = rawData.reasonCode
      }
      if ('details' in rawData && Array.isArray(rawData.details)) {
        cleanData.details = rawData.details
      }
      if (
        'currentVersion' in rawData &&
        typeof rawData.currentVersion === 'number' &&
        Number.isFinite(rawData.currentVersion)
      ) {
        cleanData.currentVersion = rawData.currentVersion
      }
      normalized.data = cleanData
    } else if (rawData !== undefined) {
      return null
    }
  }

  return normalized
}

/**
 * 从异常或响应对象中安全提取业务失败 Result 信封
 *
 * @backend-debt(BD-002) 统一兼容三种失败形态：
 * 1. preserveResultError: true 抛出的 BusinessError（从 .raw 提取原始失败 Result）；
 * 2. API 层前置守卫抛出的 localGuardError（自身携带数值 code 与 .data.reasonCode）；
 * 3. 未剥壳的裸失败 Result 信封（显式兼容 Jackson2Object 空串 data: "" 及子字段空串污染）；
 * 纯网络/传输异常或 code=0 成功响应返回 null。
 */
export function extractOaFailedResult<TReason extends string = string, TDetail = unknown>(
  raw: unknown
): OaFailedResult<TReason, TDetail> | null {
  if (!isNonArrayObject(raw)) {
    return null
  }

  if ('raw' in raw) {
    if (isOaFailedResult<TReason, TDetail>(raw.raw)) {
      return raw.raw
    }
    if (isNonArrayObject(raw.raw)) {
      const normalizedInner = normalizeDirtyFailedEnvelope(raw.raw)
      if (isOaFailedResult<TReason, TDetail>(normalizedInner)) {
        return normalizedInner
      }
    }
    if (!('data' in raw)) {
      return null
    }
  }

  if (isOaFailedResult<TReason, TDetail>(raw)) {
    return raw
  }

  const normalizedOuter = normalizeDirtyFailedEnvelope(raw)
  return isOaFailedResult<TReason, TDetail>(normalizedOuter) ? normalizedOuter : null
}

/**
 * 从异常或失败响应中安全提取非空稳定原因码 reasonCode
 *
 * @backend-debt(BD-002) 显式防御 Jackson2Object 产生的 data: "" 空串与空 reasonCode，缺失时返回 null。
 */
export function extractOaFailureReason<TReason extends string = string>(
  raw: unknown
): TReason | null {
  const failed = extractOaFailedResult<TReason>(raw)
  if (!failed) {
    return null
  }
  const { data } = failed
  if (!data || typeof data !== 'object') {
    return null
  }
  if (typeof data.reasonCode === 'string' && data.reasonCode !== '') {
    return data.reasonCode
  }
  return null
}
