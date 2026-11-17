/**
 * 绩效 V2 部门最终评定 —— 目标列表解析与共享投影（T-0039）
 *
 * 对照旧 `finalRatingModel.js`（只读参照基准，524 行）等价改写
 * （TypeScript；详情解析自本文件拆出至 finalRatingDraftModel.ts 以满足 400
 * 行门禁）。逐行 fail-closed 校验，任何畸形响应拒绝落视图。
 * 口径适配（核对表五-8）：旧函数读 envelope.data，新 api 层已解包
 * Result.data，本模块直接接收 data 载荷。
 * 版本来源铁律（backend §5.6）：deptPeriod.version 是 PUT 草稿与 POST 提交的
 * expectedVersion 唯一来源；currentDraft.draftVersion 是提交 draftVersion
 * 唯一来源。客户端绝不计算/提交平均分、投票、建议等级、streak 或系数。
 * 旧死导出 saveBodyHasDerivedField/submitBodyHasDerivedField/OFFICIAL_STATUS
 * 不迁移（全仓库无引用方，核对表六-1~3）。
 */
import type { FinalTargetsData } from '@/api/performance-v2-eval'

/** 部门周期身份投影（expectedVersion 唯一来源载体） */
export interface FinalDeptPeriodProjection {
  id: number | null
  version: number
}

/** 草稿根投影 */
export interface FinalDraftRootProjection {
  exists: boolean
  status: string
  id: number | null
}

/** 草稿完整性投影（缺省回退按 levelCode/comment 布尔） */
export interface FinalCompletenessProjection {
  levelComplete: boolean
  commentComplete: boolean
}

/** 目标行当前草稿投影（列表行，带服务端 completeness） */
export interface FinalTargetCurrentDraft {
  draftVersion: number
  completeness: FinalCompletenessProjection
  levelCode: string | null
  comment: string | null
  updatedAt: string | null
}

/** 正式结果投影 */
export interface FinalOfficialResultProjection {
  exists: boolean
  status: string
  deptResultVersion: number | null
  levelCode: string | null
  comment: string | null
  effectiveAt: string | null
}

/** 写窗口投影（缺省全关） */
export interface FinalWriteWindowProjection {
  saveLegal: boolean
  submitLegal: boolean
  blockedReason: string | null
}

/** 目标列表行（解析归一化产物） */
export interface FinalTargetItem {
  orgId: number
  orgName: string
  deptPeriod: FinalDeptPeriodProjection
  stageState: string
  draftRoot: FinalDraftRootProjection
  currentDraft: FinalTargetCurrentDraft | null
  officialResult: FinalOfficialResultProjection
  writeWindow: FinalWriteWindowProjection
}

/** 目标列表 envelope 解析产物 */
export interface FinalTargetsParsed {
  items: FinalTargetItem[]
  total: number
  page: number
  pageSize: number
  hasNext: boolean
}

/** 解析失败错误（旧 invalidFinalResponse：name=FinalRatingResponseError、code=PERF_INTERNAL_ERROR） */
export function invalidFinalResponse(message: string): Error & { code: string } {
  const error = new Error(message) as Error & { code: string }
  error.name = 'FinalRatingResponseError'
  error.code = 'PERF_INTERNAL_ERROR'
  return error
}

/** 正整数判定（旧 finalRatingModel.js:61-63） */
export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && value > 0 && Math.floor(value) === value
}

/** 可选数值字段归一化（兼容 Jackson2Object 将 null 序列化为 "" 的场景） */
export function nullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** 正式结果原始对象 → 投影（缺省 {exists:false} 族） */
export function normalizeOfficialResult(raw: unknown): FinalOfficialResultProjection {
  if (raw && typeof raw === 'object') {
    const record = raw as {
      exists?: unknown
      status?: unknown
      deptResultVersion?: unknown
      levelCode?: unknown
      comment?: unknown
      effectiveAt?: unknown
    }
    return {
      exists: Boolean(record.exists),
      status: (record.status as string) || '',
      deptResultVersion: nullableNumber(record.deptResultVersion),
      levelCode:
        record.levelCode != null && record.levelCode !== '' ? String(record.levelCode) : null,
      comment: record.comment != null && record.comment !== '' ? String(record.comment) : null,
      effectiveAt: (record.effectiveAt as string) || null
    }
  }
  return {
    exists: false,
    status: '',
    deptResultVersion: null,
    levelCode: null,
    comment: null,
    effectiveAt: null
  }
}

