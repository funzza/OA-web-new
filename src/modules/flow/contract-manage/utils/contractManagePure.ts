/**
 * 合同管理流程公共纯函数（任务卡 T-0099）
 * 覆盖：
 * 1. 8 类自营/合作合同 wfId 识别、流程标题与字典映射；
 * 2. 防 Jackson2Object 全局 null -> "" 的数值解析、金额与中标价占比高精度计算；
 * 3. 电子签章附件反序列化、fileSealList 序列化（防后端 NPE）与提交前用印校验；
 * 4. 签章辅助定位外部 URL http(s) 协议白名单校验。
 */

import { normalizeAllowedExternalUrl } from '@/core/platform/navigation'
import type {
  ContractCategoryDictCode,
  ContractFileSealItem,
  ContractSealInfo,
  ContractSignAttachItem,
  ContractStatsSummaryView,
  ContractWorkflowMeta,
  ProjectContractStats
} from '../types'
import {
  CONTRACT_BIG_CATEGORY_OPTIONS,
  CONTRACT_CHANGE_CATEGORY_OPTIONS,
  CONTRACT_MANAGE_WORKFLOW_LIST,
  CONTRACT_STATE_OPTIONS,
  CONTRACT_YES_NO_OPTIONS
} from '../types'

const CONTRACT_TYPE_LABEL_MAP: Readonly<Record<string, string>> = {
  '1': '工程分包合同',
  '2': '加工承揽合同',
  '3': '采购租赁合同(含运输)',
  '4': '项目其他合同'
}

const CONTRACT_BIG_CATEGORY_DICT_MAP: Readonly<Record<string, ContractCategoryDictCode>> = {
  '1': 'humanContract',
  '2': 'materialContract',
  '3': 'mechanicalContract',
  '4': 'otherContract'
}

/** 手机号校验正则（对齐旧 ContractCachetApplyNew.vue:1383） */
const MOBILE_PHONE_REGEX = /^1[3-9]\d{9}$/

/* ------------------------------------------------------------------ */
/* 一、防 Jackson null -> "" 非空守卫与高精度数值计算                     */
/* ------------------------------------------------------------------ */

/**
 * 显式非空守卫：同时拦截 null / undefined / 空串 ""
 * 防御后端 Jackson2Object 全局将 null 序列化为 "" 导致的 `??` 失效与 `Number("") === 0` 陷阱。
 */
export function hasNonEmptyValue(val: unknown): val is number | string | boolean | object {
  if (val === null || val === undefined) return false
  if (typeof val === 'string') return val.trim() !== ''
  return true
}

/**
 * 将后端/表单数值字段安全解析为有限 number；遇 null / undefined / "" / 非法串返回 null
 * 严禁使用裸 Number(val)（会把 "" 静默变成 0）。
 */
export function parseSafeNumber(val: number | string | null | undefined): number | null {
  if (val === null || val === undefined) return null
  if (typeof val === 'string') {
    const trimmed = val.trim()
    if (!trimmed) return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return Number.isFinite(val) ? val : null
}

/**
 * 将可空数值格式化为界面展示字符串（保留有效数值，空串/null 退回 fallback）
 */
export function formatSafeNumericText(
  val: number | string | null | undefined,
  fallback = '0'
): string {
  const num = parseSafeNumber(val)
  if (num === null) return fallback
  return String(num)
}

/**
 * 去除字符串中全部空白字符（对齐旧 signatoryTrim()）
 */
export function stripAllWhitespace(val: string | null | undefined): string {
  if (!val) return ''
  return val.replace(/\s+/g, '')
}

/**
 * 高精度计算合同金额占中标价百分比（保留 2 位小数，返回 number | null）
 * 对齐旧 ContractCachetApplyNew.vue:1707-1714 语义（part / total * 100），
 * 额外防御 Jackson null -> ""、除零、负数总价与二进制浮点舍入误差。
 */
export function calculateBidPricePercentage(
  partWan: number | string | null | undefined,
  totalWan: number | string | null | undefined
): number | null {
  const partNum = parseSafeNumber(partWan)
  const totalNum = parseSafeNumber(totalWan)
  if (partNum === null || totalNum === null || totalNum <= 0) {
    return null
  }
  const scaledPart = Math.round(partNum * 1_000_000)
  const scaledTotal = Math.round(totalNum * 1_000_000)
  if (scaledTotal <= 0) return null
  const rawPercent = (scaledPart / scaledTotal) * 100
  const rounded = Math.round((rawPercent + Number.EPSILON) * 100) / 100
  return Object.is(rounded, -0) ? 0 : rounded
}

/** 百分比文本展示（空值返回 '--'） */
export function formatPercentageDisplay(val: number | null | undefined, fallback = '--'): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return fallback
  return val.toFixed(2)
}

