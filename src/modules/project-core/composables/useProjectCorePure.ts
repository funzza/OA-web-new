/**
 * 在建项目核心管理纯函数（任务卡 T-0032 / T-0067）
 * 依据旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - 查询/维护模式：Index.vue:446-448（旧仅 query.type，本卡按任务卡修复为路径兜底）
 * - 查询构建：Index.vue:489-512、ProjectDetail.vue:355-378
 * - 状态/省内外：Index.vue:76-87,114-120,215-219
 * - 表单校验：Edit.vue:776-1150、1786-1873；派驻人员手机号：Edit.vue:1812
 * - 产值合计/开累比例：Edit.vue:1391-1414、Detail.vue:2103-2110
 * - 其他项目类别：Edit.vue:1547-1555,1852-1860
 * - 查询缓存：Index.vue:376-396,517-525、projectUtil.js:4-36（projectSearchParams_project${type}）
 */

import { swStorage } from '@/core/storage'
import type { ProjectPersonRow, ProjectPriceChangeRow } from '@/api/project/coreTypes'
import type { ProjectFormModel, ProjectListFilterModel, ProjectNormalizedPage } from '../types'

/** 项目查询/维护模式值（旧 type 1 查询 / 2 维护） */
export type ProjectListMode = '1' | '2'

/** 表单校验结果 */
export interface ProjectFormValidationResult {
  valid: boolean
  message: string
  field?: keyof ProjectFormModel
}

/** 人员/价格校验结果 */
export interface ProjectRowsValidationResult {
  valid: boolean
  message: string
}

/** 项目列表查询参数缓存（旧 Index.vue:291-305 paramData + projectUtil 缓存键） */
export interface ProjectQueryCache {
  projectName?: string
  manager?: string
  engineer?: string
  contractor?: string
  isProvince?: string
  areaName?: string
  bidDate?: string
  projectState?: string
  startTime?: string
  endTime?: string
  pageNo?: number
  pageSize?: number
  projectCates?: string
}

/** 创建项目列表默认筛选参数（旧 Index.vue:291-305 paramData） */
export function createProjectListFilter(): ProjectListFilterModel {
  return {
    projectName: '',
    manager: '',
    engineer: '',
    contractor: '',
    isProvince: '',
    areaName: '',
    bidDate: '',
    projectState: '',
    startTime: '',
    endTime: '',
    pageNo: 1,
    pageSize: 10
  }
}

/** 创建项目登记默认表单（旧 Edit.vue:776-1150 默认值，9 个费用/保证金字段默认 '0'） */
export function createProjectFormModel(): ProjectFormModel {
  return {
    projectId: '',
    projectName: '',
    isProvince: '',
    province: '',
    city: '',
    provinceName: '',
    cityName: '',
    bidDate: '',
    bidPrice: '',
    period: '',
    finalPrice: '',
    qualityRequireName: '',
    qualityRequire: '',
    projectCateName: '',
    projectCate: '',
    manager: '',
    leaderManager: '',
    engineer: '',
    changeManager: '',
    changeLeaderManager: '',
    changeEngineer: '',
    openDate: '',
    finishDate: '',
    projectState: '',
    projectStateName: '',
    developer: '',
    signDate: '',
    projectContents: '',
    address: '',
    contractChange: '',
    importantClause: '',
    contractor: '',
    contractorPhone: '',
    contractSignDate: '',
    contractPrice: '',
    contractPeriod: '',
    humanContractNum: '',
    humanContractChangeNum: '',
    humanContractRemark: '',
    machineContractNum: '',
    machineContractChangeNum: '',
    machineContractRemark: '',
    materialsContractNum: '',
    materialsContractChangeNum: '',
    materialsContractRemark: '',
    otherContractNum: '',
    otherContractChangeNum: '',
    otherContractRemark: '',
    manageRate: '',
    manageFee: '',
    feeAgreement: '',
    qualiManageRate: '0',
    qualiManageFee: '0',
    externalFee: '0',
    paidFee: '0',
    otherInfo: '',
    bidBond: '0',
    performanceDeposit: '0',
    wageDeposit: '0',
    rightsDeposit: '0',
    bankGuarantee: '0',
    projectSeal: '',
    accountStatement: '',
    cyberBank: '',
    projectRemark: '',
    operation: '',
    closeDate: '',
    partnerPrincipal: ''
  }
}

