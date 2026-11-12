/**
 * 员工考核配置校验与请求载荷构建（T-0038 移植）
 *
 * 移植自旧 `src/views/performance/v2/employees/employeeConfigModel.js`
 * （只读参照 76d3468 基准，620 行）的校验/载荷部分，语义零改动，仅做
 * TypeScript 类型化与中文 JSDoc。
 *
 * 契约依据（旧文件头注释）：
 * - 考核人权重：正整数且合计恰好 100
 * - 考核人不得重复，员工不能自评
 * - 季度员工不得关联月度部门绩效
 * - 停用保存遵循后端"停用即清空"契约（见 buildConfigPayload）
 */

/** 一条结构化校验错误（code 为稳定后端错误码，message 为中文展示文案） */
export interface ConfigError {
  code: string
  message: string
}

/** 校验结果：valid 为 true 时 errors 恒为空数组 */
export interface ValidationResult {
  valid: boolean
  errors: ConfigError[]
}

/** 表单侧考核人输入行（staffId 允许字符串/数字两种表单形态） */
export interface EvaluatorInput {
  staffId: string | number
  weight: number | null | undefined
}

/** 部门影响表单/行内状态（enabled 为 false 时其余字段不参与校验） */
export interface DepartmentImpactInput {
  enabled?: boolean | null
  orgId?: string | number | null
  mode?: string | null
}

/** 部门详情引用（仅消费 periodType，用于季度/月度跨类型校验） */
export interface OrgDetailRef {
  periodType?: string | null
}

/** 完整员工配置草稿（编辑器 form 聚合） */
export interface EmployeeConfigDraft {
  enabled?: boolean | null
  staffId?: string | number | null
  evaluators?: EvaluatorInput[] | null
  departmentImpact?: DepartmentImpactInput | null
  cycleType?: string | null
  /** 旧字段名保持不变：编辑器加载时回填的部门详情（旧 employeeConfigModel.js:175） */
  _orgDetail?: OrgDetailRef | null
}

/** 周期定位参数（periodType + periodKey） */
export interface PeriodRef {
  periodType: string
  periodKey: string
}

/**
 * buildConfigPayload 的编辑器表单状态：在草稿聚合之上携带绑定引用字段
 * （templateId/personalSchemeId/publisherGroupId 为提交值，允许任意表单
 * 形态，由载荷边界归一为 null 或表单值）。
 */
export interface EmployeeConfigFormState extends EmployeeConfigDraft {
  templateId?: unknown
  personalSchemeId?: unknown
  publisherGroupId?: unknown
}

/** PUT /employee-configs/{staffId} 请求载荷 */
export interface EmployeeConfigPayload {
  period: { periodType: string; periodKey: string }
  enabled: boolean
  cycleType: string
  templateId: unknown
  personalSchemeId: unknown
  evaluators: Array<{ staffId: string | number; weight: number | null | undefined }>
  departmentImpact:
    | { enabled: true; orgId: string | number | null; mode: string | null }
    | { enabled: false; orgId: null; mode: null }
  publisherGroupId: unknown
  expectedVersion: number
}

/** 批量操作行（staffId + patch + 该行的乐观锁版本） */
export interface BatchOperation {
  staffId: string | number
  patch: unknown
  expectedVersion: number
}

/** POST /employee-configs/batch 请求载荷 */
export interface EmployeeConfigBatchPayload {
  period: { periodType: string; periodKey: string }
  operations: Array<{ staffId: string | number; patch: unknown }>
  expectedVersionByStaffId: Record<string, number>
}

/**
 * 校验考核人列表（旧 employeeConfigModel.js:54-108）。
 * 规则：至少一人；staffId 不得重复（PERF_DUPLICATE_EVALUATOR）；员工不得
 * 自评（PERF_SELF_EVALUATOR）；权重必须为正整数；权重合计恰好 100
 * （后两类同用 PERF_WEIGHT_SUM_INVALID）。
 */