/**
 * 将后端 ProjectContractStats 转换为视图展示结构（防 null -> "" 导致 NaN/错显）
 */
export function buildContractStatsSummary(
  stats: ProjectContractStats | null | undefined,
  projectPriceWan: number | string | null | undefined
): ContractStatsSummaryView {
  const validCount = parseSafeNumber(stats?.validContractsCount) ?? 0
  const pendingCount = parseSafeNumber(stats?.pendingApprovalContractsCount) ?? 0
  const validPct = calculateBidPricePercentage(stats?.validContractsTotalAmount, projectPriceWan)
  const pendingPct = calculateBidPricePercentage(
    stats?.pendingApprovalContractsTotalAmount,
    projectPriceWan
  )

  return {
    validContractsCount: Math.max(0, Math.trunc(validCount)),
    validContractsTotalAmount: formatSafeNumericText(stats?.validContractsTotalAmount, '0'),
    validContractsTotalAmountPercentage: formatPercentageDisplay(validPct),
    validContractTotalAmountMaterial: formatSafeNumericText(
      stats?.validContractTotalAmountMaterial,
      '0'
    ),
    validContractTotalAmountLabor: formatSafeNumericText(stats?.validContractTotalAmountLabor, '0'),
    validContractTotalAmountMachine: formatSafeNumericText(
      stats?.validContractTotalAmountMachine,
      '0'
    ),
    validContractTotalAmountOther: formatSafeNumericText(stats?.validContractTotalAmountOther, '0'),
    pendingApprovalContractsCount: Math.max(0, Math.trunc(pendingCount)),
    pendingApprovalContractsTotalAmount: formatSafeNumericText(
      stats?.pendingApprovalContractsTotalAmount,
      '0'
    ),
    pendingApprovalContractsTotalAmountPercentage: formatPercentageDisplay(pendingPct),
    pendingApprovalContractTotalAmountMaterial: formatSafeNumericText(
      stats?.pendingApprovalContractTotalAmountMaterial,
      '0'
    ),
    pendingApprovalContractTotalAmountLabor: formatSafeNumericText(
      stats?.pendingApprovalContractTotalAmountLabor,
      '0'
    ),
    pendingApprovalContractTotalAmountMachine: formatSafeNumericText(
      stats?.pendingApprovalContractTotalAmountMachine,
      '0'
    ),
    pendingApprovalContractTotalAmountOther: formatSafeNumericText(
      stats?.pendingApprovalContractTotalAmountOther,
      '0'
    )
  }
}

/** 工程造价（万元）达到五位数阈值（>= 10000）提示判定（旧 ContractCachetApplyNew.vue:879） */
export function isProjectPriceWarningTriggered(val: number | string | null | undefined): boolean {
  const num = parseSafeNumber(val)
  return num !== null && num >= 10000
}

/** 签约方负责人手机号合法性校验（旧 ContractCachetApplyNew.vue:1383） */
export function isValidMobilePhone(phone: string | null | undefined): boolean {
  if (!phone) return false
  return MOBILE_PHONE_REGEX.test(phone.trim())
}

/* ------------------------------------------------------------------ */
/* 二、8 类自营/合作合同 wfId 识别、字典映射与标题生成                    */
/* ------------------------------------------------------------------ */

/** 按 64 位雪花 wfId（string | number）精确匹配 8 类自营/合作合同流程元数据 */
export function findContractWorkflowByWfId(
  wfId: number | string | null | undefined
): ContractWorkflowMeta | null {
  if (!hasNonEmptyValue(wfId)) return null
  const normalized = String(wfId).trim()
  return CONTRACT_MANAGE_WORKFLOW_LIST.find((item) => item.wfId === normalized) ?? null
}

/** 判断指定 wfId 是否属于 8 类在用合同管理流程 */
export function isContractManageWfId(wfId: number | string | null | undefined): boolean {
  return findContractWorkflowByWfId(wfId) !== null
}

