/**
 * 员工配置"考核表模板/个人方案"绑定下拉的选项状态机（T-0038 移植）
 *
 * 移植自旧 `src/views/performance/v2/employees/templateSchemeOptions.js`
 * （只读参照 76d3468 基准，267 行），语义零改动，仅做 TypeScript 类型化
 * 与中文 JSDoc。
 *
 * 冻结契约（SPEC API-P0-V2-EMPLOYEE-TEMPLATE-SCHEME-BINDING-MASTER-
 * 20260905-V1）：GET /templates 与 GET /schemes/personal 列表行携带
 * `enabledVersionId` —— 正整数 JSON 数值或显式 null。它是员工配置选择器
 * 唯一可提交的值（templateId/personalSchemeId 是内容版本行 ID，绝不是根
 * ID、版本序号、rootVersion 或草稿行 ID）：
 * - 正的安全整数 → 可选，提交值 = enabledVersionId
 * - 显式 null     → "本期尚未启用"：渲染为禁用行，绝不可提交，不猜测原因
 * - 字段缺失/非整数/负数/超安全整数 → 整页视为数据异常（可重试），绝不
 *   当成真实空列表，也绝不悄悄降级为 null
 *
 * 选择器读取列表时不带状态过滤：展示状态为 DRAFT 的根仍可能有本期的
 * enabledVersionId，可选性仅由 enabledVersionId 决定。分页全程保留：
 * hasNext 为真时 UI 不得宣称"无可用选项"；过期响应（周期重开/重试竞速）
 * 绝不污染当前状态。
 */

/** JS 安全整数上限（旧 :26 的 Number.MAX_SAFE_INTEGER 兜底写法等价化简） */
const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER || 9007199254740991

/** 下拉内"加载更多"伪选项的哨兵值（非数字字符串，绝不与真实 enabledVersionId 冲突） */
export const LOAD_MORE_TEMPLATES_VALUE = '__LOAD_MORE_TEMPLATES__'
export const LOAD_MORE_SCHEMES_VALUE = '__LOAD_MORE_SCHEMES__'

const UNAVAILABLE_VALUE_PATTERN = /^__UNAVAILABLE_.+__$/

/**
 * 一条 UNAVAILABLE 行（enabledVersionId === null）的选择值（旧 :51-53）。
 * 绝不能是 null：null 选项值等于未触碰的 v-model，Element 会把禁用的
 * 仅草稿行当成当前选中而非占位符。每行获得由其列表 key 派生的唯一非数字
 * 哨兵；选择器在 change 时拦截并恢复此前真实选择，哨兵也绝进不了保存/
 * 批量 patch（非数字按 normalizeEnabledVersionId 即 INVALID）。
 */
export function unavailableOptionValue(key: string | number): string {
  return '__UNAVAILABLE_' + String(key) + '__'
}

/** 判断一个选择值是否为上述 UNAVAILABLE 行哨兵（旧 :61-63） */
export function isUnavailableOptionValue(value: unknown): boolean {
  return typeof value === 'string' && UNAVAILABLE_VALUE_PATTERN.test(value)
}

/** enabledVersionId 原始值的分类结果 */
export interface NormalizedEnabledVersionId {
  kind: 'OK' | 'UNAVAILABLE' | 'INVALID'
  id: number | null
}

/**
 * 分类一个原始 enabledVersionId 值（旧 :72-83）。字段整体缺失（undefined）
 * 与显式 null 语义不同：undefined 与一切非正整数/非数值形态均属 INVALID
 * （整页数据异常），只有显式 null 是"本期尚未启用"。
 */
export function normalizeEnabledVersionId(raw: unknown): NormalizedEnabledVersionId {
  if (raw === null) {
    return { kind: 'UNAVAILABLE', id: null }
  }
  if (raw === undefined) {
    return { kind: 'INVALID', id: null }
  }
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw <= 0 || raw > MAX_SAFE_INTEGER) {
    return { kind: 'INVALID', id: null }
  }
  return { kind: 'OK', id: raw }
}

/** 一个映射后的选择器选项行 */
export interface MappedOption {
  /** 列表行 key（根 id，缺失时回退 row-<index>），仅作 v-for key */
  key: string | number
  /** 展示标签（不可用行追加"（本期尚未启用）"） */
  label: string
  /** 提交值：可选行为 enabledVersionId，不可用行为唯一非数字哨兵 */
  value: number | string
  /** 是否可提交选择 */
  selectable: boolean
}

/** 选项加载的可合并状态（响应防串扰由调用方的请求 token 承担） */
export interface OptionState {
  items: MappedOption[]
  page: number
  pageSize: number
  total: number
  hasNext: boolean
  loading: boolean
  loadedOnce: boolean
  /** 选项读取的 HTTP/业务失败（可重试）。公共拦截器已展示一次后端 message */
  loadError: boolean
  /** 响应到达但冻结的 enabledVersionId 字段契约被破坏（可重试数据异常） */
  dataInvalid: boolean
}

/** mapOptionPage 的失败结果：整页作废，任何部分都不得并入选择器状态 */
export interface InvalidOptionPage {
  ok: false
  reason: 'DATA_INVALID'
  items: MappedOption[]
}