/** 查询/维护模式判定：query 合法值优先，否则 /project/maintain 为 2，其余为 1 */
export function resolveProjectListMode(queryType: unknown, path: string): ProjectListMode {
  const normalizedQuery =
    typeof queryType === 'string'
      ? queryType.trim()
      : typeof queryType === 'number'
        ? String(queryType)
        : ''
  if (normalizedQuery === '2' || normalizedQuery === '1') return normalizedQuery
  const normalizedPath = (path || '').split('?')[0].replace(/\/+$/, '').toLowerCase()
  return normalizedPath.endsWith('/project/maintain') ? '2' : '1'
}

/** 日期值归一为 yyyy-MM-dd */
export function formatDateValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear()
    const month = String(value.getMonth() + 1).padStart(2, '0')
    const day = String(value.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  const text = String(value).trim()
  const matched = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (matched) return `${matched[1]}-${matched[2].padStart(2, '0')}-${matched[3].padStart(2, '0')}`
  return text
}

/** 日期值归一为 yyyy-MM（产值月份） */
export function formatMonthValue(value: unknown): string {
  const date = formatDateValue(value)
  return date.length >= 7 ? date.slice(0, 7) : date
}

/** 构建项目列表查询参数（旧 Index.vue:489-512） */
export function buildProjectListQuery(
  filter: ProjectListFilterModel,
  selectedCateValues: Array<string | number> = []
): ProjectQueryCache {
  return {
    ...filter,
    pageNo: Number(filter.pageNo) || 1,
    pageSize: Number(filter.pageSize) || 10,
    projectCates: selectedCateValues.map((item) => String(item)).join(','),
    bidDate: String(filter.bidDate || '').replace(/年/g, ''),
    startTime: formatDateValue(filter.startTime),
    endTime: formatDateValue(filter.endTime)
  }
}

/** 工程状态名称 */
export function getProjectStateName(state: unknown): string {
  const value = String(state ?? '')
  if (value === '1') return '在建'
  if (value === '2') return '完工'
  if (value === '3') return '竣工'
  return ''
}

/** 省内外名称 */
export function getProvinceScopeLabel(value: unknown): string {
  const text = String(value ?? '')
  if (text === '1') return '省内'
  if (text === '0') return '省外'
  return ''
}

/** 项目归属地拼接 */
export function joinRegionName(provinceName: unknown, cityName: unknown): string {
  return `${provinceName == null ? '' : String(provinceName)}${cityName == null ? '' : String(cityName)}`
}

/** 非负数字校验（空值视为通过，由 required 单独提示） */
export function isPositiveNumber(value: unknown): boolean {
  if (value === null || value === undefined || String(value).trim() === '') return true
  const num = Number(value)
  return Number.isFinite(num) && num >= 0
}

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || String(value).trim() === ''
}