/** 写窗口原始对象 → 投影（缺省全关） */
export function normalizeWriteWindow(raw: unknown): FinalWriteWindowProjection {
  if (raw && typeof raw === 'object') {
    const record = raw as { saveLegal?: unknown; submitLegal?: unknown; blockedReason?: unknown }
    return {
      saveLegal: Boolean(record.saveLegal),
      submitLegal: Boolean(record.submitLegal),
      blockedReason: (record.blockedReason as string) || null
    }
  }
  return { saveLegal: false, submitLegal: false, blockedReason: null }
}

/** 目标行宽松输入面（嵌套字段一律 unknown，交由运行时 fail-closed 校验） */
interface TargetRowInput {
  orgId?: unknown
  orgName?: unknown
  deptPeriod?: { id?: unknown; version?: unknown } | null
  stageState?: unknown
  draftRoot?: { exists?: unknown; status?: unknown; id?: unknown } | null
  currentDraft?: {
    draftVersion?: unknown
    levelCode?: unknown
    comment?: unknown
    completeness?: { levelComplete?: unknown; commentComplete?: unknown } | null
    updatedAt?: unknown
  } | null
  officialResult?: unknown
  writeWindow?: unknown
}

/**
 * 解析权威 GET /departments/final-targets 集合响应（旧 :71-162 行为一致，
 * 逐行校验：orgId 必为数字、deptPeriod.version 必为正整数、currentDraft.
 * draftVersion 存在时必为正整数；回退值 total=items.length/page=1/
 * pageSize=20/hasNext=false）。
 */
export function parseFinalTargetsEnvelope(
  data: FinalTargetsData | null | undefined
): FinalTargetsParsed {
  const payload =
    data && typeof data === 'object'
      ? (data as TargetRowInput & {
          total?: unknown
          page?: unknown
          pageSize?: unknown
          hasNext?: unknown
          items?: unknown
        })
      : null
  if (!payload) {
    throw invalidFinalResponse('最终评定目标列表响应无效，请稍后重试')
  }
  if (!Array.isArray(payload.items)) {
    throw invalidFinalResponse('目标部门列表无效，请稍后重试')
  }

  const items = (payload.items as TargetRowInput[]).map(function (item): FinalTargetItem {
    if (!item || typeof item.orgId !== 'number') {
      throw invalidFinalResponse('目标部门数据无效，缺少组织标识')
    }
    if (
      !item.deptPeriod ||
      typeof item.deptPeriod !== 'object' ||
      !isPositiveInteger(item.deptPeriod.version)
    ) {
      throw invalidFinalResponse('目标部门缺少有效的版本标识')
    }

    const deptPeriod: FinalDeptPeriodProjection = {
      id: nullableNumber(item.deptPeriod.id),
      version: item.deptPeriod.version
    }

    const draftRoot: FinalDraftRootProjection =
      item.draftRoot && typeof item.draftRoot === 'object'
        ? {
            exists: Boolean(item.draftRoot.exists),
            status: (item.draftRoot.status as string) || '',
            id: nullableNumber(item.draftRoot.id)
          }
        : { exists: false, status: '', id: null }

    let currentDraft: FinalTargetCurrentDraft | null = null
    if (item.currentDraft && typeof item.currentDraft === 'object') {
      if (!isPositiveInteger(item.currentDraft.draftVersion)) {
        throw invalidFinalResponse('目标部门草稿版本标识无效')
      }
      currentDraft = {
        draftVersion: item.currentDraft.draftVersion,
        completeness:
          item.currentDraft.completeness && typeof item.currentDraft.completeness === 'object'
            ? {
                levelComplete: Boolean(item.currentDraft.completeness.levelComplete),
                commentComplete: Boolean(item.currentDraft.completeness.commentComplete)
              }
            : {
                levelComplete: Boolean(item.currentDraft.levelCode),
                commentComplete: Boolean(item.currentDraft.comment)
              },
        levelCode: item.currentDraft.levelCode != null ? String(item.currentDraft.levelCode) : null,
        comment: item.currentDraft.comment != null ? String(item.currentDraft.comment) : null,
        updatedAt: (item.currentDraft.updatedAt as string) || null
      }
    }

    return {
      orgId: item.orgId,
      orgName: (item.orgName as string) || '部门 ' + item.orgId,
      deptPeriod: deptPeriod,
      stageState: (item.stageState as string) || '',
      draftRoot: draftRoot,
      currentDraft: currentDraft,
      officialResult: normalizeOfficialResult(item.officialResult),
      writeWindow: normalizeWriteWindow(item.writeWindow)
    }
  })

  return {
    items: items,
    total: typeof payload.total === 'number' ? payload.total : items.length,
    page: typeof payload.page === 'number' ? payload.page : 1,
    pageSize: typeof payload.pageSize === 'number' ? payload.pageSize : 20,
    hasNext: Boolean(payload.hasNext)
  }
}
