/**
 * 部门域共享小工具：orgId 键控、考评人克隆归一化与 enabledVersionId 契约
 * （T-0038 拆分产物）。
 *
 * 均为旧文件私有函数的原样移植，因 department-config-tree.ts 拆分后超出
 * D18 单文件 400 代码行上限而抽到本文件共享（department-config-tree 与
 * department-config-validate 此前各持一份 cloneEvaluators 副本），行为零改动：
 * - keyOf / cloneEvaluators：旧 `departments/departmentConfigModel.js`
 *   :10-12、:14-35（只读参照 76d3468 基准）；
 * - normalizeEnabledVersionId / unavailableOptionValue：旧
 *   `employees/templateSchemeOptions.js` :51-53、:72-83。正向安全整数为
 *   可选、显式 null 为"本期未启用"、字段缺失/非法为数据异常。当前
 *   performance-shared（T-0035）尚未提供该共享实现，故在本模块承接；
 *   后续若共享层收敛应替换为共享导入，行为不变。
 */

import { isPresentValue } from './valueGuards'

/** orgId 的字符串键（空/null/undefined 归一为空串；旧 departmentConfigModel.js:10-12） */
export function keyOf(id: unknown): string {
  return id === null || id === undefined ? '' : String(id)
}

/** 考评人（cloneEvaluators 归一化后的形状，sortNo 恒为正整数） */
export interface EvaluatorPerson {
  staffId: unknown
  name: string
  orgName: string
  stationName: string
  sortNo: number
}

const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER || 9007199254740991

/** enabledVersionId 的三类归类结果 */
export interface EnabledVersionIdentity {
  kind: 'OK' | 'UNAVAILABLE' | 'INVALID'
  id: number | null
}

/** 归类一个 enabledVersionId 字段值（旧 templateSchemeOptions.js:72-83） */
export function normalizeEnabledVersionId(raw: unknown): EnabledVersionIdentity {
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

/** 一个不可选（enabledVersionId === null）行的唯一哨兵选项值（旧 :51-53） */
export function unavailableOptionValue(key: unknown): string {
  return '__UNAVAILABLE_' + String(key) + '__'
}

interface RawEvaluatorLike {
  staffId?: unknown
  name?: unknown
  staffName?: unknown
  orgName?: unknown
  stationName?: unknown
  sortNo?: unknown
}

/**
 * 克隆并归一化考评人列表（旧 :14-35）：对象取 name/staffName 兜底，
 * 非（空）对象回退为裸 staffId；按 sortNo 排序后重编号为 1..n。
 */
export function cloneEvaluators(evaluators: unknown): EvaluatorPerson[] {
  if (!Array.isArray(evaluators)) return []
  const normalized = evaluators.map(function (rawEvaluator, index): EvaluatorPerson {
    const evaluator = rawEvaluator as RawEvaluatorLike | null
    if (evaluator && typeof evaluator === 'object') {
      const rawSortNo = evaluator.sortNo
      const hasValidSortNo =
        isPresentValue(rawSortNo) &&
        !(typeof rawSortNo === 'string' && rawSortNo.trim() === '') &&
        Number.isFinite(Number(rawSortNo))
      return {
        staffId: evaluator.staffId,
        name: (evaluator.name as string) || (evaluator.staffName as string) || '',
        orgName: (evaluator.orgName as string) || '',
        stationName: (evaluator.stationName as string) || '',
        sortNo: hasValidSortNo ? Number(rawSortNo) : index + 1
      }
    }
    return { staffId: evaluator, name: '', orgName: '', stationName: '', sortNo: index + 1 }
  })
  normalized.sort(function (left, right) {
    return left.sortNo - right.sortNo
  })
  return normalized.map(function (evaluator, index) {
    return {
      staffId: evaluator.staffId,
      name: evaluator.name,
      orgName: evaluator.orgName,
      stationName: evaluator.stationName,
      sortNo: index + 1
    }
  })
}
