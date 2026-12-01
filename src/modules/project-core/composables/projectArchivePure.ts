/**
 * 项目只读工程档案卡与财务级金额格式化纯函数（T-0108 / D28）
 * 约束：
 * - 严守 Jackson2Object 全局 null -> "" 防御：金额/数值均先判 raw !== '' && raw != null，
 *   严禁裸 Number("") 把空值算作 0；
 * - 千分位 + 固定 2 位小数采用纯字符串算法，跨浏览器与 Node/JSDOM 环境输出完全一致；
 * - 档案卡字段清单 100% 覆盖项目基本信息/投标人员/变更人员/项目内容/承包方/管理费/费用明细/
 *   保证金保函/成本预算/项目说明，只读展示绝不出现红星、输入框或占位符。
 */
import { COST_BUDGET_GROUPS } from '../constants'
import type { ProjectFormModel } from '../types'
import { formatDateValue, getProjectStateName, joinRegionName } from './useProjectCorePure'

export interface FormattedMoneyResult {
  /** 千分位 + 固定 2 位小数展示文案（空值时为空串） */
  display: string
  /** 原始全精度字符串（用于 tooltip 悬浮展示） */
  full: string
  /** 是否空值 */
  isEmpty: boolean
  /** 原值是否包含超过 2 位小数或与格式化文本不同 */
  hasExtraPrecision: boolean
}

export type ProjectStateTone = 'building' | 'completed' | 'finished' | 'neutral'

export interface ProjectArchiveItem {
  label: string
  value: string
  /** 金额全精度 tooltip（仅金额项存在） */
  fullValue?: string
  span?: number
  isMoney?: boolean
  isMultiline?: boolean
  isNum?: boolean
}

export interface ProjectArchiveSection {
  key: string
  title: string
  items: ProjectArchiveItem[]
}

