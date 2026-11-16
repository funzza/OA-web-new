/**
 * 分片 C（员工转正 + 社保增、减员）共享纯函数
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 C
 *
 * 本文件只放两个表单共用的公共小工具；表单专属纯函数已按兄弟分片约定拆分至：
 * - regularWorkerPure.ts（员工转正申请）
 * - socialSecurityPure.ts（社保增、减员申请）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 旧校验器 frontend/src/common/js/utils/validator.js:88-95、478-507
 *   （required 仅拦 null / '' / undefined，数字 0 与字符串 '0' 视为已填）
 * - 旧 RegularWorkerApply.vue:766、SocialSecurityTransfer.vue:846（res.data 作为 wfInstId）
 */

/** 校验结果（message 为空串表示通过） */
export interface FormCheckResult {
  valid: boolean
  message: string
}

/** 必填判定：与旧 validator.js:88-95 的 required 语义一致（0 与 '0' 视为已填） */
export function isEmptyFieldValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

/** 枚举类字段归一为字符串（详情回填后下拉可正确匹配选项，载荷语义不变） */
export function normalizeEnumText(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  return String(value)
}

/**
 * 仅合并表单已知键（复刻旧 getDetail 的 hasOwnProperty 守卫，
 * 避免详情响应中的未知键污染表单模型）
 */
export function mergeKnownKeys<T extends Record<string, unknown>>(
  target: T,
  source: Record<string, unknown> | null | undefined
): T {
  if (!source) return target
  for (const [key, value] of Object.entries(source)) {
    if (key in target) {
      ;(target as Record<string, unknown>)[key] = value
    }
  }
  return target
}

/**
 * 从保存/提交响应中提取流程实例 ID
 * 旧代码取 res.data（裸 ID）；兼容两种响应形态，取不到返回 null
 */
export function extractSavedWfInstId(result: unknown): number | string | null {
  if (result === null || result === undefined || result === '') return null
  if (typeof result === 'number' || typeof result === 'string') return result
  if (typeof result === 'object') {
    const instId = (result as { wfInstId?: number | string }).wfInstId
    if (instId !== undefined && instId !== null && instId !== '') return instId
  }
  return null
}
