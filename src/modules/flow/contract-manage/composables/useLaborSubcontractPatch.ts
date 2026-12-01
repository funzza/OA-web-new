/**
 * 劳务分包合同表单补丁归一化与章节待填项进度计算辅助模块（任务卡 T-0100）
 * 独立封装非数组标量/枚举字段 null/undefined 归一与按实际变更键清除校验错误，
 * 以及 5 个核心业务章节的待填项计数逻辑，保持主表单编排 Composable 精简高内聚。
 */
import type {
  LaborSubcontractFormState,
  LaborSubcontractPayMethod,
  LaborSubcontractPriceMode,
  LaborSubcontractQualityLevel
} from '@/api/flow/contract-manage/labor-subcontract-types'
import type { FlowSectionPendingMap, FlowSectionStatusMap } from '@/flow/types'

export type LaborStringKey = {
  [K in keyof LaborSubcontractFormState]: LaborSubcontractFormState[K] extends string ? K : never
}[keyof LaborSubcontractFormState]

type ArrayFormKey =
  | 'itemsLwjjqd'
  | 'itemsJftgclqd'
  | 'itemsJfdbclqd'
  | 'itemsJftgjxsbqd'
  | 'itemsYftrzyryb'
  | 'attaches'

type EnumFormKey = 'htjk' | 'jgyszlpd' | 'jgyspdzl' | 'zffs'

const ARRAY_FORM_KEYS: ReadonlyArray<keyof LaborSubcontractFormState> = [
  'itemsLwjjqd',
  'itemsJftgclqd',
  'itemsJfdbclqd',
  'itemsJftgjxsbqd',
  'itemsYftrzyryb',
  'attaches'
]

type SplitSpace<S extends string> = S extends `${infer H} ${infer T}` ? H | SplitSpace<T> : S

function reqKeys<S extends string>(
  spec: SplitSpace<S> extends LaborStringKey ? S : never
): ReadonlyArray<LaborStringKey> {
  return spec.split(' ') as LaborStringKey[]
}

const BASE_REQ_KEYS = reqKeys('xmqc htjf htyf gcmc gcdd lwfbzymc lwfbzhfw lwfbsgbw lwfbnr')
const PRICE_REQ_KEYS = reqKeys('zzssl zdhtzj htqsrq htzzrq')
const MGMT_REQ_KEYS = reqKeys('qxzrq yqjgwyj lsjrgdj htydfwwshclj cldsshpcj yfgjsbbzwyj')
const SETTLE_REQ_KEYS = reqKeys('myzqjsrq zgzfbl yfycqcwyj qrwglwsljjjxq bhtqddd')
const PARTIES_REQ_KEYS = reqKeys(
  'htjf jffddbr jfnsrsbh jfyhlb jfkhyh jfkhhhh jfkhhzh jffrzsd jftxdz jfyzbm jflxdh htyf yffddbr yfnsrsbh yfyhlb yfkhyh yfkhhzh yffrzsd yftxdz yflxdh'
)

export function safeTrim(val: string | number | null | undefined): string {
  return val == null ? '' : String(val).trim()
}

function isArrayFormKey(key: keyof LaborSubcontractFormState): key is ArrayFormKey {
  return ARRAY_FORM_KEYS.includes(key)
}

function isEnumFormKey(key: keyof LaborSubcontractFormState): key is EnumFormKey {
  return key === 'htjk' || key === 'jgyszlpd' || key === 'jgyspdzl' || key === 'zffs'
}

function applyArrayPatch<K extends ArrayFormKey>(
  target: LaborSubcontractFormState,
  patch: Partial<LaborSubcontractFormState>,
  key: K
): boolean {
  const nextVal = patch[key]
  if (nextVal === undefined || nextVal === null || nextVal === target[key]) return false
  target[key] = nextVal
  return true
}