/**
 * 解析合同用章流程的合同类型名称与自营/合作模式标签
 * 优先级：
 * 1. 显式传入的路由 query.type / query.isCooperation 优先按旧页面语义解析；
 * 2. 缺失任一项时（如从 SignRecord / ContractArchive 仅携带 wfInstId 跳转），自动按 wfId 反查 8 类合同元数据补齐。
 */
export function resolveContractWorkflowMeta(params: {
  wfId?: number | string | null
  type?: number | string | null
  isCooperation?: number | string | null
}): {
  typeLabel: string
  modeLabel: string
  wfName: string
  contractTypeCode: string
  isCooperation: string
} {
  const matched = findContractWorkflowByWfId(params.wfId)

  const rawType = hasNonEmptyValue(params.type)
    ? String(params.type).trim()
    : (matched?.contractTypeCode ?? '')
  const typeLabel = CONTRACT_TYPE_LABEL_MAP[rawType] ?? matched?.typeLabel ?? ''

  const rawCoop = hasNonEmptyValue(params.isCooperation)
    ? String(params.isCooperation).trim()
    : (matched?.isCooperation ?? '')
  const modeLabel =
    rawCoop === '1'
      ? '(自营项目)'
      : rawCoop !== ''
        ? '(合作项目)'
        : (matched?.modeLabel ?? '(合作项目)')

  return {
    typeLabel,
    modeLabel,
    wfName: `${typeLabel}${modeLabel}`,
    contractTypeCode: rawType,
    isCooperation: rawCoop
  }
}

/** 按成本及费用归集编码返回合同类别字典 keyCode */
export function getContractBigCategoryDictCode(
  bigCategory: number | string | null | undefined
): ContractCategoryDictCode | '' {
  if (!hasNonEmptyValue(bigCategory)) return ''
  return CONTRACT_BIG_CATEGORY_DICT_MAP[String(bigCategory).trim()] ?? ''
}

/** 成本及费用归集展示文本（修复旧 ContractCachetApplyNew.vue:1230 `valu` 拼写失误致“其他费”丢失） */
export function getContractBigCategoryLabel(val: number | string | null | undefined): string {
  if (!hasNonEmptyValue(val)) return ''
  const code = String(val).trim()
  return CONTRACT_BIG_CATEGORY_OPTIONS.find((item) => item.value === code)?.label ?? ''
}

/** 合同执行状态展示文本 */
export function getContractStateLabel(val: number | string | null | undefined): string {
  if (!hasNonEmptyValue(val)) return ''
  const code = String(val).trim()
  return CONTRACT_STATE_OPTIONS.find((item) => item.value === code)?.label ?? ''
}

/** 是/否展示文本（isProject / isContractModel / numTentative） */
export function getYesNoLabel(val: number | string | null | undefined): string {
  if (!hasNonEmptyValue(val)) return ''
  const code = String(val).trim()
  return CONTRACT_YES_NO_OPTIONS.find((item) => item.value === code)?.label ?? ''
}

/** 合同变更类别展示文本（1 变更 / 2 解除 / 3 中止） */
export function getChangeCategoryLabel(val: number | string | null | undefined): string {
  if (!hasNonEmptyValue(val)) return ''
  const code = String(val).trim()
  return CONTRACT_CHANGE_CATEGORY_OPTIONS.find((item) => item.value === code)?.label ?? ''
}

/**
 * 生成合同用章申报审批备案新版流程标题
 * 对齐旧 ContractCachetApplyNew.vue:925-933
 */
export function buildContractCachetNewTitle(params: {
  userName?: string | null
  isProject?: number | string | null
  projectName?: string | null
  typeLabel?: string | null
  modeLabel?: string | null
  signatory?: string | null
}): string {
  const userName = params.userName ?? ''
  const typeLabel = params.typeLabel ?? ''
  const modeLabel = params.modeLabel ?? ''
  const signatory = params.signatory ?? ''
  const isProject = hasNonEmptyValue(params.isProject) && String(params.isProject).trim() === '1'

  if (isProject) {
    const projectName = params.projectName ?? ''
    return `${userName}_${projectName}${typeLabel}${modeLabel}_合同用章申报审批备案_${signatory}`
  }
  return `${userName}_${typeLabel}${modeLabel}_合同用章申报审批备案_${signatory}`
}

/**
 * 生成合同变更流程标题
 * 对齐旧 AlterationOfContract.vue:504-516
 */
