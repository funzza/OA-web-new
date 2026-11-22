/**
 * 印章/多选卡片组类型定义与印章形制映射纯函数
 * 依据：opus-design-system-spec.md §5.4
 */

export type SealShape = 'round' | 'square' | 'oval'

export interface CheckCardOption {
  /** 选项值（与后端字典 keyValue 对齐，兼容 string | number） */
  value: string | number
  /** 主显示名称（与后端字典 valueName 对齐） */
  label: string
  /** 可选副说明文案（如保管部门） */
  description?: string
  /** 显式指定印章形制；未指定时按 label 关键词自动映射 */
  shape?: SealShape
  /** 单项禁用 */
  disabled?: boolean
}

/**
 * 按印章名称关键词映射印章 SVG 形制：
 * - 发票 -> oval（椭圆章）
 * - 财务 / 法人 / 法定代表人 / 私章 -> square（方章）
 * - 公章 / 合同 / 投标 / 其他默认 -> round（圆章）
 */
export function resolveSealShape(label: string, explicit?: SealShape): SealShape {
  if (explicit) return explicit
  const normalized = (label || '').trim()
  if (normalized.includes('发票')) {
    return 'oval'
  }
  if (
    normalized.includes('财务') ||
    normalized.includes('法人') ||
    normalized.includes('法定代表人') ||
    normalized.includes('私章')
  ) {
    return 'square'
  }
  return 'round'
}