export function validateEvaluators(
  evaluators: EvaluatorInput[] | null | undefined,
  employeeStaffId: string | number | null | undefined
): ValidationResult {
  const errors: ConfigError[] = []
  const seenIds: Record<string, boolean> = {}
  let hasDuplicate = false

  if (!Array.isArray(evaluators) || evaluators.length === 0) {
    errors.push({ code: 'PERF_EVALUATOR_REQUIRED', message: '至少需要一名考核人' })
    return { valid: false, errors }
  }

  // 考核人去重（staffId 统一按字符串口径比较，与旧实现一致）
  evaluators.forEach(function (evaluator) {
    const id = String(evaluator.staffId)
    if (seenIds[id]) {
      hasDuplicate = true
    }
    seenIds[id] = true
  })
  if (hasDuplicate) {
    errors.push({ code: 'PERF_DUPLICATE_EVALUATOR', message: '考核人不能重复' })
  }

  // 员工不能自评
  const hasSelf = evaluators.some(function (evaluator) {
    return String(evaluator.staffId) === String(employeeStaffId)
  })
  if (hasSelf) {
    errors.push({ code: 'PERF_SELF_EVALUATOR', message: '员工不能是自己的考核人' })
  }

  // 权重必须为正整数（非数字/非整数/≤0 同报一条）
  const hasInvalidWeight = evaluators.some(function (evaluator) {
    const w = evaluator.weight
    return typeof w !== 'number' || !Number.isInteger(w) || w <= 0
  })
  if (hasInvalidWeight) {
    errors.push({ code: 'PERF_WEIGHT_SUM_INVALID', message: '权重必须为正整数' })
  }

  // 权重合计必须恰好为 100
  const weightSum = evaluators.reduce(function (sum, evaluator) {
    return sum + (typeof evaluator.weight === 'number' ? evaluator.weight : 0)
  }, 0)
  if (weightSum !== 100) {
    errors.push({
      code: 'PERF_WEIGHT_SUM_INVALID',
      message: '考核人权重合计必须为100，当前合计' + weightSum
    })
  }

  return { valid: errors.length === 0, errors }
}

/**
 * 校验部门影响配置（旧 employeeConfigModel.js:122-148）。
 * 规则：未启用直接通过；启用时必须选择关联部门；mode 只允许
 * REGULAR / IMMEDIATE（缺省视为有效，载荷边界才规整）；季度员工不得关联
 * 月度部门绩效（PERF_PERIOD_CONFLICT）。
 */
export function validateDepartmentImpact(
  departmentImpact: DepartmentImpactInput | null | undefined,
  cycleType: string | null | undefined,
  orgDetail: OrgDetailRef | null | undefined
): ValidationResult {
  const errors: ConfigError[] = []

  if (!departmentImpact || !departmentImpact.enabled) {
    return { valid: true, errors }
  }

  if (!departmentImpact.orgId) {
    errors.push({ code: 'PERF_CONFIG_CONFLICT', message: '启用部门影响时必须选择关联部门' })
  }

  if (
    departmentImpact.mode &&
    departmentImpact.mode !== 'REGULAR' &&
    departmentImpact.mode !== 'IMMEDIATE'
  ) {
    errors.push({ code: 'PERF_CONFIG_CONFLICT', message: '部门影响模式无效' })
  }

  // 季度员工不得关联月度部门绩效
  if (cycleType === 'QUARTERLY' && orgDetail && orgDetail.periodType === 'MONTHLY') {
    errors.push({
      code: 'PERF_PERIOD_CONFLICT',
      message: '季度员工不得关联月度部门绩效'
    })
  }

  return { valid: errors.length === 0, errors }
}

/**
 * 校验完整员工配置聚合（旧 employeeConfigModel.js:156-182）。
 * enabled === false 时整体豁免（停用保存只关心停用状态本身）。
 */
export function validateEmployeeConfig(config: EmployeeConfigDraft): ValidationResult {
  let errors: ConfigError[] = []

  if (config && config.enabled === false) {
    return { valid: true, errors: [] }
  }

  // 考核人列表校验（staffId 缺省时原样传递，保持旧 String() 比较口径）
  const evaluatorResult = validateEvaluators(config.evaluators, config.staffId)
  if (!evaluatorResult.valid) {
    errors = errors.concat(evaluatorResult.errors)
  }

  // 部门影响校验（_orgDetail 为编辑器回填的部门详情）
  const deptResult = validateDepartmentImpact(
    config.departmentImpact,
    config.cycleType,
    config._orgDetail
  )
  if (!deptResult.valid) {
    errors = errors.concat(deptResult.errors)
  }

  return { valid: errors.length === 0, errors }
}