function applyEnumPatch(
  target: LaborSubcontractFormState,
  patch: Partial<LaborSubcontractFormState>,
  key: EnumFormKey
): boolean {
  if (key === 'htjk') {
    const raw = patch.htjk
    const next: LaborSubcontractPriceMode = raw === '0' || raw === '1' || raw === '2' ? raw : ''
    if (next === target.htjk) return false
    target.htjk = next
    return true
  }
  if (key === 'zffs') {
    const raw = patch.zffs
    const next: LaborSubcontractPayMethod =
      raw === '0' || raw === '1' || raw === '2' || raw === '3' || raw === '4' ? raw : ''
    if (next === target.zffs) return false
    target.zffs = next
    return true
  }
  const raw = patch[key]
  const next: LaborSubcontractQualityLevel = raw === '0' || raw === '1' ? raw : ''
  if (next === target[key]) return false
  target[key] = next
  return true
}

/** 安全合入表单补丁（非数组字段 null/undefined 归一为空串），并返回实际值发生变化的字段键集合 */
export function applyLaborFormPatch(
  target: LaborSubcontractFormState,
  patch: Partial<LaborSubcontractFormState>
): Array<keyof LaborSubcontractFormState> {
  const changedKeys: Array<keyof LaborSubcontractFormState> = []
  for (const rawKey of Object.keys(patch)) {
    if (!(rawKey in target)) continue
    const key = rawKey as keyof LaborSubcontractFormState
    if (isArrayFormKey(key)) {
      if (applyArrayPatch(target, patch, key)) changedKeys.push(key)
      continue
    }
    if (isEnumFormKey(key)) {
      if (applyEnumPatch(target, patch, key)) changedKeys.push(key)
      continue
    }
    const rawVal: string | number | null | undefined = patch[key]
    const nextStr = rawVal == null ? '' : String(rawVal)
    if (nextStr !== target[key]) {
      target[key] = nextStr
      changedKeys.push(key)
    }
  }
  return changedKeys
}

function countMissingKeys(
  form: LaborSubcontractFormState,
  keys: ReadonlyArray<LaborStringKey>
): number {
  let missing = 0
  for (const key of keys) {
    if (!safeTrim(form[key])) missing += 1
  }
  return missing
}

export interface LaborSectionProgress {
  status: FlowSectionStatusMap
  pendingCounts: FlowSectionPendingMap
  totalRequired: number
  filledRequired: number
  totalPending: number
}

/** 计算劳务分包合同 7 章节完成态、各节待填计数与总必填进度 */
export function computeLaborSectionProgress(form: LaborSubcontractFormState): LaborSectionProgress {
  const basePending = countMissingKeys(form, BASE_REQ_KEYS)
  let pricePending = countMissingKeys(form, PRICE_REQ_KEYS)
  if (!form.htjk || (form.htjk === '2' && !safeTrim(form.htjkName))) pricePending += 1

  let mgmtPending = countMissingKeys(form, MGMT_REQ_KEYS)
  if (!form.jgyszlpd) mgmtPending += 1
  if (!form.jgyspdzl) mgmtPending += 1

  let settlePending = countMissingKeys(form, SETTLE_REQ_KEYS)
  if (!form.zffs || (form.zffs === '4' && !safeTrim(form.zffsName))) settlePending += 1

  const partiesPending = countMissingKeys(form, PARTIES_REQ_KEYS)

  const totalRequired =
    BASE_REQ_KEYS.length +
    (PRICE_REQ_KEYS.length + 1) +
    (MGMT_REQ_KEYS.length + 2) +
    (SETTLE_REQ_KEYS.length + 1) +
    PARTIES_REQ_KEYS.length
  const totalPending = basePending + pricePending + mgmtPending + settlePending + partiesPending
  const filledRequired = Math.max(0, totalRequired - totalPending)

  return {
    status: {
      'section-base': basePending === 0 ? 'done' : 'todo',
      'section-price-period': pricePending === 0 ? 'done' : 'todo',
      'section-management': mgmtPending === 0 ? 'done' : 'todo',
      'section-deposit-settlement': settlePending === 0 ? 'done' : 'todo',
      'section-parties': partiesPending === 0 ? 'done' : 'todo',
      'section-schedules': 'optional',
      'section-attachments': 'optional'
    },
    pendingCounts: {
      'section-base': basePending,
      'section-price-period': pricePending,
      'section-management': mgmtPending,
      'section-deposit-settlement': settlePending,
      'section-parties': partiesPending,
      'section-schedules': 0,
      'section-attachments': 0
    },
    totalRequired,
    filledRequired,
    totalPending
  }
}