/** mapOptionPage 的成功结果 */
export interface ValidOptionPage {
  ok: true
  page: number | null
  pageSize: number | null
  total: number
  hasNext: boolean
  items: MappedOption[]
}

/** axios 风格响应封套的宽松形状 */
export interface OptionPageEnvelope {
  data?: {
    items?: unknown
    page?: unknown
    pageSize?: unknown
    total?: unknown
    hasNext?: unknown
  } | null
}

/** 创建一份全新的选项加载状态（旧 :95-112） */
export function createOptionState(): OptionState {
  return {
    items: [],
    page: 0,
    pageSize: 100,
    total: 0,
    hasNext: false,
    loading: false,
    loadedOnce: false,
    loadError: false,
    dataInvalid: false
  }
}

/** 选项标签（名称缺失时使用中性占位，不猜测） */
function optionLabel(name: unknown): string {
  if (name === null || name === undefined || name === '') {
    return '（名称未返回）'
  }
  return String(name)
}

/**
 * 把一条原始列表行映射为选择器选项（旧 :132-143）。选项值仅为该行的
 * enabledVersionId（根 id row.id 保持为 v-for key，绝不变为提交值）；
 * UNAVAILABLE 行携带唯一非数字哨兵而非 null，使未触碰（null）的 v-model
 * 永远匹配不到它，占位符得以保持。
 */
export function mapOptionRow(row: unknown, index: number): MappedOption {
  const record = row as { enabledVersionId?: unknown; name?: unknown; id?: unknown } | null
  const identity = normalizeEnabledVersionId(record ? record.enabledVersionId : undefined)
  const selectable = identity.kind === 'OK'
  const label = optionLabel(record ? record.name : undefined)
  const key =
    record && record.id !== null && record.id !== undefined
      ? (record.id as string | number)
      : 'row-' + index
  return {
    key: key,
    label: selectable ? label : label + '（本期尚未启用）',
    // kind==='OK' 时 id 必为正整数，收窄以匹配 MappedOption.value
    value: selectable ? (identity.id as number) : unavailableOptionValue(key),
    selectable: selectable
  }
}

/**
 * 校验并映射一个列表页封套（旧 :153-177）。任何一个行的冻结字段非法，
 * 整页即不可信：作为可重试异常呈现，而不是当作过滤后的选项列表。
 */
export function mapOptionPage(
  envelope: OptionPageEnvelope | null | undefined
): InvalidOptionPage | ValidOptionPage {
  const data = envelope && envelope.data
  const rawItems = data && data.items
  const mapped: MappedOption[] = []
  if (!data || !Array.isArray(rawItems)) {
    return { ok: false, reason: 'DATA_INVALID', items: [] }
  }
  for (let i = 0; i < rawItems.length; i++) {
    const row = rawItems[i] as { enabledVersionId?: unknown } | null
    if (normalizeEnabledVersionId(row ? row.enabledVersionId : undefined).kind === 'INVALID') {
      return { ok: false, reason: 'DATA_INVALID', items: [] }
    }
    mapped.push(mapOptionRow(rawItems[i], i))
  }
  return {
    ok: true,
    page: typeof data.page === 'number' ? data.page : null,
    pageSize: typeof data.pageSize === 'number' ? data.pageSize : null,
    total: typeof data.total === 'number' ? data.total : 0,
    hasNext: data.hasNext === true,
    items: mapped
  }
}

/**
 * 把映射后的页并入选项状态（不可变：返回新状态对象，调用方整体回赋以
 * 维持 Vue 响应性，旧 :191-205）。仅当页码是期望的下一页时才追加
 * （重置期望第 1 页，续传期望 state.page + 1），乱序成功永不复制或重排
 * 选项。
 */
export function mergeOptionPage(
  state: OptionState,
  mappedPage: ValidOptionPage,
  reset: boolean
): OptionState {
  const expectedPage = reset ? 1 : state.page + 1
  const items = reset ? mappedPage.items.slice() : state.items.concat(mappedPage.items)
  return {
    items: items,
    page: expectedPage,
    pageSize: mappedPage.pageSize || state.pageSize,
    total: mappedPage.total,
    hasNext: mappedPage.hasNext,
    loading: false,
    loadedOnce: true,
    loadError: false,
    dataInvalid: false
  }
}

/**
 * 是否所有可达页均已成功加载（旧 :215-218）。只有此时 UI 才可宣称
 * "全无可用选项"；hasNext 为真时未加载的页仍可能含可选项。
 */
export function optionsExhausted(state: OptionState): boolean {
  return (
    state.loadedOnce === true &&
    state.hasNext === false &&
    state.loadError === false &&
    state.dataInvalid === false
  )
}

/** 当前可选项计数（旧 :226-233） */
export function selectableOptionCount(state: OptionState): number {
  let count = 0
  for (let i = 0; i < state.items.length; i++) {
    if (state.items[i].selectable) count++
  }
  return count
}

/**
 * 选择器是否已把某标识列为可选项（旧 :245-251）。用于让已保存绑定（其
 * 版本行不再是本期可选项）保持可见的保留事实，而不是悄悄消失或被自动
 * 升级到其他版本/首项。
 */
export function hasSelectableOptionValue(state: OptionState, savedId: unknown): boolean {
  for (let i = 0; i < state.items.length; i++) {
    if (state.items[i].selectable && state.items[i].value === savedId) return true
  }
  return false
}
