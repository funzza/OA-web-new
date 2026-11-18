/**
 * 绩效 V2 方案校验工具（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/v2/shared/validation.js`（只读参照
 * 76d3468 基准，265 行，行为零改动）。
 * 客户端校验提供即时反馈，后端校验是权威。系数是十进制字符串；
 * 绝不使用二进制浮点做归一化或校验。
 *
 * 个人方案：0..120 闭区间全覆盖、等级标签、十进制字符串系数。
 * 部门方案：正整数连续月阈值、code/name 唯一、系数、语义类别。
 */

/** 系数正则：0..9.9999 最多 4 位小数的十进制字符串（旧 :12） */
const COEFFICIENT_REGEX = /^([0-9])(\.[0-9]{1,4})?$/

/** 校验结果（message 型） */
export interface FieldValidationResult {
  valid: boolean
  message: string | null
}

/** 校验错误项（列表型；message 允许 null，对齐旧 JS 透传口径） */
export interface SchemeValidationError {
  index: number
  field: string
  message: string | null
}

/** 个人方案区间项 */
export interface PersonalSchemeItem {
  id?: number | string | null
  minInclusive?: number | string | null
  maxInclusive?: number | string | null
  grade?: string | null
  coefficient?: string | null
  description?: string | null
  sort?: number | null
}

/** 部门方案等级项 */
export interface DepartmentSchemeItem {
  id?: number | string | null
  code?: string | null
  name?: string | null
  coefficient?: string | null
  category?: string | null
  description?: string | null
  sort?: number | null
}

/**
 * 校验系数字符串（旧 :20-33）。必须为 0..9.9999 最多 4 位小数。
 * 用字符串比较做范围检查以避免浮点；正则已保证整数部分 0-9 且最多 4 位小数。
 */
export function validateCoefficient(value: unknown): FieldValidationResult {
  if (value === null || value === undefined || value === '') {
    return { valid: false, message: '系数不能为空' }
  }
  const str = String(value).trim()
  if (!COEFFICIENT_REGEX.test(str)) {
    return { valid: false, message: '系数格式无效（需 0~9.9999，最多4位小数）' }
  }
  return { valid: true, message: null }
}

/**
 * 校验个人方案区间对 0..120 的全覆盖（旧 :42-149）。
 * 检查：断档、重叠、越界、系数精度。
 */
export function validatePersonalSchemeItems(items: PersonalSchemeItem[] | null | undefined): {
  valid: boolean
  errors: SchemeValidationError[]
} {
  const errors: SchemeValidationError[] = []
  let i: number
  let prev: { minInclusive: number; maxInclusive: number; originalIndex: number }
  let curr: { minInclusive: number; maxInclusive: number; originalIndex: number }

  if (!items || items.length === 0) {
    return {
      valid: false,
      errors: [{ index: -1, field: 'items', message: '至少需要一个分数区间' }]
    }
  }

  // 逐项校验
  items.forEach(function (item, index) {
    let min: number
    let max: number
    let minVal: number
    let maxVal: number
    // minInclusive 校验
    if (item.minInclusive === null || item.minInclusive === undefined || item.minInclusive === '') {
      errors.push({ index, field: 'minInclusive', message: '下限不能为空' })
    } else {
      min = Number(item.minInclusive)
      if (!Number.isInteger(min) || min < 0 || min > 120) {
        errors.push({ index, field: 'minInclusive', message: '下限需为 0~120 的整数' })
      }
    }

    // maxInclusive 校验
    if (item.maxInclusive === null || item.maxInclusive === undefined || item.maxInclusive === '') {
      errors.push({ index, field: 'maxInclusive', message: '上限不能为空' })
    } else {
      max = Number(item.maxInclusive)
      if (!Number.isInteger(max) || max < 0 || max > 120) {
        errors.push({ index, field: 'maxInclusive', message: '上限需为 0~120 的整数' })
      }
    }

    // min <= max 检查
    if (
      item.minInclusive !== '' &&
      item.maxInclusive !== '' &&
      item.minInclusive !== null &&
      item.maxInclusive !== null
    ) {
      minVal = Number(item.minInclusive)
      maxVal = Number(item.maxInclusive)
      if (Number.isInteger(minVal) && Number.isInteger(maxVal) && minVal > maxVal) {
        errors.push({ index, field: 'maxInclusive', message: '上限不能小于下限' })
      }
    }

    // grade 校验
    if (!item.grade || String(item.grade).trim() === '') {
      errors.push({ index, field: 'grade', message: '等级标签不能为空' })
    }

    // coefficient 校验
    const coeffResult = validateCoefficient(item.coefficient)
    if (!coeffResult.valid) {
      errors.push({ index, field: 'coefficient', message: coeffResult.message })
    }
  })

  // 存在单条错误时跳过区间覆盖检查
  if (errors.length > 0) {
    return { valid: false, errors }
  }

  // 按 minInclusive 排序做覆盖检查
  const sorted = items
    .map(function (item, index) {
      return {
        minInclusive: Number(item.minInclusive),
        maxInclusive: Number(item.maxInclusive),
        originalIndex: index
      }
    })
    .sort(function (a, b) {
      return a.minInclusive - b.minInclusive
    })

  // 必须从 0 开始
  if (sorted[0].minInclusive !== 0) {
    errors.push({
      index: sorted[0].originalIndex,
      field: 'minInclusive',
      message: '区间必须从 0 开始'
    })
  }

  // 必须覆盖到 120
  const lastItem = sorted[sorted.length - 1]
  if (lastItem.maxInclusive !== 120) {
    errors.push({
      index: lastItem.originalIndex,
      field: 'maxInclusive',
      message: '区间必须覆盖到 120'
    })
  }

  // 断档与重叠检查
  for (i = 1; i < sorted.length; i++) {
    prev = sorted[i - 1]
    curr = sorted[i]

    if (curr.minInclusive > prev.maxInclusive + 1) {
      // 断档
      errors.push({
        index: curr.originalIndex,
        field: 'minInclusive',
        message:
          '区间 ' + (prev.maxInclusive + 1) + '~' + (curr.minInclusive - 1) + ' 未覆盖（断档）'
      })
    } else if (curr.minInclusive <= prev.maxInclusive) {
      // 重叠
      errors.push({
        index: curr.originalIndex,
        field: 'minInclusive',
        message: '区间与前一区间重叠（' + prev.minInclusive + '~' + prev.maxInclusive + '）'
      })
    }
  }

  return { valid: errors.length === 0, errors }
}