export function buildContractChangeTitle(params: {
  applyManName?: string | null
  projectName?: string | null
  changeCategory?: number | string | null
}): string {
  const applyManName = params.applyManName ?? ''
  const projectName = params.projectName ?? ''
  const categoryName = getChangeCategoryLabel(params.changeCategory)
  return `${applyManName}_${projectName}_合同${categoryName}_申请`
}

/* ------------------------------------------------------------------ */
/* 三、电子签章附件反序列化、fileSealList 序列化与 URL 协议白名单          */
/* ------------------------------------------------------------------ */

/** 归一化印章数组（防 Jackson null -> "" 导致 .length 异常） */
function normalizeSealList(rawSeals: ContractSealInfo[] | null | undefined): ContractSealInfo[] {
  if (!Array.isArray(rawSeals)) return []
  return rawSeals.filter((seal) => seal !== null && typeof seal === 'object')
}

/**
 * 反序列化详情返回的附件列表为前端电子签章附件模型
 * 统一守卫空数组、corporateSeal 布尔化、sealList 数组化以及 positioned/signed 兼容归一。
 */
export function deserializeContractSignAttachList(
  rawList: ContractSignAttachItem[] | null | undefined
): ContractSignAttachItem[] {
  if (!Array.isArray(rawList)) return []
  return rawList
    .filter((item) => item !== null && typeof item === 'object')
    .map((item) => {
      const sealList = normalizeSealList(item.sealList)
      const positioned = hasNonEmptyValue(item.positioned)
        ? item.positioned
        : hasNonEmptyValue(item.signed)
          ? item.signed
          : undefined
      return {
        ...item,
        fileId: hasNonEmptyValue(item.fileId) ? item.fileId : (item.attachId ?? ''),
        fileName: item.fileName ?? '',
        sealList,
        corporateSeal: item.corporateSeal === true,
        disableSignStatus:
          typeof item.disableSignStatus === 'boolean' ? item.disableSignStatus : false,
        positioned
      }
    })
}

/**
 * 将前端附件列表序列化为后端 save/submit 必需的 `fileSealList`
 * 规则：
 * - 始终返回数组（严禁返回 null/undefined，防止 StmPccRecordServiceImpl / ProjectContractChangeServiceImpl NPE）；
 * - 电子签章全局未启用时返回 `[]`（对齐旧 ContractCachetApplyNew.vue:1353 & AlterationOfContract.vue:842）；
 * - 附件标记为 `disableSignStatus = true`（无需盖章）时，sealIdList 强制清空且 corporateSeal 置 false。
 */
export function serializeContractFileSealList(
  attachs: ContractSignAttachItem[] | null | undefined,
  settingEnableStatus: boolean
): ContractFileSealItem[] {
  if (!settingEnableStatus || !Array.isArray(attachs) || attachs.length === 0) {
    return []
  }

  return attachs
    .filter((attach) => hasNonEmptyValue(attach.fileId))
    .map((attach) => {
      const isDisabled = attach.disableSignStatus === true
      const sealIdList = isDisabled
        ? []
        : normalizeSealList(attach.sealList)
            .map((seal) => seal.seqId)
            .filter((seqId): seqId is number | string => hasNonEmptyValue(seqId))

      return {
        fileId: attach.fileId,
        corporateSeal: isDisabled ? false : Boolean(attach.corporateSeal),
        sealIdList
      }
    })
}

/**
 * 提交前校验附件电子用印配置（对齐旧 ContractCachetApplyNew.vue:1397-1408）
 * 通过返回 null，不通过返回明确中文提示。
 */
export function validateContractSignAttachList(
  attachs: ContractSignAttachItem[] | null | undefined,
  settingEnableStatus: boolean
): string | null {
  if (!settingEnableStatus || !Array.isArray(attachs) || attachs.length === 0) {
    return null
  }
  const hasMissingSeal = attachs.some(
    (attach) => attach.disableSignStatus !== true && normalizeSealList(attach.sealList).length === 0
  )
  return hasMissingSeal ? '盖章文件需选择用印！' : null
}

/**
 * 校验签章辅助定位外部 URL：仅放行 http:// 与 https:// 协议，拒绝 javascript:/data:/file:/mailto:/tel:
 */
export function normalizeSealPositionUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!/^https?:\/\//i.test(trimmed)) return null
  return normalizeAllowedExternalUrl(trimmed)
}
