/**
 * 车辆管理与企业资质管理模块纯函数 —— 油费报销与企业资质域（任务卡 T-0025 / T-0066 §3.2）
 * 全部为无副作用纯函数，供视图与组件复用，便于单测
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/car/fuelbills_bxdj/FuelbillsRegist.vue（校验规则/ruleTexts/提交组装）
 * - src/views/car/fuelbills_bxcx/FuelbillsSearch.vue（查询/导出参数）
 * - src/views/qualInfo/Index.vue（formtTreeData 树归一/表单校验/上级归算）
 * - src/common/js/utils/validator.js:49,54,84-100,357-412（is_positive/max_length/规则顺序）
 * 说明：因 D18 单文件 400 行门禁，与 carQualPure.ts（车辆域）拆分；
 * 公共日期助手、空值判断与序号助手复用 carQualPure.ts
 * T-0066：收敛全部伪类型/强转；资质上级 ID 补齐 Jackson null -> '' 空串防御
 */

import type {
  OilExpenseExportParams,
  OilExpensePageParams,
  OilExpenseSubmitItem,
  QualInfoItem,
  QualSavePayload,
  QualTreeNode
} from '@/api/car-qual/types'
import { isEmptyText, normalizeDateParam } from './carQualPure'
import type { FuelExpenseFormModel, QualFormModel } from '../types'
import { QUAL_ROOT_ID, QUAL_ROOT_TITLE } from '../types'

/** 表单校验结果 */
export interface FieldCheckResult {
  valid: boolean
  message: string
}

/** 资质保存/修改表单入参（aptitudeId 仅编辑态回传） */
type QualFormInput = Pick<QualFormModel, 'aptitudeName' | 'aptitudeType' | 'sort'> & {
  aptitudeId?: number | string
}

/* ------------------------------------------------------------------ */
/* 一、车辆油费报销登记与查询                                            */
/* ------------------------------------------------------------------ */

/** 旧 is_positive 正则（validator.js:54） */
const LEGACY_POSITIVE_REGEX = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/** 旧 is_positive 语义（validator.js:84-86）：正则通过，或与 0 宽松相等 */
function isPositiveValue(value: string | number | null | undefined): boolean {
  const text = value === null || value === undefined ? '' : String(value)
  if (LEGACY_POSITIVE_REGEX.test(text)) return true
  return text.trim() !== '' && Number(text) === 0
}

/** 正数金额校验（规则顺序 required|is_positive|max_length(16)，取首条失败文案） */
function validatePositiveAmount(
  value: string | number | null | undefined,
  label: string
): FieldCheckResult {
  if (isEmptyText(value)) return { valid: false, message: `${label}不能为空` }
  if (!isPositiveValue(value)) return { valid: false, message: `${label}必须为有效数字` }
  if (String(value).length > 16) return { valid: false, message: `${label}超出范围` }
  return { valid: true, message: '' }
}

/** 油费报销登记表单校验（规则与文案对齐旧 FuelbillsRegist.vue:71-108 的 ruleTexts） */
export function validateFuelExpenseForm(form: FuelExpenseFormModel): FieldCheckResult {
  if (isEmptyText(form.carNo)) return { valid: false, message: '车牌号不能为空' }
  if (isEmptyText(form.staffId)) return { valid: false, message: '报销人不能为空' }
  const balanceCheck = validatePositiveAmount(form.balance, '余额')
  if (!balanceCheck.valid) return balanceCheck
  const amountCheck = validatePositiveAmount(form.amount, '报销金额')
  if (!amountCheck.valid) return amountCheck
  if (isEmptyText(form.regDate)) return { valid: false, message: '登记日期不能为空' }
  return { valid: true, message: '' }
}

/** 油费报销登记提交载荷（regDate 归一为 yyyy-MM-dd，对齐旧 FuelbillsRegist.vue:268-273） */
export function buildFuelExpenseSubmitPayload(form: FuelExpenseFormModel): OilExpenseSubmitItem {
  return {
    carNo: form.carNo,
    staffId: form.staffId,
    balance: form.balance,
    amount: form.amount,
    regDate: normalizeDateParam(form.regDate)
  }
}

/** 登记页列表参数（四项筛选恒传空串，对齐旧 FuelbillsRegist.vue:215-222） */
export function buildOilExpenseQuery(
  search: { carNo?: string; staffName?: string; beginTime?: string; endTime?: string },
  page: { pageNum: number; pageSize: number }
): OilExpensePageParams {
  return {
    carNo: search.carNo ?? '',
    staffName: search.staffName ?? '',
    beginTime: normalizeDateParam(search.beginTime),
    endTime: normalizeDateParam(search.endTime),
    pageNum: page.pageNum,
    pageSize: page.pageSize
  }
}