/** 项目登记表单校验（顺序与旧 Edit.vue 模板字段顺序一致） */
export function validateProjectForm(form: ProjectFormModel): ProjectFormValidationResult {
  const required: Array<[keyof ProjectFormModel, string]> = [
    ['projectName', '项目名称不能为空'],
    ['province', '省不能为空'],
    ['city', '市不能为空'],
    ['bidDate', '中标日期不能为空'],
    ['period', '合同工期不能为空'],
    ['qualityRequire', '质量要求不能为空'],
    ['projectCate', '项目类别不能为空'],
    ['manager', '投标项目经理不能为空'],
    ['engineer', '投标项目总工不能为空'],
    ['openDate', '开工日期不能为空'],
    ['projectState', '工程状态不能为空'],
    ['developer', '发包人不能为空'],
    ['projectContents', '工程主要内容不能为空'],
    ['contractor', '承包责任人不能为空'],
    ['contractorPhone', '承包人联系电话不能为空'],
    ['contractPeriod', '承包合同工期不能为空']
  ]
  for (const [field, message] of required) {
    if (isEmpty(form[field])) return { valid: false, message, field }
  }
  const positiveFields: Array<[keyof ProjectFormModel, string, string]> = [
    ['bidPrice', '中标价格不能为空', '中标价格不可为负'],
    ['contractPrice', '承包合同总价不能为空', '承包合同总价不可为负']
  ]
  for (const [field, requiredMessage, positiveMessage] of positiveFields) {
    if (isEmpty(form[field])) return { valid: false, message: requiredMessage, field }
    if (!isPositiveNumber(form[field])) return { valid: false, message: positiveMessage, field }
  }
  return { valid: true, message: '' }
}

/** 派驻管理人员校验（旧 Edit.vue:1807-1833、1812） */
export function validateProjectPersonRows(rows: ProjectPersonRow[]): ProjectRowsValidationResult {
  const phoneReg =
    /^((\+?[0-9]{1,4})|(\(\+86\)))?(13[0-9]|14[57]|15[012356789]|17[03678]|18[0-9])\d{8}$/
  for (const row of rows) {
    if (isEmpty(row.personName)) return { valid: false, message: '请填写派驻人员！' }
    if (!isEmpty(row.relaPhone) && !phoneReg.test(String(row.relaPhone))) {
      return { valid: false, message: '公司派驻管理人员的联系电话不正确！' }
    }
  }
  return { valid: true, message: '' }
}

/** 工程变更价格校验（旧 Edit.vue:1839-1850） */
export function validateProjectPriceRows(
  rows: ProjectPriceChangeRow[]
): ProjectRowsValidationResult {
  for (const row of rows) {
    if (isEmpty(row.changeTime) || isEmpty(row.changePrice) || isEmpty(row.changeReason)) {
      return { valid: false, message: '变更时间、变更原因、变更费用请填写完整！' }
    }
  }
  return { valid: true, message: '' }
}

/**
 * 产值/计量/实际支付合计（旧 Edit.vue:1391-1414、Detail.vue:2141-2164）
 * 泛型签名供 Slice B/C 传入严格具名行接口（如 ProjectOutputRow）与键 'output'/'metering'/'realRojectfunds'。
 * Jackson2Object 全局 null->""：显式 raw !== '' && raw != null 非空守卫，严禁裸 Number 把空串误算为 0。
 */
export function sumOutputField<T extends object>(rows: T[], key: keyof T & string): string {
  let sum = 0
  for (const row of rows) {
    const raw = Reflect.get(row, key)
    if (raw !== '' && raw != null) {
      const num = Number(raw)
      if (Number.isFinite(num)) sum += num
    }
  }
  return sum.toFixed(2)
}

/** 开累完成比例（旧 Detail.vue:2107-2110：output/100/bidPrice） */
export function calcOutputPercent(output: unknown, bidPrice: unknown): string {
  const outputNum = Number(output ?? 0)
  const bidPriceNum = Number(bidPrice ?? 0)
  if (!Number.isFinite(outputNum) || !Number.isFinite(bidPriceNum) || bidPriceNum === 0) {
    return '0.00%'
  }
  const percent = outputNum / 100 / bidPriceNum
  return `${Number.isFinite(percent) ? percent.toFixed(2) : '0.00'}%`
}

/** 其他项目类别拆分（旧 Edit.vue:1547-1555、Detail.vue:2365-2373） */
export function splitProjectCate(value: unknown): {
  base: string
  other: string
  isOther: boolean
} {
  const text = value == null ? '' : String(value)
  const index = text.indexOf('|')
  if (index === -1) return { base: text, other: '', isOther: false }
  return { base: text.slice(0, index), other: text.slice(index + 1), isOther: true }
}

