/**
 * 个人考核结果页错误文案映射表（T-0039）
 *
 * 移植自旧 `PersonalResult.vue`（只读参照 76d3468 基准 :381-410）：仅映射
 * 页面声明的稳定 reasonCode；其余（未映射 reason、英文后端 message、传输
 * 失败）回退页面兜底文案（shared resultReasons pageErrorText 口径）。
 * Result.message 不是本页直接展示通道——pageErrorText 会把后端 message 降级
 * 为兜底文案。
 */

/** 本页读取与确认/异议写失败映射（旧 PERSONAL_RESULT_ERROR_TEXTS，:381-400） */
export const PERSONAL_RESULT_ERROR_TEXTS: Record<string, string> = {
  PERF_STALE_VERSION: '考核结果已被更新，请刷新后重试',
  PERF_CONCURRENT_UPDATE: '考核结果已被更新，请刷新后重试',
  PERF_CONFIRM_DEADLINE: '已超过本轮确认截止时间，无法确认',
  PERF_ALREADY_CONFIRMED: '本期结果已确认过，无需重复确认',
  PERF_RESULT_NOT_PUBLISHED: '该结果尚未发布，暂不能执行该操作',
  PERF_HARD_LOCKED: '本期考核已锁定，不能执行该操作',
  PERF_OBJECTION_REASON_REQUIRED: '请填写异议原因后再提交',
  PERF_EVALUATOR_NOT_IN_SNAPSHOT: '所选考核人无效，请刷新后重新选择',
  PERF_DEPARTMENT_OBJECTION_FORBIDDEN: '部门部分不可在线提出异议',
  PERF_OBJECTION_DEADLINE: '异议窗口已结束或已在处理中，请刷新查看本人异议进度',
  PERF_OBJECTION_NOT_OVERDUE: '该异议尚未超期',
  PERF_PERIOD_REQUIRED: '请选择考核周期后重试',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_EMPLOYEE_ASSESSMENT_DISABLED: '本期员工考核未开启，暂无考核结果',
  PERF_FORBIDDEN: '您没有执行该操作的权限',
  PERF_DATA_SCOPE_DENIED: '您没有执行该操作的权限',
  PERF_RESULT_WORKFLOW_DISABLED: '本轮暂不办理结果确认和异议，历史记录仍可查看'
}

/** 评分详情弹窗失败映射（旧 FORM_VIEW_ERROR_TEXTS，:402-410） */
export const FORM_VIEW_ERROR_TEXTS: Record<string, string> = {
  PERF_PERIOD_REQUIRED: '请选择考核周期后再查看评分详情',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_EMPLOYEE_ASSESSMENT_DISABLED: '本期员工考核未开启，暂无考核表',
  PERF_FORM_NOT_FOUND: '本期还没有考核表',
  PERF_FORBIDDEN: '您没有查看评分详情的权限',
  PERF_DATA_SCOPE_DENIED: '您没有查看评分详情的权限'
}

/** 并发冲突原因码（旧 CONCURRENT_UPDATE_REASON，:412）：允许恰好一次同键重放 */
export const CONCURRENT_UPDATE_REASON = 'PERF_CONCURRENT_UPDATE'
