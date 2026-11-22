/**
 * 后端数组字段安全守卫（LI-082 / LI-043）
 * 防御后端 Jackson2Object 全局将 null 序列化为空字符串 "" 导致的数组方法调用崩溃
 */

/**
 * 将后端返回的集合字段安全收敛为数组；若为 null、undefined、"" 或其他非数组值则兜底返回 []
 */
export function ensureArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : []
}