/**
 * 编辑器部门影响表单状态是否与最近一次权威读取/保存结果存在差异
 * （旧 employeeConfigModel.js:196-215）。
 *
 * 两侧按与 buildConfigPayload 及加载回填一致的规则规整：停用侧精确为
 * { enabled:false, orgId:null, mode:null }；启用行缺省 mode 读回 'REGULAR'。
 * 未改动的表单永不多报，表单默认值不会伪装成变更。
 */
export function departmentImpactDiffers(
  departmentImpact: DepartmentImpactInput | null | undefined,
  loadedDepartmentImpact: DepartmentImpactInput | null | undefined
): boolean {
  if (!departmentImpact || departmentImpact.enabled !== true) return false
  const current = {
    enabled: true,
    orgId: departmentImpact.orgId || null,
    mode: departmentImpact.mode || 'REGULAR'
  }
  const loaded =
    loadedDepartmentImpact && loadedDepartmentImpact.enabled === true
      ? {
          enabled: true,
          orgId: loadedDepartmentImpact.orgId || null,
          mode: loadedDepartmentImpact.mode || 'REGULAR'
        }
      : { enabled: false, orgId: null, mode: null }
  return (
    current.enabled !== loaded.enabled ||
    current.orgId !== loaded.orgId ||
    current.mode !== loaded.mode
  )
}

/**
 * 构建 PUT /employee-configs/{staffId} 完整载荷（旧
 * employeeConfigModel.js:237-263）。不借用版本号。departmentImpact 在载荷
 * 边界规整：后端停用契约精确为 { enabled:false, orgId:null, mode:null }，
 * 停用/缺失/假值一律发送该固定形状；仅 enabled === true 才允许携带表单的
 * orgId/mode——编辑器停用默认（mode 'REGULAR'）与关闸后遗留值永不进线。
 *
 * enabled === false（F11）时构建规范化的停用载荷：清空 evaluators、
 * templateId、personalSchemeId、publisherGroupId 与 departmentImpact，纯停用
 * 保存不会因无关内容或未完成草稿项触发后端内容校验。
 */
export function buildConfigPayload(
  form: EmployeeConfigFormState,
  period: PeriodRef,
  expectedVersion: number
): EmployeeConfigPayload {
  const isEnabled = form.enabled === true
  const departmentEnabled =
    isEnabled && Boolean(form.departmentImpact && form.departmentImpact.enabled === true)
  const targetCycleType = (period && period.periodType) || form.cycleType || 'MONTHLY'
  return {
    period: {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    enabled: isEnabled,
    cycleType: targetCycleType,
    templateId: isEnabled ? form.templateId || null : null,
    personalSchemeId: isEnabled ? form.personalSchemeId || null : null,
    evaluators: isEnabled
      ? (form.evaluators || []).map(function (e) {
          return { staffId: e.staffId, weight: e.weight }
        })
      : [],
    departmentImpact: departmentEnabled
      ? {
          enabled: true,
          orgId:
            form.departmentImpact && form.departmentImpact.orgId
              ? form.departmentImpact.orgId
              : null,
          mode:
            form.departmentImpact && form.departmentImpact.mode ? form.departmentImpact.mode : null
        }
      : { enabled: false, orgId: null, mode: null },
    publisherGroupId: isEnabled ? form.publisherGroupId || null : null,
    expectedVersion: expectedVersion
  }
}

/**
 * 构建 POST /employee-configs/batch 批量操作载荷（旧
 * employeeConfigModel.js:272-287）：operations 只带 staffId + patch，
 * 各行乐观锁版本单独归入 expectedVersionByStaffId 映射。
 */
export function buildBatchPayload(
  period: PeriodRef,
  operations: BatchOperation[]
): EmployeeConfigBatchPayload {
  const expectedVersionByStaffId: Record<string, number> = {}
  const ops = operations.map(function (op) {
    expectedVersionByStaffId[String(op.staffId)] = op.expectedVersion
    return { staffId: op.staffId, patch: op.patch }
  })

  return {
    period: {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    operations: ops,
    expectedVersionByStaffId: expectedVersionByStaffId
  }
}