/** 其他项目类别回拼（旧 Edit.vue:1852-1860） */
export function composeProjectCate(base: unknown, other: unknown): string {
  const baseText = base == null ? '' : String(base)
  const otherText = other == null ? '' : String(other)
  return otherText ? `${baseText}|${otherText}` : baseText
}

/** 安全读取 unknown 对象的字符串键属性（typeof object 收窄 + in + Reflect.get） */
function readObjectProp(source: unknown, key: string): unknown {
  if (source !== null && typeof source === 'object' && key in source) {
    return Reflect.get(source, key)
  }
  return undefined
}

/**
 * 数值归一：空值/空串回落 coalesce，非有限数回落 dflt（兼容 pageInfo 包装与裸 PageHelper 结构）
 * Jackson2Object 全局 null->""：空串必须显式判掉，严禁 Number("")===0 把空串误算为 0，
 * 也严禁仅用 ??（空串不触发 ??）。
 */
function toFiniteNumber(value: unknown, coalesce: number, dflt: number): number {
  const raw = value === '' || value == null ? coalesce : value
  const num = Number(raw)
  return Number.isFinite(num) ? num : dflt
}

/** 统一分页响应结构（兼容 pageInfo 包装与裸 PageHelper 结构；pageNo 空串/null 显式回落 pageNum） */
export function normalizePageResult<T>(source: unknown): ProjectNormalizedPage<T> {
  const wrapped = readObjectProp(source, 'pageInfo')
  const candidate = wrapped === undefined || wrapped === null ? source : wrapped
  const listValue = readObjectProp(candidate, 'list')
  const list = Array.isArray(listValue) ? (listValue as T[]) : []
  const total = toFiniteNumber(readObjectProp(candidate, 'total'), list.length, 0)
  const pageNoRaw = readObjectProp(candidate, 'pageNo')
  const pageNoValue =
    pageNoRaw === '' || pageNoRaw == null ? readObjectProp(candidate, 'pageNum') : pageNoRaw
  const pageNo = toFiniteNumber(pageNoValue, 1, 1)
  const pageSize = toFiniteNumber(readObjectProp(candidate, 'pageSize'), 10, 10)
  const pages = toFiniteNumber(
    readObjectProp(candidate, 'pages'),
    pageSize > 0 ? Math.ceil(total / pageSize) : 0,
    0
  )
  return { list, total, pageNo, pageSize, pages }
}

/** 读取项目列表查询参数缓存（projectSearchParams_project${type}，按 type 隔离） */
export function readProjectQueryCache(type: string | number): ProjectQueryCache {
  return swStorage.get<ProjectQueryCache>(`projectSearchParams_project${type}`) ?? {}
}

/** 写入项目列表查询参数缓存（合并语义，按 type 隔离，查询/维护模式互不串味） */
export function writeProjectQueryCache(type: string | number, param: ProjectQueryCache): void {
  const key = `projectSearchParams_project${type}`
  const cache = swStorage.get<ProjectQueryCache>(key) ?? {}
  Object.assign(cache, param)
  swStorage.set(key, cache)
}

/** 读取项目列表数据缓存（projectPageData_project${type}） */
export function readProjectPageCache<T>(type: string | number): ProjectNormalizedPage<T> | null {
  return swStorage.get<ProjectNormalizedPage<T>>(`projectPageData_project${type}`)
}

/** 写入项目列表数据缓存 */
export function writeProjectPageCache<T>(
  type: string | number,
  page: ProjectNormalizedPage<T>
): void {
  swStorage.set(`projectPageData_project${type}`, page)
}

/** 合同大类名称（旧 Detail.vue:2585-2593） */
export function getContractBigCategoryName(value: unknown): string {
  const text = String(value ?? '')
  if (text === '1') return '工费'
  if (text === '2') return '材料费'
  if (text === '3') return '机械费'
  if (text === '4') return '其他费'
  return ''
}