/** 将有限数字格式化为千分位 + 固定 2 位小数（确定性纯函数，不受宿主 locale 差异影响） */
function formatFixedTwoWithCommas(num: number): string {
  const negative = num < 0
  const fixed = Math.abs(num).toFixed(2)
  const [intPart, decPart] = fixed.split('.')
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${negative ? '-' : ''}${grouped}.${decPart}`
}

/**
 * 财务级金额格式化：千分位 + 固定 2 位小数 + 原始全精度保留
 * 空串/null/undefined 返回 isEmpty=true，绝不误转为 0.00
 */
export function formatProjectMoney(value: unknown): FormattedMoneyResult {
  if (value === '' || value === null || value === undefined) {
    return { display: '', full: '', isEmpty: true, hasExtraPrecision: false }
  }
  const raw = String(value).trim()
  if (raw === '') {
    return { display: '', full: '', isEmpty: true, hasExtraPrecision: false }
  }
  const normalized = raw.replace(/,/g, '')
  const num = Number(normalized)
  if (!Number.isFinite(num)) {
    return { display: raw, full: raw, isEmpty: false, hasExtraPrecision: false }
  }
  const display = formatFixedTwoWithCommas(num)
  const plainFixed = num.toFixed(2)
  return {
    display,
    full: raw,
    isEmpty: false,
    hasExtraPrecision: normalized !== plainFixed
  }
}

/** 列表顶部汇总金额格式化（空串/null 兜底 0.00，兼顾 P1-1 空串防御与财务级千分位） */
export function formatProjectSummaryMoney(value: unknown): FormattedMoneyResult {
  const formatted = formatProjectMoney(value)
  if (formatted.isEmpty) {
    return { display: '0.00', full: '0', isEmpty: false, hasExtraPrecision: false }
  }
  return formatted
}

/** 文本值归一（去首尾空白；空值返回空串由视图渲染柔和灰字「未填写」） */
export function normalizeArchiveText(value: unknown): string {
  if (value === '' || value === null || value === undefined) return ''
  return String(value).trim()
}

/** 简化省市行政后缀，用于 Hero 属地胶囊（如「江西省」「抚州市」→「江西·抚州」） */
function trimRegionSuffix(name: string): string {
  return name.replace(/(?:特别行政区|自治区|省|市)$/, '') || name
}

/** 拼接 Hero 属地胶囊文本 */
export function formatRegionCapsule(provinceName: unknown, cityName: unknown): string {
  const province = normalizeArchiveText(provinceName)
  const city = normalizeArchiveText(cityName)
  if (province && city) {
    return `${trimRegionSuffix(province)}·${trimRegionSuffix(city)}`
  }
  return province ? trimRegionSuffix(province) : city ? trimRegionSuffix(city) : ''
}

/** 解析工程状态视觉语义（不依赖 type="success"/"warning"，严守 project-core P1-4 门禁） */
export function resolveProjectStateTone(state: unknown): ProjectStateTone {
  const value = String(state ?? '').trim()
  if (value === '1') return 'building'
  if (value === '2') return 'completed'
  if (value === '3') return 'finished'
  return 'neutral'
}

function moneyItem(label: string, raw: unknown, span?: number): ProjectArchiveItem {
  const formatted = formatProjectMoney(raw)
  return {
    label,
    value: formatted.display,
    fullValue: formatted.isEmpty ? undefined : `${formatted.full} 万元`,
    span,
    isMoney: true,
    isNum: true
  }
}

function textItem(
  label: string,
  raw: unknown,
  options?: { span?: number; isMultiline?: boolean; isNum?: boolean }
): ProjectArchiveItem {
  return {
    label,
    value: normalizeArchiveText(raw),
    span: options?.span,
    isMultiline: options?.isMultiline,
    isNum: options?.isNum
  }
}

/** 组装只读工程档案卡分组定义（3 列 descriptions，全字段无遗漏） */
export function buildProjectArchiveSections(
  form: ProjectFormModel,
  options: { isOtherProject: boolean; otherProjectCate: string }
): ProjectArchiveSection[] {
  const regionFull = joinRegionName(form.provinceName, form.cityName).trim()
  const cateText =
    options.isOtherProject && options.otherProjectCate.trim()
      ? `${normalizeArchiveText(form.projectCateName) || '其他工程'}（${options.otherProjectCate.trim()}）`
      : normalizeArchiveText(form.projectCateName)
  const stateLabel =
    normalizeArchiveText(form.projectStateName) || getProjectStateName(form.projectState)

  const budgetItems: ProjectArchiveItem[] = []
  for (const group of COST_BUDGET_GROUPS) {
    budgetItems.push(
      textItem(`${group.title} · 合同图纸数量`, form[group.numKey], { isNum: true }),
      textItem(`${group.title} · 变更数量`, form[group.changeKey], { isNum: true }),
      textItem(`${group.title} · 备注`, form[group.remarkKey], { isMultiline: true })
    )
  }

  return [
    {
      key: 'base',
      title: '基本信息',
      items: [
        textItem('项目归属地', regionFull),
        textItem('中标日期', formatDateValue(form.bidDate), { isNum: true }),
        moneyItem('中标价格（万元）', form.bidPrice),
        textItem('合同工期', form.period),
        textItem('质量要求', form.qualityRequireName),
        textItem('项目性质 / 技术等级', cateText),
        textItem('开工日期', formatDateValue(form.openDate), { isNum: true }),
        textItem('竣工日期', formatDateValue(form.finishDate), { isNum: true }),
        textItem('工程状态', stateLabel),
        moneyItem('决算价（万元）', form.finalPrice)
      ]
    },
    {
      key: 'team',
      title: '投标与变更人员',
      items: [
        textItem('投标项目经理', form.manager),
        textItem('投标项目总工', form.engineer),
        textItem('变更项目经理', form.changeManager),
        textItem('变更项目总工', form.changeEngineer),
        textItem('投标管理人员', form.leaderManager, { span: 3, isMultiline: true }),
        textItem('变更管理人员', form.changeLeaderManager, { span: 3, isMultiline: true })
      ]
    },
    {
      key: 'content',
      title: '项目内容与承包方信息',
      items: [
        textItem('发包人', form.developer, { span: 2 }),
        textItem('合同签订日期', formatDateValue(form.signDate), { isNum: true }),
        textItem('工程主要内容', form.projectContents, { span: 3, isMultiline: true }),
        textItem('项目归属详细地址', form.address, { span: 3, isMultiline: true }),
        textItem('施工合同变更情况', form.contractChange, { span: 3, isMultiline: true }),
        textItem('项目专用重要条款', form.importantClause, { span: 3, isMultiline: true }),
        textItem('承包责任人', form.contractor),
        textItem('承包人联系电话', form.contractorPhone, { isNum: true }),
        textItem('承包合同签订日期', formatDateValue(form.contractSignDate), { isNum: true }),
        moneyItem('承包合同总价（万元）', form.contractPrice),
        textItem('承包合同工期', form.contractPeriod)
      ]
    },
    {
      key: 'finance',
      title: '管理费、费用明细与保证金 / 保函',
      items: [
        textItem('公司管理费率（不含税金）', form.manageRate, { isNum: true }),
        moneyItem('暂定管理费（万元）', form.manageFee),
        textItem('公司实验母体资质管理费率', form.qualiManageRate, { isNum: true }),
        moneyItem('母体资质管理费（万元）', form.qualiManageFee),
        textItem('办外经证费率', form.externalFee, { isNum: true }),
        moneyItem('应缴外经证费用（万元）', form.paidFee),
        textItem('其他费用说明', form.otherInfo),
        moneyItem('投标保证金（万元）', form.bidBond),
        moneyItem('履约保证金（万元）', form.performanceDeposit),
        moneyItem('农民工工资保证金（万元）', form.wageDeposit),
        textItem('农民工权益保证金', form.rightsDeposit, { isNum: true }),
        textItem('银行保函', form.bankGuarantee, { isNum: true }),
        textItem('管理费收缴约定', form.feeAgreement, { span: 3, isMultiline: true })
      ]
    },
    {
      key: 'budget',
      title: '成本预算',
      items: budgetItems
    },
    {
      key: 'remark',
      title: '项目说明',
      items: [
        textItem('项目设立银行账户情况说明', form.accountStatement, { span: 3, isMultiline: true }),
        textItem('网银开通情况', form.cyberBank, { span: 3, isMultiline: true }),
        textItem('公司配发项目用章', form.projectSeal, { span: 3, isMultiline: true }),
        textItem('项目备注说明', form.projectRemark, { span: 3, isMultiline: true })
      ]
    }
  ]
}