/** 查询页导出参数（对齐旧 FuelbillsSearch.vue:187 URL 参数名） */
export function buildOilExpenseExportParams(search: {
  carNo?: string
  staffName?: string
  beginTime?: string
  endTime?: string
}): OilExpenseExportParams {
  return {
    carNo: search.carNo ?? '',
    staffName: search.staffName ?? '',
    beginTime: normalizeDateParam(search.beginTime),
    endTime: normalizeDateParam(search.endTime)
  }
}

/* ------------------------------------------------------------------ */
/* 二、企业资质信息管理                                                  */
/* ------------------------------------------------------------------ */

/** 递归归一资质树（复刻旧 qualInfo/Index.vue:79-89 的 formtTreeData） */
export function formatQualTree(
  list: QualInfoItem[] | undefined | null,
  expanded: boolean
): QualTreeNode[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => {
    const children = Array.isArray(item.subAptitudes) ? item.subAptitudes : []
    return {
      ...item,
      title: String(item.aptitudeName ?? ''),
      children: formatQualTree(children, expanded),
      expanded: expanded === true
    }
  })
}

/** 挂载虚拟根「资质信息」（复刻旧 qualInfo/Index.vue:149-155 的 infoList[0]） */
export function formatQualTreeWithRoot(
  list: QualInfoItem[] | undefined | null,
  expanded: boolean
): QualTreeNode[] {
  return [
    {
      aptitudeId: QUAL_ROOT_ID,
      aptitudeName: QUAL_ROOT_TITLE,
      title: QUAL_ROOT_TITLE,
      children: formatQualTree(list, expanded),
      expanded: true
    }
  ]
}

/** 是否真实资质节点（虚拟根 aptitudeId 为 '0'，对齐旧 qualInfo/Index.vue:317） */
export function isRealQualNode(node: QualTreeNode | null | undefined): boolean {
  return Boolean(node?.aptitudeId) && Number(node?.aptitudeId) > 0
}

/** 是否可删除（无子级；对齐旧 qualInfo/Index.vue:239-242 的前置拦截） */
export function canRemoveQualNode(node: QualTreeNode | null | undefined): boolean {
  const children = node?.children
  return !(Array.isArray(children) && children.length > 0)
}

/** 资质表单校验（规则顺序与文案对齐旧 qualInfo/Index.vue:108-134） */
export function validateQualForm(form: QualFormModel): FieldCheckResult {
  if (isEmptyText(form.aptitudeName)) return { valid: false, message: '资质名称不能为空' }
  if (isEmptyText(form.aptitudeType)) return { valid: false, message: '资质类型不能为空' }
  if (isEmptyText(form.sort)) return { valid: false, message: '排序不能为空' }
  return { valid: true, message: '' }
}

/**
 * 上级资质 ID 归算（Jackson2Object 全局把 null 序列化为 ''，空串不会触发 `??`）
 * 空串 / null / undefined 一律归算为顶级 0，严防把空上级 ID 原样下发后端
 * （T-0066 返工项 3：导出供 QualInfoView 树点击刷新子级复用）
 */
export function resolveUpAptitudeId(
  aptitudeId: number | string | null | undefined
): number | string {
  return aptitudeId !== '' && aptitudeId != null ? aptitudeId : 0
}

/**
 * 资质保存载荷（复刻旧 qualInfo/Index.vue:266-282）
 * 顶级新增 upAptitudeId 固定 0；子级新增取选中节点 aptitudeId（空值归算为 0）
 */
export function buildQualSavePayload(
  form: QualFormInput,
  ctx: { addType: 'top' | 'sub'; selectedMenu?: Pick<QualTreeNode, 'aptitudeId'> | null }
): QualSavePayload {
  const payload: QualSavePayload = {
    aptitudeName: form.aptitudeName,
    aptitudeType: form.aptitudeType,
    sort: form.sort
  }
  payload.upAptitudeId =
    ctx.addType === 'top' ? 0 : resolveUpAptitudeId(ctx.selectedMenu?.aptitudeId)
  return payload
}

/** 资质修改载荷（旧编辑态不回传 upAptitudeId，qualInfo/Index.vue:266-269） */
export function buildQualUpdatePayload(form: QualFormInput): QualSavePayload {
  return {
    aptitudeId: form.aptitudeId,
    aptitudeName: form.aptitudeName,
    aptitudeType: form.aptitudeType,
    sort: form.sort
  }
}