/**
 * 校验部门方案等级项（旧 :159-220）。
 * 检查：必填字段、code/name 唯一、系数精度、阈值、语义类别。
 */
export function validateDepartmentSchemeItems(
  items: DepartmentSchemeItem[] | null | undefined,
  threshold: number | string | null | undefined
): { valid: boolean; errors: SchemeValidationError[] } {
  const errors: SchemeValidationError[] = []
  const codeSet: Record<string, boolean> = {}
  const nameSet: Record<string, boolean> = {}
  const validCategories = ['REWARD', 'NEUTRAL', 'PENALTY']

  // 阈值校验
  if (threshold === null || threshold === undefined || threshold === '') {
    errors.push({ index: -1, field: 'threshold', message: '连续月阈值不能为空' })
  } else {
    const thresholdNum = Number(threshold)
    if (!Number.isInteger(thresholdNum) || thresholdNum < 1) {
      errors.push({ index: -1, field: 'threshold', message: '连续月阈值必须为正整数' })
    }
  }

  if (!items || items.length === 0) {
    errors.push({ index: -1, field: 'items', message: '至少需要一个等级' })
    return { valid: false, errors }
  }

  items.forEach(function (item, index) {
    // code 校验
    if (!item.code || String(item.code).trim() === '') {
      errors.push({ index, field: 'code', message: '等级编码不能为空' })
    } else {
      const code = String(item.code).trim()
      if (codeSet[code]) {
        errors.push({ index, field: 'code', message: '等级编码 "' + code + '" 重复' })
      }
      codeSet[code] = true
    }

    // name 校验
    if (!item.name || String(item.name).trim() === '') {
      errors.push({ index, field: 'name', message: '等级名称不能为空' })
    } else {
      const name = String(item.name).trim()
      if (nameSet[name]) {
        errors.push({ index, field: 'name', message: '等级名称 "' + name + '" 重复' })
      }
      nameSet[name] = true
    }

    // coefficient 校验
    const coeffResult = validateCoefficient(item.coefficient)
    if (!coeffResult.valid) {
      errors.push({ index, field: 'coefficient', message: coeffResult.message })
    }

    // category 校验
    if (!item.category || validCategories.indexOf(item.category) === -1) {
      errors.push({ index, field: 'category', message: '语义类别需为 REWARD、NEUTRAL 或 PENALTY' })
    }
  })

  return { valid: errors.length === 0, errors }
}

/** 校验方案名称（旧 :227-235）。 */
export function validateSchemeName(name: unknown): FieldValidationResult {
  if (!name || String(name).trim() === '') {
    return { valid: false, message: '方案名称不能为空' }
  }
  if (String(name).trim().length > 100) {
    return { valid: false, message: '方案名称不能超过100个字符' }
  }
  return { valid: true, message: null }
}

/** 校验周期对象（旧 :242-250）。 */
export function validatePeriod(
  period: { periodType?: unknown; periodKey?: unknown } | null | undefined
): FieldValidationResult {
  if (!period || !period.periodType || !period.periodKey) {
    return { valid: false, message: '请选择有效的考核周期' }
  }
  if (period.periodType !== 'MONTHLY' && period.periodType !== 'QUARTERLY') {
    return { valid: false, message: '周期类型需为 MONTHLY 或 QUARTERLY' }
  }
  return { valid: true, message: null }
}

/** 校验模板名称（旧 :257-265）。 */
export function validateTemplateName(name: unknown): FieldValidationResult {
  if (!name || String(name).trim() === '') {
    return { valid: false, message: '模板名称不能为空' }
  }
  if (String(name).trim().length > 100) {
    return { valid: false, message: '模板名称不能超过100个字符' }
  }
  return { valid: true, message: null }
}
