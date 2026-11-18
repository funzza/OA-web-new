/**
 * 绩效 V2 设置域值守卫工具
 *
 * 防御后端 Jackson2Object 全局 `null -> ""` 序列化陷阱：
 * 响应体中缺失的数值、主键或版本号可能以空串 `""` 到达前端，
 * 严禁直接使用 `??` 或 `Number(val)` 判断，统一使用本模块守卫。
 */

/**
 * 判断值是否为非空有效标量（排除 null、undefined 与空串 `""`，保留数值 `0`）。
 */
export function isPresentValue(val: unknown): val is string | number {
  return val !== '' && val != null
}

/**
 * 从多个主键候选中按顺序返回首个非空有效标识（保留 `0`，跳过 `null`/`undefined`/`""`）。
 * 全部为空时返回 `undefined`。
 */
export function pickNonEmptyId(
  ...candidates: Array<string | number | null | undefined>
): string | number | undefined {
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i]
    if (isPresentValue(candidate)) {
      return candidate
    }
  }
  return undefined
}
